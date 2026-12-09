import crypto from 'crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { authenticator } from 'otplib';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { query, queryOne } from '../../config/db.js';
import { authenticate } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { logAudit } from '../../utils/audit.js';
import { badRequest, unauthorized } from '../../utils/errors.js';

const router = express.Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  device_name: z.string().optional(),
  totp_code: z.string().optional(),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, companyId: user.company_id, role: user.role_name },
    env.jwt.accessSecret,
    { expiresIn: env.jwt.accessExpiresIn }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { sub: user.id, type: 'refresh' },
    env.jwt.refreshSecret,
    { expiresIn: env.jwt.refreshExpiresIn }
  );
}

async function getUserPermissionsMap(roleId) {
  const perms = await query(
    `SELECT p.module_key, p.action_key
     FROM role_permissions rp
     JOIN permissions p ON p.id = rp.permission_id
     WHERE rp.role_id = ? AND rp.allowed = 1`,
    [roleId]
  );
  const map = {};
  for (const row of perms) {
    if (!map[row.module_key]) map[row.module_key] = {};
    map[row.module_key][row.action_key] = true;
  }
  return map;
}

router.post(
  '/login',
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password, device_name: deviceName, totp_code: totpCode } = req.body;
    const user = await queryOne(
      `SELECT u.*, r.name AS role_name, c.name AS company_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       JOIN companies c ON c.id = u.company_id
       WHERE u.email = ?`,
      [email.toLowerCase().trim()]
    );

    if (!user || user.status !== 'active') {
      throw unauthorized('Invalid credentials or inactive account');
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) throw unauthorized('Invalid email or password');

    if (user.two_factor_enabled && user.two_factor_secret) {
      if (!totpCode || !authenticator.check(totpCode, user.two_factor_secret)) {
        throw unauthorized('Valid 2FA TOTP code required');
      }
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await query(
      `INSERT INTO refresh_tokens (user_id, token_hash, device_name, ip_address, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
      [user.id, hashToken(refreshToken), deviceName || 'Web Browser', req.ip, expiresAt]
    );
    await query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);

    const permissions = await getUserPermissionsMap(user.role_id);
    await logAudit({
      companyId: user.company_id,
      userId: user.id,
      moduleKey: 'auth',
      entityType: 'user',
      entityId: user.id,
      action: 'LOGIN',
      summary: `${user.full_name} signed in as ${user.role_name}`,
      ipAddress: req.ip,
      source: deviceName?.toLowerCase().includes('flutter') ? 'mobile' : 'web',
    });

    res.json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          company_id: user.company_id,
          company_name: user.company_name,
          branch_id: user.branch_id,
          full_name: user.full_name,
          email: user.email,
          phone: user.phone,
          role_id: user.role_id,
          role_name: user.role_name,
          two_factor_enabled: Boolean(user.two_factor_enabled),
        },
        permissions,
      },
    });
  })
);

router.post(
  '/refresh',
  validateBody(refreshSchema),
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body;
    let payload;
    try {
      payload = jwt.verify(refreshToken, env.jwt.refreshSecret);
    } catch {
      throw unauthorized('Invalid or expired refresh token');
    }

    const tokenHash = hashToken(refreshToken);
    const stored = await queryOne(
      `SELECT * FROM refresh_tokens WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > NOW()`,
      [tokenHash]
    );
    if (!stored) throw unauthorized('Refresh token revoked or expired');

    const user = await queryOne(
      `SELECT u.*, r.name AS role_name, c.name AS company_name
       FROM users u JOIN roles r ON r.id = u.role_id JOIN companies c ON c.id = u.company_id
       WHERE u.id = ? AND u.status = 'active'`,
      [payload.sub]
    );
    if (!user) throw unauthorized('User not active');

    await query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = ?', [stored.id]);
    const newAccessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await query(
      `INSERT INTO refresh_tokens (user_id, token_hash, device_name, ip_address, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
      [user.id, hashToken(newRefreshToken), stored.device_name, req.ip, expiresAt]
    );

    res.json({
      success: true,
      data: { accessToken: newAccessToken, refreshToken: newRefreshToken },
    });
  })
);

router.post(
  '/logout',
  authenticate,
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body || {};
    if (refreshToken) {
      await query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = ?', [
        hashToken(refreshToken),
      ]);
    }
    res.json({ success: true, data: { loggedOut: true } });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const branches = await query('SELECT id, code, name, is_head_office FROM branches WHERE company_id = ?', [
      req.user.company_id,
    ]);
    const activeFy = await queryOne(
      'SELECT id, label, start_date, end_date FROM financial_years WHERE company_id = ? AND is_active = 1 LIMIT 1',
      [req.user.company_id]
    );
    res.json({
      success: true,
      data: {
        user: req.user,
        branches,
        activeFinancialYear: activeFy,
      },
    });
  })
);

router.post(
  '/2fa/setup',
  authenticate,
  asyncHandler(async (req, res) => {
    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(req.user.email, 'Techvant Construction ERP', secret);
    await query('UPDATE users SET two_factor_secret = ? WHERE id = ?', [secret, req.user.id]);
    res.json({ success: true, data: { secret, otpauthUrl } });
  })
);

router.post(
  '/2fa/enable',
  authenticate,
  asyncHandler(async (req, res) => {
    const { code } = req.body;
    const user = await queryOne('SELECT two_factor_secret FROM users WHERE id = ?', [req.user.id]);
    if (!user?.two_factor_secret || !authenticator.check(String(code || ''), user.two_factor_secret)) {
      throw badRequest('Invalid verification code');
    }
    await query('UPDATE users SET two_factor_enabled = 1 WHERE id = ?', [req.user.id]);
    res.json({ success: true, data: { two_factor_enabled: true } });
  })
);

export default router;
