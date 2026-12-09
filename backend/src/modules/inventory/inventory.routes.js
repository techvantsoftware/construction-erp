import express from 'express';
import { z } from 'zod';
import { query, queryOne, withTransaction } from '../../config/db.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { generateQrDataUrl } from '../../utils/export.js';
import { badRequest, notFound } from '../../utils/errors.js';

const router = express.Router();
router.use(authenticate);

router.get('/inventory/dashboard', requirePermission('inventory', 'view'), asyncHandler(async (req, res) => {
  const companyId = req.user.company_id;
  const stats = await queryOne(
    `SELECT COUNT(DISTINCT m.id) AS total_items,
            COALESCE(SUM(s.qty_on_hand * s.avg_unit_cost),0) AS total_value
     FROM materials m
     LEFT JOIN inventory_stock s ON s.material_id = m.id
     WHERE m.company_id = ?`,
    [companyId]
  );
  const lowStock = await query(
    `SELECT m.id, m.item_code, m.name, m.min_stock_level, COALESCE(SUM(s.qty_on_hand),0) AS qty_on_hand
     FROM materials m LEFT JOIN inventory_stock s ON s.material_id = m.id
     WHERE m.company_id = ? GROUP BY m.id HAVING qty_on_hand <= m.min_stock_level`,
    [companyId]
  );
  const byCondition = await query(
    `SELECT s.condition_status, COUNT(*) AS line_count, COALESCE(SUM(s.qty_on_hand * s.avg_unit_cost),0) AS total_value
     FROM inventory_stock s JOIN materials m ON m.id = s.material_id WHERE m.company_id = ? GROUP BY s.condition_status`,
    [companyId]
  );
  res.json({ success: true, data: { stats, lowStockCount: lowStock.length, lowStock, byCondition } });
}));

router.get('/inventory/items', requirePermission('inventory', 'view'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT m.*, c.name AS category_name, u.code AS uom_code,
            COALESCE((SELECT SUM(s.qty_on_hand) FROM inventory_stock s WHERE s.material_id = m.id), 0) AS total_qty
     FROM materials m
     LEFT JOIN material_categories c ON c.id = m.category_id
     JOIN units_of_measure u ON u.id = m.uom_id
     WHERE m.company_id = ? ORDER BY m.id ASC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

router.post('/inventory/items', requirePermission('inventory', 'create'), validateBody(z.object({
  item_code: z.string().min(2),
  name: z.string().min(2),
  uom_id: z.number().int(),
  category_id: z.number().int().optional(),
  min_stock_level: z.number().nonnegative().default(0),
  standard_rate: z.number().nonnegative().default(0),
  specification: z.string().optional(),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const qr = `MAT-${b.item_code}-${Date.now().toString().slice(-4)}`;
  const r = await query(
    `INSERT INTO materials (company_id, category_id, uom_id, item_code, qr_code, name, specification, min_stock_level, standard_rate)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.user.company_id, b.category_id || null, b.uom_id, b.item_code, qr, b.name, b.specification || null, b.min_stock_level, b.standard_rate]
  );
  res.status(201).json({ success: true, data: await queryOne('SELECT * FROM materials WHERE id = ?', [r.insertId]) });
}));

router.get('/inventory/items/:id', requirePermission('inventory', 'view'), asyncHandler(async (req, res) => {
  const item = await queryOne(
    `SELECT m.*, c.name AS category_name, u.code AS uom_code
     FROM materials m LEFT JOIN material_categories c ON c.id = m.category_id JOIN units_of_measure u ON u.id = m.uom_id
     WHERE (m.id = ? OR m.item_code = ? OR m.qr_code = ?) AND m.company_id = ?`,
    [Number(req.params.id) || 0, req.params.id, req.params.id, req.user.company_id]
  );
  if (!item) throw notFound('Inventory item not found');
  const stockByLocation = await query(
    `SELECT s.*, l.code AS location_code, l.name AS location_name
     FROM inventory_stock s JOIN inventory_locations l ON l.id = s.location_id WHERE s.material_id = ?`,
    [item.id]
  );
  const ledger = await query(
    `SELECT sl.*, l.name AS location_name FROM stock_ledger sl JOIN inventory_locations l ON l.id = sl.location_id
     WHERE sl.material_id = ? ORDER BY sl.created_at DESC LIMIT 20`,
    [item.id]
  );
  const qrDataUrl = await generateQrDataUrl(item.qr_code);
  res.json({ success: true, data: { item, stockByLocation, ledger, qrDataUrl } });
}));

router.get('/inventory/locations', requirePermission('inventory', 'view'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT l.*, p.code AS project_code,
            COALESCE(SUM(s.qty_on_hand * s.avg_unit_cost),0) AS stock_value,
            COUNT(DISTINCT s.material_id) AS item_count
     FROM inventory_locations l
     LEFT JOIN projects p ON p.id = l.project_id
     LEFT JOIN inventory_stock s ON s.location_id = l.id
     WHERE l.company_id = ? GROUP BY l.id`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

router.get('/inventory/transfers', requirePermission('inventory', 'view'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT t.*, lf.name AS from_location, lt.name AS to_location
     FROM material_transfers t
     JOIN inventory_locations lf ON lf.id = t.from_location_id
     JOIN inventory_locations lt ON lt.id = t.to_location_id
     WHERE t.company_id = ? ORDER BY t.id DESC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

router.post('/inventory/transfers', requirePermission('inventory', 'create'), validateBody(z.object({
  from_location_id: z.number().int(),
  to_location_id: z.number().int(),
  transfer_date: z.string(),
  remarks: z.string().optional(),
  client_mutation_id: z.string().optional(),
  items: z.array(z.object({ material_id: z.number().int(), qty: z.number().positive() })).min(1),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  if (b.from_location_id === b.to_location_id) throw badRequest('Source and destination locations must differ');

  const created = await withTransaction(async (conn) => {
    const trfNo = `TRF-2026-${String(Date.now()).slice(-4)}`;
    const [r] = await conn.query(
      `INSERT INTO material_transfers (company_id, transfer_no, from_location_id, to_location_id, transfer_date, status, requested_by, remarks, client_mutation_id)
       VALUES (?, ?, ?, ?, ?, 'completed', ?, ?, ?)`,
      [req.user.company_id, trfNo, b.from_location_id, b.to_location_id, b.transfer_date, req.user.id, b.remarks || null, b.client_mutation_id || null]
    );

    for (const item of b.items) {
      const [srcRows] = await conn.query(
        `SELECT * FROM inventory_stock WHERE material_id = ? AND location_id = ? AND condition_status = 'good' FOR UPDATE`,
        [item.material_id, b.from_location_id]
      );
      const src = srcRows[0];
      if (!src || Number(src.qty_on_hand) < Number(item.qty)) {
        throw badRequest(`Insufficient stock for material ID ${item.material_id} at source location`);
      }

      await conn.query('INSERT INTO material_transfer_items (transfer_id, material_id, qty) VALUES (?, ?, ?)', [r.insertId, item.material_id, item.qty]);

      const newSrcBal = Number(src.qty_on_hand) - Number(item.qty);
      await conn.query('UPDATE inventory_stock SET qty_on_hand = ? WHERE id = ?', [newSrcBal, src.id]);
      await conn.query(
        `INSERT INTO stock_ledger (company_id, material_id, location_id, txn_type, ref_type, ref_id, ref_code, qty_delta, balance_after, unit_cost, created_by)
         VALUES (?, ?, ?, 'OUT_TRANSFER', 'transfer', ?, ?, ?, ?, ?, ?)`,
        [req.user.company_id, item.material_id, b.from_location_id, r.insertId, trfNo, -item.qty, newSrcBal, src.avg_unit_cost, req.user.id]
      );

      await conn.query(
        `INSERT INTO inventory_stock (material_id, location_id, qty_on_hand, condition_status, avg_unit_cost)
         VALUES (?, ?, ?, 'good', ?) ON DUPLICATE KEY UPDATE qty_on_hand = qty_on_hand + VALUES(qty_on_hand)`,
        [item.material_id, b.to_location_id, item.qty, src.avg_unit_cost]
      );
      const [dstRows] = await conn.query(`SELECT qty_on_hand FROM inventory_stock WHERE material_id = ? AND location_id = ? AND condition_status = 'good'`, [item.material_id, b.to_location_id]);
      await conn.query(
        `INSERT INTO stock_ledger (company_id, material_id, location_id, txn_type, ref_type, ref_id, ref_code, qty_delta, balance_after, unit_cost, created_by)
         VALUES (?, ?, ?, 'IN_TRANSFER', 'transfer', ?, ?, ?, ?, ?, ?)`,
        [req.user.company_id, item.material_id, b.to_location_id, r.insertId, trfNo, item.qty, dstRows[0].qty_on_hand, src.avg_unit_cost, req.user.id]
      );
    }

    const [rows] = await conn.query('SELECT * FROM material_transfers WHERE id = ?', [r.insertId]);
    return rows[0];
  });
  res.status(201).json({ success: true, data: created });
}));

router.get('/inventory/issues', requirePermission('inventory', 'view'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT i.*, p.code AS project_code, l.name AS location_name
     FROM material_issues i JOIN projects p ON p.id = i.project_id JOIN inventory_locations l ON l.id = i.location_id
     WHERE i.company_id = ? ORDER BY i.id DESC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

router.get('/inventory/valuation', requirePermission('inventory', 'view'), asyncHandler(async (req, res) => {
  const items = await query(
    `SELECT m.item_code, m.name, l.name AS location_name, s.condition_status, s.qty_on_hand, s.avg_unit_cost,
            (s.qty_on_hand * s.avg_unit_cost) AS total_value
     FROM inventory_stock s JOIN materials m ON m.id = s.material_id JOIN inventory_locations l ON l.id = s.location_id
     WHERE m.company_id = ? ORDER BY total_value DESC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: items });
}));

export default router;
