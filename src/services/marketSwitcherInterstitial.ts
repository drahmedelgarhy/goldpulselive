import { admobService } from './admobService';
import { googlePlayBillingService } from './googlePlayBillingService';
import { ga4Service } from './ga4Service';
import { isNativeCapacitorApp } from './appLanguageBoot';

export type HomepageMarketTab = 'gold' | 'silver' | 'forex';

export const MARKET_SWITCHER_AD_PACING = {
  /**
   * Permanently disabled per AdMob Invalid Traffic (Accidental Clicks) policy:
   * inline sub-tab switches ([Gold | Silver | Forex]) update in-place content and MUST NEVER pop full-screen ads.
   */
  INLINE_SUBTAB_INTERSTITIAL_ENABLED: false,
  /** Never show an interstitial on cold boot. */
  MIN_SESSION_AGE_MS: 12_000,
  /** Require at least 2 real market switches before the first interstitial opportunity. */
  MIN_SWITCHES_BEFORE_AD: 2,
  /** Minimum 90s cooldown between market-switch interstitials so switching feels fast and respectful. */
  COOLDOWN_MS: 90_000,
  /** Strict session ceiling for market-switch interstitials. */
  MAX_PER_SESSION: 3,
} as const;

export interface MarketSwitcherAdStats {
  totalSwitches: number;
  requests: number;
  preloads: number;
  shown: number;
  skippedCapped: number;
  skippedPremium: number;
  skippedNotReady: number;
  skippedLoadingOrError: number;
  failed: number;
  lastShownAtMs: number;
}

export interface MarketSwitchEligibilityInput {
  nowMs: number;
  sessionStartMs: number;
  switchesSinceLastAd: number;
  shownCount: number;
  lastShownAtMs: number;
  isPremiumAdFree: boolean;
  isLoadingOrError: boolean;
  isNativeAndroid: boolean;
}

export type MarketSwitchEligibilityReason =
  | 'eligible'
  | 'inline_subtab_disabled'
  | 'premium_ad_free'
  | 'loading_or_error'
  | 'non_native_web'
  | 'session_age_capped'
  | 'switch_count_capped'
  | 'cooldown_capped'
  | 'session_cap_reached';

/**
 * Pure deterministic policy evaluator (covered by automated tests).
 */
export function evaluateMarketSwitchAdEligibility(
  input: MarketSwitchEligibilityInput
): { eligible: boolean; reason: MarketSwitchEligibilityReason } {
  if (input.isPremiumAdFree) return { eligible: false, reason: 'premium_ad_free' };
  if (input.isLoadingOrError) return { eligible: false, reason: 'loading_or_error' };
  if (!input.isNativeAndroid) return { eligible: false, reason: 'non_native_web' };
  if (input.shownCount >= MARKET_SWITCHER_AD_PACING.MAX_PER_SESSION) {
    return { eligible: false, reason: 'session_cap_reached' };
  }
  if (!MARKET_SWITCHER_AD_PACING.INLINE_SUBTAB_INTERSTITIAL_ENABLED) {
    return { eligible: false, reason: 'inline_subtab_disabled' };
  }
  if (input.nowMs - input.sessionStartMs < MARKET_SWITCHER_AD_PACING.MIN_SESSION_AGE_MS) {
    return { eligible: false, reason: 'session_age_capped' };
  }
  if (input.switchesSinceLastAd < MARKET_SWITCHER_AD_PACING.MIN_SWITCHES_BEFORE_AD) {
    return { eligible: false, reason: 'switch_count_capped' };
  }
  if (
    input.lastShownAtMs > 0 &&
    input.nowMs - input.lastShownAtMs < MARKET_SWITCHER_AD_PACING.COOLDOWN_MS
  ) {
    return { eligible: false, reason: 'cooldown_capped' };
  }
  return { eligible: true, reason: 'eligible' };
}

class MarketSwitcherInterstitialController {
  private sessionStartMs = Date.now();
  private switchesSinceLastAd = 0;
  private stats: MarketSwitcherAdStats = {
    totalSwitches: 0,
    requests: 0,
    preloads: 0,
    shown: 0,
    skippedCapped: 0,
    skippedPremium: 0,
    skippedNotReady: 0,
    skippedLoadingOrError: 0,
    failed: 0,
    lastShownAtMs: 0,
  };

  public getStats(): MarketSwitcherAdStats {
    return { ...this.stats };
  }

  public isPremiumAdFree(): boolean {
    try {
      return Boolean(
        googlePlayBillingService.getCachedEntitlements().no_ads || admobService.isAdFreeEntitled()
      );
    } catch {
      return Boolean(admobService.isAdFreeEntitled());
    }
  }

  public preloadInBackground(): void {
    if (!MARKET_SWITCHER_AD_PACING.INLINE_SUBTAB_INTERSTITIAL_ENABLED) return;
    if (this.isPremiumAdFree()) return;
    if (!isNativeCapacitorApp() || !admobService.isSupportedNative()) return;
    this.stats.preloads += 1;
    void admobService.preloadInterstitialIfEligible().catch(() => undefined);
  }

  /**
   * Inline sub-tab switcher guard:
   * - Permanently disabled (`INLINE_SUBTAB_INTERSTITIAL_ENABLED === false`) to prevent delayed tap-under IVT
   *   when users rapidly tap between [Gold | Silver | Forex] sub-tabs on the Homepage.
   */
  public onMarketSwitched(params: {
    from: HomepageMarketTab;
    to: HomepageMarketTab;
    isLoadingOrError: boolean;
  }): { attempted: boolean; reason: MarketSwitchEligibilityReason } {
    if (params.from === params.to) {
      return { attempted: false, reason: 'inline_subtab_disabled' };
    }

    this.stats.totalSwitches += 1;
    this.switchesSinceLastAd += 1;

    const isPremium = this.isPremiumAdFree();
    const isNative = isNativeCapacitorApp() && admobService.isSupportedNative();
    const check = evaluateMarketSwitchAdEligibility({
      nowMs: Date.now(),
      sessionStartMs: this.sessionStartMs,
      switchesSinceLastAd: this.switchesSinceLastAd,
      shownCount: this.stats.shown,
      lastShownAtMs: this.stats.lastShownAtMs,
      isPremiumAdFree: isPremium,
      isLoadingOrError: params.isLoadingOrError,
      isNativeAndroid: isNative,
    });

    if (!check.eligible) {
      if (check.reason === 'premium_ad_free') this.stats.skippedPremium += 1;
      else if (check.reason === 'loading_or_error') this.stats.skippedLoadingOrError += 1;
      else this.stats.skippedCapped += 1;
      return { attempted: false, reason: check.reason };
    }

    this.stats.requests += 1;

    // Non-blocking: only show if ALREADY preloaded & ready in native AdMob Mediation
    void admobService
      .onNaturalTabTransition(
        `home_market_${params.from}`,
        `home_market_${params.to}`,
        'home'
      )
      .then((shown) => {
        if (shown) {
          this.stats.shown += 1;
          this.stats.lastShownAtMs = Date.now();
          this.switchesSinceLastAd = 0;
          try {
            ga4Service.trackEvent('market_switcher_interstitial_shown', {
              from_market: params.from,
              to_market: params.to,
              total_switches: this.stats.totalSwitches,
            });
          } catch {
            // ignore analytics errors
          }
        } else {
          this.stats.skippedNotReady += 1;
        }
      })
      .catch(() => {
        this.stats.failed += 1;
      });

    return { attempted: true, reason: 'eligible' };
  }
}

export const marketSwitcherInterstitial = new MarketSwitcherInterstitialController();
