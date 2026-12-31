/**
 * Enterprise 5-Network AdMob & Bidding Configuration for «نبض الذهب مباشر» (`com.goldpulselive.live`)
 * Strictly isolated from sibling apps — ZERO reuse of external App IDs, Game IDs, or Ad Unit IDs.
 *
 * Official App IDs:
 *  - Android Google Play (`com.goldpulselive.live`): ca-app-pub-6585513721433011~3864588659
 *  - iOS App Store (`com.goldpulselive.live`, App ID 6845749095): ca-app-pub-6585513721433011~7246182469
 */

export const ADMOB_ANDROID_APP_ID = 'ca-app-pub-6585513721433011~3864588659';
export const ADMOB_IOS_APP_ID = 'ca-app-pub-6585513721433011~7246182469';
export const ADMOB_APP_ID = ADMOB_ANDROID_APP_ID;

const FORBIDDEN_SIBLING_IDENTIFIERS = [
  '7012547085',
  '4256792741',
  '8196037759',
  '9820110619',
  '1030420643',
  '9448449216',
  '7621322680',
  '800486893',
  '1630463071663285',
  '6b2bd1a594ad7c1e99d40369',
  '20572516',
] as const;

export function isForbiddenSiblingAdIdentifier(raw?: string | null): boolean {
  if (!raw) return false;
  const clean = String(raw).trim();
  if (!clean) return false;
  return FORBIDDEN_SIBLING_IDENTIFIERS.some((sub) => clean.includes(sub));
}

export function isValidAdMobUnitId(unitId?: string | null): boolean {
  if (!unitId) return false;
  const clean = unitId.trim();
  if (isForbiddenSiblingAdIdentifier(clean)) return false;
  return /^ca-app-pub-\d{16}\/\d{10}$/.test(clean);
}

/**
 * Mediation partner switches (enabled by default in `play` flavor & iOS; controllable live from `/admin`).
 * Liftoff Golden Rule: Liftoff Monetize is strictly excluded from Banner mediation groups (`~$0.03` low eCPM protection).
 */
export const META_AUDIENCE_NETWORK_ENABLED =
  typeof import.meta === 'undefined' ||
  String((import.meta as any).env?.VITE_ENABLE_META_ADS || 'true').trim().toLowerCase() !== 'false';

export const UNITY_MEDIATION_ENABLED =
  typeof import.meta === 'undefined' ||
  String((import.meta as any).env?.VITE_ENABLE_UNITY_ADS || 'true').trim().toLowerCase() !== 'false';

export const LIFTOFF_MONETIZE_ENABLED =
  typeof import.meta === 'undefined' ||
  String((import.meta as any).env?.VITE_ENABLE_LIFTOFF_ADS || 'true').trim().toLowerCase() !== 'false';

export const LIFTOFF_EXCLUDE_BANNER_FORMAT = true as const;

export const UNITY_GAME_ID =
  typeof import.meta !== 'undefined'
    ? (() => {
        const v = String((import.meta as any).env?.VITE_UNITY_GAME_ID || '800572447').trim();
        return isForbiddenSiblingAdIdentifier(v) ? '800572447' : v;
      })()
    : '800572447';
export const UNITY_ADAPTER_CLASS = 'com.google.ads.mediation.unity.UnityMediationAdapter';

export const META_AUDIENCE_NETWORK_APP_ID =
  typeof import.meta !== 'undefined'
    ? (() => {
        const v = String((import.meta as any).env?.VITE_META_APP_ID || '1180957064924647').trim();
        return isForbiddenSiblingAdIdentifier(v) ? '1180957064924647' : v;
      })()
    : '1180957064924647';

export const LIFTOFF_APP_ID =
  typeof import.meta !== 'undefined'
    ? (() => {
        const v = String((import.meta as any).env?.VITE_LIFTOFF_APP_ID || '6b35e720e3da84d1ad394a8e').trim();
        return isForbiddenSiblingAdIdentifier(v) ? '6b35e720e3da84d1ad394a8e' : v;
      })()
    : '6b35e720e3da84d1ad394a8e';

export function isValidMetaPlacementId(placementId: string, expectedAppId = META_AUDIENCE_NETWORK_APP_ID): boolean {
  if (!placementId || isForbiddenSiblingAdIdentifier(placementId)) return false;
  if (expectedAppId) {
    const regex = new RegExp(`^${expectedAppId}_\\d{10,24}$`);
    return regex.test(placementId.trim());
  }
  return /^\d{10,24}_\d{10,24}$/.test(placementId.trim());
}

/**
 * Isolated Production AdMob Ad Units for `com.goldpulselive.live` (Android Google Play).
 * Empty strings (`''`) for Banner / Rewarded / RewardedInterstitial can be populated live from `/admin`
 * (`/api/ads/runtime-networks-config`) without rebuilding the APK/AAB.
 */
export const ADMOB_PRODUCTION_AD_UNITS = {
  banner: '',
  interstitial: 'ca-app-pub-6585513721433011/3301050679',
  rewarded: 'ca-app-pub-6585513721433011/4414105181',
  rewardedInterstitial: 'ca-app-pub-6585513721433011/3616028835',
  appOpen: 'ca-app-pub-6585513721433011/7240295688',
  native: 'ca-app-pub-6585513721433011/6717551502',
  native2: 'ca-app-pub-6585513721433011/1465224828',
  native3: 'ca-app-pub-6585513721433011/6525979814',
} as const;

/**
 * Isolated Production AdMob Ad Units for `com.goldpulselive.live` (iOS App Store — App ID 6845749095).
 */
export const ADMOB_IOS_PRODUCTION_AD_UNITS = {
  banner: '',
  interstitial: 'ca-app-pub-6585513721433011/4014202820',
  rewarded: 'ca-app-pub-6585513721433011/3277805844',
  rewardedInterstitial: 'ca-app-pub-6585513721433011/2199005384',
  appOpen: 'ca-app-pub-6585513721433011/1087968223',
  native: 'ca-app-pub-6585513721433011/5464472133',
  native2: 'ca-app-pub-6585513721433011/9074957819',
  native3: 'ca-app-pub-6585513721433011/2838308795',
} as const;

export interface ConfiguredMediatedAdUnits {
  bannerUnitId: string;
  mediumRectangleUnitId: string;
  nativeBannerUnitId: string;
  rewardedUnitId: string;
  rewardedInterstitialUnitId: string;
  metaRewardedVideoPlacementId: string;
}

export function resolveConfiguredMediatedAdUnits(
  envSource?: Record<string, unknown> | null
): ConfiguredMediatedAdUnits {
  const env = envSource || {};
  const rawBanner = String(env.VITE_ADMOB_BANNER_UNIT_ID || ADMOB_PRODUCTION_AD_UNITS.banner).trim();
  const rawMrec = String(env.VITE_ADMOB_MEDIUM_RECTANGLE_UNIT_ID || '').trim();
  const rawNativeBanner = String(env.VITE_ADMOB_NATIVE_BANNER_UNIT_ID || '').trim();
  const rawRewarded = String(env.VITE_ADMOB_REWARDED_UNIT_ID || ADMOB_PRODUCTION_AD_UNITS.rewarded).trim();
  const rawRwdInter = String(
    env.VITE_ADMOB_REWARDED_INTERSTITIAL_UNIT_ID || ADMOB_PRODUCTION_AD_UNITS.rewardedInterstitial
  ).trim();
  const rawMetaRewarded = String(
    env.VITE_META_REWARDED_VIDEO_PLACEMENT_ID || '1180957064924647_1180958484924505'
  ).trim();

  return {
    bannerUnitId: isValidAdMobUnitId(rawBanner) ? rawBanner : '',
    mediumRectangleUnitId: isValidAdMobUnitId(rawMrec) ? rawMrec : '',
    nativeBannerUnitId: isValidAdMobUnitId(rawNativeBanner) ? rawNativeBanner : '',
    rewardedUnitId: isValidAdMobUnitId(rawRewarded) ? rawRewarded : '',
    rewardedInterstitialUnitId: isValidAdMobUnitId(rawRwdInter) ? rawRwdInter : '',
    metaRewardedVideoPlacementId: isValidMetaPlacementId(rawMetaRewarded) ? rawMetaRewarded : '',
  };
}

export const ADMOB_TEST_AD_UNITS = {
  banner: 'ca-app-pub-3940256099942544/9214589741',
  mediumRectangle: 'ca-app-pub-3940256099942544/6300978111',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  rewardedInterstitial: 'ca-app-pub-3940256099942544/5354046379',
  appOpen: 'ca-app-pub-3940256099942544/9257395921',
  native: 'ca-app-pub-3940256099942544/2247696110',
} as const;

export const ADMOB_PACING = {
  /** Cold-Start App Open loads immediately at 0ms on app launch. */
  COLD_START_APP_OPEN_DELAY_MS: 0,
  /** Engaged Preload: delay automatic Interstitial preload until 23s session age to maximize Show Rate. */
  INITIAL_INTERSTITIAL_PRELOAD_SESSION_AGE_MS: 23_000,
  /** Engaged Preload: delay automatic Rewarded Interstitial preload until 25s session age. */
  INITIAL_REWARDED_INTERSTITIAL_PRELOAD_SESSION_AGE_MS: 25_000,
  /** Manual Rewarded CTA loads immediately at 0ms on user click. */
  MANUAL_REWARDED_PRELOAD_DELAY_MS: 0,
  /** Minimum session age before a natural-transition Interstitial can present (NO forced 35s timer!). */
  INTERSTITIAL_MIN_SESSION_AGE_MS: 23_000,
  /** Minimum natural section/tab transitions before showing Interstitial. */
  INTERSTITIAL_MIN_TRANSITIONS: 1,
  /** JS transition cooldown floor (60s). */
  INTERSTITIAL_COOLDOWN_MS: 60_000,
  /** Authoritative Native SDK full-screen Interstitial cooldown (60s). */
  NATIVE_SDK_INTERSTITIAL_COOLDOWN_MS: 60_000,
  /** Authoritative Native SDK App Open cooldown (240s). */
  NATIVE_SDK_APP_OPEN_COOLDOWN_MS: 240_000,
  /** Authoritative Native SDK post-rewarded grace period (90s). */
  NATIVE_SDK_REWARDED_GRACE_MS: 90_000,
  /** Lead time before cooldown ends to warm next Interstitial in engaged sessions. */
  INTERSTITIAL_PRELOAD_LEAD_WINDOW_MS: 20_000,
  /** Viewport distance for multi-slot Native cards on the current screen. */
  IN_FLOW_MAX_VIEWPORT_DISTANCE_PX: 2400,
  /** Minimum hardware safety separation between StickyBottomAdBar and scrolling Native ads (>= 24px). */
  STICKY_BANNER_NATIVE_MIN_GAP_PX: 24,
  /** Failure backoff window (ms) before retrying a failed slot on the same route. */
  SLOT_FAILURE_BACKOFF_MS: 60_000,
  /** Respect AdMob frequency limits per session. */
  INTERSTITIAL_MAX_PER_SESSION: 8,
  /** Never show an interstitial immediately after a Rewarded Video completes. */
  INTERSTITIAL_REWARDED_GRACE_MS: 90_000,
  /** Token reward cycle for Chart Analyst tokens. */
  REWARDED_VIDEOS_PER_TOKEN: 5,
} as const;

export function computeEngagedFullScreenPreloadDelayMs(
  sessionStartMs: number,
  nowMs: number,
  format: 'interstitial' | 'rewarded_interstitial' | 'manual_rewarded'
): number {
  if (format === 'manual_rewarded') return ADMOB_PACING.MANUAL_REWARDED_PRELOAD_DELAY_MS;
  const targetAge =
    format === 'rewarded_interstitial'
      ? ADMOB_PACING.INITIAL_REWARDED_INTERSTITIAL_PRELOAD_SESSION_AGE_MS
      : ADMOB_PACING.INITIAL_INTERSTITIAL_PRELOAD_SESSION_AGE_MS;
  const elapsed = Math.max(0, nowMs - sessionStartMs);
  return Math.max(0, targetAge - elapsed);
}

const RESTRICTED_ROUTE_TYPES = new Set([
  'admin',
  'dashboard',
  'buy-tokens',
  'auth-page',
  'app-landing',
  'news-preview',
  'library-preview',
  'not-found',
]);

const RESTRICTED_LEGAL_SLUGS = new Set(['delete-account']);

const RESTRICTED_SAGHA_SECTIONS = new Set([
  'sell',
  'edit-listing',
  'register-shop',
  'my-account',
  'search',
  'subscribe',
  'upgrade',
  'merchant',
]);

const ELIGIBLE_INTERSTITIAL_ROUTE_TYPES = new Set([
  'home',
  'prices',
  'market-asset',
  'gold',
  'gold-index',
  'gold-topic',
  'silver',
  'bullion',
  'compare-gold',
  'forex',
  'forex-pair',
  'crypto-hub',
  'crypto-coin',
  'fx-gold-pair',
  'gold-history',
  'calendar',
  'technical',
  'academy',
  'tools',
  'calculators',
  'alerts',
  'signals',
  'news',
  'articles',
  'library',
  'library-category',
  'library-article',
  'download-center',
  'al-sagha',
]);

export interface AdmobRouteGuardInput {
  routeType: string;
  legalSlug?: string;
  saghaSection?: string;
  hasActiveOverlayOrModal: boolean;
  isPaymentInProgress: boolean;
  isAnalysisInProgress: boolean;
}

export function isAdmobRouteAndStateAllowed(input: AdmobRouteGuardInput): boolean {
  if (input.hasActiveOverlayOrModal) return false;
  if (input.isPaymentInProgress) return false;
  if (input.isAnalysisInProgress) return false;
  if (RESTRICTED_ROUTE_TYPES.has(input.routeType)) return false;
  if (input.routeType === 'legal' && input.legalSlug && RESTRICTED_LEGAL_SLUGS.has(input.legalSlug)) {
    return false;
  }
  if (
    input.routeType === 'al-sagha' &&
    input.saghaSection &&
    RESTRICTED_SAGHA_SECTIONS.has(input.saghaSection)
  ) {
    return false;
  }
  return true;
}

export const ADMOB_GENERAL_BOTTOM_BANNER_ROUTE_TYPES = new Set([
  'home',
  'prices',
  'gold',
  'gold-index',
  'gold-topic',
  'silver',
  'bullion',
  'compare-gold',
  'forex',
  'forex-pair',
  'crypto-hub',
  'crypto-coin',
  'fx-gold-pair',
  'gold-history',
  'calendar',
  'technical',
  'tools',
  'calculators',
  'alerts',
  'al-sagha',
  'legal',
  'news',
  'articles',
  'academy',
  'library',
  'library-category',
  'library-article',
]);

const STICKY_BOTTOM_AD_BLOCKED_ROUTES = new Set([
  'admin',
  'dashboard',
  'buy-tokens',
  'chart-analyst',
  'portfolio',
  'downloads',
  'settings',
  'auth-page',
  'app-landing',
  'not-found',
  'news-preview',
  'library-preview',
]);

export function isStickyBottomAdRouteEligible(input: {
  routeType: string;
  legalSlug?: string;
  saghaSection?: string;
  communitySection?: string;
}): boolean {
  if (!input.routeType || STICKY_BOTTOM_AD_BLOCKED_ROUTES.has(input.routeType)) {
    return false;
  }
  if (input.routeType === 'legal' && input.legalSlug && RESTRICTED_LEGAL_SLUGS.has(input.legalSlug)) {
    return false;
  }
  if (
    input.routeType === 'al-sagha' &&
    input.saghaSection &&
    RESTRICTED_SAGHA_SECTIONS.has(input.saghaSection)
  ) {
    return false;
  }
  return true;
}

export function isGeneralBottomBannerRoute(input: {
  routeType: string;
  newsSlug?: string;
  articleSlug?: string;
  legalSlug?: string;
  saghaSection?: string;
}): boolean {
  if (!ADMOB_GENERAL_BOTTOM_BANNER_ROUTE_TYPES.has(input.routeType)) return false;
  if (input.routeType === 'news' && input.newsSlug) return false;
  if (input.routeType === 'academy' && input.articleSlug) return false;
  if (input.routeType === 'legal' && input.legalSlug && RESTRICTED_LEGAL_SLUGS.has(input.legalSlug)) {
    return false;
  }
  if (
    input.routeType === 'al-sagha' &&
    input.saghaSection &&
    RESTRICTED_SAGHA_SECTIONS.has(input.saghaSection)
  ) {
    return false;
  }
  return true;
}

const SENSITIVE_INTERSTITIAL_TABS = new Set([
  'chart-analyst',
  'ai-chart-analyst',
  'buy-tokens',
  'buytokens',
  'tokens',
  'buy-credits',
  'wallet',
  'subscription',
  'dashboard',
  'profile',
  'settings',
  'downloads',
  'notifications',
  'support',
  'admin',
  'admin-login',
  'login',
  'register',
  'auth-page',
  'delete-account',
  'legal-delete-account',
  'portfolio',
]);

function isSensitiveInterstitialTab(rawTab: string): boolean {
  const norm = rawTab.trim().toLowerCase();
  if (!norm) return true;
  if (SENSITIVE_INTERSTITIAL_TABS.has(norm)) return true;
  if (norm.startsWith('dashboard/') || norm.startsWith('admin')) return true;
  if (norm.startsWith('al-sagha/')) {
    const section = norm.slice('al-sagha/'.length).split('/')[0] || '';
    if (RESTRICTED_SAGHA_SECTIONS.has(section)) return true;
  }
  return false;
}

export function isEligibleNaturalTransition(fromTab: string, toTab: string, targetRouteType: string): boolean {
  const cleanFrom = (fromTab || '').trim().toLowerCase();
  const cleanTo = (toTab || '').trim().toLowerCase();
  if (!cleanFrom || !cleanTo || cleanFrom === cleanTo) return false;
  if (!ELIGIBLE_INTERSTITIAL_ROUTE_TYPES.has(targetRouteType)) return false;
  if (isSensitiveInterstitialTab(cleanFrom) || isSensitiveInterstitialTab(cleanTo)) return false;
  return true;
}
