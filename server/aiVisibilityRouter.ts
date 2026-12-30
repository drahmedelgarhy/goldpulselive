import { Router, Request, Response, NextFunction, RequestHandler } from 'express';
import fs from 'fs';
import path from 'path';

export interface AiVisibilityRecentEvent {
  timestamp: string;
  kind: 'bot_crawl' | 'ai_referral' | 'organic_search' | 'google_play_click';
  source: string;
  path: string;
  hint?: string;
}

export interface AiVisibilityDailyBucket {
  aiReferrals: number;
  aiBotCrawls: number;
  organicSearchVisits: number;
  googlePlayClicks: number;
}

export interface AiVisibilityStoreData {
  updatedAt: string;
  totals: {
    aiReferrals: number;
    aiBotCrawls: number;
    organicSearchVisits: number;
    googlePlayClicks: number;
  };
  byAiSource: Record<string, number>;
  byBot: Record<string, number>;
  bySearchEngine: Record<string, number>;
  byPlayPlacement: Record<string, number>;
  topAiLandingPages: Record<string, number>;
  topBotPaths: Record<string, number>;
  dailyTimeline: Record<string, AiVisibilityDailyBucket>;
  recentEvents: AiVisibilityRecentEvent[];
}

const MAX_TIMELINE_DAYS = 60;
const MAX_TOP_PATHS = 50;
const MAX_RECENT_EVENTS = 150;

const BOT_RULES: Array<{ test: RegExp; name: string }> = [
  { test: /OAI-SearchBot/i, name: 'OAI-SearchBot' },
  { test: /ChatGPT-User/i, name: 'ChatGPT-User' },
  { test: /GPTBot/i, name: 'GPTBot' },
  { test: /PerplexityBot|Perplexity-User/i, name: 'PerplexityBot' },
  { test: /ClaudeBot|Claude-Web|anthropic-ai/i, name: 'ClaudeBot' },
  { test: /Google-Extended/i, name: 'Google-Extended' },
  { test: /Googlebot-Image|Googlebot-News|Googlebot/i, name: 'Googlebot' },
  { test: /bingbot/i, name: 'Bingbot' },
  { test: /Applebot/i, name: 'Applebot' },
];

function getStorePath(): string {
  const custom = process.env.AI_VISIBILITY_DATA_PATH;
  if (custom && custom.trim()) return path.resolve(custom.trim());
  return path.join(process.cwd(), 'src', 'data', 'ai_visibility_telemetry.json');
}

function createEmptyStore(): AiVisibilityStoreData {
  return {
    updatedAt: new Date().toISOString(),
    totals: {
      aiReferrals: 0,
      aiBotCrawls: 0,
      organicSearchVisits: 0,
      googlePlayClicks: 0,
    },
    byAiSource: {},
    byBot: {},
    bySearchEngine: {},
    byPlayPlacement: {},
    topAiLandingPages: {},
    topBotPaths: {},
    dailyTimeline: {},
    recentEvents: [],
  };
}

function clampString(raw: unknown, maxLen: number, fallback = '/'): string {
  const s = String(raw ?? '')
    .replace(/[\r\n\t<>"]/g, ' ')
    .trim();
  if (!s) return fallback;
  return s.slice(0, maxLen);
}

function pruneTopMap(map: Record<string, number>, maxEntries: number): Record<string, number> {
  const keys = Object.keys(map);
  if (keys.length <= maxEntries) return map;
  const sorted = keys.sort((a, b) => (map[b] || 0) - (map[a] || 0)).slice(0, maxEntries);
  const next: Record<string, number> = {};
  for (const k of sorted) next[k] = map[k];
  return next;
}

function pruneDailyTimeline(timeline: Record<string, AiVisibilityDailyBucket>): Record<string, AiVisibilityDailyBucket> {
  const days = Object.keys(timeline).sort();
  if (days.length <= MAX_TIMELINE_DAYS) return timeline;
  const keep = days.slice(days.length - MAX_TIMELINE_DAYS);
  const next: Record<string, AiVisibilityDailyBucket> = {};
  for (const d of keep) next[d] = timeline[d];
  return next;
}

function sortDescEntries(map: Record<string, number>, limit = 25): Array<{ name: string; count: number }> {
  return Object.entries(map)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}

export function createAiVisibilityRouter(opts: { requireAdmin: RequestHandler }) {
  const router = Router();
  const storeFile = getStorePath();

  let store: AiVisibilityStoreData = createEmptyStore();
  try {
    if (fs.existsSync(storeFile)) {
      const parsed = JSON.parse(fs.readFileSync(storeFile, 'utf8'));
      if (parsed && typeof parsed === 'object' && parsed.totals) {
        store = {
          ...createEmptyStore(),
          ...parsed,
          totals: { ...createEmptyStore().totals, ...(parsed.totals || {}) },
          byAiSource: parsed.byAiSource || {},
          byBot: parsed.byBot || {},
          bySearchEngine: parsed.bySearchEngine || {},
          byPlayPlacement: parsed.byPlayPlacement || {},
          topAiLandingPages: parsed.topAiLandingPages || {},
          topBotPaths: parsed.topBotPaths || {},
          dailyTimeline: parsed.dailyTimeline || {},
          recentEvents: Array.isArray(parsed.recentEvents) ? parsed.recentEvents.slice(0, MAX_RECENT_EVENTS) : [],
        };
      }
    }
  } catch {
    store = createEmptyStore();
  }

  let writeChain: Promise<void> = Promise.resolve();
  let writePending = false;
  let lastPathChecked = false;

  const schedulePersist = () => {
    if (writePending) return;
    writePending = true;
    setTimeout(() => {
      writePending = false;
      const snapshot = JSON.stringify(store, null, 2);
      writeChain = writeChain
        .then(async () => {
          if (!lastPathChecked) {
            await fs.promises.mkdir(path.dirname(storeFile), { recursive: true });
            lastPathChecked = true;
          }
          const tmpFile = `${storeFile}.tmp`;
          await fs.promises.writeFile(tmpFile, snapshot, 'utf8');
          await fs.promises.rename(tmpFile, storeFile);
        })
        .catch(() => {
          // Non-fatal telemetry persistence fallback
        });
    }, 80);
  };

  const ensureDayBucket = (dayKey: string): AiVisibilityDailyBucket => {
    if (!store.dailyTimeline[dayKey]) {
      store.dailyTimeline[dayKey] = {
        aiReferrals: 0,
        aiBotCrawls: 0,
        organicSearchVisits: 0,
        googlePlayClicks: 0,
      };
      store.dailyTimeline = pruneDailyTimeline(store.dailyTimeline);
    }
    return store.dailyTimeline[dayKey];
  };

  const pushRecentEvent = (evt: AiVisibilityRecentEvent) => {
    store.recentEvents.unshift(evt);
    if (store.recentEvents.length > MAX_RECENT_EVENTS) {
      store.recentEvents.length = MAX_RECENT_EVENTS;
    }
    store.updatedAt = evt.timestamp;
  };

  // Simple in-memory rate limiter for public telemetry beacon (max 60 req/min per IP)
  const ipBuckets = new Map<string, { count: number; resetAt: number }>();
  const allowHitRate = (ipRaw: string): boolean => {
    const now = Date.now();
    const key = ipRaw || 'unknown';
    const existing = ipBuckets.get(key);
    if (!existing || now >= existing.resetAt) {
      ipBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      if (ipBuckets.size > 2000) {
        for (const [k, v] of ipBuckets.entries()) {
          if (now >= v.resetAt) ipBuckets.delete(k);
        }
      }
      return true;
    }
    if (existing.count >= 60) return false;
    existing.count++;
    return true;
  };

  // Passive middleware recording AI & search crawler hits on HTML / discovery endpoints (zero PII)
  router.use((req: Request, _res: Response, next: NextFunction) => {
    if (req.method !== 'GET') return next();
    const reqPath = (req.path || '/').toLowerCase();
    if (
      reqPath.startsWith('/api/') ||
      reqPath.startsWith('/assets/') ||
      reqPath.startsWith('/brand/') ||
      reqPath.startsWith('/uploads/') ||
      /\.(js|css|png|jpg|jpeg|webp|svg|woff2?|ttf|ico|map|json)$/i.test(reqPath)
    ) {
      return next();
    }

    const ua = String(req.headers['user-agent'] || '');
    if (!ua) return next();

    let matchedBot: string | null = null;
    for (const rule of BOT_RULES) {
      if (rule.test.test(ua)) {
        matchedBot = rule.name;
        break;
      }
    }
    if (!matchedBot) return next();

    const nowIso = new Date().toISOString();
    const dayKey = nowIso.slice(0, 10);
    const cleanPath = clampString(req.path || '/', 160, '/');

    store.totals.aiBotCrawls++;
    store.byBot[matchedBot] = (store.byBot[matchedBot] || 0) + 1;
    store.topBotPaths[cleanPath] = (store.topBotPaths[cleanPath] || 0) + 1;
    store.topBotPaths = pruneTopMap(store.topBotPaths, MAX_TOP_PATHS);
    ensureDayBucket(dayKey).aiBotCrawls++;
    pushRecentEvent({
      timestamp: nowIso,
      kind: 'bot_crawl',
      source: matchedBot,
      path: cleanPath,
    });
    schedulePersist();
    return next();
  });

  // Public first-party telemetry hit (called from client on AI referral / Google Play click)
  router.post('/api/analytics/ai-visibility-hit', (req: Request, res: Response) => {
    const ip = String(req.ip || req.socket?.remoteAddress || '');
    if (!allowHitRate(ip)) {
      return res.status(429).json({ success: false, error: 'rate_limited' });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const eventType = String(body.eventType || '').trim();
    if (!['ai_referral', 'organic_search', 'google_play_click'].includes(eventType)) {
      return res.status(400).json({ success: false, error: 'invalid_event_type' });
    }

    const sourceName = clampString(body.sourceName, 64, 'Unknown');
    const landingPath = clampString(body.landingPath, 160, '/');
    const queryHint = body.queryHint ? clampString(body.queryHint, 80, '') : undefined;

    if (landingPath.toLowerCase().startsWith('/admin')) {
      return res.json({ success: true, ignored: true });
    }

    const nowIso = new Date().toISOString();
    const dayKey = nowIso.slice(0, 10);
    const bucket = ensureDayBucket(dayKey);

    if (eventType === 'ai_referral') {
      store.totals.aiReferrals++;
      store.byAiSource[sourceName] = (store.byAiSource[sourceName] || 0) + 1;
      store.topAiLandingPages[landingPath] = (store.topAiLandingPages[landingPath] || 0) + 1;
      store.topAiLandingPages = pruneTopMap(store.topAiLandingPages, MAX_TOP_PATHS);
      bucket.aiReferrals++;
      pushRecentEvent({
        timestamp: nowIso,
        kind: 'ai_referral',
        source: sourceName,
        path: landingPath,
        hint: queryHint,
      });
    } else if (eventType === 'organic_search') {
      store.totals.organicSearchVisits++;
      store.bySearchEngine[sourceName] = (store.bySearchEngine[sourceName] || 0) + 1;
      bucket.organicSearchVisits++;
      pushRecentEvent({
        timestamp: nowIso,
        kind: 'organic_search',
        source: sourceName,
        path: landingPath,
        hint: queryHint,
      });
    } else if (eventType === 'google_play_click') {
      store.totals.googlePlayClicks++;
      store.byPlayPlacement[sourceName] = (store.byPlayPlacement[sourceName] || 0) + 1;
      bucket.googlePlayClicks++;
      pushRecentEvent({
        timestamp: nowIso,
        kind: 'google_play_click',
        source: sourceName,
        path: landingPath,
      });
    }

    schedulePersist();
    return res.json({ success: true });
  });

  // Read-only admin visibility summary
  router.get('/api/admin/ai-visibility-metrics', opts.requireAdmin, (_req: Request, res: Response) => {
    return res.json({
      success: true,
      updatedAt: store.updatedAt,
      totals: store.totals,
      byAiSource: sortDescEntries(store.byAiSource, 20),
      byBot: sortDescEntries(store.byBot, 20),
      bySearchEngine: sortDescEntries(store.bySearchEngine, 20),
      byPlayPlacement: sortDescEntries(store.byPlayPlacement, 20),
      topAiLandingPages: sortDescEntries(store.topAiLandingPages, 25),
      topBotPaths: sortDescEntries(store.topBotPaths, 25),
      dailyTimeline: Object.entries(store.dailyTimeline)
        .sort((a, b) => b[0].localeCompare(a[0]))
        .slice(0, 30)
        .map(([date, stats]) => ({ date, ...stats })),
      recentEvents: store.recentEvents.slice(0, 40),
      integrations: {
        ga4CustomEvents: ['ai_referral_visit', 'organic_search_visit', 'google_play_click', 'app_store_click'],
        officialAppStoreUrl: 'https://apps.apple.com/app/gold-pulse-live-gold-price/id6845749095',
        officialPlayUrl: 'https://play.google.com/store/apps/details?id=com.goldpulselive.live',
        utmPlayUrlTemplate:
          'https://play.google.com/store/apps/details?id=com.goldpulselive.live&referrer=utm_source%3Dgoldpulselive.com%26utm_medium%3Dwebsite',
        discoveryEndpoints: ['/robots.txt', '/llms.txt', '/llms-full.txt', '/sitemap.xml'],
      },
    });
  });

  return router;
}
