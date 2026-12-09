import { query } from '../config/db.js';

export async function logAudit({
  conn = null,
  companyId,
  userId = null,
  moduleKey,
  entityType,
  entityId = null,
  action,
  summary = null,
  oldValues = null,
  newValues = null,
  ipAddress = null,
  source = 'web',
}) {
  const sql = `
    INSERT INTO audit_logs
      (company_id, user_id, module_key, entity_type, entity_id, action, summary, old_values, new_values, ip_address, source)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  const params = [
    companyId,
    userId,
    moduleKey,
    entityType,
    entityId != null ? String(entityId) : null,
    action,
    summary,
    oldValues ? JSON.stringify(oldValues) : null,
    newValues ? JSON.stringify(newValues) : null,
    ipAddress,
    source,
  ];
  if (conn) {
    await conn.execute(sql, params);
  } else {
    await query(sql, params);
  }
}
