import express, { Request, Response, NextFunction } from 'express';
import {
  listUserPriceAlerts,
  upsertUserPriceAlert,
  deleteUserPriceAlert,
  listUserWatchlist,
  upsertUserWatchlistItem,
  deleteUserWatchlistItem,
  replaceUserWatchlist,
  getUserPreferences,
  saveUserPreferences,
} from './storage/userDataDb';

export function createUserDataRouter(deps: {
  requireAuth: (req: Request, res: Response, next: NextFunction) => any;
}) {
  const router = express.Router();

  const resolveUserId = (req: Request): string | null => {
    const u = (req as any).user;
    const id = String(u?.id || u?.userId || '').trim();
    if (!id || id === 'usr_guest') return null;
    return id;
  };

  // ============================================================================
  // PRICE ALERTS (Strict per-user SQLite WAL persistence)
  // ============================================================================
  router.get('/api/user/alerts', deps.requireAuth, (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, alerts: listUserPriceAlerts(userId) });
  });

  router.post('/api/user/alerts', deps.requireAuth, (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });
    const saved = upsertUserPriceAlert(userId, req.body || {});
    if (!saved) {
      return res.status(400).json({ ok: false, error: 'Invalid price alert payload' });
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(201).json({ ok: true, alert: saved, alerts: listUserPriceAlerts(userId) });
  });

  router.put('/api/user/alerts/:id', deps.requireAuth, (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });
    const id = String(req.params.id || '').trim();
    const saved = upsertUserPriceAlert(userId, { ...(req.body || {}), id });
    if (!saved) {
      return res.status(400).json({ ok: false, error: 'Invalid price alert payload' });
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, alert: saved, alerts: listUserPriceAlerts(userId) });
  });

  router.delete('/api/user/alerts/:id', deps.requireAuth, (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });
    const id = String(req.params.id || '').trim();
    const removed = deleteUserPriceAlert(userId, id);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, removed, alerts: listUserPriceAlerts(userId) });
  });

  // ============================================================================
  // WATCHLIST (Strict per-user SQLite WAL persistence)
  // ============================================================================
  router.get('/api/user/watchlist', deps.requireAuth, (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, items: listUserWatchlist(userId) });
  });

  router.post('/api/user/watchlist', deps.requireAuth, (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });
    const saved = upsertUserWatchlistItem(userId, req.body || {});
    if (!saved) {
      return res.status(400).json({ ok: false, error: 'Invalid watchlist item payload' });
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(201).json({ ok: true, item: saved, items: listUserWatchlist(userId) });
  });

  router.put('/api/user/watchlist', deps.requireAuth, (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const items = replaceUserWatchlist(userId, rawItems);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, items });
  });

  router.delete('/api/user/watchlist/:id', deps.requireAuth, (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });
    const id = String(req.params.id || '').trim();
    const removed = deleteUserWatchlistItem(userId, id);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, removed, items: listUserWatchlist(userId) });
  });

  // ============================================================================
  // USER PREFERENCES (Language, Theme, Country, Currency, Timezone)
  // ============================================================================
  router.get('/api/user/preferences', deps.requireAuth, (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, preferences: getUserPreferences(userId) || { userId, extra: {} } });
  });

  router.put('/api/user/preferences', deps.requireAuth, (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });
    const preferences = saveUserPreferences(userId, req.body || {});
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, preferences });
  });

  return router;
}
