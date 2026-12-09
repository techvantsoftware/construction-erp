import express from 'express';
import { z } from 'zod';
import { query, queryOne } from '../../config/db.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { buildFilterWhere, paginatedQuery } from '../../utils/crudFactory.js';
import { notFound } from '../../utils/errors.js';

const router = express.Router();
router.use(authenticate);

router.get(
  '/projects',
  asyncHandler(async (req, res) => {
    const { whereSql, params } = buildFilterWhere({
      companyId: req.user.company_id,
      filters: req.query,
      searchColumns: ['code', 'name', 'client_name', 'location'],
      hasProjectId: false,
    });
    const { rows, meta } = await paginatedQuery({
      baseSelect: 'SELECT *',
      fromSql: 'FROM projects',
      whereSql,
      params,
      orderBy: 'id ASC',
      page: req.query.page,
      limit: req.query.limit || 50,
    });
    res.json({ success: true, data: rows, meta });
  })
);

router.post(
  '/projects',
  validateBody(
    z.object({
      code: z.string().min(2),
      name: z.string().min(2),
      client_name: z.string().min(2),
      location: z.string().optional(),
      contract_value: z.number().nonnegative(),
      budget_amount: z.number().nonnegative(),
      start_date: z.string(),
      end_date: z.string(),
    })
  ),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const r = await query(
      `INSERT INTO projects (company_id, branch_id, code, name, client_name, location, contract_value, budget_amount, start_date, end_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.company_id, req.user.branch_id, b.code, b.name, b.client_name, b.location || null, b.contract_value, b.budget_amount, b.start_date, b.end_date]
    );
    res.status(201).json({ success: true, data: await queryOne('SELECT * FROM projects WHERE id = ?', [r.insertId]) });
  })
);

router.get(
  '/projects/:id/360',
  asyncHandler(async (req, res) => {
    const projectId = Number(req.params.id);
    const project = await queryOne('SELECT * FROM projects WHERE id = ? AND company_id = ?', [projectId, req.user.company_id]);
    if (!project) throw notFound('Project not found');

    const [sites, raSummary, poSummary, bgSummary, dprRecent, milestones, team] = await Promise.all([
      query('SELECT * FROM project_sites WHERE project_id = ?', [projectId]),
      queryOne('SELECT COUNT(*) AS count, COALESCE(SUM(bill_amount),0) AS billed, COALESCE(SUM(received_amount),0) AS received, COALESCE(SUM(balance_amount),0) AS balance FROM ra_bills WHERE project_id = ?', [projectId]),
      queryOne('SELECT COUNT(*) AS count, COALESCE(SUM(total_amount),0) AS value FROM purchase_orders WHERE project_id = ?', [projectId]),
      queryOne("SELECT COUNT(*) AS count, COALESCE(SUM(amount),0) AS exposure FROM bank_guarantees WHERE project_id = ? AND status IN ('active','expiring_soon')", [projectId]),
      query('SELECT id, dpr_no, report_date, weather, today_qty, labour_count, status FROM dpr_reports WHERE project_id = ? ORDER BY report_date DESC LIMIT 5', [projectId]),
      query('SELECT * FROM project_milestones WHERE project_id = ? ORDER BY target_date ASC', [projectId]),
      query('SELECT ptm.*, u.full_name, u.email FROM project_team_members ptm JOIN users u ON u.id = ptm.user_id WHERE ptm.project_id = ?', [projectId]),
    ]);

    res.json({
      success: true,
      data: { project, sites, raSummary, poSummary, bgSummary, dprRecent, milestones, team },
    });
  })
);

// Project Planning (WBS, Activities, Milestones, Baselines)
router.get(
  '/planning/overview',
  requirePermission('planning', 'view'),
  asyncHandler(async (req, res) => {
    const companyId = req.user.company_id;
    const projectId = req.query.project_id && req.query.project_id !== 'all' ? Number(req.query.project_id) : null;
    const pWhere = projectId ? 'WHERE p.company_id = ? AND p.id = ?' : 'WHERE p.company_id = ?';
    const args = projectId ? [companyId, projectId] : [companyId];

    const [wbs, activities, milestones, baselines] = await Promise.all([
      query(`SELECT w.*, p.code AS project_code FROM wbs_nodes w JOIN projects p ON p.id = w.project_id ${pWhere} ORDER BY w.sort_order`, args),
      query(`SELECT a.*, p.code AS project_code, u.full_name AS assignee_name FROM project_activities a JOIN projects p ON p.id = a.project_id LEFT JOIN users u ON u.id = a.assigned_user_id ${pWhere} ORDER BY a.planned_start`, args),
      query(`SELECT m.*, p.code AS project_code FROM project_milestones m JOIN projects p ON p.id = m.project_id ${pWhere} ORDER BY m.target_date`, args),
      query(`SELECT b.id, b.project_id, b.baseline_name, b.created_at, p.code AS project_code FROM project_baselines b JOIN projects p ON p.id = b.project_id ${pWhere} ORDER BY b.created_at DESC`, args),
    ]);

    res.json({ success: true, data: { wbs, activities, milestones, baselines } });
  })
);

router.post(
  '/planning/activities',
  requirePermission('planning', 'create'),
  validateBody(z.object({
    project_id: z.number().int(),
    wbs_node_id: z.number().int().optional(),
    activity_code: z.string().min(2),
    name: z.string().min(2),
    unit: z.string().default('Units'),
    boq_qty: z.number().nonnegative(),
    planned_start: z.string(),
    planned_end: z.string(),
  })),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const r = await query(
      `INSERT INTO project_activities (project_id, wbs_node_id, activity_code, name, unit, boq_qty, planned_start, planned_end)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [b.project_id, b.wbs_node_id || null, b.activity_code, b.name, b.unit, b.boq_qty, b.planned_start, b.planned_end]
    );
    res.status(201).json({ success: true, data: await queryOne('SELECT * FROM project_activities WHERE id = ?', [r.insertId]) });
  })
);

router.post(
  '/planning/milestones',
  requirePermission('planning', 'create'),
  validateBody(z.object({
    project_id: z.number().int(),
    name: z.string().min(2),
    target_date: z.string(),
    risk_level: z.enum(['low', 'medium', 'high', 'critical']).default('low'),
  })),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const r = await query(
      `INSERT INTO project_milestones (project_id, name, target_date, risk_level) VALUES (?, ?, ?, ?)`,
      [b.project_id, b.name, b.target_date, b.risk_level]
    );
    res.status(201).json({ success: true, data: await queryOne('SELECT * FROM project_milestones WHERE id = ?', [r.insertId]) });
  })
);

export default router;
