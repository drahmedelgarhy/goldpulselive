export type ConsentDecisionSource = 'default' | 'banner' | 'external_cmp';

export interface ConsentState {
  decided: boolean;
  analyticsStorage: 'granted' | 'denied';
  adStorage: 'granted' | 'denied';
  adUserData: 'granted' | 'denied';
  adPersonalization: 'granted' | 'denied';
  functionalityStorage: 'granted' | 'denied';
  securityStorage: 'granted';
  source: ConsentDecisionSource;
  updatedAt: string | null;
  tcfString?: string;
}

const STORAGE_KEY = 'gp_consent_v2_state';

type GtagConsentArg = {
  ad_storage: 'granted' | 'denied';
  ad_user_data: 'granted' | 'denied';
  ad_personalization: 'granted' | 'denied';
  analytics_storage: 'granted' | 'denied';
  functionality_storage: 'granted' | 'denied';
  security_storage: 'granted';
  wait_for_update?: number;
};

declare global {
  interface Window {
    __tcfapi?: (...args: any[]) => void;
    googlefc?: Record<string, any>;
  }
}

const DEFAULT_CONSENT_STATE: ConsentState = {
  decided: false,
  analyticsStorage: 'denied',
  adStorage: 'denied',
  adUserData: 'denied',
  adPersonalization: 'denied',
  functionalityStorage: 'granted',
  securityStorage: 'granted',
  source: 'default',
  updatedAt: null,
};

function pushGtagConsent(cmd: 'default' | 'update', state: ConsentState): void {
  if (typeof window === 'undefined') return;
  const win = window as any;
  win.dataLayer = win.dataLayer || [];
  if (typeof win.gtag !== 'function') {
    win.gtag = function () {
      win.dataLayer.push(arguments);
    };
  }
  const payload: GtagConsentArg = {
    ad_storage: state.adStorage,
    ad_user_data: state.adUserData,
    ad_personalization: state.adPersonalization,
    analytics_storage: state.analyticsStorage,
    functionality_storage: state.functionalityStorage,
    security_storage: 'granted',
    ...(cmd === 'default' ? { wait_for_update: 500 } : {}),
  };
  win.gtag('consent', cmd, payload);
}

class ConsentManagerService {
  private state: ConsentState = { ...DEFAULT_CONSENT_STATE };
  private listeners: Set<() => void> = new Set();
  private prefOpenListeners: Set<() => void> = new Set();
  private externalCmpDetected = false;
  private tcfBound = false;
  private tcfPollTimer: number | null = null;
  private initialized = false;

  constructor() {
    this.init();
  }

  private init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    // 1. Always push Consent Mode v2 default-denied immediately
    pushGtagConsent('default', DEFAULT_CONSENT_STATE);

    // 2. Restore saved local consent preference if valid
    try {
      const raw = window.localStorage?.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.decided === 'boolean') {
          this.state = {
            ...DEFAULT_CONSENT_STATE,
            ...parsed,
            securityStorage: 'granted',
          };
          if (this.state.decided) {
            pushGtagConsent('update', this.state);
          }
        }
      }
    } catch {
      // Ignore storage parse failure
    }

    // 3. Detect & bridge Google Funding Choices / IAB TCF v2.2 on Web only (Android native uses UMP SDK directly)
    const isNativeCapacitor =
      typeof (window as any).Capacitor?.isNativePlatform === 'function' &&
      Boolean((window as any).Capacitor.isNativePlatform());
    if (!isNativeCapacitor) {
      this.bindExternalCmpBridge();
      if (!this.tcfBound && typeof window.setInterval === 'function') {
        let attempts = 0;
        this.tcfPollTimer = window.setInterval(() => {
          attempts += 1;
          this.bindExternalCmpBridge();
          if (this.tcfBound || attempts >= 12) {
            if (this.tcfPollTimer !== null) {
              window.clearInterval(this.tcfPollTimer);
              this.tcfPollTimer = null;
            }
          }
        }, 500);
      }
    }
  }

  private bindExternalCmpBridge(): void {
    if (typeof window === 'undefined') return;
    const prevExternal = this.externalCmpDetected;
    if (typeof window.googlefc === 'object' || typeof window.__tcfapi === 'function') {
      this.externalCmpDetected = true;
      if (!prevExternal) {
        this.notify();
      }
    }

    if (!this.tcfBound && typeof window.__tcfapi === 'function') {
      this.tcfBound = true;
      try {
        window.__tcfapi('addEventListener', 2, (tcData: any, success: boolean) => {
          if (!success || !tcData) return;
          if (tcData.eventStatus === 'tcloaded' || tcData.eventStatus === 'useractioncomplete') {
            this.externalCmpDetected = true;
            const p = tcData.purpose?.consents || {};
            const gdprApplies = tcData.gdprApplies !== false;
            const hasStoreAccess = gdprApplies ? p['1'] === true : p['1'] !== false;
            const hasPersonalizedAds = gdprApplies
              ? Boolean(p['1'] === true && p['3'] === true && p['4'] === true)
              : Boolean(p['3'] !== false && p['4'] !== false);
            const hasAnalytics = gdprApplies
              ? Boolean(p['7'] === true || p['8'] === true || p['9'] === true || p['10'] === true)
              : true;

            this.state = {
              decided: tcData.eventStatus === 'useractioncomplete' || Boolean(tcData.tcString),
              adStorage: hasStoreAccess ? 'granted' : 'denied',
              adUserData: hasStoreAccess && hasPersonalizedAds ? 'granted' : 'denied',
              adPersonalization: hasPersonalizedAds ? 'granted' : 'denied',
              analyticsStorage: hasAnalytics ? 'granted' : 'denied',
              functionalityStorage: 'granted',
              securityStorage: 'granted',
              source: 'external_cmp',
              updatedAt: new Date().toISOString(),
              tcfString: typeof tcData.tcString === 'string' ? tcData.tcString : undefined,
            };
            pushGtagConsent('update', this.state);
            this.notify();
          }
        });
      } catch {
        // Non-blocking TCF bridge
      }
    }
  }

  public isExternalCmpActive(): boolean {
    if (typeof window !== 'undefined') {
      if (typeof window.googlefc === 'object' || typeof window.__tcfapi === 'function') {
        this.externalCmpDetected = true;
      }
    }
    return this.externalCmpDetected;
  }

  public getState(): ConsentState {
    return { ...this.state };
  }

  public hasUserDecided(): boolean {
    return this.state.decided;
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  public onOpenPreferences(fn: () => void): () => void {
    this.prefOpenListeners.add(fn);
    return () => this.prefOpenListeners.delete(fn);
  }

  private notify(): void {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore
      }
    });
  }

  private persistAndBroadcast(next: ConsentState): void {
    this.state = next;
    try {
      window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    pushGtagConsent('update', next);
    this.notify();
  }

  public acceptAll(): void {
    this.persistAndBroadcast({
      decided: true,
      analyticsStorage: 'granted',
      adStorage: 'granted',
      adUserData: 'granted',
      adPersonalization: 'granted',
      functionalityStorage: 'granted',
      securityStorage: 'granted',
      source: 'banner',
      updatedAt: new Date().toISOString(),
    });
  }

  public rejectNonEssential(): void {
    this.persistAndBroadcast({
      decided: true,
      analyticsStorage: 'denied',
      adStorage: 'denied',
      adUserData: 'denied',
      adPersonalization: 'denied',
      functionalityStorage: 'granted',
      securityStorage: 'granted',
      source: 'banner',
      updatedAt: new Date().toISOString(),
    });
  }

  public saveCustom(opts: { analytics: boolean; adPersonalization: boolean }): void {
    const allowPersonalized = Boolean(opts.adPersonalization);
    this.persistAndBroadcast({
      decided: true,
      analyticsStorage: opts.analytics ? 'granted' : 'denied',
      adStorage: allowPersonalized ? 'granted' : 'denied',
      adUserData: allowPersonalized ? 'granted' : 'denied',
      adPersonalization: allowPersonalized ? 'granted' : 'denied',
      functionalityStorage: 'granted',
      securityStorage: 'granted',
      source: 'banner',
      updatedAt: new Date().toISOString(),
    });
  }

  public openPreferences(): void {
    if (typeof window !== 'undefined' && typeof (window.googlefc as any)?.callbackQueue !== 'undefined') {
      try {
        if (typeof (window.googlefc as any)?.showRevocationMessage === 'function') {
          (window.googlefc as any).showRevocationMessage();
          return;
        }
      } catch {
        // fallback to internal modal
      }
    }
    this.prefOpenListeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore
      }
    });
  }
}

export const consentManagerService = new ConsentManagerService();
export default consentManagerService;
