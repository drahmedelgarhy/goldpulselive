/**
 * Dual-Source Blue Verified Badge Resolver for GoldPulse Live Community (#0095F6)
 * --------------------------------------------------------------------------
 * Combines:
 *  1. Manual Admin Panel verification (`community_profiles.is_verified_admin === 1`) -> source: 'admin'
 *  2. Active Premium Membership (Google Play / Web via read-only `user_entitlements_mirror`
 *     + `serverAuthService` subscription status fallback) -> source: 'premium'
 *
 * Strictly READ-ONLY against billing/entitlements storage — zero mutations to
 * Google Play Billing or payment gateways.
 */
import { getBillingDb } from '../billing/entitlementsDb';
import { serverAuthService } from '../authService';
import type { CommunityVerificationSource } from './types';

interface PremiumCacheEntry {
  isPremium: boolean;
  expiresAtMs: number;
}

const PREMIUM_CACHE_TTL_MS = 25_000;
const premiumCache = new Map<string, PremiumCacheEntry>();

const NON_ENTITLED_SUB_STATUSES = new Set([
  'EXPIRED',
  'REVOKED',
  'REFUNDED',
  'PENDING',
  'ON_HOLD',
  'PAUSED',
  'FREE',
]);
const PREMIUM_PLAN_NAMES = new Set([
  'premium',
  'goldprice premium',
  'gold membership',
  'royal membership',
  'pro',
  'gold',
  'royal',
  'vip',
  'pro_monthly',
  'pro_yearly',
]);

export function invalidatePremiumVerificationCache(userId?: string): void {
  if (userId) {
    premiumCache.delete(String(userId));
  } else {
    premiumCache.clear();
  }
}

function isFutureIsoOrEmpty(iso?: string | null): boolean {
  if (!iso) return true;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return true;
  return ms > Date.now();
}

function checkAuthUserFallbackPremium(userId: string): boolean {
  try {
    const user = serverAuthService.getUserById(userId) as any;
    if (!user) return false;
    if (user.isPremium === true || user.premium === true) {
      return isFutureIsoOrEmpty(user.subscriptionExpiresAt || user.premiumUntil || null);
    }
    const sub = String(user.subscription || user.tier || user.planId || '').trim().toLowerCase();
    if (sub && PREMIUM_PLAN_NAMES.has(sub)) {
      return isFutureIsoOrEmpty(user.subscriptionExpiresAt || user.premiumUntil || null);
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Batch-checks active Premium status for a set of userIds in 1 read-only SQLite query
 * against `user_entitlements_mirror` (Google Play + Web subscriptions), cached briefly.
 */
export function resolveActivePremiumMap(userIds: string[]): Map<string, boolean> {
  const result = new Map<string, boolean>();
  const uniqueIds = Array.from(new Set(userIds.map((u) => String(u || '').trim()).filter(Boolean)));
  if (uniqueIds.length === 0) return result;

  const now = Date.now();
  const missing: string[] = [];

  for (const uid of uniqueIds) {
    const cached = premiumCache.get(uid);
    if (cached && cached.expiresAtMs > now) {
      result.set(uid, cached.isPremium);
    } else {
      missing.push(uid);
    }
  }

  if (missing.length === 0) return result;

  const mirrorHit = new Map<string, boolean>();
  try {
    const billingDb = getBillingDb();
    const placeholders = missing.map(() => '?').join(',');
    const rows = billingDb
      .prepare(
        `SELECT user_id, is_premium, tier, subscription_status, current_period_end
         FROM user_entitlements_mirror
         WHERE user_id IN (${placeholders})`
      )
      .all(...missing) as Array<{
      user_id: string;
      is_premium: number;
      tier: string | null;
      subscription_status: string | null;
      current_period_end: string | null;
    }>;

    for (const r of rows) {
      const statusUpper = String(r.subscription_status || '').trim().toUpperCase();
      const tierUpper = String(r.tier || '').trim().toUpperCase();
      // Strictly require real Premium/PRO/VIP entitlement (never grant Blue Badge for standalone Ad-Free where is_premium=0 & tier='FREE')
      const isPremiumTier = Number(r.is_premium || 0) === 1 || tierUpper === 'PRO' || tierUpper === 'VIP';
      const statusAllowed = !statusUpper || !NON_ENTITLED_SUB_STATUSES.has(statusUpper);
      const notExpired = isFutureIsoOrEmpty(r.current_period_end);
      mirrorHit.set(String(r.user_id), isPremiumTier && statusAllowed && notExpired);
    }
  } catch {
    // Non-blocking: billing DB might not be initialized in isolated unit tests
  }

  const expiry = now + PREMIUM_CACHE_TTL_MS;
  for (const uid of missing) {
    const fromMirror = mirrorHit.get(uid) === true;
    const isPrem = fromMirror || checkAuthUserFallbackPremium(uid);
    premiumCache.set(uid, { isPremium: isPrem, expiresAtMs: expiry });
    result.set(uid, isPrem);
  }

  return result;
}

export function resolveUserVerification(
  isVerifiedAdminFlag: number | boolean | null | undefined,
  hasActivePremium: boolean
): {
  isVerified: boolean;
  verificationSource: CommunityVerificationSource | null;
  isVerifiedByAdmin: boolean;
} {
  const isVerifiedByAdmin = Number(isVerifiedAdminFlag || 0) === 1 || isVerifiedAdminFlag === true;
  if (isVerifiedByAdmin) {
    return { isVerified: true, verificationSource: 'admin', isVerifiedByAdmin: true };
  }
  if (hasActivePremium) {
    return { isVerified: true, verificationSource: 'premium', isVerifiedByAdmin: false };
  }
  return { isVerified: false, verificationSource: null, isVerifiedByAdmin: false };
}
