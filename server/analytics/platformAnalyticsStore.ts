import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Request } from 'express';
import { resolveGa4IntegrationStatus } from '../masterAdmin/googleSearchConsoleService';
import { getPlatformConfig } from '../masterAdmin/cmsAndConfigStore';

export type AnalyticsPlatform = 'web' | 'android_app';
export type AnalyticsDateRange = 'today' | '7d' | '30d' | '90d';

export interface DailyPlatformBucket {
  date: string; // YYYY-MM-DD (UTC)
  web: {
    pageViews: number;
    sessions: number;
    uniqueVisitors: number;
    events: Record<string, number>;
    pages: Record<string, number>;
    sources: Record<string, number>;
    countries: Record<string, number>;
    devices: Record<string, number>;
    karats: Record<string, number>;
    tools: Record<string, number>;
  };
  android_app: {
    pageViews: number;
    sessions: number;
    uniqueVisitors: number;
    events: Record<string, number>;
    pages: Record<string, number>;
    sources: Record<string, number>;
    countries: Record<string, number>;
    devices: Record<string, number>;
    karats: Record<string, number>;
    tools: Record<string, number>;
  };
}

interface PlatformAnalyticsStoreData {
  version: number;
  updatedAt: string;
  daily: Record<string, DailyPlatformBucket>;
  recentEvents: Array<{
    ts: number;
    platform: AnalyticsPlatform;
    event: string;
    path: string;
    country?: string;
    karat?: string;
    tool?: string;
    source?: string;
    device?: string;
  }>;
}

const DATA_DIR = path.join(process.cwd(), 'src', 'data');
const STORE_PATH = path.join(DATA_DIR, 'platform_analytics_store.json');
const MAX_DAYS_RETAINED = 100;
const MAX_RECENT_EVENTS = 250;

// Ephemeral in-memory sets for accurate daily unique visitor/session deduplication (never persisted with raw IDs)
const seenVisitorsByDayPlatform = new Map<string, Set<string>>();
const seenSessionsByDayPlatform = new Map<string, Set<string>>();
const activeHeartbeats = new Map<string, { ts: number; platform: AnalyticsPlatform }>();

let memoryStore: PlatformAnalyticsStoreData | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

const ALLOWED_EVENTS = new Set([
  'page_view',
  'screen_view',
  'sign_up',
  'login',
  'calculator_used',
  'gold_price_view',
  'wallet_action',
  'begin_checkout',
  'purchase_outcome',
  'ad_delivery_tech',
  'google_play_cta_click',
  'internal_hub_navigation',
]);

const PII_VALUE_PATTERNS = /(@|bearer\s+[a-z0-9._-]+|eyJ[a-zA-Z0-9_-]{10,})/i;

function createEmptyPlatformMetrics() {
  return {
    pageViews: 0,
    sessions: 0,
    uniqueVisitors: 0,
    events: {} as Record<string, number>,
    pages: {} as Record<string, number>,
    sources: {} as Record<string, number>,
    countries: {} as Record<string, number>,
    devices: {} as Record<string, number>,
    karats: {} as Record<string, number>,
    tools: {} as Record<string, number>,
  };
}

function loadStore(): PlatformAnalyticsStoreData {
  if (memoryStore) return memoryStore;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8'));
      if (parsed && typeof parsed === 'object' && parsed.daily) {
        memoryStore = {
          version: 1,
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          daily: parsed.daily || {},
          recentEvents: Array.isArray(parsed.recentEvents) ? parsed.recentEvents.slice(0, MAX_RECENT_EVENTS) : [],
        };
        return memoryStore;
      }
    }
  } catch {
    // start fresh on corrupt store
  }
  memoryStore = {
    version: 1,
    updatedAt: new Date().toISOString(),
    daily: {},
    recentEvents: [],
  };
  return memoryStore;
}

function schedulePersist(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    if (!memoryStore) return;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      // Prune older than MAX_DAYS_RETAINED
      const keys = Object.keys(memoryStore.daily).sort();
      while (keys.length > MAX_DAYS_RETAINED) {
        const oldest = keys.shift();
        if (oldest) delete memoryStore.daily[oldest];
      }
      memoryStore.updatedAt = new Date().toISOString();
      const tmp = `${STORE_PATH}.tmp_${process.pid}`;
      const raw = JSON.stringify(memoryStore);
      fs.writeFileSync(tmp, raw, 'utf-8');
      try {
        fs.renameSync(tmp, STORE_PATH);
      } catch {
        fs.writeFileSync(STORE_PATH, raw, 'utf-8');
        try {
          if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
        } catch {
          // ignore
        }
      }
    } catch {
      // non-fatal telemetry write error
    }
  }, 2500);
}

function cleanDimension(val: unknown, maxLen = 64): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed || PII_VALUE_PATTERNS.test(trimmed)) return '';
  return trimmed.slice(0, maxLen);
}

function cleanPath(rawPath: unknown): string {
  const s = cleanDimension(rawPath, 120);
  if (!s) return '/';
  const withoutQuery = s.split('?')[0].split('#')[0] || '/';
  return withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
}

const FORBIDDEN_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function incrementCapped(map: Record<string, number>, key: string, maxKeys = 60): void {
  if (!key || FORBIDDEN_PROTO_KEYS.has(key)) return;
  if (Object.prototype.hasOwnProperty.call(map, key) || Object.keys(map).length < maxKeys) {
    map[key] = (Object.prototype.hasOwnProperty.call(map, key) ? map[key] : 0) + 1;
  } else {
    map.other = (Object.prototype.hasOwnProperty.call(map, 'other') ? map.other : 0) + 1;
  }
}

function hashAnonymousId(raw: string): string {
  return crypto.createHash('sha256').update(`gp_anon:${raw}`).digest('hex').slice(0, 16);
}

function inferTrafficSource(explicitSource: string, rawReferrer: string, rawPath: string): string {
  if (explicitSource) return explicitSource;
  const qMatch = String(rawPath || '').match(/[?&]utm_source=([^&#]+)/i);
  if (qMatch && qMatch[1]) {
    return cleanDimension(decodeURIComponent(qMatch[1]), 40).toLowerCase() || 'campaign';
  }
  const ref = String(rawReferrer || '').toLowerCase();
  if (!ref) return 'direct';
  if (/chatgpt\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com/.test(ref)) {
    return 'ai_search';
  }
  if (/google\.|bing\.com|duckduckgo\.com|yahoo\.com|yandex\./.test(ref)) {
    return 'organic_search';
  }
  if (/facebook\.com|fb\.com|t\.me|telegram\.|twitter\.com|x\.com|instagram\.com|youtube\.com|tiktok\.com|whatsapp\.com/.test(ref)) {
    return 'social';
  }
  return 'referral';
}

function inferDeviceCategory(explicitDevice: string, userAgent: string): string {
  if (explicitDevice) return explicitDevice;
  const ua = String(userAgent || '').toLowerCase();
  if (!ua) return 'desktop';
  if (/ipad|tablet/.test(ua)) return 'tablet';
  if (/mobi|android|iphone|ipod/.test(ua)) return 'mobile';
  return 'desktop';
}

export function recordPlatformAnalyticsEvent(req: Request, body: Record<string, any>): { accepted: boolean } {
  const rawEvent = cleanDimension(body?.event, 40).toLowerCase();
  const eventName = ALLOWED_EVENTS.has(rawEvent) ? rawEvent : '';
  if (!eventName) {
    return { accepted: false };
  }

  const paramsObj: Record<string, any> =
    body?.params && typeof body.params === 'object' ? body.params : {};

  const platform: AnalyticsPlatform =
    body?.platform === 'android_app' ? 'android_app' : 'web';
  const rawPathWithQuery = typeof body?.path === 'string' ? body.path : '/';
  const pagePath = cleanPath(rawPathWithQuery);
  if (pagePath.toLowerCase().startsWith('/admin')) {
    return { accepted: false };
  }

  const now = Date.now();
  const dateKey = new Date(now).toISOString().slice(0, 10);
  const store = loadStore();

  if (!store.daily[dateKey]) {
    store.daily[dateKey] = {
      date: dateKey,
      web: createEmptyPlatformMetrics(),
      android_app: createEmptyPlatformMetrics(),
    };
  }

  const bucket = store.daily[dateKey][platform];

  // Anonymous visitor & session counting (supports both visitorKey/sessionKey and clientId/sessionId)
  const rawAnonClient =
    cleanDimension(body?.visitorKey ?? body?.clientId, 64) || 'anon';
  const rawSession =
    cleanDimension(body?.sessionKey ?? body?.sessionId, 64) || rawAnonClient;
  const anonVisitorHash = hashAnonymousId(`${platform}:${rawAnonClient}`);
  const anonSessionHash = hashAnonymousId(`${platform}:${rawSession}`);

  activeHeartbeats.set(anonSessionHash, { ts: now, platform });
  if (activeHeartbeats.size > 5000) {
    const cutoff = now - 10 * 60_000;
    for (const [k, v] of activeHeartbeats.entries()) {
      if (v.ts < cutoff) activeHeartbeats.delete(k);
    }
  }

  const dayPlatformKey = `${dateKey}:${platform}`;
  let visSet = seenVisitorsByDayPlatform.get(dayPlatformKey);
  if (!visSet) {
    visSet = new Set<string>();
    seenVisitorsByDayPlatform.set(dayPlatformKey, visSet);
    if (seenVisitorsByDayPlatform.size > 16) {
      const firstKey = seenVisitorsByDayPlatform.keys().next().value;
      if (firstKey) seenVisitorsByDayPlatform.delete(firstKey);
    }
  }
  if (!visSet.has(anonVisitorHash)) {
    if (visSet.size < 25_000) {
      visSet.add(anonVisitorHash);
    }
    bucket.uniqueVisitors += 1;
  }

  let sessSet = seenSessionsByDayPlatform.get(dayPlatformKey);
  if (!sessSet) {
    sessSet = new Set<string>();
    seenSessionsByDayPlatform.set(dayPlatformKey, sessSet);
    if (seenSessionsByDayPlatform.size > 16) {
      const firstKey = seenSessionsByDayPlatform.keys().next().value;
      if (firstKey) seenSessionsByDayPlatform.delete(firstKey);
    }
  }
  if (!sessSet.has(anonSessionHash)) {
    if (sessSet.size < 25_000) {
      sessSet.add(anonSessionHash);
    }
    bucket.sessions += 1;
  }

  const isView = eventName === 'page_view' || eventName === 'screen_view';
  if (isView) {
    bucket.pageViews += 1;
    incrementCapped(bucket.pages, pagePath, 80);
  }

  // Record specific event subtypes (e.g. purchase_outcome:purchased)
  const outcomeStatus = cleanDimension(body?.status ?? paramsObj.status, 24).toLowerCase();
  const effectiveEventKey =
    eventName === 'purchase_outcome' && outcomeStatus
      ? `purchase_${outcomeStatus}`
      : eventName === 'ad_delivery_tech' && outcomeStatus
        ? `ad_${outcomeStatus}`
        : eventName;
  incrementCapped(bucket.events, effectiveEventKey, 50);

  const explicitSource = cleanDimension(
    body?.trafficSource ?? paramsObj.trafficSource ?? paramsObj.source,
    40
  ).toLowerCase();
  const source = inferTrafficSource(
    explicitSource,
    cleanDimension(body?.referrer, 180),
    rawPathWithQuery
  );
  if (isView) {
    incrementCapped(bucket.sources, source, 30);
  }

  const edgeCountry =
    cleanDimension(req.headers['cf-ipcountry'], 8).toUpperCase() ||
    cleanDimension(req.headers['x-country-code'], 8).toUpperCase();
  const bodyCountry = cleanDimension(body?.country ?? paramsObj.country, 36).toLowerCase();
  const effectiveCountry =
    bodyCountry && bodyCountry !== 'global'
      ? bodyCountry
      : edgeCountry && edgeCountry !== 'XX'
        ? edgeCountry.toLowerCase()
        : '';
  if (effectiveCountry) {
    incrementCapped(bucket.countries, effectiveCountry, 70);
  }

  const explicitDevice = cleanDimension(
    body?.deviceCategory ?? paramsObj.deviceCategory,
    24
  ).toLowerCase();
  const device =
    platform === 'android_app'
      ? 'android_app'
      : inferDeviceCategory(explicitDevice, String(req.headers['user-agent'] || ''));
  if (isView) {
    incrementCapped(bucket.devices, device, 10);
  }

  const karat = cleanDimension(body?.karat ?? paramsObj.karat, 12).toUpperCase();
  if (karat) {
    incrementCapped(bucket.karats, karat, 16);
  }

  const tool = cleanDimension(
    body?.toolSlug ?? paramsObj.tool ?? paramsObj.toolSlug,
    48
  ).toLowerCase();
  if (tool) {
    incrementCapped(bucket.tools, tool, 30);
  }

  store.recentEvents.unshift({
    ts: now,
    platform,
    event: effectiveEventKey,
    path: pagePath,
    ...(effectiveCountry ? { country: effectiveCountry } : {}),
    ...(karat ? { karat } : {}),
    ...(tool ? { tool } : {}),
    ...(source ? { source } : {}),
    ...(device ? { device } : {}),
  });
  if (store.recentEvents.length > MAX_RECENT_EVENTS) {
    store.recentEvents.length = MAX_RECENT_EVENTS;
  }

  schedulePersist();
  return { accepted: true };
}

function getDateKeysForRange(range: AnalyticsDateRange): string[] {
  const days = range === 'today' ? 1 : range === '7d' ? 7 : range === '90d' ? 90 : 30;
  const out: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

function readJsonSafe<T>(fileName: string, fallback: T): T {
  try {
    const full = path.join(DATA_DIR, fileName);
    if (fs.existsSync(full)) {
      return JSON.parse(fs.readFileSync(full, 'utf-8')) as T;
    }
  } catch {
    // ignore
  }
  return fallback;
}

function topEntries(map: Record<string, number>, limit = 10): Array<{ key: string; count: number; sharePct: number }> {
  const entries = Object.entries(map).filter(([, v]) => v > 0);
  const total = entries.reduce((sum, [, v]) => sum + v, 0) || 1;
  return entries
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([key, count]) => ({
      key,
      count,
      sharePct: Number(((count / total) * 100).toFixed(1)),
    }));
}

export function getAdminAnalyticsOverview(range: AnalyticsDateRange = '30d') {
  const store = loadStore();
  const dateKeys = getDateKeysForRange(range);
  const now = Date.now();
  const rangeStartMs = Date.parse(`${dateKeys[0]}T00:00:00.000Z`);

  let activeWebNow = 0;
  let activeAppNow = 0;
  const fiveMinAgo = now - 5 * 60_000;
  for (const hb of activeHeartbeats.values()) {
    if (hb.ts >= fiveMinAgo) {
      if (hb.platform === 'android_app') activeAppNow += 1;
      else activeWebNow += 1;
    }
  }

  const webAgg = createEmptyPlatformMetrics();
  const appAgg = createEmptyPlatformMetrics();
  const combinedCountries: Record<string, number> = {};
  const combinedDevices: Record<string, number> = {};
  const combinedSources: Record<string, number> = {};
  const combinedPages: Record<string, number> = {};
  const combinedEvents: Record<string, number> = {};
  const combinedKarats: Record<string, number> = {};
  const combinedTools: Record<string, number> = {};

  const mergeMaps = (target: Record<string, number>, src: Record<string, number>) => {
    for (const [k, v] of Object.entries(src || {})) {
      target[k] = (target[k] || 0) + Number(v || 0);
    }
  };

  const timeSeries = dateKeys.map((date) => {
    const day = store.daily[date];
    const w = day?.web || createEmptyPlatformMetrics();
    const a = day?.android_app || createEmptyPlatformMetrics();

    webAgg.pageViews += w.pageViews;
    webAgg.sessions += w.sessions;
    webAgg.uniqueVisitors += w.uniqueVisitors;
    mergeMaps(webAgg.events, w.events);
    mergeMaps(webAgg.pages, w.pages);
    mergeMaps(webAgg.sources, w.sources);
    mergeMaps(webAgg.countries, w.countries);
    mergeMaps(webAgg.devices, w.devices);
    mergeMaps(webAgg.karats, w.karats);
    mergeMaps(webAgg.tools, w.tools);

    appAgg.pageViews += a.pageViews;
    appAgg.sessions += a.sessions;
    appAgg.uniqueVisitors += a.uniqueVisitors;
    mergeMaps(appAgg.events, a.events);
    mergeMaps(appAgg.pages, a.pages);
    mergeMaps(appAgg.sources, a.sources);
    mergeMaps(appAgg.countries, a.countries);
    mergeMaps(appAgg.devices, a.devices);
    mergeMaps(appAgg.karats, a.karats);
    mergeMaps(appAgg.tools, a.tools);

    mergeMaps(combinedCountries, w.countries);
    mergeMaps(combinedCountries, a.countries);
    mergeMaps(combinedDevices, w.devices);
    mergeMaps(combinedDevices, a.devices);
    mergeMaps(combinedSources, w.sources);
    mergeMaps(combinedSources, a.sources);
    mergeMaps(combinedPages, w.pages);
    mergeMaps(combinedPages, a.pages);
    mergeMaps(combinedEvents, w.events);
    mergeMaps(combinedEvents, a.events);
    mergeMaps(combinedKarats, w.karats);
    mergeMaps(combinedKarats, a.karats);
    mergeMaps(combinedTools, w.tools);
    mergeMaps(combinedTools, a.tools);

    const dayConversions =
      (w.events.sign_up || 0) +
      (a.events.sign_up || 0) +
      (w.events.purchase_purchased || 0) +
      (a.events.purchase_purchased || 0);

    return {
      date,
      webViews: w.pageViews,
      appViews: a.pageViews,
      webSessions: w.sessions,
      appSessions: a.sessions,
      webVisitors: w.uniqueVisitors,
      appVisitors: a.uniqueVisitors,
      conversions: dayConversions,
    };
  });

  // Verified Monetization & Platform Orders (Strictly real server records — ZERO synthetic revenue)
  const paymentOrdersRaw = readJsonSafe<Record<string, any>>('payment_orders.json', {});
  const ordersList = Array.isArray(paymentOrdersRaw)
    ? paymentOrdersRaw
    : Object.values(paymentOrdersRaw || {});
  let verifiedWebRevenueUsd = 0;
  let verifiedPlayRevenueUsd = 0;
  let verifiedCompletedOrdersCount = 0;
  for (const ord of ordersList) {
    if (!ord || ord.status !== 'completed') continue;
    const ts = Date.parse(ord.completedAt || ord.updatedAt || ord.createdAt || '') || 0;
    if (ts > 0 && ts < rangeStartMs) continue;
    const usd = Number(ord.amountUsd || 0);
    if (!Number.isFinite(usd) || usd <= 0) continue;
    verifiedCompletedOrdersCount += 1;
    if (String(ord.gateway || '').toLowerCase().includes('play')) {
      verifiedPlayRevenueUsd += usd;
    } else {
      verifiedWebRevenueUsd += usd;
    }
  }

  // Check Google Play entitlements / verified purchases ledger (v2 schema: subscriptions + oneTimePurchases)
  const playPurchasesRaw = readJsonSafe<Record<string, any>>('google_play_purchases.json', {});
  const playSubsList = Object.values((playPurchasesRaw as any)?.subscriptions || {});
  const playOtpList = Object.values((playPurchasesRaw as any)?.oneTimePurchases || {});
  const playLegacyList = Array.isArray((playPurchasesRaw as any)?.purchases)
    ? (playPurchasesRaw as any).purchases
    : Object.values((playPurchasesRaw as any)?.purchases || {});
  const playPurchasesList = [...playSubsList, ...playOtpList, ...playLegacyList];
  let verifiedPlayReceiptsCount = 0;
  for (const rec of playPurchasesList) {
    if (!rec || typeof rec !== 'object') continue;
    const ts = Number(
      (rec as any).verifiedAtMs ||
        Date.parse((rec as any).updatedAt || (rec as any).createdAt || (rec as any).verifiedAt || '') ||
        0
    );
    if (ts > 0 && ts < rangeStartMs) continue;
    if (
      (rec as any).status === 'verified' ||
      (rec as any).acknowledged === true ||
      (rec as any).credited === true ||
      (rec as any).isEntitled === true
    ) {
      verifiedPlayReceiptsCount += 1;
      const recurringAmt = Number((rec as any).recurringPriceAmount || (rec as any).referenceUsd || 0);
      if (Number.isFinite(recurringAmt) && recurringAmt > 0 && verifiedPlayRevenueUsd === 0) {
        const isEgp = String((rec as any).recurringCurrency || '').toUpperCase() === 'EGP';
        verifiedPlayRevenueUsd += isEgp ? recurringAmt / 50 : recurringAmt;
      }
    }
  }

  const subsStore = readJsonSafe<{ userSubscriptions?: Record<string, any> }>('subscriptions_store.json', {});
  const activeSubscriptionsCount = Object.values(subsStore.userSubscriptions || {}).filter(
    (s: any) => s && s.status === 'active' && s.planName && s.planName !== 'Free'
  ).length;

  const ga4Status = resolveGa4IntegrationStatus();
  const platformCfg = getPlatformConfig();
  const gtmContainerId = String(
    process.env.VITE_GTM_CONTAINER_ID || (platformCfg as any)?.googleIntegrations?.gtmContainerId || ''
  ).trim();
  const gscVerifyToken = String(
    process.env.GOOGLE_SITE_VERIFICATION || (platformCfg as any)?.googleIntegrations?.gscVerificationToken || ''
  ).trim();

  return {
    generatedAt: new Date().toISOString(),
    range,
    activeNow: {
      total: activeWebNow + activeAppNow,
      web: activeWebNow,
      androidApp: activeAppNow,
    },
    totals: {
      pageViews: webAgg.pageViews + appAgg.pageViews,
      sessions: webAgg.sessions + appAgg.sessions,
      uniqueVisitors: webAgg.uniqueVisitors + appAgg.uniqueVisitors,
    },
    platforms: {
      web: {
        pageViews: webAgg.pageViews,
        sessions: webAgg.sessions,
        uniqueVisitors: webAgg.uniqueVisitors,
        topPages: topEntries(webAgg.pages, 10),
        topSources: topEntries(webAgg.sources, 8),
        topCountries: topEntries(webAgg.countries, 10),
        devices: topEntries(webAgg.devices, 5),
        events: webAgg.events,
      },
      androidApp: {
        pageViews: appAgg.pageViews,
        sessions: appAgg.sessions,
        uniqueVisitors: appAgg.uniqueVisitors,
        topPages: topEntries(appAgg.pages, 10),
        topSources: topEntries(appAgg.sources, 8),
        topCountries: topEntries(appAgg.countries, 10),
        devices: topEntries(appAgg.devices, 5),
        events: appAgg.events,
      },
    },
    timeSeries,
    topCountries: topEntries(combinedCountries, 12),
    devices: topEntries(combinedDevices, 6),
    trafficSources: topEntries(combinedSources, 8),
    topPages: topEntries(combinedPages, 12),
    topKarats: topEntries(combinedKarats, 8),
    topTools: topEntries(combinedTools, 10),
    eventsSummary: combinedEvents,
    recentEvents: store.recentEvents.slice(0, 40),
    monetization: {
      verifiedDirectRevenueUsd: Number((verifiedWebRevenueUsd + verifiedPlayRevenueUsd).toFixed(2)),
      verifiedWebGatewayRevenueUsd: Number(verifiedWebRevenueUsd.toFixed(2)),
      verifiedGooglePlayRevenueUsd: Number(verifiedPlayRevenueUsd.toFixed(2)),
      verifiedCompletedOrdersCount,
      verifiedPlayReceiptsCount,
      activePaidSubscriptionsCount: activeSubscriptionsCount,
      technicalAdEvents: {
        adLoaded: (combinedEvents.ad_loaded || 0) + (combinedEvents.ad_delivery_tech || 0),
        adShown: combinedEvents.ad_shown || 0,
        adNoFill: combinedEvents.ad_no_fill || 0,
      },
      externalAdNetworkRevenueAvailable: false,
      externalAdNetworkNoteAr:
        'تُعرض هنا فقط الإيرادات المباشرة الموثقة من الخادم (PayPal / Kashier / Google Play). عوائد شبكات الإعلانات الخارجية (AdSense / AdMob / Meta Audience Network) لا تُختلق أبداً وتُقرأ من لوحات الناشرين الرسمية أو عند ربط Reporting APIs.',
    },
    integrations: {
      ga4: {
        status: ga4Status.status,
        measurementId: ga4Status.measurementId,
        firebaseProjectId: ga4Status.firebaseProjectId,
      },
      firebaseAndroid: {
        status: 'Connected',
        packageName: 'com.goldpulselive.app',
        firebaseAppId: '1:65213994102:android:de341d1379686a4d6dfb57',
      },
      gtm: {
        configured: /^GTM-[A-Z0-9]{4,12}$/i.test(gtmContainerId),
        containerId: /^GTM-[A-Z0-9]{4,12}$/i.test(gtmContainerId) ? gtmContainerId : null,
        deduplicationMode: /^GTM-[A-Z0-9]{4,12}$/i.test(gtmContainerId)
          ? 'gtm_exclusive_dataLayer'
          : 'direct_gtag_single_stream',
      },
      searchConsole: {
        verificationConfigured: Boolean(gscVerifyToken && !gscVerifyToken.includes('goldpulse-2026-live-token')),
        siteUrl: String(process.env.GSC_SITE_URL || 'sc-domain:goldpulselive.com'),
      },
    },
  };
}

export const getPlatformAnalyticsOverview = getAdminAnalyticsOverview;
