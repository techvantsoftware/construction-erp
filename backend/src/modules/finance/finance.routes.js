import express from 'express';
import { z } from 'zod';
import { query, queryOne } from '../../config/db.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { handleTableExport } from '../../utils/crudFactory.js';
import { notFound } from '../../utils/errors.js';

const router = express.Router();
router.use(authenticate);

router.get('/finance/dashboard', requirePermission('finance', 'view'), asyncHandler(async (req, res) => {
  const companyId = req.user.company_id;
  const [banks, bgs, lcs, cashFlow] = await Promise.all([
    query('SELECT * FROM bank_accounts WHERE company_id = ?', [companyId]),
    query('SELECT bg.*, p.code AS project_code, b.bank_name FROM bank_guarantees bg JOIN projects p ON p.id = bg.project_id JOIN bank_accounts b ON b.id = bg.bank_account_id WHERE bg.company_id = ? ORDER BY bg.expiry_date ASC', [companyId]),
    query('SELECT lc.*, p.code AS project_code, b.bank_name FROM letters_of_credit lc JOIN projects p ON p.id = lc.project_id JOIN bank_accounts b ON b.id = lc.bank_account_id WHERE lc.company_id = ? ORDER BY lc.expiry_date ASC', [companyId]),
    query('SELECT * FROM cash_flow_forecasts WHERE company_id = ? ORDER BY sort_order ASC', [companyId]),
  ]);

  const bgExposure = bgs.reduce((s, r) => s + Number(r.amount || 0), 0);
  const lcExposure = lcs.reduce((s, r) => s + Number(r.amount || 0), 0);
  const marginBlocked = bgs.reduce((s, r) => s + Number(r.margin_amount || 0), 0);
  const totalCash = banks.reduce((s, b) => s + Number(b.current_balance || 0), 0);

  res.json({
    success: true,
    data: { kpis: { bgExposure, lcExposure, marginBlocked, totalCash }, banks, bgs, lcs, cashFlow },
  });
}));

router.get('/finance/banks', requirePermission('finance', 'view'), asyncHandler(async (req, res) => {
  const rows = await query('SELECT * FROM bank_accounts WHERE company_id = ?', [req.user.company_id]);
  res.json({ success: true, data: rows });
}));

router.get('/finance/bg', requirePermission('finance', 'view'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT bg.*, p.code AS project_code, b.bank_name, DATEDIFF(bg.expiry_date, CURDATE()) AS days_to_expiry
     FROM bank_guarantees bg JOIN projects p ON p.id = bg.project_id JOIN bank_accounts b ON b.id = bg.bank_account_id
     WHERE bg.company_id = ? ORDER BY bg.expiry_date ASC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

router.post('/finance/bg', requirePermission('finance', 'create'), validateBody(z.object({
  project_id: z.number().int(),
  bank_account_id: z.number().int(),
  bg_no: z.string().min(3),
  bg_type: z.enum(['performance', 'advance', 'bid_bond', 'retention']).default('performance'),
  beneficiary: z.string().min(2),
  amount: z.number().positive(),
  margin_money_pct: z.number().nonnegative().default(15),
  commission_pct: z.number().nonnegative().default(1.5),
  issue_date: z.string(),
  expiry_date: z.string(),
  claim_expiry_date: z.string().optional(),
  status: z.enum(['draft', 'active']).default('active'),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const marginAmount = Number(((b.amount * b.margin_money_pct) / 100).toFixed(2));
  const r = await query(
    `INSERT INTO bank_guarantees (company_id, project_id, bank_account_id, bg_no, bg_type, beneficiary, amount, margin_money_pct, margin_amount, commission_pct, issue_date, expiry_date, claim_expiry_date, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.user.company_id, b.project_id, b.bank_account_id, b.bg_no, b.bg_type, b.beneficiary, b.amount, b.margin_money_pct, marginAmount, b.commission_pct, b.issue_date, b.expiry_date, b.claim_expiry_date || null, b.status]
  );
  res.status(201).json({ success: true, data: await queryOne('SELECT * FROM bank_guarantees WHERE id = ?', [r.insertId]) });
}));

router.get('/finance/bg/:id', requirePermission('finance', 'view'), asyncHandler(async (req, res) => {
  const bg = await queryOne(
    `SELECT bg.*, p.code AS project_code, p.name AS project_name, b.bank_name
     FROM bank_guarantees bg JOIN projects p ON p.id = bg.project_id JOIN bank_accounts b ON b.id = bg.bank_account_id
     WHERE (bg.id = ? OR bg.bg_no = ?) AND bg.company_id = ?`,
    [Number(req.params.id) || 0, req.params.id, req.user.company_id]
  );
  if (!bg) throw notFound('Bank Guarantee not found');
  res.json({ success: true, data: bg });
}));

router.get('/finance/lc', requirePermission('finance', 'view'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT lc.*, p.code AS project_code, b.bank_name, v.name AS vendor_name
     FROM letters_of_credit lc JOIN projects p ON p.id = lc.project_id JOIN bank_accounts b ON b.id = lc.bank_account_id LEFT JOIN vendors v ON v.id = lc.vendor_id
     WHERE lc.company_id = ? ORDER BY lc.expiry_date ASC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

router.post('/finance/lc', requirePermission('finance', 'create'), validateBody(z.object({
  project_id: z.number().int(),
  bank_account_id: z.number().int(),
  vendor_id: z.number().int().optional(),
  lc_no: z.string().min(3),
  amount: z.number().positive(),
  margin_money_pct: z.number().nonnegative().default(10),
  issue_date: z.string(),
  expiry_date: z.string(),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const r = await query(
    `INSERT INTO letters_of_credit (company_id, project_id, vendor_id, bank_account_id, lc_no, amount, margin_money_pct, issue_date, expiry_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.user.company_id, b.project_id, b.vendor_id || null, b.bank_account_id, b.lc_no, b.amount, b.margin_money_pct, b.issue_date, b.expiry_date]
  );
  res.status(201).json({ success: true, data: await queryOne('SELECT * FROM letters_of_credit WHERE id = ?', [r.insertId]) });
}));

router.get('/finance/creditors', requirePermission('finance', 'view'), asyncHandler(async (req, res) => {
  const rows = await query('SELECT * FROM vendors WHERE company_id = ? ORDER BY outstanding_balance DESC', [req.user.company_id]);
  res.json({ success: true, data: rows });
}));

router.get('/finance/reports/export', requirePermission('finance', 'export'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT bg.bg_no, p.code AS project_code, b.bank_name, bg.beneficiary, bg.amount, bg.margin_amount, bg.expiry_date, bg.status
     FROM bank_guarantees bg JOIN projects p ON p.id = bg.project_id JOIN bank_accounts b ON b.id = bg.bank_account_id
     WHERE bg.company_id = ?`,
    [req.user.company_id]
  );
  return handleTableExport(req, res, {
    title: 'Bank Guarantee Summary Report',
    filenameBase: 'finance-bg-summary',
    columns: [
      { header: 'BG No', key: 'bg_no', width: 18 },
      { header: 'Project', key: 'project_code', width: 12 },
      { header: 'Bank', key: 'bank_name', width: 18 },
      { header: 'Beneficiary', key: 'beneficiary', width: 28 },
      { header: 'Amount', key: 'amount', width: 16 },
      { header: 'Margin', key: 'margin_amount', width: 16 },
      { header: 'Expiry', key: 'expiry_date', width: 14 },
      { header: 'Status', key: 'status', width: 14 },
    ],
    rows,
  });
}));

export default router;
