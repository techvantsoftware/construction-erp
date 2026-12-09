import fs from 'fs';
import admin from 'firebase-admin';
import { env } from '../config/env.js';
import { query } from '../config/db.js';

let fcmReady = false;

if (env.fcmServiceAccountPath && fs.existsSync(env.fcmServiceAccountPath)) {
  try {
    const serviceAccount = JSON.parse(fs.readFileSync(env.fcmServiceAccountPath, 'utf8'));
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
    fcmReady = true;
  } catch (err) {
    console.warn('[FCM] Failed to initialize Firebase Admin:', err.message);
  }
}

export async function dispatchPushNotification({ companyId, userId = null, title, body, route = '/notifications' }) {
  if (!fcmReady) return { sent: 0, skipped: true };

  const sql = userId
    ? 'SELECT fcm_token FROM fcm_device_tokens WHERE user_id = ?'
    : `SELECT dt.fcm_token FROM fcm_device_tokens dt JOIN users u ON u.id = dt.user_id WHERE u.company_id = ?`;
  const rows = await query(sql, [userId || companyId]);
  const tokens = rows.map((r) => r.fcm_token).filter(Boolean);
  if (tokens.length === 0) return { sent: 0 };

  const resp = await admin.messaging().sendEachForMulticast({
    tokens,
    notification: { title, body },
    data: { route },
  });
  return { sent: resp.successCount, failed: resp.failureCount };
}
