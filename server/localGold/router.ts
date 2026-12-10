/**
 * GoldPulse Live Egyptian Local Gold Pricing Engine — Express Router
 * ---------------------------------------------------------------------------
 * Public Read-Only:
 *  - GET  /api/markets/egypt-local-gold
 *
 * Admin Management (strictly guarded by `requireAdmin`):
 *  - GET    /api/admin/local-gold/status
 *  - PUT    /api/admin/local-gold/config
 *  - POST   /api/admin/local-gold/manual-override
 *  - DELETE /api/admin/local-gold/manual-override
 *  - POST   /api/admin/local-gold/refresh
 *  - GET    /api/admin/local-gold/history
 *
 * Future B2B Signed Webhook (guarded by partner secret):
 *  - POST   /api/b2b/local-gold/webhook/:partnerId
 */
import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { normalizeGenericKaratsObject } from './adapters';
import { LocalGoldPricingEngine, type GlobalMarketInput } from './engine';
import { deriveKaratsFrom21k } from './pricingMath';
import type { LocalGoldAdapter, LocalGoldSourceId } from './types';

export interface LocalGoldRouterDeps {
  requireAdmin: (req: Request, res: Response, next: NextFunction) => any;
  getGlobalMarket: () => Promise<GlobalMarketInput>;
  dbPath?: string;
  adaptersOverride?: Partial<Record<LocalGoldSourceId, LocalGoldAdapter>>;
  customFetcher?: typeof fetch;
}

const VALID_B2B_PARTNERS: Record<string, { id: 'b2b_dahab_masr' | 'b2b_isagha' | 'b2b_gold_bullion'; secretEnv: string; nameAr: string; nameEn: string }> = {
  dahab_masr: {
    id: 'b2b_dahab_masr',
    secretEnv: 'B2B_DAHAB_MASR_WEBHOOK_SECRET',
    nameAr: 'شراكة B2B — دهب مصر (Dahab Masr)',
    nameEn: 'B2B Partner — Dahab Masr',
  },
  isagha: {
    id: 'b2b_isagha',
    secretEnv: 'B2B_ISAGHA_WEBHOOK_SECRET',
    nameAr: 'شراكة B2B — آي صاغة (iSagha)',
    nameEn: 'B2B Partner — iSagha',
  },
  gold_bullion: {
    id: 'b2b_gold_bullion',
    secretEnv: 'B2B_GOLD_BULLION_WEBHOOK_SECRET',
    nameAr: 'شراكة B2B — جولد بيليون مصر (Gold Bullion)',
    nameEn: 'B2B Partner — Gold Bullion Egypt',
  },
};

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createLocalGoldRouter(deps: LocalGoldRouterDeps) {
  const router = Router();
  const engine = new LocalGoldPricingEngine({
    getGlobalMarket: deps.getGlobalMarket,
    dbPath: deps.dbPath,
    adaptersOverride: deps.adaptersOverride,
    customFetcher: deps.customFetcher,
  });

  // 1. Public Read-Only Egyptian Local Gold Snapshot
  router.get('/api/markets/egypt-local-gold', async (_req: Request, res: Response) => {
    try {
      const snapshot = await engine.getSnapshot();
      return res.json(snapshot);
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'local_gold_snapshot_failed',
      });
    }
  });

  // 2. Admin: Full Status (Config + Adapters Health + Active Manual Override + Live Snapshot)
  router.get('/api/admin/local-gold/status', deps.requireAdmin, async (_req: Request, res: Response) => {
    try {
      const snapshot = await engine.getSnapshot();
      const { active, latestExpired } = engine.storage.getActiveManualOverride();
      return res.json({
        success: true,
        config: engine.getConfig(),
        adapters: engine.getAdapterHealthList(),
        activeManualOverride: active,
        latestExpiredManualOverride: latestExpired,
        snapshot,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'status_failed' });
    }
  });

  // 3. Admin: Update Sources & Guardrails Config
  router.put('/api/admin/local-gold/config', deps.requireAdmin, async (req: Request, res: Response) => {
    try {
      const actor = String((req as any).user?.email || (req as any).user?.userId || 'Admin');
      const saved = engine.updateConfig(req.body || {}, actor);
      const snapshot = await engine.getSnapshot({ forceFresh: true });
      return res.json({
        success: true,
        config: saved,
        adapters: engine.getAdapterHealthList(),
        snapshot,
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'config_update_failed' });
    }
  });

  // 3B. Admin: Dedicated 1-Click Direct Sagha Dollar Rate or Offset vs Bank USD/EGP (Live Auto-Tracking 24/7)
  router.put('/api/admin/local-gold/sagha-delta', deps.requireAdmin, async (req: Request, res: Response) => {
    try {
      const b = req.body || {};
      const spread21 =
        b.saghaBuySpread21Egp !== undefined && Number.isFinite(Number(b.saghaBuySpread21Egp))
          ? Math.max(0, Math.min(200, Math.round(Number(b.saghaBuySpread21Egp))))
          : undefined;
      const actor = String((req as any).user?.email || (req as any).user?.userId || 'Admin');

      if ('saghaDollarRateEgp' in b) {
        const rawRate = b.saghaDollarRateEgp;
        if (rawRate === null || rawRate === '' || Number(rawRate) === 0) {
          engine.storage.revokeActiveManualOverride();
          const saved = engine.updateConfig(
            {
              saghaDollarRateEgp: null,
              saghaDollarDeltaEgp: 0,
              ...(spread21 !== undefined ? { saghaBuySpread21Egp: spread21 } : {}),
            },
            actor
          );
          const snapshot = await engine.getSnapshot({ forceFresh: true });
          return res.json({ success: true, config: saved, snapshot });
        }

        const rate = Number(rawRate);
        if (!Number.isFinite(rate) || rate < 10 || rate > 250) {
          return res.status(400).json({
            success: false,
            error: 'يجب أن يكون سعر دولار الصاغة بين 10 و 250 ج.م، أو اتركه فارغاً للعودة للسعر الرسمي العالمي.',
          });
        }
        engine.storage.revokeActiveManualOverride();
        const saved = engine.updateConfig(
          {
            saghaDollarRateEgp: Math.round(rate * 100) / 100,
            saghaDollarDeltaEgp: 0,
            ...(spread21 !== undefined ? { saghaBuySpread21Egp: spread21 } : {}),
          },
          actor
        );
        const snapshot = await engine.getSnapshot({ forceFresh: true });
        return res.json({ success: true, config: saved, snapshot });
      }

      const delta = Number(b.saghaDollarDeltaEgp);
      if (!Number.isFinite(delta) || delta < -15 || delta > 25) {
        return res.status(400).json({
          success: false,
          error: 'يجب أن يكون فرق دولار الصاغة رقماً بين -15 و +25 ج.م',
        });
      }
      // If an old fixed manual override is still active, revoke it so the live dynamic Sagha delta takes effect immediately
      engine.storage.revokeActiveManualOverride();
      const saved = engine.updateConfig(
        {
          saghaDollarRateEgp: null,
          saghaDollarDeltaEgp: Math.round(delta * 100) / 100,
          ...(spread21 !== undefined ? { saghaBuySpread21Egp: spread21 } : {}),
        },
        actor
      );
      const snapshot = await engine.getSnapshot({ forceFresh: true });
      return res.json({
        success: true,
        config: saved,
        snapshot,
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'sagha_delta_update_failed' });
    }
  });

  // 4. Admin: Create Approved Manual Local Price Override (with mandatory TTL & reason + audit trail)
  router.post('/api/admin/local-gold/manual-override', deps.requireAdmin, async (req: Request, res: Response) => {
    try {
      const b = req.body || {};
      const k21Sell = Number(b.k21Sell);
      const k21Buy = Number(b.k21Buy);
      const ttlMinutes = Number(b.ttlMinutes ?? 180);
      const reason = String(b.reason || '').trim();
      const sourceLabelAr =
        String(b.sourceLabelAr || '').trim() || 'تسعيرة محلية معتمدة يدويًا من الإدارة';
      const sourceLabelEn =
        String(b.sourceLabelEn || '').trim() || 'Admin-Approved Manual Local Quote';

      if (!Number.isFinite(k21Sell) || k21Sell <= 0 || !Number.isFinite(k21Buy) || k21Buy <= 0) {
        return res.status(400).json({ success: false, error: 'valid_k21_sell_and_buy_required' });
      }
      if (k21Buy > k21Sell) {
        return res.status(400).json({ success: false, error: 'buy_price_cannot_exceed_sell_price' });
      }
      if (!reason || reason.length < 3) {
        return res.status(400).json({ success: false, error: 'audit_reason_required' });
      }
      if (!Number.isFinite(ttlMinutes) || ttlMinutes < 15 || ttlMinutes > 1440) {
        return res.status(400).json({ success: false, error: 'ttl_minutes_must_be_between_15_and_1440' });
      }

      const derived = deriveKaratsFrom21k(k21Sell, k21Buy);
      const k24Sell = Number(b.k24Sell) > 0 ? Number(b.k24Sell) : derived.k24.sell;
      const k24Buy = Number(b.k24Buy) > 0 ? Number(b.k24Buy) : derived.k24.buy;
      const k18Sell = Number(b.k18Sell) > 0 ? Number(b.k18Sell) : derived.k18.sell;
      const k18Buy = Number(b.k18Buy) > 0 ? Number(b.k18Buy) : derived.k18.buy;
      const k14Sell = Number(b.k14Sell) > 0 ? Number(b.k14Sell) : derived.k14.sell;
      const k14Buy = Number(b.k14Buy) > 0 ? Number(b.k14Buy) : derived.k14.buy;

      if (k24Buy > k24Sell || k18Buy > k18Sell || k14Buy > k14Sell) {
        return res.status(400).json({ success: false, error: 'buy_price_cannot_exceed_sell_price' });
      }

      const actor = String((req as any).user?.email || (req as any).user?.userId || 'Admin');
      const override = engine.storage.createManualOverride({
        k24Sell,
        k24Buy,
        k21Sell,
        k21Buy,
        k18Sell,
        k18Buy,
        k14Sell,
        k14Buy,
        sourceLabelAr,
        sourceLabelEn,
        reason,
        actorEmail: actor,
        ttlMinutes,
      });

      engine.storage.appendAudit(actor, 'create_manual_override', {
        overrideId: override.id,
        sourceLabelAr,
        sourceLabelEn,
        k21Sell,
        k21Buy,
        k24Sell,
        k24Buy,
        k18Sell,
        k18Buy,
        k14Sell,
        k14Buy,
        ttlMinutes,
        expiresAt: override.expiresAt,
        reason,
      });

      engine.invalidateCache();
      const snapshot = await engine.getSnapshot({ forceFresh: true });
      return res.json({ success: true, override, snapshot });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'manual_override_failed' });
    }
  });

  // 5. Admin: Revoke Active Manual Override
  router.delete('/api/admin/local-gold/manual-override', deps.requireAdmin, async (req: Request, res: Response) => {
    try {
      const actor = String((req as any).user?.email || (req as any).user?.userId || 'Admin');
      const revoked = engine.storage.revokeActiveManualOverride();
      engine.storage.appendAudit(actor, 'revoke_manual_override', { revokedCount: revoked });
      engine.invalidateCache();
      const snapshot = await engine.getSnapshot({ forceFresh: true });
      return res.json({ success: true, revokedCount: revoked, snapshot });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'revoke_failed' });
    }
  });

  // 6. Admin: Force Immediate Refresh
  router.post('/api/admin/local-gold/refresh', deps.requireAdmin, async (req: Request, res: Response) => {
    try {
      const actor = String((req as any).user?.email || (req as any).user?.userId || 'Admin');
      const snapshot = await engine.getSnapshot({ forceFresh: true });
      engine.storage.appendAudit(actor, 'manual_refresh', {
        mode: snapshot.mode,
        sourceId: snapshot.sourceId,
        k21Sell: snapshot.karats.k21.sell,
      });
      return res.json({
        success: true,
        snapshot,
        adapters: engine.getAdapterHealthList(),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'refresh_failed' });
    }
  });

  // 7. Admin: Price Change History + Audit Log
  router.get('/api/admin/local-gold/history', deps.requireAdmin, (req: Request, res: Response) => {
    const limit = Number(req.query.limit || 60);
    return res.json({
      success: true,
      history: engine.storage.listHistory(limit),
      audit: engine.storage.listAudit(limit),
    });
  });

  // 8. Future B2B Signed Webhook Receiver (strict partner secret check)
  router.post('/api/b2b/local-gold/webhook/:partnerId', async (req: Request, res: Response) => {
    const partnerKey = String(req.params.partnerId || '').trim().toLowerCase();
    const spec = VALID_B2B_PARTNERS[partnerKey];
    if (!spec) {
      return res.status(404).json({ success: false, error: 'unknown_b2b_partner' });
    }
    const configuredSecret = process.env[spec.secretEnv]?.trim();
    if (!configuredSecret) {
      return res.status(503).json({ success: false, error: 'b2b_partner_webhook_not_configured' });
    }
    const provided = String(
      req.headers['x-b2b-secret'] ||
        String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
    ).trim();
    if (!provided || !constantTimeEquals(provided, configuredSecret)) {
      return res.status(401).json({ success: false, error: 'invalid_b2b_credentials' });
    }
    const karats = normalizeGenericKaratsObject(req.body?.data || req.body);
    if (!karats) {
      return res.status(400).json({ success: false, error: 'invalid_karats_payload' });
    }
    const nowIso = new Date().toISOString();
    engine.storage.saveB2bWebhookQuote(spec.id, {
      sourceId: spec.id,
      sourceLabelAr: spec.nameAr,
      sourceLabelEn: spec.nameEn,
      karats,
      providerUpdatedAt: String(req.body?.updatedAt || nowIso),
      fetchedAt: nowIso,
      latencyMs: 1,
    });
    engine.invalidateCache();
    return res.json({ success: true, partnerId: spec.id, receivedAt: nowIso });
  });

  return Object.assign(router, { engine });
}
