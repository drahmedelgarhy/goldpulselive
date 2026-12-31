import { Capacitor, registerPlugin } from '@capacitor/core';
import { resolveApiUrl } from './capacitorRuntimeBridge';
import {
  YANDEX_APP_ID,
  YANDEX_PRODUCTION_AD_UNITS,
  isYandexDemoUnitId,
} from '../config/yandexAdsConfig';
import type { AdMobBannerVariant, AdMobNativeVariant } from './admobSlotCoordinatorCore';

export interface GoldPriceYandexDiagnostics {
  provider: 'yandex';
  appId: string;
  sdkVersion: string;
  initialized: boolean;
  sdkReady: boolean;
  yandexRuntimeEnabled: boolean;
  ownershipVerified: boolean;
  isTestAds: boolean;
  isDebuggable: boolean;
  isEmulator: boolean;
  nonPersonalizedOnly: boolean;
  adsAllowedByRoute: boolean;
  premiumAdFree: boolean;
  ssvSupported: false;
  allowUnverifiedTokenRewards: false;
  bannerUnitId: string;
  nativeUnitId: string;
  rewardedUnitId: string;
  interstitialUnitId: string;
  appOpenUnitId: string;
  bannerVisible: boolean;
  bannerLoaded: boolean;
  bannerStatus: string;
  bannerSlotKey: string;
  bannerVariant: string;
  nativeVisible: boolean;
  nativeLoaded: boolean;
  nativeStatus: string;
  nativeSlotKey: string;
  nativeVariant: string;
  interstitialReady: boolean;
  interstitialStatus: string;
  interstitialShownCount: number;
  rewardedReady: boolean;
  rewardedStatus: string;
  appOpenReady: boolean;
  appOpenStatus: string;
}

export interface GoldPriceYandexPluginInterface {
  initialize(options: {
    testMode?: boolean;
    ownershipVerified?: boolean;
    yandexEnabled?: boolean;
    nonPersonalizedOnly?: boolean;
    isLightTheme?: boolean;
    adsAllowed?: boolean;
    language?: 'ar' | 'en';
    premiumAdFree?: boolean;
    interstitialCooldownSec?: number;
    interstitialMaxPerSession?: number;
    appOpenCooldownSec?: number;
    rewardedGraceSec?: number;
    appId?: string;
    bannerUnitId?: string;
    nativeUnitId?: string;
    interstitialUnitId?: string;
    rewardedUnitId?: string;
    appOpenUnitId?: string;
  }): Promise<GoldPriceYandexDiagnostics>;
  setConfig(options: {
    yandexEnabled?: boolean;
    ownershipVerified?: boolean;
    premiumAdFree?: boolean;
    interstitialCooldownSec?: number;
    interstitialMaxPerSession?: number;
    appOpenCooldownSec?: number;
    rewardedGraceSec?: number;
    appId?: string;
    bannerUnitId?: string;
    nativeUnitId?: string;
    interstitialUnitId?: string;
    rewardedUnitId?: string;
    appOpenUnitId?: string;
  }): Promise<GoldPriceYandexDiagnostics>;
  updateConsentPreferences(options: { nonPersonalizedOnly: boolean }): Promise<{ nonPersonalizedOnly: boolean }>;
  setRouteAndOverlayState(options: {
    adsAllowed: boolean;
    isLightTheme: boolean;
    topClipDp: number;
    bottomClipDp: number;
    language?: 'ar' | 'en';
  }): Promise<GoldPriceYandexDiagnostics>;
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
  }): Promise<{ visible: boolean; status?: string }>;
  hideBannerSlot(): Promise<{ hidden: boolean }>;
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
  }): Promise<{ visible: boolean; status?: string }>;
  hideNativeSlot(): Promise<{ hidden: boolean }>;
  preloadInterstitial(): Promise<{ ready: boolean; status: string }>;
  showInterstitialIfReady(): Promise<{
    shown: boolean;
    dismissed?: boolean;
    reason?: string;
    adUnitId?: string;
  }>;
  preloadRewarded(): Promise<{ ready: boolean; status: string }>;
  showRewardedVideo(options: {
    sessionNonce: string;
  }): Promise<{
    shown: boolean;
    adImpression: boolean;
    completed: boolean;
    rewardAmount?: number;
    rewardType?: string;
    adUnitId?: string;
    sessionNonce?: string;
    isTestAds?: boolean;
    ssvSupported?: false;
    reason?: string;
  }>;
  preloadAppOpen(): Promise<{ ready: boolean; status: string }>;
  debugTriggerAppOpenCheck(options?: { simulateWarmResume?: boolean }): Promise<
    GoldPriceYandexDiagnostics & { shown: boolean }
  >;
  getDiagnostics(): Promise<GoldPriceYandexDiagnostics>;
  addListener(
    eventName: string,
    listenerFunc: (data: any) => void
  ): Promise<{ remove: () => Promise<void> }>;
}

const GoldPriceYandexAds = registerPlugin<GoldPriceYandexPluginInterface>('GoldPriceYandexAds');

class YandexAdsService {
  private consumedNonces = new Set<string>();

  public isSupportedNative(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      return (
        Capacitor.isNativePlatform() &&
        Capacitor.getPlatform() === 'android' &&
        Capacitor.isPluginAvailable('GoldPriceYandexAds')
      );
    } catch {
      return false;
    }
  }

  public get plugin(): GoldPriceYandexPluginInterface {
    return GoldPriceYandexAds;
  }

  public getAppId(): string {
    return YANDEX_APP_ID;
  }

  public getProductionUnits() {
    return YANDEX_PRODUCTION_AD_UNITS;
  }

  public async getDiagnostics(): Promise<GoldPriceYandexDiagnostics | null> {
    if (!this.isSupportedNative()) return null;
    try {
      return await GoldPriceYandexAds.getDiagnostics();
    } catch {
      return null;
    }
  }

  public async watchRewardedForSingleViewUnlock(language: 'ar' | 'en' = 'ar'): Promise<{
    ok: boolean;
    shown: boolean;
    completed: boolean;
    unlocked: boolean;
    tokenAwarded: false;
    isTestAd?: boolean;
    sessionNonce?: string;
    message: string;
  }> {
    const isAr = language === 'ar';
    if (!this.isSupportedNative()) {
      return {
        ok: false,
        shown: false,
        completed: false,
        unlocked: false,
        tokenAwarded: false,
        message: isAr
          ? 'مشاهدة إعلانات الفيديو متاحة داخل تطبيق نبض الذهب مباشر فقط.'
          : 'Rewarded video ads are available inside the GoldPulse Live app only.',
      };
    }

    try {
      const sessRes = await fetch(resolveApiUrl('/api/ads/yandex/reward-session'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const sessJson = await sessRes.json().catch(() => null);
      if (!sessRes.ok || !sessJson?.success || !sessJson?.sessionNonce || !sessJson?.signature) {
        return {
          ok: false,
          shown: false,
          completed: false,
          unlocked: false,
          tokenAwarded: false,
          message:
            sessJson?.error ||
            (isAr
              ? 'تعذر بدء جلسة إعلان الفيديو حالياً.'
              : 'Unable to start a rewarded ad session right now.'),
        };
      }

      const { sessionNonce, signature } = sessJson as { sessionNonce: string; signature: string };
      if (this.consumedNonces.has(sessionNonce)) {
        return {
          ok: false,
          shown: false,
          completed: false,
          unlocked: false,
          tokenAwarded: false,
          message: isAr ? 'تم استهلاك هذه الجلسة مسبقاً.' : 'This session was already consumed.',
        };
      }

      const playRes = await GoldPriceYandexAds.showRewardedVideo({ sessionNonce });
      if (!playRes?.shown || !playRes.completed || !playRes.adImpression) {
        return {
          ok: false,
          shown: Boolean(playRes?.shown),
          completed: false,
          unlocked: false,
          tokenAwarded: false,
          message: isAr
            ? 'لم يكتمل عرض إعلان الفيديو.'
            : 'Rewarded video did not complete.',
        };
      }

      const effectiveUnitId = String(playRes.adUnitId || '');
      const verifyRes = await fetch(resolveApiUrl('/api/ads/yandex/verify-session'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionNonce,
          signature,
          adUnitId: effectiveUnitId,
          adShown: Boolean(playRes.shown),
          adImpression: Boolean(playRes.adImpression),
          earnedReward: Boolean(playRes.completed),
          purpose: 'single_view_unlock',
        }),
      });
      const verifyJson = await verifyRes.json().catch(() => null);
      if (!verifyRes.ok || !verifyJson?.unlocked) {
        return {
          ok: false,
          shown: true,
          completed: true,
          unlocked: false,
          tokenAwarded: false,
          message:
            verifyJson?.error ||
            (isAr ? 'تعذر تأكيد اكتمال مشاهدة الفيديو.' : 'Could not verify video completion.'),
        };
      }

      this.consumedNonces.add(sessionNonce);
      return {
        ok: true,
        shown: true,
        completed: true,
        unlocked: true,
        tokenAwarded: false,
        isTestAd: Boolean(playRes.isTestAds || isYandexDemoUnitId(effectiveUnitId) || verifyJson.isTestAd),
        sessionNonce,
        message: isAr ? 'تم التحقق من اكتمال الفيديو بنجاح.' : 'Video completion verified.',
      };
    } catch {
      return {
        ok: false,
        shown: false,
        completed: false,
        unlocked: false,
        tokenAwarded: false,
        message: isAr ? 'حدث خطأ في الشبكة أثناء التحقق.' : 'A network error occurred.',
      };
    }
  }
}

export const yandexAdsService = new YandexAdsService();
