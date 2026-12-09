import { Capacitor, registerPlugin } from '@capacitor/core';
import { resolveApiUrl } from './capacitorRuntimeBridge';
import { consentManagerService } from './consentManagerService';

export type ClientAnalyticsPlatform = 'web' | 'android_app';

interface GoldPriceAnalyticsNativePlugin {
  logEvent(options: { name: string; params?: Record<string, string | number | boolean> }): Promise<{
    logged: boolean;
    event?: string;
    reason?: string;
  }>;
  logScreenView(options: {
    screenName: string;
    screenClass?: string;
    language?: string;
    country?: string;
    pageType?: string;
  }): Promise<{ logged: boolean; screenName?: string }>;
  setConsent(options: {
    analyticsStorage: boolean;
    adStorage: boolean;
    adUserData: boolean;
    adPersonalization: boolean;
  }): Promise<{ updated: boolean }>;
  setUserProperties(options: { properties: Record<string, string> }): Promise<{ updated: boolean; count: number }>;
}

const GoldPriceAnalytics = registerPlugin<GoldPriceAnalyticsNativePlugin>('GoldPriceAnalytics');

const ANON_VISITOR_STORAGE_KEY = 'gp_anon_visitor_v1';
const ANON_SESSION_STORAGE_KEY = 'gp_anon_session_v1';
const SESSION_TTL_MS = 30 * 60 * 1000;

const PII_KEY_PATTERN = /(email|mail|phone|mobile|tel|password|secret|token|jwt|auth|address|full_?name|username|user_?id|uid)/i;
const PII_VALUE_PATTERN = /(@|bearer\s+[a-z0-9._-]+|eyJ[a-zA-Z0-9_-]{10,})/i;

function randomAnonToken(prefix: string): string {
  try {
    const arr = new Uint8Array(10);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(arr);
      return `${prefix}_${Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')}`;
    }
  } catch {
    // fallback
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function getOrCreateVisitorKey(): string {
  if (typeof localStorage === 'undefined') return 'ephemeral_v';
  try {
    const existing = localStorage.getItem(ANON_VISITOR_STORAGE_KEY);
    if (existing && existing.length >= 8 && existing.length <= 64) {
      return existing;
    }
    const created = randomAnonToken('gpv');
    localStorage.setItem(ANON_VISITOR_STORAGE_KEY, created);
    return created;
  } catch {
    return 'ephemeral_v';
  }
}

function getOrCreateSessionKey(): string {
  if (typeof sessionStorage === 'undefined') return 'ephemeral_s';
  try {
    const now = Date.now();
    const raw = sessionStorage.getItem(ANON_SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.id && Number(parsed.exp) > now) {
        sessionStorage.setItem(
          ANON_SESSION_STORAGE_KEY,
          JSON.stringify({ id: parsed.id, exp: now + SESSION_TTL_MS })
        );
        return String(parsed.id);
      }
    }
    const created = randomAnonToken('gps');
    sessionStorage.setItem(
      ANON_SESSION_STORAGE_KEY,
      JSON.stringify({ id: created, exp: now + SESSION_TTL_MS })
    );
    return created;
  } catch {
    return 'ephemeral_s';
  }
}

export function sanitizeAnalyticsParams(
  raw?: Record<string, any>
): Record<string, string | number | boolean> {
  const clean: Record<string, string | number | boolean> = {};
  if (!raw || typeof raw !== 'object') return clean;
  for (const [k, v] of Object.entries(raw)) {
    if (!k || PII_KEY_PATTERN.test(k)) continue;
    if (v === null || v === undefined) continue;
    if (typeof v === 'boolean') {
      clean[k] = v;
    } else if (typeof v === 'number' && Number.isFinite(v)) {
      clean[k] = Number(v.toFixed(4));
    } else if (typeof v === 'string') {
      const trimmed = v.trim();
      if (!trimmed || PII_VALUE_PATTERN.test(trimmed)) continue;
      clean[k] = trimmed.slice(0, 100);
    }
  }
  return clean;
}

class PlatformAnalyticsService {
  private lastBeaconBySig = new Map<string, number>();

  public isAndroidNative(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
    } catch {
      return false;
    }
  }

  public getPlatform(): ClientAnalyticsPlatform {
    return this.isAndroidNative() ? 'android_app' : 'web';
  }

  public isConsentGranted(): boolean {
    const state = consentManagerService.getState();
    if (state.decided && state.analyticsStorage === 'denied') {
      return false;
    }
    return true;
  }

  public syncNativeConsent(): void {
    if (!this.isAndroidNative()) return;
    try {
      if (!Capacitor.isPluginAvailable('GoldPriceAnalytics')) return;
      const c = consentManagerService.getState();
      const analyticsOk = !(c.decided && c.analyticsStorage === 'denied');
      const adOk = !(c.decided && c.adPersonalization === 'denied');
      void GoldPriceAnalytics.setConsent({
        analyticsStorage: analyticsOk,
        adStorage: adOk,
        adUserData: adOk,
        adPersonalization: adOk,
      }).catch(() => undefined);
    } catch {
      // ignore if native bridge unavailable
    }
  }

  public sendFirstPartyCollect(
    event: string,
    path: string,
    params?: Record<string, string | number | boolean>
  ): void {
    if (typeof window === 'undefined') return;
    if (!this.isConsentGranted()) return;
    if (String(path || '').toLowerCase().startsWith('/admin')) return;

    const now = Date.now();
    const dedupeSig = `${event}|${path}|${params?.country || ''}|${params?.karat || ''}|${params?.tool || ''}|${params?.status || ''}`;
    const prevTs = this.lastBeaconBySig.get(dedupeSig) || 0;
    if (now - prevTs < 800) return;
    this.lastBeaconBySig.set(dedupeSig, now);
    if (this.lastBeaconBySig.size > 150) {
      this.lastBeaconBySig.clear();
    }

    const payload = {
      event,
      platform: this.getPlatform(),
      path: path || (window.location?.pathname || '/'),
      referrer: typeof document !== 'undefined' ? (document.referrer || '').slice(0, 180) : '',
      visitorKey: getOrCreateVisitorKey(),
      sessionKey: getOrCreateSessionKey(),
      params: params || {},
    };

    const endpoint = resolveApiUrl('/api/analytics/collect');
    const bodyText = JSON.stringify(payload);

    try {
      if (!this.isAndroidNative() && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([bodyText], { type: 'application/json' });
        if (navigator.sendBeacon(endpoint, blob)) {
          return;
        }
      }
    } catch {
      // fallback to keepalive fetch
    }

    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bodyText,
      keepalive: true,
    }).catch(() => undefined);
  }

  public logNativeScreen(params: {
    screenName: string;
    language?: string;
    country?: string;
    pageType?: string;
  }): void {
    if (!this.isAndroidNative() || !this.isConsentGranted()) return;
    try {
      if (!Capacitor.isPluginAvailable('GoldPriceAnalytics')) return;
      void GoldPriceAnalytics.logScreenView({
        screenName: params.screenName,
        screenClass: 'MainActivity',
        language: params.language || 'ar',
        country: params.country || 'global',
        pageType: params.pageType || 'market_page',
      }).catch(() => undefined);
    } catch {
      // non-blocking
    }
  }

  public logNativeEvent(name: string, params?: Record<string, string | number | boolean>): void {
    if (!this.isAndroidNative() || !this.isConsentGranted()) return;
    try {
      if (!Capacitor.isPluginAvailable('GoldPriceAnalytics')) return;
      void GoldPriceAnalytics.logEvent({
        name,
        params: params || {},
      }).catch(() => undefined);
    } catch {
      // non-blocking
    }
  }
}

export const platformAnalyticsService = new PlatformAnalyticsService();
