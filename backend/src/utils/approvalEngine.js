import { badRequest, notFound } from './errors.js';

/**
 * Initiates an approval workflow instance based on configured approval_rules.
 */
export async function startApprovalWorkflow(conn, {
  companyId,
  moduleKey,
  entityId,
  entityCode,
  amount = 0,
  requestedBy,
}) {
  const [rules] = await conn.query(
    `SELECT * FROM approval_rules
     WHERE company_id = ? AND module_key = ? AND is_enabled = 1
       AND min_amount <= ? AND (max_amount IS NULL OR max_amount >= ?)
     ORDER BY step_order ASC`,
    [companyId, moduleKey, amount, amount]
  );

  if (rules.length === 0) return null;

  const [instRes] = await conn.query(
    `INSERT INTO approval_instances (company_id, module_key, entity_id, entity_code, amount, requested_by, current_step, status)
     VALUES (?, ?, ?, ?, ?, ?, 1, 'pending')`,
    [companyId, moduleKey, entityId, entityCode, amount, requestedBy]
  );
  const instanceId = instRes.insertId;

  for (let i = 0; i < rules.length; i += 1) {
    const r = rules[i];
    await conn.query(
      `INSERT INTO approval_steps (instance_id, step_order, step_title, approver_role_id, action)
       VALUES (?, ?, ?, ?, 'pending')`,
      [instanceId, i + 1, r.rule_name, r.approver_role_id]
    );
  }

  return instanceId;
}

/**
 * Advances or rejects an active approval instance.
 */
export async function processApprovalAction(conn, {
  companyId,
  moduleKey,
  entityId,
  userId,
  decision, // 'approved' | 'rejected'
  remarks = '',
}) {
  if (!['approved', 'rejected'].includes(decision)) {
    throw badRequest('Decision must be approved or rejected');
  }

  const [instances] = await conn.query(
    `SELECT * FROM approval_instances
     WHERE company_id = ? AND module_key = ? AND entity_id = ? AND status = 'pending'
     ORDER BY id DESC LIMIT 1 FOR UPDATE`,
    [companyId, moduleKey, entityId]
  );
  const instance = instances[0];
  if (!instance) throw notFound('No pending approval workflow found for this record');

  const [steps] = await conn.query(
    `SELECT * FROM approval_steps WHERE instance_id = ? ORDER BY step_order ASC`,
    [instance.id]
  );
  const pendingStep = steps.find((s) => s.action === 'pending');
  if (!pendingStep) throw badRequest('All approval steps are already completed');

  await conn.query(
    `UPDATE approval_steps SET action = ?, acted_by = ?, remarks = ?, acted_at = NOW() WHERE id = ?`,
    [decision, userId, remarks, pendingStep.id]
  );

  let finalStatus = 'pending';
  if (decision === 'rejected') {
    finalStatus = 'rejected';
    await conn.query(`UPDATE approval_instances SET status = 'rejected' WHERE id = ?`, [instance.id]);
  } else {
    const remaining = steps.filter((s) => s.id !== pendingStep.id && s.action === 'pending');
    if (remaining.length === 0) {
      finalStatus = 'approved';
      await conn.query(`UPDATE approval_instances SET status = 'approved' WHERE id = ?`, [instance.id]);
    } else {
      await conn.query(
        `UPDATE approval_instances SET current_step = ? WHERE id = ?`,
        [remaining[0].step_order, instance.id]
      );
    }
  }

  return { instanceId: instance.id, finalStatus };
}
