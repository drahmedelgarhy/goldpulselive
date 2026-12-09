import { admobService } from './admobService';
import { adsManagerService, type AdItem } from './adsManagerService';
import { adsenseComplianceManager } from './adsenseComplianceManager';
import { consentManagerService } from './consentManagerService';
import { googlePlayBillingService } from './googlePlayBillingService';
import { isEligibleNaturalTransition } from '../config/admobConfig';
import { isNativeCapacitorApp } from './appLanguageBoot';

export interface WebInterstitialCreative {
  id: string;
  adItem?: AdItem;
}

export const WEB_INTERSTITIAL_PACING = {
  /** Minimum 15s session age so cold launch never displays an interstitial. */
  MIN_SESSION_AGE_MS: 15_000,
  /** Requires natural transitions between pages/sections (never on every click). */
  MIN_ELIGIBLE_TRANSITIONS: 2,
  /** Minimum 15s cooldown between interstitial opportunities (strictly natural-transition gated, zero forced timer). */
  COOLDOWN_MS: 15_000,
  /** Session cap respecting Google AdSense/AdMob frequency limits. */
  MAX_PER_SESSION: 6,
  RAPID_CLICK_LOCK_MS: 900,
} as const;

export function isUserTypingOrSubmittingForm(): boolean {
  if (typeof document === 'undefined') return false;
  const active = document.activeElement as HTMLElement | null;
  if (!active) return false;
  const tag = active.tagName?.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (active.isContentEditable) return true;
  return false;
}

const SESSION_STORAGE_KEY = 'gp_nav_interstitial_state_v1';

interface PersistedPacingState {
  sessionStartMs: number;
  eligibleTransitions: number;
  shownCount: number;
  lastShownAtMs: number;
}

class NavigationInterstitialCoordinator {
  private navLockUntilMs = 0;
  private activeWebCreative: WebInterstitialCreative | null = null;
  private pendingOnClose: (() => void) | null = null;
  private listeners = new Set<() => void>();
  private state: PersistedPacingState = this.loadSessionState();

  private loadSessionState(): PersistedPacingState {
    const fallback: PersistedPacingState = {
      sessionStartMs: Date.now(),
      eligibleTransitions: 0,
      shownCount: 0,
      lastShownAtMs: 0,
    };
    if (typeof window === 'undefined') return fallback;
    try {
      const raw = window.sessionStorage?.getItem(SESSION_STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;
      return {
        sessionStartMs: Number(parsed.sessionStartMs) || Date.now(),
        eligibleTransitions: Math.max(0, Number(parsed.eligibleTransitions) || 0),
        shownCount: Math.max(0, Number(parsed.shownCount) || 0),
        lastShownAtMs: Math.max(0, Number(parsed.lastShownAtMs) || 0),
      };
    } catch {
      return fallback;
    }
  }

  private saveSessionState(): void {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage?.setItem(SESSION_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // ignore storage errors
    }
  }

  public subscribe(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private notify(): void {
    this.listeners.forEach((cb) => {
      try {
        cb();
      } catch {
        // ignore
      }
    });
  }

  public getActiveWebCreative(): WebInterstitialCreative | null {
    return this.activeWebCreative;
  }

  public dismissWebInterstitial(): void {
    const cb = this.pendingOnClose;
    this.activeWebCreative = null;
    this.pendingOnClose = null;
    this.notify();
    if (cb) {
      try {
        cb();
      } catch {
        // ignore
      }
    }
  }

  /**
   * Executes a user-initiated route transition with policy-compliant Interstitial handling:
   * - Rapid-click debounced so double taps never stack multiple navigations or multiple ads.
   * - Never runs on browser Back/Forward (`popstate` calls `setRoute` directly, not this helper).
   * - Never blocks checkout, auth, AI chart analysis, or restricted routes.
   * - Navigates IMMEDIATELY when the ad closes OR immediately if no ad is ready / frequency-capped.
   */
  public async navigateWithOptionalInterstitial(params: {
    fromTab: string;
    toTab: string;
    targetRouteType: string;
    isDashboardTile?: boolean;
    hasActiveOverlayOrFlow: boolean;
    performNavigate: () => void;
  }): Promise<{ navigated: boolean; adShown: boolean }> {
    const now = Date.now();
    if (now < this.navLockUntilMs) {
      return { navigated: false, adShown: false };
    }
    this.navLockUntilMs = now + WEB_INTERSTITIAL_PACING.RAPID_CLICK_LOCK_MS;

    const { fromTab, toTab, targetRouteType, isDashboardTile, hasActiveOverlayOrFlow, performNavigate } = params;

    // Restricted, overlay-blocked, or ad-free users ALWAYS navigate instantaneously in 0ms
    const isAdFree = Boolean(
      googlePlayBillingService.getCachedEntitlements().no_ads || admobService.isAdFreeEntitled()
    );
    if (
      hasActiveOverlayOrFlow ||
      isAdFree ||
      isUserTypingOrSubmittingForm() ||
      this.activeWebCreative !== null ||
      !isEligibleNaturalTransition(fromTab, toTab, targetRouteType)
    ) {
      performNavigate();
      this.navLockUntilMs = 0;
      return { navigated: true, adShown: false };
    }

    // 1. Native Android App: Show preloaded native AdMob Interstitial if ready & eligible, then navigate immediately on close!
    if (isNativeCapacitorApp() && admobService.isSupportedNative()) {
      let adShown = false;
      try {
        adShown = isDashboardTile
          ? await admobService.onDashboardTileTransition(toTab, targetRouteType)
          : await admobService.onNaturalTabTransition(fromTab, toTab, targetRouteType);
      } catch {
        adShown = false;
      } finally {
        performNavigate();
        this.navLockUntilMs = 0;
      }
      return { navigated: true, adShown };
    }

    // 2. Website Browser: Enforce frequency capping + check if a non-intrusive interstitial creative is ready
    this.state.eligibleTransitions += 1;
    this.saveSessionState();

    const sessionAge = now - this.state.sessionStartMs;
    const cooldownElapsed =
      this.state.lastShownAtMs > 0 ? now - this.state.lastShownAtMs : Number.MAX_SAFE_INTEGER;

    const withinCap =
      sessionAge >= WEB_INTERSTITIAL_PACING.MIN_SESSION_AGE_MS &&
      this.state.eligibleTransitions >= WEB_INTERSTITIAL_PACING.MIN_ELIGIBLE_TRANSITIONS &&
      this.state.shownCount < WEB_INTERSTITIAL_PACING.MAX_PER_SESSION &&
      cooldownElapsed >= WEB_INTERSTITIAL_PACING.COOLDOWN_MS &&
      adsenseComplianceManager.canRenderAds();

    if (!withinCap) {
      performNavigate();
      this.navLockUntilMs = 0;
      return { navigated: true, adShown: false };
    }

    const consent = consentManagerService.getState();
    const consentGranted =
      (consent.decided && consent.adStorage === 'granted') || consentManagerService.isExternalCmpActive();
    // Strictly use ONLY popup-entry interstitial creatives (never hijack in-content 'after-hero' banners!)
    const configuredAd = adsManagerService.getActiveAdForPlacement('popup-entry');

    // If no configured CMS interstitial creative is active, execute navigation immediately in 0ms
    // WITHOUT consuming interstitial session cap or cooldown!
    if (!configuredAd || !consentGranted) {
      performNavigate();
      this.navLockUntilMs = 0;
      return { navigated: true, adShown: false };
    }

    // Present configured CMS Interstitial and navigate immediately when user closes/skips it
    this.state.lastShownAtMs = now;
    this.state.shownCount += 1;
    this.saveSessionState();
    this.activeWebCreative = { id: configuredAd.id, adItem: configuredAd };
    this.pendingOnClose = () => {
      performNavigate();
    };
    this.navLockUntilMs = 0;
    this.notify();
    return { navigated: true, adShown: true };
  }

  public getDiagnostics() {
    return {
      ...this.state,
      hasActiveWebCreative: Boolean(this.activeWebCreative),
    };
  }
}

export const navigationInterstitialCoordinator = new NavigationInterstitialCoordinator();
