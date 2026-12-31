import { Capacitor, registerPlugin } from '@capacitor/core';
import { resolveApiUrl } from './capacitorRuntimeBridge';
import { authService } from './authService';
import { consentManagerService } from './consentManagerService';
import { ga4Service } from './ga4Service';
import {
  ADMOB_PACING,
  LIFTOFF_MONETIZE_ENABLED,
  META_AUDIENCE_NETWORK_ENABLED,
  UNITY_MEDIATION_ENABLED,
  computeEngagedFullScreenPreloadDelayMs,
  isAdmobRouteAndStateAllowed,
  isEligibleNaturalTransition,
  isValidAdMobUnitId,
  resolveConfiguredMediatedAdUnits,
  type AdmobRouteGuardInput,
} from '../config/admobConfig';
import { isValidYandexProductionUnitId } from '../config/yandexAdsConfig';
import { yandexAdsService } from './yandexAdsService';
import {
  selectActiveAdSlot,
  type AdMobBannerVariant,
  type AdMobNativeVariant,
  type AdMobSlotKind,
  type AdMobViewportMode,
  type RegisteredSlotCandidate,
} from './admobSlotCoordinatorCore';

export interface GoldPriceAdMobDiagnostics {
  appId: string;
  initialized: boolean;
  isTestAds: boolean;
  isDebuggable: boolean;
  isEmulator: boolean;
  nonPersonalizedOnly: boolean;
  adsAllowedByRoute: boolean;
  canRequestAds: boolean;
  bannerUnitId: string;
  mediumRectangleUnitId?: string;
  interstitialUnitId: string;
  configuredProdInterstitialUnitId?: string;
  rewardedUnitId: string;
  rewardedInterstitialUnitId?: string;
  appOpenUnitId: string;
  nativeUnitId: string;
  nativeBannerUnitId?: string;
  hasDedicatedMediumRectangleUnit?: boolean;
  hasDedicatedNativeBannerUnit?: boolean;
  hasDedicatedRewardedInterstitialUnit?: boolean;
  rewardedSsvEnforced?: boolean;
  bannerVisible: boolean;
  bannerLoaded: boolean;
  bannerStatus: string;
  bannerSlotKey?: string;
  bannerVariant?: AdMobBannerVariant;
  bannerMediationAdapter?: string;
  nativeVisible: boolean;
  nativeLoaded: boolean;
  nativeStatus: string;
  nativeSlotKey?: string;
  nativeVariant?: AdMobNativeVariant;
  nativeMediationAdapter?: string;
  adLabelLanguage?: string;
  supportsSlotKeys?: boolean;
  supportsMultiNativeSlots?: boolean;
  pluginApiVersion?: number;
  interstitialReady: boolean;
  interstitialStatus: string;
  interstitialMediationAdapter?: string;
  interstitialShownCount?: number;
  interstitialLoadAttempts?: number;
  interstitialLoadedAtMs?: number;
  rewardedFlowActive?: boolean;
  lastRewardedCompletedAtMs?: number;
  rewardedReady: boolean;
  rewardedStatus: string;
  rewardedMediationAdapter?: string;
  rewardedInterstitialReady?: boolean;
  rewardedInterstitialStatus?: string;
  rewardedInterstitialMediationAdapter?: string;
  appOpenReady: boolean;
  appOpenStatus: string;
  metaAdsEnabled?: boolean;
  metaBuildEnabled?: boolean;
  metaRuntimeEnabled?: boolean;
  metaAppId?: string;
  metaSdkVersion?: string;
  metaAdapterVersion?: string;
  metaAdapterClass?: string;
  metaAdapterVerifiedLocal?: boolean;
  metaAdapterRuntimeVersion?: string;
  metaSdkRuntimeVersion?: string;
  metaAdapterState?: string;
  metaAdapterDescription?: string;
  metaAdapterLatencyMs?: number;
  metaInitialized?: boolean;
  metaTestMode?: boolean;
  lastMetaAuctionStatus?: string;
  recentAuctionsCount?: number;
  metaPlacements?: {
    banner: string;
    interstitial: string;
    mediumRectangle: string;
    native: string;
    nativeBanner: string;
    rewardedInterstitial: string;
    rewardedVideo?: string;
  };
  admobRuntimeEnabled?: boolean;
  premiumAdFree?: boolean;
  unityEnabled?: boolean;
  unityBuildEnabled?: boolean;
  unityRuntimeEnabled?: boolean;
  unityGameId?: string;
  unityAdapterClass?: string;
  unityAdapterVersion?: string;
  unitySdkVersion?: string;
  unityAdapterVerifiedLocal?: boolean;
  unityAdapterRuntimeVersion?: string;
  unitySdkRuntimeVersion?: string;
  unityAdapterState?: string;
  unityAdapterDescription?: string;
  unityAdapterLatencyMs?: number;
  unitySdkInitialized?: boolean;
  lastUnityAuctionStatus?: string;
  unityPlacements?: {
    banner: string;
    interstitial: string;
    rewarded: string;
  };
}

export interface RewardedVideoStatus {
  completedInCycle: number;
  requiredVideosPerToken: number;
  remainingVideosForNextToken: number;
  totalVerifiedVideos: number;
  totalTokensEarned: number;
  videosInLastHour: number;
  hourlyCap: number;
  videosToday: number;
  dailyCap: number;
  cooldownRemainingSec: number;
  canWatchNow: boolean;
}

export type RewardUiPhase =
  | 'idle'
  | 'loading_ad'
  | 'playing_ad'
  | 'verifying_reward'
  | 'pending_background_verify'
  | 'verified'
  | 'retry_needed'
  | 'failed';

export interface WatchRewardedOutcome {
  ok: boolean;
  shown: boolean;
  completed: boolean;
  verified: boolean;
  tokenAwarded: boolean;
  pendingSsv?: boolean;
  canRetryVerification?: boolean;
  message: string;
  progress?: RewardedVideoStatus;
}

interface GoldPriceAdMobPluginInterface {
  initialize(options: {
    testMode?: boolean;
    nonPersonalizedOnly?: boolean;
    isLightTheme?: boolean;
    adsAllowed?: boolean;
    language?: 'ar' | 'en';
    bannerUnitId?: string;
    mediumRectangleUnitId?: string;
    interstitialUnitId?: string;
    rewardedUnitId?: string;
    nativeBannerUnitId?: string;
    rewardedInterstitialUnitId?: string;
    appOpenUnitId?: string;
    native1UnitId?: string;
    native2UnitId?: string;
    native3UnitId?: string;
    metaRewardedVideoPlacementId?: string;
    admobEnabled?: boolean;
    metaEnabled?: boolean;
    metaAdsEnabled?: boolean;
    unityEnabled?: boolean;
    liftoffEnabled?: boolean;
    premiumAdFree?: boolean;
    interstitialCooldownSec?: number;
    interstitialMaxPerSession?: number;
    appOpenCooldownSec?: number;
    rewardedGraceSec?: number;
  }): Promise<GoldPriceAdMobDiagnostics & { initialized: boolean; sdkReady?: boolean; canRequestAds: boolean }>;
  setMetaAdsEnabled(options: {
    enabled: boolean;
  }): Promise<GoldPriceAdMobDiagnostics & { changed?: boolean; cacheCleared?: boolean }>;
  setAdNetworkConfig(options: {
    admobEnabled?: boolean;
    metaEnabled?: boolean;
    unityEnabled?: boolean;
    liftoffEnabled?: boolean;
    premiumAdFree?: boolean;
    interstitialCooldownSec?: number;
    interstitialMaxPerSession?: number;
    appOpenCooldownSec?: number;
    rewardedGraceSec?: number;
    bannerUnitId?: string;
    mediumRectangleUnitId?: string;
    interstitialUnitId?: string;
    rewardedUnitId?: string;
    rewardedInterstitialUnitId?: string;
    appOpenUnitId?: string;
    native1UnitId?: string;
    native2UnitId?: string;
    native3UnitId?: string;
  }): Promise<GoldPriceAdMobDiagnostics & { changed?: boolean; cacheCleared?: boolean }>;
  updateConsentPreferences(options: { nonPersonalizedOnly: boolean }): Promise<{ nonPersonalizedOnly: boolean }>;
  showPrivacyOptionsForm(): Promise<{ shown: boolean; reason?: string; error?: string }>;
  setRouteAndOverlayState(options: {
    adsAllowed: boolean;
    isLightTheme: boolean;
    topClipDp: number;
    bottomClipDp: number;
    language?: 'ar' | 'en';
  }): Promise<GoldPriceAdMobDiagnostics>;
  updateBannerSlot(options: {
    viewportLeftDp: number;
    viewportTopDp: number;
    docLeftDp?: number;
    docTopDp?: number;
    widthDp: number;
    heightDp: number;
    topClipDp: number;
    bottomClipDp: number;
    slotKey?: string;
    variant?: AdMobBannerVariant;
    pinnedBottom?: boolean;
  }): Promise<{ visible: boolean }>;
  hideBannerSlot(): Promise<{ hidden: boolean }>;
  syncNativeSlots(options: {
    adsAllowed: boolean;
    isLightTheme: boolean;
    language: 'ar' | 'en';
    viewportWidthDp: number;
    topClipDp: number;
    bottomClipDp: number;
    slots: Array<{
      slotKey: string;
      unitIndex: number;
      variant: AdMobNativeVariant;
      viewportLeftDp: number;
      viewportTopDp: number;
      widthDp: number;
      heightDp: number;
    }>;
  }): Promise<{ activeCount: number }>;
  updateNativeSlot(options: {
    viewportLeftDp: number;
    viewportTopDp: number;
    docLeftDp?: number;
    docTopDp?: number;
    widthDp: number;
    heightDp: number;
    topClipDp: number;
    bottomClipDp: number;
    slotKey?: string;
    variant?: AdMobNativeVariant;
    language?: 'ar' | 'en';
  }): Promise<{ visible: boolean }>;
  hideNativeSlot(): Promise<{ hidden: boolean }>;
  preloadInterstitial(): Promise<{ ready: boolean; status: string }>;
  showInterstitialIfReady(): Promise<{
    shown: boolean;
    dismissed?: boolean;
    reason?: string;
    adUnitId?: string;
    mediationAdapter?: string;
  }>;
  preloadRewarded(): Promise<{ ready: boolean; status: string }>;
  showRewardedVideo(options: {
    userId: string;
    customData: string;
    sessionNonce: string;
  }): Promise<{
    shown: boolean;
    completed: boolean;
    rewardAmount?: number;
    rewardType?: string;
    adUnitId?: string;
    sessionNonce?: string;
    isTestAds?: boolean;
    mediationAdapter?: string;
    metaPlacementId?: string;
    reason?: string;
  }>;
  preloadRewardedInterstitial(): Promise<{
    ready: boolean;
    status: string;
    adUnitId?: string;
    metaPlacementId?: string;
    mediationAdapter?: string;
  }>;
  showRewardedInterstitial(options?: {
    userId?: string;
    customData?: string;
    sessionNonce?: string;
  }): Promise<{
    shown: boolean;
    completed: boolean;
    rewardAmount?: number;
    rewardType?: string;
    adUnitId?: string;
    sessionNonce?: string;
    isTestAds?: boolean;
    mediationAdapter?: string;
    metaPlacementId?: string;
    reason?: string;
  }>;
  getDiagnostics(): Promise<GoldPriceAdMobDiagnostics>;
  getMediationDiagnosticsSnapshot(): Promise<
    GoldPriceAdMobDiagnostics & {
      recentAuctions?: Array<Record<string, any>>;
      metaRtbSummary?: Record<string, any>;
    }
  >;
  openAdInspector(options?: { allowDiagnostic?: boolean }): Promise<{ opened: boolean; error?: string }>;
  debugTriggerAppOpenCheck(options?: { simulateWarmResume?: boolean }): Promise<
    GoldPriceAdMobDiagnostics & { shown: boolean }
  >;
  addListener(
    eventName: string,
    listenerFunc: (data: any) => void
  ): Promise<{ remove: () => Promise<void> }>;
}

const GoldPriceAdMob = registerPlugin<GoldPriceAdMobPluginInterface>('GoldPriceAdMob');

const DEFAULT_REWARD_STATUS: RewardedVideoStatus = {
  completedInCycle: 0,
  requiredVideosPerToken: 5,
  remainingVideosForNextToken: 5,
  totalVerifiedVideos: 0,
  totalTokensEarned: 0,
  videosInLastHour: 0,
  hourlyCap: 15,
  videosToday: 0,
  dailyCap: 25,
  cooldownRemainingSec: 0,
  canWatchNow: true,
};

export function measureViewportClipInsets(): { topClipDp: number; bottomClipDp: number } {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return { topClipDp: 0, bottomClipDp: 0 };
  }
  const headerEl =
    document.querySelector('[data-gp-top-chrome="true"]') || document.querySelector('header');
  const bottomNavEl =
    document.querySelector('[data-gp-bottom-chrome="true"]') ||
    document.querySelector('nav[aria-label*="Mobile Quick Navigation"], nav[aria-label*="التنقل السفلي"]');
  const topClipDp = headerEl ? Math.max(0, Math.round(headerEl.getBoundingClientRect().bottom)) : 0;
  let bottomClipDp = 0;
  if (bottomNavEl) {
    const navRect = bottomNavEl.getBoundingClientRect();
    if (navRect.height > 0 && navRect.top < window.innerHeight) {
      bottomClipDp = Math.max(0, Math.round(window.innerHeight - navRect.top));
    }
  }
  return { topClipDp, bottomClipDp };
}

export function normalizeAdRouteKey(pathname?: string): string {
  const raw = (pathname || '/').split('?')[0].split('#')[0].trim();
  if (!raw || raw === '/') return '/';
  const cleaned = raw.replace(/\/+$/, '');
  return cleaned || '/';
}

export function shouldPreservePinnedBannerFillOnRouteChange(
  activeBannerLoadKey: string | null | undefined,
  bannerStatus: 'idle' | 'loaded' | 'failed'
): boolean {
  return Boolean(activeBannerLoadKey && activeBannerLoadKey.startsWith('global:pinned|') && bannerStatus === 'loaded');
}

interface InternalSlotEntry {
  slotId: string;
  slotKey: string;
  kind: AdMobSlotKind;
  variant?: AdMobBannerVariant | AdMobNativeVariant;
  routeKey: string;
  priority: number;
  viewportMode: AdMobViewportMode;
  pinnedBottom?: boolean;
  element: HTMLElement;
}

export type AdLifecycleDiagnosticEventType =
  | 'ad_request_started'
  | 'ad_load_succeeded'
  | 'ad_load_failed'
  | 'ad_ready'
  | 'ad_show_attempted'
  | 'ad_impression_recorded'
  | 'ad_dismissed'
  | 'ad_show_failed'
  | 'ad_expired'
  | 'duplicate_request_prevented';

export interface AdLifecycleDiagnosticEvent {
  eventType: AdLifecycleDiagnosticEventType;
  format: string;
  adUnitId: string;
  placement: string;
  appVersion: string;
  network: 'admob' | 'meta' | 'unity' | 'liftoff' | 'yandex';
  isTestAds: boolean;
  timestamp: number;
  requestToResponseMs?: number;
  loadToShowMs?: number;
  errorCode?: number | string | null;
  safeMessage?: string;
}

export function normalizeEffectiveNativeLoadKey(params: {
  activeRouteKey: string;
  requestedVariant: AdMobNativeVariant;
  hasDedicatedNativeBannerUnit: boolean;
  isTestAdsRuntime: boolean;
  language: 'ar' | 'en';
}): string {
  const effectiveVariantKey =
    params.hasDedicatedNativeBannerUnit && !params.isTestAdsRuntime
      ? params.requestedVariant
      : 'shared';
  return `${params.activeRouteKey}|native:${effectiveVariantKey}|${params.language}`;
}

class AdMobService {
  private initStarted = false;
  private initialized = false;
  private deferredOnlineInit = false;
  private currentAllowed = false;
  private routeBaseAllowed = false;
  private remoteAdMobEnabled = true;
  private remoteYandexEnabled = true;
  private activeMobileOrchestrator: 'admob_then_yandex' | 'admob' | 'yandex' = 'admob_then_yandex';
  private engagedPreloadScheduled = false;
  private lastBannerBoundsForFallback: {
    viewportLeftDp: number;
    viewportTopDp: number;
    docLeftDp: number;
    docTopDp: number;
    widthDp: number;
    heightDp: number;
    topClipDp: number;
    bottomClipDp: number;
    slotKey?: string;
    variant: AdMobBannerVariant;
    pinnedBottom: boolean;
  } | null = null;
  private yandexBannerFallbackActive = false;
  private remoteFormatsEnabled: Record<string, boolean> = {
    banner: true,
    native: true,
    interstitial: true,
    rewarded: true,
    rewardedInterstitial: true,
    appOpen: true,
  };
  private effectiveInterstitialCooldownMs: number = ADMOB_PACING.NATIVE_SDK_INTERSTITIAL_COOLDOWN_MS;
  private effectiveInterstitialMaxPerSession: number = ADMOB_PACING.INTERSTITIAL_MAX_PER_SESSION;
  private effectiveRewardedGraceMs: number = ADMOB_PACING.NATIVE_SDK_REWARDED_GRACE_MS;
  private isOnline: boolean = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
  private isDocumentHidden: boolean =
    typeof document !== 'undefined' ? Boolean(document.hidden) : false;
  private currentIsLight = false;
  private currentLanguage: 'ar' | 'en' = 'ar';
  private currentRouteType = 'home';
  private activeRouteKey = '/';
  private supportsSlotKeys = false;
  private supportsMultiNativeSlots = false;
  private multiNativeStates = new Map<string, { status: 'idle' | 'loaded' | 'failed'; renderedHeightDp: number | null }>();
  private lastMultiNativeSig = '';
  private isTestAdsRuntime = false;
  private adFreeEntitled = false;
  private hasDedicatedMrecUnit = false;
  private hasDedicatedNativeBannerUnit = false;
  private analysisInProgress = false;
  private externalOverlayTokens = new Set<string>();
  private domOverlayDetected = false;
  private imeKeyboardOpen = false;
  private slotFillStatusByKind: Record<AdMobSlotKind, 'idle' | 'loaded' | 'failed'> = {
    banner: 'idle',
    native: 'idle',
  };
  private slotRenderedHeightByKind: Record<AdMobSlotKind, number | null> = {
    banner: null,
    native: null,
  };
  private lastRouteGuardInput: Omit<AdmobRouteGuardInput, 'isAnalysisInProgress'> | null = null;
  private sessionStartMs = Date.now();
  private eligibleTransitionCount = 0;
  private lastInterstitialShownAtMs = 0;
  private interstitialCountSession = 0;
  private rewardInFlight = false;
  private rewardPhase: RewardUiPhase = 'idle';
  private rewardStatusMessage: string | null = null;
  private pendingRewardSession: { sessionNonce: string; adUnitId: string; createdAtMs: number } | null = null;
  private rewardBgPollTimer: number | null = null;
  private lastDashboardInterstitialAtMs = 0;
  private failedSlotKeys = new Set<string>();
  private failedSlotBackoffUntilByKey = new Map<string, number>();
  private recentLifecycleDiagnostics: AdLifecycleDiagnosticEvent[] = [];
  private lastRewardedCompletedAtMs = 0;
  private rewardStatus: RewardedVideoStatus = { ...DEFAULT_REWARD_STATUS };
  private listeners = new Set<() => void>();
  private fullScreenAdShowing = false;
  private consentBound = false;
  private rewardedShownSubPromise: Promise<{ remove: () => Promise<void> }> | null = null;
  private registeredSlots = new Map<string, InternalSlotEntry>();
  private activeWinnerByKind: Record<AdMobSlotKind, string | null> = { banner: null, native: null };
  private activeWinnerSlotKeyByKind: Record<AdMobSlotKind, string | null> = { banner: null, native: null };
  private activeLoadKeyByKind: Record<AdMobSlotKind, string | null> = { banner: null, native: null };
  private lastSentByKind: Record<AdMobSlotKind, string | null> = { banner: null, native: null };
  private slotSyncRaf: number | null = null;
  private scrollSyncTimer: number | null = null;
  private scrollSettleTimer: number | null = null;
  private slotObserversBound = false;
  private slotIdCounter = 0;

  public isSupportedNative(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      return (
        Capacitor.isNativePlatform() &&
        Capacitor.getPlatform() === 'android' &&
        Capacitor.isPluginAvailable('GoldPriceAdMob')
      );
    } catch {
      return false;
    }
  }

  public isInitializedReady(): boolean {
    return this.initialized;
  }

  public isAdsCurrentlyAllowed(): boolean {
    return this.isSupportedNative() && this.currentAllowed && !this.adFreeEntitled && this.remoteAdMobEnabled;
  }

  /**
   * Determines whether DOM placeholder slots (<AdMobBannerSlot>, <AdMobNativeSlot>) should stay mounted.
   * Ignores transient dropdowns (`data-gp-overlay="true"`) and soft keyboard (`imeKeyboardOpen`) so opening
   * a menu merely hides the native Android overlay without unmounting/destroying React slot nodes!
   */
  public isSlotMountingAllowed(format?: 'banner' | 'native'): boolean {
    if (!this.isSupportedNative() || !this.routeBaseAllowed || this.adFreeEntitled || !this.remoteAdMobEnabled) {
      return false;
    }
    if (format && this.remoteFormatsEnabled[format] === false) {
      return false;
    }
    return true;
  }

  public getDeliveryLifecycleDiagnostics(): AdLifecycleDiagnosticEvent[] {
    return [...this.recentLifecycleDiagnostics];
  }

  public isAdFreeEntitled(): boolean {
    return this.adFreeEntitled;
  }

  public setAdFreeStatus(noAds: boolean): void {
    const next = Boolean(noAds);
    const changed = this.adFreeEntitled !== next;
    this.adFreeEntitled = next;
    if (this.isSupportedNative()) {
      void GoldPriceAdMob.setAdNetworkConfig({ premiumAdFree: next }).catch(() => undefined);
      if (next) {
        // Immediately hide & clear any visible or preloaded native slots on Premium activation
        void GoldPriceAdMob.hideBannerSlot().catch(() => undefined);
        void GoldPriceAdMob.hideNativeSlot().catch(() => undefined);
      }
    }
    if (!changed && !next) return;
    if (this.lastRouteGuardInput) {
      this.syncEnvironmentState({
        ...this.lastRouteGuardInput,
        isLightTheme: this.currentIsLight,
      });
    } else if (this.isSupportedNative()) {
      const { topClipDp, bottomClipDp } = measureViewportClipInsets();
      void GoldPriceAdMob.setRouteAndOverlayState({
        adsAllowed: !next && this.currentAllowed,
        isLightTheme: this.currentIsLight,
        topClipDp,
        bottomClipDp,
        language: this.currentLanguage,
      }).catch(() => undefined);
    }
    this.scheduleSlotSync();
    this.notify();
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore listener failure
      }
    });
  }

  public async initializeIfSupported(isLightTheme: boolean, adsAllowed: boolean): Promise<void> {
    if (!this.isSupportedNative()) return;
    this.ensureSlotObserversBound();
    if (!this.isOnline) {
      this.deferredOnlineInit = true;
      this.currentIsLight = isLightTheme;
      this.currentAllowed = adsAllowed;
      return;
    }
    if (this.initStarted) return;
    this.initStarted = true;
    this.deferredOnlineInit = false;
    this.currentIsLight = isLightTheme;
    this.currentAllowed = adsAllowed;

    const consent = consentManagerService.getState();
    const nonPersonalizedOnly = consent.decided && consent.adPersonalization === 'denied';
    const forceTest =
      typeof import.meta !== 'undefined' &&
      (import.meta as any).env?.VITE_ADMOB_FORCE_TEST_ADS === 'true';

    if (!this.consentBound) {
      this.consentBound = true;
      consentManagerService.subscribe(() => {
        if (!this.isSupportedNative()) return;
        const next = consentManagerService.getState();
        const npa = next.decided && next.adPersonalization === 'denied';
        void GoldPriceAdMob.updateConsentPreferences({ nonPersonalizedOnly: npa }).catch(() => undefined);
      });

      void GoldPriceAdMob.addListener('adMediationDiagnostic', (ev: any) => {
        if (!ev || typeof ev !== 'object') return;
        ga4Service.trackAdDeliveryTech({
          format: String(ev.format || 'banner'),
          loaded: Boolean(ev.loaded),
          adapter: String(ev.winningAdapter || ''),
          metaParticipated: Boolean(ev.metaParticipated),
        });
      }).catch(() => undefined);

      void GoldPriceAdMob.addListener('adLifecycleDiagnostic', (ev: any) => {
        if (!ev || typeof ev !== 'object' || !ev.eventType) return;
        const rawPartner = String(ev.networkPartner || ev.network || 'admob').toLowerCase();
        const network: 'admob' | 'meta' | 'unity' | 'liftoff' | 'yandex' =
          rawPartner === 'meta' ||
          rawPartner === 'unity' ||
          rawPartner === 'liftoff' ||
          rawPartner === 'yandex'
            ? rawPartner
            : 'admob';
        const diag: AdLifecycleDiagnosticEvent = {
          eventType: ev.eventType as AdLifecycleDiagnosticEventType,
          format: String(ev.format || 'banner'),
          adUnitId: String(ev.adUnitId || ''),
          placement: String(ev.placement || ''),
          appVersion: String(ev.appVersion || ''),
          network,
          isTestAds: Boolean(ev.isTestAds),
          timestamp: Number(ev.timestamp || Date.now()),
          ...(typeof ev.requestToResponseMs === 'number' ? { requestToResponseMs: ev.requestToResponseMs } : {}),
          ...(typeof ev.loadToShowMs === 'number' ? { loadToShowMs: ev.loadToShowMs } : {}),
          ...(ev.errorCode != null ? { errorCode: ev.errorCode } : {}),
          ...(ev.safeMessage ? { safeMessage: String(ev.safeMessage).slice(0, 120) } : {}),
        };
        this.recentLifecycleDiagnostics.unshift(diag);
        if (this.recentLifecycleDiagnostics.length > 100) {
          this.recentLifecycleDiagnostics.length = 100;
        }
        if (this.isOnline) {
          void fetch(resolveApiUrl('/api/ads/telemetry/event'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              provider: network,
              format: diag.format,
              eventType: diag.eventType,
              latencyMs: Math.max(0, Number(diag.requestToResponseMs ?? 0)),
              requestToResponseMs:
                typeof diag.requestToResponseMs === 'number' ? diag.requestToResponseMs : null,
              loadToShowMs: typeof diag.loadToShowMs === 'number' ? diag.loadToShowMs : null,
              isTest: diag.isTestAds,
              platform: 'android',
              adUnitId: diag.adUnitId,
              placement: diag.placement,
              appVersion: diag.appVersion,
              errorCode: diag.errorCode != null ? String(diag.errorCode) : null,
              safeMessage: diag.safeMessage || null,
            }),
          }).catch(() => undefined);
        }
      }).catch(() => undefined);

      void GoldPriceAdMob.addListener('appOpenAdShown', () => {
        this.lastInterstitialShownAtMs = Date.now();
      }).catch(() => undefined);

      void GoldPriceAdMob.addListener('interstitialAdShown', () => {
        this.lastInterstitialShownAtMs = Date.now();
        this.interstitialCountSession += 1;
      }).catch(() => undefined);

      void GoldPriceAdMob.addListener('rewardedAdShown', () => {
        this.lastInterstitialShownAtMs = Date.now();
      }).catch(() => undefined);

      void GoldPriceAdMob.addListener('bannerAdLoaded', (ev: any) => {
        this.slotFillStatusByKind.banner = 'loaded';
        if (ev?.slotKey) {
          const loadKey = String(ev.slotKey);
          this.failedSlotKeys.delete(loadKey);
          this.failedSlotBackoffUntilByKey.delete(loadKey);
        }
        if (this.activeWinnerSlotKeyByKind.banner) {
          this.failedSlotBackoffUntilByKey.delete(this.activeWinnerSlotKeyByKind.banner);
        }
        const h = Number(ev?.renderedHeightDp);
        if (Number.isFinite(h) && h >= 44 && h <= 340) {
          this.slotRenderedHeightByKind.banner = Math.round(h);
        }
        this.syncDynamicSlotSizing();
        this.notify();
        this.scheduleSlotSync();
      }).catch(() => undefined);

      void GoldPriceAdMob.addListener('bannerAdFailed', (ev: any) => {
        if (
          this.activeMobileOrchestrator !== 'admob' &&
          this.remoteYandexEnabled &&
          yandexAdsService.isSupportedNative() &&
          this.lastBannerBoundsForFallback &&
          !this.yandexBannerFallbackActive
        ) {
          this.yandexBannerFallbackActive = true;
          void yandexAdsService.plugin
            .updateBannerSlot(this.lastBannerBoundsForFallback)
            .then((yRes) => {
              if (!yRes?.visible && yRes?.status === 'unconfigured') {
                this.yandexBannerFallbackActive = false;
                this.markBannerSlotFailed(ev?.slotKey);
              }
            })
            .catch(() => {
              this.yandexBannerFallbackActive = false;
              this.markBannerSlotFailed(ev?.slotKey);
            });
          return;
        }
        this.markBannerSlotFailed(ev?.slotKey);
      }).catch(() => undefined);

      if (yandexAdsService.isSupportedNative()) {
        void yandexAdsService.plugin
          .addListener('bannerAdLoaded', (ev: any) => {
            this.yandexBannerFallbackActive = true;
            this.slotFillStatusByKind.banner = 'loaded';
            const h = Number(ev?.renderedHeightDp);
            if (Number.isFinite(h) && h >= 44 && h <= 340) {
              this.slotRenderedHeightByKind.banner = Math.round(h);
            }
            this.syncDynamicSlotSizing();
            this.notify();
          })
          .catch(() => undefined);

        void yandexAdsService.plugin
          .addListener('bannerAdFailed', (ev: any) => {
            this.yandexBannerFallbackActive = false;
            this.markBannerSlotFailed(ev?.slotKey);
          })
          .catch(() => undefined);
      }

      void GoldPriceAdMob.addListener('nativeAdLoaded', (ev: any) => {
        this.slotFillStatusByKind.native = 'loaded';
        const h = Number(ev?.renderedHeightDp);
        const validHeight = Number.isFinite(h) && h >= 80 && h <= 520 ? Math.round(h) : null;
        if (ev?.slotKey) {
          const loadKey = String(ev.slotKey);
          this.failedSlotKeys.delete(loadKey);
          this.failedSlotBackoffUntilByKey.delete(loadKey);
          this.multiNativeStates.set(loadKey, { status: 'loaded', renderedHeightDp: validHeight });
        }
        if (this.activeWinnerSlotKeyByKind.native) {
          this.failedSlotBackoffUntilByKey.delete(this.activeWinnerSlotKeyByKind.native);
        }
        if (validHeight) {
          this.slotRenderedHeightByKind.native = validHeight;
        }
        this.syncDynamicSlotSizing();
        this.notify();
        this.scheduleSlotSync();
      }).catch(() => undefined);

      void GoldPriceAdMob.addListener('nativeAdFailed', (ev: any) => {
        this.slotFillStatusByKind.native = 'failed';
        const expireAt = Date.now() + ADMOB_PACING.SLOT_FAILURE_BACKOFF_MS;
        if (ev?.slotKey) {
          const loadKey = String(ev.slotKey);
          this.failedSlotKeys.add(loadKey);
          this.failedSlotBackoffUntilByKey.set(loadKey, expireAt);
          this.multiNativeStates.set(loadKey, { status: 'failed', renderedHeightDp: null });
        }
        if (this.activeWinnerSlotKeyByKind.native) {
          this.failedSlotKeys.add(this.activeWinnerSlotKeyByKind.native);
          this.failedSlotBackoffUntilByKey.set(this.activeWinnerSlotKeyByKind.native, expireAt);
        }
        this.slotRenderedHeightByKind.native = null;
        this.notify();
        this.scheduleSlotSync();
      }).catch(() => undefined);

      void GoldPriceAdMob.addListener('adConfigurationChanged', () => {
        this.lastSentByKind = { banner: null, native: null };
        this.scheduleSlotSync();
      }).catch(() => undefined);
    }

    try {
      // Wait for authoritative server entitlements before initializing ads for signed-in users
      // so cold-start App Open / Banner ads never race ahead of verified Premium status.
      if (authService.isLoggedIn()) {
        try {
          const { googlePlayBillingService } = await import('./googlePlayBillingService');
          const syncedEnt = await googlePlayBillingService.waitForInitialEntitlementsSync(2500);
          if (syncedEnt?.no_ads || syncedEnt?.isPremium) {
            this.adFreeEntitled = true;
          }
        } catch {
          // non-fatal
        }
      }

      let remoteAdMobEnabled = true;
      let remoteMetaEnabled = META_AUDIENCE_NETWORK_ENABLED;
      let remoteUnityEnabled = UNITY_MEDIATION_ENABLED;
      let remoteLiftoffEnabled = LIFTOFF_MONETIZE_ENABLED;
      let remoteYandexEnabled = true;
      let remoteYandexVerified = false;
      let remoteYandexAppId = '';
      let remoteYandexUnits: Record<string, string> = {};
      let remoteAndroidUnits: Record<string, string> = {};
      let interstitialCooldownSec = Math.round(ADMOB_PACING.NATIVE_SDK_INTERSTITIAL_COOLDOWN_MS / 1000);
      let interstitialMaxPerSession: number = ADMOB_PACING.INTERSTITIAL_MAX_PER_SESSION;
      let appOpenCooldownSec = Math.round(ADMOB_PACING.NATIVE_SDK_APP_OPEN_COOLDOWN_MS / 1000);
      let rewardedGraceSec = Math.round(ADMOB_PACING.NATIVE_SDK_REWARDED_GRACE_MS / 1000);
      try {
        const ctrl = new AbortController();
        const timer = window.setTimeout(() => ctrl.abort(), 2500);
        const cfgRes = await fetch(resolveApiUrl('/api/ads/runtime-networks-config'), {
          signal: ctrl.signal,
        });
        window.clearTimeout(timer);
        if (cfgRes.ok) {
          const cfg = await cfgRes.json();
          if (
            cfg?.activeMobileOrchestrator === 'admob_then_yandex' ||
            cfg?.activeMobileOrchestrator === 'admob' ||
            cfg?.activeMobileOrchestrator === 'yandex'
          ) {
            this.activeMobileOrchestrator = cfg.activeMobileOrchestrator;
          }
          if (typeof cfg?.networks?.admob?.enabled === 'boolean') {
            remoteAdMobEnabled = cfg.networks.admob.enabled;
          }
          if (cfg?.networks?.admob?.adUnits?.android && typeof cfg.networks.admob.adUnits.android === 'object') {
            remoteAndroidUnits = cfg.networks.admob.adUnits.android;
          }
          if (typeof cfg?.networks?.meta?.enabled === 'boolean') {
            remoteMetaEnabled = META_AUDIENCE_NETWORK_ENABLED && cfg.networks.meta.enabled;
          }
          if (typeof cfg?.networks?.unity?.enabled === 'boolean') {
            remoteUnityEnabled = UNITY_MEDIATION_ENABLED && cfg.networks.unity.enabled;
          }
          if (typeof cfg?.networks?.liftoff?.enabled === 'boolean') {
            remoteLiftoffEnabled = LIFTOFF_MONETIZE_ENABLED && cfg.networks.liftoff.enabled;
          }
          if (typeof cfg?.networks?.yandex?.enabled === 'boolean') {
            remoteYandexEnabled = cfg.networks.yandex.enabled;
          }
          if (typeof cfg?.networks?.yandex?.ownershipVerified === 'boolean') {
            remoteYandexVerified = cfg.networks.yandex.ownershipVerified;
          }
          if (typeof cfg?.networks?.yandex?.appId === 'string') {
            remoteYandexAppId = cfg.networks.yandex.appId;
          }
          if (cfg?.networks?.yandex?.adUnits && typeof cfg.networks.yandex.adUnits === 'object') {
            remoteYandexUnits = cfg.networks.yandex.adUnits;
          }
          if (cfg?.formats && typeof cfg.formats === 'object') {
            this.remoteFormatsEnabled = { ...this.remoteFormatsEnabled, ...cfg.formats };
          }
          if (cfg?.frequencyCaps && typeof cfg.frequencyCaps === 'object') {
            if (Number.isFinite(Number(cfg.frequencyCaps.interstitialCooldownSec))) {
              interstitialCooldownSec = Math.max(30, Number(cfg.frequencyCaps.interstitialCooldownSec));
            }
            if (Number.isFinite(Number(cfg.frequencyCaps.interstitialMaxPerSession))) {
              interstitialMaxPerSession = Math.max(1, Number(cfg.frequencyCaps.interstitialMaxPerSession));
            }
            if (Number.isFinite(Number(cfg.frequencyCaps.appOpenCooldownSec))) {
              appOpenCooldownSec = Math.max(60, Number(cfg.frequencyCaps.appOpenCooldownSec));
            }
            if (Number.isFinite(Number(cfg.frequencyCaps.rewardedGraceSec))) {
              rewardedGraceSec = Math.max(30, Number(cfg.frequencyCaps.rewardedGraceSec));
            }
          }
        }
      } catch {
        // Fallback safely to enabled 5-network defaults when offline
      }

      this.remoteAdMobEnabled = remoteAdMobEnabled && this.activeMobileOrchestrator !== 'yandex';
      this.remoteYandexEnabled = remoteYandexEnabled && this.activeMobileOrchestrator !== 'admob';
      this.effectiveInterstitialCooldownMs = interstitialCooldownSec * 1000;
      this.effectiveInterstitialMaxPerSession = interstitialMaxPerSession;
      this.effectiveRewardedGraceMs = rewardedGraceSec * 1000;

      const mediatedUnits = resolveConfiguredMediatedAdUnits(
        typeof import.meta !== 'undefined' ? ((import.meta as any).env as Record<string, unknown>) : null
      );
      const effectiveBannerUnit =
        this.remoteFormatsEnabled.banner !== false && isValidAdMobUnitId(remoteAndroidUnits.banner)
          ? remoteAndroidUnits.banner
          : this.remoteFormatsEnabled.banner !== false
          ? mediatedUnits.bannerUnitId
          : '';
      const effectiveRewardedUnit = isValidAdMobUnitId(remoteAndroidUnits.rewarded)
        ? remoteAndroidUnits.rewarded
        : mediatedUnits.rewardedUnitId;
      const effectiveRewardedInterUnit = isValidAdMobUnitId(remoteAndroidUnits.rewardedInterstitial)
        ? remoteAndroidUnits.rewardedInterstitial
        : mediatedUnits.rewardedInterstitialUnitId;

      const res = await GoldPriceAdMob.initialize({
        testMode: Boolean(forceTest),
        nonPersonalizedOnly,
        isLightTheme,
        adsAllowed: adsAllowed && this.remoteAdMobEnabled && !this.adFreeEntitled,
        language: this.currentLanguage,
        admobEnabled: this.remoteAdMobEnabled,
        metaEnabled: remoteMetaEnabled,
        metaAdsEnabled: remoteMetaEnabled,
        unityEnabled: remoteUnityEnabled,
        liftoffEnabled: remoteLiftoffEnabled,
        premiumAdFree: this.adFreeEntitled,
        interstitialCooldownSec,
        interstitialMaxPerSession,
        appOpenCooldownSec,
        rewardedGraceSec,
        ...(effectiveBannerUnit ? { bannerUnitId: effectiveBannerUnit } : {}),
        ...(isValidAdMobUnitId(remoteAndroidUnits.interstitial)
          ? { interstitialUnitId: remoteAndroidUnits.interstitial }
          : {}),
        ...(effectiveRewardedUnit ? { rewardedUnitId: effectiveRewardedUnit } : {}),
        ...(effectiveRewardedInterUnit ? { rewardedInterstitialUnitId: effectiveRewardedInterUnit } : {}),
        ...(isValidAdMobUnitId(remoteAndroidUnits.appOpen) ? { appOpenUnitId: remoteAndroidUnits.appOpen } : {}),
        ...(isValidAdMobUnitId(remoteAndroidUnits.native1) ? { native1UnitId: remoteAndroidUnits.native1 } : {}),
        ...(isValidAdMobUnitId(remoteAndroidUnits.native2) ? { native2UnitId: remoteAndroidUnits.native2 } : {}),
        ...(isValidAdMobUnitId(remoteAndroidUnits.native3) ? { native3UnitId: remoteAndroidUnits.native3 } : {}),
        ...(mediatedUnits.mediumRectangleUnitId
          ? { mediumRectangleUnitId: mediatedUnits.mediumRectangleUnitId }
          : {}),
        ...(mediatedUnits.nativeBannerUnitId
          ? { nativeBannerUnitId: mediatedUnits.nativeBannerUnitId }
          : {}),
      });

      if (yandexAdsService.isSupportedNative()) {
        void yandexAdsService.plugin
          .initialize({
            testMode: Boolean(forceTest),
            ownershipVerified: remoteYandexVerified,
            yandexEnabled: this.remoteYandexEnabled,
            nonPersonalizedOnly,
            isLightTheme,
            adsAllowed: adsAllowed && !this.adFreeEntitled,
            language: this.currentLanguage,
            premiumAdFree: this.adFreeEntitled,
            interstitialCooldownSec,
            interstitialMaxPerSession,
            appOpenCooldownSec,
            rewardedGraceSec,
            appId: remoteYandexAppId,
            ...(isValidYandexProductionUnitId(remoteYandexUnits.banner)
              ? { bannerUnitId: remoteYandexUnits.banner }
              : {}),
            ...(isValidYandexProductionUnitId(remoteYandexUnits.native)
              ? { nativeUnitId: remoteYandexUnits.native }
              : {}),
            ...(isValidYandexProductionUnitId(remoteYandexUnits.interstitial)
              ? { interstitialUnitId: remoteYandexUnits.interstitial }
              : {}),
            ...(isValidYandexProductionUnitId(remoteYandexUnits.rewarded)
              ? { rewardedUnitId: remoteYandexUnits.rewarded }
              : {}),
            ...(isValidYandexProductionUnitId(remoteYandexUnits.appOpen)
              ? { appOpenUnitId: remoteYandexUnits.appOpen }
              : {}),
          })
          .catch(() => undefined);
      }
      if (!META_AUDIENCE_NETWORK_ENABLED) {
        void GoldPriceAdMob.setMetaAdsEnabled({ enabled: false }).catch(() => undefined);
      }
      // Native initialize() resolves early at 6s with { initialized: true, sdkReady: false }
      // on slower cold starts while MobileAds finishes initializing all 4 mediation adapters off-thread.
      // Using `||` prevents permanently locking out Interstitial/Rewarded/slot sync for the whole session.
      this.initialized = Boolean(res?.initialized || res?.sdkReady);
      if (this.initialized && res?.sdkReady === false) {
        setTimeout(() => {
          this.scheduleSlotSync();
        }, 4500);
      }
      this.supportsSlotKeys = Boolean(res?.supportsSlotKeys);
      this.supportsMultiNativeSlots = Boolean((res as any)?.supportsMultiNativeSlots || (res?.pluginApiVersion && res.pluginApiVersion >= 3));
      this.isTestAdsRuntime = Boolean(res?.isTestAds);
      this.hasDedicatedMrecUnit = Boolean(res?.hasDedicatedMediumRectangleUnit);
      this.hasDedicatedNativeBannerUnit = Boolean(res?.hasDedicatedNativeBannerUnit);
      this.syncDynamicSlotSizing();
      this.notify();
      this.scheduleSlotSync();
      this.scheduleEngagedFullScreenPreloads();
    } catch {
      this.initStarted = false;
    }
  }

  private markBannerSlotFailed(slotKey?: string): void {
    this.slotFillStatusByKind.banner = 'failed';
    const expireAt = Date.now() + ADMOB_PACING.SLOT_FAILURE_BACKOFF_MS;
    if (slotKey) {
      const loadKey = String(slotKey);
      this.failedSlotKeys.add(loadKey);
      this.failedSlotBackoffUntilByKey.set(loadKey, expireAt);
    }
    if (this.activeWinnerSlotKeyByKind.banner) {
      this.failedSlotKeys.add(this.activeWinnerSlotKeyByKind.banner);
      this.failedSlotBackoffUntilByKey.set(this.activeWinnerSlotKeyByKind.banner, expireAt);
    }
    this.slotRenderedHeightByKind.banner = null;
    this.notify();
    this.scheduleSlotSync();
  }

  /**
   * Smart Engaged Preload (22s Interstitial / 25s RewardedInterstitial):
   * Avoids wasting auction requests on short <22s bounce sessions to maximize AdMob Show Rate.
   */
  private scheduleEngagedFullScreenPreloads(): void {
    if (this.engagedPreloadScheduled || typeof window === 'undefined' || this.adFreeEntitled) return;
    this.engagedPreloadScheduled = true;

    const interDelay = computeEngagedFullScreenPreloadDelayMs(this.sessionStartMs, Date.now(), 'interstitial');
    window.setTimeout(() => {
      if (!this.adFreeEntitled) {
        void this.preloadInterstitialIfEligible();
        if (this.activeMobileOrchestrator !== 'admob' && this.remoteYandexEnabled && yandexAdsService.isSupportedNative()) {
          void yandexAdsService.plugin.preloadInterstitial().catch(() => undefined);
        }
      }
    }, interDelay);

    const rwdInterDelay = computeEngagedFullScreenPreloadDelayMs(
      this.sessionStartMs,
      Date.now(),
      'rewarded_interstitial'
    );
    window.setTimeout(() => {
      if (!this.adFreeEntitled && this.remoteFormatsEnabled.rewardedInterstitial !== false) {
        void this.preloadRewardedInterstitial();
      }
    }, rwdInterDelay);
  }

  public async setMetaAdsEnabled(enabled: boolean): Promise<GoldPriceAdMobDiagnostics | null> {
    if (!this.isSupportedNative()) return null;
    try {
      const effectiveEnabled = Boolean(enabled) && META_AUDIENCE_NETWORK_ENABLED;
      const res = await GoldPriceAdMob.setMetaAdsEnabled({ enabled: effectiveEnabled });
      this.notify();
      return res;
    } catch {
      return null;
    }
  }

  public getSlotVisualState(
    kind: AdMobSlotKind,
    slotKey?: string
  ): {
    status: 'idle' | 'loaded' | 'failed';
    renderedHeightDp: number | null;
  } {
    const now = Date.now();
    if (kind === 'native' && this.supportsMultiNativeSlots && slotKey) {
      const multiKey = `${this.getCurrentRouteKey()}|${slotKey}`;
      const backoff = this.failedSlotBackoffUntilByKey.get(multiKey) || 0;
      if (backoff > now) {
        return { status: 'failed', renderedHeightDp: null };
      }
      if (backoff > 0 && backoff <= now) {
        this.failedSlotBackoffUntilByKey.delete(multiKey);
        this.failedSlotKeys.delete(multiKey);
        this.multiNativeStates.delete(multiKey);
      }
      const st = this.multiNativeStates.get(multiKey);
      return st ? { ...st } : { status: 'idle', renderedHeightDp: null };
    }
    if (slotKey) {
      const slotBackoffUntil = this.failedSlotBackoffUntilByKey.get(slotKey) || 0;
      if (slotBackoffUntil > now) {
        return { status: 'failed', renderedHeightDp: null };
      }
      if (slotBackoffUntil > 0 && slotBackoffUntil <= now) {
        this.failedSlotBackoffUntilByKey.delete(slotKey);
        this.failedSlotKeys.delete(slotKey);
      }
      // Compare against activeWinnerSlotKeyByKind (NOT internal slotId!) so winning slots render and losing slots stay idle
      if (this.activeWinnerSlotKeyByKind[kind] !== slotKey) {
        return { status: 'idle', renderedHeightDp: null };
      }
    }
    const activeLoadKey = this.activeLoadKeyByKind[kind];
    if (activeLoadKey) {
      const loadKeyBackoffUntil = this.failedSlotBackoffUntilByKey.get(activeLoadKey) || 0;
      if (loadKeyBackoffUntil > now) {
        return { status: 'failed', renderedHeightDp: null };
      }
    }
    return {
      status: this.slotFillStatusByKind[kind],
      renderedHeightDp: this.slotRenderedHeightByKind[kind],
    };
  }

  private hasAnyActiveOverlay(): boolean {
    return this.externalOverlayTokens.size > 0 || this.domOverlayDetected || this.imeKeyboardOpen;
  }

  private refreshDomOverlayDetection(): void {
    if (typeof document === 'undefined') return;
    const found = Boolean(
      document.querySelector('[role="dialog"], [aria-modal="true"], [data-gp-overlay="true"]')
    );
    if (found !== this.domOverlayDetected) {
      this.domOverlayDetected = found;
      if (this.lastRouteGuardInput) {
        this.syncEnvironmentState({
          ...this.lastRouteGuardInput,
          isLightTheme: this.currentIsLight,
        });
      }
    }
  }

  private syncDynamicSlotSizing(): void {
    this.registeredSlots.forEach((slot) => {
      this.applySlotElementSizing(slot);
    });
  }

  private applySlotElementSizing(slot: InternalSlotEntry): void {
    if (!slot.element) return;
    if (slot.kind === 'banner') {
      const mrecActive =
        slot.variant === 'medium_rectangle' &&
        (this.isTestAdsRuntime || this.hasDedicatedMrecUnit) &&
        (typeof window === 'undefined' || window.innerWidth >= 320);
      const measured = this.slotRenderedHeightByKind.banner;
      const defaultH = mrecActive ? 254 : 68;
      const targetHeight = `${measured && measured >= 44 ? Math.max(measured + 4, mrecActive ? 250 : 54) : defaultH}px`;
      const targetMaxWidth = mrecActive ? '336px' : '100%';
      if (slot.element.style.height !== targetHeight) {
        slot.element.style.height = targetHeight;
      }
      if (slot.element.style.maxWidth !== targetMaxWidth) {
        slot.element.style.maxWidth = targetMaxWidth;
      }
    } else if (slot.kind === 'native') {
      const compactActive =
        slot.variant === 'native_banner' && (this.supportsMultiNativeSlots || (this.hasDedicatedNativeBannerUnit && !this.isTestAdsRuntime));
      const multiKey = `${slot.routeKey}|${slot.slotKey}`;
      const multiState = this.supportsMultiNativeSlots ? this.multiNativeStates.get(multiKey) : undefined;
      const isFilledNow = this.supportsMultiNativeSlots
        ? multiState?.status === 'loaded'
        : this.slotFillStatusByKind.native === 'loaded';
      const measured = this.supportsMultiNativeSlots
        ? multiState?.renderedHeightDp ?? null
        : this.slotRenderedHeightByKind.native;
      const defaultH = compactActive ? 144 : 248;
      // Zero blank gap when idle/unloaded (matches iOS 100%): expand DOM slot height ONLY when filled!
      const targetHeight = isFilledNow ? `${measured && measured >= 80 ? measured : defaultH}px` : '0px';
      if (slot.element.style.height !== targetHeight) {
        slot.element.style.height = targetHeight;
      }
    }
  }

  public setLanguage(lang: 'ar' | 'en'): void {
    const normalized: 'ar' | 'en' = lang === 'ar' ? 'ar' : 'en';
    if (this.currentLanguage === normalized) return;
    this.currentLanguage = normalized;
    if (this.isSupportedNative() && this.lastRouteGuardInput) {
      this.syncEnvironmentState({
        ...this.lastRouteGuardInput,
        isLightTheme: this.currentIsLight,
        language: normalized,
      });
    }
    this.scheduleSlotSync();
  }

  public getCurrentRouteKey(): string {
    if (typeof window !== 'undefined' && window.location?.pathname) {
      return normalizeAdRouteKey(window.location.pathname);
    }
    return this.activeRouteKey;
  }

  public supportsSlotKeyReload(): boolean {
    return this.supportsSlotKeys;
  }

  private ensureSlotObserversBound(): void {
    if (this.slotObserversBound || typeof window === 'undefined') return;
    this.slotObserversBound = true;
    const onResize = () => {
      this.lastSentByKind = { banner: null, native: null };
      this.scheduleSlotSync();
    };
    const onScroll = () => {
      if (this.scrollSyncTimer === null) {
        this.scrollSyncTimer = window.setTimeout(() => {
          this.scrollSyncTimer = null;
          this.scheduleSlotSync();
        }, 160);
      }
      // Post-scroll settle sync guarantees zero drift after fling decelerates
      if (this.scrollSettleTimer !== null) {
        window.clearTimeout(this.scrollSettleTimer);
      }
      this.scrollSettleTimer = window.setTimeout(() => {
        this.scrollSettleTimer = null;
        this.scheduleSlotSync();
      }, 240);
    };
    const onRouteChange = () => {
      this.activeRouteKey = this.getCurrentRouteKey();
      this.lastSentByKind = { banner: null, native: null };
      this.lastMultiNativeSig = '';
      const preservePinnedBanner = shouldPreservePinnedBannerFillOnRouteChange(
        this.activeLoadKeyByKind.banner,
        this.slotFillStatusByKind.banner
      );
      this.slotFillStatusByKind = {
        banner: preservePinnedBanner ? 'loaded' : 'idle',
        native: 'idle',
      };
      this.slotRenderedHeightByKind = {
        banner: preservePinnedBanner ? this.slotRenderedHeightByKind.banner : null,
        native: null,
      };
      this.failedSlotKeys.clear();
      this.refreshDomOverlayDetection();
      this.scheduleSlotSync();
    };
    window.addEventListener('online', () => {
      this.isOnline = true;
      if (this.deferredOnlineInit && !this.initStarted) {
        void this.initializeIfSupported(this.currentIsLight, this.currentAllowed);
      }
      if (this.pendingRewardSession) {
        void this.retryPendingRewardVerification();
      }
      this.scheduleSlotSync();
    });
    window.addEventListener('offline', () => {
      this.isOnline = false;
    });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        this.isDocumentHidden = Boolean(document.hidden);
        if (!this.isDocumentHidden) {
          this.scheduleSlotSync();
        }
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onResize, { passive: true });
    window.addEventListener('goldprice:route', onRouteChange);
    window.addEventListener('popstate', onRouteChange);

    // Detect IME / virtual keyboard resize via visualViewport so native ads hide behind keyboard
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => {
        const vv = window.visualViewport;
        if (!vv) return;
        const heightShrink = window.innerHeight - vv.height;
        const nextIme = heightShrink > 130;
        if (nextIme !== this.imeKeyboardOpen) {
          this.imeKeyboardOpen = nextIme;
          if (this.lastRouteGuardInput) {
            this.syncEnvironmentState({
              ...this.lastRouteGuardInput,
              isLightTheme: this.currentIsLight,
            });
          }
        }
        this.scheduleSlotSync();
      });
    }

    // Automatically hide native ad overlays whenever any modal, drawer, or floating dropdown mounts in DOM
    if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && document.body) {
      let overlayCheckTimer: number | null = null;
      const mo = new MutationObserver(() => {
        if (overlayCheckTimer !== null) return;
        overlayCheckTimer = window.setTimeout(() => {
          overlayCheckTimer = null;
          this.refreshDomOverlayDetection();
        }, 150);
      });
      mo.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['role', 'aria-modal', 'data-gp-overlay'],
      });
      this.refreshDomOverlayDetection();
    }

    // Sync after async web fonts settle or document height changes (prevents layout-shift overlap)
    if (typeof document !== 'undefined') {
      if ((document as any).fonts?.ready) {
        void (document as any).fonts.ready.then(() => this.scheduleSlotSync()).catch(() => undefined);
      }
      if (typeof ResizeObserver !== 'undefined' && document.body) {
        const bodyRo = new ResizeObserver(() => this.scheduleSlotSync());
        bodyRo.observe(document.body);
      }
    }
  }

  public registerSlot(entry: {
    slotKey: string;
    kind: AdMobSlotKind;
    variant?: AdMobBannerVariant | AdMobNativeVariant;
    routeKey?: string;
    priority?: number;
    viewportMode?: AdMobViewportMode;
    pinnedBottom?: boolean;
    element: HTMLElement;
  }): () => void {
    this.ensureSlotObserversBound();
    const slotId = `slot_${++this.slotIdCounter}`;
    const resolvedRouteKey = entry.routeKey
      ? normalizeAdRouteKey(entry.routeKey)
      : this.getCurrentRouteKey();

    const slotEntry: InternalSlotEntry = {
      slotId,
      slotKey: entry.slotKey,
      kind: entry.kind,
      variant: entry.variant,
      routeKey: resolvedRouteKey,
      priority: Number.isFinite(entry.priority) ? Number(entry.priority) : 0,
      viewportMode: entry.viewportMode || 'mobile',
      pinnedBottom: Boolean(entry.pinnedBottom),
      element: entry.element,
    };
    this.applySlotElementSizing(slotEntry);
    this.registeredSlots.set(slotId, slotEntry);
    this.scheduleSlotSync();

    return () => {
      this.registeredSlots.delete(slotId);
      if (this.activeWinnerByKind[entry.kind] === slotId) {
        this.activeWinnerByKind[entry.kind] = null;
        this.activeWinnerSlotKeyByKind[entry.kind] = null;
      }
      this.scheduleSlotSync();
    };
  }

  public scheduleSlotSync(): void {
    if (typeof window === 'undefined') return;
    if (this.slotSyncRaf !== null) return;
    this.slotSyncRaf = window.requestAnimationFrame(() => {
      this.slotSyncRaf = null;
      this.evaluateSlotsNow();
    });
  }

  private evaluateSlotsNow(): void {
    if (!this.isSupportedNative() || typeof window === 'undefined') return;
    if (this.isDocumentHidden) return;

    this.activeRouteKey = this.getCurrentRouteKey();
    const viewportWidth = window.innerWidth || 360;
    const viewportHeight = window.innerHeight || 800;
    const isDesktopViewport = viewportWidth >= 1024;
    const nowMs = Date.now();

    const connectedSlots: InternalSlotEntry[] = [];
    this.registeredSlots.forEach((slot) => {
      if (!slot.element.isConnected) return;
      const backoffUntil = this.failedSlotBackoffUntilByKey.get(slot.slotKey) || 0;
      if (backoffUntil > nowMs) return;
      if (backoffUntil > 0 && backoffUntil <= nowMs) {
        this.failedSlotBackoffUntilByKey.delete(slot.slotKey);
        this.failedSlotKeys.delete(slot.slotKey);
      }
      connectedSlots.push(slot);
    });

    // READ PHASE FIRST (all getBoundingClientRect calls batched before any DOM style writes to prevent layout thrashing)
    const measuredRects = connectedSlots.map((slot) => slot.element.getBoundingClientRect());
    const { topClipDp, bottomClipDp } = measureViewportClipInsets();

    // WRITE PHASE AFTER READS (apply slot sizing only if dimensions actually differ)
    for (let i = 0; i < connectedSlots.length; i++) {
      this.applySlotElementSizing(connectedSlots[i]);
    }

    const candidates: RegisteredSlotCandidate[] = [];
    const mrecSupportedNow = this.isTestAdsRuntime || this.hasDedicatedMrecUnit;
    for (let i = 0; i < connectedSlots.length; i++) {
      const slot = connectedSlots[i];
      const domRect = measuredRects[i];
      const effectiveVariant =
        slot.kind === 'banner' && slot.variant === 'medium_rectangle' && !mrecSupportedNow
          ? 'banner'
          : slot.variant;
      candidates.push({
        slotId: slot.slotId,
        slotKey: slot.slotKey,
        kind: slot.kind,
        variant: effectiveVariant,
        routeKey: slot.routeKey,
        priority: slot.priority,
        viewportMode: slot.viewportMode,
        pinnedBottom: Boolean(slot.pinnedBottom),
        rect: {
          left: domRect.left,
          top: domRect.top,
          width: domRect.width,
          height: domRect.height,
        },
      });
    }

    const scrollY = typeof window.scrollY === 'number' ? window.scrollY : 0;
    const scrollX = typeof window.scrollX === 'number' ? window.scrollX : 0;
    // Tight near-viewport threshold (<= 160px) so distant below-the-fold slots NEVER fire wasted ad requests!
    const maxViewportDistancePx = Math.min(
      ADMOB_PACING.IN_FLOW_MAX_VIEWPORT_DISTANCE_PX,
      Math.round(viewportHeight * 0.2)
    );

    const nativeAllowedNow =
      this.currentAllowed && this.remoteAdMobEnabled && this.remoteFormatsEnabled.native !== false;
    const bannerAllowedNow =
      this.currentAllowed && this.remoteAdMobEnabled && this.remoteFormatsEnabled.banner !== false;

    // Multi-slot Native Advanced mode (2 to 3 simultaneous Native Ad cards per page) + Concurrent StickyBottomAdBar
    if (this.supportsMultiNativeSlots) {
      const pinnedBannerWinner = selectActiveAdSlot(candidates, {
        kind: 'banner',
        activeRouteKey: this.activeRouteKey,
        isDesktopViewport,
        viewportWidth,
        viewportHeight,
        adsAllowed: bannerAllowedNow || (this.currentAllowed && this.remoteYandexEnabled),
        currentWinnerId: this.activeWinnerByKind.banner,
        maxViewportDistancePx,
      });

      if (pinnedBannerWinner) {
        this.activeWinnerByKind.banner = pinnedBannerWinner.slotId;
        this.activeWinnerSlotKeyByKind.banner = pinnedBannerWinner.slotKey;
        const bVariant: AdMobBannerVariant =
          pinnedBannerWinner.variant === 'medium_rectangle' ? 'medium_rectangle' : 'banner';
        const loadKey = pinnedBannerWinner.pinnedBottom
          ? `global:pinned|banner:${bVariant}|${this.currentLanguage}`
          : `${this.activeRouteKey}|banner:${bVariant}|flow|${this.currentLanguage}`;
        this.activeLoadKeyByKind.banner = loadKey;
        const docLeftDp = Math.round(pinnedBannerWinner.rect.left + scrollX);
        const docTopDp = Math.round(pinnedBannerWinner.rect.top + scrollY);
        const sigB = `${loadKey}|${Math.round(pinnedBannerWinner.rect.left)}|${Math.round(
          pinnedBannerWinner.rect.top
        )}|${Math.round(pinnedBannerWinner.rect.width)}|${topClipDp}|${bottomClipDp}`;
        if (this.lastSentByKind.banner !== sigB && this.isOnline) {
          this.lastSentByKind.banner = sigB;
          void this.updateBannerBounds(
            {
              left: pinnedBannerWinner.rect.left,
              top: pinnedBannerWinner.rect.top,
              width: Math.max(320, pinnedBannerWinner.rect.width),
              height: Math.max(54, pinnedBannerWinner.rect.height),
            },
            loadKey,
            bVariant,
            docLeftDp,
            docTopDp,
            Boolean(pinnedBannerWinner.pinnedBottom)
          );
        }
      } else if (this.lastSentByKind.banner !== 'hidden') {
        this.activeWinnerByKind.banner = null;
        this.activeWinnerSlotKeyByKind.banner = null;
        this.activeLoadKeyByKind.banner = null;
        this.lastSentByKind.banner = 'hidden';
        void this.hideBanner();
      }

      if (!nativeAllowedNow || !this.isOnline) {
        if (this.lastMultiNativeSig !== 'hidden') {
          this.lastMultiNativeSig = 'hidden';
          void GoldPriceAdMob.syncNativeSlots({
            adsAllowed: false,
            isLightTheme: this.currentIsLight,
            language: this.currentLanguage,
            viewportWidthDp: Math.round(viewportWidth),
            topClipDp,
            bottomClipDp,
            slots: [],
          }).catch(() => undefined);
        }
        return;
      }

      const eligibleNativeSlots = candidates
        .filter((c) => {
          if (c.kind !== 'native' || c.routeKey !== this.activeRouteKey) return false;
          if (c.rect.width < 180) return false;
          const multiKey = `${this.activeRouteKey}|${c.slotKey}`;
          const backoff = this.failedSlotBackoffUntilByKey.get(multiKey) || 0;
          return backoff <= nowMs;
        })
        .sort((a, b) => a.rect.top + scrollY - (b.rect.top + scrollY));

      const uniqueTopThree: RegisteredSlotCandidate[] = [];
      const seenKeys = new Set<string>();
      for (const cand of eligibleNativeSlots) {
        if (seenKeys.has(cand.slotKey)) continue;
        seenKeys.add(cand.slotKey);
        uniqueTopThree.push(cand);
        if (uniqueTopThree.length >= 3) break;
      }

      const payloadSlots = uniqueTopThree.map((s, idx) => {
        const nVariant: AdMobNativeVariant = s.variant === 'native_banner' ? 'native_banner' : 'native';
        const fallbackH = nVariant === 'native_banner' ? 144 : 246;
        return {
          slotKey: `${this.activeRouteKey}|${s.slotKey}`,
          unitIndex: idx,
          variant: nVariant,
          viewportLeftDp: Math.round(s.rect.left),
          viewportTopDp: Math.round(s.rect.top),
          widthDp: Math.round(s.rect.width),
          heightDp: Math.round(s.rect.height >= 80 ? s.rect.height : fallbackH),
        };
      });

      const sig = `${this.activeRouteKey}|${this.currentIsLight ? 'L' : 'D'}|${this.currentLanguage}|${Math.round(
        viewportWidth
      )}|${topClipDp}|${bottomClipDp}|${Math.round(scrollY)}|${payloadSlots
        .map((p) => `${p.slotKey}:${p.viewportLeftDp}:${p.viewportTopDp}:${p.widthDp}:${p.heightDp}`)
        .join(';')}`;

      if (this.lastMultiNativeSig !== sig) {
        this.lastMultiNativeSig = sig;
        void GoldPriceAdMob.syncNativeSlots({
          adsAllowed: true,
          isLightTheme: this.currentIsLight,
          language: this.currentLanguage,
          viewportWidthDp: Math.round(viewportWidth),
          topClipDp,
          bottomClipDp,
          slots: payloadSlots,
        }).catch(() => undefined);
      }
      return;
    }

    // Select Native first (higher priority in-flow card), then Banner with vertical separation guard
    const nativeWinner = selectActiveAdSlot(candidates, {
      kind: 'native',
      activeRouteKey: this.activeRouteKey,
      isDesktopViewport,
      viewportWidth,
      viewportHeight,
      adsAllowed: nativeAllowedNow,
      currentWinnerId: this.activeWinnerByKind.native,
      maxViewportDistancePx,
    });

    const bannerWinner = selectActiveAdSlot(candidates, {
      kind: 'banner',
      activeRouteKey: this.activeRouteKey,
      isDesktopViewport,
      viewportWidth,
      viewportHeight,
      adsAllowed: bannerAllowedNow,
      currentWinnerId: this.activeWinnerByKind.banner,
      maxViewportDistancePx,
      otherActiveSlotRect: nativeWinner ? nativeWinner.rect : null,
      minSeparationFromOtherKindPx: Math.round(viewportHeight * 0.75),
    });

    const prevBannerWinner = this.activeWinnerByKind.banner;
    const prevNativeWinner = this.activeWinnerByKind.native;

    if (bannerWinner) {
      this.activeWinnerByKind.banner = bannerWinner.slotId;
      this.activeWinnerSlotKeyByKind.banner = bannerWinner.slotKey;
      const bVariant: AdMobBannerVariant =
        bannerWinner.variant === 'medium_rectangle' ? 'medium_rectangle' : 'banner';
      // Keep a stable loadKey across eligible routes for pinnedBottom so Android native AdView is reused instead of destroyed/recreated on every tap!
      const loadKey = bannerWinner.pinnedBottom
        ? `global:pinned|banner:${bVariant}|${this.currentLanguage}`
        : `${this.activeRouteKey}|banner:${bVariant}|flow|${this.currentLanguage}`;
      this.activeLoadKeyByKind.banner = loadKey;
      const docLeftDp = Math.round(bannerWinner.rect.left + scrollX);
      const docTopDp = Math.round(bannerWinner.rect.top + scrollY);
      const sig = bannerWinner.pinnedBottom
        ? `${loadKey}|${Math.round(bannerWinner.rect.left)}|${Math.round(bannerWinner.rect.top)}|${Math.round(bannerWinner.rect.width)}|${Math.round(bannerWinner.rect.height)}|${topClipDp}|${bottomClipDp}`
        : `${loadKey}|${docLeftDp}|${docTopDp}|${Math.round(bannerWinner.rect.width)}|${Math.round(bannerWinner.rect.height)}|${topClipDp}|${bottomClipDp}`;
      if (this.lastSentByKind.banner !== sig && this.isOnline) {
        this.lastSentByKind.banner = sig;
        void this.updateBannerBounds(
          bannerWinner.rect as DOMRect,
          loadKey,
          bVariant,
          docLeftDp,
          docTopDp,
          Boolean(bannerWinner.pinnedBottom)
        );
      }
    } else if (this.lastSentByKind.banner !== 'hidden') {
      this.activeWinnerByKind.banner = null;
      this.activeWinnerSlotKeyByKind.banner = null;
      this.activeLoadKeyByKind.banner = null;
      this.lastSentByKind.banner = 'hidden';
      void this.hideBanner();
    } else {
      this.activeWinnerByKind.banner = null;
      this.activeWinnerSlotKeyByKind.banner = null;
      this.activeLoadKeyByKind.banner = null;
    }

    if (nativeWinner) {
      this.activeWinnerByKind.native = nativeWinner.slotId;
      this.activeWinnerSlotKeyByKind.native = nativeWinner.slotKey;
      const nVariant: AdMobNativeVariant =
        nativeWinner.variant === 'native_banner' ? 'native_banner' : 'native';
      // Normalize loadKey when both native_banner and native share PROD_NATIVE_UNIT_ID so scrolling never destroys/reloads!
      const loadKey = normalizeEffectiveNativeLoadKey({
        activeRouteKey: this.activeRouteKey,
        requestedVariant: nVariant,
        hasDedicatedNativeBannerUnit: this.hasDedicatedNativeBannerUnit,
        isTestAdsRuntime: this.isTestAdsRuntime,
        language: this.currentLanguage,
      });
      this.activeLoadKeyByKind.native = loadKey;
      const docLeftDp = Math.round(nativeWinner.rect.left + scrollX);
      const docTopDp = Math.round(nativeWinner.rect.top + scrollY);
      const sig = `${loadKey}|${docLeftDp}|${docTopDp}|${Math.round(nativeWinner.rect.width)}|${Math.round(
        nativeWinner.rect.height
      )}|${topClipDp}|${bottomClipDp}`;
      if (this.lastSentByKind.native !== sig && this.isOnline) {
        this.lastSentByKind.native = sig;
        void this.updateNativeBounds(nativeWinner.rect as DOMRect, loadKey, nVariant, docLeftDp, docTopDp);
      }
    } else if (this.lastSentByKind.native !== 'hidden') {
      this.activeWinnerByKind.native = null;
      this.activeWinnerSlotKeyByKind.native = null;
      this.activeLoadKeyByKind.native = null;
      this.lastSentByKind.native = 'hidden';
      void this.hideNative();
    } else {
      this.activeWinnerByKind.native = null;
      this.activeWinnerSlotKeyByKind.native = null;
      this.activeLoadKeyByKind.native = null;
    }

    if (prevBannerWinner !== this.activeWinnerByKind.banner || prevNativeWinner !== this.activeWinnerByKind.native) {
      this.notify();
    }
  }

  public syncEnvironmentState(
    input: Omit<AdmobRouteGuardInput, 'isAnalysisInProgress'> & {
      isLightTheme: boolean;
      language?: 'ar' | 'en';
    }
  ): void {
    this.lastRouteGuardInput = {
      routeType: input.routeType,
      legalSlug: input.legalSlug,
      saghaSection: input.saghaSection,
      hasActiveOverlayOrModal: input.hasActiveOverlayOrModal,
      isPaymentInProgress: input.isPaymentInProgress,
    };
    this.currentRouteType = input.routeType;
    this.currentIsLight = input.isLightTheme;
    const nextRouteKey = this.getCurrentRouteKey();
    const routeChanged = nextRouteKey !== this.activeRouteKey;
    if (input.language) {
      this.currentLanguage = input.language === 'ar' ? 'ar' : 'en';
    }
    this.activeRouteKey = nextRouteKey;

    const nextRouteBaseAllowed =
      !this.adFreeEntitled &&
      isAdmobRouteAndStateAllowed({
        ...this.lastRouteGuardInput,
        hasActiveOverlayOrModal: Boolean(this.lastRouteGuardInput.hasActiveOverlayOrModal) || this.externalOverlayTokens.size > 0,
        isAnalysisInProgress: this.analysisInProgress,
      });
    const nextAllowed =
      nextRouteBaseAllowed && !this.hasAnyActiveOverlay();
    const changed = nextAllowed !== this.currentAllowed || nextRouteBaseAllowed !== this.routeBaseAllowed;
    this.routeBaseAllowed = nextRouteBaseAllowed;
    this.currentAllowed = nextAllowed;

    if (changed || routeChanged) {
      this.lastSentByKind = { banner: null, native: null };
    }

    if (this.isSupportedNative()) {
      if (!this.initStarted) {
        const initTheme = input.isLightTheme;
        const initAllowed = nextAllowed;
        const scheduleInit = () => {
          setTimeout(() => {
            if (!this.initStarted) {
              void this.initializeIfSupported(initTheme, this.currentAllowed ?? initAllowed);
            }
          }, 300);
        };
        if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
          window.requestAnimationFrame(scheduleInit);
        } else {
          scheduleInit();
        }
      }
      const { topClipDp, bottomClipDp } = measureViewportClipInsets();
      void GoldPriceAdMob.setRouteAndOverlayState({
        adsAllowed: nextAllowed,
        isLightTheme: input.isLightTheme,
        topClipDp,
        bottomClipDp,
        language: this.currentLanguage,
      }).catch(() => undefined);
    }

    this.scheduleSlotSync();
    if (changed) this.notify();
  }

  public setAnalysisInProgress(busy: boolean): void {
    this.analysisInProgress = busy;
    if (this.lastRouteGuardInput) {
      this.syncEnvironmentState({
        ...this.lastRouteGuardInput,
        isLightTheme: this.currentIsLight,
      });
    }
  }

  public acquireOverlaySuppression(token: string): void {
    const key = token || 'external';
    if (this.externalOverlayTokens.has(key)) return;
    this.externalOverlayTokens.add(key);
    if (this.lastRouteGuardInput) {
      this.syncEnvironmentState({
        ...this.lastRouteGuardInput,
        isLightTheme: this.currentIsLight,
      });
    }
  }

  public releaseOverlaySuppression(token: string): void {
    const key = token || 'external';
    if (!this.externalOverlayTokens.delete(key)) return;
    if (this.lastRouteGuardInput) {
      this.syncEnvironmentState({
        ...this.lastRouteGuardInput,
        isLightTheme: this.currentIsLight,
      });
    }
  }

  public setExternalOverlayOpen(open: boolean, token = 'legacy_external'): void {
    if (open) {
      this.acquireOverlaySuppression(token);
    } else {
      this.releaseOverlaySuppression(token);
    }
  }

  public async updateBannerBounds(
    rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
    slotKey?: string,
    variant: AdMobBannerVariant = 'banner',
    docLeftDp?: number,
    docTopDp?: number,
    pinnedBottom = false
  ): Promise<void> {
    if (!this.isSupportedNative() || !this.currentAllowed) return;
    const minWidth = variant === 'medium_rectangle' ? 280 : 200;
    const minHeight = variant === 'medium_rectangle' ? 240 : 40;
    if (rect.width < minWidth || rect.height < minHeight) return;
    const { topClipDp, bottomClipDp } = measureViewportClipInsets();
    const resolvedDocLeft =
      typeof docLeftDp === 'number'
        ? docLeftDp
        : Math.round(rect.left + (typeof window !== 'undefined' ? window.scrollX || 0 : 0));
    const resolvedDocTop =
      typeof docTopDp === 'number'
        ? docTopDp
        : Math.round(rect.top + (typeof window !== 'undefined' ? window.scrollY || 0 : 0));
    const payload = {
      viewportLeftDp: Math.round(rect.left),
      viewportTopDp: Math.round(rect.top),
      docLeftDp: resolvedDocLeft,
      docTopDp: resolvedDocTop,
      widthDp: Math.round(rect.width),
      heightDp: Math.round(rect.height),
      topClipDp,
      bottomClipDp,
      variant,
      pinnedBottom,
      ...(slotKey ? { slotKey } : {}),
    };
    this.lastBannerBoundsForFallback = payload;
    if (this.activeMobileOrchestrator === 'yandex' && this.remoteYandexEnabled && yandexAdsService.isSupportedNative()) {
      await yandexAdsService.plugin.updateBannerSlot(payload).catch(() => undefined);
      return;
    }
    if (this.yandexBannerFallbackActive && yandexAdsService.isSupportedNative()) {
      await yandexAdsService.plugin.updateBannerSlot(payload).catch(() => undefined);
      return;
    }
    await GoldPriceAdMob.updateBannerSlot(payload).catch(() => undefined);
  }

  public async hideBanner(): Promise<void> {
    if (!this.isSupportedNative()) return;
    this.yandexBannerFallbackActive = false;
    if (yandexAdsService.isSupportedNative()) {
      void yandexAdsService.plugin.hideBannerSlot().catch(() => undefined);
    }
    await GoldPriceAdMob.hideBannerSlot().catch(() => undefined);
  }

  public async updateNativeBounds(
    rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
    slotKey?: string,
    variant: AdMobNativeVariant = 'native',
    docLeftDp?: number,
    docTopDp?: number
  ): Promise<void> {
    if (!this.isSupportedNative() || !this.currentAllowed) return;
    const minHeight = variant === 'native_banner' ? 76 : 170;
    if (rect.width < 200 || rect.height < minHeight) return;
    const { topClipDp, bottomClipDp } = measureViewportClipInsets();
    const resolvedDocLeft =
      typeof docLeftDp === 'number'
        ? docLeftDp
        : Math.round(rect.left + (typeof window !== 'undefined' ? window.scrollX || 0 : 0));
    const resolvedDocTop =
      typeof docTopDp === 'number'
        ? docTopDp
        : Math.round(rect.top + (typeof window !== 'undefined' ? window.scrollY || 0 : 0));
    await GoldPriceAdMob.updateNativeSlot({
      viewportLeftDp: Math.round(rect.left),
      viewportTopDp: Math.round(rect.top),
      docLeftDp: resolvedDocLeft,
      docTopDp: resolvedDocTop,
      widthDp: Math.round(rect.width),
      heightDp: Math.round(rect.height),
      topClipDp,
      bottomClipDp,
      variant,
      ...(slotKey ? { slotKey } : {}),
      language: this.currentLanguage,
    }).catch(() => undefined);
  }

  public async hideNative(): Promise<void> {
    if (!this.isSupportedNative()) return;
    await GoldPriceAdMob.hideNativeSlot().catch(() => undefined);
  }

  public async preloadInterstitialIfEligible(): Promise<boolean> {
    if (!this.isSupportedNative() || !this.initialized || !this.isOnline || this.isDocumentHidden) {
      return false;
    }
    if (
      this.adFreeEntitled ||
      !this.currentAllowed ||
      !this.remoteAdMobEnabled ||
      this.remoteFormatsEnabled.interstitial === false
    ) {
      return false;
    }
    if (this.rewardInFlight || this.fullScreenAdShowing || this.analysisInProgress) return false;
    if (this.interstitialCountSession >= this.effectiveInterstitialMaxPerSession) return false;
    const now = Date.now();
    if (
      this.lastRewardedCompletedAtMs > 0 &&
      now - this.lastRewardedCompletedAtMs <
        Math.max(0, this.effectiveRewardedGraceMs - 20_000)
    ) {
      return false;
    }
    const lastFullScreenMs = Math.max(this.lastInterstitialShownAtMs, this.lastDashboardInterstitialAtMs);
    if (
      lastFullScreenMs > 0 &&
      now - lastFullScreenMs <
        Math.max(0, this.effectiveInterstitialCooldownMs - ADMOB_PACING.INTERSTITIAL_PRELOAD_LEAD_WINDOW_MS)
    ) {
      return false;
    }
    try {
      const res = await GoldPriceAdMob.preloadInterstitial();
      return Boolean(res?.ready);
    } catch {
      return false;
    }
  }

  public async preloadRewardedIfEligible(): Promise<boolean> {
    if (!this.isSupportedNative() || !this.initialized || !this.isOnline || this.isDocumentHidden) {
      return false;
    }
    if (
      this.adFreeEntitled ||
      !this.currentAllowed ||
      !this.remoteAdMobEnabled ||
      this.remoteFormatsEnabled.rewarded === false
    ) {
      return false;
    }
    if (!authService.isLoggedIn() || this.rewardInFlight || this.fullScreenAdShowing) return false;
    if (!this.rewardStatus.canWatchNow) return false;
    try {
      const res = await GoldPriceAdMob.preloadRewarded();
      return Boolean(res?.ready);
    } catch {
      return false;
    }
  }

  public async preloadRewardedForAnalysis(): Promise<boolean> {
    if (!this.isSupportedNative() || !this.initialized || !this.isOnline || this.isDocumentHidden) {
      return false;
    }
    if (
      this.adFreeEntitled ||
      !this.currentAllowed ||
      !this.remoteAdMobEnabled ||
      this.remoteFormatsEnabled.rewarded === false
    ) {
      return false;
    }
    if (this.rewardInFlight || this.fullScreenAdShowing) return false;
    try {
      const res = await GoldPriceAdMob.preloadRewarded();
      return Boolean(res?.ready);
    } catch {
      return false;
    }
  }

  public async onNaturalTabTransition(
    fromTab: string,
    toTab: string,
    targetRouteType?: string
  ): Promise<boolean> {
    if (
      !this.isSupportedNative() ||
      !this.initialized ||
      !this.isOnline ||
      this.isDocumentHidden ||
      this.adFreeEntitled ||
      !this.remoteAdMobEnabled ||
      this.remoteFormatsEnabled.interstitial === false
    ) {
      return false;
    }
    if (this.rewardInFlight || this.fullScreenAdShowing || this.analysisInProgress) return false;
    if (typeof document !== 'undefined') {
      const active = document.activeElement as HTMLElement | null;
      const tag = active?.tagName?.toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active?.isContentEditable) {
        return false;
      }
    }
    const effectiveRouteType = targetRouteType || this.currentRouteType;
    const destinationAllowed = this.lastRouteGuardInput
      ? isAdmobRouteAndStateAllowed({
          ...this.lastRouteGuardInput,
          routeType: effectiveRouteType,
          hasActiveOverlayOrModal:
            this.lastRouteGuardInput.hasActiveOverlayOrModal || this.hasAnyActiveOverlay(),
          isAnalysisInProgress: this.analysisInProgress,
        })
      : this.currentAllowed;
    if (!destinationAllowed) return false;
    if (!isEligibleNaturalTransition(fromTab, toTab, effectiveRouteType)) return false;

    const now = Date.now();
    if (
      this.lastRewardedCompletedAtMs > 0 &&
      now - this.lastRewardedCompletedAtMs < this.effectiveRewardedGraceMs
    ) {
      return false;
    }

    this.eligibleTransitionCount += 1;
    const sessionAgeMs = now - this.sessionStartMs;
    const cooldownElapsedMs =
      this.lastInterstitialShownAtMs > 0 ? now - this.lastInterstitialShownAtMs : Number.MAX_SAFE_INTEGER;

    // Just-in-time preload ONLY when within 30s of cooldown expiration — eliminates wasted preloads during 180s AppOpen/Interstitial cooldown!
    if (
      this.interstitialCountSession < this.effectiveInterstitialMaxPerSession &&
      this.eligibleTransitionCount >= Math.max(1, ADMOB_PACING.INTERSTITIAL_MIN_TRANSITIONS - 1) &&
      sessionAgeMs >= Math.max(6_000, ADMOB_PACING.INTERSTITIAL_MIN_SESSION_AGE_MS - 8_000) &&
      cooldownElapsedMs >=
        Math.max(0, this.effectiveInterstitialCooldownMs - ADMOB_PACING.INTERSTITIAL_PRELOAD_LEAD_WINDOW_MS) &&
      (sessionAgeMs < ADMOB_PACING.INTERSTITIAL_MIN_SESSION_AGE_MS ||
        this.eligibleTransitionCount < ADMOB_PACING.INTERSTITIAL_MIN_TRANSITIONS ||
        cooldownElapsedMs < this.effectiveInterstitialCooldownMs)
    ) {
      void this.preloadInterstitialIfEligible();
    }

    if (sessionAgeMs < ADMOB_PACING.INTERSTITIAL_MIN_SESSION_AGE_MS) return false;
    if (this.eligibleTransitionCount < ADMOB_PACING.INTERSTITIAL_MIN_TRANSITIONS) return false;
    if (this.interstitialCountSession >= this.effectiveInterstitialMaxPerSession) return false;
    if (cooldownElapsedMs < this.effectiveInterstitialCooldownMs) return false;

    this.fullScreenAdShowing = true;
    try {
      if (this.remoteAdMobEnabled) {
        const res = await GoldPriceAdMob.showInterstitialIfReady();
        if (res?.shown) {
          this.lastInterstitialShownAtMs = Date.now();
          this.interstitialCountSession += 1;
          return true;
        }
      }
      if (
        this.activeMobileOrchestrator !== 'admob' &&
        this.remoteYandexEnabled &&
        yandexAdsService.isSupportedNative()
      ) {
        const yRes = await yandexAdsService.plugin.showInterstitialIfReady();
        if (yRes?.shown) {
          this.lastInterstitialShownAtMs = Date.now();
          this.interstitialCountSession += 1;
          return true;
        }
      }
    } catch {
      // ignore non-ready interstitial
    } finally {
      this.fullScreenAdShowing = false;
    }
    return false;
  }

  /**
   * Dedicated interstitial trigger for 1-tap navigation from the Android App Home Dashboard tiles.
   * Enforces identical MIN_TRANSITIONS (>=2), MIN_SESSION_AGE_MS (>=15s), 180s cooldown, session cap,
   * and rewarded grace period as onNaturalTabTransition so the 1st dashboard tap NEVER ambushes users.
   */
  public async onDashboardTileTransition(
    tileKey: string,
    targetRouteType: string
  ): Promise<boolean> {
    if (
      !this.isSupportedNative() ||
      !this.initialized ||
      !this.isOnline ||
      this.isDocumentHidden ||
      this.adFreeEntitled ||
      !this.remoteAdMobEnabled ||
      this.remoteFormatsEnabled.interstitial === false
    ) {
      return false;
    }
    if (this.rewardInFlight || this.fullScreenAdShowing || this.analysisInProgress) return false;
    if (typeof document !== 'undefined') {
      const active = document.activeElement as HTMLElement | null;
      const tag = active?.tagName?.toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active?.isContentEditable) {
        return false;
      }
    }
    if (!isEligibleNaturalTransition('home', tileKey, targetRouteType)) return false;

    const now = Date.now();
    if (
      this.lastRewardedCompletedAtMs > 0 &&
      now - this.lastRewardedCompletedAtMs < this.effectiveRewardedGraceMs
    ) {
      return false;
    }
    if (this.interstitialCountSession >= this.effectiveInterstitialMaxPerSession) return false;

    this.eligibleTransitionCount += 1;
    const sessionAgeMs = now - this.sessionStartMs;
    const lastShown = Math.max(this.lastInterstitialShownAtMs, this.lastDashboardInterstitialAtMs);
    const cooldownElapsed = lastShown > 0 ? now - lastShown : Number.MAX_SAFE_INTEGER;

    if (
      this.eligibleTransitionCount >= Math.max(1, ADMOB_PACING.INTERSTITIAL_MIN_TRANSITIONS - 1) &&
      sessionAgeMs >= Math.max(6_000, ADMOB_PACING.INTERSTITIAL_MIN_SESSION_AGE_MS - 8_000) &&
      cooldownElapsed >=
        Math.max(0, this.effectiveInterstitialCooldownMs - ADMOB_PACING.INTERSTITIAL_PRELOAD_LEAD_WINDOW_MS) &&
      (sessionAgeMs < ADMOB_PACING.INTERSTITIAL_MIN_SESSION_AGE_MS ||
        this.eligibleTransitionCount < ADMOB_PACING.INTERSTITIAL_MIN_TRANSITIONS ||
        cooldownElapsed < this.effectiveInterstitialCooldownMs)
    ) {
      void this.preloadInterstitialIfEligible();
    }

    if (sessionAgeMs < ADMOB_PACING.INTERSTITIAL_MIN_SESSION_AGE_MS) return false;
    if (this.eligibleTransitionCount < ADMOB_PACING.INTERSTITIAL_MIN_TRANSITIONS) return false;
    if (cooldownElapsed < this.effectiveInterstitialCooldownMs) return false;

    this.fullScreenAdShowing = true;
    try {
      const res = await GoldPriceAdMob.showInterstitialIfReady();
      if (res?.shown) {
        const shownAt = Date.now();
        this.lastInterstitialShownAtMs = shownAt;
        this.lastDashboardInterstitialAtMs = shownAt;
        this.interstitialCountSession += 1;
        return true;
      }
    } catch {
      // non-blocking
    } finally {
      this.fullScreenAdShowing = false;
    }
    return false;
  }

  public getInterstitialPacingDiagnostics() {
    const now = Date.now();
    return {
      sessionAgeMs: now - this.sessionStartMs,
      eligibleTransitionCount: this.eligibleTransitionCount,
      interstitialCountSession: this.interstitialCountSession,
      lastInterstitialShownAtMs: this.lastInterstitialShownAtMs,
      lastRewardedCompletedAtMs: this.lastRewardedCompletedAtMs,
      rewardInFlight: this.rewardInFlight,
      fullScreenAdShowing: this.fullScreenAdShowing,
      analysisInProgress: this.analysisInProgress,
      currentAllowed: this.currentAllowed,
      currentRouteType: this.currentRouteType,
    };
  }

  public async openPrivacyOptionsForm(): Promise<{ shown: boolean; reason?: string }> {
    if (!this.isSupportedNative()) return { shown: false, reason: 'not_native' };
    try {
      return await GoldPriceAdMob.showPrivacyOptionsForm();
    } catch {
      return { shown: false, reason: 'error' };
    }
  }

  public getCachedRewardStatus(): RewardedVideoStatus {
    return { ...this.rewardStatus };
  }

  public async fetchRewardStatus(): Promise<RewardedVideoStatus | null> {
    if (!authService.isLoggedIn()) {
      this.rewardStatus = { ...DEFAULT_REWARD_STATUS };
      this.notify();
      return null;
    }
    try {
      const res = await fetch(resolveApiUrl('/api/admob/reward/status'), {
        headers: { ...authService.getAuthHeaders() },
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json.progress) {
        this.rewardStatus = json.progress;
        this.notify();
        return this.rewardStatus;
      }
    } catch {
      // non-blocking
    }
    return null;
  }

  public getRewardUiState(): {
    phase: RewardUiPhase;
    statusMessage: string | null;
    canRetryVerification: boolean;
  } {
    const validPending =
      this.pendingRewardSession &&
      Date.now() - this.pendingRewardSession.createdAtMs < 14 * 60_000;
    return {
      phase: this.rewardPhase,
      statusMessage: this.rewardStatusMessage,
      canRetryVerification: Boolean(
        validPending &&
          (this.rewardPhase === 'retry_needed' || this.rewardPhase === 'pending_background_verify')
      ),
    };
  }

  private clearRewardBgPoll(): void {
    if (this.rewardBgPollTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.rewardBgPollTimer);
      this.rewardBgPollTimer = null;
    }
  }

  private async pollClaimOnce(sessionNonce: string, adUnitId: string): Promise<{
    verified: boolean;
    pendingSsv: boolean;
    tokenAwarded: boolean;
    networkError: boolean;
    errorText?: string;
  }> {
    try {
      const claimRes = await fetch(resolveApiUrl('/api/admob/reward/claim'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify({
          sessionNonce,
          adUnitId,
          earnedRewardConfirmedBySdk: true,
        }),
      });
      const claimJson = await claimRes.json().catch(() => null);
      if (claimJson?.progress) {
        this.rewardStatus = claimJson.progress;
        this.notify();
      }
      if (claimRes.ok && claimJson?.verified) {
        const cur = authService.getCurrentUser();
        const { chartAnalystService } = await import('./chartAnalystService');
        await chartAnalystService.refreshUserTokenBalance(cur?.id, cur?.email).catch(() => undefined);
        await this.fetchRewardStatus().catch(() => null);
        return {
          verified: true,
          pendingSsv: false,
          tokenAwarded: Boolean(claimJson.tokenAwarded),
          networkError: false,
        };
      }
      return {
        verified: false,
        pendingSsv: Boolean(claimJson?.pendingSsv),
        tokenAwarded: false,
        networkError: false,
        errorText: claimJson?.error,
      };
    } catch {
      return {
        verified: false,
        pendingSsv: true,
        tokenAwarded: false,
        networkError: true,
      };
    }
  }

  private buildVerifiedRewardMessage(tokenAwarded: boolean): string {
    const isAr = this.currentLanguage === 'ar';
    const completedCycle = this.rewardStatus.completedInCycle;
    if (tokenAwarded) {
      return isAr
        ? 'تمت إضافة المكافأة! أكملت 5 فيديوهات موثقة وتمت إضافة +1 توكن لتحليل الشارت في رصيدك فوراً.'
        : 'Reward added! You completed 5 verified videos and +1 Chart Analysis Token was credited immediately.';
    }
    return isAr
      ? `تمت إضافة المكافأة (${completedCycle}/5) — تبقى ${Math.max(0, 5 - completedCycle)} للحصول على 1 توكن.`
      : `Reward counted (${completedCycle}/5) — watch ${Math.max(0, 5 - completedCycle)} more for 1 token.`;
  }

  private scheduleBackgroundRewardPoll(sessionNonce: string, adUnitId: string, remainingChecks: number): void {
    this.clearRewardBgPoll();
    if (typeof window === 'undefined' || remainingChecks <= 0) {
      const isAr = this.currentLanguage === 'ar';
      this.rewardPhase = 'retry_needed';
      this.rewardStatusMessage = isAr
        ? 'تأخر تأكيد الشبكة للمكافأة — اضغط "إعادة التحقق" لتحديث العداد دون إعادة مشاهدة الفيديو.'
        : 'Verification is taking longer than usual — tap Retry Verification to refresh your counter.';
      this.notify();
      return;
    }

    this.rewardBgPollTimer = window.setTimeout(async () => {
      this.rewardBgPollTimer = null;
      if (!this.pendingRewardSession || this.pendingRewardSession.sessionNonce !== sessionNonce) return;
      const res = await this.pollClaimOnce(sessionNonce, adUnitId);
      if (res.verified) {
        this.pendingRewardSession = null;
        this.rewardPhase = 'verified';
        this.rewardStatusMessage = this.buildVerifiedRewardMessage(res.tokenAwarded);
        this.notify();
        return;
      }
      if (res.pendingSsv || res.networkError) {
        this.scheduleBackgroundRewardPoll(sessionNonce, adUnitId, remainingChecks - 1);
      } else {
        this.pendingRewardSession = null;
        this.rewardPhase = 'failed';
        this.rewardStatusMessage =
          res.errorText ||
          (this.currentLanguage === 'ar'
            ? 'فشل التحقق من المكافأة. يرجى المحاولة مجدداً.'
            : 'Reward verification failed. Please try again.');
        this.notify();
      }
    }, 2500);
  }

  public async retryPendingRewardVerification(): Promise<WatchRewardedOutcome> {
    const isAr = this.currentLanguage === 'ar';
    const pending = this.pendingRewardSession;
    if (!pending || Date.now() - pending.createdAtMs >= 14 * 60_000) {
      this.pendingRewardSession = null;
      await this.fetchRewardStatus();
      return {
        ok: false,
        shown: false,
        completed: false,
        verified: false,
        tokenAwarded: false,
        message: isAr
          ? 'تم تحديث حالة العداد من الخادم.'
          : 'Synced latest reward counter from server.',
        progress: this.rewardStatus,
      };
    }

    this.clearRewardBgPoll();
    this.rewardPhase = 'verifying_reward';
    this.rewardStatusMessage = isAr ? 'جاري التحقق من المكافأة...' : 'Verifying reward...';
    this.notify();

    const check = await this.pollClaimOnce(pending.sessionNonce, pending.adUnitId);
    if (check.verified) {
      this.pendingRewardSession = null;
      this.rewardPhase = 'verified';
      const msg = this.buildVerifiedRewardMessage(check.tokenAwarded);
      this.rewardStatusMessage = msg;
      this.notify();
      return {
        ok: true,
        shown: true,
        completed: true,
        verified: true,
        tokenAwarded: check.tokenAwarded,
        message: msg,
        progress: this.rewardStatus,
      };
    }

    if (check.pendingSsv || check.networkError) {
      this.rewardPhase = 'retry_needed';
      const msg = isAr
        ? 'ما زال تأكيد المكافأة قيد المعالجة — تحقق من اتصال الإنترنت واضغط "إعادة التحقق" بعد لحظات.'
        : 'Reward confirmation is still processing — check your connection and tap Retry Verification shortly.';
      this.rewardStatusMessage = msg;
      this.scheduleBackgroundRewardPoll(pending.sessionNonce, pending.adUnitId, 6);
      this.notify();
      return {
        ok: true,
        shown: true,
        completed: true,
        verified: false,
        tokenAwarded: false,
        pendingSsv: true,
        canRetryVerification: true,
        message: msg,
        progress: this.rewardStatus,
      };
    }

    this.pendingRewardSession = null;
    this.rewardPhase = 'failed';
    const failMsg =
      check.errorText ||
      (isAr ? 'فشل التحقق من المكافأة.' : 'Reward verification failed.');
    this.rewardStatusMessage = failMsg;
    this.notify();
    return {
      ok: false,
      shown: true,
      completed: true,
      verified: false,
      tokenAwarded: false,
      message: failMsg,
      progress: this.rewardStatus,
    };
  }

  public async watchRewardedVideoForToken(): Promise<WatchRewardedOutcome> {
    const isAr = this.currentLanguage === 'ar';
    if (!this.isSupportedNative()) {
      return {
        ok: false,
        shown: false,
        completed: false,
        verified: false,
        tokenAwarded: false,
        message: isAr
          ? 'مشاهدة إعلانات المكافآت متاحة حصرياً داخل تطبيق نبض الذهب مباشر على Android.'
          : 'Rewarded video ads are only available inside the GoldPulse Live Android app.',
      };
    }

    if (!this.currentAllowed) {
      return {
        ok: false,
        shown: false,
        completed: false,
        verified: false,
        tokenAwarded: false,
        message: isAr
          ? 'لا يمكن تشغيل إعلان المكافأة أثناء الدفع أو تحليل الشارت.'
          : 'Cannot play rewarded ads during checkout or chart analysis.',
      };
    }

    if (!authService.isLoggedIn()) {
      return {
        ok: false,
        shown: false,
        completed: false,
        verified: false,
        tokenAwarded: false,
        message: isAr
          ? 'يرجى تسجيل الدخول أولاً لربط التوكنز بحسابك والتحقق من المكافأة.'
          : 'Please sign in first to credit rewarded tokens to your account.',
      };
    }

    if (this.rewardInFlight) {
      return {
        ok: false,
        shown: false,
        completed: false,
        verified: false,
        tokenAwarded: false,
        message: isAr
          ? 'جارٍ تجهيز أو تشغيل إعلان فيديو حالياً...'
          : 'Preparing or playing a rewarded video ad...',
      };
    }

    this.clearRewardBgPoll();
    this.rewardInFlight = true;
    this.rewardPhase = 'loading_ad';
    this.rewardStatusMessage = isAr ? 'جاري تجهيز إعلان الفيديو...' : 'Loading video ad...';
    this.notify();

    let shownSub: { remove: () => Promise<void> } | null = null;
    let videoCompleted = false;
    try {
      // 1. Request single-use HMAC-signed SSV nonce from backend
      const sessRes = await fetch(resolveApiUrl('/api/admob/reward/session'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
      });
      const sessJson = await sessRes.json().catch(() => null);
      if (!sessRes.ok || !sessJson?.success || !sessJson?.sessionNonce || !sessJson?.customData) {
        if (sessJson?.progress) {
          this.rewardStatus = sessJson.progress;
        }
        this.rewardPhase = 'failed';
        const errMsg =
          sessJson?.error ||
          (isAr
            ? 'تعذر إنشاء جلسة المكافأة حالياً. حاول مرة أخرى بعد لحظات.'
            : 'Unable to start a reward session right now. Please try again.');
        this.rewardStatusMessage = errMsg;
        return {
          ok: false,
          shown: false,
          completed: false,
          verified: false,
          tokenAwarded: false,
          message: errMsg,
          progress: sessJson?.progress,
        };
      }

      const { sessionNonce, userId, customData } = sessJson as {
        sessionNonce: string;
        userId: string;
        customData: string;
      };

      // 2. Notify backend precisely when native player presents video
      shownSub = await GoldPriceAdMob.addListener('rewardedAdShown', (ev: any) => {
        if (ev?.sessionNonce === sessionNonce) {
          this.rewardPhase = 'playing_ad';
          this.notify();
          void fetch(resolveApiUrl('/api/admob/reward/mark-started'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
            body: JSON.stringify({ sessionNonce }),
          }).catch(() => undefined);
        }
      }).catch(() => null);

      // 3. Play native Rewarded Video with SSV options attached
      this.fullScreenAdShowing = true;
      let playRes: any = null;
      try {
        playRes = await GoldPriceAdMob.showRewardedVideo({
          userId,
          customData,
          sessionNonce,
        });
      } finally {
        this.fullScreenAdShowing = false;
      }

      if (!playRes?.shown) {
        this.rewardPhase = 'failed';
        const notReadyMsg = isAr
          ? 'لم يتوفر إعلان فيديو جاهز حالياً. يرجى المحاولة مرة أخرى بعد لحظات.'
          : 'No video ad is ready right now. Please try again in a moment.';
        this.rewardStatusMessage = notReadyMsg;
        return {
          ok: false,
          shown: false,
          completed: false,
          verified: false,
          tokenAwarded: false,
          message: notReadyMsg,
        };
      }

      if (!playRes.completed) {
        this.rewardPhase = 'failed';
        const earlyMsg = isAr
          ? 'تم إغلاق الفيديو قبل اكتماله — لم يُحتسب أي تقدم نحو التوكن.'
          : 'Video was closed before completion — no progress was credited.';
        this.rewardStatusMessage = earlyMsg;
        return {
          ok: false,
          shown: true,
          completed: false,
          verified: false,
          tokenAwarded: false,
          message: earlyMsg,
          progress: this.rewardStatus,
        };
      }

      videoCompleted = true;
      const effectiveAdUnitId = String(playRes.adUnitId || '');
      this.pendingRewardSession = {
        sessionNonce,
        adUnitId: effectiveAdUnitId,
        createdAtMs: Date.now(),
      };
      this.rewardPhase = 'verifying_reward';
      this.rewardStatusMessage = isAr ? 'جاري التحقق من المكافأة...' : 'Verifying reward...';
      this.notify();

      // 4. Poll / confirm server verification (1s intervals up to 6 attempts, then automatic background poll)
      for (let attempt = 0; attempt < 6; attempt++) {
        if (attempt > 0) {
          await new Promise((r) => setTimeout(r, 1000));
        }
        const check = await this.pollClaimOnce(sessionNonce, effectiveAdUnitId);
        if (check.verified) {
          this.pendingRewardSession = null;
          this.rewardPhase = 'verified';
          const okMsg = this.buildVerifiedRewardMessage(check.tokenAwarded);
          this.rewardStatusMessage = okMsg;
          return {
            ok: true,
            shown: true,
            completed: true,
            verified: true,
            tokenAwarded: check.tokenAwarded,
            message: okMsg,
            progress: this.rewardStatus,
          };
        }
        if (!check.pendingSsv && !check.networkError) {
          this.pendingRewardSession = null;
          this.rewardPhase = 'failed';
          const errText =
            check.errorText ||
            (isAr
              ? 'فشل التحقق من المكافأة على الخادم.'
              : 'Could not verify the video reward on the server.');
          this.rewardStatusMessage = errText;
          return {
            ok: false,
            shown: true,
            completed: true,
            verified: false,
            tokenAwarded: false,
            message: errText,
            progress: this.rewardStatus,
          };
        }
      }

      // 5. Continue seamless automatic background polling (up to ~30s) so counter updates live without user action
      this.rewardPhase = 'pending_background_verify';
      const bgMsg = isAr
        ? 'جاري التحقق من المكافأة وتحديث العداد تلقائياً خلال لحظات...'
        : 'Verifying your reward — your counter will update automatically in moments...';
      this.rewardStatusMessage = bgMsg;
      this.scheduleBackgroundRewardPoll(sessionNonce, effectiveAdUnitId, 12);

      return {
        ok: true,
        shown: true,
        completed: true,
        verified: false,
        tokenAwarded: false,
        pendingSsv: true,
        canRetryVerification: true,
        message: bgMsg,
        progress: this.rewardStatus,
      };
    } catch {
      this.rewardPhase = 'failed';
      const catchMsg = isAr
        ? 'حدث خطأ أثناء الاتصال بالخادم. تحقق من الشبكة وحاول مجدداً.'
        : 'A connection error occurred while verifying the video reward.';
      this.rewardStatusMessage = catchMsg;
      return {
        ok: false,
        shown: false,
        completed: false,
        verified: false,
        tokenAwarded: false,
        message: catchMsg,
      };
    } finally {
      this.rewardInFlight = false;
      if (videoCompleted) {
        this.lastRewardedCompletedAtMs = Date.now();
        // Multi-video 5-video Token cycle ONLY: warm next video near end of 15s reward cooldown if cycle is still active
        if (
          typeof window !== 'undefined' &&
          this.rewardStatus.completedInCycle > 0 &&
          this.rewardStatus.remainingVideosForNextToken > 0
        ) {
          window.setTimeout(() => {
            void this.preloadRewardedIfEligible();
          }, 12_000);
        }
      }
      if (shownSub) {
        void shownSub.remove().catch(() => undefined);
      }
      this.notify();
    }
  }

  private consumedAnalysisNonces = new Set<string>();

  /**
   * Single-Video Rewarded Ad unlock for Real Gold Direction Analysis (Homepage).
   * - Requires ONE completed eligible rewarded video from trusted native AdMob SDK (`shown && completed`).
   * - Never grants analysis merely on click, error, no-fill, or early dismissal.
   * - Single-use server nonce prevents duplicate counting / replay.
   * - Preserves existing 5-video Token system completely untouched.
   */
  public async watchSingleRewardedVideoForGoldAnalysis(): Promise<{
    ok: boolean;
    shown: boolean;
    completed: boolean;
    unlocked: boolean;
    sessionNonce?: string;
    message: string;
  }> {
    const isAr = this.currentLanguage === 'ar';
    if (!this.isSupportedNative()) {
      return {
        ok: false,
        shown: false,
        completed: false,
        unlocked: false,
        message: isAr
          ? 'مشاهدة فيديو المكافأة عبر AdMob SDK متاحة داخل تطبيق نبض الذهب مباشر على Android.'
          : 'AdMob Rewarded Video is available inside the GoldPulse Live Android app.',
      };
    }

    if (!this.currentAllowed) {
      return {
        ok: false,
        shown: false,
        completed: false,
        unlocked: false,
        message: isAr
          ? 'لا يمكن تشغيل إعلان الفيديو أثناء الدفع أو عملية نشطة.'
          : 'Cannot play rewarded video during checkout or an active operation.',
      };
    }

    if (this.rewardInFlight) {
      return {
        ok: false,
        shown: false,
        completed: false,
        unlocked: false,
        message: isAr
          ? 'جارٍ تجهيز أو تشغيل إعلان الفيديو حالياً...'
          : 'Preparing or playing a rewarded video ad...',
      };
    }

    this.rewardInFlight = true;
    this.notify();
    let videoCompleted = false;
    let stage: 'session' | 'sdk_show' | 'claim' = 'session';

    try {
      await this.initializeIfSupported(this.currentIsLight, true);
      const sessRes = await fetch(resolveApiUrl('/api/admob/reward/analysis-session'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify({}),
      });
      const sessJson = await sessRes.json().catch(() => null);
      if (!sessRes.ok || !sessJson?.success || !sessJson?.sessionNonce || !sessJson?.customData || !sessJson?.userId) {
        return {
          ok: false,
          shown: false,
          completed: false,
          unlocked: false,
          message:
            sessJson?.error ||
            (isAr
              ? `تعذر تهيئة جلسة الإعلان على الخادم (رمز ${sessRes.status}). يرجى المحاولة مجدداً.`
              : `Unable to initialize rewarded ad session (HTTP ${sessRes.status}). Please try again.`),
        };
      }

      const { sessionNonce, userId, customData } = sessJson as {
        sessionNonce: string;
        userId: string;
        customData: string;
      };

      if (this.consumedAnalysisNonces.has(sessionNonce)) {
        return {
          ok: false,
          shown: false,
          completed: false,
          unlocked: false,
          message: isAr
            ? 'تم استهلاك جلسة المشاهدة هذه مسبقاً.'
            : 'This reward session has already been consumed.',
        };
      }

      stage = 'sdk_show';
      this.fullScreenAdShowing = true;
      let playRes: any = null;
      try {
        playRes = await GoldPriceAdMob.showRewardedVideo({
          userId,
          customData,
          sessionNonce,
        });
      } finally {
        this.fullScreenAdShowing = false;
      }

      if (!playRes?.shown) {
        const sdkReason = String(playRes?.reason || playRes?.message || '').trim();
        return {
          ok: false,
          shown: false,
          completed: false,
          unlocked: false,
          message: isAr
            ? sdkReason && /network|internet|offline/i.test(sdkReason)
              ? 'تعذر تحميل إعلان الفيديو بسبب انقطاع الاتصال بالإنترنت. تحقق من الشبكة وحاول مجدداً.'
              : 'لا يتوفر إعلان فيديو جاهز حالياً من شبكة الإعلانات. يرجى المحاولة مجدداً بعد ثوانٍ.'
            : 'No rewarded video ad is currently available from the ad network. Please try again in a few seconds.',
        };
      }

      if (!playRes.completed) {
        return {
          ok: false,
          shown: true,
          completed: false,
          unlocked: false,
          message: isAr
            ? 'تم إغلاق الفيديو قبل اكتماله — يرجى إكمال مشاهدة الفيديو لفتح تحليل اتجاه الذهب.'
            : 'Video closed before completion — please watch the full video to unlock the analysis.',
        };
      }

      // Single-use consumption guard (prevents double counting the same view)
      if (this.consumedAnalysisNonces.has(sessionNonce)) {
        return {
          ok: false,
          shown: true,
          completed: true,
          unlocked: false,
          message: isAr ? 'تم احتساب هذه المشاهدة مسبقاً.' : 'This view was already counted.',
        };
      }

      stage = 'claim';
      const doClaim = () =>
        fetch(resolveApiUrl('/api/admob/reward/analysis-claim'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
          body: JSON.stringify({
            sessionNonce,
            adUnitId: String(playRes.adUnitId || ''),
            earnedRewardConfirmedBySdk: true,
          }),
        });

      let claimRes: Response;
      try {
        claimRes = await doClaim();
      } catch {
        // 1x automatic retry so a transient blip right after finishing a 30s ad never loses the user's reward
        await new Promise((r) => window.setTimeout(r, 700));
        claimRes = await doClaim();
      }
      const claimJson = await claimRes.json().catch(() => null);
      if (!claimRes.ok || !claimJson?.unlocked) {
        return {
          ok: false,
          shown: true,
          completed: true,
          unlocked: false,
          message:
            claimJson?.error ||
            (isAr
              ? `تعذر تأكيد اكتمال المشاهدة على الخادم (رمز ${claimRes.status}).`
              : `Could not confirm video completion with the server (HTTP ${claimRes.status}).`),
        };
      }

      this.consumedAnalysisNonces.add(sessionNonce);
      videoCompleted = true;
      return {
        ok: true,
        shown: true,
        completed: true,
        unlocked: true,
        sessionNonce,
        message: isAr
          ? 'تم التحقق من اكتمال الفيديو بنجاح — جاري عرض تحليل اتجاه الذهب.'
          : 'Video completion verified — displaying live Gold Direction Analysis.',
      };
    } catch (err: any) {
      const rawMsg = String(err?.message || err || '');
      console.warn(`[admobService] watchSingleRewardedVideoForGoldAnalysis failed at stage=${stage}:`, rawMsg);
      if (stage === 'sdk_show') {
        if (/customData|SSV|HMAC/i.test(rawMsg)) {
          return {
            ok: false,
            shown: false,
            completed: false,
            unlocked: false,
            message: isAr
              ? 'تعذر توثيق جلسة الإعلان مع التطبيق. يرجى إعادة المحاولة.'
              : 'Could not verify the ad session payload with the app. Please retry.',
          };
        }
        return {
          ok: false,
          shown: false,
          completed: false,
          unlocked: false,
          message: isAr
            ? 'تعذر تحميل الفيديو الإعلاني حالياً من خدمة AdMob. يرجى المحاولة مجدداً بعد لحظات.'
            : 'Unable to load a rewarded video from AdMob right now. Please try again shortly.',
        };
      }
      if (stage === 'claim') {
        return {
          ok: false,
          shown: true,
          completed: true,
          unlocked: false,
          message: isAr
            ? 'اكتملت المشاهدة لكن تعذر الاتصال بالخادم لتأكيد المكافأة. تحقق من الشبكة واضغط إعادة المحاولة.'
            : 'Video completed but server confirmation failed due to network error. Please retry.',
        };
      }
      return {
        ok: false,
        shown: false,
        completed: false,
        unlocked: false,
        message: isAr
          ? 'تعذر الاتصال بخدمة تهيئة الإعلان. تحقق من اتصالك بالإنترنت وحاول مجدداً.'
          : 'Could not reach the ad session service. Check your internet connection and retry.',
      };
    } finally {
      this.rewardInFlight = false;
      if (videoCompleted) {
        this.lastRewardedCompletedAtMs = Date.now();
      }
      this.notify();
    }
  }

  public isRewardLoading(): boolean {
    return this.rewardInFlight;
  }

  public isFullScreenAdShowing(): boolean {
    return this.fullScreenAdShowing || this.rewardInFlight;
  }

  public isAnalysisLocked(): boolean {
    return this.analysisInProgress;
  }

  public async preloadRewardedInterstitial(): Promise<any> {
    if (!this.isSupportedNative()) return null;
    return await GoldPriceAdMob.preloadRewardedInterstitial().catch(() => null);
  }

  public async showRewardedInterstitial(options?: {
    userId?: string;
    customData?: string;
    sessionNonce?: string;
  }): Promise<any> {
    if (!this.isSupportedNative() || !this.currentAllowed) return null;
    this.fullScreenAdShowing = true;
    try {
      return await GoldPriceAdMob.showRewardedInterstitial(options || {});
    } catch {
      return null;
    } finally {
      this.fullScreenAdShowing = false;
    }
  }

  /**
   * 0ms Fast Preload for Portfolio Entry Rewarded Interstitial Gate (warms RewardedInterstitial + Rewarded fallback).
   */
  public async preloadPortfolioGateAd(): Promise<void> {
    if (!this.isSupportedNative() || this.adFreeEntitled) return;
    await this.initializeIfSupported(this.currentIsLight, true);
    await Promise.allSettled([
      GoldPriceAdMob.preloadRewardedInterstitial(),
      GoldPriceAdMob.preloadRewarded(),
    ]);
  }

  /**
   * AdMob-Policy-Compliant Portfolio Entry Gate:
   * - Called ONLY after the mandatory pre-ad intro/cancel prompt completes or user taps "Watch Short Ad".
   * - Prefers `RewardedInterstitialAd`, falls back cleanly to `RewardedAd` or Yandex Rewarded on No-Fill.
   * - Records `lastRewardedCompletedAtMs` so the 90s grace period blocks back-to-back Interstitials.
   * - On No-Fill / offline / timeout, returns `noFillOrUnavailable: true` so the user enters Portfolio immediately.
   */
  public async showPortfolioGateAd(): Promise<{
    shown: boolean;
    completed: boolean;
    noFillOrUnavailable: boolean;
  }> {
    if (!this.isSupportedNative() || this.adFreeEntitled || !this.remoteAdMobEnabled) {
      if (this.remoteYandexEnabled && yandexAdsService.isSupportedNative()) {
        try {
          const yRes = await yandexAdsService.plugin.showRewardedVideo({
            sessionNonce: `pf_${Date.now()}`,
          });
          if (yRes?.shown) {
            if (yRes.completed) this.lastRewardedCompletedAtMs = Date.now();
            return { shown: true, completed: Boolean(yRes.completed), noFillOrUnavailable: false };
          }
        } catch {
          // ignore
        }
      }
      return { shown: false, completed: false, noFillOrUnavailable: true };
    }

    await this.initializeIfSupported(this.currentIsLight, true);
    this.fullScreenAdShowing = true;
    try {
      const riRes = await GoldPriceAdMob.showRewardedInterstitial({}).catch(() => null);
      if (riRes?.shown) {
        if (riRes.completed) {
          this.lastRewardedCompletedAtMs = Date.now();
        }
        return {
          shown: true,
          completed: Boolean(riRes.completed),
          noFillOrUnavailable: false,
        };
      }

      // Fallback 1: Standard AdMob RewardedAd if RewardedInterstitial unit had no-fill
      const rwdRes = await GoldPriceAdMob.showRewardedVideo({
        userId: '',
        customData: '',
        sessionNonce: `pf_${Date.now()}`,
      }).catch(() => null);
      if (rwdRes?.shown) {
        if (rwdRes.completed) {
          this.lastRewardedCompletedAtMs = Date.now();
        }
        return {
          shown: true,
          completed: Boolean(rwdRes.completed),
          noFillOrUnavailable: false,
        };
      }

      // Fallback 2: Yandex Hybrid No-Fill Fallback
      if (this.remoteYandexEnabled && yandexAdsService.isSupportedNative()) {
        const yRes = await yandexAdsService.plugin
          .showRewardedVideo({ sessionNonce: `pf_${Date.now()}` })
          .catch(() => null);
        if (yRes?.shown) {
          if (yRes.completed) {
            this.lastRewardedCompletedAtMs = Date.now();
          }
          return {
            shown: true,
            completed: Boolean(yRes.completed),
            noFillOrUnavailable: false,
          };
        }
      }

      return { shown: false, completed: false, noFillOrUnavailable: true };
    } finally {
      this.fullScreenAdShowing = false;
      this.notify();
    }
  }

  public async getDiagnostics(): Promise<GoldPriceAdMobDiagnostics | null> {
    if (!this.isSupportedNative()) return null;
    try {
      return await GoldPriceAdMob.getDiagnostics();
    } catch {
      return null;
    }
  }

  public async getMediationDiagnosticsSnapshot(): Promise<
    | (GoldPriceAdMobDiagnostics & {
        recentAuctions?: Array<Record<string, any>>;
        metaRtbSummary?: Record<string, any>;
      })
    | null
  > {
    if (!this.isSupportedNative()) return null;
    try {
      return await GoldPriceAdMob.getMediationDiagnosticsSnapshot();
    } catch {
      return await this.getDiagnostics();
    }
  }

  public async openAdInspector(allowDiagnostic = false): Promise<{ opened: boolean; error?: string }> {
    if (!this.isSupportedNative()) return { opened: false, error: 'not_native' };
    try {
      return await GoldPriceAdMob.openAdInspector({ allowDiagnostic });
    } catch (e: any) {
      return { opened: false, error: String(e?.message || 'error') };
    }
  }

  public async debugTriggerAppOpen(simulateWarmResume = true): Promise<any> {
    if (!this.isSupportedNative()) return null;
    return await GoldPriceAdMob.debugTriggerAppOpenCheck({ simulateWarmResume }).catch(() => null);
  }

  public dispose(): void {
    if (this.rewardedShownSubPromise) {
      void this.rewardedShownSubPromise.then((s) => s.remove()).catch(() => undefined);
      this.rewardedShownSubPromise = null;
    }
  }
}

export const admobService = new AdMobService();
export default admobService;
