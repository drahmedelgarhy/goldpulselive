export const ADMOB_APP_ID = 'ca-app-pub-6585513721433011~7012547085';

/**
 * Three-Network Mediation switches (Google AdMob + Meta Audience Network + Unity Ads).
 * All three networks are ENABLED by default and can also be remotely toggled via
 * the Centralized Admin Ad Control API (/api/ads/runtime-networks-config).
 */
export const META_AUDIENCE_NETWORK_ENABLED = !(
  typeof import.meta !== 'undefined' &&
  String((import.meta as any).env?.VITE_ENABLE_META_ADS || '').trim().toLowerCase() === 'false'
);

export const UNITY_MEDIATION_ENABLED = !(
  typeof import.meta !== 'undefined' &&
  String((import.meta as any).env?.VITE_ENABLE_UNITY_ADS || '').trim().toLowerCase() === 'false'
);

export const UNITY_GAME_ID = '800486893';
export const UNITY_ADAPTER_CLASS = 'com.google.ads.mediation.unity.UnityMediationAdapter';

export type UnityPlacementFormat = 'banner' | 'interstitial' | 'rewarded';

export interface UnityPlacementDefinition {
  format: UnityPlacementFormat;
  placementId: string;
  adMobUnitKey: 'banner' | 'interstitial' | 'rewarded';
  adMobUnitId: string;
  integrationMode: 'admob_mediation_bidding';
}

export const UNITY_BIDDING_PLACEMENTS: Record<UnityPlacementFormat, UnityPlacementDefinition> = {
  banner: {
    format: 'banner',
    placementId: 'BP_Banner_Android',
    adMobUnitKey: 'banner',
    adMobUnitId: 'ca-app-pub-6585513721433011/4256792741',
    integrationMode: 'admob_mediation_bidding',
  },
  interstitial: {
    format: 'interstitial',
    placementId: 'BP_Interstitial_Android',
    adMobUnitKey: 'interstitial',
    adMobUnitId: 'ca-app-pub-6585513721433011/8196037759',
    integrationMode: 'admob_mediation_bidding',
  },
  rewarded: {
    format: 'rewarded',
    placementId: 'BP_Rewarded_Android',
    adMobUnitKey: 'rewarded',
    adMobUnitId: 'ca-app-pub-6585513721433011/9820110619',
    integrationMode: 'admob_mediation_bidding',
  },
} as const;

export const META_AUDIENCE_NETWORK_APP_ID = '1630463071663285';

export type MetaPlacementFormat =
  | 'banner'
  | 'interstitial'
  | 'medium_rectangle'
  | 'native'
  | 'native_banner'
  | 'rewarded_interstitial';

export interface MetaPlacementDefinition {
  format: MetaPlacementFormat;
  placementName: string;
  placementId: string;
  adSpace: string;
  mediatedAdMobFormat: 'banner' | 'interstitial' | 'native' | 'rewarded_interstitial';
  adMobUnitKey: keyof typeof ADMOB_PRODUCTION_AD_UNITS | 'rewardedInterstitial';
}

export const META_AUDIENCE_NETWORK_PLACEMENTS: Record<MetaPlacementFormat, MetaPlacementDefinition> = {
  banner: {
    format: 'banner',
    placementName: 'Banner #1',
    placementId: '1630463071663285_1630463198329939',
    adSpace: 'Ad Space for android',
    mediatedAdMobFormat: 'banner',
    adMobUnitKey: 'banner',
  },
  interstitial: {
    format: 'interstitial',
    placementName: 'Interstitial #2',
    placementId: '1630463071663285_1630463191663273',
    adSpace: 'Ad Space for android',
    mediatedAdMobFormat: 'interstitial',
    adMobUnitKey: 'interstitial',
  },
  medium_rectangle: {
    format: 'medium_rectangle',
    placementName: 'Medium rectangle #3',
    placementId: '1630463071663285_1630463204996605',
    adSpace: 'Ad Space for android',
    mediatedAdMobFormat: 'banner',
    adMobUnitKey: 'banner',
  },
  native: {
    format: 'native',
    placementName: 'Native #4',
    placementId: '1630463071663285_1630463201663272',
    adSpace: 'Ad Space for android',
    mediatedAdMobFormat: 'native',
    adMobUnitKey: 'native',
  },
  native_banner: {
    format: 'native_banner',
    placementName: 'Native banner #5',
    placementId: '1630463071663285_1630463194996606',
    adSpace: 'Ad Space for android',
    mediatedAdMobFormat: 'native',
    adMobUnitKey: 'native',
  },
  rewarded_interstitial: {
    format: 'rewarded_interstitial',
    placementName: 'Rewarded interstitial #6',
    placementId: '1630463071663285_1630463188329940',
    adSpace: 'Ad Space for android',
    mediatedAdMobFormat: 'rewarded_interstitial',
    adMobUnitKey: 'rewardedInterstitial',
  },
} as const;

export function isValidMetaPlacementId(placementId: string, expectedAppId = META_AUDIENCE_NETWORK_APP_ID): boolean {
  if (!placementId || !expectedAppId) return false;
  const regex = new RegExp(`^${expectedAppId}_\\d{10,24}$`);
  return regex.test(placementId.trim());
}

export function isValidAdMobUnitId(unitId?: string | null): boolean {
  if (!unitId) return false;
  return /^ca-app-pub-\d{16}\/\d{10}$/.test(unitId.trim());
}

export const ADMOB_PRODUCTION_AD_UNITS = {
  banner: 'ca-app-pub-6585513721433011/4256792741',
  interstitial: 'ca-app-pub-6585513721433011/8196037759',
  rewarded: 'ca-app-pub-6585513721433011/9820110619',
  rewardedInterstitial: 'ca-app-pub-6585513721433011/1030420643',
  appOpen: 'ca-app-pub-6585513721433011/9448449216',
  native: 'ca-app-pub-6585513721433011/7621322680',
} as const;

/**
 * Meta Audience Network Rewarded Video Bidding source attached to the existing
 * AdMob Rewarded Ad Unit (ca-app-pub-6585513721433011/9820110619).
 * Requires "Apply to all networks in Mediation groups" enabled on the AdMob SSV
 * setting so Google signs & delivers ECDSA SSV callbacks for Meta-filled views.
 */
export const META_REWARDED_VIDEO_MEDIATION_SOURCE = {
  format: 'rewarded_video',
  adMobUnitId: ADMOB_PRODUCTION_AD_UNITS.rewarded,
  metaAppId: META_AUDIENCE_NETWORK_APP_ID,
  ssvRequired: true,
  applySsvToAllMediationNetworks: true,
  clientOnlyRewardForbidden: true,
  videosPerToken: 5,
} as const;

export const UNITY_REWARDED_VIDEO_MEDIATION_SOURCE = {
  format: 'rewarded_video',
  adMobUnitId: ADMOB_PRODUCTION_AD_UNITS.rewarded,
  unityGameId: UNITY_GAME_ID,
  unityPlacementId: UNITY_BIDDING_PLACEMENTS.rewarded.placementId,
  adapterClass: UNITY_ADAPTER_CLASS,
  ssvRequired: true,
  applySsvToAllMediationNetworks: true,
  clientOnlyRewardForbidden: true,
  videosPerToken: 5,
} as const;

export interface ConfiguredMediatedAdUnits {
  mediumRectangleUnitId: string;
  nativeBannerUnitId: string;
  rewardedInterstitialUnitId: string;
  metaRewardedVideoPlacementId: string;
}

export function resolveConfiguredMediatedAdUnits(
  envSource?: Record<string, unknown> | null
): ConfiguredMediatedAdUnits {
  const env = envSource || {};
  const rawMrec = String(env.VITE_ADMOB_MEDIUM_RECTANGLE_UNIT_ID || '').trim();
  const rawNativeBanner = String(env.VITE_ADMOB_NATIVE_BANNER_UNIT_ID || '').trim();
  const rawRwdInter = String(
    env.VITE_ADMOB_REWARDED_INTERSTITIAL_UNIT_ID || ADMOB_PRODUCTION_AD_UNITS.rewardedInterstitial
  ).trim();
  const rawMetaRewarded = String(env.VITE_META_REWARDED_VIDEO_PLACEMENT_ID || '').trim();

  return {
    mediumRectangleUnitId: isValidAdMobUnitId(rawMrec) ? rawMrec : '',
    nativeBannerUnitId: isValidAdMobUnitId(rawNativeBanner) ? rawNativeBanner : '',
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
  /** Minimum 15s into session so cold app launch NEVER shows an interstitial. */
  INTERSTITIAL_MIN_SESSION_AGE_MS: 15_000,
  /** Requires natural navigation transitions (never every single click or launch). */
  INTERSTITIAL_MIN_TRANSITIONS: 2,
  /** Minimum 15s JS transition floor (native Android enforces 180s full-screen cooldown). */
  INTERSTITIAL_COOLDOWN_MS: 15_000,
  /** Authoritative Native Android SDK full-screen interstitial cooldown (synced with GoldPriceAdMobPlugin). */
  NATIVE_SDK_INTERSTITIAL_COOLDOWN_MS: 180_000,
  /** Authoritative Native Android SDK App Open cooldown. */
  NATIVE_SDK_APP_OPEN_COOLDOWN_MS: 240_000,
  /** Authoritative Native Android SDK post-rewarded grace period. */
  NATIVE_SDK_REWARDED_GRACE_MS: 90_000,
  /** Only preload an Interstitial when within 30s of cooldown expiration so cached ads are actually shown. */
  INTERSTITIAL_PRELOAD_LEAD_WINDOW_MS: 30_000,
  /** Tight near-viewport proximity threshold (px) so distant below-the-fold slots do not waste requests. */
  IN_FLOW_MAX_VIEWPORT_DISTANCE_PX: 160,
  /** Failure backoff window (ms) before retrying a failed Banner/Native slot on the same route. */
  SLOT_FAILURE_BACKOFF_MS: 90_000,
  /** Respect AdMob frequency limits per session. */
  INTERSTITIAL_MAX_PER_SESSION: 6,
  /** Never show an interstitial immediately after a Rewarded Video completes. */
  INTERSTITIAL_REWARDED_GRACE_MS: 45_000,
  /** Preserved existing token reward cycle for Chart Analyst tokens. */
  REWARDED_VIDEOS_PER_TOKEN: 5,
} as const;

const RESTRICTED_ROUTE_TYPES = new Set([
  'admin',
  'dashboard',
  'portfolio',
  'buy-tokens',
  'watchlist',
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
  'signals',
  'community',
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
  'al-sagha',
  'legal',
  'news',
  'articles',
  'academy',
  'library',
  'library-category',
  'library-article',
  'community',
  'affiliate',
]);

const STICKY_BOTTOM_AD_BLOCKED_ROUTES = new Set([
  'admin',
  'dashboard',
  'buy-tokens',
  'chart-analyst',
  'watchlist',
  'portfolio',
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
  if (
    input.routeType === 'community' &&
    (input.communitySection === 'requests' || input.communitySection === 'settings')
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
  'notifications',
  'support',
  'admin',
  'admin-login',
  'login',
  'register',
  'auth-page',
  'delete-account',
  'legal-delete-account',
  'watchlist',
  'portfolio',
]);

function isSensitiveInterstitialTab(rawTab: string): boolean {
  const norm = rawTab.trim().toLowerCase();
  if (!norm) return true;
  if (SENSITIVE_INTERSTITIAL_TABS.has(norm)) return true;
  if (norm.startsWith('dashboard/') || norm.startsWith('admin')) return true;
  if (norm === 'community/requests' || norm.startsWith('community/requests/') || norm === 'community/settings') {
    return true;
  }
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
