import express from 'express';
import { z } from 'zod';
import { query, queryOne } from '../../config/db.js';
import { authenticate, requireSuperAdmin } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { logAudit } from '../../utils/audit.js';

const router = express.Router();
router.use(authenticate);

router.get(
  '/company/profile',
  asyncHandler(async (req, res) => {
    const company = await queryOne('SELECT * FROM companies WHERE id = ?', [req.user.company_id]);
    const branches = await query('SELECT * FROM branches WHERE company_id = ? ORDER BY is_head_office DESC, id ASC', [req.user.company_id]);
    const financialYears = await query('SELECT * FROM financial_years WHERE company_id = ? ORDER BY start_date DESC', [req.user.company_id]);
    res.json({ success: true, data: { company, branches, financialYears } });
  })
);

router.put(
  '/company/profile',
  validateBody(
    z.object({
      name: z.string().min(2),
      legal_name: z.string().min(2),
      gstin: z.string().optional(),
      pan: z.string().optional(),
      address: z.string().optional(),
      phone: z.string().optional(),
      email: z.string().email().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const b = req.body;
    await query(
      `UPDATE companies SET name=?, legal_name=?, gstin=?, pan=?, address=?, phone=?, email=? WHERE id=?`,
      [b.name, b.legal_name, b.gstin || null, b.pan || null, b.address || null, b.phone || null, b.email || null, req.user.company_id]
    );
    await logAudit({ companyId: req.user.company_id, userId: req.user.id, moduleKey: 'company', entityType: 'company', entityId: req.user.company_id, action: 'UPDATE', summary: 'Updated company profile' });
    res.json({ success: true, data: await queryOne('SELECT * FROM companies WHERE id = ?', [req.user.company_id]) });
  })
);

router.post(
  '/company/branches',
  validateBody(z.object({ code: z.string().min(2), name: z.string().min(2), city: z.string().optional(), state: z.string().optional(), gstin: z.string().optional() })),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const r = await query(
      `INSERT INTO branches (company_id, code, name, city, state, gstin) VALUES (?, ?, ?, ?, ?, ?)`,
      [req.user.company_id, b.code, b.name, b.city || null, b.state || null, b.gstin || null]
    );
    res.status(201).json({ success: true, data: await queryOne('SELECT * FROM branches WHERE id = ?', [r.insertId]) });
  })
);

router.post(
  '/company/financial-years',
  validateBody(z.object({ label: z.string().min(4), start_date: z.string(), end_date: z.string(), is_active: z.boolean().optional() })),
  asyncHandler(async (req, res) => {
    const { label, start_date, end_date, is_active } = req.body;
    if (is_active) {
      await query('UPDATE financial_years SET is_active = 0 WHERE company_id = ?', [req.user.company_id]);
    }
    const r = await query(
      `INSERT INTO financial_years (company_id, label, start_date, end_date, is_active) VALUES (?, ?, ?, ?, ?)`,
      [req.user.company_id, label, start_date, end_date, is_active ? 1 : 0]
    );
    res.status(201).json({ success: true, data: await queryOne('SELECT * FROM financial_years WHERE id = ?', [r.insertId]) });
  })
);

// Super Admin Multi-Company Management
router.get(
  '/superadmin/companies',
  requireSuperAdmin,
  asyncHandler(async (_req, res) => {
    const rows = await query(
      `SELECT c.*,
              (SELECT COUNT(*) FROM users u WHERE u.company_id = c.id) AS user_count,
              (SELECT COUNT(*) FROM projects p WHERE p.company_id = c.id) AS project_count
       FROM companies c ORDER BY c.id ASC`
    );
    res.json({ success: true, data: rows });
  })
);

router.post(
  '/superadmin/companies',
  requireSuperAdmin,
  validateBody(z.object({ name: z.string().min(2), legal_name: z.string().min(2), email: z.string().email().optional(), gstin: z.string().optional() })),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const r = await query(
      `INSERT INTO companies (name, legal_name, email, gstin, status) VALUES (?, ?, ?, ?, 'active')`,
      [b.name, b.legal_name, b.email || null, b.gstin || null]
    );
    res.status(201).json({ success: true, data: await queryOne('SELECT * FROM companies WHERE id = ?', [r.insertId]) });
  })
);

export default router;
