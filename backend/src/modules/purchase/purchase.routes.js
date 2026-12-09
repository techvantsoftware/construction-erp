import express from 'express';
import { z } from 'zod';
import { query, queryOne, withTransaction } from '../../config/db.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { buildFilterWhere, paginatedQuery } from '../../utils/crudFactory.js';
import { processApprovalAction, startApprovalWorkflow } from '../../utils/approvalEngine.js';
import { logAudit } from '../../utils/audit.js';
import { badRequest, notFound } from '../../utils/errors.js';

const router = express.Router();
router.use(authenticate);

// Vendors
router.get('/vendors', requirePermission('purchase', 'view'), asyncHandler(async (req, res) => {
  const rows = await query('SELECT * FROM vendors WHERE company_id = ? ORDER BY name ASC', [req.user.company_id]);
  res.json({ success: true, data: rows });
}));

router.post('/vendors', requirePermission('purchase', 'create'), validateBody(z.object({
  vendor_code: z.string().min(2),
  name: z.string().min(2),
  category: z.string().optional(),
  gstin: z.string().optional(),
  pan: z.string().optional(),
  contact_person: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional(),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const r = await query(
    `INSERT INTO vendors (company_id, vendor_code, name, category, gstin, pan, contact_person, phone, email) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.user.company_id, b.vendor_code, b.name, b.category || null, b.gstin || null, b.pan || null, b.contact_person || null, b.phone || null, b.email || null]
  );
  res.status(201).json({ success: true, data: await queryOne('SELECT * FROM vendors WHERE id = ?', [r.insertId]) });
}));

// Purchase Requisitions (PR)
router.get('/purchase/requisitions', requirePermission('purchase', 'view'), asyncHandler(async (req, res) => {
  const { whereSql, params } = buildFilterWhere({ companyId: req.user.company_id, tableAlias: 'pr', filters: req.query, searchColumns: ['pr.pr_no', 'p.code'] });
  const { rows, meta } = await paginatedQuery({
    baseSelect: 'SELECT pr.*, p.code AS project_code, u.full_name AS requester_name',
    fromSql: 'FROM purchase_requisitions pr JOIN projects p ON p.id = pr.project_id JOIN users u ON u.id = pr.requested_by',
    whereSql,
    params,
    orderBy: 'pr.id DESC',
    page: req.query.page,
    limit: req.query.limit,
  });
  res.json({ success: true, data: rows, meta });
}));

router.post('/purchase/requisitions', requirePermission('purchase', 'create'), validateBody(z.object({
  project_id: z.number().int(),
  site_id: z.number().int().optional(),
  required_date: z.string(),
  priority: z.enum(['normal', 'urgent', 'critical']).default('normal'),
  remarks: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  client_mutation_id: z.string().optional(),
  items: z.array(z.object({ material_id: z.number().int(), requested_qty: z.number().positive(), estimated_rate: z.number().nonnegative().default(0) })).min(1),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const created = await withTransaction(async (conn) => {
    if (b.client_mutation_id) {
      const [dup] = await conn.query('SELECT * FROM purchase_requisitions WHERE client_mutation_id = ?', [b.client_mutation_id]);
      if (dup[0]) return dup[0];
    }
    const prNo = `PR-2026-${String(Date.now()).slice(-4)}`;
    const [r] = await conn.query(
      `INSERT INTO purchase_requisitions (company_id, project_id, site_id, pr_no, requested_by, required_date, priority, status, remarks, latitude, longitude, client_mutation_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_approval', ?, ?, ?, ?)`,
      [req.user.company_id, b.project_id, b.site_id || null, prNo, req.user.id, b.required_date, b.priority, b.remarks || null, b.latitude || null, b.longitude || null, b.client_mutation_id || null]
    );
    for (const item of b.items) {
      await conn.query('INSERT INTO pr_items (pr_id, material_id, requested_qty, estimated_rate) VALUES (?, ?, ?, ?)', [r.insertId, item.material_id, item.requested_qty, item.estimated_rate]);
    }
    const [rows] = await conn.query('SELECT * FROM purchase_requisitions WHERE id = ?', [r.insertId]);
    return rows[0];
  });
  res.status(201).json({ success: true, data: created });
}));

// RFQs & Quotations & Comparison
router.get('/purchase/rfq', requirePermission('purchase', 'view'), asyncHandler(async (req, res) => {
  const rows = await query('SELECT r.*, pr.pr_no FROM rfqs r LEFT JOIN purchase_requisitions pr ON pr.id = r.pr_id WHERE r.company_id = ? ORDER BY r.id DESC', [req.user.company_id]);
  res.json({ success: true, data: rows });
}));

router.post('/purchase/rfq', requirePermission('purchase', 'create'), validateBody(z.object({
  pr_id: z.number().int().optional(),
  rfq_no: z.string().min(2),
  issue_date: z.string(),
  closing_date: z.string(),
  vendor_ids: z.array(z.number().int()).min(1),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const created = await withTransaction(async (conn) => {
    const [r] = await conn.query('INSERT INTO rfqs (company_id, pr_id, rfq_no, issue_date, closing_date) VALUES (?, ?, ?, ?, ?)', [req.user.company_id, b.pr_id || null, b.rfq_no, b.issue_date, b.closing_date]);
    for (const vid of b.vendor_ids) {
      await conn.query('INSERT INTO rfq_vendors (rfq_id, vendor_id) VALUES (?, ?)', [r.insertId, vid]);
    }
    const [rows] = await conn.query('SELECT * FROM rfqs WHERE id = ?', [r.insertId]);
    return rows[0];
  });
  res.status(201).json({ success: true, data: created });
}));

router.get('/purchase/quotations', requirePermission('purchase', 'view'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT q.*, v.name AS vendor_name, r.rfq_no FROM vendor_quotations q
     JOIN vendors v ON v.id = q.vendor_id JOIN rfqs r ON r.id = q.rfq_id
     WHERE q.company_id = ? ORDER BY q.id DESC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

router.get('/purchase/comparison', requirePermission('purchase', 'view'), asyncHandler(async (req, res) => {
  const wPrice = Number(req.query.w_price || 35);
  const wDelivery = Number(req.query.w_delivery || 25);
  const wQuality = Number(req.query.w_quality || 20);
  const wQap = Number(req.query.w_qap || 10);
  const wPast = Number(req.query.w_past || 10);
  const totalWeight = wPrice + wDelivery + wQuality + wQap + wPast || 100;

  const quotes = await query(
    `SELECT q.*, v.name AS vendor_name, v.rating AS past_perf_rating, r.rfq_no
     FROM vendor_quotations q JOIN vendors v ON v.id = q.vendor_id JOIN rfqs r ON r.id = q.rfq_id
     WHERE q.company_id = ?`,
    [req.user.company_id]
  );

  const minAmt = Math.min(...quotes.map((q) => Number(q.total_amount) || 1), 1);
  const scored = quotes.map((q) => {
    const priceScore = (minAmt / Math.max(Number(q.total_amount), 1)) * 100;
    const delivScore = Math.max(40, 100 - Number(q.delivery_days) * 4);
    const pastScore = Number(q.past_perf_rating) * 20;
    const weighted =
      (priceScore * wPrice + delivScore * wDelivery + Number(q.quality_score) * wQuality + Number(q.qap_tpi_score) * wQap + pastScore * wPast) /
      totalWeight;
    return { ...q, computed_score: Number(weighted.toFixed(2)) };
  }).sort((a, b) => b.computed_score - a.computed_score);

  res.json({ success: true, data: { weights: { wPrice, wDelivery, wQuality, wQap, wPast }, comparison: scored, recommended: scored[0] || null } });
}));

// Purchase Orders & Approval Workflow
router.get('/purchase/orders', requirePermission('purchase', 'view'), asyncHandler(async (req, res) => {
  const { whereSql, params } = buildFilterWhere({ companyId: req.user.company_id, tableAlias: 'po', filters: req.query, searchColumns: ['po.po_no', 'v.name', 'p.code'], dateColumn: 'po_date' });
  const { rows, meta } = await paginatedQuery({
    baseSelect: 'SELECT po.*, p.code AS project_code, v.name AS vendor_name',
    fromSql: 'FROM purchase_orders po JOIN projects p ON p.id = po.project_id JOIN vendors v ON v.id = po.vendor_id',
    whereSql,
    params,
    orderBy: 'po.id DESC',
    page: req.query.page,
    limit: req.query.limit,
  });
  res.json({ success: true, data: rows, meta });
}));

router.post('/purchase/orders', requirePermission('purchase', 'create'), validateBody(z.object({
  project_id: z.number().int(),
  site_id: z.number().int().optional(),
  vendor_id: z.number().int(),
  po_no: z.string().min(2),
  po_date: z.string(),
  expected_delivery_date: z.string(),
  payment_terms: z.string().optional(),
  items: z.array(z.object({ material_id: z.number().int(), ordered_qty: z.number().positive(), unit_rate: z.number().positive(), gst_pct: z.number().nonnegative().default(18) })).min(1),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const created = await withTransaction(async (conn) => {
    let subtotal = 0;
    let gstAmount = 0;
    for (const item of b.items) {
      const lineSub = item.ordered_qty * item.unit_rate;
      const lineGst = lineSub * (item.gst_pct / 100);
      subtotal += lineSub;
      gstAmount += lineGst;
    }
    const totalAmount = subtotal + gstAmount;
    const [r] = await conn.query(
      `INSERT INTO purchase_orders (company_id, project_id, site_id, vendor_id, po_no, po_date, expected_delivery_date, subtotal, gst_amount, total_amount, payment_terms, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_approval', ?)`,
      [req.user.company_id, b.project_id, b.site_id || null, b.vendor_id, b.po_no, b.po_date, b.expected_delivery_date, subtotal, gstAmount, totalAmount, b.payment_terms || '30 Days Credit', req.user.id]
    );
    for (const item of b.items) {
      const lineTotal = item.ordered_qty * item.unit_rate * (1 + item.gst_pct / 100);
      await conn.query(
        'INSERT INTO po_items (po_id, material_id, ordered_qty, unit_rate, gst_pct, line_total) VALUES (?, ?, ?, ?, ?, ?)',
        [r.insertId, item.material_id, item.ordered_qty, item.unit_rate, item.gst_pct, lineTotal]
      );
    }
    await startApprovalWorkflow(conn, { companyId: req.user.company_id, moduleKey: 'purchase_order', entityId: r.insertId, entityCode: b.po_no, amount: totalAmount, requestedBy: req.user.id });
    const [rows] = await conn.query('SELECT * FROM purchase_orders WHERE id = ?', [r.insertId]);
    return rows[0];
  });
  res.status(201).json({ success: true, data: created });
}));

router.get('/purchase/orders/:id', requirePermission('purchase', 'view'), asyncHandler(async (req, res) => {
  const po = await queryOne(
    `SELECT po.*, p.code AS project_code, p.name AS project_name, v.name AS vendor_name, v.gstin AS vendor_gstin
     FROM purchase_orders po JOIN projects p ON p.id = po.project_id JOIN vendors v ON v.id = po.vendor_id
     WHERE (po.id = ? OR po.po_no = ?) AND po.company_id = ?`,
    [Number(req.params.id) || 0, req.params.id, req.user.company_id]
  );
  if (!po) throw notFound('Purchase Order not found');
  const items = await query('SELECT pi.*, m.item_code, m.name AS material_name FROM po_items pi JOIN materials m ON m.id = pi.material_id WHERE pi.po_id = ?', [po.id]);
  const approvalSteps = await query(
    `SELECT s.*, r.name AS role_name, u.full_name AS actor_name
     FROM approval_instances i
     JOIN approval_steps s ON s.instance_id = i.id
     JOIN roles r ON r.id = s.approver_role_id
     LEFT JOIN users u ON u.id = s.acted_by
     WHERE i.company_id = ? AND i.module_key = 'purchase_order' AND i.entity_id = ?
     ORDER BY s.step_order ASC`,
    [req.user.company_id, po.id]
  );
  res.json({ success: true, data: { po, items, approvalSteps } });
}));

router.post('/purchase/orders/:id/decision', requirePermission('purchase', 'approve'), validateBody(z.object({ decision: z.enum(['approved', 'rejected']), remarks: z.string().optional() })), asyncHandler(async (req, res) => {
  const result = await withTransaction(async (conn) => {
    const [pos] = await conn.query('SELECT * FROM purchase_orders WHERE id = ? AND company_id = ? FOR UPDATE', [req.params.id, req.user.company_id]);
    const po = pos[0];
    if (!po) throw notFound('Purchase Order not found');
    const wf = await processApprovalAction(conn, { companyId: req.user.company_id, moduleKey: 'purchase_order', entityId: po.id, userId: req.user.id, decision: req.body.decision, remarks: req.body.remarks });
    if (wf.finalStatus === 'approved') {
      await conn.query("UPDATE purchase_orders SET status = 'approved' WHERE id = ?", [po.id]);
    } else if (wf.finalStatus === 'rejected') {
      await conn.query("UPDATE purchase_orders SET status = 'cancelled' WHERE id = ?", [po.id]);
    }
    await logAudit({ conn, companyId: req.user.company_id, userId: req.user.id, moduleKey: 'purchase', entityType: 'purchase_order', entityId: po.id, action: req.body.decision.toUpperCase(), summary: `${po.po_no} ${req.body.decision}` });
    return wf;
  });
  res.json({ success: true, data: result });
}));

// QAP, TPI, GRN (with atomic Stock Ledger posting)
router.get('/purchase/qap', requirePermission('purchase', 'view'), asyncHandler(async (req, res) => {
  const rows = await query('SELECT q.*, po.po_no FROM qap_records q JOIN purchase_orders po ON po.id = q.po_id WHERE q.company_id = ? ORDER BY q.id DESC', [req.user.company_id]);
  res.json({ success: true, data: rows });
}));

router.get('/purchase/tpi', requirePermission('purchase', 'view'), asyncHandler(async (req, res) => {
  const rows = await query('SELECT t.*, po.po_no FROM tpi_inspections t JOIN purchase_orders po ON po.id = t.po_id WHERE t.company_id = ? ORDER BY t.id DESC', [req.user.company_id]);
  res.json({ success: true, data: rows });
}));

router.get('/purchase/grn', requirePermission('purchase', 'view'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT g.*, po.po_no, p.code AS project_code, v.name AS vendor_name, l.name AS location_name
     FROM grns g JOIN purchase_orders po ON po.id = g.po_id JOIN projects p ON p.id = g.project_id
     JOIN vendors v ON v.id = g.vendor_id JOIN inventory_locations l ON l.id = g.location_id
     WHERE g.company_id = ? ORDER BY g.id DESC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

router.post('/purchase/grn', requirePermission('purchase', 'create'), validateBody(z.object({
  po_id: z.number().int(),
  location_id: z.number().int(),
  challan_no: z.string().optional(),
  received_date: z.string(),
  confirm_immediately: z.boolean().default(true),
  client_mutation_id: z.string().optional(),
  items: z.array(z.object({ material_id: z.number().int(), po_item_id: z.number().int().optional(), received_qty: z.number().positive(), accepted_qty: z.number().nonnegative(), rejected_qty: z.number().nonnegative().default(0) })).min(1),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const created = await withTransaction(async (conn) => {
    const [pos] = await conn.query('SELECT * FROM purchase_orders WHERE id = ? AND company_id = ?', [b.po_id, req.user.company_id]);
    const po = pos[0];
    if (!po) throw notFound('PO not found');
    const grnNo = `GRN-2026-${String(Date.now()).slice(-4)}`;
    const [r] = await conn.query(
      `INSERT INTO grns (company_id, project_id, site_id, po_id, vendor_id, location_id, grn_no, challan_no, received_date, received_by, status, client_mutation_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.company_id, po.project_id, po.site_id, po.id, po.vendor_id, b.location_id, grnNo, b.challan_no || null, b.received_date, req.user.id, b.confirm_immediately ? 'confirmed' : 'draft', b.client_mutation_id || null]
    );
    for (const item of b.items) {
      await conn.query(
        'INSERT INTO grn_items (grn_id, po_item_id, material_id, received_qty, accepted_qty, rejected_qty) VALUES (?, ?, ?, ?, ?, ?)',
        [r.insertId, item.po_item_id || null, item.material_id, item.received_qty, item.accepted_qty, item.rejected_qty]
      );
      if (b.confirm_immediately && item.accepted_qty > 0) {
        await conn.query(
          `INSERT INTO inventory_stock (material_id, location_id, qty_on_hand, condition_status, avg_unit_cost)
           VALUES (?, ?, ?, 'good', 0)
           ON DUPLICATE KEY UPDATE qty_on_hand = qty_on_hand + VALUES(qty_on_hand)`,
          [item.material_id, b.location_id, item.accepted_qty]
        );
        const [balRow] = await conn.query(
          `SELECT qty_on_hand FROM inventory_stock WHERE material_id = ? AND location_id = ? AND condition_status = 'good'`,
          [item.material_id, b.location_id]
        );
        await conn.query(
          `INSERT INTO stock_ledger (company_id, material_id, location_id, txn_type, ref_type, ref_id, ref_code, qty_delta, balance_after, created_by)
           VALUES (?, ?, ?, 'IN_GRN', 'grn', ?, ?, ?, ?, ?)`,
          [req.user.company_id, item.material_id, b.location_id, r.insertId, grnNo, item.accepted_qty, balRow[0].qty_on_hand, req.user.id]
        );
      }
    }
    if (b.confirm_immediately) {
      await conn.query("UPDATE purchase_orders SET status = 'partially_received' WHERE id = ? AND status = 'approved'", [po.id]);
    }
    const [rows] = await conn.query('SELECT * FROM grns WHERE id = ?', [r.insertId]);
    return rows[0];
  });
  res.status(201).json({ success: true, data: created });
}));

router.post('/purchase/grn/:id/confirm', requirePermission('purchase', 'approve'), asyncHandler(async (req, res) => {
  const result = await withTransaction(async (conn) => {
    const [grns] = await conn.query('SELECT * FROM grns WHERE id = ? AND company_id = ? FOR UPDATE', [req.params.id, req.user.company_id]);
    const grn = grns[0];
    if (!grn) throw notFound('GRN not found');
    if (grn.status === 'confirmed') throw badRequest('GRN already confirmed');

    const [items] = await conn.query('SELECT * FROM grn_items WHERE grn_id = ?', [grn.id]);
    for (const item of items) {
      if (Number(item.accepted_qty) > 0) {
        await conn.query(
          `INSERT INTO inventory_stock (material_id, location_id, qty_on_hand, condition_status, avg_unit_cost)
           VALUES (?, ?, ?, 'good', 0) ON DUPLICATE KEY UPDATE qty_on_hand = qty_on_hand + VALUES(qty_on_hand)`,
          [item.material_id, grn.location_id, item.accepted_qty]
        );
        const [balRow] = await conn.query(`SELECT qty_on_hand FROM inventory_stock WHERE material_id = ? AND location_id = ? AND condition_status = 'good'`, [item.material_id, grn.location_id]);
        await conn.query(
          `INSERT INTO stock_ledger (company_id, material_id, location_id, txn_type, ref_type, ref_id, ref_code, qty_delta, balance_after, created_by)
           VALUES (?, ?, ?, 'IN_GRN', 'grn', ?, ?, ?, ?, ?)`,
          [req.user.company_id, item.material_id, grn.location_id, grn.id, grn.grn_no, item.accepted_qty, balRow[0].qty_on_hand, req.user.id]
        );
      }
    }
    await conn.query("UPDATE grns SET status = 'confirmed' WHERE id = ?", [grn.id]);
    return { confirmed: true, grn_no: grn.grn_no };
  });
  res.json({ success: true, data: result });
}));

router.get('/purchase/supply-tracking', requirePermission('purchase', 'view'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT po.id, po.po_no, po.po_date, po.expected_delivery_date, po.total_amount, po.status,
            v.name AS vendor_name, p.code AS project_code,
            GREATEST(0, DATEDIFF(CURDATE(), po.expected_delivery_date)) AS delay_days
     FROM purchase_orders po JOIN vendors v ON v.id = po.vendor_id JOIN projects p ON p.id = po.project_id
     WHERE po.company_id = ? ORDER BY delay_days DESC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

export default router;
