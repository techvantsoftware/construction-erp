import express from 'express';
import { z } from 'zod';
import { query, queryOne, withTransaction } from '../../config/db.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { buildFilterWhere, paginatedQuery } from '../../utils/crudFactory.js';
import { logAudit } from '../../utils/audit.js';
import { notFound } from '../../utils/errors.js';

const router = express.Router();
router.use(authenticate);

router.get('/dpr', requirePermission('dpr', 'view'), asyncHandler(async (req, res) => {
  const { whereSql, params } = buildFilterWhere({
    companyId: req.user.company_id,
    tableAlias: 'd',
    filters: req.query,
    searchColumns: ['d.dpr_no', 'd.work_summary', 'p.code'],
    dateColumn: 'report_date',
  });
  const { rows, meta } = await paginatedQuery({
    baseSelect: 'SELECT d.*, p.code AS project_code, p.name AS project_name, s.name AS site_name',
    fromSql: 'FROM dpr_reports d JOIN projects p ON p.id = d.project_id LEFT JOIN project_sites s ON s.id = d.site_id',
    whereSql,
    params,
    orderBy: 'd.report_date DESC, d.id DESC',
    page: req.query.page,
    limit: req.query.limit,
  });
  res.json({ success: true, data: rows, meta });
}));

router.post('/dpr', requirePermission('dpr', 'create'), validateBody(z.object({
  project_id: z.number().int(),
  site_id: z.number().int().optional(),
  report_date: z.string(),
  weather: z.enum(['clear', 'cloudy', 'rain', 'heavy_rain']).default('clear'),
  work_summary: z.string().min(3),
  boq_qty: z.number().nonnegative().default(0),
  prev_qty: z.number().nonnegative().default(0),
  today_qty: z.number().nonnegative().default(0),
  labour_count: z.number().int().nonnegative().default(0),
  machinery_hours: z.number().nonnegative().default(0),
  hindrance_notes: z.string().optional(),
  tomorrow_plan: z.string().optional(),
  engineer_remarks: z.string().optional(),
  supervisor_remarks: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  client_mutation_id: z.string().optional(),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const totalQty = Number(b.prev_qty) + Number(b.today_qty);
  const balanceQty = Math.max(0, Number(b.boq_qty) - totalQty);

  const created = await withTransaction(async (conn) => {
    if (b.client_mutation_id) {
      const [dup] = await conn.query('SELECT * FROM dpr_reports WHERE client_mutation_id = ?', [b.client_mutation_id]);
      if (dup[0]) return dup[0];
    }
    const dprNo = `DPR-2026-${String(Date.now()).slice(-4)}`;
    const [r] = await conn.query(
      `INSERT INTO dpr_reports
        (company_id, project_id, site_id, dpr_no, report_date, weather, engineer_id, supervisor_id, work_summary, boq_qty, prev_qty, today_qty, total_qty, balance_qty, labour_count, machinery_hours, hindrance_notes, tomorrow_plan, engineer_remarks, supervisor_remarks, status, latitude, longitude, client_mutation_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?, ?, ?)`,
      [
        req.user.company_id, b.project_id, b.site_id || null, dprNo, b.report_date, b.weather,
        req.user.id, req.user.id, b.work_summary, b.boq_qty, b.prev_qty, b.today_qty, totalQty, balanceQty,
        b.labour_count, b.machinery_hours, b.hindrance_notes || null, b.tomorrow_plan || null,
        b.engineer_remarks || null, b.supervisor_remarks || null, b.latitude || null, b.longitude || null, b.client_mutation_id || null,
      ]
    );
    await logAudit({ conn, companyId: req.user.company_id, userId: req.user.id, moduleKey: 'dpr', entityType: 'dpr', entityId: r.insertId, action: 'CREATE', summary: `Submitted ${dprNo}` });
    const [rows] = await conn.query('SELECT * FROM dpr_reports WHERE id = ?', [r.insertId]);
    return rows[0];
  });
  res.status(201).json({ success: true, data: created });
}));

router.get('/dpr/issues', requirePermission('dpr', 'view'), asyncHandler(async (req, res) => {
  const rows = await query('SELECT i.*, p.code AS project_code FROM dpr_site_issues i JOIN projects p ON p.id = i.project_id WHERE i.company_id = ? ORDER BY i.id DESC', [req.user.company_id]);
  res.json({ success: true, data: rows });
}));

router.post('/dpr/issues', requirePermission('dpr', 'create'), validateBody(z.object({
  project_id: z.number().int(),
  site_id: z.number().int().optional(),
  title: z.string().min(2),
  severity: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  description: z.string().optional(),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const r = await query(
    'INSERT INTO dpr_site_issues (company_id, project_id, site_id, title, severity, description) VALUES (?, ?, ?, ?, ?, ?)',
    [req.user.company_id, b.project_id, b.site_id || null, b.title, b.severity, b.description || null]
  );
  res.status(201).json({ success: true, data: await queryOne('SELECT * FROM dpr_site_issues WHERE id = ?', [r.insertId]) });
}));

router.get('/dpr/:id', requirePermission('dpr', 'view'), asyncHandler(async (req, res) => {
  const dpr = await queryOne(
    `SELECT d.*, p.code AS project_code, p.name AS project_name, s.name AS site_name
     FROM dpr_reports d JOIN projects p ON p.id = d.project_id LEFT JOIN project_sites s ON s.id = d.site_id
     WHERE (d.id = ? OR d.dpr_no = ?) AND d.company_id = ?`,
    [Number(req.params.id) || 0, req.params.id, req.user.company_id]
  );
  if (!dpr) throw notFound('DPR not found');
  res.json({ success: true, data: dpr });
}));

router.post('/dpr/:id/approve', requirePermission('dpr', 'approve'), asyncHandler(async (req, res) => {
  const { decision = 'approved' } = req.body || {};
  await query('UPDATE dpr_reports SET status = ? WHERE id = ? AND company_id = ?', [decision, req.params.id, req.user.company_id]);
  await logAudit({ companyId: req.user.company_id, userId: req.user.id, moduleKey: 'dpr', entityType: 'dpr', entityId: req.params.id, action: decision.toUpperCase(), summary: `DPR #${req.params.id} ${decision}` });
  res.json({ success: true, data: await queryOne('SELECT * FROM dpr_reports WHERE id = ?', [req.params.id]) });
}));

export default router;
