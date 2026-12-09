/**
 * GoldPulse Live Google Play Billing Entitlement & Purchase Verification Engine
 * -------------------------------------------------------------------------
 * ARCHITECTURE NOTE (Single-Process JSON Persistence):
 * State is persisted atomically to `src/data/google_play_purchases.json` with
 * per-token in-memory async locks (`tokenLocks`). Production deployment MUST run
 * as a SINGLE Node.js backend process (e.g. `PM2` fork mode / `instances: 1`);
 * multi-process cluster mode against local JSON files is not supported.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  buildGooglePlaySubscriptionManageUrl,
  computeObfuscatedAccountId,
  computeObfuscatedProfileId,
  findConsumableProductSpec,
  findSubscriptionBasePlanSpec,
  findSubscriptionProductSpec,
  hashPurchaseToken,
  isWebManagedOnlyProduct,
  resolveGooglePlayPackageName,
} from './googlePlayCatalog';
import {
  GooglePlayApiError,
  GooglePlayApiTransport,
  GoogleProductPurchaseV2,
  GoogleSubscriptionPurchaseV2,
  PubSubOidcVerifyOptions,
  verifyPubSubOidcJwt,
} from './googlePlayApiClient';
import {
  decryptPurchaseToken,
  encryptPurchaseToken,
  redactPurchaseTokensInText,
} from './googlePlayCrypto';
import {
  saveBillingStoreSnapshotToSqlite,
  upsertUserEntitlementMirror,
} from './entitlementsDb';

export interface GooglePlayPurchaseIntentRecord {
  intentId: string;
  userId: string;
  productId: string;
  productType: 'inapp' | 'subs';
  basePlanId?: string;
  obfuscatedAccountId: string;
  obfuscatedProfileId: string;
  createdAt: string;
  expiresAt: string;
  status: 'prepared' | 'completed';
  completedAt?: string | null;
  boundTokenHash?: string | null;
}

export interface StoredOneTimePurchaseRecord {
  purchaseTokenHash: string;
  encryptedPurchaseToken: string | null;
  userId: string;
  productId: string;
  internalPackageId: string;
  orderId: string;
  quantity: number;
  tokensGranted: number;
  purchaseState: string;
  acknowledgementState: string;
  consumptionState: string;
  credited: boolean;
  creditedAt: string | null;
  consumed: boolean;
  consumedAt: string | null;
  voided: boolean;
  fullyVoided: boolean;
  voidedAt: string | null;
  clawedBackQuantity: number;
  clawedBackTokens: number;
  regionCode?: string;
  isTestPurchase: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredGooglePlaySubscriptionRecord {
  purchaseTokenHash: string;
  encryptedPurchaseToken: string | null;
  userId: string;
  productId: string;
  basePlanId: string;
  internalPlanId: 'GoldPulse Live Premium' | 'Gold Membership' | 'Royal Membership' | 'Ad-Free';
  tier: 'FREE' | 'PRO' | 'VIP';
  grantsVipSignals: boolean;
  grantsAiAccess: boolean;
  grantsNoAds: boolean;
  bonusTokensGranted: 0;
  recurringPriceAmount: number | null;
  recurringCurrency: string | null;
  upstreamState: string;
  internalStatus:
    | 'active'
    | 'in_grace_period'
    | 'canceled_active_until_expiry'
    | 'on_hold'
    | 'paused'
    | 'pending'
    | 'expired'
    | 'revoked'
    | 'superseded';
  isEntitled: boolean;
  startTime: string;
  expiryTime: string;
  latestOrderId: string;
  lastVoidedOrderId?: string | null;
  linkedPurchaseTokenHash?: string;
  supersededByTokenHash?: string;
  autoRenewEnabled: boolean;
  acknowledged: boolean;
  acknowledgedAt: string | null;
  voided: boolean;
  revokedAt: string | null;
  renewalCount: number;
  lastRenewedAt: string | null;
  regionCode?: string;
  isTestPurchase: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredProcessedRtdnMessage {
  messageId: string;
  notificationType: string;
  receivedAt: string;
  packageName: string;
  tokenHash?: string;
  userId?: string | null;
  outcome: string;
}

export interface StoredVoidedPurchaseRecord {
  voidKey: string;
  purchaseTokenHash: string;
  orderId: string;
  productType: 'inapp' | 'subs' | 'unknown';
  voidedAt: string;
  voidedSource?: number;
  voidedReason?: number;
  voidedQuantity?: number;
  userId?: string | null;
  clawedBackTokens?: number;
}

export interface GooglePlayBillingAuditEntry {
  id: string;
  at: string;
  event: string;
  userId?: string;
  productId?: string;
  orderId?: string;
  tokenHashPrefix?: string;
  detail?: string;
}

export interface GooglePlayPurchasesStoreData {
  version: number;
  purchaseIntents: Record<string, GooglePlayPurchaseIntentRecord>;
  oneTimePurchases: Record<string, StoredOneTimePurchaseRecord>;
  subscriptions: Record<string, StoredGooglePlaySubscriptionRecord>;
  processedRtdnMessages: Record<string, StoredProcessedRtdnMessage>;
  voidedPurchases: Record<string, StoredVoidedPurchaseRecord>;
  auditLogs: GooglePlayBillingAuditEntry[];
}

export type SanitizedGooglePlaySubscription = Omit<
  StoredGooglePlaySubscriptionRecord,
  'purchaseTokenHash' | 'encryptedPurchaseToken'
> & {
  tokenHashPrefix: string;
  managementUrl: string;
};

export type UnifiedSubscriptionLifecycleStatus =
  | 'ACTIVE'
  | 'IN_GRACE_PERIOD'
  | 'CANCELED'
  | 'EXPIRED'
  | 'PENDING'
  | 'REFUNDED'
  | 'REVOKED'
  | 'FREE';

export interface EffectiveEntitlementSummary {
  userId: string;
  evaluatedAt: string;
  isPremium: boolean;
  no_ads: boolean;
  tier: 'FREE' | 'PRO' | 'VIP';
  planId: 'Free' | 'GoldPulse Live Premium' | 'Gold Membership' | 'Royal Membership' | 'Admin';
  subscriptionStatus: UnifiedSubscriptionLifecycleStatus;
  currentPeriodEnd: string | null;
  productId: string | null;
  basePlanId: string | null;
  hasVipSignalsAccess: boolean;
  hasAiAccess: boolean;
  hasGoldDirectionAccess: boolean;
  hasTechnicalAnalysisAccess: boolean;
  adFreeStandaloneActive: boolean;
  adFreeSources: string[];
  activeSources: Array<'admin' | 'web' | 'google_play' | 'legacy_profile'>;
  daysRemaining: number;
  effectiveExpiryTime: string | null;
  noAdsExpiryTime: string | null;
  playStoreManageUrl: string | null;
  saghaStore: {
    active: boolean;
    androidMode: 'management_only';
    managedOn: 'website';
  };
  webSubscription: {
    planId: string;
    planName: string;
    status: string;
    endDate: string;
    autoRenew: boolean;
    cancelAtPeriodEnd: boolean;
    paymentMethod: string;
    active: boolean;
  } | null;
  googlePlaySubscriptions: SanitizedGooglePlaySubscription[];
}

export interface EngineUserProfile {
  id: string;
  email?: string;
  fullName?: string;
  role?: string;
  membershipPlan?: string;
  daysRemainingInSubscription?: number;
  coinsBalance?: number;
}

export interface GooglePlayEngineCallbacks {
  creditGooglePlayTokens: (params: {
    userId: string;
    tokens: number;
    productId: string;
    orderId: string;
    purchaseTokenHash: string;
  }) => Promise<{ newBalance: number; alreadyCredited?: boolean }>;
  clawbackVoidedGooglePlayTokens: (params: {
    userId: string;
    maxTokensToDeduct: number;
    orderId: string;
    purchaseTokenHash: string;
  }) => Promise<{ deducted: number; newBalance: number }>;
  getUserTokenBalance: (userId: string) => number;
  getUserById: (userId: string) => EngineUserProfile | null | undefined;
  isAdminUser: (user: EngineUserProfile | null | undefined) => boolean;
  findUserIdByObfuscatedAccountId: (obfuscatedAccountId: string) => string | null;
  syncUserMembershipProfile?: (userId: string, effective: EffectiveEntitlementSummary) => void;
}

export interface GooglePlayEngineOptions {
  transport: GooglePlayApiTransport;
  callbacks: GooglePlayEngineCallbacks;
  storeFilePath?: string;
  subscriptionsStoreFilePath?: string;
  packageName?: string;
  tokenEncryptionKey?: string | Buffer;
  rtdnVerifyOptions?: PubSubOidcVerifyOptions;
  registerAsGlobalResolver?: boolean;
  nowProvider?: () => number;
}

const DEFAULT_STORE_PATH = path.join(process.cwd(), 'src', 'data', 'google_play_purchases.json');
const DEFAULT_SUBSCRIPTIONS_STORE_PATH = path.join(process.cwd(), 'src', 'data', 'subscriptions_store.json');
const SHA256_HEX_RE = /^[a-f0-9]{64}$/i;
const RTDN_RETENTION_MS = 60 * 86_400_000;
const RTDN_MAX_MESSAGES = 5_000;
const INTENT_RETENTION_MS = 7 * 86_400_000;

let globalEntitlementResolverFn: ((userId: string, nowMs?: number) => EffectiveEntitlementSummary) | null = null;

function createEmptyStore(): GooglePlayPurchasesStoreData {
  return {
    version: 2,
    purchaseIntents: {},
    oneTimePurchases: {},
    subscriptions: {},
    processedRtdnMessages: {},
    voidedPurchases: {},
    auditLogs: [],
  };
}

function safeReadJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw || raw.trim().length === 0) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

function sleepSyncTiny(ms: number): void {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    // brief spin only for Windows rename contention
  }
}

function atomicWriteJsonFile(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}`;
  const serialized = JSON.stringify(data, null, 2);
  let renamed = false;
  try {
    fs.writeFileSync(tmpPath, serialized, 'utf8');
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        fs.renameSync(tmpPath, filePath);
        renamed = true;
        break;
      } catch (err: any) {
        const code = String(err?.code || '');
        if ((code === 'EPERM' || code === 'EBUSY' || code === 'EACCES') && attempt < 3) {
          sleepSyncTiny(15);
          continue;
        }
        throw err;
      }
    }
  } finally {
    if (!renamed && fs.existsSync(tmpPath)) {
      try {
        fs.unlinkSync(tmpPath);
      } catch {
        // ignore cleanup error
      }
    }
  }
}

function normalizeAndMigrateStoreData(
  raw: any,
  encryptionKey?: string | Buffer
): { store: GooglePlayPurchasesStoreData; migrated: boolean } {
  const empty = createEmptyStore();
  if (!raw || typeof raw !== 'object') return { store: empty, migrated: false };

  let migrated = Number(raw.version || 1) < 2;
  const oneTimePurchases: Record<string, StoredOneTimePurchaseRecord> = {};
  const subscriptions: Record<string, StoredGooglePlaySubscriptionRecord> = {};
  const voidedPurchases: Record<string, StoredVoidedPurchaseRecord> = {};

  if (raw.oneTimePurchases && typeof raw.oneTimePurchases === 'object') {
    for (const [k, v] of Object.entries<any>(raw.oneTimePurchases)) {
      if (!v || typeof v !== 'object') continue;
      const isHashedKey = SHA256_HEX_RE.test(k);
      const tokenHash = String(v.purchaseTokenHash || (isHashedKey ? k : hashPurchaseToken(k)));
      let encryptedPurchaseToken = v.encryptedPurchaseToken ?? null;
      if (!isHashedKey && !encryptedPurchaseToken && !v.consumed && !v.voided) {
        encryptedPurchaseToken = encryptPurchaseToken(k, tokenHash, encryptionKey);
      }
      if (!isHashedKey) migrated = true;
      oneTimePurchases[tokenHash] = {
        ...v,
        purchaseTokenHash: tokenHash,
        encryptedPurchaseToken: v.consumed || v.voided ? null : encryptedPurchaseToken,
        fullyVoided: Boolean(v.fullyVoided ?? v.voided),
        clawedBackQuantity: Number(v.clawedBackQuantity || (v.voided ? v.quantity || 1 : 0)),
        clawedBackTokens: Number(v.clawedBackTokens || 0),
      };
    }
  }

  if (raw.subscriptions && typeof raw.subscriptions === 'object') {
    for (const [k, v] of Object.entries<any>(raw.subscriptions)) {
      if (!v || typeof v !== 'object') continue;
      const isHashedKey = SHA256_HEX_RE.test(k);
      const tokenHash = String(v.purchaseTokenHash || (isHashedKey ? k : hashPurchaseToken(k)));
      let encryptedPurchaseToken = v.encryptedPurchaseToken ?? null;
      if (!isHashedKey && !encryptedPurchaseToken) {
        encryptedPurchaseToken = encryptPurchaseToken(k, tokenHash, encryptionKey);
      }
      if (!isHashedKey) migrated = true;
      subscriptions[tokenHash] = {
        ...v,
        purchaseTokenHash: tokenHash,
        encryptedPurchaseToken,
        recurringPriceAmount: v.recurringPriceAmount ?? null,
        recurringCurrency: v.recurringCurrency ?? null,
      };
    }
  }

  if (raw.voidedPurchases && typeof raw.voidedPurchases === 'object') {
    for (const [k, v] of Object.entries<any>(raw.voidedPurchases)) {
      if (!v || typeof v !== 'object') continue;
      const tokenHash = String(v.purchaseTokenHash || (SHA256_HEX_RE.test(k) ? k : hashPurchaseToken(k)));
      const orderId = String(v.orderId || '').trim();
      const voidKey = String(v.voidKey || `${tokenHash}:${orderId || 'default'}`);
      if (!v.voidKey) migrated = true;
      voidedPurchases[voidKey] = {
        ...v,
        voidKey,
        purchaseTokenHash: tokenHash,
        orderId,
      };
    }
  }

  return {
    store: {
      version: 2,
      purchaseIntents: raw.purchaseIntents && typeof raw.purchaseIntents === 'object' ? raw.purchaseIntents : {},
      oneTimePurchases,
      subscriptions,
      processedRtdnMessages:
        raw.processedRtdnMessages && typeof raw.processedRtdnMessages === 'object' ? raw.processedRtdnMessages : {},
      voidedPurchases,
      auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : [],
    },
    migrated,
  };
}

function classifyWebPlan(planIdRaw: string, planNameRaw: string, matchedPlan: any) {
  const norm = `${planIdRaw} ${planNameRaw}`.toLowerCase();
  if (isWebManagedOnlyProduct(planIdRaw) || isWebManagedOnlyProduct(planNameRaw)) {
    return {
      isSagha: true,
      tier: 'FREE' as const,
      planId: 'Free' as const,
      grantsVipSignals: false,
      grantsAiAccess: false,
      grantsNoAds: false,
    };
  }
  if (norm.includes('royal') || norm.includes('vip') || norm.includes('ملكي')) {
    return {
      isSagha: false,
      tier: 'VIP' as const,
      planId: 'Royal Membership' as const,
      grantsVipSignals: true,
      grantsAiAccess: true,
      grantsNoAds: true,
    };
  }
  if (
    norm.includes('premium') ||
    norm.includes('goldprice_premium')
  ) {
    return {
      isSagha: false,
      tier: 'PRO' as const,
      planId: 'GoldPulse Live Premium' as const,
      grantsVipSignals: true,
      grantsAiAccess: true,
      grantsNoAds: true,
    };
  }
  if (
    Boolean(matchedPlan?.limits?.hasVipSignalsAccess) ||
    norm.includes('gold') ||
    norm.includes('pro') ||
    norm.includes('ذهب')
  ) {
    return {
      isSagha: false,
      tier: 'PRO' as const,
      planId: 'Gold Membership' as const,
      grantsVipSignals: true,
      grantsAiAccess: true,
      grantsNoAds: true,
    };
  }
  return {
    isSagha: false,
    tier: 'FREE' as const,
    planId: 'Free' as const,
    grantsVipSignals: false,
    grantsAiAccess: false,
    grantsNoAds: false,
  };
}

const ENTITLED_UPSTREAM_SUB_STATES = new Set([
  'SUBSCRIPTION_STATE_ACTIVE',
  'SUBSCRIPTION_STATE_IN_GRACE_PERIOD',
  'SUBSCRIPTION_STATE_CANCELED',
]);

export function evaluateEffectiveEntitlementsFromSources(params: {
  userId: string;
  nowMs?: number;
  gplayStore: GooglePlayPurchasesStoreData;
  webSubStore: { plans?: any[]; userSubscriptions?: Record<string, any> };
  user: EngineUserProfile | null | undefined;
  isAdmin: boolean;
  packageName?: string;
}): EffectiveEntitlementSummary {
  const nowMs = params.nowMs ?? Date.now();
  const userId = String(params.userId || '').trim();
  const pkg = params.packageName || resolveGooglePlayPackageName();
  const adFreeSources: string[] = [];
  const activeSourcesSet = new Set<'admin' | 'web' | 'google_play' | 'legacy_profile'>();

  let tier: 'FREE' | 'PRO' | 'VIP' = 'FREE';
  let planId: 'Free' | 'GoldPulse Live Premium' | 'Gold Membership' | 'Royal Membership' | 'Admin' = 'Free';
  let hasVipSignalsAccess = false;
  let hasAiAccess = false;
  let saghaStoreActive = false;
  let bestTierExpiryMs = 0;
  let bestNoAdsExpiryMs = 0;

  const promoteTier = (
    nextTier: 'FREE' | 'PRO' | 'VIP',
    nextPlanId: 'Free' | 'GoldPulse Live Premium' | 'Gold Membership' | 'Royal Membership' | 'Admin',
    expiryMs: number
  ) => {
    const rank = { FREE: 0, PRO: 1, VIP: 2 };
    if (rank[nextTier] > rank[tier]) {
      tier = nextTier;
      planId = nextPlanId;
      bestTierExpiryMs = expiryMs;
    } else if (rank[nextTier] === rank[tier] && nextTier !== 'FREE' && expiryMs > bestTierExpiryMs) {
      bestTierExpiryMs = expiryMs;
    }
  };

  if (params.isAdmin) {
    tier = 'VIP';
    planId = 'Admin';
    hasVipSignalsAccess = true;
    hasAiAccess = true;
    adFreeSources.push('admin_role');
    activeSourcesSet.add('admin');
  }

  // 1. Inspect web subscription from subscriptions_store.json (read-only, never overwritten by Play)
  const webSub = params.webSubStore?.userSubscriptions?.[userId] || null;
  let webSubSummary: EffectiveEntitlementSummary['webSubscription'] = null;
  if (webSub && typeof webSub === 'object') {
    const endMs = Date.parse(String(webSub.endDate || webSub.expiryDate || ''));
    const statusRaw = String(webSub.status || '').toLowerCase();
    const isWebActive =
      (statusRaw === 'active' || (statusRaw === 'canceled' && Boolean(webSub.cancelAtPeriodEnd))) &&
      (!Number.isFinite(endMs) || endMs > nowMs);

    webSubSummary = {
      planId: String(webSub.planId || ''),
      planName: String(webSub.planName || webSub.planId || ''),
      status: String(webSub.status || ''),
      endDate: String(webSub.endDate || webSub.expiryDate || ''),
      autoRenew: Boolean(webSub.autoRenew),
      cancelAtPeriodEnd: Boolean(webSub.cancelAtPeriodEnd),
      paymentMethod: String(webSub.paymentMethod || ''),
      active: isWebActive,
    };

    if (isWebActive) {
      const plans = Array.isArray(params.webSubStore?.plans) ? params.webSubStore.plans : [];
      const matchedPlan = plans.find((p: any) => String(p?.id || '').toLowerCase() === String(webSub.planId || '').toLowerCase());
      const cls = classifyWebPlan(String(webSub.planId || ''), String(webSub.planName || ''), matchedPlan);
      const effectiveEndMs = Number.isFinite(endMs) ? endMs : nowMs + 30 * 86_400_000;

      if (cls.isSagha) {
        saghaStoreActive = true;
      } else if (cls.tier !== 'FREE') {
        activeSourcesSet.add('web');
        promoteTier(cls.tier, cls.planId, effectiveEndMs);
        if (cls.grantsVipSignals) hasVipSignalsAccess = true;
        if (cls.grantsAiAccess) hasAiAccess = true;
        if (cls.grantsNoAds) {
          adFreeSources.push(`web:${cls.planId}`);
          if (effectiveEndMs > bestNoAdsExpiryMs) bestNoAdsExpiryMs = effectiveEndMs;
        }
      }
    }
  }

  // 2. Inspect all Google Play subscriptions belonging to this user
  const userPlayRecords = Object.values(params.gplayStore.subscriptions || {}).filter(
    (rec) => rec && rec.userId === userId
  );

  let adFreeStandaloneActive = false;
  let hasAnyPlayTierSubRecord = false;
  let primaryActivePlayProductId: string | null = null;
  const sanitizedPlayRecords: SanitizedGooglePlaySubscription[] = [];

  for (const rec of userPlayRecords) {
    const expiryMs = Date.parse(String(rec.expiryTime || ''));
    const notExpired = Number.isFinite(expiryMs) && expiryMs > nowMs;
    const isCurrentlyActive =
      !rec.supersededByTokenHash &&
      !rec.voided &&
      !rec.revokedAt &&
      ENTITLED_UPSTREAM_SUB_STATES.has(rec.upstreamState) &&
      notExpired;

    const { purchaseTokenHash, encryptedPurchaseToken: _encHidden, ...rest } = rec;
    sanitizedPlayRecords.push({
      ...rest,
      internalStatus: isCurrentlyActive
        ? rec.internalStatus
        : rec.supersededByTokenHash
        ? 'superseded'
        : rec.voided || rec.revokedAt
        ? 'revoked'
        : !notExpired && ENTITLED_UPSTREAM_SUB_STATES.has(rec.upstreamState)
        ? 'expired'
        : rec.internalStatus,
      isEntitled: isCurrentlyActive,
      tokenHashPrefix: String(purchaseTokenHash || '').slice(0, 12),
      managementUrl: buildGooglePlaySubscriptionManageUrl(rec.productId, pkg),
    });

    const spec = findSubscriptionProductSpec(rec.productId);
    if (spec && spec.tier !== 'FREE') {
      hasAnyPlayTierSubRecord = true;
    }

    if (!isCurrentlyActive) continue;

    activeSourcesSet.add('google_play');
    if (!primaryActivePlayProductId || spec?.tier === 'VIP' || (spec?.tier === 'PRO' && primaryActivePlayProductId === 'gp_sub_adfree')) {
      primaryActivePlayProductId = rec.productId;
    }

    if (spec?.productId === 'gp_sub_adfree') {
      adFreeStandaloneActive = true;
      adFreeSources.push('google_play:gp_sub_adfree');
      if (expiryMs > bestNoAdsExpiryMs) bestNoAdsExpiryMs = expiryMs;
    } else if (spec && spec.internalPlanId !== 'Ad-Free') {
      promoteTier(spec.tier, spec.internalPlanId, expiryMs);
      if (spec.grantsVipSignals) hasVipSignalsAccess = true;
      if (spec.grantsAiAccess) hasAiAccess = true;
      if (spec.grantsNoAds) {
        adFreeSources.push(`google_play:${spec.productId}`);
        if (expiryMs > bestNoAdsExpiryMs) bestNoAdsExpiryMs = expiryMs;
      }
    }
  }

  // 3. Legacy users_store.json fallback ONLY if no explicit web or Play tier subscription exists
  if (!params.isAdmin && !webSub && !hasAnyPlayTierSubRecord && params.user) {
    const userPlanRaw = String(params.user.membershipPlan || 'Free');
    const norm = userPlanRaw.toLowerCase();
    const hasDays =
      params.user.daysRemainingInSubscription === undefined || Number(params.user.daysRemainingInSubscription) > 0;
    if (hasDays) {
      if (norm.includes('royal') || norm.includes('vip') || norm.includes('ملكي')) {
        const legacyExpiry = nowMs + Math.max(1, Number(params.user.daysRemainingInSubscription || 30)) * 86_400_000;
        activeSourcesSet.add('legacy_profile');
        promoteTier('VIP', 'Royal Membership', legacyExpiry);
        hasVipSignalsAccess = true;
        hasAiAccess = true;
        adFreeSources.push('legacy:Royal Membership');
        if (legacyExpiry > bestNoAdsExpiryMs) bestNoAdsExpiryMs = legacyExpiry;
      } else if (norm.includes('gold') || norm.includes('pro') || norm.includes('ذهب')) {
        const legacyExpiry = nowMs + Math.max(1, Number(params.user.daysRemainingInSubscription || 30)) * 86_400_000;
        activeSourcesSet.add('legacy_profile');
        promoteTier('PRO', 'Gold Membership', legacyExpiry);
        hasVipSignalsAccess = true;
        hasAiAccess = true;
        adFreeSources.push('legacy:Gold Membership');
        if (legacyExpiry > bestNoAdsExpiryMs) bestNoAdsExpiryMs = legacyExpiry;
      }
    }
  }

  const no_ads = adFreeSources.length > 0;
  const effectiveExpiryTime = bestTierExpiryMs > 0 ? new Date(bestTierExpiryMs).toISOString() : null;
  const noAdsExpiryTime = bestNoAdsExpiryMs > 0 ? new Date(bestNoAdsExpiryMs).toISOString() : null;
  const maxRemainingMs = Math.max(0, (bestTierExpiryMs || bestNoAdsExpiryMs) - nowMs);
  const daysRemaining = maxRemainingMs > 0 ? Math.ceil(maxRemainingMs / 86_400_000) : 0;

  // Derive normalized 7-state subscriptionStatus + active product/basePlan identifiers
  const sortedPlayRecords = [...sanitizedPlayRecords].sort(
    (a, b) => Date.parse(b.updatedAt || b.expiryTime || '') - Date.parse(a.updatedAt || a.expiryTime || '')
  );
  const primaryActivePlayRec =
    sortedPlayRecords.find((r) => r.isEntitled && r.productId === primaryActivePlayProductId) ||
    sortedPlayRecords.find((r) => r.isEntitled) ||
    null;
  const latestPlayRec = primaryActivePlayRec || sortedPlayRecords[0] || null;

  let subscriptionStatus: UnifiedSubscriptionLifecycleStatus = 'FREE';
  if (params.isAdmin) {
    subscriptionStatus = 'ACTIVE';
  } else if (primaryActivePlayRec) {
    if (primaryActivePlayRec.internalStatus === 'in_grace_period') {
      subscriptionStatus = 'IN_GRACE_PERIOD';
    } else if (primaryActivePlayRec.internalStatus === 'canceled_active_until_expiry') {
      subscriptionStatus = 'CANCELED';
    } else {
      subscriptionStatus = 'ACTIVE';
    }
  } else if (webSubSummary?.active) {
    subscriptionStatus = webSubSummary.cancelAtPeriodEnd ? 'CANCELED' : 'ACTIVE';
  } else if (latestPlayRec) {
    if (latestPlayRec.voided) {
      subscriptionStatus = latestPlayRec.revokedAt && !latestPlayRec.lastVoidedOrderId ? 'REVOKED' : 'REFUNDED';
    } else if (latestPlayRec.internalStatus === 'revoked') {
      subscriptionStatus = 'REVOKED';
    } else if (latestPlayRec.internalStatus === 'pending') {
      subscriptionStatus = 'PENDING';
    } else if (
      latestPlayRec.internalStatus === 'expired' ||
      latestPlayRec.internalStatus === 'on_hold' ||
      latestPlayRec.internalStatus === 'paused'
    ) {
      subscriptionStatus = 'EXPIRED';
    }
  } else if (webSubSummary) {
    const rawWebStatus = String(webSubSummary.status || '').toLowerCase();
    if (rawWebStatus === 'pending') subscriptionStatus = 'PENDING';
    else if (rawWebStatus === 'refunded') subscriptionStatus = 'REFUNDED';
    else if (rawWebStatus === 'revoked') subscriptionStatus = 'REVOKED';
    else if (rawWebStatus === 'canceled' || rawWebStatus === 'cancelled') subscriptionStatus = 'CANCELED';
    else if (rawWebStatus === 'expired') subscriptionStatus = 'EXPIRED';
  } else if (tier !== 'FREE') {
    subscriptionStatus = 'ACTIVE';
  }

  const isPremium = tier !== 'FREE' || hasAiAccess;
  const hasGoldDirectionAccess = isPremium || params.isAdmin;
  const hasTechnicalAnalysisAccess = isPremium || params.isAdmin;
  const currentPeriodEnd = effectiveExpiryTime || noAdsExpiryTime || latestPlayRec?.expiryTime || (webSubSummary?.endDate || null);

  return {
    userId,
    evaluatedAt: new Date(nowMs).toISOString(),
    isPremium,
    no_ads,
    tier,
    planId,
    subscriptionStatus,
    currentPeriodEnd,
    productId: latestPlayRec?.productId || (webSubSummary?.planId || null),
    basePlanId: latestPlayRec?.basePlanId || null,
    hasVipSignalsAccess,
    hasAiAccess,
    hasGoldDirectionAccess,
    hasTechnicalAnalysisAccess,
    adFreeStandaloneActive,
    adFreeSources,
    activeSources: Array.from(activeSourcesSet),
    daysRemaining,
    effectiveExpiryTime,
    noAdsExpiryTime,
    playStoreManageUrl: primaryActivePlayProductId
      ? buildGooglePlaySubscriptionManageUrl(primaryActivePlayProductId, pkg)
      : latestPlayRec?.productId
        ? buildGooglePlaySubscriptionManageUrl(latestPlayRec.productId, pkg)
        : null,
    saghaStore: {
      active: saghaStoreActive,
      androidMode: 'management_only',
      managedOn: 'website',
    },
    webSubscription: webSubSummary,
    googlePlaySubscriptions: sanitizedPlayRecords,
  };
}

export function resolveGlobalEffectiveUserEntitlements(
  userId: string,
  nowMs?: number,
  fallbackUser?: EngineUserProfile | null,
  isAdmin = false
): EffectiveEntitlementSummary {
  if (globalEntitlementResolverFn) {
    return globalEntitlementResolverFn(userId, nowMs);
  }
  const { store } = normalizeAndMigrateStoreData(safeReadJsonFile(DEFAULT_STORE_PATH, createEmptyStore()));
  const webSubStore = safeReadJsonFile(DEFAULT_SUBSCRIPTIONS_STORE_PATH, { plans: [], userSubscriptions: {} });
  return evaluateEffectiveEntitlementsFromSources({
    userId,
    nowMs,
    gplayStore: store,
    webSubStore,
    user: fallbackUser || null,
    isAdmin,
  });
}

function extractRecurringPriceFromUpstream(
  productId: string,
  basePlanId: string,
  lineItem: NonNullable<GoogleSubscriptionPurchaseV2['lineItems']>[number] | undefined
): { amount: number | null; currency: string | null } {
  const rp = lineItem?.autoRenewingPlan?.recurringPrice;
  if (rp && (rp.units !== undefined || rp.nanos !== undefined) && rp.currencyCode) {
    const unitsNum = Number(rp.units || 0);
    const nanosNum = Number(rp.nanos || 0) / 1_000_000_000;
    const computed = Math.round((unitsNum + nanosNum) * 100) / 100;
    return {
      amount: Number.isFinite(computed) ? computed : null,
      currency: String(rp.currencyCode).toUpperCase(),
    };
  }
  const bpSpec = findSubscriptionBasePlanSpec(productId, basePlanId);
  if (bpSpec) {
    return {
      amount: bpSpec.referencePrice,
      currency: bpSpec.referenceCurrency,
    };
  }
  return { amount: null, currency: null };
}

export class GooglePlayEntitlementEngine {
  private readonly transport: GooglePlayApiTransport;
  private readonly callbacks: GooglePlayEngineCallbacks;
  private readonly storeFilePath: string;
  private readonly subscriptionsStoreFilePath: string;
  private readonly packageName: string;
  private readonly encryptionKey?: string | Buffer;
  private readonly rtdnVerifyOptions?: PubSubOidcVerifyOptions;
  private readonly nowProvider: () => number;
  private readonly tokenLocks = new Map<string, Promise<unknown>>();
  private store: GooglePlayPurchasesStoreData;

  constructor(options: GooglePlayEngineOptions) {
    this.transport = options.transport;
    this.callbacks = options.callbacks;
    this.storeFilePath = options.storeFilePath || DEFAULT_STORE_PATH;
    this.subscriptionsStoreFilePath = options.subscriptionsStoreFilePath || DEFAULT_SUBSCRIPTIONS_STORE_PATH;
    this.packageName = options.packageName || resolveGooglePlayPackageName();
    this.encryptionKey = options.tokenEncryptionKey;
    this.rtdnVerifyOptions = options.rtdnVerifyOptions;
    this.nowProvider = options.nowProvider || (() => Date.now());

    if (process.env.NODE_APP_INSTANCE && process.env.NODE_APP_INSTANCE !== '0') {
      console.warn(
        `[GooglePlayBilling] Detected NODE_APP_INSTANCE=${process.env.NODE_APP_INSTANCE}. JSON persistence requires a SINGLE backend process (PM2 instances=1).`
      );
    }

    const rawLoaded = safeReadJsonFile(this.storeFilePath, null as any);
    if (rawLoaded) {
      const { store, migrated } = normalizeAndMigrateStoreData(rawLoaded, this.encryptionKey);
      this.store = store;
      if (migrated) {
        atomicWriteJsonFile(this.storeFilePath, this.store);
      }
    } else {
      this.store = createEmptyStore();
    }

    if (options.registerAsGlobalResolver) {
      globalEntitlementResolverFn = (userId: string, nowMs?: number) =>
        this.resolveEffectiveUserEntitlements(userId, nowMs);
    }
  }

  private persistStore(mutator: (draft: GooglePlayPurchasesStoreData) => void): void {
    const nowMs = this.nowProvider();
    mutator(this.store);

    // Prune purchase intents older than 7 days
    const intentCutoffMs = nowMs - INTENT_RETENTION_MS;
    for (const [k, v] of Object.entries(this.store.purchaseIntents)) {
      if (Date.parse(v.createdAt) < intentCutoffMs) {
        delete this.store.purchaseIntents[k];
      }
    }

    // Prune processed RTDN message IDs older than 60 days + enforce max cap
    const rtdnCutoffMs = nowMs - RTDN_RETENTION_MS;
    const rtdnEntries = Object.entries(this.store.processedRtdnMessages);
    for (const [msgId, msgRec] of rtdnEntries) {
      const recMs = Date.parse(String(msgRec?.receivedAt || ''));
      if (Number.isFinite(recMs) && recMs < rtdnCutoffMs) {
        delete this.store.processedRtdnMessages[msgId];
      }
    }
    const remainingRtdn = Object.entries(this.store.processedRtdnMessages);
    if (remainingRtdn.length > RTDN_MAX_MESSAGES) {
      remainingRtdn.sort((a, b) => Date.parse(a[1].receivedAt) - Date.parse(b[1].receivedAt));
      const excess = remainingRtdn.length - RTDN_MAX_MESSAGES;
      for (let i = 0; i < excess; i += 1) {
        delete this.store.processedRtdnMessages[remainingRtdn[i][0]];
      }
    }

    if (this.store.auditLogs.length > 500) {
      this.store.auditLogs = this.store.auditLogs.slice(0, 500);
    }
    atomicWriteJsonFile(this.storeFilePath, this.store);
    if (this.storeFilePath === DEFAULT_STORE_PATH) {
      saveBillingStoreSnapshotToSqlite('google_play_purchases_v2', this.store);
    }
  }

  private async withTokenLock<T>(tokenHashOrKey: string, task: () => Promise<T>): Promise<T> {
    const key = String(tokenHashOrKey || '').trim() || '__empty__';
    const prev = this.tokenLocks.get(key) || Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const queued = prev.then(() => gate);
    this.tokenLocks.set(key, queued);

    await prev.catch(() => undefined);
    try {
      return await task();
    } finally {
      release();
      if (this.tokenLocks.get(key) === queued) {
        this.tokenLocks.delete(key);
      }
    }
  }

  private appendAudit(entry: Omit<GooglePlayBillingAuditEntry, 'id' | 'at'>): void {
    this.store.auditLogs.unshift({
      id: `gplay_audit_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      at: new Date(this.nowProvider()).toISOString(),
      ...entry,
      detail: entry.detail ? redactPurchaseTokensInText(entry.detail, 240) : undefined,
    });
  }

  private readWebSubscriptionsStore(): { plans?: any[]; userSubscriptions?: Record<string, any> } {
    return safeReadJsonFile(this.subscriptionsStoreFilePath, { plans: [], userSubscriptions: {} });
  }

  public resolveEffectiveUserEntitlements(userId: string, nowMs?: number): EffectiveEntitlementSummary {
    const user = this.callbacks.getUserById(userId) || null;
    const isAdmin = this.callbacks.isAdminUser(user);
    return evaluateEffectiveEntitlementsFromSources({
      userId,
      nowMs: nowMs ?? this.nowProvider(),
      gplayStore: this.store,
      webSubStore: this.readWebSubscriptionsStore(),
      user,
      isAdmin,
      packageName: this.packageName,
    });
  }

  public getUserPurchaseHistorySummary(userId: string) {
    const cleanUid = String(userId || '').trim();
    const oneTimePurchases = Object.values(this.store.oneTimePurchases)
      .filter((r) => r && r.userId === cleanUid)
      .map(({ purchaseTokenHash, encryptedPurchaseToken: _encHidden, ...rest }) => ({
        ...rest,
        tokenHashPrefix: purchaseTokenHash.slice(0, 12),
      }));
    const entitlements = this.resolveEffectiveUserEntitlements(cleanUid);
    return {
      entitlements,
      tokenBalance: this.callbacks.getUserTokenBalance(cleanUid),
      oneTimePurchases,
      subscriptions: entitlements.googlePlaySubscriptions,
    };
  }

  public async preparePurchaseIntent(params: {
    userId: string;
    productId: string;
    basePlanId?: string;
  }) {
    const userId = String(params.userId || '').trim();
    const productId = String(params.productId || '').trim();
    const basePlanId = params.basePlanId ? String(params.basePlanId).trim() : undefined;

    if (!userId) {
      return { httpStatus: 401, success: false, code: 'UNAUTHORIZED', error: 'User authentication required' };
    }
    if (isWebManagedOnlyProduct(productId)) {
      return {
        httpStatus: 400,
        success: false,
        code: 'SAGHA_STORE_WEB_MANAGED_ONLY',
        error: 'Sagha Store subscriptions are website-managed and unavailable via Google Play Billing.',
      };
    }

    const consumable = findConsumableProductSpec(productId);
    const subSpec = findSubscriptionProductSpec(productId);
    if (!consumable && !subSpec) {
      return {
        httpStatus: 400,
        success: false,
        code: 'INVALID_PRODUCT_OR_BASE_PLAN',
        error: `Unknown Google Play productId: ${productId}`,
      };
    }

    if (subSpec && basePlanId && !findSubscriptionBasePlanSpec(productId, basePlanId)) {
      return {
        httpStatus: 400,
        success: false,
        code: 'INVALID_PRODUCT_OR_BASE_PLAN',
        error: `Invalid basePlanId '${basePlanId}' for product '${productId}'`,
      };
    }

    const nowMs = this.nowProvider();
    const intentId = `gpint_${nowMs.toString(36)}_${crypto.randomBytes(6).toString('hex')}`;
    const obfuscatedAccountId = computeObfuscatedAccountId(userId);
    const obfuscatedProfileId = computeObfuscatedProfileId(intentId);
    const record: GooglePlayPurchaseIntentRecord = {
      intentId,
      userId,
      productId,
      productType: consumable ? 'inapp' : 'subs',
      basePlanId,
      obfuscatedAccountId,
      obfuscatedProfileId,
      createdAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + 30 * 60_000).toISOString(),
      status: 'prepared',
      completedAt: null,
      boundTokenHash: null,
    };

    this.persistStore((draft) => {
      draft.purchaseIntents[intentId] = record;
      this.appendAudit({
        event: 'intent_prepared',
        userId,
        productId,
        detail: basePlanId || 'inapp',
      });
    });

    return {
      httpStatus: 200,
      success: true,
      intent: {
        intentId,
        packageName: this.packageName,
        productId,
        productType: record.productType,
        basePlanId: basePlanId || null,
        obfuscatedAccountId,
        obfuscatedProfileId,
        expiresAt: record.expiresAt,
      },
    };
  }

  private findValidPreparedIntent(
    userId: string,
    productId: string,
    nowMs: number,
    obfuscatedProfileId?: string
  ): GooglePlayPurchaseIntentRecord | null {
    const candidates = Object.values(this.store.purchaseIntents).filter((i) => {
      if (!i || i.userId !== userId || i.productId !== productId || i.status !== 'prepared') return false;
      const expMs = Date.parse(String(i.expiresAt || ''));
      if (!Number.isFinite(expMs) || expMs <= nowMs) return false;
      if (obfuscatedProfileId && i.obfuscatedProfileId !== obfuscatedProfileId) return false;
      return true;
    });
    candidates.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return candidates[0] || null;
  }

  private markPreparedIntentCompleted(
    draft: GooglePlayPurchasesStoreData,
    intentId: string | null | undefined,
    tokenHash: string,
    nowIso: string
  ): void {
    if (!intentId || !draft.purchaseIntents[intentId]) return;
    draft.purchaseIntents[intentId].status = 'completed';
    draft.purchaseIntents[intentId].completedAt = nowIso;
    draft.purchaseIntents[intentId].boundTokenHash = tokenHash;
  }

  private validateAndMapProductLineItem(
    upstream: GoogleProductPurchaseV2,
    expectedProductId?: string
  ) {
    const items = Array.isArray(upstream.productLineItem) ? upstream.productLineItem : [];
    const matched = expectedProductId
      ? items.find((i) => i.productId === expectedProductId) || items[0]
      : items[0];
    if (!matched || !matched.productId) {
      return { errorCode: 'MISSING_PRODUCT_LINE_ITEM' as const, lineItem: null };
    }
    if (expectedProductId && matched.productId !== expectedProductId) {
      return { errorCode: 'PRODUCT_ID_MISMATCH' as const, lineItem: matched };
    }
    return { errorCode: null, lineItem: matched };
  }

  public async verifyOneTimeProductPurchase(params: {
    userId: string;
    productId: string;
    purchaseToken: string;
    packageName?: string;
    bypassIntentRequirementForTrustedRtdn?: boolean;
    prefetchedUpstream?: GoogleProductPurchaseV2;
  }) {
    const userId = String(params.userId || '').trim();
    const productId = String(params.productId || '').trim();
    const purchaseToken = String(params.purchaseToken || '').trim();
    const reqPkg = String(params.packageName || this.packageName).trim();

    if (!userId) {
      return { httpStatus: 401, success: false, code: 'UNAUTHORIZED', error: 'Authentication required' };
    }
    if (!purchaseToken) {
      return { httpStatus: 400, success: false, code: 'MISSING_PURCHASE_TOKEN', error: 'purchaseToken is required' };
    }
    if (reqPkg !== this.packageName) {
      return { httpStatus: 400, success: false, code: 'PACKAGE_NAME_MISMATCH', error: 'Invalid Android packageName' };
    }
    if (isWebManagedOnlyProduct(productId)) {
      return {
        httpStatus: 400,
        success: false,
        code: 'SAGHA_STORE_WEB_MANAGED_ONLY',
        error: 'Sagha Store subscriptions remain website-managed.',
      };
    }

    const skuSpec = findConsumableProductSpec(productId);
    if (!skuSpec) {
      return { httpStatus: 400, success: false, code: 'INVALID_CONSUMABLE_SKU', error: `Unsupported consumable productId: ${productId}` };
    }

    const tokenHash = hashPurchaseToken(purchaseToken);
    return await this.withTokenLock(tokenHash, async () => {
      const existing = this.store.oneTimePurchases[tokenHash];

      if (existing && existing.userId !== userId) {
        return {
          httpStatus: 403,
          success: false,
          code: 'PURCHASE_TOKEN_BOUND_TO_ANOTHER_USER',
          error: 'This purchase token belongs to another account.',
        };
      }

      if (
        existing?.fullyVoided ||
        existing?.voided ||
        Object.values(this.store.voidedPurchases).some((v) => v.purchaseTokenHash === tokenHash && v.productType === 'inapp')
      ) {
        return {
          httpStatus: 409,
          success: false,
          code: 'PURCHASE_VOIDED',
          error: 'This purchase has been refunded or voided.',
        };
      }

      let upstream: GoogleProductPurchaseV2;
      if (params.prefetchedUpstream) {
        upstream = params.prefetchedUpstream;
      } else {
        try {
          upstream = await this.transport.getProductPurchaseV2(this.packageName, purchaseToken);
        } catch (err: any) {
          if (err instanceof GooglePlayApiError) {
            const httpStatus = err.statusCode === 503 || err.statusCode === 504 ? err.statusCode : err.statusCode >= 500 ? 502 : 400;
            return {
              httpStatus,
              success: false,
              retryable: err.isRetryable,
              code: err.code || 'INVALID_PURCHASE_TOKEN',
              error: redactPurchaseTokensInText(err.message),
            };
          }
          throw err;
        }
      }

      const lineCheck = this.validateAndMapProductLineItem(upstream, productId);
      if (lineCheck.errorCode || !lineCheck.lineItem) {
        return {
          httpStatus: 400,
          success: false,
          code: lineCheck.errorCode || 'MISSING_PRODUCT_LINE_ITEM',
          error: 'Upstream product line item does not match requested productId.',
        };
      }
      const lineItem = lineCheck.lineItem;

      const nowMs = this.nowProvider();
      const upstreamAccountId = upstream.obfuscatedExternalAccountId?.trim();
      const expectedAccountId = computeObfuscatedAccountId(userId);
      if (upstreamAccountId && upstreamAccountId !== expectedAccountId) {
        return {
          httpStatus: 403,
          success: false,
          code: 'ACCOUNT_OWNERSHIP_MISMATCH',
          error: 'Google Play purchase account identifier does not match authenticated user.',
        };
      }

      let consumedIntentId: string | null = null;
      if (!upstreamAccountId && !existing && !params.bypassIntentRequirementForTrustedRtdn) {
        const validIntent = this.findValidPreparedIntent(
          userId,
          productId,
          nowMs,
          upstream.obfuscatedExternalProfileId?.trim() || undefined
        );
        if (!validIntent) {
          return {
            httpStatus: 403,
            success: false,
            code: 'MISSING_ACCOUNT_BINDING',
            error: 'Purchase missing obfuscatedExternalAccountId and valid unexpired purchase intent.',
          };
        }
        consumedIntentId = validIntent.intentId;
      }

      const purchaseState = String(upstream.purchaseStateContext?.purchaseState || 'PURCHASE_STATE_UNSPECIFIED');
      const ackState = String(upstream.acknowledgementState || 'ACKNOWLEDGEMENT_STATE_UNSPECIFIED');
      const consumptionState = String(
        lineItem.consumptionState || lineItem.productOfferDetails?.consumptionState || 'CONSUMPTION_STATE_UNSPECIFIED'
      );
      const quantity = Math.max(1, Number(lineItem.quantity || lineItem.productOfferDetails?.quantity || 1));
      const orderId = String(upstream.orderId || `gplay_order_${tokenHash.slice(0, 16)}`).trim();
      const nowIso = new Date(nowMs).toISOString();

      if (purchaseState === 'PENDING') {
        const pendingRecord: StoredOneTimePurchaseRecord = existing || {
          purchaseTokenHash: tokenHash,
          encryptedPurchaseToken: encryptPurchaseToken(purchaseToken, tokenHash, this.encryptionKey),
          userId,
          productId,
          internalPackageId: skuSpec.internalPackageId,
          orderId,
          quantity,
          tokensGranted: 0,
          purchaseState: 'PENDING',
          acknowledgementState: ackState,
          consumptionState,
          credited: false,
          creditedAt: null,
          consumed: false,
          consumedAt: null,
          voided: false,
          fullyVoided: false,
          voidedAt: null,
          clawedBackQuantity: 0,
          clawedBackTokens: 0,
          regionCode: upstream.regionCode,
          isTestPurchase: Boolean(upstream.testPurchaseContext),
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        pendingRecord.purchaseState = 'PENDING';
        pendingRecord.updatedAt = nowIso;
        this.persistStore((draft) => {
          draft.oneTimePurchases[tokenHash] = pendingRecord;
          this.markPreparedIntentCompleted(draft, consumedIntentId, tokenHash, nowIso);
          this.appendAudit({
            event: 'one_time_pending',
            userId,
            productId,
            orderId,
            tokenHashPrefix: tokenHash.slice(0, 12),
          });
        });

        return {
          httpStatus: 200,
          success: true,
          status: 'pending',
          idempotent: false,
          tokensGranted: 0,
          consumed: false,
          newBalance: this.callbacks.getUserTokenBalance(userId),
          purchase: {
            productId,
            orderId,
            purchaseState: 'PENDING',
          },
        };
      }

      if (purchaseState !== 'PURCHASED') {
        if (existing) {
          this.persistStore((draft) => {
            if (draft.oneTimePurchases[tokenHash]) {
              draft.oneTimePurchases[tokenHash].purchaseState = purchaseState;
              draft.oneTimePurchases[tokenHash].encryptedPurchaseToken = null;
              draft.oneTimePurchases[tokenHash].updatedAt = nowIso;
            }
          });
        }
        return {
          httpStatus: 400,
          success: false,
          status: 'cancelled',
          code: 'PURCHASE_NOT_COMPLETED',
          error: `Purchase state is ${purchaseState}, expected PURCHASED.`,
        };
      }

      const existingByOrder = upstream.orderId
        ? Object.entries(this.store.oneTimePurchases).find(
            ([h, rec]) => h !== tokenHash && rec.orderId === upstream.orderId && rec.credited
          )
        : undefined;
      if (existingByOrder) {
        if (existingByOrder[1].userId !== userId) {
          return {
            httpStatus: 403,
            success: false,
            code: 'ORDER_BOUND_TO_ANOTHER_USER',
            error: 'Order ID already fulfilled for another user.',
          };
        }
        return {
          httpStatus: 200,
          success: true,
          status: 'purchased',
          idempotent: true,
          tokensGranted: 0,
          consumed: existingByOrder[1].consumed,
          newBalance: this.callbacks.getUserTokenBalance(userId),
        };
      }

      // Already credited idempotent path + retry :consume if needed
      if (existing && existing.credited) {
        let consumed = existing.consumed;
        let consumePendingRetry = false;

        if (!consumed && consumptionState === 'CONSUMPTION_STATE_CONSUMED') {
          consumed = true;
          this.persistStore((draft) => {
            if (draft.oneTimePurchases[tokenHash]) {
              draft.oneTimePurchases[tokenHash].consumed = true;
              draft.oneTimePurchases[tokenHash].consumptionState = 'CONSUMPTION_STATE_CONSUMED';
              draft.oneTimePurchases[tokenHash].consumedAt = nowIso;
              draft.oneTimePurchases[tokenHash].encryptedPurchaseToken = null;
              draft.oneTimePurchases[tokenHash].updatedAt = nowIso;
            }
          });
        } else if (!consumed) {
          try {
            await this.transport.consumeProductPurchase(this.packageName, productId, purchaseToken);
            consumed = true;
            this.persistStore((draft) => {
              if (draft.oneTimePurchases[tokenHash]) {
                draft.oneTimePurchases[tokenHash].consumed = true;
                draft.oneTimePurchases[tokenHash].consumptionState = 'CONSUMPTION_STATE_CONSUMED';
                draft.oneTimePurchases[tokenHash].consumedAt = nowIso;
                draft.oneTimePurchases[tokenHash].encryptedPurchaseToken = null;
                draft.oneTimePurchases[tokenHash].updatedAt = nowIso;
              }
              this.appendAudit({
                event: 'one_time_consume_retried_ok',
                userId,
                productId,
                orderId,
                tokenHashPrefix: tokenHash.slice(0, 12),
              });
            });
          } catch (err: any) {
            consumePendingRetry = true;
            this.persistStore((draft) => {
              if (draft.oneTimePurchases[tokenHash] && !draft.oneTimePurchases[tokenHash].encryptedPurchaseToken) {
                draft.oneTimePurchases[tokenHash].encryptedPurchaseToken = encryptPurchaseToken(
                  purchaseToken,
                  tokenHash,
                  this.encryptionKey
                );
              }
              this.appendAudit({
                event: 'consume_retry_pending',
                userId,
                productId,
                orderId,
                tokenHashPrefix: tokenHash.slice(0, 12),
                detail: err?.message,
              });
            });
          }
        }

        return {
          httpStatus: 200,
          success: true,
          status: 'purchased',
          idempotent: true,
          tokensGranted: 0,
          consumed,
          consumePendingRetry,
          newBalance: this.callbacks.getUserTokenBalance(userId),
          purchase: {
            productId,
            orderId: existing.orderId,
            tokensPreviouslyGranted: existing.tokensGranted,
          },
        };
      }

      if (!existing?.credited && consumptionState === 'CONSUMPTION_STATE_CONSUMED') {
        return {
          httpStatus: 409,
          success: false,
          code: 'PURCHASE_ALREADY_CONSUMED_UPSTREAM',
          error: 'This purchase token was already consumed outside an unrecorded session.',
        };
      }

      const tokensToGrant = skuSpec.tokens * quantity;
      const creditResult = await this.callbacks.creditGooglePlayTokens({
        userId,
        tokens: tokensToGrant,
        productId,
        orderId,
        purchaseTokenHash: tokenHash,
      });

      const creditedRecord: StoredOneTimePurchaseRecord = {
        purchaseTokenHash: tokenHash,
        encryptedPurchaseToken: encryptPurchaseToken(purchaseToken, tokenHash, this.encryptionKey),
        userId,
        productId,
        internalPackageId: skuSpec.internalPackageId,
        orderId,
        quantity,
        tokensGranted: tokensToGrant,
        purchaseState: 'PURCHASED',
        acknowledgementState: ackState,
        consumptionState,
        credited: true,
        creditedAt: nowIso,
        consumed: false,
        consumedAt: null,
        voided: false,
        fullyVoided: false,
        voidedAt: null,
        clawedBackQuantity: 0,
        clawedBackTokens: 0,
        regionCode: upstream.regionCode,
        isTestPurchase: Boolean(upstream.testPurchaseContext),
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      this.persistStore((draft) => {
        draft.oneTimePurchases[tokenHash] = creditedRecord;
        this.markPreparedIntentCompleted(draft, consumedIntentId, tokenHash, nowIso);
        this.appendAudit({
          event: 'one_time_credited',
          userId,
          productId,
          orderId,
          tokenHashPrefix: tokenHash.slice(0, 12),
          detail: `+${tokensToGrant} tokens (qty=${quantity})`,
        });
      });

      let consumed = false;
      let consumePendingRetry = false;
      try {
        await this.transport.consumeProductPurchase(this.packageName, productId, purchaseToken);
        consumed = true;
        this.persistStore((draft) => {
          if (draft.oneTimePurchases[tokenHash]) {
            draft.oneTimePurchases[tokenHash].consumed = true;
            draft.oneTimePurchases[tokenHash].consumptionState = 'CONSUMPTION_STATE_CONSUMED';
            draft.oneTimePurchases[tokenHash].consumedAt = new Date(this.nowProvider()).toISOString();
            draft.oneTimePurchases[tokenHash].encryptedPurchaseToken = null;
            draft.oneTimePurchases[tokenHash].updatedAt = new Date(this.nowProvider()).toISOString();
          }
          this.appendAudit({
            event: 'one_time_consumed',
            userId,
            productId,
            orderId,
            tokenHashPrefix: tokenHash.slice(0, 12),
          });
        });
      } catch (err: any) {
        consumePendingRetry = true;
        this.persistStore(() => {
          this.appendAudit({
            event: 'consume_retry_pending',
            userId,
            productId,
            orderId,
            tokenHashPrefix: tokenHash.slice(0, 12),
            detail: err?.message,
          });
        });
      }

      return {
        httpStatus: 200,
        success: true,
        status: 'purchased',
        idempotent: Boolean(creditResult.alreadyCredited),
        tokensGranted: creditResult.alreadyCredited ? 0 : tokensToGrant,
        consumed,
        consumePendingRetry,
        newBalance: creditResult.newBalance,
        purchase: {
          productId,
          internalPackageId: skuSpec.internalPackageId,
          orderId,
          quantity,
        },
      };
    });
  }

  public async verifySubscriptionPurchase(params: {
    userId: string;
    productId?: string;
    basePlanId?: string;
    purchaseToken: string;
    packageName?: string;
    forceRevoked?: boolean;
    bypassIntentRequirementForTrustedRtdn?: boolean;
    prefetchedUpstream?: GoogleSubscriptionPurchaseV2;
  }) {
    const userId = String(params.userId || '').trim();
    const requestedProductId = params.productId ? String(params.productId).trim() : '';
    const requestedBasePlanId = params.basePlanId ? String(params.basePlanId).trim() : '';
    const purchaseToken = String(params.purchaseToken || '').trim();
    const reqPkg = String(params.packageName || this.packageName).trim();

    if (!userId) {
      return { httpStatus: 401, success: false, code: 'UNAUTHORIZED', error: 'Authentication required' };
    }
    if (!purchaseToken) {
      return { httpStatus: 400, success: false, code: 'MISSING_PURCHASE_TOKEN', error: 'purchaseToken is required' };
    }
    if (reqPkg !== this.packageName) {
      return { httpStatus: 400, success: false, code: 'PACKAGE_NAME_MISMATCH', error: 'Invalid Android packageName' };
    }
    if (requestedProductId && isWebManagedOnlyProduct(requestedProductId)) {
      return {
        httpStatus: 400,
        success: false,
        code: 'SAGHA_STORE_WEB_MANAGED_ONLY',
        error: 'Sagha Store subscriptions remain website-managed.',
      };
    }

    const tokenHash = hashPurchaseToken(purchaseToken);
    return await this.withTokenLock(tokenHash, async () => {
      const existing = this.store.subscriptions[tokenHash];

      if (existing && existing.userId !== userId) {
        return {
          httpStatus: 403,
          success: false,
          code: 'PURCHASE_TOKEN_BOUND_TO_ANOTHER_USER',
          error: 'This subscription token belongs to another user account.',
        };
      }

      let upstream: GoogleSubscriptionPurchaseV2;
      if (params.prefetchedUpstream) {
        upstream = params.prefetchedUpstream;
      } else {
        try {
          upstream = await this.transport.getSubscriptionPurchaseV2(this.packageName, purchaseToken);
        } catch (err: any) {
          if (err instanceof GooglePlayApiError) {
            const httpStatus = err.statusCode === 503 || err.statusCode === 504 ? err.statusCode : err.statusCode >= 500 ? 502 : 400;
            return {
              httpStatus,
              success: false,
              retryable: err.isRetryable,
              code: err.code || 'INVALID_PURCHASE_TOKEN',
              error: redactPurchaseTokensInText(err.message),
            };
          }
          throw err;
        }
      }

      const lineItems = Array.isArray(upstream.lineItems) ? upstream.lineItems : [];
      const lineItem =
        (requestedProductId ? lineItems.find((li) => li.productId === requestedProductId) : undefined) || lineItems[0];
      const upstreamProductId = String(lineItem?.productId || requestedProductId || '').trim();
      const spec = findSubscriptionProductSpec(upstreamProductId);
      if (!spec) {
        return {
          httpStatus: 400,
          success: false,
          code: 'INVALID_SUBSCRIPTION_SKU',
          error: `Unsupported Google Play subscription SKU: ${upstreamProductId || '(missing)'}`,
        };
      }
      if (requestedProductId && upstreamProductId !== requestedProductId) {
        return {
          httpStatus: 400,
          success: false,
          code: 'PRODUCT_ID_MISMATCH',
          error: `Subscription product mismatch: expected ${requestedProductId}, upstream returned ${upstreamProductId}`,
        };
      }

      const resolvedBasePlanId = String(
        lineItem?.offerDetails?.basePlanId || requestedBasePlanId || Object.keys(spec.basePlans)[0] || ''
      ).trim();

      const nowMs = this.nowProvider();
      const upstreamAccountId = upstream.externalAccountIdentifiers?.obfuscatedExternalAccountId?.trim();
      const expectedAccountId = computeObfuscatedAccountId(userId);
      if (upstreamAccountId && upstreamAccountId !== expectedAccountId) {
        return {
          httpStatus: 403,
          success: false,
          code: 'ACCOUNT_OWNERSHIP_MISMATCH',
          error: 'Google Play subscription account identifier does not match authenticated user.',
        };
      }

      const linkedToken = upstream.linkedPurchaseToken?.trim();
      const linkedTokenHash = linkedToken ? hashPurchaseToken(linkedToken) : undefined;
      if (linkedTokenHash) {
        const linkedExisting = this.store.subscriptions[linkedTokenHash];
        if (linkedExisting && linkedExisting.userId !== userId) {
          return {
            httpStatus: 403,
            success: false,
            code: 'LINKED_PURCHASE_ACCOUNT_MISMATCH',
            error: 'Linked prior subscription token belongs to another user.',
          };
        }
      }

      let consumedIntentId: string | null = null;
      if (!upstreamAccountId && !existing && !params.bypassIntentRequirementForTrustedRtdn) {
        const linkedToSameUser = Boolean(linkedTokenHash && this.store.subscriptions[linkedTokenHash]?.userId === userId);
        if (!linkedToSameUser) {
          const validIntent = this.findValidPreparedIntent(
            userId,
            spec.productId,
            nowMs,
            upstream.externalAccountIdentifiers?.obfuscatedExternalProfileId?.trim() || undefined
          );
          if (!validIntent) {
            return {
              httpStatus: 403,
              success: false,
              code: 'MISSING_ACCOUNT_BINDING',
              error: 'Subscription verification missing obfuscatedExternalAccountId or valid unexpired purchase intent.',
            };
          }
          consumedIntentId = validIntent.intentId;
        }
      }

      const nowIso = new Date(nowMs).toISOString();
      const expiryTime = String(lineItem?.expiryTime || existing?.expiryTime || '');
      const expiryMs = Date.parse(expiryTime);
      const notExpired = Number.isFinite(expiryMs) && expiryMs > nowMs;
      const upstreamState = String(upstream.subscriptionState || 'SUBSCRIPTION_STATE_UNSPECIFIED');
      const latestOrderId = String(
        upstream.latestOrderId || lineItem?.latestSuccessfulOrderId || existing?.latestOrderId || ''
      ).trim();

      const orderSpecificVoided = Boolean(
        latestOrderId && this.store.voidedPurchases[`${tokenHash}:${latestOrderId}`]
      );
      const hasNewerActiveOrder = Boolean(
        !params.forceRevoked &&
          upstreamState === 'SUBSCRIPTION_STATE_ACTIVE' &&
          notExpired &&
          latestOrderId &&
          latestOrderId !== existing?.latestOrderId &&
          latestOrderId !== existing?.lastVoidedOrderId &&
          !orderSpecificVoided
      );

      const isVoidedOrRevoked = Boolean(
        params.forceRevoked ||
          orderSpecificVoided ||
          ((existing?.voided || existing?.revokedAt) && !hasNewerActiveOrder)
      );

      let internalStatus: StoredGooglePlaySubscriptionRecord['internalStatus'] = 'expired';
      let isEntitled = false;

      if (isVoidedOrRevoked) {
        internalStatus = 'revoked';
        isEntitled = false;
      } else if (upstreamState === 'SUBSCRIPTION_STATE_ACTIVE') {
        internalStatus = notExpired ? 'active' : 'expired';
        isEntitled = notExpired;
      } else if (upstreamState === 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD') {
        internalStatus = notExpired ? 'in_grace_period' : 'expired';
        isEntitled = notExpired;
      } else if (upstreamState === 'SUBSCRIPTION_STATE_CANCELED') {
        internalStatus = notExpired ? 'canceled_active_until_expiry' : 'expired';
        isEntitled = notExpired;
      } else if (upstreamState === 'SUBSCRIPTION_STATE_ON_HOLD') {
        internalStatus = 'on_hold';
        isEntitled = false;
      } else if (upstreamState === 'SUBSCRIPTION_STATE_PAUSED') {
        internalStatus = 'paused';
        isEntitled = false;
      } else if (
        upstreamState === 'SUBSCRIPTION_STATE_PENDING' ||
        upstreamState === 'SUBSCRIPTION_STATE_PENDING_PURCHASE_CANCELED'
      ) {
        internalStatus = 'pending';
        isEntitled = false;
      } else {
        internalStatus = 'expired';
        isEntitled = false;
      }

      const isRenewal = Boolean(existing?.latestOrderId && latestOrderId && existing.latestOrderId !== latestOrderId);
      const renewalCount = (existing?.renewalCount || 0) + (isRenewal ? 1 : 0);
      const lastRenewedAt = isRenewal ? nowIso : existing?.lastRenewedAt || null;

      let acknowledged =
        upstream.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED' ||
        Boolean(existing?.acknowledged);
      let acknowledgedAt = existing?.acknowledgedAt || (acknowledged ? nowIso : null);

      const shouldAcknowledge =
        !acknowledged &&
        !isVoidedOrRevoked &&
        (upstreamState === 'SUBSCRIPTION_STATE_ACTIVE' ||
          upstreamState === 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD' ||
          upstreamState === 'SUBSCRIPTION_STATE_CANCELED');

      if (shouldAcknowledge) {
        try {
          await this.transport.acknowledgeSubscriptionPurchase(this.packageName, spec.productId, purchaseToken);
          acknowledged = true;
          acknowledgedAt = new Date(this.nowProvider()).toISOString();
        } catch (err: any) {
          this.persistStore(() => {
            this.appendAudit({
              event: 'subscription_ack_retry_pending',
              userId,
              productId: spec.productId,
              orderId: latestOrderId,
              tokenHashPrefix: tokenHash.slice(0, 12),
              detail: err?.message,
            });
          });
        }
      }

      const pricing = extractRecurringPriceFromUpstream(spec.productId, resolvedBasePlanId, lineItem);

      const record: StoredGooglePlaySubscriptionRecord = {
        purchaseTokenHash: tokenHash,
        encryptedPurchaseToken: existing?.voided === false || !isVoidedOrRevoked
          ? encryptPurchaseToken(purchaseToken, tokenHash, this.encryptionKey)
          : null,
        userId,
        productId: spec.productId,
        basePlanId: resolvedBasePlanId,
        internalPlanId: spec.internalPlanId,
        tier: spec.tier,
        grantsVipSignals: spec.grantsVipSignals,
        grantsAiAccess: spec.grantsAiAccess,
        grantsNoAds: spec.grantsNoAds,
        bonusTokensGranted: 0,
        recurringPriceAmount: pricing.amount,
        recurringCurrency: pricing.currency,
        upstreamState,
        internalStatus,
        isEntitled,
        startTime: String(upstream.startTime || existing?.startTime || nowIso),
        expiryTime,
        latestOrderId,
        lastVoidedOrderId: existing?.lastVoidedOrderId || null,
        linkedPurchaseTokenHash: linkedTokenHash || existing?.linkedPurchaseTokenHash,
        autoRenewEnabled: Boolean(lineItem?.autoRenewingPlan?.autoRenewEnabled),
        acknowledged,
        acknowledgedAt,
        voided: isVoidedOrRevoked,
        revokedAt: params.forceRevoked ? nowIso : isVoidedOrRevoked ? existing?.revokedAt || nowIso : null,
        renewalCount,
        lastRenewedAt,
        regionCode: upstream.regionCode,
        isTestPurchase: Boolean(upstream.testPurchase),
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      this.persistStore((draft) => {
        if (linkedTokenHash && draft.subscriptions[linkedTokenHash] && draft.subscriptions[linkedTokenHash].userId === userId) {
          draft.subscriptions[linkedTokenHash].supersededByTokenHash = tokenHash;
          draft.subscriptions[linkedTokenHash].isEntitled = false;
          draft.subscriptions[linkedTokenHash].internalStatus = 'superseded';
          draft.subscriptions[linkedTokenHash].updatedAt = nowIso;
        }
        draft.subscriptions[tokenHash] = record;
        this.markPreparedIntentCompleted(draft, consumedIntentId, tokenHash, nowIso);
        this.appendAudit({
          event: isRenewal ? 'subscription_renewed' : 'subscription_verified',
          userId,
          productId: spec.productId,
          orderId: latestOrderId,
          tokenHashPrefix: tokenHash.slice(0, 12),
          detail: `${upstreamState} -> ${internalStatus} (no_ads=${spec.grantsNoAds}, bonusTokens=0)`,
        });
      });

      const entitlements = this.resolveEffectiveUserEntitlements(userId, nowMs);
      if (this.storeFilePath === DEFAULT_STORE_PATH) {
        upsertUserEntitlementMirror(entitlements as unknown as Record<string, unknown> & typeof entitlements);
      }
      this.callbacks.syncUserMembershipProfile?.(userId, entitlements);

      const { purchaseTokenHash: _hidden, encryptedPurchaseToken: _encHidden, ...sanitized } = record;
      return {
        httpStatus: 200,
        success: true,
        status: internalStatus,
        isEntitled,
        bonusTokensGranted: 0,
        subscription: {
          ...sanitized,
          tokenHashPrefix: tokenHash.slice(0, 12),
          managementUrl: buildGooglePlaySubscriptionManageUrl(record.productId, this.packageName),
        },
        entitlements,
      };
    });
  }

  public async restoreUserPurchases(params: {
    userId: string;
    purchases?: Array<{
      purchaseToken: string;
      productId?: string;
      productType?: 'inapp' | 'subs';
      basePlanId?: string;
      packageName?: string;
    }>;
  }) {
    const userId = String(params.userId || '').trim();
    if (!userId) {
      return { httpStatus: 401, success: false, code: 'UNAUTHORIZED', error: 'Authentication required' };
    }

    const inputPurchases = Array.isArray(params.purchases) ? params.purchases : [];
    const results: Array<{
      productId?: string;
      productType: string;
      status: string;
      success: boolean;
      code?: string;
      tokensGranted?: number;
      isEntitled?: boolean;
    }> = [];
    const processedTokenHashes = new Set<string>();

    for (const item of inputPurchases) {
      const token = String(item?.purchaseToken || '').trim();
      const productId = String(item?.productId || '').trim();
      if (!token) continue;
      const tokHash = hashPurchaseToken(token);
      if (processedTokenHashes.has(tokHash)) continue;
      processedTokenHashes.add(tokHash);

      const inferredType =
        item?.productType === 'inapp' || findConsumableProductSpec(productId)
          ? 'inapp'
          : 'subs';

      if (inferredType === 'inapp') {
        const res = await this.verifyOneTimeProductPurchase({
          userId,
          productId,
          purchaseToken: token,
          packageName: item?.packageName,
        });
        results.push({
          productId,
          productType: 'inapp',
          status: String((res as any).status || (res.success ? 'purchased' : 'rejected')),
          success: res.success,
          code: (res as any).code,
          tokensGranted: (res as any).tokensGranted || 0,
        });
      } else {
        const res = await this.verifySubscriptionPurchase({
          userId,
          productId: productId || undefined,
          basePlanId: item?.basePlanId,
          purchaseToken: token,
          packageName: item?.packageName,
        });
        results.push({
          productId: (res as any).subscription?.productId || productId,
          productType: 'subs',
          status: String((res as any).status || (res.success ? 'active' : 'rejected')),
          success: res.success,
          code: (res as any).code,
          isEntitled: Boolean((res as any).isEntitled),
        });
      }
    }

    if (this.transport.isConfigured()) {
      for (const [tokHash, rec] of Object.entries(this.store.subscriptions)) {
        if (
          rec.userId === userId &&
          !processedTokenHashes.has(tokHash) &&
          !rec.supersededByTokenHash &&
          !rec.voided &&
          rec.encryptedPurchaseToken
        ) {
          processedTokenHashes.add(tokHash);
          const rawToken = decryptPurchaseToken(rec.encryptedPurchaseToken, tokHash, this.encryptionKey);
          if (!rawToken) continue;
          const res = await this.verifySubscriptionPurchase({
            userId,
            productId: rec.productId,
            purchaseToken: rawToken,
            bypassIntentRequirementForTrustedRtdn: true,
          });
          results.push({
            productId: rec.productId,
            productType: 'subs',
            status: String((res as any).status || 'checked'),
            success: res.success,
            code: (res as any).code,
            isEntitled: Boolean((res as any).isEntitled),
          });
        }
      }
    }

    const entitlements = this.resolveEffectiveUserEntitlements(userId);
    this.callbacks.syncUserMembershipProfile?.(userId, entitlements);

    return {
      httpStatus: 200,
      success: true,
      restoredCount: results.filter((r) => r.success).length,
      rejectedCount: results.filter((r) => !r.success).length,
      results,
      entitlements,
      tokenBalance: this.callbacks.getUserTokenBalance(userId),
    };
  }

  private resolveUserIdForSubscriptionToken(
    tokenHash: string,
    upstream: GoogleSubscriptionPurchaseV2
  ): string | null {
    const existing = this.store.subscriptions[tokenHash];
    if (existing?.userId) return existing.userId;

    const obfId = upstream.externalAccountIdentifiers?.obfuscatedExternalAccountId?.trim();
    if (obfId) {
      const matched = this.callbacks.findUserIdByObfuscatedAccountId(obfId);
      if (matched) return matched;
    }

    if (upstream.linkedPurchaseToken) {
      const linkedHash = hashPurchaseToken(upstream.linkedPurchaseToken);
      const linked = this.store.subscriptions[linkedHash];
      if (linked?.userId) return linked.userId;
    }

    const productId = upstream.lineItems?.[0]?.productId;
    if (productId && upstream.externalAccountIdentifiers?.obfuscatedExternalProfileId) {
      const obfProfile = upstream.externalAccountIdentifiers.obfuscatedExternalProfileId.trim();
      const intent = Object.values(this.store.purchaseIntents).find(
        (i) => i.obfuscatedProfileId === obfProfile && i.productId === productId
      );
      if (intent?.userId) return intent.userId;
    }

    return null;
  }

  private resolveUserIdForOneTimeToken(
    tokenHash: string,
    upstream: GoogleProductPurchaseV2
  ): string | null {
    const existing = this.store.oneTimePurchases[tokenHash];
    if (existing?.userId) return existing.userId;

    const obfId = upstream.obfuscatedExternalAccountId?.trim();
    if (obfId) {
      const matched = this.callbacks.findUserIdByObfuscatedAccountId(obfId);
      if (matched) return matched;
    }

    if (upstream.obfuscatedExternalProfileId) {
      const obfProfile = upstream.obfuscatedExternalProfileId.trim();
      const intent = Object.values(this.store.purchaseIntents).find((i) => i.obfuscatedProfileId === obfProfile);
      if (intent?.userId) return intent.userId;
    }

    return null;
  }

  private async handleVoidedTokenSettlement(params: {
    purchaseToken?: string;
    purchaseTokenHashHint?: string;
    orderId?: string;
    productTypeHint?: number;
    voidedSource?: number;
    voidedReason?: number;
    voidedQuantity?: number;
  }) {
    const tokenHash = params.purchaseToken
      ? hashPurchaseToken(params.purchaseToken)
      : String(params.purchaseTokenHashHint || '').trim();
    const orderIdHint = String(params.orderId || '').trim();
    const nowMs = this.nowProvider();
    const nowIso = new Date(nowMs).toISOString();

    return await this.withTokenLock(tokenHash, async () => {
      const oneTime = this.store.oneTimePurchases[tokenHash];
      const sub = this.store.subscriptions[tokenHash];
      const effectiveOrderId = orderIdHint || oneTime?.orderId || sub?.latestOrderId || '';
      const voidKey = `${tokenHash}:${effectiveOrderId || 'default'}`;

      let targetUserId: string | null = oneTime?.userId || sub?.userId || null;
      let clawedBackTokens = 0;
      let voidedType: 'inapp' | 'subs' | 'unknown' = oneTime
        ? 'inapp'
        : sub
        ? 'subs'
        : params.productTypeHint === 1
        ? 'inapp'
        : params.productTypeHint === 2
        ? 'subs'
        : 'unknown';

      if (oneTime) {
        const totalQty = Math.max(1, Number(oneTime.quantity || 1));
        const totalVoidedQty =
          params.voidedQuantity && Number(params.voidedQuantity) > 0
            ? Math.min(totalQty, Math.floor(Number(params.voidedQuantity)))
            : totalQty;
        const targetCumulativeClawback = Math.round((oneTime.tokensGranted / totalQty) * totalVoidedQty);
        const alreadyClawed = Math.max(0, Number(oneTime.clawedBackTokens || 0));
        const incrementalDeduct = Math.max(0, targetCumulativeClawback - alreadyClawed);

        if (oneTime.credited && !oneTime.fullyVoided && incrementalDeduct > 0) {
          const clawback = await this.callbacks.clawbackVoidedGooglePlayTokens({
            userId: oneTime.userId,
            maxTokensToDeduct: incrementalDeduct,
            orderId: `${effectiveOrderId || oneTime.orderId}:q${totalVoidedQty}`,
            purchaseTokenHash: tokenHash,
          });
          clawedBackTokens = clawback.deducted;
        }

        const isFullyVoided = totalVoidedQty >= totalQty;
        this.persistStore((draft) => {
          const target = draft.oneTimePurchases[tokenHash];
          if (target) {
            target.clawedBackQuantity = Math.max(target.clawedBackQuantity || 0, totalVoidedQty);
            target.clawedBackTokens = alreadyClawed + clawedBackTokens;
            target.fullyVoided = isFullyVoided;
            target.voided = isFullyVoided;
            target.voidedAt = nowIso;
            if (isFullyVoided) {
              target.encryptedPurchaseToken = null;
            }
            target.updatedAt = nowIso;
          }
        });
      }

      if (sub) {
        let nonRevokingUpstreamStillActive = false;
        let resolvedSubToken = params.purchaseToken?.trim() || null;
        if (!resolvedSubToken && sub.encryptedPurchaseToken) {
          resolvedSubToken = decryptPurchaseToken(sub.encryptedPurchaseToken, tokenHash, this.encryptionKey);
        }

        if (this.transport.isConfigured() && resolvedSubToken) {
          try {
            const upstream = await this.transport.getSubscriptionPurchaseV2(this.packageName, resolvedSubToken);
            const li = upstream.lineItems?.find((l) => l.productId === sub.productId) || upstream.lineItems?.[0];
            const expMs = Date.parse(String(li?.expiryTime || ''));
            const st = String(upstream.subscriptionState || '');
            if (ENTITLED_UPSTREAM_SUB_STATES.has(st) && Number.isFinite(expMs) && expMs > nowMs) {
              nonRevokingUpstreamStillActive = true;
              this.persistStore((draft) => {
                const target = draft.subscriptions[tokenHash];
                if (target) {
                  target.lastVoidedOrderId = effectiveOrderId || target.latestOrderId;
                  target.upstreamState = st;
                  target.expiryTime = String(li?.expiryTime || target.expiryTime);
                  target.updatedAt = nowIso;
                }
                this.appendAudit({
                  event: 'subscription_non_revoking_refund',
                  userId: sub.userId,
                  productId: sub.productId,
                  orderId: effectiveOrderId,
                  tokenHashPrefix: tokenHash.slice(0, 12),
                  detail: `Upstream remains ${st}; entitlement preserved until expiry`,
                });
              });
            }
          } catch (err: any) {
            if (err instanceof GooglePlayApiError && err.isRetryable) {
              throw err;
            }
            // Non-retryable (e.g., 404/410) or local fallback -> revoke cleanly below
          }
        }

        if (!nonRevokingUpstreamStillActive) {
          this.persistStore((draft) => {
            const target = draft.subscriptions[tokenHash];
            if (target) {
              target.voided = true;
              target.revokedAt = target.revokedAt || nowIso;
              target.lastVoidedOrderId = effectiveOrderId || target.latestOrderId;
              target.isEntitled = false;
              target.internalStatus = 'revoked';
              target.updatedAt = nowIso;
            }
          });
        }
        const effective = this.resolveEffectiveUserEntitlements(sub.userId, nowMs);
        this.callbacks.syncUserMembershipProfile?.(sub.userId, effective);
      }

      this.persistStore((draft) => {
        draft.voidedPurchases[voidKey] = {
          voidKey,
          purchaseTokenHash: tokenHash,
          orderId: effectiveOrderId,
          productType: voidedType,
          voidedAt: nowIso,
          voidedSource: params.voidedSource,
          voidedReason: params.voidedReason,
          voidedQuantity: params.voidedQuantity,
          userId: targetUserId,
          clawedBackTokens,
        };
        this.appendAudit({
          event: 'voided_purchase_processed',
          userId: targetUserId || undefined,
          orderId: effectiveOrderId,
          tokenHashPrefix: tokenHash.slice(0, 12),
          detail: `type=${voidedType}, qty=${params.voidedQuantity ?? 'full'}, clawedBack=${clawedBackTokens}`,
        });
      });

      return { userId: targetUserId, voidedType, clawedBackTokens };
    });
  }

  public async processRtdnPushNotification(params: {
    authHeader: string | undefined | null;
    body: any;
  }) {
    const authResult = await verifyPubSubOidcJwt(params.authHeader, {
      ...this.rtdnVerifyOptions,
      nowMs: this.rtdnVerifyOptions?.nowMs ?? this.nowProvider(),
    });
    if (!authResult.valid) {
      return {
        httpStatus: authResult.httpStatus,
        success: false,
        code: 'RTDN_OIDC_UNAUTHORIZED',
        error: authResult.reason || 'Unauthorized Pub/Sub push request',
      };
    }

    const message = params.body?.message;
    const messageId = String(message?.messageId || '').trim();
    const encodedData = String(message?.data || '').trim();
    if (!messageId || !encodedData) {
      return {
        httpStatus: 400,
        success: false,
        code: 'INVALID_PUBSUB_ENVELOPE',
        error: 'Pub/Sub messageId and base64 data are required',
      };
    }

    if (this.store.processedRtdnMessages[messageId]) {
      return {
        httpStatus: 200,
        success: true,
        duplicate: true,
        messageId,
        outcome: this.store.processedRtdnMessages[messageId].outcome,
      };
    }

    let decoded: any;
    try {
      decoded = JSON.parse(Buffer.from(encodedData, 'base64').toString('utf8'));
    } catch {
      return {
        httpStatus: 400,
        success: false,
        code: 'INVALID_DEVELOPER_NOTIFICATION_BASE64',
        error: 'Failed to decode Pub/Sub message.data as DeveloperNotification JSON',
      };
    }

    const notifPkg = String(decoded?.packageName || '').trim();
    if (notifPkg && notifPkg !== this.packageName) {
      return {
        httpStatus: 400,
        success: false,
        code: 'PACKAGE_NAME_MISMATCH',
        error: `Unexpected notification packageName: ${notifPkg}`,
      };
    }

    const nowIso = new Date(this.nowProvider()).toISOString();
    let notifTypeLabel = 'unknown';
    let tokenHash: string | undefined;
    let resolvedUserId: string | null = null;
    let outcome = 'ignored';

    try {
      if (decoded?.testNotification) {
        notifTypeLabel = 'testNotification';
        outcome = 'test_acknowledged';
      } else if (decoded?.oneTimeProductNotification) {
        const otp = decoded.oneTimeProductNotification;
        notifTypeLabel = `oneTime:${otp.notificationType}`;
        const purchaseToken = String(otp.purchaseToken || '').trim();
        const sku = String(otp.sku || '').trim();
        if (purchaseToken) {
          tokenHash = hashPurchaseToken(purchaseToken);
          const upstream = await this.transport.getProductPurchaseV2(this.packageName, purchaseToken);
          const resolvedProductId = upstream.productLineItem?.[0]?.productId || sku;
          resolvedUserId = this.resolveUserIdForOneTimeToken(tokenHash, upstream);
          if (resolvedUserId && resolvedProductId) {
            const vRes = await this.verifyOneTimeProductPurchase({
              userId: resolvedUserId,
              productId: resolvedProductId,
              purchaseToken,
              packageName: this.packageName,
              bypassIntentRequirementForTrustedRtdn: true,
              prefetchedUpstream: upstream,
            });
            if ((vRes as any).retryable) {
              return {
                httpStatus: 503,
                success: false,
                retryable: true,
                code: (vRes as any).code || 'RTDN_UPSTREAM_RETRY',
                error: (vRes as any).error || 'Transient Google Play upstream error',
              };
            }
            outcome = vRes.success ? `one_time_${(vRes as any).status || 'processed'}` : `one_time_rejected:${(vRes as any).code}`;
          } else {
            outcome = 'one_time_user_unresolved';
          }
        }
      } else if (decoded?.subscriptionNotification) {
        const sn = decoded.subscriptionNotification;
        const nType = Number(sn.notificationType || 0);
        notifTypeLabel = `subscription:${nType}`;
        const purchaseToken = String(sn.purchaseToken || '').trim();
        const subscriptionId = sn.subscriptionId ? String(sn.subscriptionId).trim() : undefined;
        if (purchaseToken) {
          tokenHash = hashPurchaseToken(purchaseToken);
          const upstream = await this.transport.getSubscriptionPurchaseV2(this.packageName, purchaseToken);
          resolvedUserId = this.resolveUserIdForSubscriptionToken(tokenHash, upstream);
          if (resolvedUserId) {
            const forceRevoked = nType === 12; // SUBSCRIPTION_REVOKED
            const vRes = await this.verifySubscriptionPurchase({
              userId: resolvedUserId,
              productId: upstream.lineItems?.[0]?.productId || subscriptionId,
              purchaseToken,
              packageName: this.packageName,
              forceRevoked,
              bypassIntentRequirementForTrustedRtdn: true,
              prefetchedUpstream: upstream,
            });
            if ((vRes as any).retryable) {
              return {
                httpStatus: 503,
                success: false,
                retryable: true,
                code: (vRes as any).code || 'RTDN_UPSTREAM_RETRY',
                error: (vRes as any).error || 'Transient Google Play upstream error',
              };
            }
            outcome = vRes.success ? `subscription_${(vRes as any).status}` : `subscription_rejected:${(vRes as any).code}`;
          } else {
            outcome = 'subscription_user_unresolved';
          }
        }
      } else if (decoded?.voidedPurchaseNotification) {
        const vn = decoded.voidedPurchaseNotification;
        notifTypeLabel = `voided:${vn.productType || 'unknown'}`;
        const purchaseToken = String(vn.purchaseToken || '').trim();
        if (purchaseToken) {
          tokenHash = hashPurchaseToken(purchaseToken);
          const settled = await this.handleVoidedTokenSettlement({
            purchaseToken,
            orderId: vn.orderId ? String(vn.orderId).trim() : undefined,
            productTypeHint: vn.productType,
          });
          resolvedUserId = settled.userId;
          outcome = `voided_${settled.voidedType}_clawback_${settled.clawedBackTokens}`;
        }
      }
    } catch (err: any) {
      if (err instanceof GooglePlayApiError) {
        if (err.isRetryable) {
          // Do NOT record messageId so Cloud Pub/Sub retries delivery
          return {
            httpStatus: 503,
            success: false,
            retryable: true,
            code: err.code || 'RTDN_UPSTREAM_RETRY',
            error: redactPurchaseTokensInText(err.message),
          };
        }
        outcome = `upstream_error:${err.code}`;
      } else {
        throw err;
      }
    }

    this.persistStore((draft) => {
      draft.processedRtdnMessages[messageId] = {
        messageId,
        notificationType: notifTypeLabel,
        receivedAt: nowIso,
        packageName: notifPkg || this.packageName,
        tokenHash,
        userId: resolvedUserId,
        outcome,
      };
      this.appendAudit({
        event: 'rtdn_processed',
        userId: resolvedUserId || undefined,
        tokenHashPrefix: tokenHash ? tokenHash.slice(0, 12) : undefined,
        detail: `${notifTypeLabel} -> ${outcome}`,
      });
    });

    return {
      httpStatus: 200,
      success: true,
      duplicate: false,
      messageId,
      notificationType: notifTypeLabel,
      outcome,
      userId: resolvedUserId,
    };
  }

  public async reconcileGooglePlayState(options?: { queryUpstream?: boolean }) {
    const nowMs = this.nowProvider();
    const nowIso = new Date(nowMs).toISOString();
    const shouldQueryUpstream = options?.queryUpstream !== false && this.transport.isConfigured();
    let refreshedSubscriptions = 0;
    let expiredLocally = 0;
    let retriedConsumes = 0;
    let voidedDiscovered = 0;
    const touchedUsers = new Set<string>();

    // 1. Retry unconsumed credited one-time purchases (prevents Google 72h auto-refund)
    if (shouldQueryUpstream) {
      for (const [tokenHash, otpRec] of Object.entries(this.store.oneTimePurchases)) {
        if (!otpRec.credited || otpRec.consumed || otpRec.fullyVoided || !otpRec.encryptedPurchaseToken) {
          continue;
        }
        const rawToken = decryptPurchaseToken(otpRec.encryptedPurchaseToken, tokenHash, this.encryptionKey);
        if (!rawToken) continue;

        await this.withTokenLock(tokenHash, async () => {
          try {
            await this.transport.consumeProductPurchase(this.packageName, otpRec.productId, rawToken);
            this.persistStore((draft) => {
              const target = draft.oneTimePurchases[tokenHash];
              if (target) {
                target.consumed = true;
                target.consumptionState = 'CONSUMPTION_STATE_CONSUMED';
                target.consumedAt = nowIso;
                target.encryptedPurchaseToken = null;
                target.updatedAt = nowIso;
              }
              this.appendAudit({
                event: 'reconcile_consume_retried_ok',
                userId: otpRec.userId,
                productId: otpRec.productId,
                orderId: otpRec.orderId,
                tokenHashPrefix: tokenHash.slice(0, 12),
              });
            });
            retriedConsumes += 1;
          } catch (err: any) {
            if (err instanceof GooglePlayApiError && !err.isRetryable) {
              try {
                const check = await this.transport.getProductPurchaseV2(this.packageName, rawToken);
                const li = check.productLineItem?.[0];
                const state = String(li?.consumptionState || li?.productOfferDetails?.consumptionState || '');
                if (state === 'CONSUMPTION_STATE_CONSUMED') {
                  this.persistStore((draft) => {
                    const target = draft.oneTimePurchases[tokenHash];
                    if (target) {
                      target.consumed = true;
                      target.consumptionState = 'CONSUMPTION_STATE_CONSUMED';
                      target.consumedAt = nowIso;
                      target.encryptedPurchaseToken = null;
                      target.updatedAt = nowIso;
                    }
                  });
                  retriedConsumes += 1;
                }
              } catch {
                // Keep for next retry unless voided
              }
            }
          }
        });
      }
    }

    // 2. Refresh subscriptions upstream or enforce local expiry
    for (const [tokenHash, rec] of Object.entries(this.store.subscriptions)) {
      if (rec.supersededByTokenHash || rec.voided || rec.revokedAt) continue;

      if (shouldQueryUpstream && rec.encryptedPurchaseToken) {
        const rawSubToken = decryptPurchaseToken(rec.encryptedPurchaseToken, tokenHash, this.encryptionKey);
        if (rawSubToken) {
          try {
            const res = await this.verifySubscriptionPurchase({
              userId: rec.userId,
              productId: rec.productId,
              purchaseToken: rawSubToken,
              bypassIntentRequirementForTrustedRtdn: true,
            });
            if (res.success) {
              refreshedSubscriptions += 1;
              touchedUsers.add(rec.userId);
              continue;
            }
          } catch {
            // Fall through to local expiry enforcement
          }
        }
      }

      const expiryMs = Date.parse(String(rec.expiryTime || ''));
      if (Number.isFinite(expiryMs) && expiryMs <= nowMs && rec.isEntitled) {
        this.persistStore((draft) => {
          const target = draft.subscriptions[tokenHash];
          if (target) {
            target.isEntitled = false;
            target.internalStatus = 'expired';
            target.upstreamState = 'SUBSCRIPTION_STATE_EXPIRED';
            target.updatedAt = nowIso;
          }
        });
        expiredLocally += 1;
        touchedUsers.add(rec.userId);
      }
    }

    // 3. Paginated Voided Purchases scan (type=1 for inapp + subs, includeQuantityBasedPartialRefund=true)
    if (shouldQueryUpstream) {
      try {
        let pageToken: string | undefined = undefined;
        let pageCount = 0;
        do {
          const voidedResp = await this.transport.listVoidedPurchases(this.packageName, {
            startTimeMillis: nowMs - 7 * 86_400_000,
            endTimeMillis: nowMs,
            pageToken,
            type: 1,
            includeQuantityBasedPartialRefund: true,
          });
          pageCount += 1;
          for (const vp of voidedResp.voidedPurchases || []) {
            if (!vp.purchaseToken) continue;
            const vpHash = hashPurchaseToken(vp.purchaseToken);
            const vpVoidKey = `${vpHash}:${String(vp.orderId || '').trim() || 'default'}`;
            const existingVoid = this.store.voidedPurchases[vpVoidKey];
            const qtyIncreased =
              vp.voidedQuantity &&
              existingVoid?.voidedQuantity &&
              vp.voidedQuantity > existingVoid.voidedQuantity;
            if (existingVoid && !qtyIncreased) continue;

            const settled = await this.handleVoidedTokenSettlement({
              purchaseToken: vp.purchaseToken,
              orderId: vp.orderId,
              voidedSource: vp.voidedSource,
              voidedReason: vp.voidedReason,
              voidedQuantity: vp.voidedQuantity,
            });
            voidedDiscovered += 1;
            if (settled.userId) touchedUsers.add(settled.userId);
          }
          pageToken = voidedResp.tokenPagination?.nextPageToken || undefined;
        } while (pageToken && pageCount < 10);
      } catch {
        // Non-fatal in periodic sweep
      }
    }

    for (const uid of touchedUsers) {
      const eff = this.resolveEffectiveUserEntitlements(uid, nowMs);
      this.callbacks.syncUserMembershipProfile?.(uid, eff);
    }

    return {
      refreshedSubscriptions,
      expiredLocally,
      retriedConsumes,
      voidedDiscovered,
      syncedUsersCount: touchedUsers.size,
    };
  }

  public getDiagnosticsSnapshot() {
    const subs = Object.values(this.store.subscriptions);
    const otp = Object.values(this.store.oneTimePurchases);
    return {
      config: this.transport.getDiagnosticsConfigStatus(),
      stats: {
        storeSchemaVersion: this.store.version,
        singleProcessModeRequired: true,
        preparedIntents: Object.keys(this.store.purchaseIntents).length,
        oneTimePurchasesTotal: otp.length,
        oneTimePurchasesCredited: otp.filter((r) => r.credited).length,
        oneTimePurchasesConsumed: otp.filter((r) => r.consumed).length,
        oneTimePurchasesConsumePending: otp.filter((r) => r.credited && !r.consumed && !r.fullyVoided).length,
        oneTimePurchasesVoided: otp.filter((r) => r.voided || r.fullyVoided).length,
        subscriptionsTotal: subs.length,
        subscriptionsEntitled: subs.filter((r) => r.isEntitled).length,
        subscriptionsAdFreeActive: subs.filter((r) => r.isEntitled && r.productId === 'gp_sub_adfree').length,
        subscriptionsRevokedOrVoided: subs.filter((r) => r.voided || Boolean(r.revokedAt)).length,
        rtdnMessagesProcessed: Object.keys(this.store.processedRtdnMessages).length,
        voidedPurchasesRecorded: Object.keys(this.store.voidedPurchases).length,
      },
      recentAuditLogs: this.store.auditLogs.slice(0, 50),
    };
  }

  public anonymizeUserRecords(userId: string): number {
    const cleanUid = String(userId || '').trim();
    if (!cleanUid) return 0;
    const anonRef = `deleted_${crypto.createHash('sha256').update(cleanUid).digest('hex').slice(0, 12)}`;
    const nowIso = new Date(this.nowProvider()).toISOString();
    let modified = 0;

    this.persistStore((draft) => {
      for (const [k, intent] of Object.entries(draft.purchaseIntents)) {
        if (intent.userId === cleanUid) {
          delete draft.purchaseIntents[k];
          modified += 1;
        }
      }
      for (const rec of Object.values(draft.oneTimePurchases)) {
        if (rec.userId === cleanUid) {
          rec.userId = anonRef;
          rec.encryptedPurchaseToken = null;
          rec.updatedAt = nowIso;
          modified += 1;
        }
      }
      for (const rec of Object.values(draft.subscriptions)) {
        if (rec.userId === cleanUid) {
          rec.userId = anonRef;
          rec.encryptedPurchaseToken = null;
          rec.isEntitled = false;
          rec.internalStatus = 'revoked';
          rec.revokedAt = nowIso;
          rec.updatedAt = nowIso;
          modified += 1;
        }
      }
    });

    return modified;
  }
}
