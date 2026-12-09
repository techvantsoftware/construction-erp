import express from 'express';
import { z } from 'zod';
import { query, queryOne, withTransaction } from '../../config/db.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/errorHandler.js';

const router = express.Router();
router.use(authenticate);

// Labour
router.get('/labour/employees', requirePermission('labour', 'view'), asyncHandler(async (req, res) => {
  const rows = await query('SELECT e.*, p.code AS project_code FROM employees e LEFT JOIN projects p ON p.id = e.project_id WHERE e.company_id = ? ORDER BY e.id ASC', [req.user.company_id]);
  res.json({ success: true, data: rows });
}));

router.post('/labour/employees', requirePermission('labour', 'create'), validateBody(z.object({
  emp_code: z.string().min(2),
  full_name: z.string().min(2),
  trade_role: z.string().min(2),
  project_id: z.number().int().optional(),
  daily_wage: z.number().positive(),
  phone: z.string().optional(),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const r = await query(
    'INSERT INTO employees (company_id, project_id, emp_code, full_name, trade_role, daily_wage, phone) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [req.user.company_id, b.project_id || null, b.emp_code, b.full_name, b.trade_role, b.daily_wage, b.phone || null]
  );
  res.status(201).json({ success: true, data: await queryOne('SELECT * FROM employees WHERE id = ?', [r.insertId]) });
}));

router.get('/labour/attendance', requirePermission('labour', 'view'), asyncHandler(async (req, res) => {
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  const rows = await query(
    `SELECT e.id AS employee_id, e.emp_code, e.full_name, e.trade_role, e.project_id,
            COALESCE(a.status, 'present') AS status, COALESCE(a.working_hours, 8) AS working_hours, COALESCE(a.overtime_hours, 0) AS overtime_hours
     FROM employees e
     LEFT JOIN labour_attendance a ON a.employee_id = e.id AND a.attendance_date = ?
     WHERE e.company_id = ? AND e.status = 'active'`,
    [date, req.user.company_id]
  );
  res.json({ success: true, data: { date, records: rows } });
}));

router.post('/labour/attendance', requirePermission('labour', 'create'), validateBody(z.object({
  attendance_date: z.string(),
  records: z.array(z.object({
    employee_id: z.number().int(),
    project_id: z.number().int(),
    status: z.enum(['present', 'half_day', 'absent']),
    working_hours: z.number().nonnegative(),
    overtime_hours: z.number().nonnegative().default(0),
  })).min(1),
})), asyncHandler(async (req, res) => {
  const { attendance_date: date, records } = req.body;
  await withTransaction(async (conn) => {
    for (const rec of records) {
      await conn.query(
        `INSERT INTO labour_attendance (project_id, employee_id, attendance_date, status, working_hours, overtime_hours, recorded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE status = VALUES(status), working_hours = VALUES(working_hours), overtime_hours = VALUES(overtime_hours)`,
        [rec.project_id, rec.employee_id, date, rec.status, rec.working_hours, rec.overtime_hours, req.user.id]
      );
    }
  });
  res.json({ success: true, data: { savedCount: records.length, attendance_date: date } });
}));

// Quality Control (QC)
router.get('/qc/overview', requirePermission('qc', 'view'), asyncHandler(async (req, res) => {
  const companyId = req.user.company_id;
  const [inspections, tests, ncrs] = await Promise.all([
    query('SELECT q.*, p.code AS project_code FROM qc_inspections q JOIN projects p ON p.id = q.project_id WHERE q.company_id = ? ORDER BY q.inspection_date DESC', [companyId]),
    query('SELECT t.*, p.code AS project_code FROM qc_test_reports t JOIN projects p ON p.id = t.project_id WHERE t.company_id = ? ORDER BY t.test_date DESC', [companyId]),
    query('SELECT n.*, p.code AS project_code FROM ncr_reports n JOIN projects p ON p.id = n.project_id WHERE n.company_id = ? ORDER BY n.created_at DESC', [companyId]),
  ]);
  res.json({ success: true, data: { inspections, tests, ncrs } });
}));

router.post('/qc/ncr', requirePermission('qc', 'create'), validateBody(z.object({
  project_id: z.number().int(),
  ncr_no: z.string().min(2),
  title: z.string().min(3),
  severity: z.enum(['minor', 'major', 'critical']).default('major'),
  root_cause: z.string().optional(),
  corrective_action: z.string().optional(),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const r = await query(
    'INSERT INTO ncr_reports (company_id, project_id, ncr_no, title, severity, root_cause, corrective_action) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [req.user.company_id, b.project_id, b.ncr_no, b.title, b.severity, b.root_cause || null, b.corrective_action || null]
  );
  res.status(201).json({ success: true, data: await queryOne('SELECT * FROM ncr_reports WHERE id = ?', [r.insertId]) });
}));

// Subcontractors
router.get('/subcontractors', requirePermission('subcontractors', 'view'), asyncHandler(async (req, res) => {
  const companyId = req.user.company_id;
  const [master, allocations, bills] = await Promise.all([
    query('SELECT * FROM subcontractors WHERE company_id = ? ORDER BY name ASC', [companyId]),
    query('SELECT sa.*, s.name AS subcontractor_name, p.code AS project_code FROM subcontractor_allocations sa JOIN subcontractors s ON s.id = sa.subcontractor_id JOIN projects p ON p.id = sa.project_id WHERE s.company_id = ?', [companyId]),
    query('SELECT sb.*, s.name AS subcontractor_name, p.code AS project_code FROM subcontractor_bills sb JOIN subcontractors s ON s.id = sb.subcontractor_id JOIN projects p ON p.id = sb.project_id WHERE s.company_id = ? ORDER BY sb.bill_date DESC', [companyId]),
  ]);
  res.json({ success: true, data: { master, allocations, bills } });
}));

router.post('/subcontractors', requirePermission('subcontractors', 'create'), validateBody(z.object({
  code: z.string().min(2),
  name: z.string().min(2),
  trade: z.string().min(2),
  gstin: z.string().optional(),
  pan: z.string().optional(),
  phone: z.string().optional(),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const r = await query(
    'INSERT INTO subcontractors (company_id, code, name, trade, gstin, pan, phone) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [req.user.company_id, b.code, b.name, b.trade, b.gstin || null, b.pan || null, b.phone || null]
  );
  res.status(201).json({ success: true, data: await queryOne('SELECT * FROM subcontractors WHERE id = ?', [r.insertId]) });
}));

export default router;
