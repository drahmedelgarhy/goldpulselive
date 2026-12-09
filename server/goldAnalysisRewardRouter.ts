import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import {
  ADMOB_PRODUCTION_REWARDED_NUMERIC_ID,
  ADMOB_PRODUCTION_REWARDED_UNIT_ID,
  GOOGLE_TEST_REWARDED_NUMERIC_ID,
  GOOGLE_TEST_REWARDED_UNIT_ID,
} from './admobRewardRouter';

export interface GoldAnalysisRewardRouterOptions {
  /** Optional resolver to extract authenticated userId from Authorization header (works for guests too) */
  resolveOptionalUserId?: (req: Request) => string | null;
  /** Minimum elapsed ms between session issuance and SDK completion claim (anti-instant-fake-claim) */
  minWatchMs?: number;
  /** Allow Google official test rewarded ad unit (true in dev/QA & Android test builds) */
  allowTestAdUnit?: boolean;
  /** Session lifetime in ms (default 10 minutes) */
  sessionTtlMs?: number;
  /** HMAC signing secret */
  hmacSecret?: string;
}

interface AnalysisRewardSession {
  sessionNonce: string;
  actorKey: string;
  userId: string;
  createdAtMs: number;
  expiresAtMs: number;
  status: 'issued' | 'consumed';
  consumedAtMs: number | null;
  adUnitId: string | null;
}

function isAcceptedAnalysisAdUnit(raw: string | undefined | null, allowTestAdUnit: boolean): boolean {
  const clean = String(raw || '').trim();
  if (!clean) return false;
  if (
    clean === ADMOB_PRODUCTION_REWARDED_UNIT_ID ||
    clean === ADMOB_PRODUCTION_REWARDED_NUMERIC_ID
  ) {
    return true;
  }
  if (
    allowTestAdUnit &&
    (clean === GOOGLE_TEST_REWARDED_UNIT_ID || clean === GOOGLE_TEST_REWARDED_NUMERIC_ID)
  ) {
    return true;
  }
  return false;
}

function getClientIp(req: Request): string {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || String(req.socket?.remoteAddress || 'unknown');
}

/**
 * Standalone Additive Router for 1-Video Rewarded Gold Direction Analysis Unlock.
 * - Completely independent from the existing 5-video AI Chart Analyst Token SSV engine
 *   (`server/admobRewardRouter.ts` remains 100% untouched!).
 * - Issues single-use nonces, validates SDK completion (`earnedRewardConfirmedBySdk === true`),
 *   enforces anti-replay (consumed nonce cannot be claimed twice), and enforces minimum watch duration.
 */
export function createGoldAnalysisRewardRouter(options: GoldAnalysisRewardRouterOptions = {}) {
  const router = Router();
  const minWatchMs = options.minWatchMs ?? 1_500;
  const sessionTtlMs = options.sessionTtlMs ?? 10 * 60 * 1000;
  const allowTestAdUnit =
    options.allowTestAdUnit ?? process.env.ADMOB_REJECT_TEST_ANALYSIS_UNIT !== 'true';
  const hmacSecret =
    options.hmacSecret ||
    process.env.ADMOB_SSV_HMAC_SECRET ||
    process.env.JWT_SECRET ||
    crypto.createHash('sha256').update(`${process.cwd()}:gold-analysis-reward-v1`).digest('hex');

  const sessions = new Map<string, AnalysisRewardSession>();
  const actorHourlyTimestamps = new Map<string, number[]>();

  const pruneExpired = (nowMs: number) => {
    for (const [nonce, sess] of sessions.entries()) {
      if (sess.expiresAtMs < nowMs - 60_000) {
        sessions.delete(nonce);
      }
    }
  };

  const normalizeSsvUserId = (rawId: string): string => {
    // GoldPriceAdMobPlugin.isValidSsvPayload splits customData by '.' into exactly 5 segments
    // (`v1.<userId>.<nonce>.<ts>.<mac>`) and checks `u.equals(parts[1])`, so userId must contain zero dots.
    const clean = String(rawId || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 64);
    return clean || 'guest_user';
  };

  const signCustomData = (actorId: string, nonce: string, tsSec: number): string => {
    const safeActor = normalizeSsvUserId(actorId);
    const mac = crypto
      .createHmac('sha256', hmacSecret)
      .update(`GP-GOLD-ANALYSIS-V1:${safeActor}:${nonce}:${tsSec}`)
      .digest('base64url')
      .slice(0, 20);
    return `v1.${safeActor}.${nonce}.${tsSec}.${mac}`;
  };

  // 1. Issue a single-use Rewarded Video session for Gold Direction Analysis (1 video = 1 unlock)
  router.post('/api/admob/reward/analysis-session', (req: Request, res: Response) => {
    const nowMs = Date.now();
    pruneExpired(nowMs);

    const authUserId = options.resolveOptionalUserId?.(req) || null;
    const ip = getClientIp(req);
    const actorKey = authUserId ? `u:${authUserId}` : `ip:${ip}`;
    const userId = normalizeSsvUserId(
      authUserId || `guest_${crypto.createHash('sha256').update(ip).digest('hex').slice(0, 12)}`
    );

    // Gentle anti-spam rate limit (max 40 sessions per hour per actor)
    const hourAgo = nowMs - 60 * 60 * 1000;
    const recent = (actorHourlyTimestamps.get(actorKey) || []).filter((ts) => ts >= hourAgo);
    if (recent.length >= 40) {
      return res.status(429).json({
        success: false,
        error: 'تم تجاوز الحد المسموح من المحاولات خلال الساعة. يرجى المحاولة لاحقاً.',
      });
    }
    recent.push(nowMs);
    actorHourlyTimestamps.set(actorKey, recent);

    const sessionNonce = `ga_${crypto.randomBytes(12).toString('hex')}`;
    const expiresAtMs = nowMs + sessionTtlMs;
    const tsSec = Math.floor(nowMs / 1000);
    const customData = signCustomData(userId, sessionNonce, tsSec);

    sessions.set(sessionNonce, {
      sessionNonce,
      actorKey,
      userId,
      createdAtMs: nowMs,
      expiresAtMs,
      status: 'issued',
      consumedAtMs: null,
      adUnitId: null,
    });

    return res.json({
      success: true,
      sessionNonce,
      userId,
      customData,
      adUnitId: ADMOB_PRODUCTION_REWARDED_UNIT_ID,
      expiresAt: new Date(expiresAtMs).toISOString(),
    });
  });

  // 2. Claim single-use unlock ONLY after genuine SDK rewarded completion event
  router.post('/api/admob/reward/analysis-claim', (req: Request, res: Response) => {
    const nowMs = Date.now();
    pruneExpired(nowMs);

    const sessionNonce = String(req.body?.sessionNonce || '').trim();
    const adUnitId = String(req.body?.adUnitId || '').trim();
    const earnedRewardConfirmedBySdk = req.body?.earnedRewardConfirmedBySdk === true;

    if (!sessionNonce) {
      return res.status(400).json({
        success: false,
        unlocked: false,
        error: 'معرّف جلسة المشاهدة مفقود.',
      });
    }

    if (!earnedRewardConfirmedBySdk) {
      return res.status(400).json({
        success: false,
        unlocked: false,
        error: 'لم يكتمل الفيديو حتى النهاية — لا يمكن فتح التحليل قبل اكتمال المشاهدة.',
      });
    }

    const session = sessions.get(sessionNonce);
    if (!session) {
      return res.status(404).json({
        success: false,
        unlocked: false,
        error: 'جلسة المشاهدة غير صالحة أو منتهية الصلاحية.',
      });
    }

    // Single-use anti-replay check: same view MUST NEVER be counted twice
    if (session.status === 'consumed') {
      return res.status(409).json({
        success: false,
        unlocked: false,
        alreadyConsumed: true,
        error: 'تم استهلاك هذه المشاهدة مسبقاً.',
      });
    }

    if (session.expiresAtMs < nowMs) {
      sessions.delete(sessionNonce);
      return res.status(410).json({
        success: false,
        unlocked: false,
        error: 'انتهت صلاحية جلسة المشاهدة. يرجى بدء مشاهدة جديدة.',
      });
    }

    if (adUnitId && !isAcceptedAnalysisAdUnit(adUnitId, allowTestAdUnit)) {
      return res.status(403).json({
        success: false,
        unlocked: false,
        error: 'معرّف وحدة الإعلان غير معتمد.',
      });
    }

    if (minWatchMs > 0 && nowMs - session.createdAtMs < minWatchMs) {
      return res.status(400).json({
        success: false,
        unlocked: false,
        error: 'مدة مشاهدة الفيديو غير مكتملة.',
      });
    }

    // Consume atomically (single-use)
    session.status = 'consumed';
    session.consumedAtMs = nowMs;
    session.adUnitId = adUnitId || ADMOB_PRODUCTION_REWARDED_UNIT_ID;

    const unlockToken = crypto
      .createHmac('sha256', hmacSecret)
      .update(`UNLOCK:${sessionNonce}:${nowMs}`)
      .digest('base64url')
      .slice(0, 28);

    return res.json({
      success: true,
      unlocked: true,
      sessionNonce,
      unlockToken,
      adUnitId: session.adUnitId,
      verifiedAt: new Date(nowMs).toISOString(),
    });
  });

  return { router };
}
