import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, queryOne, withTransaction } from '../../config/db.js';
import { authenticate, enforceProjectAccess, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { logAudit } from '../../utils/audit.js';
import { badRequest, forbidden, notFound } from '../../utils/errors.js';

const router = express.Router();
router.use(authenticate);

// 1. Measurement Book (MB)
router.get('/mb', requirePermission('measurement_book', 'view'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT mb.*, p.code AS project_code, s.name AS subcontractor_name
     FROM measurement_books mb
     JOIN projects p ON p.id = mb.project_id
     LEFT JOIN subcontractors s ON s.id = mb.subcontractor_id
     WHERE mb.company_id = ? AND mb.deleted_at IS NULL
     ORDER BY mb.measurement_date DESC, mb.id DESC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

router.post(
  '/mb',
  requirePermission('measurement_book', 'create'),
  enforceProjectAccess(),
  validateBody(z.object({
    project_id: z.number().int(),
    subcontractor_id: z.number().int().optional(),
    mb_no: z.string().min(2),
    title: z.string().min(2),
    measurement_date: z.string(),
    items: z.array(z.object({
      item_code: z.string().optional(),
      description: z.string().min(2),
      unit: z.string().default('RMT'),
      length_val: z.number().positive().default(1),
      breadth_val: z.number().positive().default(1),
      depth_val: z.number().positive().default(1),
      rate: z.number().nonnegative(),
    })).min(1),
  })),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const created = await withTransaction(async (conn) => {
      let totalAmount = 0;
      const computed = b.items.map((it) => {
        const qty = Number((it.length_val * it.breadth_val * it.depth_val).toFixed(4));
        const amount = Number((qty * it.rate).toFixed(2));
        totalAmount += amount;
        return { ...it, qty, amount };
      });
      const [r] = await conn.query(
        `INSERT INTO measurement_books (company_id, project_id, subcontractor_id, mb_no, title, measurement_date, total_amount, status, recorded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'submitted', ?)`,
        [req.user.company_id, b.project_id, b.subcontractor_id || null, b.mb_no, b.title, b.measurement_date, totalAmount, req.user.id]
      );
      for (const it of computed) {
        await conn.query(
          `INSERT INTO mb_items (mb_id, item_code, description, unit, length_val, breadth_val, depth_val, qty, rate, amount)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [r.insertId, it.item_code || null, it.description, it.unit, it.length_val, it.breadth_val, it.depth_val, it.qty, it.rate, it.amount]
        );
      }
      const [rows] = await conn.query('SELECT * FROM measurement_books WHERE id = ?', [r.insertId]);
      return rows[0];
    });
    res.status(201).json({ success: true, data: created });
  })
);

router.post('/mb/:id/decision', requirePermission('measurement_book', 'approve'), asyncHandler(async (req, res) => {
  const decision = req.body?.decision === 'rejected' ? 'rejected' : 'approved';
  await query(
    'UPDATE measurement_books SET status = ?, approved_by = ? WHERE id = ? AND company_id = ?',
    [decision, req.user.id, req.params.id, req.user.company_id]
  );
  res.json({ success: true, data: await queryOne('SELECT * FROM measurement_books WHERE id = ?', [req.params.id]) });
}));

// 2. Work Orders
router.get('/work-orders', requirePermission('work_orders', 'view'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT wo.*, p.code AS project_code, s.name AS subcontractor_name
     FROM work_orders wo
     JOIN projects p ON p.id = wo.project_id
     JOIN subcontractors s ON s.id = wo.subcontractor_id
     WHERE wo.company_id = ? AND wo.deleted_at IS NULL
     ORDER BY wo.id DESC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

router.post(
  '/work-orders',
  requirePermission('work_orders', 'create'),
  enforceProjectAccess(),
  validateBody(z.object({
    project_id: z.number().int(),
    subcontractor_id: z.number().int(),
    wo_no: z.string().min(2),
    title: z.string().min(2),
    start_date: z.string(),
    end_date: z.string(),
    contract_value: z.number().positive(),
  })),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const r = await query(
      `INSERT INTO work_orders (company_id, project_id, subcontractor_id, wo_no, title, start_date, end_date, contract_value, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending_approval', ?)`,
      [req.user.company_id, b.project_id, b.subcontractor_id, b.wo_no, b.title, b.start_date, b.end_date, b.contract_value, req.user.id]
    );
    res.status(201).json({ success: true, data: await queryOne('SELECT * FROM work_orders WHERE id = ?', [r.insertId]) });
  })
);

router.post('/work-orders/:id/decision', requirePermission('work_orders', 'approve'), asyncHandler(async (req, res) => {
  const decision = req.body?.decision === 'rejected' ? 'rejected' : 'approved';
  await query('UPDATE work_orders SET status = ? WHERE id = ? AND company_id = ?', [decision, req.params.id, req.user.company_id]);
  res.json({ success: true, data: await queryOne('SELECT * FROM work_orders WHERE id = ?', [req.params.id]) });
}));

// 3. Accounts, Project Expenses & Payment Vouchers
router.get('/expenses', requirePermission('expenses', 'view'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT e.*, p.code AS project_code, u.full_name AS recorded_by_name
     FROM expenses e
     JOIN projects p ON p.id = e.project_id
     LEFT JOIN users u ON u.id = e.recorded_by
     WHERE e.company_id = ? AND e.deleted_at IS NULL
     ORDER BY e.expense_date DESC, e.id DESC`,
    [req.user.company_id]
  );
  const vouchers = await query(
    `SELECT pv.*, p.code AS project_code, ba.bank_name
     FROM payment_vouchers pv
     LEFT JOIN projects p ON p.id = pv.project_id
     LEFT JOIN bank_accounts ba ON ba.id = pv.bank_account_id
     WHERE pv.company_id = ? ORDER BY pv.voucher_date DESC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: { expenses: rows, vouchers } });
}));

router.post(
  '/expenses',
  requirePermission('expenses', 'create'),
  enforceProjectAccess(),
  validateBody(z.object({
    project_id: z.number().int(),
    category: z.enum(['project', 'purchase', 'labour', 'machinery', 'site_petty', 'office']).default('project'),
    expense_date: z.string(),
    amount: z.number().positive(),
    payment_mode: z.enum(['cash', 'bank_transfer', 'upi', 'cheque']).default('bank_transfer'),
    vendor_or_payee: z.string().min(2),
    description: z.string().optional(),
    client_mutation_id: z.string().optional(),
  })),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const expNo = `EXP-${String(Date.now()).slice(-6)}`;
    const r = await query(
      `INSERT INTO expenses (company_id, project_id, expense_no, category, expense_date, amount, payment_mode, vendor_or_payee, description, status, recorded_by, client_mutation_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      [req.user.company_id, b.project_id, expNo, b.category, b.expense_date, b.amount, b.payment_mode, b.vendor_or_payee, b.description || null, req.user.id, b.client_mutation_id || null]
    );
    await logAudit({ companyId: req.user.company_id, userId: req.user.id, moduleKey: 'expenses', entityType: 'expense', entityId: r.insertId, action: 'CREATE', summary: `Recorded expense ${expNo} ₹${b.amount}` });
    res.status(201).json({ success: true, data: await queryOne('SELECT * FROM expenses WHERE id = ?', [r.insertId]) });
  })
);

router.post('/vouchers', requirePermission('expenses', 'create'), validateBody(z.object({
  project_id: z.number().int().optional(),
  bank_account_id: z.number().int().optional(),
  voucher_type: z.enum(['payment', 'receipt', 'contra']).default('payment'),
  voucher_date: z.string(),
  party_name: z.string().min(2),
  amount: z.number().positive(),
  mode: z.string().default('NEFT'),
  reference_no: z.string().optional(),
  narration: z.string().optional(),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const vNo = `PV-${String(Date.now()).slice(-6)}`;
  const r = await query(
    `INSERT INTO payment_vouchers (company_id, project_id, bank_account_id, voucher_no, voucher_type, voucher_date, party_name, amount, mode, reference_no, narration, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.user.company_id, b.project_id || null, b.bank_account_id || null, vNo, b.voucher_type, b.voucher_date, b.party_name, b.amount, b.mode, b.reference_no || null, b.narration || null, req.user.id]
  );
  res.status(201).json({ success: true, data: await queryOne('SELECT * FROM payment_vouchers WHERE id = ?', [r.insertId]) });
}));

// 4. HR / Employee Management (Departments, Punch In/Out, Leave Requests, Holidays)
router.get('/hr/overview', requirePermission('hr', 'view'), asyncHandler(async (req, res) => {
  const companyId = req.user.company_id;
  const [departments, designations, punches, leaves, holidays] = await Promise.all([
    query('SELECT * FROM departments WHERE company_id = ?', [companyId]),
    query('SELECT * FROM designations WHERE company_id = ? ORDER BY level_rank ASC', [companyId]),
    query('SELECT epl.*, u.full_name FROM employee_punch_logs epl JOIN users u ON u.id = epl.user_id WHERE epl.company_id = ? ORDER BY epl.punch_date DESC LIMIT 30', [companyId]),
    query('SELECT lr.*, u.full_name FROM leave_requests lr JOIN users u ON u.id = lr.user_id WHERE lr.company_id = ? ORDER BY lr.created_at DESC', [companyId]),
    query('SELECT * FROM holidays WHERE company_id = ? ORDER BY holiday_date ASC', [companyId]),
  ]);
  res.json({ success: true, data: { departments, designations, punches, leaves, holidays } });
}));

router.post('/hr/punch', asyncHandler(async (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const existing = await queryOne('SELECT * FROM employee_punch_logs WHERE user_id = ? AND punch_date = ?', [req.user.id, today]);
  if (!existing) {
    const r = await query(
      'INSERT INTO employee_punch_logs (company_id, user_id, project_id, punch_date, punch_in_at, latitude, longitude) VALUES (?, ?, ?, ?, NOW(), ?, ?)',
      [req.user.company_id, req.user.id, req.body?.project_id || null, today, req.body?.latitude || null, req.body?.longitude || null]
    );
    return res.status(201).json({ success: true, data: await queryOne('SELECT * FROM employee_punch_logs WHERE id = ?', [r.insertId]) });
  }
  await query('UPDATE employee_punch_logs SET punch_out_at = NOW() WHERE id = ?', [existing.id]);
  return res.json({ success: true, data: await queryOne('SELECT * FROM employee_punch_logs WHERE id = ?', [existing.id]) });
}));

router.post('/hr/leaves', validateBody(z.object({
  leave_type: z.enum(['casual', 'sick', 'earned', 'unpaid']).default('casual'),
  start_date: z.string(),
  end_date: z.string(),
  reason: z.string().min(3),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const r = await query(
    'INSERT INTO leave_requests (company_id, user_id, leave_type, start_date, end_date, reason) VALUES (?, ?, ?, ?, ?, ?)',
    [req.user.company_id, req.user.id, b.leave_type, b.start_date, b.end_date, b.reason]
  );
  res.status(201).json({ success: true, data: await queryOne('SELECT * FROM leave_requests WHERE id = ?', [r.insertId]) });
}));

router.post('/hr/leaves/:id/decision', requirePermission('hr', 'approve'), asyncHandler(async (req, res) => {
  const status = req.body?.decision === 'rejected' ? 'rejected' : 'approved';
  await query('UPDATE leave_requests SET status = ?, approved_by = ? WHERE id = ? AND company_id = ?', [status, req.user.id, req.params.id, req.user.company_id]);
  res.json({ success: true, data: await queryOne('SELECT * FROM leave_requests WHERE id = ?', [req.params.id]) });
}));

// 5. Custom Role Creation, Project Assignment & Password Change
router.post('/settings/roles', validateBody(z.object({ name: z.string().min(2), description: z.string().optional() })), asyncHandler(async (req, res) => {
  if (!req.user.isAdmin) throw forbidden('Admin role required');
  const r = await query(
    'INSERT INTO roles (company_id, name, description, is_system) VALUES (?, ?, ?, 0)',
    [req.user.company_id, req.body.name, req.body.description || null]
  );
  res.status(201).json({ success: true, data: await queryOne('SELECT * FROM roles WHERE id = ?', [r.insertId]) });
}));

router.post('/projects/:id/team', validateBody(z.object({ user_id: z.number().int(), project_role: z.string().min(2) })), asyncHandler(async (req, res) => {
  if (!req.user.isAdmin) throw forbidden('Admin role required');
  await query(
    `INSERT INTO project_team_members (project_id, user_id, project_role) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE project_role = VALUES(project_role)`,
    [req.params.id, req.body.user_id, req.body.project_role]
  );
  res.status(201).json({ success: true, data: { assigned: true } });
}));

router.post('/auth/change-password', validateBody(z.object({ current_password: z.string().min(1), new_password: z.string().min(6) })), asyncHandler(async (req, res) => {
  const user = await queryOne('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!user) throw notFound('User not found');
  const ok = await bcrypt.compare(req.body.current_password, user.password_hash);
  if (!ok) throw badRequest('Current password is incorrect');
  const newHash = await bcrypt.hash(req.body.new_password, 10);
  await query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);
  res.json({ success: true, data: { changed: true } });
}));

export default router;
