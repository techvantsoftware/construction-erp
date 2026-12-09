import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query, queryOne } from '../config/db.js';
import { forbidden, unauthorized } from '../utils/errors.js';

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) throw unauthorized('Missing Bearer access token');

    const payload = jwt.verify(token, env.jwt.accessSecret);
    const user = await queryOne(
      `SELECT u.id, u.company_id, u.branch_id, u.role_id, u.full_name, u.email, u.status,
              r.name AS role_name, c.name AS company_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       JOIN companies c ON c.id = u.company_id
       WHERE u.id = ? AND u.status = 'active'`,
      [payload.sub]
    );
    if (!user) throw unauthorized('User account is inactive or not found');

    const perms = await query(
      `SELECT p.module_key, p.action_key
       FROM role_permissions rp
       JOIN permissions p ON p.id = rp.permission_id
       WHERE rp.role_id = ? AND rp.allowed = 1`,
      [user.role_id]
    );

    const permissionMap = {};
    for (const row of perms) {
      if (!permissionMap[row.module_key]) permissionMap[row.module_key] = {};
      permissionMap[row.module_key][row.action_key] = true;
    }

    req.user = {
      ...user,
      isSuperAdmin: user.role_name === 'Super Admin',
      isAdmin: ['Admin', 'Company Admin', 'Super Admin'].includes(user.role_name),
      permissions: permissionMap,
    };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      return next(unauthorized('Invalid or expired access token'));
    }
    next(err);
  }
}

export function requirePermission(moduleKey, actionKey = 'view') {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (req.user.isAdmin) return next();
    const allowed = req.user.permissions?.[moduleKey]?.[actionKey];
    if (!allowed) {
      return next(forbidden(`Missing permission ${moduleKey}:${actionKey}`));
    }
    return next();
  };
}

/**
 * Enforces project-level user access (Section 7 & 8) for non-admin users.
 */
export function enforceProjectAccess(getProjectId = (req) => req.params.id || req.body?.project_id || req.query?.project_id) {
  return async (req, _res, next) => {
    try {
      if (!req.user) return next(unauthorized());
      if (req.user.isAdmin) return next();
      const rawId = getProjectId(req);
      if (!rawId || rawId === 'all') return next();
      const projectId = Number(rawId);
      if (!projectId) return next();
      const row = await queryOne(
        `SELECT ptm.id FROM project_team_members ptm
         JOIN projects p ON p.id = ptm.project_id
         WHERE ptm.project_id = ? AND ptm.user_id = ? AND p.company_id = ?`,
        [projectId, req.user.id, req.user.company_id]
      );
      if (!row) return next(forbidden('User is not assigned to this project'));
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export function requireSuperAdmin(req, _res, next) {
  if (!req.user) return next(unauthorized());
  if (!req.user.isSuperAdmin) return next(forbidden('Super Admin privileges required'));
  return next();
}
