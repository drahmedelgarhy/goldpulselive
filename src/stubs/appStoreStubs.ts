/**
 * Clean build-time compliance stubs for iOS App Store distribution
 * (`VITE_STORE_CHANNEL=appstore`).
 *
 * Ensures zero legacy web checkout, external billing, affiliate payout,
 * remote OTA update, ad-SDK, or admin modules are bundled into the iOS binary.
 */
import React from 'react';

const noop = () => undefined;
const noopUnsub = () => noop;
const asyncFalse = async () => false;
const asyncNull = async () => null;
const asyncEmptyList = async () => [];
const asyncOkFalse = async () => ({ ok: false, success: false });

export const NullComponent: React.FC<any> = () => null;

// UI Components (rendered as null on iOS App Store build)
export const CheckoutModal = NullComponent;
export const AffiliateProgramPage = NullComponent;
export const AffiliateTab = NullComponent;
export const WalletTransactionsTab = NullComponent;
export const BuyTokensTab = NullComponent;
export const BuyTokensModal = NullComponent;
export const SubscriptionTab = NullComponent;
export const AdminContainer = NullComponent;
export const AlSaghaApp = NullComponent;
export const DownloadCenterHub = NullComponent;
export const ChartAnalystWorkspace = NullComponent;
export const ChartAnalystLanding = NullComponent;
export const HomepageAiChartSection = NullComponent;
export const GoldPriceAiLauncher = NullComponent;
export const PremiumUpgradeBanner = NullComponent;
export const AdFreeMembershipModal = NullComponent;
export const RewardedGoldDirectionCard = NullComponent;
export const GoldDirectionAnalysisResultCard = NullComponent;
export const clearAdSlotAudit = noop;
export const recordAdSlotAudit = noop;
export const InContentNativeAd = NullComponent;
export const StickyBottomAdBar = NullComponent;
export const TopContentBannerAd = NullComponent;
export const RewardedTokenCard = NullComponent;
export const AdMobBannerSlot = NullComponent;
export const AdMobNativeSlot = NullComponent;
export const AdSlot = NullComponent;
export const MandatoryUpdateModal = NullComponent;
export const AppStoreBadge = NullComponent;
export const GooglePlayBadge = NullComponent;
export const OfficialAppleLogoSvg = NullComponent;
export const OfficialMobileAppsBanner = NullComponent;
export const UsdtLogoSVG = NullComponent;
export const PaypalLogoSVG = NullComponent;
export const InstapayLogoSVG = NullComponent;
export const VodafoneCashLogoSVG = NullComponent;
export const PwaInstallTab = NullComponent;
export const ConsentBanner = NullComponent;

// Preview / Analytics / AdSense / Version-Gate / AdMob Config stubs (100% no-op on iOS)
export const installGithubPreviewBridge = noop;
export const ADSENSE_PUBLISHER_CLIENT = '';
export const adsenseComplianceManager = {
  isAllowed: () => false,
  syncRoute: noop,
  ensureLoaded: asyncFalse,
  requestConsentUpdate: noop,
  openConsentManager: noop,
  getState: () => ({ consentReady: true, adsAllowed: false }),
  subscribe: noopUnsub,
};
export const AD_PLACEMENTS: any[] = [];
export const adsManagerService = {
  subscribe: noopUnsub,
  hydrateFromRuntimeConfig: noop,
  getAds: () => [],
  getActiveAdForPlacement: () => null,
  getAdsByPlacement: () => [],
  trackImpression: noop,
  trackClick: noop,
};
export const isValidGtmContainerId = () => false;
export const deriveRouteDimensions = () => ({});
export const ga4Service = {
  init: noop,
  trackPageView: noop,
  trackEvent: noop,
  setUserProperties: noop,
  updateConsent: noop,
  syncFromRuntimeConfig: noop,
};
export const evaluateClientMandatoryLock = () => ({ locked: false });
export const versionGateService = {
  subscribe: noopUnsub,
  getState: () => ({
    locked: false,
    currentVersion: '1.0.0',
    minimumVersion: '1.0.0',
    latestVersion: '1.0.0',
    titleAr: '',
    titleEn: '',
    messageAr: '',
    messageEn: '',
    playStoreUrl: '',
  }),
  init: noopUnsub,
  checkPolicyNow: asyncNull,
  triggerUpdateAction: asyncFalse,
};
export const ADMOB_APP_ID = '';
export const META_AUDIENCE_NETWORK_ENABLED = false;
export const UNITY_MEDIATION_ENABLED = false;
export const UNITY_GAME_ID = '';
export const UNITY_ADAPTER_CLASS = '';
export const UNITY_BIDDING_PLACEMENTS: Record<string, any> = {};
export const META_AUDIENCE_NETWORK_APP_ID = '';
export const META_AUDIENCE_NETWORK_PLACEMENTS: Record<string, any> = {};
export const isValidMetaPlacementId = () => false;
export const isValidAdMobUnitId = () => false;
export const ADMOB_PRODUCTION_AD_UNITS: Record<string, string> = {};
export const META_REWARDED_VIDEO_MEDIATION_SOURCE: Record<string, any> = {};
export const UNITY_REWARDED_VIDEO_MEDIATION_SOURCE: Record<string, any> = {};
export const resolveConfiguredMediatedAdUnits = () => ({});
export const ADMOB_TEST_AD_UNITS: Record<string, string> = {};
export const ADMOB_PACING: Record<string, any> = {};
export const isAdmobRouteAndStateAllowed = () => false;
export const ADMOB_GENERAL_BOTTOM_BANNER_ROUTE_TYPES = new Set<string>();
export const isStickyBottomAdRouteEligible = () => false;
export const isGeneralBottomBannerRoute = () => false;
export const isEligibleNaturalTransition = () => false;
export const getAppLandingFaqs = () => [];
export const isSupported = asyncFalse;
export const initializeAnalytics = noop;
export const adminService = createSafeServiceStub({
  subscribe: noopUnsub,
  getPublishedMenus: () => [],
  getPublishedHomepageSections: () => [],
  getAdminAuthToken: () => '',
  getAuthHeaders: () => ({}),
  logSystemActivity: noop,
  addAdminNotification: noop,
});

// Knowledge article list override (excludes legacy custody/seed-phrase article on iOS)
export const CRYPTO_KNOWLEDGE_ARTICLES: any[] = [];

// Local chart vision stub
export const analyzeChartImageLocally = asyncNull;
export const runLocalChartVision = asyncNull;

// Live update / OTA stubs (disabled on iOS — App Store delivers all updates)
export const OTA_RESTORE_ROUTE_KEY = 'gp_restore_route';
export const shouldAutoApplyOtaUpdate = () => false;
export const liveUpdateService = {
  initLiveUpdateLifecycle: noopUnsub,
  consumePendingRestoreRoute: () => null as string | null,
};

// Membership / Plan stubs (100% free access on iOS)
export const DEFAULT_MEMBERSHIP_PLANS: any[] = [];
export const MEMBERSHIP_PLANS: any[] = [];
export function getNormalizedTier(): 'FREE' | 'PRO' | 'VIP' {
  return 'FREE';
}
export function getTierEntitlements() {
  return {
    tier: 'FREE' as const,
    maxAlerts: 50,
    maxWatchlist: 100,
    maxPortfolioItems: 200,
    adFree: true,
    unlimitedCalculators: true,
  };
}
export const subscriptionService = {
  getUserSubscription: () => ({
    planId: 'free',
    planName: 'Free',
    status: 'active',
    isActive: true,
    billingCycle: 'none',
    daysRemaining: 0,
    features: [],
  }),
  getSubscriptionDetail: () => ({
    planId: 'free',
    planName: 'Free',
    status: 'active',
    isActive: true,
  }),
  fetchLiveSubscriptionFromServer: asyncNull,
  getAllPlansAdmin: () => [],
  upgradePlan: asyncOkFalse,
  cancelAtPeriodEndDetailed: asyncOkFalse,
  reactivateSubscriptionDetailed: asyncOkFalse,
  grantMembershipToUser: asyncOkFalse,
  savePlan: asyncOkFalse,
  deletePlan: asyncOkFalse,
  togglePlanStatus: asyncOkFalse,
  saveCoupon: asyncOkFalse,
};

// Payment / Affiliate / Billing / Ad / Chart Analyst no-op proxies
function createSafeServiceStub(overrides: Record<string, any> = {}) {
  return new Proxy(overrides, {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      if (prop === 'subscribe') return noopUnsub;
      if (prop.startsWith('get')) return () => [];
      if (prop.startsWith('is') || prop.startsWith('has') || prop.startsWith('should')) return () => false;
      if (prop.startsWith('fetch') || prop.startsWith('refresh') || prop.startsWith('wait')) return asyncNull;
      return noop;
    },
  });
}

export const paymentService = createSafeServiceStub({
  subscribe: noopUnsub,
  getProviders: () => [],
  getSettings: () => ({}),
  getUserTokenBalance: () => 0,
  getUserTransactions: () => [],
  getUserInvoices: () => [],
  getUserTokenLogs: () => [],
  getAllTransactions: () => [],
  getAllTokenLogs: () => [],
  getAuditLogs: () => [],
  getWebhookLogs: () => [],
  getInvoiceUrl: () => '',
  createPaymentOrder: asyncOkFalse,
  verifyPaymentOrder: asyncOkFalse,
  saveSettings: asyncOkFalse,
});

export const affiliateService = createSafeServiceStub({
  subscribe: noopUnsub,
  getCapturedReferralCode: () => null,
  getMetrics: () => ({
    totalClicks: 0,
    totalReferrals: 0,
    activeSubscribers: 0,
    totalEarnedUsd: 0,
    lifetimeEarnings: 0,
    pendingUsd: 0,
    availableUsd: 0,
    conversionRate: 0,
  }),
  getAffiliateBreakdown: () => [],
  getCommissionsHistory: () => [],
  getWithdrawalHistory: () => [],
  requestWithdrawal: asyncOkFalse,
  recordPurchaseWithReferralCode: asyncFalse,
});

export const TOKEN_PACKAGE_TO_PLAY_SKU: Record<string, string> = {};
export const PRIMARY_PREMIUM_SKU = '';
export const PRIMARY_PREMIUM_BASE_PLAN = '';
export const PLAN_TO_PLAY_SUBSCRIPTION: Record<string, any> = {};

export const googlePlayBillingService = createSafeServiceStub({
  subscribe: noopUnsub,
  isAndroidNativeApp: () => false,
  getCachedEntitlements: () => ({ isPremium: false, adFree: true, activeSubscriptions: [], ownedProducts: [] }),
  fetchCatalogAndStorePrices: asyncNull,
  refreshEntitlements: asyncNull,
  waitForInitialEntitlementsSync: async () => undefined,
  getFormattedPriceForConsumable: () => null,
  getFormattedPriceForSubscription: () => null,
  getSubscriptionOfferDetails: () => null,
  getManageSubscriptionInfo: () => null,
  resolveSubscriptionPlanFromItem: () => null,
  purchaseFromPaymentItem: asyncOkFalse,
  purchaseSubscription: asyncOkFalse,
  restorePurchases: asyncOkFalse,
});

export function measureViewportClipInsets() {
  return { topClipDp: 0, bottomClipDp: 0 };
}
export function normalizeAdRouteKey(pathname?: string) {
  return pathname || '/';
}
export function shouldPreservePinnedBannerFillOnRouteChange() {
  return false;
}
export function normalizeEffectiveNativeLoadKey() {
  return '';
}

export const admobService = createSafeServiceStub({
  subscribe: noopUnsub,
  isSupportedNative: () => false,
  isAdFreeEntitled: () => true,
  isAdsCurrentlyAllowed: () => false,
  isSlotMountingAllowed: () => false,
  isFullScreenAdShowing: () => false,
  isAnalysisLocked: () => false,
  isRewardLoading: () => false,
  getCurrentRouteKey: () => '/',
  getSlotVisualState: () => ({ visible: false, heightDp: 0, loaded: false }),
  getRewardUiState: () => ({ phase: 'idle', available: false }),
  getCachedRewardStatus: () => ({ available: false, remainingToday: 0 }),
  fetchRewardStatus: asyncNull,
  registerSlot: noopUnsub,
  scheduleSlotSync: noop,
  syncEnvironmentState: noop,
  setAdFreeStatus: noop,
  setAnalysisInProgress: noop,
  setExternalOverlayOpen: noop,
  setLanguage: noop,
  onDashboardTileTransition: noop,
  onNaturalTabTransition: noop,
  preloadInterstitialIfEligible: noop,
  preloadRewardedIfEligible: noop,
  retryPendingRewardVerification: asyncFalse,
  watchRewardedVideoForToken: asyncOkFalse,
  watchSingleRewardedVideoForGoldAnalysis: asyncOkFalse,
});

export const chartAnalystService = createSafeServiceStub({
  subscribe: noopUnsub,
  getAnalysisHistory: () => [],
  getUserUsage: () => ({ remaining: 0, used: 0, limit: 0 }),
  getUserAnalytics: () => ({ totalAnalyses: 0 }),
  getUserNotifications: () => [],
  getSettings: () => ({}),
  getShowcaseAnalyses: asyncEmptyList,
  fetchPerformanceTracker: asyncNull,
  fetchNativeEngineStatus: asyncNull,
  isExemptFromCoinDeduction: () => true,
});

export default admobService;
