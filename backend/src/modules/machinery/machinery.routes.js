import express from 'express';
import { z } from 'zod';
import { query, queryOne, withTransaction } from '../../config/db.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { notFound } from '../../utils/errors.js';

const router = express.Router();
router.use(authenticate);

router.get('/machinery/assets', requirePermission('machinery', 'view'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT m.*, p.code AS project_code FROM machinery_assets m LEFT JOIN projects p ON p.id = m.project_id WHERE m.company_id = ? ORDER BY m.id ASC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

router.post('/machinery/assets', requirePermission('machinery', 'create'), validateBody(z.object({
  asset_code: z.string().min(2),
  name: z.string().min(2),
  category: z.string().min(2),
  project_id: z.number().int().optional(),
  registration_no: z.string().optional(),
  make_model: z.string().optional(),
  standard_avg_per_hr: z.number().positive().default(8.5),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const qr = `MAC-${b.asset_code}-${Date.now().toString().slice(-4)}`;
  const r = await query(
    `INSERT INTO machinery_assets (company_id, project_id, asset_code, qr_code, name, category, registration_no, make_model, standard_avg_per_hr)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.user.company_id, b.project_id || null, b.asset_code, qr, b.name, b.category, b.registration_no || null, b.make_model || null, b.standard_avg_per_hr]
  );
  res.status(201).json({ success: true, data: await queryOne('SELECT * FROM machinery_assets WHERE id = ?', [r.insertId]) });
}));

router.get('/machinery/assets/:id', requirePermission('machinery', 'view'), asyncHandler(async (req, res) => {
  const asset = await queryOne(
    `SELECT m.*, p.code AS project_code FROM machinery_assets m LEFT JOIN projects p ON p.id = m.project_id
     WHERE (m.id = ? OR m.asset_code = ? OR m.qr_code = ?) AND m.company_id = ?`,
    [Number(req.params.id) || 0, req.params.id, req.params.id, req.user.company_id]
  );
  if (!asset) throw notFound('Machinery asset not found');
  const [readings, fuelLogs, maintenance] = await Promise.all([
    query('SELECT * FROM machinery_readings WHERE asset_id = ? ORDER BY reading_date DESC LIMIT 20', [asset.id]),
    query('SELECT * FROM machinery_fuel_logs WHERE asset_id = ? ORDER BY log_date DESC LIMIT 20', [asset.id]),
    query('SELECT * FROM machinery_maintenance WHERE asset_id = ? ORDER BY scheduled_date DESC LIMIT 20', [asset.id]),
  ]);
  res.json({ success: true, data: { asset, readings, fuelLogs, maintenance } });
}));

router.get('/machinery/readings', requirePermission('machinery', 'view'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT r.*, a.asset_code, a.name AS asset_name, p.code AS project_code
     FROM machinery_readings r JOIN machinery_assets a ON a.id = r.asset_id LEFT JOIN projects p ON p.id = r.project_id
     WHERE a.company_id = ? ORDER BY r.reading_date DESC, r.id DESC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

router.post('/machinery/readings', requirePermission('machinery', 'create'), validateBody(z.object({
  asset_id: z.number().int(),
  project_id: z.number().int().optional(),
  reading_date: z.string(),
  opening_reading: z.number().nonnegative(),
  closing_reading: z.number().nonnegative(),
  client_mutation_id: z.string().optional(),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const hoursWorked = Math.max(0, Number(b.closing_reading) - Number(b.opening_reading));
  const created = await withTransaction(async (conn) => {
    const [r] = await conn.query(
      `INSERT INTO machinery_readings (asset_id, project_id, reading_date, opening_reading, closing_reading, hours_worked, recorded_by, client_mutation_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [b.asset_id, b.project_id || null, b.reading_date, b.opening_reading, b.closing_reading, hoursWorked, req.user.id, b.client_mutation_id || null]
    );
    await conn.query('UPDATE machinery_assets SET current_hours = GREATEST(current_hours, ?) WHERE id = ?', [b.closing_reading, b.asset_id]);
    const [rows] = await conn.query('SELECT * FROM machinery_readings WHERE id = ?', [r.insertId]);
    return rows[0];
  });
  res.status(201).json({ success: true, data: created });
}));

router.get('/machinery/fuel', requirePermission('machinery', 'view'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT f.*, a.asset_code, a.name AS asset_name, a.standard_avg_per_hr
     FROM machinery_fuel_logs f JOIN machinery_assets a ON a.id = f.asset_id
     WHERE a.company_id = ? ORDER BY f.log_date DESC, f.id DESC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

router.post('/machinery/fuel', requirePermission('machinery', 'create'), validateBody(z.object({
  asset_id: z.number().int(),
  project_id: z.number().int().optional(),
  log_date: z.string(),
  fuel_liters: z.number().positive(),
  cost_amount: z.number().nonnegative(),
  meter_reading: z.number().nonnegative(),
  hours_since_last: z.number().positive().default(8),
  client_mutation_id: z.string().optional(),
})), asyncHandler(async (req, res) => {
  const b = req.body;
  const created = await withTransaction(async (conn) => {
    const [assets] = await conn.query('SELECT * FROM machinery_assets WHERE id = ? AND company_id = ?', [b.asset_id, req.user.company_id]);
    const asset = assets[0];
    if (!asset) throw notFound('Machinery asset not found');

    const computedAvg = Number((b.fuel_liters / b.hours_since_last).toFixed(2));
    const isAnomaly = computedAvg > Number(asset.standard_avg_per_hr) * 1.15 ? 1 : 0;

    const [r] = await conn.query(
      `INSERT INTO machinery_fuel_logs (asset_id, project_id, log_date, fuel_liters, cost_amount, meter_reading, computed_avg, is_anomaly, recorded_by, client_mutation_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [b.asset_id, b.project_id || asset.project_id || null, b.log_date, b.fuel_liters, b.cost_amount, b.meter_reading, computedAvg, isAnomaly, req.user.id, b.client_mutation_id || null]
    );

    if (isAnomaly) {
      await conn.query(
        `INSERT INTO ai_anomaly_alerts (company_id, project_id, module_key, severity, title, description, entity_ref)
         VALUES (?, ?, 'machinery', 'high', ?, ?, ?)`,
        [req.user.company_id, asset.project_id, `Abnormal Fuel Burn on ${asset.asset_code}`, `Observed ${computedAvg} L/hr vs baseline ${asset.standard_avg_per_hr} L/hr.`, asset.asset_code]
      );
    }
    const [rows] = await conn.query('SELECT * FROM machinery_fuel_logs WHERE id = ?', [r.insertId]);
    return rows[0];
  });
  res.status(201).json({ success: true, data: created });
}));

router.get('/machinery/maintenance', requirePermission('machinery', 'view'), asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT mm.*, a.asset_code, a.name AS asset_name FROM machinery_maintenance mm
     JOIN machinery_assets a ON a.id = mm.asset_id WHERE a.company_id = ? ORDER BY mm.scheduled_date DESC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

export default router;
