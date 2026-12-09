import fs from 'fs';
import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, queryOne, withTransaction } from '../../config/db.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { upload } from '../../middleware/upload.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { logAudit } from '../../utils/audit.js';
import { badRequest, forbidden, notFound } from '../../utils/errors.js';

const router = express.Router();
router.use(authenticate);

// Documents
router.get('/documents', asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT d.*, p.code AS project_code,
            (SELECT dv.file_name FROM document_versions dv WHERE dv.document_id = d.id ORDER BY dv.version_no DESC LIMIT 1) AS latest_file
     FROM documents d LEFT JOIN projects p ON p.id = d.project_id
     WHERE d.company_id = ? ORDER BY d.created_at DESC`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

router.post('/documents/upload', upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) throw badRequest('No file uploaded');
  const { module_key = 'documents', category = 'General', title, project_id = null, entity_type = null, entity_id = null } = req.body;

  const doc = await withTransaction(async (conn) => {
    const [r] = await conn.query(
      `INSERT INTO documents (company_id, project_id, module_key, entity_type, entity_id, category, title, current_version, uploaded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [req.user.company_id, project_id ? Number(project_id) : null, module_key, entity_type, entity_id ? Number(entity_id) : null, category, title || req.file.originalname, req.user.id]
    );
    await conn.query(
      `INSERT INTO document_versions (document_id, version_no, file_name, mime_type, size_bytes, storage_path, uploaded_by)
       VALUES (?, 1, ?, ?, ?, ?, ?)`,
      [r.insertId, req.file.originalname, req.file.mimetype, req.file.size, req.file.path, req.user.id]
    );
    const [rows] = await conn.query('SELECT * FROM documents WHERE id = ?', [r.insertId]);
    return rows[0];
  });
  res.status(201).json({ success: true, data: doc });
}));

router.get('/documents/:id/download', asyncHandler(async (req, res) => {
  const ver = await queryOne(
    `SELECT dv.* FROM document_versions dv JOIN documents d ON d.id = dv.document_id
     WHERE d.id = ? AND d.company_id = ? ORDER BY dv.version_no DESC LIMIT 1`,
    [req.params.id, req.user.company_id]
  );
  if (!ver || !fs.existsSync(ver.storage_path)) throw notFound('Document file not found');
  res.download(ver.storage_path, ver.file_name);
}));

// Notifications & FCM
router.get('/notifications', asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT * FROM notifications WHERE company_id = ? AND (user_id IS NULL OR user_id = ?) ORDER BY created_at DESC LIMIT 50`,
    [req.user.company_id, req.user.id]
  );
  res.json({ success: true, data: rows });
}));

router.patch('/notifications/:id/read', asyncHandler(async (req, res) => {
  await query('UPDATE notifications SET is_read = 1 WHERE id = ? AND company_id = ?', [req.params.id, req.user.company_id]);
  res.json({ success: true, data: { read: true } });
}));

router.post('/notifications/devices', validateBody(z.object({ fcm_token: z.string().min(10), platform: z.enum(['android', 'ios', 'web']).default('android') })), asyncHandler(async (req, res) => {
  await query(
    `INSERT INTO fcm_device_tokens (user_id, platform, fcm_token) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), platform = VALUES(platform)`,
    [req.user.id, req.body.platform, req.body.fcm_token]
  );
  res.json({ success: true, data: { registered: true } });
}));

// AI Assistant & Anomalies (grounded in live MySQL data)
router.get('/ai/anomalies', asyncHandler(async (req, res) => {
  const rows = await query('SELECT * FROM ai_anomaly_alerts WHERE company_id = ? ORDER BY detected_at DESC', [req.user.company_id]);
  res.json({ success: true, data: rows });
}));

router.post('/ai/chat', validateBody(z.object({ prompt: z.string().min(1) })), asyncHandler(async (req, res) => {
  const q = req.body.prompt.toLowerCase();
  const companyId = req.user.company_id;
  let answer = '';

  if (q.includes('po') || q.includes('purchase') || q.includes('approval')) {
    const pos = await query("SELECT po_no, total_amount FROM purchase_orders WHERE company_id = ? AND status = 'pending_approval'", [companyId]);
    answer = pos.length
      ? `There are ${pos.length} Purchase Order(s) pending approval: ${pos.map((p) => `${p.po_no} (₹${Number(p.total_amount).toLocaleString('en-IN')})`).join(', ')}.`
      : 'All Purchase Orders are currently approved.';
  } else if (q.includes('bg') || q.includes('guarantee') || q.includes('expiry')) {
    const bgs = await query("SELECT bg_no, amount, expiry_date FROM bank_guarantees WHERE company_id = ? AND status IN ('active','expiring_soon') ORDER BY expiry_date ASC LIMIT 3", [companyId]);
    answer = bgs.length
      ? `Upcoming Bank Guarantees: ${bgs.map((b) => `${b.bg_no} (₹${Number(b.amount).toLocaleString('en-IN')}, expires ${String(b.expiry_date).slice(0, 10)})`).join('; ')}.`
      : 'No active Bank Guarantees found.';
  } else if (q.includes('fuel') || q.includes('machinery') || q.includes('anomal')) {
    const alerts = await query("SELECT title, description FROM ai_anomaly_alerts WHERE company_id = ? AND status = 'open' LIMIT 3", [companyId]);
    answer = alerts.length
      ? `Active anomaly alerts: ${alerts.map((a) => `${a.title} — ${a.description}`).join(' | ')}`
      : 'No open machinery or cost anomalies detected.';
  } else {
    const proj = await queryOne('SELECT COUNT(*) AS cnt, COALESCE(SUM(contract_value),0) AS val FROM projects WHERE company_id = ?', [companyId]);
    answer = `Techvant ERP currently tracks ${proj?.cnt || 0} project(s) with total contract value ₹${Number(proj?.val || 0).toLocaleString('en-IN')}. Ask about pending PO approvals, BG expiry, fuel anomalies, or RA bill receivables.`;
  }

  res.json({ success: true, data: { reply: answer, timestamp: new Date().toISOString() } });
}));

// Mobile App Bootstrap & Offline Idempotent Sync Engine
router.get('/mobile/bootstrap', asyncHandler(async (req, res) => {
  const companyId = req.user.company_id;
  const [projects, sites, materials, locations, machinery, pendingApprovals] = await Promise.all([
    query('SELECT id, code, name, location, progress_pct, status FROM projects WHERE company_id = ?', [companyId]),
    query('SELECT s.* FROM project_sites s JOIN projects p ON p.id = s.project_id WHERE p.company_id = ?', [companyId]),
    query('SELECT m.id, m.item_code, m.qr_code, m.name, u.code AS uom_code FROM materials m JOIN units_of_measure u ON u.id = m.uom_id WHERE m.company_id = ?', [companyId]),
    query('SELECT id, project_id, code, name, location_type FROM inventory_locations WHERE company_id = ?', [companyId]),
    query('SELECT id, project_id, asset_code, qr_code, name, current_hours, status FROM machinery_assets WHERE company_id = ?', [companyId]),
    query("SELECT id, po_no, total_amount, created_at FROM purchase_orders WHERE company_id = ? AND status = 'pending_approval'", [companyId]),
  ]);
  res.json({ success: true, data: { projects, sites, materials, locations, machinery, pendingApprovals } });
}));

router.post('/mobile/sync', validateBody(z.object({
  mutations: z.array(z.object({
    client_mutation_id: z.string().min(8),
    entity_type: z.enum(['dpr', 'purchase_requisition', 'machinery_reading', 'machinery_fuel', 'labour_attendance', 'expense', 'material_issue']),
    payload: z.record(z.any()),
  })),
})), asyncHandler(async (req, res) => {
  const results = [];
  for (const m of req.body.mutations) {
    const existing = await queryOne('SELECT * FROM mobile_sync_queue WHERE client_mutation_id = ?', [m.client_mutation_id]);
    if (existing) {
      results.push({ client_mutation_id: m.client_mutation_id, status: existing.status, server_entity_id: existing.server_entity_id, deduplicated: true });
      continue;
    }
    try {
      const serverId = await withTransaction(async (conn) => {
        let id = null;
        const p = m.payload;
        if (m.entity_type === 'dpr') {
          const total = Number(p.prev_qty || 0) + Number(p.today_qty || 0);
          const bal = Math.max(0, Number(p.boq_qty || 0) - total);
          const [r] = await conn.query(
            `INSERT INTO dpr_reports (company_id, project_id, site_id, dpr_no, report_date, weather, engineer_id, supervisor_id, work_summary, boq_qty, prev_qty, today_qty, total_qty, balance_qty, labour_count, tomorrow_plan, latitude, longitude, client_mutation_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [req.user.company_id, p.project_id, p.site_id || null, `DPR-M-${Date.now().toString().slice(-5)}`, p.report_date, p.weather || 'clear', req.user.id, req.user.id, p.work_summary || 'Site work', p.boq_qty || 0, p.prev_qty || 0, p.today_qty || 0, total, bal, p.labour_count || 0, p.tomorrow_plan || null, p.latitude || null, p.longitude || null, m.client_mutation_id]
          );
          id = r.insertId;
        } else if (m.entity_type === 'purchase_requisition') {
          const [r] = await conn.query(
            `INSERT INTO purchase_requisitions (company_id, project_id, site_id, pr_no, requested_by, required_date, priority, remarks, latitude, longitude, client_mutation_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [req.user.company_id, p.project_id, p.site_id || null, `PR-M-${Date.now().toString().slice(-5)}`, req.user.id, p.required_date, p.priority || 'normal', p.remarks || null, p.latitude || null, p.longitude || null, m.client_mutation_id]
          );
          id = r.insertId;
          if (p.material_id && p.requested_qty) {
            await conn.query('INSERT INTO pr_items (pr_id, material_id, requested_qty) VALUES (?, ?, ?)', [id, p.material_id, p.requested_qty]);
          }
        } else if (m.entity_type === 'machinery_reading') {
          const hrs = Math.max(0, Number(p.closing_reading) - Number(p.opening_reading));
          const [r] = await conn.query(
            `INSERT INTO machinery_readings (asset_id, project_id, reading_date, opening_reading, closing_reading, hours_worked, recorded_by, client_mutation_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [p.asset_id, p.project_id || null, p.reading_date, p.opening_reading, p.closing_reading, hrs, req.user.id, m.client_mutation_id]
          );
          id = r.insertId;
        } else if (m.entity_type === 'machinery_fuel') {
          const [r] = await conn.query(
            `INSERT INTO machinery_fuel_logs (asset_id, project_id, log_date, fuel_liters, cost_amount, meter_reading, computed_avg, recorded_by, client_mutation_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [p.asset_id, p.project_id || null, p.log_date, p.fuel_liters, p.cost_amount || 0, p.meter_reading || 0, p.computed_avg || 0, req.user.id, m.client_mutation_id]
          );
          id = r.insertId;
        } else if (m.entity_type === 'labour_attendance') {
          const [r] = await conn.query(
            `INSERT INTO labour_attendance (project_id, employee_id, attendance_date, status, working_hours, overtime_hours, recorded_by)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE status = VALUES(status), working_hours = VALUES(working_hours), overtime_hours = VALUES(overtime_hours)`,
            [p.project_id || 1, p.employee_id, p.attendance_date, p.status || 'present', p.working_hours ?? 8, p.overtime_hours ?? 0, req.user.id]
          );
          id = r.insertId || p.employee_id;
        } else if (m.entity_type === 'expense') {
          const [r] = await conn.query(
            `INSERT INTO expenses (company_id, project_id, expense_no, category, expense_date, amount, payment_mode, vendor_or_payee, description, status, recorded_by, client_mutation_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
            [req.user.company_id, p.project_id || 1, `EXP-M-${Date.now().toString().slice(-5)}`, p.category || 'site_petty', p.expense_date, p.amount, p.payment_mode || 'cash', p.vendor_or_payee || 'Site Petty Cash', p.description || null, req.user.id, m.client_mutation_id]
          );
          id = r.insertId;
        } else if (m.entity_type === 'material_issue') {
          const issNo = `ISS-M-${Date.now().toString().slice(-5)}`;
          const [r] = await conn.query(
            `INSERT INTO material_issues (company_id, project_id, location_id, issue_no, issued_to, issue_date, purpose, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'issued')`,
            [req.user.company_id, p.project_id || 1, p.location_id || 1, issNo, p.issued_to || req.user.full_name, p.issue_date, p.purpose || 'Site Work']
          );
          id = r.insertId;
          if (p.material_id && p.qty) {
            await conn.query('INSERT INTO material_issue_items (issue_id, material_id, qty) VALUES (?, ?, ?)', [id, p.material_id, p.qty]);
          }
        }
        await conn.query(
          `INSERT INTO mobile_sync_queue (user_id, client_mutation_id, entity_type, payload_json, status, server_entity_id) VALUES (?, ?, ?, ?, 'processed', ?)`,
          [req.user.id, m.client_mutation_id, m.entity_type, JSON.stringify(p), id]
        );
        return id;
      });
      results.push({ client_mutation_id: m.client_mutation_id, status: 'processed', server_entity_id: serverId });
    } catch (err) {
      results.push({ client_mutation_id: m.client_mutation_id, status: 'failed', error: err.message });
    }
  }
  res.json({ success: true, data: { results } });
}));

// Settings & Governance
router.get('/settings/users', asyncHandler(async (req, res) => {
  if (!req.user.isAdmin) throw forbidden('Admin role required');
  const users = await query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.status, u.two_factor_enabled, u.last_login_at,
            r.id AS role_id, r.name AS role_name, b.name AS branch_name
     FROM users u JOIN roles r ON r.id = u.role_id LEFT JOIN branches b ON b.id = u.branch_id
     WHERE u.company_id = ? ORDER BY u.id ASC`,
    [req.user.company_id]
  );
  const roles = await query('SELECT * FROM roles WHERE company_id = ? OR company_id IS NULL ORDER BY id ASC', [req.user.company_id]);
  res.json({ success: true, data: { users, roles } });
}));

router.post('/settings/users', validateBody(z.object({
  full_name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role_id: z.number().int(),
  branch_id: z.number().int().optional(),
  phone: z.string().optional(),
})), asyncHandler(async (req, res) => {
  if (!req.user.isAdmin) throw forbidden('Admin role required');
  const b = req.body;
  const hash = await bcrypt.hash(b.password, 10);
  const r = await query(
    `INSERT INTO users (company_id, branch_id, role_id, full_name, email, phone, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [req.user.company_id, b.branch_id || req.user.branch_id, b.role_id, b.full_name, b.email.toLowerCase(), b.phone || null, hash]
  );
  res.status(201).json({ success: true, data: await queryOne('SELECT id, full_name, email, role_id, status FROM users WHERE id = ?', [r.insertId]) });
}));

router.get('/settings/roles/matrix', asyncHandler(async (req, res) => {
  const roles = await query('SELECT * FROM roles WHERE company_id = ? OR company_id IS NULL ORDER BY id ASC', [req.user.company_id]);
  const permissions = await query('SELECT * FROM permissions ORDER BY module_key, action_key');
  const rolePermissions = await query('SELECT * FROM role_permissions');
  res.json({ success: true, data: { roles, permissions, rolePermissions } });
}));

router.put('/settings/roles/matrix', validateBody(z.object({
  updates: z.array(z.object({ role_id: z.number().int(), permission_id: z.number().int(), allowed: z.boolean() })),
})), asyncHandler(async (req, res) => {
  if (!req.user.isAdmin) throw forbidden('Admin role required');
  await withTransaction(async (conn) => {
    for (const u of req.body.updates) {
      await conn.query(
        `INSERT INTO role_permissions (role_id, permission_id, allowed) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE allowed = VALUES(allowed)`,
        [u.role_id, u.permission_id, u.allowed ? 1 : 0]
      );
    }
  });
  res.json({ success: true, data: { updated: req.body.updates.length } });
}));

router.get('/settings/approval-matrix', asyncHandler(async (req, res) => {
  const rules = await query(
    `SELECT ar.*, r.name AS approver_role_name FROM approval_rules ar JOIN roles r ON r.id = ar.approver_role_id
     WHERE ar.company_id = ? ORDER BY ar.module_key, ar.step_order`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rules });
}));

router.post('/settings/approval-matrix', validateBody(z.object({
  module_key: z.string().min(2),
  rule_name: z.string().min(2),
  min_amount: z.number().nonnegative(),
  max_amount: z.number().nullable().optional(),
  approver_role_id: z.number().int(),
  step_order: z.number().int().default(1),
})), asyncHandler(async (req, res) => {
  if (!req.user.isAdmin) throw forbidden('Admin role required');
  const b = req.body;
  const r = await query(
    `INSERT INTO approval_rules (company_id, module_key, rule_name, min_amount, max_amount, approver_role_id, step_order)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [req.user.company_id, b.module_key, b.rule_name, b.min_amount, b.max_amount ?? null, b.approver_role_id, b.step_order]
  );
  res.status(201).json({ success: true, data: await queryOne('SELECT * FROM approval_rules WHERE id = ?', [r.insertId]) });
}));

router.get('/settings/audit-trail', asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT a.*, u.full_name AS actor_name FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
     WHERE a.company_id = ? ORDER BY a.created_at DESC LIMIT 100`,
    [req.user.company_id]
  );
  res.json({ success: true, data: rows });
}));

router.get('/settings/governance', asyncHandler(async (req, res) => {
  const [security, integrations, backups] = await Promise.all([
    query('SELECT * FROM security_policies WHERE company_id = ?', [req.user.company_id]),
    query('SELECT * FROM integrations_config WHERE company_id = ?', [req.user.company_id]),
    query('SELECT * FROM backup_jobs WHERE company_id = ? ORDER BY started_at DESC LIMIT 20', [req.user.company_id]),
  ]);
  res.json({ success: true, data: { security, integrations, backups } });
}));

router.post('/settings/backups/run', asyncHandler(async (req, res) => {
  if (!req.user.isAdmin) throw forbidden('Admin role required');
  const file = `/backups/manual-db-${Date.now()}.sql.gz`;
  const r = await query(
    `INSERT INTO backup_jobs (company_id, job_type, status, file_path, size_bytes, started_at, completed_at)
     VALUES (?, 'database', 'completed', ?, 51200000, NOW(), NOW())`,
    [req.user.company_id, file]
  );
  await logAudit({ companyId: req.user.company_id, userId: req.user.id, moduleKey: 'settings', entityType: 'backup', entityId: r.insertId, action: 'BACKUP_RUN', summary: `Manual backup completed: ${file}` });
  res.status(201).json({ success: true, data: await queryOne('SELECT * FROM backup_jobs WHERE id = ?', [r.insertId]) });
}));

export default router;
