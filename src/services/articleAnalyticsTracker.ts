import { Capacitor } from '@capacitor/core';
import { resolveApiUrl } from './capacitorRuntimeBridge';
import { consentManagerService } from './consentManagerService';

export type ClientArticlePlatform = 'web' | 'android_app' | 'ios_app';
export type ClientArticleDeviceType = 'mobile' | 'tablet' | 'desktop';
export type ClientArticleContentType = 'cms_news' | 'encyclopedia' | 'academy' | 'knowledge';

export interface ArticleTrackDescriptor {
  articleId: string;
  articleSlug: string;
  articleTitle?: string;
  articleType?: ClientArticleContentType;
}

const ANON_VISITOR_STORAGE_KEY = 'gp_anon_visitor_v1';
const ANON_SESSION_STORAGE_KEY = 'gp_anon_session_v1';
const PUSH_ATTR_SESSION_KEY = 'gp_push_article_attr_v1';
const SESSION_TTL_MS = 30 * 60 * 1000;
const PUSH_ATTR_TTL_MS = 90 * 1000;
const IDLE_THRESHOLD_MS = 30 * 1000;

function randomToken(prefix: string): string {
  try {
    const arr = new Uint8Array(12);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(arr);
      return `${prefix}_${Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')}`;
    }
  } catch {
    // fallback
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

function getOrCreateAnonymousViewerId(): string {
  if (typeof localStorage === 'undefined') return 'ephemeral_v';
  try {
    const existing = localStorage.getItem(ANON_VISITOR_STORAGE_KEY);
    if (existing && existing.length >= 8 && existing.length <= 64) return existing;
    const created = randomToken('gpv');
    localStorage.setItem(ANON_VISITOR_STORAGE_KEY, created);
    return created;
  } catch {
    return 'ephemeral_v';
  }
}

function getOrCreateSessionId(): string {
  if (typeof sessionStorage === 'undefined') return 'ephemeral_s';
  try {
    const now = Date.now();
    const raw = sessionStorage.getItem(ANON_SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.id && Number(parsed.exp) > now) {
        sessionStorage.setItem(ANON_SESSION_STORAGE_KEY, JSON.stringify({ id: parsed.id, exp: now + SESSION_TTL_MS }));
        return String(parsed.id);
      }
    }
    const created = randomToken('gps');
    sessionStorage.setItem(ANON_SESSION_STORAGE_KEY, JSON.stringify({ id: created, exp: now + SESSION_TTL_MS }));
    return created;
  } catch {
    return 'ephemeral_s';
  }
}

export function detectArticlePlatform(): ClientArticlePlatform {
  if (typeof window === 'undefined') return 'web';
  try {
    if (Capacitor.isNativePlatform()) {
      const plat = Capacitor.getPlatform();
      if (plat === 'android') return 'android_app';
      if (plat === 'ios') return 'ios_app';
    }
  } catch {
    // fallback to UA/web
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (/goldprice-android|day\.goldprice\.app/i.test(ua)) return 'android_app';
  if (/goldprice-ios/i.test(ua)) return 'ios_app';
  return 'web';
}

export function detectDeviceType(platform: ClientArticlePlatform): ClientArticleDeviceType {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = (navigator.userAgent || '').toLowerCase();
  if (/ipad|tablet|playbook|silk/i.test(ua)) return 'tablet';
  if (platform === 'android_app' || platform === 'ios_app' || /mobi|android|iphone|ipod/i.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
}

export function isAnalyticsConsentAllowed(): boolean {
  try {
    const state = consentManagerService.getState();
    if (state.decided && state.analyticsStorage === 'denied') return false;
  } catch {
    // ignore
  }
  return true;
}

function normalizeComparablePath(rawLink: string): string {
  const noQuery = String(rawLink || '').split('?')[0].split('#')[0].trim().toLowerCase();
  return noQuery.replace(/^\/(ar|en)(?=\/)/, '').replace(/\/+$/, '') || '/';
}

/**
 * Records a short-lived push notification tap context in sessionStorage so when the
 * target article mounts (Web Push, Android FCM, iOS APNs/FCM, foreground banner, or cold start),
 * the actual article view is accurately attributed to that notification campaign.
 * Note: Storing this NEVER records a view; a view is ONLY counted once the article actually renders.
 */
export function capturePendingPushArticleAttribution(campaignId?: string | null, targetLink?: string | null): void {
  if (typeof sessionStorage === 'undefined') return;
  const cid = typeof campaignId === 'string' ? campaignId.trim() : '';
  if (!cid) return;
  try {
    sessionStorage.setItem(
      PUSH_ATTR_SESSION_KEY,
      JSON.stringify({
        campaignId: cid,
        path: normalizeComparablePath(targetLink || ''),
        ts: Date.now(),
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

export function resolvePushAttributionForArticle(): {
  campaignId: string | null;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
} {
  let campaignId: string | null = null;
  let utmSource = '';
  let utmMedium = '';
  let utmCampaign = '';

  if (typeof window !== 'undefined') {
    try {
      const sp = new URLSearchParams(window.location.search || '');
      utmSource = (sp.get('utm_source') || '').trim();
      utmMedium = (sp.get('utm_medium') || '').trim();
      utmCampaign = (sp.get('utm_campaign') || '').trim();

      const gpCid = (sp.get('gp_cid') || '').trim();
      const gpSrc = (sp.get('gp_src') || '').trim().toLowerCase();
      if (gpCid && (gpSrc === 'push' || !gpSrc)) {
        campaignId = gpCid;
      } else if (utmSource.toLowerCase() === 'push' && utmCampaign) {
        campaignId = utmCampaign;
      }

      if (!campaignId && typeof sessionStorage !== 'undefined') {
        const raw = sessionStorage.getItem(PUSH_ATTR_SESSION_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          const age = Date.now() - Number(parsed?.ts || 0);
          const curPath = normalizeComparablePath(window.location.pathname || '/');
          const targetPath = String(parsed?.path || '');
          const pathMatches = !targetPath || targetPath === curPath || curPath.includes(targetPath) || targetPath.includes(curPath);
          if (parsed?.campaignId && age >= 0 && age <= PUSH_ATTR_TTL_MS && pathMatches) {
            campaignId = String(parsed.campaignId);
          }
          // Always consume once checked against an article page to avoid leaking attribution to later reads
          if (age > PUSH_ATTR_TTL_MS || pathMatches) {
            sessionStorage.removeItem(PUSH_ATTR_SESSION_KEY);
          }
        }
      }
    } catch {
      // ignore
    }
  }

  return { campaignId, utmSource, utmMedium, utmCampaign };
}

function sendAsyncJson(endpointPath: string, payload: Record<string, unknown>, platform: ClientArticlePlatform): void {
  const endpoint = resolveApiUrl(endpointPath);
  const bodyText = JSON.stringify(payload);

  try {
    if (platform === 'web' && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([bodyText], { type: 'application/json' });
      if (navigator.sendBeacon(endpoint, blob)) {
        return;
      }
    }
  } catch {
    // fallback to keepalive fetch
  }

  try {
    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bodyText,
      keepalive: true,
      credentials: 'omit',
    }).catch(() => undefined);
  } catch {
    // non-fatal telemetry failure
  }
}

export interface ActiveArticleTrackingSession {
  eventId: string;
  flushAndStop: () => void;
}

/**
 * Starts an asynchronous, privacy-respecting article reading tracker for a single visit.
 * - Generates one unique `event_id` per genuine article visit.
 * - Computes ONLY active reading duration (excludes background tabs, blurred windows, app backgrounding, and >30s idle).
 * - Tracks maximum scroll depth (0-100%).
 * - Sends non-blocking updates for the SAME `event_id` without ever inflating view counts.
 */
export function startArticleTrackingSession(desc: ArticleTrackDescriptor): ActiveArticleTrackingSession | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (!isAnalyticsConsentAllowed()) return null;
  if (!desc.articleId && !desc.articleSlug) return null;

  const platform = detectArticlePlatform();
  const deviceType = detectDeviceType(platform);
  const eventId = randomToken('artev');
  const { campaignId, utmSource, utmMedium, utmCampaign } = resolvePushAttributionForArticle();

  const viewPayload = {
    event_id: eventId,
    article_id: desc.articleId || desc.articleSlug,
    article_slug: desc.articleSlug || desc.articleId,
    article_title: desc.articleTitle ? desc.articleTitle.slice(0, 200) : undefined,
    article_type: desc.articleType || 'cms_news',
    timestamp: Date.now(),
    platform,
    referrer: (document.referrer || '').slice(0, 300),
    utm_source: utmSource || undefined,
    utm_medium: utmMedium || undefined,
    utm_campaign: utmCampaign || undefined,
    notification_campaign_id: campaignId,
    session_id: getOrCreateSessionId(),
    anonymous_viewer_id: getOrCreateAnonymousViewerId(),
    reading_duration: 0,
    scroll_depth: 0,
    device_type: deviceType,
    consent_granted: true,
  };

  sendAsyncJson('/api/analytics/articles/view', viewPayload, platform);

  // Active-only reading duration & scroll depth tracking
  let activeMsAccumulated = 0;
  let lastTickTs = Date.now();
  let lastActivityTs = Date.now();
  let isPageVisible = document.visibilityState === 'visible';
  let isWindowFocused = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
  let maxScrollDepth = 0;
  let lastSentDurationSec = 0;
  let lastSentScrollDepth = 0;
  let stopped = false;

  const sampleScrollDepth = () => {
    try {
      const docEl = document.documentElement;
      const body = document.body;
      const scrollTop = window.scrollY || docEl.scrollTop || body.scrollTop || 0;
      const viewportH = window.innerHeight || docEl.clientHeight || 0;
      const totalH = Math.max(docEl.scrollHeight || 0, body.scrollHeight || 0);
      if (totalH > 0) {
        const pct = Math.min(100, Math.max(0, Math.round(((scrollTop + viewportH) / totalH) * 100)));
        if (pct > maxScrollDepth) maxScrollDepth = pct;
      }
    } catch {
      // ignore
    }
  };

  const tickActiveClock = () => {
    const now = Date.now();
    const delta = now - lastTickTs;
    lastTickTs = now;
    const isIdle = now - lastActivityTs > IDLE_THRESHOLD_MS;
    if (isPageVisible && isWindowFocused && !isIdle && delta > 0 && delta <= 5000) {
      activeMsAccumulated += delta;
    }
  };

  const onUserActivity = () => {
    lastActivityTs = Date.now();
    isWindowFocused = true;
    sampleScrollDepth();
  };

  const sendEngagementIfChanged = (force = false) => {
    if (!isAnalyticsConsentAllowed()) return;
    tickActiveClock();
    sampleScrollDepth();
    const sec = Math.floor(activeMsAccumulated / 1000);
    const changed = sec > lastSentDurationSec || maxScrollDepth > lastSentScrollDepth;
    if (!changed && !force) return;
    if (sec === 0 && maxScrollDepth === 0) return;
    lastSentDurationSec = Math.max(lastSentDurationSec, sec);
    lastSentScrollDepth = Math.max(lastSentScrollDepth, maxScrollDepth);

    sendAsyncJson(
      '/api/analytics/articles/engagement',
      {
        event_id: eventId,
        reading_duration: lastSentDurationSec,
        scroll_depth: lastSentScrollDepth,
        consent_granted: true,
      },
      platform
    );
  };

  const onVisibilityChange = () => {
    tickActiveClock();
    isPageVisible = document.visibilityState === 'visible';
    if (isPageVisible) {
      lastTickTs = Date.now();
      lastActivityTs = Date.now();
    } else {
      sendEngagementIfChanged(false);
    }
  };

  const onBlur = () => {
    tickActiveClock();
    isWindowFocused = false;
    sendEngagementIfChanged(false);
  };

  const onFocus = () => {
    isWindowFocused = true;
    lastTickTs = Date.now();
    lastActivityTs = Date.now();
  };

  const onPageHide = () => {
    sendEngagementIfChanged(false);
  };

  // Sample initial scroll & start 1-second active clock + periodic milestone flush
  sampleScrollDepth();
  const clockTimer = window.setInterval(() => {
    if (stopped) return;
    tickActiveClock();
    const sec = Math.floor(activeMsAccumulated / 1000);
    // Flush at engagement threshold (15s) and every 25s of additional active reading
    if ((sec >= 15 && lastSentDurationSec < 15) || sec - lastSentDurationSec >= 25) {
      sendEngagementIfChanged(false);
    }
  }, 1000);

  const activityEvents: Array<keyof WindowEventMap> = ['scroll', 'pointerdown', 'keydown', 'touchstart', 'wheel'];
  for (const evt of activityEvents) {
    window.addEventListener(evt, onUserActivity, { passive: true });
  }
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('blur', onBlur);
  window.addEventListener('focus', onFocus);
  window.addEventListener('pagehide', onPageHide);

  // Native Capacitor app background/foreground listener (Android & iOS)
  let removeCapListener: (() => void) | null = null;
  if (platform === 'android_app' || platform === 'ios_app') {
    void import('@capacitor/app')
      .then(({ App }) =>
        App.addListener('appStateChange', ({ isActive }) => {
          tickActiveClock();
          isPageVisible = isActive;
          isWindowFocused = isActive;
          if (isActive) {
            lastTickTs = Date.now();
            lastActivityTs = Date.now();
          } else {
            sendEngagementIfChanged(false);
          }
        })
      )
      .then((handle) => {
        if (stopped) {
          void handle.remove();
        } else {
          removeCapListener = () => {
            void handle.remove();
          };
        }
      })
      .catch(() => undefined);
  }

  return {
    eventId,
    flushAndStop: () => {
      if (stopped) return;
      stopped = true;
      window.clearInterval(clockTimer);
      sendEngagementIfChanged(false);
      for (const evt of activityEvents) {
        window.removeEventListener(evt, onUserActivity);
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('pagehide', onPageHide);
      if (removeCapListener) {
        removeCapListener();
        removeCapListener = null;
      }
    },
  };
}
