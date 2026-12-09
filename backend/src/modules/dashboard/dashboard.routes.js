import express from 'express';
import { query, queryOne } from '../../config/db.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/errorHandler.js';

const router = express.Router();
router.use(authenticate);

router.get(
  '/dashboard/summary',
  requirePermission('dashboard', 'view'),
  asyncHandler(async (req, res) => {
    const companyId = req.user.company_id;
    const projectFilter = req.query.project_id && req.query.project_id !== 'all' ? Number(req.query.project_id) : null;
    const pCond = projectFilter ? ' AND project_id = ?' : '';
    const pArgs = projectFilter ? [companyId, projectFilter] : [companyId];

    const projStats = await queryOne(
      `SELECT COUNT(*) AS total_projects,
              SUM(CASE WHEN status='active' THEN 1 ELSE 0 END) AS active_projects,
              COALESCE(SUM(contract_value),0) AS total_project_value
       FROM projects WHERE company_id = ? ${projectFilter ? 'AND id = ?' : ''}`,
      pArgs
    );

    const poStats = await queryOne(
      `SELECT COALESCE(SUM(total_amount),0) AS purchase_value,
              SUM(CASE WHEN status='pending_approval' THEN 1 ELSE 0 END) AS pending_pos
       FROM purchase_orders WHERE company_id = ? ${pCond}`,
      pArgs
    );

    const invStats = await queryOne(
      `SELECT COALESCE(SUM(s.qty_on_hand * s.avg_unit_cost),0) AS inventory_value
       FROM inventory_stock s
       JOIN inventory_locations l ON l.id = s.location_id
       WHERE l.company_id = ? ${projectFilter ? 'AND l.project_id = ?' : ''}`,
      pArgs
    );

    const raStats = await queryOne(
      `SELECT COUNT(*) AS pending_ra_count,
              COALESCE(SUM(balance_amount),0) AS receivables,
              COALESCE(SUM(CASE WHEN status IN ('submitted','certified') THEN bill_amount ELSE 0 END),0) AS pending_ra_value
       FROM ra_bills WHERE company_id = ? ${pCond}`,
      pArgs
    );

    const payablesRow = await queryOne(
      `SELECT COALESCE(SUM(total_amount - paid_amount),0) AS payables FROM purchase_invoices WHERE company_id = ?`,
      [companyId]
    );

    const bgRow = await queryOne(
      `SELECT COALESCE(SUM(amount),0) AS bg_exposure FROM bank_guarantees WHERE company_id = ? AND status IN ('active','expiring_soon') ${pCond}`,
      pArgs
    );

    const lcRow = await queryOne(
      `SELECT COALESCE(SUM(amount),0) AS lc_exposure FROM letters_of_credit WHERE company_id = ? AND status = 'active' ${pCond}`,
      pArgs
    );

    const macRow = await queryOne(
      `SELECT COUNT(*) AS total_mac,
              SUM(CASE WHEN status='active' THEN 1 ELSE 0 END) AS active_mac
       FROM machinery_assets WHERE company_id = ? ${pCond}`,
      pArgs
    );

    const portfolio = await query(
      `SELECT id, code, name, client_name, contract_value, budget_amount, spent_amount, progress_pct, status
       FROM projects WHERE company_id = ? ORDER BY id ASC`,
      [companyId]
    );

    const anomalies = await query(
      `SELECT id, module_key, severity, title, description, entity_ref, status, detected_at
       FROM ai_anomaly_alerts WHERE company_id = ? ORDER BY detected_at DESC LIMIT 8`,
      [companyId]
    );

    const recentNotifications = await query(
      `SELECT id, module_key, priority, title, message, link_route, is_read, created_at
       FROM notifications WHERE company_id = ? ORDER BY created_at DESC LIMIT 6`,
      [companyId]
    );

    const recentActivity = await query(
      `SELECT a.id, a.module_key, a.action, a.summary, a.source, a.created_at, u.full_name
       FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
       WHERE a.company_id = ? ORDER BY a.created_at DESC LIMIT 8`,
      [companyId]
    );

    const pendingApprovals = await query(
      `SELECT id, po_no AS code, total_amount AS amount, 'Purchase Order' AS type, created_at, CONCAT('/purchase/orders/', id) AS route
       FROM purchase_orders WHERE company_id = ? AND status = 'pending_approval'
       UNION ALL
       SELECT id, dpr_no AS code, actual_cost AS amount, 'DPR' AS type, created_at, CONCAT('/dpr/', id) AS route
       FROM dpr_reports WHERE company_id = ? AND status = 'submitted'
       ORDER BY created_at DESC LIMIT 8`,
      [companyId, companyId]
    );

    const utilizationPct = macRow?.total_mac > 0
      ? Math.round((Number(macRow.active_mac) / Number(macRow.total_mac)) * 100)
      : 71;

    res.json({
      success: true,
      data: {
        kpis: {
          totalProjects: Number(projStats?.total_projects || 0),
          activeProjects: Number(projStats?.active_projects || 0),
          totalProjectValue: Number(projStats?.total_project_value || 0),
          purchaseValue: Number(poStats?.purchase_value || 0),
          inventoryValue: Number(invStats?.inventory_value || 0),
          pendingApprovals: Number(pendingApprovals.length),
          pendingRaBillsCount: Number(raStats?.pending_ra_count || 0),
          pendingRaBillsValue: Number(raStats?.pending_ra_value || 0),
          receivables: Number(raStats?.receivables || 0),
          payables: Number(payablesRow?.payables || 0),
          bgExposure: Number(bgRow?.bg_exposure || 0),
          lcExposure: Number(lcRow?.lc_exposure || 0),
          machineryUtilization: utilizationPct,
        },
        portfolio,
        anomalies,
        pendingActions: pendingApprovals,
        recentNotifications,
        recentActivity,
      },
    });
  })
);

router.get(
  '/dashboard/charts',
  requirePermission('dashboard', 'view'),
  asyncHandler(async (req, res) => {
    const companyId = req.user.company_id;
    const projects = await query(
      `SELECT code, name, progress_pct, budget_amount, spent_amount FROM projects WHERE company_id = ?`,
      [companyId]
    );
    const cashFlow = await query(
      `SELECT month_label, expected_receipts, planned_payments, projected_closing_cash
       FROM cash_flow_forecasts WHERE company_id = ? ORDER BY sort_order ASC`,
      [companyId]
    );
    const tenders = await query(
      `SELECT status, COUNT(*) AS count, COALESCE(SUM(estimated_value),0) AS value
       FROM tenders WHERE company_id = ? GROUP BY status`,
      [companyId]
    );
    res.json({
      success: true,
      data: {
        projectProgress: projects,
        budgetVsActual: projects.map((p) => ({
          code: p.code,
          budget: Number(p.budget_amount),
          actual: Number(p.spent_amount),
        })),
        receivablesVsPayables: cashFlow,
        tenderDistribution: tenders,
      },
    });
  })
);

router.get(
  '/search',
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim();
    const companyId = req.user.company_id;
    if (!q) return res.json({ success: true, data: [] });
    const like = `%${q}%`;

    const [projects, pos, bills, materials, tenders, machines] = await Promise.all([
      query(`SELECT id, code AS title, name AS subtitle, 'Project' AS category, '/projects' AS route FROM projects WHERE company_id=? AND (code LIKE ? OR name LIKE ?) LIMIT 4`, [companyId, like, like]),
      query(`SELECT id, po_no AS title, CONCAT('₹', total_amount) AS subtitle, 'Purchase Order' AS category, CONCAT('/purchase/orders/', id) AS route FROM purchase_orders WHERE company_id=? AND po_no LIKE ? LIMIT 4`, [companyId, like]),
      query(`SELECT id, bill_no AS title, work_portion AS subtitle, 'RA Bill' AS category, CONCAT('/sales/ra-bills/', id) AS route FROM ra_bills WHERE company_id=? AND (bill_no LIKE ? OR work_portion LIKE ?) LIMIT 4`, [companyId, like, like]),
      query(`SELECT id, item_code AS title, name AS subtitle, 'Inventory' AS category, CONCAT('/inventory/item/', id) AS route FROM materials WHERE company_id=? AND (item_code LIKE ? OR name LIKE ?) LIMIT 4`, [companyId, like, like]),
      query(`SELECT id, tender_no AS title, title AS subtitle, 'Tender' AS category, CONCAT('/tendering/tenders/', id) AS route FROM tenders WHERE company_id=? AND (tender_no LIKE ? OR title LIKE ?) LIMIT 4`, [companyId, like, like]),
      query(`SELECT id, asset_code AS title, name AS subtitle, 'Machinery' AS category, CONCAT('/machinery/assets/', id) AS route FROM machinery_assets WHERE company_id=? AND (asset_code LIKE ? OR name LIKE ?) LIMIT 4`, [companyId, like, like]),
    ]);

    res.json({
      success: true,
      data: [...projects, ...pos, ...bills, ...materials, ...tenders, ...machines],
    });
  })
);

export default router;
