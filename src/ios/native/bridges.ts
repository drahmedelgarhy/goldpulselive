import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

interface GPWidgetBridgePlugin {
  setSelection(options: { country: string; karat: string; lang: string }): Promise<{ ok: boolean }>;
  setLastPrices(options: { json: string }): Promise<{ ok: boolean }>;
}

interface GPBiometricPlugin {
  isAvailable(): Promise<{ biometryType: 'faceID' | 'touchID' | 'none' }>;
  authenticate(options: { reason: string }): Promise<{ ok: boolean }>;
}

interface GPAnalyticsPlugin {
  logScreen(options: { screenName: string; screenClass?: string }): Promise<{ ok: boolean }>;
  logEvent(options: { name: string; params?: Record<string, string | number> }): Promise<{ ok: boolean }>;
  setUserId(options: { userId: string | null }): Promise<{ ok: boolean }>;
}

export interface StoreKitProductInfo {
  productId: string;
  displayName: string;
  description: string;
  displayPrice: string;
  price: number;
}

export interface StoreKitStatusResponse {
  isAdFree: boolean;
  activeProductId?: string;
  expiresAtMs?: number;
  jwsRepresentation?: string;
  products: StoreKitProductInfo[];
}

export interface StoreKitPurchaseResponse {
  ok: boolean;
  status: 'purchased' | 'cancelled' | 'pending' | 'product_unavailable' | 'unverified' | 'invalid_product' | 'error' | 'unknown';
  isAdFree?: boolean;
  productId?: string;
  expiresAtMs?: number;
  jwsRepresentation?: string;
  message?: string;
}

interface GPStoreKitPlugin {
  getProductsAndStatus(): Promise<StoreKitStatusResponse>;
  purchase(options: { productId: string }): Promise<StoreKitPurchaseResponse>;
  restorePurchases(): Promise<{
    ok: boolean;
    isAdFree: boolean;
    activeProductId?: string;
    expiresAtMs?: number;
    jwsRepresentation?: string;
    message?: string;
  }>;
}

export interface IosNativeSlotDescriptor {
  slotKey: string;
  docX: number;
  docY: number;
  width: number;
  height: number;
  visible: boolean;
}

interface GPAdMobPlugin {
  notifyOnboardingReady(): Promise<{ ok: boolean; isAdFree: boolean; iosReviewSafeMode?: boolean }>;
  configureRuntime(options: {
    iosReviewSafeMode?: boolean;
    admobEnabled?: boolean;
    yandexEnabled?: boolean;
    activeMobileOrchestrator?: string;
    interstitialCooldownSec?: number;
    interstitialMaxPerSession?: number;
    appOpenCooldownSec?: number;
    appOpenUnitId?: string;
    interstitialUnitId?: string;
    bannerUnitId?: string;
    rewardedUnitId?: string;
    rewardedInterstitialUnitId?: string;
    native1UnitId?: string;
    native2UnitId?: string;
    native3UnitId?: string;
    yandexAppOpenUnitId?: string;
    yandexInterstitialUnitId?: string;
    yandexBannerUnitId?: string;
    yandexRewardedUnitId?: string;
  }): Promise<{ ok: boolean; iosReviewSafeMode?: boolean }>;
  setAdFree(options: { adFree: boolean }): Promise<{ ok: boolean; isAdFree: boolean }>;
  notifyTabChanged(options?: { eligibleForInterstitial?: boolean }): Promise<{ ok: boolean }>;
  preloadInterstitial(): Promise<{ ok: boolean }>;
  showInterstitialIfReady(): Promise<{ shown: boolean; reason?: string }>;
  updateStickyBanner(options?: { bottomOffset?: number }): Promise<{ ok: boolean; visible?: boolean; height?: number }>;
  hideStickyBanner(): Promise<{ ok: boolean }>;
  preloadRewarded(): Promise<{ ok: boolean }>;
  showRewarded(options?: { userId?: string; customData?: string }): Promise<{
    shown: boolean;
    completed: boolean;
    rewardAmount?: number;
    rewardType?: string;
  }>;
  preloadRewardedInterstitial(): Promise<{ ok: boolean }>;
  showRewardedInterstitial(options?: { userId?: string; customData?: string }): Promise<{
    shown: boolean;
    completed: boolean;
    rewardAmount?: number;
    rewardType?: string;
    reason?: string;
  }>;
  syncNativeSlots(options: {
    slots: IosNativeSlotDescriptor[];
    theme: 'light' | 'dark';
    isRtl: boolean;
    topClip: number;
    bottomClip: number;
  }): Promise<{ ok: boolean }>;
  clearNativeSlots(): Promise<{ ok: boolean }>;
  addListener(
    eventName: 'iosNativeAdLoaded' | 'iosStickyBannerState',
    listenerFunc: (data: any) => void
  ): Promise<PluginListenerHandle>;
}

const GPWidgetBridge = registerPlugin<GPWidgetBridgePlugin>('GPWidgetBridge');
const GPBiometric = registerPlugin<GPBiometricPlugin>('GPBiometric');
const GPAnalytics = registerPlugin<GPAnalyticsPlugin>('GPAnalytics');
const GPStoreKit = registerPlugin<GPStoreKitPlugin>('GPStoreKit');
const GPAdMob = registerPlugin<GPAdMobPlugin>('GPAdMob');

export const IOS_MONTHLY_PRODUCT_ID = 'com.goldpulselive.pro.monthly';
export const IOS_YEARLY_PRODUCT_ID = 'com.goldpulselive.pro.yearly';

export interface ExternalMobileShellAdapter {
  renderNativeAdSlot?: (slotKey: string, variant: 'compact' | 'full', priority: number) => unknown;
  onTabSwitch?: (nextTabId: string, prevTabId: string) => void;
  onOpenPaywallOverride?: () => boolean;
  shouldBypassPortfolioRewardedGate?: () => boolean;
  preloadPortfolioRewardedGate?: () => Promise<void>;
  showPortfolioRewardedGate?: () => Promise<{
    shown: boolean;
    completed: boolean;
    noFillOrUnavailable: boolean;
  }>;
  hideAppleSignIn?: boolean;
  googleWebClientId?: string;
}

let externalShellAdapter: ExternalMobileShellAdapter | null = null;

export function registerExternalMobileShellAdapter(adapter: ExternalMobileShellAdapter | null): void {
  externalShellAdapter = adapter;
}

export function getExternalMobileShellAdapter(): ExternalMobileShellAdapter | null {
  return externalShellAdapter;
}

export function setExternalAdFreeState(adFree: boolean): void {
  setIosAdFreeInternal(adFree);
}

export function isNativeIos(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
  } catch {
    return false;
  }
}

// ============================================================================
// Firebase Analytics Native Bridge (Realtime Active Users, Installs & Screens)
// ============================================================================

export async function iosLogScreen(screenName: string, screenClass = 'IosShell'): Promise<void> {
  if (!isNativeIos()) return;
  try {
    await GPAnalytics.logScreen({ screenName, screenClass });
  } catch {
    // non-fatal
  }
}

export async function iosLogEvent(name: string, params?: Record<string, string | number>): Promise<void> {
  if (!isNativeIos()) return;
  try {
    await GPAnalytics.logEvent({ name, params });
  } catch {
    // non-fatal
  }
}

export async function iosSetAnalyticsUser(userId: string | null): Promise<void> {
  if (!isNativeIos()) return;
  try {
    await GPAnalytics.setUserId({ userId });
  } catch {
    // non-fatal
  }
}

// ============================================================================
// StoreKit 2 + Cross-Platform Ad-Free Entitlement State
// ============================================================================

let adFreeCached = false;
const adFreeListeners = new Set<(adFree: boolean) => void>();

export function getIosAdFreeCached(): boolean {
  return adFreeCached;
}

export function subscribeIosAdFree(cb: (adFree: boolean) => void): () => void {
  adFreeListeners.add(cb);
  return () => {
    adFreeListeners.delete(cb);
  };
}

function setIosAdFreeInternal(next: boolean): void {
  if (adFreeCached !== next) {
    adFreeCached = next;
    adFreeListeners.forEach((fn) => fn(next));
  }
  if (isNativeIos()) {
    void GPAdMob.setAdFree({ adFree: next }).catch(() => {});
  }
}

export async function syncJwsWithBackend(jwsRepresentation?: string, firebaseIdToken?: string): Promise<void> {
  if (!jwsRepresentation) return;
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (firebaseIdToken) {
      headers.Authorization = `Bearer ${firebaseIdToken}`;
    }
    await fetch('https://goldpulselive.com/api/billing/apple/verify-jws', {
      method: 'POST',
      headers,
      body: JSON.stringify({ jwsRepresentation }),
    });
  } catch {
    // non-fatal offline
  }
}

export async function refreshIosEntitlements(firebaseIdToken?: string): Promise<StoreKitStatusResponse> {
  let storeRes: StoreKitStatusResponse = { isAdFree: false, products: [] };
  if (isNativeIos()) {
    try {
      storeRes = await GPStoreKit.getProductsAndStatus();
    } catch {
      // ignore
    }
  }
  if (storeRes.isAdFree && storeRes.jwsRepresentation) {
    void syncJwsWithBackend(storeRes.jwsRepresentation, firebaseIdToken);
  }

  let serverAdFree = false;
  if (firebaseIdToken) {
    try {
      const r = await fetch('https://goldpulselive.com/api/entitlements/me', {
        headers: { Authorization: `Bearer ${firebaseIdToken}` },
      });
      if (r.ok) {
        const d = await r.json();
        serverAdFree = Boolean(d?.no_ads || d?.isPremium);
      }
    } catch {
      // ignore offline
    }
  }

  const effective = Boolean(storeRes.isAdFree || serverAdFree);
  setIosAdFreeInternal(effective);
  return { ...storeRes, isAdFree: effective };
}

export async function purchaseIosAdFreePlan(
  productId: string,
  firebaseIdToken?: string
): Promise<StoreKitPurchaseResponse> {
  if (!isNativeIos()) {
    return { ok: false, status: 'product_unavailable', message: 'StoreKit is only available on iOS devices.' };
  }
  try {
    const res = await GPStoreKit.purchase({ productId });
    if (res.ok && res.status === 'purchased') {
      setIosAdFreeInternal(true);
      void iosLogEvent('subscribe_plus', { product_id: productId });
      if (res.jwsRepresentation) {
        void syncJwsWithBackend(res.jwsRepresentation, firebaseIdToken);
      }
    }
    return res;
  } catch (err: any) {
    return { ok: false, status: 'error', message: err?.message || 'Purchase failed' };
  }
}

export async function restoreIosAdFreePurchases(firebaseIdToken?: string): Promise<{
  ok: boolean;
  isAdFree: boolean;
  message?: string;
}> {
  if (!isNativeIos()) {
    return { ok: false, isAdFree: adFreeCached };
  }
  try {
    const res = await GPStoreKit.restorePurchases();
    if (res.isAdFree) {
      setIosAdFreeInternal(true);
      if (res.jwsRepresentation) {
        await syncJwsWithBackend(res.jwsRepresentation, firebaseIdToken);
      }
    } else if (firebaseIdToken) {
      await refreshIosEntitlements(firebaseIdToken);
    }
    return { ok: res.ok, isAdFree: adFreeCached, message: res.message };
  } catch (err: any) {
    return { ok: false, isAdFree: adFreeCached, message: err?.message };
  }
}

// ============================================================================
// Enterprise 5-Network Multi-Slot & Sticky Banner Bridge (22s Engaged Preload)
// ============================================================================

const registeredElements = new Map<string, { el: HTMLElement; priority: number; targetHeight: number }>();
const slotFillStates = new Map<string, boolean>();
const slotFillListeners = new Set<() => void>();
const stickyBannerListeners = new Set<(heightPx: number) => void>();
let mobileStickyBannerHeightPx = 0;
let nativeLoadListenerBound = false;
let engagedPreloadTimerStarted = false;
let runtimeConfigSynced = false;
let iosReviewSafeModeCached = true;
let syncRafId: number | null = null;
let currentThemeMode: 'light' | 'dark' = 'dark';
let currentIsRtl = true;

const SENSITIVE_MOBILE_TABS = new Set(['portfolio', 'settings']);

function notifyStickyBannerListeners(nextHeight: number): void {
  const clean = Math.max(0, Math.round(nextHeight));
  if (mobileStickyBannerHeightPx !== clean) {
    mobileStickyBannerHeightPx = clean;
    stickyBannerListeners.forEach((fn) => fn(clean));
    scheduleIosNativeSlotSync();
  }
}

export function getMobileStickyBannerHeight(): number {
  return mobileStickyBannerHeightPx;
}

export function subscribeMobileStickyBannerHeight(cb: (heightPx: number) => void): () => void {
  stickyBannerListeners.add(cb);
  return () => {
    stickyBannerListeners.delete(cb);
  };
}

export function setExternalStickyBannerHeight(heightPx: number): void {
  notifyStickyBannerListeners(heightPx);
}

function ensureNativeAdLoadListener(): void {
  if (nativeLoadListenerBound || !isNativeIos()) return;
  nativeLoadListenerBound = true;
  void GPAdMob.addListener('iosNativeAdLoaded', ({ slotKey, filled }) => {
    slotFillStates.set(slotKey, Boolean(filled));
    slotFillListeners.forEach((fn) => fn());
    scheduleIosNativeSlotSync();
  }).catch(() => {});
  void GPAdMob.addListener('iosStickyBannerState', (ev: { visible?: boolean; height?: number }) => {
    notifyStickyBannerListeners(ev?.visible ? Number(ev?.height || 0) : 0);
  }).catch(() => {});
}

export async function iosSyncRuntimeAdConfig(): Promise<void> {
  if (!isNativeIos() || runtimeConfigSynced) return;
  runtimeConfigSynced = true;
  try {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 2600);
    const res = await fetch('https://goldpulselive.com/api/ads/runtime-networks-config', {
      signal: ctrl.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) return;
    const cfg: any = await res.json();
    const iosUnits = cfg?.networks?.admob?.adUnits?.ios || {};
    const yandexIos = cfg?.networks?.yandex?.iosAdUnits || {};
    const caps = cfg?.frequencyCaps || {};

    const safeModeFlag = typeof cfg?.iosReviewSafeMode === 'boolean' ? cfg.iosReviewSafeMode : true;
    iosReviewSafeModeCached = safeModeFlag;

    await GPAdMob.configureRuntime({
      iosReviewSafeMode: safeModeFlag,
      admobEnabled: cfg?.networks?.admob?.enabled !== false,
      yandexEnabled: cfg?.networks?.yandex?.enabled !== false,
      activeMobileOrchestrator: String(cfg?.activeMobileOrchestrator || 'admob_then_yandex'),
      interstitialCooldownSec: Math.max(30, Number(caps.interstitialCooldownSec || 60)),
      interstitialMaxPerSession: Math.max(1, Number(caps.interstitialMaxPerSession || 8)),
      appOpenCooldownSec: Math.max(60, Number(caps.appOpenCooldownSec || 240)),
      ...(iosUnits.appOpen ? { appOpenUnitId: String(iosUnits.appOpen) } : {}),
      ...(iosUnits.interstitial ? { interstitialUnitId: String(iosUnits.interstitial) } : {}),
      bannerUnitId:
        cfg?.formats?.banner === true && typeof iosUnits.banner === 'string'
          ? iosUnits.banner
          : '',
      ...(typeof iosUnits.rewarded === 'string' ? { rewardedUnitId: iosUnits.rewarded } : {}),
      ...(typeof iosUnits.rewardedInterstitial === 'string'
        ? { rewardedInterstitialUnitId: iosUnits.rewardedInterstitial }
        : {}),
      ...(iosUnits.native1 ? { native1UnitId: String(iosUnits.native1) } : {}),
      ...(iosUnits.native2 ? { native2UnitId: String(iosUnits.native2) } : {}),
      ...(iosUnits.native3 ? { native3UnitId: String(iosUnits.native3) } : {}),
      ...(typeof yandexIos.appOpen === 'string' ? { yandexAppOpenUnitId: yandexIos.appOpen } : {}),
      ...(typeof yandexIos.interstitial === 'string' ? { yandexInterstitialUnitId: yandexIos.interstitial } : {}),
      ...(typeof yandexIos.banner === 'string' ? { yandexBannerUnitId: yandexIos.banner } : {}),
      ...(typeof yandexIos.rewarded === 'string' ? { yandexRewardedUnitId: yandexIos.rewarded } : {}),
    });
  } catch {
    // Offline fallback uses safe built-in defaults (iosReviewSafeMode = true)
  }
}

export function getIosSlotFillState(slotKey: string): boolean | undefined {
  return slotFillStates.get(slotKey);
}

export function subscribeIosSlotFills(cb: () => void): () => void {
  slotFillListeners.add(cb);
  return () => {
    slotFillListeners.delete(cb);
  };
}

export function setIosAdEnvironment(theme: 'light' | 'dark', isRtl: boolean): void {
  currentThemeMode = theme;
  currentIsRtl = isRtl;
  scheduleIosNativeSlotSync();
}

export async function iosNotifyOnboardingComplete(): Promise<void> {
  if (!isNativeIos()) return;
  ensureNativeAdLoadListener();
  await iosSyncRuntimeAdConfig();
  try {
    const readyRes = await GPAdMob.notifyOnboardingReady();
    if (typeof readyRes?.iosReviewSafeMode === 'boolean') {
      iosReviewSafeModeCached = readyRes.iosReviewSafeMode;
    }
  } catch {
    // ignore
  }
  if (!engagedPreloadTimerStarted) {
    engagedPreloadTimerStarted = true;
    // Smart 23s Engaged Preload for natural-transition Interstitial
    window.setTimeout(() => {
      if (!adFreeCached) {
        void GPAdMob.preloadInterstitial().catch(() => {});
      }
    }, 23_000);
    // Smart 25s Engaged Preload for Portfolio Rewarded Interstitial Gate
    window.setTimeout(() => {
      if (!adFreeCached && !iosReviewSafeModeCached) {
        void GPAdMob.preloadRewardedInterstitial().catch(() => {});
      }
    }, 25_000);
  }
}

export function shouldBypassPortfolioRewardedGate(): boolean {
  if (adFreeCached) return true;
  if (externalShellAdapter?.shouldBypassPortfolioRewardedGate) {
    return externalShellAdapter.shouldBypassPortfolioRewardedGate();
  }
  if (!isNativeIos()) return true;
  // During Apple App Review (iosReviewSafeMode == true), bypass Portfolio ad gate automatically
  return iosReviewSafeModeCached;
}

export async function preloadPortfolioRewardedGate(): Promise<void> {
  if (adFreeCached) return;
  if (externalShellAdapter?.preloadPortfolioRewardedGate) {
    await externalShellAdapter.preloadPortfolioRewardedGate();
    return;
  }
  if (!isNativeIos() || iosReviewSafeModeCached) return;
  await Promise.allSettled([
    GPAdMob.preloadRewardedInterstitial(),
    GPAdMob.preloadRewarded(),
  ]);
}

export async function showPortfolioRewardedGate(): Promise<{
  shown: boolean;
  completed: boolean;
  noFillOrUnavailable: boolean;
}> {
  if (adFreeCached) {
    return { shown: false, completed: true, noFillOrUnavailable: true };
  }
  if (externalShellAdapter?.showPortfolioRewardedGate) {
    return await externalShellAdapter.showPortfolioRewardedGate();
  }
  if (!isNativeIos() || iosReviewSafeModeCached) {
    return { shown: false, completed: true, noFillOrUnavailable: true };
  }
  try {
    const riRes = await GPAdMob.showRewardedInterstitial();
    if (riRes?.shown) {
      return {
        shown: true,
        completed: Boolean(riRes.completed),
        noFillOrUnavailable: false,
      };
    }
    const rwdRes = await GPAdMob.showRewarded();
    if (rwdRes?.shown) {
      return {
        shown: true,
        completed: Boolean(rwdRes.completed),
        noFillOrUnavailable: false,
      };
    }
  } catch {
    // non-fatal fallback
  }
  return { shown: false, completed: false, noFillOrUnavailable: true };
}

export function iosSyncStickyBannerForTab(tabId: string, hasModalOverlay: boolean): void {
  if (!isNativeIos()) return;
  const eligible = !adFreeCached && !hasModalOverlay && !SENSITIVE_MOBILE_TABS.has(tabId);
  if (eligible) {
    const isIpad = typeof window !== 'undefined' && window.innerWidth >= 768;
    void GPAdMob.updateStickyBanner({ bottomOffset: isIpad ? 0 : 62 }).catch(() => {});
  } else {
    notifyStickyBannerListeners(0);
    void GPAdMob.hideStickyBanner().catch(() => {});
  }
}

export async function iosNotifyTabSwitch(nextTabId = 'prices', prevTabId = 'prices'): Promise<void> {
  if (externalShellAdapter?.onTabSwitch) {
    externalShellAdapter.onTabSwitch(nextTabId, prevTabId);
  }
  if (!isNativeIos() || adFreeCached) return;
  const eligible =
    nextTabId !== prevTabId &&
    !SENSITIVE_MOBILE_TABS.has(nextTabId) &&
    !SENSITIVE_MOBILE_TABS.has(prevTabId);
  try {
    await GPAdMob.notifyTabChanged({ eligibleForInterstitial: eligible });
  } catch {
    // ignore
  }
}

export function registerIosNativeSlotElement(
  slotKey: string,
  el: HTMLElement,
  priority: number,
  targetHeight = 144
): () => void {
  ensureNativeAdLoadListener();
  registeredElements.set(slotKey, { el, priority, targetHeight });
  scheduleIosNativeSlotSync();
  return () => {
    registeredElements.delete(slotKey);
    scheduleIosNativeSlotSync();
  };
}

export function scheduleIosNativeSlotSync(): void {
  if (!isNativeIos()) return;
  if (syncRafId !== null) return;
  syncRafId = window.requestAnimationFrame(() => {
    syncRafId = null;
    if (adFreeCached) {
      void GPAdMob.clearNativeSlots().catch(() => {});
      return;
    }
    const entries = Array.from(registeredElements.entries())
      .sort((a, b) => b[1].priority - a[1].priority)
      .slice(0, 3);

    const scrollY = window.scrollY || window.pageYOffset || 0;
    const scrollX = window.scrollX || window.pageXOffset || 0;
    const isIpadLayout = window.innerWidth >= 768;

    const descriptors: IosNativeSlotDescriptor[] = entries.map(([slotKey, { el, targetHeight }]) => {
      const rect = el.getBoundingClientRect();
      const isFilled = slotFillStates.get(slotKey) === true;
      return {
        slotKey,
        docX: Math.max(8, rect.left + scrollX),
        docY: Math.max(0, rect.top + scrollY),
        width: Math.max(260, rect.width),
        height: Math.max(136, isFilled && rect.height >= 136 ? rect.height : targetHeight),
        visible: isFilled && rect.width > 40 && rect.height > 40,
      };
    });

    void GPAdMob.syncNativeSlots({
      slots: descriptors,
      theme: currentThemeMode,
      isRtl: currentIsRtl,
      topClip: isIpadLayout ? 8 : 52,
      bottomClip: isIpadLayout ? 8 : 66,
    }).catch(() => {});
  });
}

// ============================================================================
// Widget, Biometric, Haptics, Push & Social Login Bridges
// ============================================================================

export async function syncWidgetSelection(country: string, karat: string, lang: string): Promise<void> {
  if (!isNativeIos()) return;
  try {
    await GPWidgetBridge.setSelection({ country, karat, lang });
  } catch {
    // plugin absent on older shells
  }
}

export async function syncWidgetPrices(payload: Record<string, unknown>): Promise<void> {
  if (!isNativeIos()) return;
  try {
    await GPWidgetBridge.setLastPrices({ json: JSON.stringify(payload) });
  } catch {
    // plugin absent on older shells
  }
}

export async function checkBiometry(): Promise<'faceID' | 'touchID' | 'none'> {
  if (!isNativeIos()) return 'none';
  try {
    const res = await GPBiometric.isAvailable();
    return res?.biometryType || 'none';
  } catch {
    return 'none';
  }
}

export async function authenticateBiometric(reason: string): Promise<boolean> {
  if (!isNativeIos()) return true;
  try {
    const res = await GPBiometric.authenticate({ reason });
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}

export async function triggerHaptic(style: 'light' | 'medium' = 'light'): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
    await Haptics.impact({ style: style === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light });
  } catch {
    // ignore
  }
}

export async function shareTextNative(title: string, text: string, url?: string): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { Share } = await import('@capacitor/share');
      await Share.share({ title, text, url });
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.share) {
      await navigator.share({ title, text, url });
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(`${text}${url ? `\n${url}` : ''}`);
    }
  } catch {
    // user cancelled share sheet
  }
}

export async function openExternalUrl(url: string): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { Browser } = await import('@capacitor/browser');
      await Browser.open({ url });
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export async function requestIosPushToken(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const { PushNotifications } = await import('@capacitor/push-notifications');
    const perm = await PushNotifications.requestPermissions();
    if (perm.receive !== 'granted') return null;

    return await new Promise<string | null>((resolve) => {
      let settled = false;
      const done = (val: string | null) => {
        if (!settled) {
          settled = true;
          resolve(val);
        }
      };
      const timer = window.setTimeout(() => done(null), 12000);
      void PushNotifications.addListener('registration', (t) => {
        window.clearTimeout(timer);
        done(t?.value || null);
      });
      void PushNotifications.addListener('registrationError', () => {
        window.clearTimeout(timer);
        done(null);
      });
      void PushNotifications.register();
    });
  } catch {
    return null;
  }
}

let socialInitDone = false;
async function ensureSocialLoginInit(): Promise<any> {
  const { SocialLogin } = await import('@capgo/capacitor-social-login');
  if (!socialInitDone) {
    const webClientId = externalShellAdapter?.googleWebClientId;
    await SocialLogin.initialize({
      apple: {
        clientId: 'com.goldpulselive.live',
        redirectUrl: '',
      },
      google: {
        iOSClientId: '575629263620-67vi74b6gnoscftmbpl6m8vi3bhjc2ou.apps.googleusercontent.com',
        ...(webClientId ? { webClientId } : {}),
      },
    });
    socialInitDone = true;
  }
  return SocialLogin;
}

function generateRawNonce(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function nativeAppleSignIn(): Promise<{ idToken: string; rawNonce?: string; authorizationCode?: string }> {
  const SocialLogin = await ensureSocialLoginInit();
  const rawNonce = generateRawNonce(32);
  const hashedNonce = await sha256Hex(rawNonce);
  const res = await SocialLogin.login({
    provider: 'apple',
    options: { scopes: ['email', 'name'], nonce: hashedNonce },
  });
  const r: any = res?.result || {};
  const idToken = String(r.idToken || '').trim();
  if (!idToken) throw new Error('APPLE_NO_ID_TOKEN');
  return {
    idToken,
    rawNonce,
    authorizationCode: r.authorizationCode || undefined,
  };
}

export async function nativeGoogleSignIn(): Promise<{ idToken: string }> {
  const SocialLogin = await ensureSocialLoginInit();
  const res = await SocialLogin.login({
    provider: 'google',
    options: { scopes: ['email', 'profile'] },
  });
  const r: any = res?.result || {};
  const idToken = String(r.idToken || '').trim();
  if (!idToken) throw new Error('GOOGLE_NO_ID_TOKEN');
  return { idToken };
}
