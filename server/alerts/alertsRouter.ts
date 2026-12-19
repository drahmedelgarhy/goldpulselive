import { Router, type Request, type Response } from 'express';
import { verifyAuthToken } from '../authService';
import { verifyFirebaseIdToken } from '../firebaseTokenVerifier';
import {
  countAlertsForDevice,
  deleteAlertById,
  getAlertById,
  getDeviceById,
  insertAlert,
  linkDeviceAndAlertsToUser,
  listAlertsForOwner,
  serializeAlert,
  setAlertActive,
  upsertDevice,
} from './alertsDb';

export const alertsRouter = Router();

const MAX_ALERTS_PER_DEVICE = 30;
const ALLOWED_CONDITIONS = new Set(['above', 'below', 'pct_change', 'daily_summary']);
const ALLOWED_TARGETS = new Set(['24', '22', '21', '18', '14', 'pound', 'XAU/USD', 'XAG/USD', 'BTC/USD']);

async function resolveOptionalUserId(req: Request): Promise<string | null> {
  const raw = req.headers.authorization || req.headers['x-auth-token'];
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const trimmed = raw.trim();
  const token = trimmed.toLowerCase().startsWith('bearer ') ? trimmed.slice(7).trim() : trimmed;
  if (!token) return null;

  const hmac = verifyAuthToken(token);
  if (hmac?.userId) return String(hmac.userId);

  try {
    const fb = await verifyFirebaseIdToken(token);
    if (fb?.uid) return String(fb.uid);
  } catch {
    // ignore invalid token for optional auth
  }
  return null;
}

function getDeviceHeader(req: Request): string | null {
  const h = req.headers['x-gp-device'];
  if (typeof h === 'string' && h.trim()) return h.trim();
  return null;
}

// POST /api/alerts/devices/register
alertsRouter.post('/devices/register', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const platform = body.platform === 'android' ? 'android' : body.platform === 'ios' ? 'ios' : null;
    if (!platform) {
      return res.status(400).json({ ok: false, error: 'INVALID_PLATFORM' });
    }
    const token = String(body.token || '').trim();
    if (!/^[a-fA-F0-9]{64,200}$/.test(token)) {
      return res.status(400).json({ ok: false, error: 'INVALID_DEVICE_TOKEN' });
    }
    const lang = body.lang === 'en' ? 'en' : 'ar';
    const tzRaw = typeof body.tz === 'string' && body.tz.trim() ? body.tz.trim().slice(0, 64) : 'Africa/Cairo';
    const userId = await resolveOptionalUserId(req);

    const device = upsertDevice({ platform, token, lang, tz: tzRaw, userId });
    return res.json({ ok: true, deviceId: device.id });
  } catch (err: any) {
    console.warn('[alerts] register device failed:', err?.message || err);
    return res.status(500).json({ ok: false, error: 'REGISTER_FAILED' });
  }
});

// GET /api/alerts/price
alertsRouter.get('/price', async (req: Request, res: Response) => {
  try {
    const deviceId = getDeviceHeader(req);
    const userId = await resolveOptionalUserId(req);
    if (!deviceId && !userId) {
      return res.status(401).json({ ok: false, error: 'AUTH_OR_DEVICE_REQUIRED' });
    }
    const rows = listAlertsForOwner({ deviceId, userId });
    return res.json({ ok: true, alerts: rows.map(serializeAlert) });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'LIST_FAILED' });
  }
});

// POST /api/alerts/price
alertsRouter.post('/price', async (req: Request, res: Response) => {
  try {
    const deviceId = getDeviceHeader(req);
    const userId = await resolveOptionalUserId(req);
    if (!deviceId) {
      return res.status(400).json({ ok: false, error: 'DEVICE_ID_REQUIRED' });
    }
    const device = getDeviceById(deviceId);
    if (!device) {
      return res.status(404).json({ ok: false, error: 'DEVICE_NOT_FOUND' });
    }
    if (countAlertsForDevice(deviceId) >= MAX_ALERTS_PER_DEVICE) {
      return res.status(429).json({ ok: false, error: 'MAX_ALERTS_REACHED' });
    }

    const body = req.body || {};
    const country = String(body.country || 'egypt').trim().toLowerCase().slice(0, 40);
    if (!/^[a-z0-9-]+$/.test(country)) {
      return res.status(400).json({ ok: false, error: 'INVALID_COUNTRY' });
    }
    const targetKey = String(body.targetKey || '').trim();
    if (!ALLOWED_TARGETS.has(targetKey)) {
      return res.status(400).json({ ok: false, error: 'INVALID_TARGET_KEY' });
    }
    const targetType = targetKey.includes('/') ? 'asset' : 'karat';
    const condition = String(body.condition || '').trim();
    if (!ALLOWED_CONDITIONS.has(condition)) {
      return res.status(400).json({ ok: false, error: 'INVALID_CONDITION' });
    }

    const targetValue = Number(body.targetValue ?? 0);
    if ((condition === 'above' || condition === 'below') && (!Number.isFinite(targetValue) || targetValue <= 0)) {
      return res.status(400).json({ ok: false, error: 'INVALID_TARGET_VALUE' });
    }

    const pctThreshold =
      condition === 'pct_change'
        ? Math.min(50, Math.max(0.1, Number(body.pctThreshold ?? 2) || 2))
        : null;
    const baselinePrice =
      condition === 'pct_change' && Number.isFinite(Number(body.baselinePrice)) && Number(body.baselinePrice) > 0
        ? Number(body.baselinePrice)
        : null;
    const summaryHour =
      condition === 'daily_summary'
        ? Math.min(23, Math.max(0, Math.floor(Number(body.summaryHour ?? 10))))
        : null;
    const repeatMode = body.repeatMode === 'daily' ? 'daily' : 'once';
    const cooldownMin = Math.min(1440, Math.max(5, Math.floor(Number(body.cooldownMin ?? 60) || 60)));

    const row = insertAlert({
      deviceId,
      userId: userId || device.user_id,
      country,
      targetType,
      targetKey,
      condition: condition as 'above' | 'below' | 'pct_change' | 'daily_summary',
      targetValue: Number.isFinite(targetValue) && targetValue > 0 ? targetValue : 0,
      pctThreshold,
      baselinePrice,
      summaryHour,
      repeatMode,
      cooldownMin,
    });

    return res.status(201).json({ ok: true, alert: serializeAlert(row) });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'CREATE_FAILED' });
  }
});

// PUT /api/alerts/price/:id
alertsRouter.put('/price/:id', async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id || '').trim();
    const deviceId = getDeviceHeader(req);
    const userId = await resolveOptionalUserId(req);
    const existing = getAlertById(id);
    if (!existing) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });

    const isOwner =
      (deviceId && existing.device_id === deviceId) ||
      (userId && existing.user_id && existing.user_id === userId);
    if (!isOwner) return res.status(403).json({ ok: false, error: 'FORBIDDEN' });

    const active = Boolean(req.body?.active);
    setAlertActive(id, active);
    const updated = getAlertById(id);
    return res.json({ ok: true, alert: updated ? serializeAlert(updated) : null });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'UPDATE_FAILED' });
  }
});

// DELETE /api/alerts/price/:id
alertsRouter.delete('/price/:id', async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id || '').trim();
    const deviceId = getDeviceHeader(req);
    const userId = await resolveOptionalUserId(req);
    const existing = getAlertById(id);
    if (!existing) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });

    const isOwner =
      (deviceId && existing.device_id === deviceId) ||
      (userId && existing.user_id && existing.user_id === userId);
    if (!isOwner) return res.status(403).json({ ok: false, error: 'FORBIDDEN' });

    deleteAlertById(id);
    return res.json({ ok: true });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'DELETE_FAILED' });
  }
});

// POST /api/alerts/link-user
alertsRouter.post('/link-user', async (req: Request, res: Response) => {
  try {
    const userId = await resolveOptionalUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'AUTH_REQUIRED' });
    const deviceId = getDeviceHeader(req) || String(req.body?.deviceId || '').trim();
    if (!deviceId) return res.status(400).json({ ok: false, error: 'DEVICE_ID_REQUIRED' });
    const device = getDeviceById(deviceId);
    if (!device) return res.status(404).json({ ok: false, error: 'DEVICE_NOT_FOUND' });
    linkDeviceAndAlertsToUser(deviceId, userId);
    return res.json({ ok: true });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'LINK_FAILED' });
  }
});
