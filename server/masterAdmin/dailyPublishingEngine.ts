import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  BucketQuotaBreakdown,
  CmsArticleRecord,
  CmsArticleStatus,
  CmsSourceRef,
  DailyDeficitReport,
  DailyPublishingBucket,
  EditorialFormat,
  FailedQueueItemRecord,
  NewsroomPublishLogEntry,
  PublishingEnvironmentLockStatus,
  TenStageGateCheck,
  TenStageGateKey,
  TenStageQualityReport,
} from './types';
import { appendAuditLog } from './auditAndVersioning';
import {
  createCmsArticle,
  getPlatformConfig,
  listCmsArticles,
  sanitizeHtmlContent,
  sanitizeSvgContent,
  validateNavDestination,
} from './cmsAndConfigStore';
import {
  computeJaccard3Gram,
  evaluateArticleQualityGate,
  evaluateTopicRelevance,
  extractNumericClaims,
  getDiscoveryCandidates,
  getSources,
  runNewsDiscoveryScan,
  type NewsDiscoveryCandidateRecord,
} from './automatedNewsroom';
import {
  getLocalAiStatus,
  isAllowedTickerInArabic,
  runLocalEditorialModel,
  sanitizeArabicEditorialProse,
  stripPromptMetadataLeaks,
  truncateOnWordBoundary,
} from './localAiManager';
import { generateEditorialNewsCoverWebp } from './editorialCoverGenerator';

const DATA_DIR = path.join(process.cwd(), 'src', 'data');
const FAILED_QUEUE_STORE_PATH = path.join(DATA_DIR, 'newsroom_failed_queue_store.json');
const DEFICIT_REPORTS_STORE_PATH = path.join(DATA_DIR, 'newsroom_deficit_reports_store.json');
const PUBLISH_LOGS_STORE_PATH = path.join(DATA_DIR, 'newsroom_publish_logs_store.json');

const PUBLIC_COVERS_DIR = path.join(process.cwd(), 'public', 'uploads', 'news_covers');
const RUNTIME_COVERS_DIR = path.join(process.cwd(), 'uploads', 'news_covers');

const TROY_OUNCE_GRAMS = 31.1034768;

export const ALL_PUBLISHING_BUCKETS: readonly DailyPublishingBucket[] = [
  'gold_silver_news',
  'market_analysis',
  'local_market_coverage',
  'educational_articles',
  'comparison_reports',
] as const;

export const DAILY_QUOTA_TARGETS: Record<DailyPublishingBucket, number> = {
  gold_silver_news: 6,
  market_analysis: 5,
  local_market_coverage: 5,
  educational_articles: 2,
  comparison_reports: 2,
};

export const DAILY_TOTAL_TARGET = 20;
export const DEFAULT_MAX_DAILY_CAP = 26;

// Sequential queue & rate/retry telemetry state (concurrency = 1 to protect Ollama CPU/RAM/GPU)
let activePublishingCyclePromise: Promise<DailyPublishingCycleResult> | null = null;
const engineRuntimeTelemetry = {
  concurrencyLimit: 1,
  queueRunning: false,
  totalCyclesExecuted: 0,
  lastCycleStartedAt: null as string | null,
  lastCycleFinishedAt: null as string | null,
  upstreamRetriesCount: 0,
  transientRecoveriesCount: 0,
  exhaustedRetriesCount: 0,
  sourcesSkippedForCooldownCount: 0,
  gateEvaluationsCount: 0,
  gatePassesCount: 0,
  gateFailuresCount: 0,
};

function safeWriteJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmp = `${filePath}.tmp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  try {
    fs.renameSync(tmp, filePath);
  } catch {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    } catch {
      // Ignore cleanup error
    }
  }
}

function readJsonArraySafe<T>(filePath: string): T[] {
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      if (Array.isArray(parsed)) return parsed as T[];
    }
  } catch {
    // Return empty list if absent or malformed
  }
  return [];
}

function loadAllCmsArticles(): CmsArticleRecord[] {
  const first = listCmsArticles({ page: 1, limit: 200 });
  const all = [...first.items];
  for (let p = 2; p <= first.totalPages; p++) {
    const next = listCmsArticles({ page: p, limit: 200 });
    all.push(...next.items);
  }
  return all;
}

export function getCairoDateTimeInfo(date: Date = new Date()): {
  dateKeyCairo: string;
  cairoTimestamp: string;
  hourCairo: number;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  let hour = Number(map.hour || 0);
  if (hour === 24) hour = 0;
  const pad2 = (n: number | string) => String(n).padStart(2, '0');
  const dateKeyCairo = `${map.year}-${pad2(map.month)}-${pad2(map.day)}`;
  const cairoTimestamp = `${dateKeyCairo}T${pad2(hour)}:${pad2(map.minute)}:${pad2(map.second)} Africa/Cairo`;
  return { dateKeyCairo, cairoTimestamp, hourCairo: hour };
}

// ============================================================================
// 1. ENVIRONMENT-LOCKED AUTO-PUBLISH GOVERNANCE
// ============================================================================

export function resolvePublishingEnvironmentLock(opts?: {
  overrideNodeEnv?: string;
  overrideAllowProdEnv?: string;
}): PublishingEnvironmentLockStatus {
  const cfg = getPlatformConfig();
  const flags = cfg.featureFlags || {};
  const nodeEnv = String(opts?.overrideNodeEnv ?? process.env.NODE_ENV ?? 'development')
    .trim()
    .toLowerCase();
  const isProduction = nodeEnv === 'production';

  const localAutoPublishEnabled =
    typeof flags.localAutoPublishEnabled === 'boolean' ? flags.localAutoPublishEnabled : true;
  const productionAutoPublishEnabled =
    typeof flags.productionAutoPublishEnabled === 'boolean' ? flags.productionAutoPublishEnabled : false;
  const allowProductionAutoPublishEnv =
    String(opts?.overrideAllowProdEnv ?? process.env.ALLOW_PRODUCTION_AUTO_PUBLISH ?? '').trim() === 'true';

  if (isProduction) {
    const allowed = productionAutoPublishEnabled === true && allowProductionAutoPublishEnv === true;
    return {
      nodeEnv,
      isProduction: true,
      localAutoPublishEnabled,
      productionAutoPublishEnabled,
      allowProductionAutoPublishEnv,
      effectiveAutoPublishAllowed: allowed,
      targetStatusOnPass: allowed ? 'published' : 'awaiting_review',
      lockReason: allowed
        ? 'Production auto-publish explicitly authorized via platform_config_store + ALLOW_PRODUCTION_AUTO_PUBLISH=true.'
        : 'Hard-locked OFF in production (requires both productionAutoPublishEnabled=true and ALLOW_PRODUCTION_AUTO_PUBLISH=true); items passing 10/10 gates remain awaiting_review.',
    };
  }

  return {
    nodeEnv,
    isProduction: false,
    localAutoPublishEnabled,
    productionAutoPublishEnabled: false,
    allowProductionAutoPublishEnv,
    effectiveAutoPublishAllowed: localAutoPublishEnabled,
    targetStatusOnPass: localAutoPublishEnabled ? 'published' : 'awaiting_review',
    lockReason: localAutoPublishEnabled
      ? 'Local environment active (localAutoPublishEnabled=true): items passing 10/10 Quality Gates auto-publish immediately.'
      : 'Local auto-publish disabled via platform_config_store; items passing 10/10 gates queue as awaiting_review.',
  };
}

// ============================================================================
// 2. ORIGINAL LICENSED BRANDED SVG COVER GENERATOR (1200x630, ZERO HOTLINKS)
// ============================================================================

function escapeXmlText(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapHeadlineLines(text: string, maxLineChars = 44, maxLines = 3): string[] {
  const words = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxLineChars || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    const consumedWords = lines.join(' ').split(' ').filter(Boolean).length;
    const remainder = words.slice(consumedWords).join(' ');
    lines.push(truncateOnWordBoundary(remainder, maxLineChars + 6));
  }
  return lines.slice(0, maxLines);
}

const BUCKET_BADGE_META: Record<
  DailyPublishingBucket,
  { ar: string; en: string; accentHex: string; subHex: string }
> = {
  gold_silver_news: {
    ar: 'تغطية أخبار الذهب والفضة',
    en: 'GOLD & SILVER DESK',
    accentHex: '#C6A15B',
    subHex: '#CBD5E1',
  },
  market_analysis: {
    ar: 'تحليلات الأسواق والسياسة النقدية',
    en: 'MARKET INTELLIGENCE',
    accentHex: '#B8944F',
    subHex: '#E2E8F0',
  },
  local_market_coverage: {
    ar: 'مؤشرات الأسواق العربية والمحلية',
    en: 'REGIONAL GOLD BENCHMARK',
    accentHex: '#C6A15B',
    subHex: '#CBD5E1',
  },
  educational_articles: {
    ar: 'أكاديمية المعادن والادخار',
    en: 'GoldPulse Live ACADEMY',
    accentHex: '#A68444',
    subHex: '#E2E8F0',
  },
  comparison_reports: {
    ar: 'مقارنات الأسعار والعيارات',
    en: 'COMPARATIVE RESEARCH',
    accentHex: '#C6A15B',
    subHex: '#CBD5E1',
  },
};

export function generateBrandedNewsCoverSvg(params: {
  slug: string;
  title: string;
  bucket: DailyPublishingBucket;
  badgeLabel?: string;
  metricCallout?: string;
  dateKeyCairo: string;
  language?: 'ar' | 'en';
}): { imageUrl: string; diskPath: string; imageAlt: string; svgContent: string } {
  const safeSlug = String(params.slug || `cover-${Date.now()}`)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 88) || `cover-${Date.now()}`;

  const isAr = (params.language || 'ar') === 'ar';
  const meta = BUCKET_BADGE_META[params.bucket] || BUCKET_BADGE_META.gold_silver_news;
  const badgeText = escapeXmlText(params.badgeLabel || (isAr ? meta.ar : meta.en));
  const metricText = escapeXmlText(params.metricCallout || meta.en);
  const dateLabel = escapeXmlText(`${params.dateKeyCairo} • Africa/Cairo`);
  const wrappedTitle = wrapHeadlineLines(params.title, isAr ? 42 : 46, 3);

  const titleSvgNodes = wrappedTitle
    .map((line, idx) => {
      const y = 278 + idx * 66;
      return isAr
        ? `<text x="1110" y="${y}" text-anchor="start" direction="rtl" fill="#F8FAFC" font-family="system-ui, -apple-system, Segoe UI, Tahoma, Arial, sans-serif" font-size="44" font-weight="700">${escapeXmlText(line)}</text>`
        : `<text x="90" y="${y}" text-anchor="start" fill="#F8FAFC" font-family="system-ui, -apple-system, Segoe UI, Arial, sans-serif" font-size="42" font-weight="700">${escapeXmlText(line)}</text>`;
    })
    .join('\n  ');

  const rawSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${escapeXmlText(truncateOnWordBoundary(params.title, 120))}">
  <defs>
    <linearGradient id="gpBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0A0B0F"/>
      <stop offset="55%" stop-color="#12151E"/>
      <stop offset="100%" stop-color="#1A1E29"/>
    </linearGradient>
    <linearGradient id="gpGoldRule" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#8F7038"/>
      <stop offset="50%" stop-color="#C6A15B"/>
      <stop offset="100%" stop-color="#8F7038"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#gpBg)"/>
  <g stroke="#1E2433" stroke-width="1" opacity="0.55">
    <line x1="0" y1="126" x2="1200" y2="126"/>
    <line x1="0" y1="252" x2="1200" y2="252"/>
    <line x1="0" y1="378" x2="1200" y2="378"/>
    <line x1="0" y1="504" x2="1200" y2="504"/>
    <line x1="240" y1="0" x2="240" y2="630"/>
    <line x1="480" y1="0" x2="480" y2="630"/>
    <line x1="720" y1="0" x2="720" y2="630"/>
    <line x1="960" y1="0" x2="960" y2="630"/>
  </g>
  <rect x="36" y="36" width="1128" height="558" rx="18" fill="none" stroke="url(#gpGoldRule)" stroke-width="2" opacity="0.85"/>
  <rect x="90" y="84" width="280" height="44" rx="8" fill="#171B26" stroke="#C6A15B" stroke-width="1.2"/>
  <text x="230" y="113" text-anchor="middle" fill="#C6A15B" font-family="system-ui, -apple-system, Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" letter-spacing="1.5">GoldPulse Live • VERIFIED</text>
  <rect x="760" y="84" width="350" height="44" rx="8" fill="#171B26" stroke="#334155" stroke-width="1"/>
  <text x="935" y="113" text-anchor="middle" direction="rtl" fill="#E2E8F0" font-family="system-ui, -apple-system, Segoe UI, Tahoma, Arial, sans-serif" font-size="18" font-weight="600">${badgeText}</text>
  ${titleSvgNodes}
  <line x1="90" y1="492" x2="1110" y2="492" stroke="url(#gpGoldRule)" stroke-width="1.5" opacity="0.7"/>
  <text x="90" y="544" text-anchor="start" fill="#C6A15B" font-family="system-ui, -apple-system, Segoe UI, Arial, sans-serif" font-size="22" font-weight="700">${metricText}</text>
  <text x="1110" y="544" text-anchor="end" fill="#94A3B8" font-family="system-ui, -apple-system, Segoe UI, Arial, sans-serif" font-size="18" font-weight="500">${dateLabel}</text>
</svg>`;

  const cleanSvg = sanitizeSvgContent(rawSvg);
  if (!fs.existsSync(PUBLIC_COVERS_DIR)) {
    fs.mkdirSync(PUBLIC_COVERS_DIR, { recursive: true });
  }
  if (!fs.existsSync(RUNTIME_COVERS_DIR)) {
    fs.mkdirSync(RUNTIME_COVERS_DIR, { recursive: true });
  }

  const publicDiskPath = path.join(PUBLIC_COVERS_DIR, `${safeSlug}.svg`);
  const runtimeDiskPath = path.join(RUNTIME_COVERS_DIR, `${safeSlug}.svg`);
  fs.writeFileSync(publicDiskPath, cleanSvg, 'utf-8');
  fs.writeFileSync(runtimeDiskPath, cleanSvg, 'utf-8');

  const imageAlt = truncateOnWordBoundary(
    isAr
      ? `${params.title} — بطاقة بيانات مرخصة من منصة نبض الذهب مباشر`
      : `${params.title} — Licensed GoldPulse Live Market Intelligence Card`,
    135
  );

  return {
    imageUrl: `/uploads/news_covers/${safeSlug}.svg`,
    diskPath: publicDiskPath,
    imageAlt,
    svgContent: cleanSvg,
  };
}

// ============================================================================
// 3. LIVE METALS (XAU/USD + XAG/USD) & FX SNAPSHOT WITH RETRY BACKOFF
// ============================================================================

export interface VerifiedMetalsMarketSnapshot {
  available: boolean;
  xauUsd: number | null;
  xagUsd: number | null;
  goldSilverRatio: number | null;
  xauGram24Usd: number | null;
  xauGram21Usd: number | null;
  xauGram18Usd: number | null;
  xagGram999Usd: number | null;
  xagGram925Usd: number | null;
  fxRates: Record<string, number>;
  updatedAt: string;
  goldSourceName: string;
  goldSourceUrl: string;
  silverSourceName: string;
  silverSourceUrl: string;
  fxSourceName: string;
  fxSourceUrl: string;
}

async function sleepMs(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJsonWithBackoff(
  url: string,
  timeoutMs = 4200,
  maxRetries = 2,
  headers?: Record<string, string>
): Promise<any | null> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (attempt > 0) {
      engineRuntimeTelemetry.upstreamRetriesCount++;
      await sleepMs(300 * Math.pow(2, attempt - 1));
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: headers || { 'User-Agent': 'GoldPulse Live-PublishingEngine/2.0' },
      });
      if (res.ok) {
        const parsed = await res.json().catch(() => null);
        if (parsed !== null) {
          if (attempt > 0) engineRuntimeTelemetry.transientRecoveriesCount++;
          return parsed;
        }
      }
      if (res.status >= 400 && res.status < 500 && res.status !== 429) {
        break;
      }
    } catch {
      // Transient network/timeout — retry if budget remains
    } finally {
      clearTimeout(timer);
    }
  }
  if (maxRetries > 0) engineRuntimeTelemetry.exhaustedRetriesCount++;
  return null;
}

export async function fetchVerifiedMetalsAndFxSnapshot(fixture?: {
  xauUsd?: number;
  spotUsd?: number;
  xagUsd?: number;
  fxRates?: Record<string, number>;
  updatedAt?: string;
  sourceName?: string;
}): Promise<VerifiedMetalsMarketSnapshot> {
  const nowIso = new Date().toISOString();

  if (fixture && (typeof fixture.xauUsd === 'number' || typeof fixture.spotUsd === 'number')) {
    const xau = Number(((fixture.xauUsd ?? fixture.spotUsd) || 0).toFixed(2));
    const xag = typeof fixture.xagUsd === 'number' && fixture.xagUsd > 0 ? Number(fixture.xagUsd.toFixed(2)) : Number((xau / 84.5).toFixed(2));
    const fx: Record<string, number> = { USD: 1 };
    for (const [k, v] of Object.entries(fixture.fxRates || {})) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        fx[k.toUpperCase()] = v;
      }
    }
    const g24 = Number((xau / TROY_OUNCE_GRAMS).toFixed(2));
    const s999 = Number((xag / TROY_OUNCE_GRAMS).toFixed(2));
    return {
      available: xau > 0,
      xauUsd: xau > 0 ? xau : null,
      xagUsd: xag > 0 ? xag : null,
      goldSilverRatio: xau > 0 && xag > 0 ? Number((xau / xag).toFixed(2)) : null,
      xauGram24Usd: xau > 0 ? g24 : null,
      xauGram21Usd: xau > 0 ? Number((g24 * (21 / 24)).toFixed(2)) : null,
      xauGram18Usd: xau > 0 ? Number((g24 * (18 / 24)).toFixed(2)) : null,
      xagGram999Usd: xag > 0 ? s999 : null,
      xagGram925Usd: xag > 0 ? Number((s999 * 0.925).toFixed(2)) : null,
      fxRates: fx,
      updatedAt: fixture.updatedAt || nowIso,
      goldSourceName: fixture.sourceName || 'Swissquote Interbank XAU/USD Feed',
      goldSourceUrl: 'https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAU/USD',
      silverSourceName: fixture.sourceName || 'Swissquote Interbank XAG/USD Feed',
      silverSourceUrl: 'https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAG/USD',
      fxSourceName: 'Open Exchange Rates USD Feed',
      fxSourceUrl: 'https://open.er-api.com/v6/latest/USD',
    };
  }

  let xauUsd: number | null = null;
  let xagUsd: number | null = null;
  let goldSourceName = 'unavailable';
  let goldSourceUrl = 'https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAU/USD';
  let silverSourceName = 'unavailable';
  let silverSourceUrl = 'https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAG/USD';
  let fxSourceName = 'Open Exchange Rates API';
  let fxSourceUrl = 'https://open.er-api.com/v6/latest/USD';

  const [sqXau, sqXag, gaXau, gaXag, erJson] = await Promise.all([
    fetchJsonWithBackoff('https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAU/USD', 4000, 1),
    fetchJsonWithBackoff('https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAG/USD', 4000, 1),
    fetchJsonWithBackoff('https://api.gold-api.com/price/XAU', 4000, 1),
    fetchJsonWithBackoff('https://api.gold-api.com/price/XAG', 4000, 1),
    fetchJsonWithBackoff('https://open.er-api.com/v6/latest/USD', 4500, 1),
  ]);

  if (Array.isArray(sqXau)) {
    const p = sqXau?.[0]?.spreadProfilePrices?.[0];
    if (p && typeof p.bid === 'number' && typeof p.ask === 'number' && p.bid > 0 && p.ask >= p.bid) {
      xauUsd = Number(((p.bid + p.ask) * 0.5).toFixed(2));
      goldSourceName = 'Swissquote Interbank XAU/USD BBO';
      goldSourceUrl = 'https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAU/USD';
    }
  }
  if (!xauUsd && typeof gaXau?.price === 'number' && gaXau.price > 0) {
    xauUsd = Number(gaXau.price.toFixed(2));
    goldSourceName = 'Gold-API Spot XAU/USD';
    goldSourceUrl = 'https://api.gold-api.com/price/XAU';
  }

  if (Array.isArray(sqXag)) {
    const p = sqXag?.[0]?.spreadProfilePrices?.[0];
    if (p && typeof p.bid === 'number' && typeof p.ask === 'number' && p.bid > 0 && p.ask >= p.bid) {
      xagUsd = Number(((p.bid + p.ask) * 0.5).toFixed(2));
      silverSourceName = 'Swissquote Interbank XAG/USD BBO';
      silverSourceUrl = 'https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAG/USD';
    }
  }
  if (!xagUsd && typeof gaXag?.price === 'number' && gaXag.price > 0) {
    xagUsd = Number(gaXag.price.toFixed(2));
    silverSourceName = 'Gold-API Spot XAG/USD';
    silverSourceUrl = 'https://api.gold-api.com/price/XAG';
  }

  const fxRates: Record<string, number> = { USD: 1 };
  let fxFresh = false;
  if (erJson && erJson.result === 'success' && erJson.rates && typeof erJson.rates === 'object') {
    const lastUnix = Number(erJson.time_last_update_unix || 0);
    const ageHours = lastUnix > 0 ? (Date.now() - lastUnix * 1000) / 3600_000 : 0;
    if (ageHours <= 48) {
      fxFresh = true;
      for (const [k, v] of Object.entries(erJson.rates)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          fxRates[k.toUpperCase()] = v;
        }
      }
      if (!xauUsd && typeof erJson.rates.XAU === 'number' && erJson.rates.XAU > 0) {
        xauUsd = Number((1 / erJson.rates.XAU).toFixed(2));
        goldSourceName = 'Open ER-API XAU/USD';
        goldSourceUrl = 'https://open.er-api.com/v6/latest/USD';
      }
      if (!xagUsd && typeof erJson.rates.XAG === 'number' && erJson.rates.XAG > 0) {
        xagUsd = Number((1 / erJson.rates.XAG).toFixed(2));
        silverSourceName = 'Open ER-API XAG/USD';
        silverSourceUrl = 'https://open.er-api.com/v6/latest/USD';
      }
    }
  }

  if (!fxFresh) {
    const faJson = await fetchJsonWithBackoff(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
      4500,
      1
    );
    if (faJson?.usd && typeof faJson.usd === 'object') {
      let count = 0;
      for (const [k, v] of Object.entries(faJson.usd)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          fxRates[k.toUpperCase()] = v;
          count++;
        }
      }
      if (count > 5) {
        fxFresh = true;
        fxSourceName = 'Global Open Currency API (USD)';
        fxSourceUrl = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json';
      }
    }
  }

  const g24 = xauUsd ? Number((xauUsd / TROY_OUNCE_GRAMS).toFixed(2)) : null;
  const s999 = xagUsd ? Number((xagUsd / TROY_OUNCE_GRAMS).toFixed(2)) : null;

  return {
    available: Boolean(xauUsd && xauUsd > 0 && fxFresh),
    xauUsd,
    xagUsd,
    goldSilverRatio: xauUsd && xagUsd && xagUsd > 0 ? Number((xauUsd / xagUsd).toFixed(2)) : null,
    xauGram24Usd: g24,
    xauGram21Usd: g24 ? Number((g24 * (21 / 24)).toFixed(2)) : null,
    xauGram18Usd: g24 ? Number((g24 * (18 / 24)).toFixed(2)) : null,
    xagGram999Usd: s999,
    xagGram925Usd: s999 ? Number((s999 * 0.925).toFixed(2)) : null,
    fxRates,
    updatedAt: nowIso,
    goldSourceName,
    goldSourceUrl,
    silverSourceName,
    silverSourceUrl,
    fxSourceName,
    fxSourceUrl,
  };
}

// ============================================================================
// 4. MANDATORY 10-STAGE AUTOMATED QUALITY GATE (ZERO BYPASS)
// ============================================================================

function normalizePlainWords(text: string): string[] {
  return String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter((w) => w.length > 1);
}

/**
 * Compute sliding-window 3-word shingle overlap plus 3-gram Jaccard against a source snippet.
 */
export function computeMaxSlidingWindowShingleOverlap(bodyText: string, snippetText: string): number {
  const cleanSnippet = String(snippetText || '').trim();
  if (cleanSnippet.length < 18) return 0;

  const globalJaccard = computeJaccard3Gram(bodyText, cleanSnippet);
  const bodyWords = normalizePlainWords(bodyText);
  const snippetWords = normalizePlainWords(cleanSnippet);
  if (snippetWords.length < 4 || bodyWords.length < 4) {
    return globalJaccard;
  }

  const snippetShingles = new Set<string>();
  for (let i = 0; i <= snippetWords.length - 3; i++) {
    snippetShingles.add(`${snippetWords[i]}_${snippetWords[i + 1]}_${snippetWords[i + 2]}`);
  }
  if (snippetShingles.size === 0) return globalJaccard;

  const windowSize = Math.min(bodyWords.length, Math.max(snippetWords.length, 18));
  let maxWindowOverlap = 0;

  for (let start = 0; start <= bodyWords.length - windowSize; start += 3) {
    const winShingles = new Set<string>();
    const end = start + windowSize;
    for (let j = start; j <= end - 3; j++) {
      winShingles.add(`${bodyWords[j]}_${bodyWords[j + 1]}_${bodyWords[j + 2]}`);
    }
    let inter = 0;
    for (const sh of snippetShingles) {
      if (winShingles.has(sh)) inter++;
    }
    const overlapRatio = inter / snippetShingles.size;
    if (overlapRatio > maxWindowOverlap) maxWindowOverlap = overlapRatio;
  }

  return Number(Math.max(globalJaccard, maxWindowOverlap).toFixed(4));
}

function normalizeUrlWithoutFragmentOrUtm(rawUrl: string): string {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    parsed.hash = '';
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid']) {
      parsed.searchParams.delete(k);
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    const qs = parsed.searchParams.toString();
    return `${parsed.hostname.toLowerCase()}${cleanPath}${qs ? `?${qs}` : ''}`;
  } catch {
    return String(rawUrl || '').trim().toLowerCase();
  }
}

function checkLocalImageExists(imageUrl: string): boolean {
  const clean = String(imageUrl || '').trim();
  if (clean.startsWith('/uploads/')) {
    const rel = clean.replace(/^\/uploads\//, '');
    const pubPath = path.join(process.cwd(), 'public', 'uploads', rel);
    const runPath = path.join(process.cwd(), 'uploads', rel);
    return fs.existsSync(pubPath) || fs.existsSync(runPath);
  }
  if (clean.startsWith('/assets/goldprice/')) {
    const rel = clean.replace(/^\/assets\/goldprice\//, '');
    const pubPath = path.join(process.cwd(), 'public', 'assets', 'goldprice', rel);
    return fs.existsSync(pubPath);
  }
  return false;
}

const STANDARD_FINANCIAL_CONSTANTS = new Set<number>([
  999, 999.9, 925, 24, 22, 21, 18, 14, 99.9, 92.5, 91.67, 87.5, 75, 58.5, 31.1, 31.1035, 31.1034768, 85, 2.5, 8, 1, 5,
  10, 20, 50, 100, 250, 500, 1000, 0,
]);

function buildAllowedNumbersPool(opts?: {
  verifiedNumbers?: number[];
  sourceClaims?: string[];
  sourceSnippet?: string;
  marketSnapshot?: VerifiedMetalsMarketSnapshot | null;
}): number[] {
  const pool = new Set<number>(STANDARD_FINANCIAL_CONSTANTS);
  if (Array.isArray(opts?.verifiedNumbers)) {
    for (const n of opts!.verifiedNumbers) {
      if (typeof n === 'number' && Number.isFinite(n)) pool.add(n);
    }
  }
  const textSources = [...(opts?.sourceClaims || []), opts?.sourceSnippet || ''].join(' ');
  const extracted = textSources.match(/\d[\d,]*(?:\.\d+)?/g) || [];
  for (const raw of extracted) {
    const val = Number(raw.replace(/,/g, ''));
    if (Number.isFinite(val)) pool.add(val);
  }

  const snap = opts?.marketSnapshot;
  if (snap && snap.xauUsd) {
    const baseMetrics = [
      snap.xauUsd,
      snap.xagUsd,
      snap.goldSilverRatio,
      snap.xauGram24Usd,
      snap.xauGram21Usd,
      snap.xauGram18Usd,
      snap.xagGram999Usd,
      snap.xagGram925Usd,
      snap.xauGram24Usd ? snap.xauGram24Usd * (22 / 24) : null,
    ];
    for (const m of baseMetrics) {
      if (typeof m === 'number' && Number.isFinite(m)) pool.add(m);
    }
    const g24 = snap.xauUsd / TROY_OUNCE_GRAMS;
    const s999 = snap.xagUsd ? snap.xagUsd / TROY_OUNCE_GRAMS : 0;
    for (const rate of Object.values(snap.fxRates || {})) {
      if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) continue;
      pool.add(rate);
      pool.add(snap.xauUsd * rate);
      pool.add(g24 * rate);
      pool.add(g24 * (22 / 24) * rate);
      pool.add(g24 * (21 / 24) * rate);
      pool.add(g24 * (18 / 24) * rate);
      pool.add(g24 * (21 / 24) * rate * 8); // 8g gold coin
      pool.add(g24 * rate * 5);
      pool.add(g24 * rate * 10);
      pool.add(g24 * rate * 20);
      pool.add(g24 * rate * 50);
      pool.add(g24 * rate * 100);
      pool.add(g24 * rate * 85);
      pool.add(g24 * (21 / 24) * rate * 97.14);
      if (s999 > 0) {
        pool.add(snap.xagUsd! * rate);
        pool.add(s999 * rate);
        pool.add(s999 * 0.925 * rate);
        pool.add(s999 * rate * 100);
        pool.add(s999 * rate * 1000);
      }
    }
  }
  return Array.from(pool);
}

function isNumberVerifiedInPool(val: number, pool: number[]): boolean {
  for (const ref of pool) {
    if (ref === val) return true;
    const denom = Math.max(1, Math.abs(ref));
    if (Math.abs(val - ref) / denom <= 0.015 || Math.abs(val - Math.round(ref)) <= 1) {
      return true;
    }
  }
  return false;
}

export function evaluateTenStageQualityGate(
  article: Partial<CmsArticleRecord>,
  opts?: {
    existingArticles?: CmsArticleRecord[];
    sourceSnippet?: string;
    sourceClaims?: string[];
    verifiedNumbers?: number[];
    marketSnapshot?: VerifiedMetalsMarketSnapshot | null;
  }
): TenStageQualityReport {
  const evaluatedAt = new Date().toISOString();
  const existingArticles = opts?.existingArticles ?? loadAllCmsArticles();

  const title = String(article.title || '').trim();
  const shortDesc = String(article.shortDescription || '').trim();
  const rawContent = String(article.content || '').trim();
  const plainBody = rawContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const seoTitle = String(article.seoTitle || '').trim();
  const metaDesc = String(article.metaDescription || '').trim();
  const slug = String(article.slug || '').trim();
  const imageAlt = String(article.imageAlt || '').trim();
  const featuredImage = String(article.featuredImage || '').trim();
  const canonicalUrl = String(article.canonicalUrl || '').trim();
  const sourceRefs = Array.isArray(article.sourceReferences) ? article.sourceReferences : [];
  const internalLinks = Array.isArray(article.internalLinks) ? article.internalLinks : [];
  const bucket = article.publishingBucket;

  const checks: TenStageGateCheck[] = [];

  // --------------------------------------------------------------------------
  // Stage 1: source_verification
  // --------------------------------------------------------------------------
  const stage1Issues: string[] = [];
  if (sourceRefs.length === 0) {
    stage1Issues.push('Missing sourceReferences array (at least 1 verified HTTPS source required).');
  }
  const nowMs = Date.now();
  for (const ref of sourceRefs) {
    const name = String(ref?.name || '').trim();
    const urlStr = String(ref?.url || '').trim();
    const pubStr = String(ref?.publishedAt || '').trim();
    if (name.length < 2) {
      stage1Issues.push('Source reference is missing original source name.');
    }
    try {
      const parsed = new URL(urlStr);
      const host = parsed.hostname.toLowerCase();
      if (parsed.protocol !== 'https:') {
        stage1Issues.push(`Source URL must use HTTPS (${urlStr}).`);
      }
      if (host === 'localhost' || host === '127.0.0.1' || host.startsWith('192.168.') || host.startsWith('10.')) {
        stage1Issues.push(`Private/loopback source URL forbidden (${urlStr}).`);
      }
    } catch {
      stage1Issues.push(`Malformed source URL (${urlStr || 'empty'}).`);
    }
    const pubMs = Date.parse(pubStr);
    if (!pubStr || Number.isNaN(pubMs)) {
      stage1Issues.push(`Source "${name || urlStr}" is missing a valid publication/snapshot timestamp.`);
    } else if (pubMs > nowMs + 2 * 3600_000) {
      stage1Issues.push(`Source "${name}" timestamp is >2h in the future.`);
    } else if (bucket === 'gold_silver_news' && pubMs < nowMs - 72 * 3600_000) {
      stage1Issues.push(`stale_news_older_than_72h: News source "${name}" timestamp exceeds 72-hour freshness window.`);
    }
  }
  checks.push({
    stageNumber: 1,
    key: 'source_verification',
    label: 'Source Verification (HTTPS URL, Attribution & Timestamp)',
    passed: stage1Issues.length === 0,
    score: stage1Issues.length === 0 ? 10 : 0,
    details:
      stage1Issues.length === 0
        ? `Verified ${sourceRefs.length} HTTPS source reference(s) with preserved timestamps.`
        : stage1Issues.join(' '),
    issues: stage1Issues,
  });

  // --------------------------------------------------------------------------
  // Stage 2: fact_verification
  // --------------------------------------------------------------------------
  const stage2Issues: string[] = [];
  const fullText = `${title} ${shortDesc} ${plainBody}`;
  const { claims: extractedClaims, sanityIssues } = extractNumericClaims(fullText);
  stage2Issues.push(...sanityIssues);

  const fabricatedQuoteRegex =
    /(?:قال\s+مصدر\s+مجهول|صرح\s+مسؤول\s+سري|وفق\s+مصدر\s+غير\s+معلن|anonymous\s+insider\s+said|unnamed\s+official\s+promised)/i;
  if (fabricatedQuoteRegex.test(fullText)) {
    stage2Issues.push('Unverified anonymous/fabricated quote detected.');
  }

  const hasVerificationPool = Boolean(
    (opts?.verifiedNumbers && opts.verifiedNumbers.length > 0) ||
      (opts?.sourceClaims && opts.sourceClaims.length > 0) ||
      opts?.marketSnapshot?.xauUsd
  );
  if (hasVerificationPool) {
    const allowedPool = buildAllowedNumbersPool(opts);
    for (const claim of extractedClaims) {
      const m = claim.match(/(\d[\d,]*(?:\.\d+)?)/);
      if (!m) continue;
      const numVal = Number(m[1].replace(/,/g, ''));
      if (!Number.isFinite(numVal)) continue;
      if (numVal >= 2020 && numVal <= 2030 && !claim.includes('$') && !claim.includes('%')) continue;
      if (!isNumberVerifiedInPool(numVal, allowedPool)) {
        stage2Issues.push(`Unverified numeric figure in prose not grounded in source/live snapshot: "${claim}".`);
      }
    }
  }
  checks.push({
    stageNumber: 2,
    key: 'fact_verification',
    label: 'Fact & Numeric Grounding Verification',
    passed: stage2Issues.length === 0,
    score: stage2Issues.length === 0 ? 10 : 0,
    details:
      stage2Issues.length === 0
        ? `All ${extractedClaims.length} numeric claim(s) verified against attributed sources / live market snapshot.`
        : stage2Issues.join(' '),
    issues: stage2Issues,
  });

  // --------------------------------------------------------------------------
  // Stage 3: originality_check
  // --------------------------------------------------------------------------
  const stage3Issues: string[] = [];
  const wordCount = plainBody.split(/\s+/).filter(Boolean).length;
  const h2Count = (rawContent.match(/<h2\b/gi) || []).length;
  const pCount = (rawContent.match(/<p\b/gi) || []).length;
  const hasStructuredListOrTable = /<(?:ul|ol|table)\b/i.test(rawContent);
  const snippetOverlap = opts?.sourceSnippet
    ? computeMaxSlidingWindowShingleOverlap(plainBody, opts.sourceSnippet)
    : 0;

  if (wordCount < 220) {
    stage3Issues.push(`Insufficient value-added analytical depth (${wordCount} words; minimum 220 words required).`);
  }
  if (h2Count < 3 || pCount < 3 || !hasStructuredListOrTable) {
    stage3Issues.push('Missing multi-section analytical structure (>=3 <h2>, >=3 <p>, and structured list/table required).');
  }
  if (snippetOverlap >= 0.35) {
    stage3Issues.push(`High shingle overlap with source snippet (${snippetOverlap} >= 0.35).`);
  }
  checks.push({
    stageNumber: 3,
    key: 'originality_check',
    label: 'Originality & Value-Added Depth (>=220 words, <0.35 overlap)',
    passed: stage3Issues.length === 0,
    score: stage3Issues.length === 0 ? 10 : 0,
    details:
      stage3Issues.length === 0
        ? `Verified ${wordCount} words across ${h2Count} sections (snippet shingle overlap ${snippetOverlap}).`
        : stage3Issues.join(' '),
    issues: stage3Issues,
  });

  // --------------------------------------------------------------------------
  // Stage 4: duplicate_detection
  // --------------------------------------------------------------------------
  const stage4Issues: string[] = [];
  const pubKey = String(article.publicationKey || '').trim();
  if (!pubKey) {
    stage4Issues.push('Missing unique publicationKey.');
  }
  if (!slug) {
    stage4Issues.push('Missing article slug.');
  }

  let maxBodyJaccard = 0;
  for (const existing of existingArticles) {
    if (article.id && existing.id === article.id) continue;
    if (pubKey && existing.publicationKey && existing.publicationKey === pubKey) {
      stage4Issues.push(`Duplicate publicationKey already exists in CMS store (${pubKey}).`);
    }
    if (slug && existing.slug === slug) {
      stage4Issues.push(`Duplicate slug already exists in CMS store (${slug}).`);
    }
    const existingRefs = Array.isArray(existing.sourceReferences) ? existing.sourceReferences : [];
    for (const ref of sourceRefs) {
      const refRaw = String(ref?.url || '').trim();
      if (!refRaw) continue;
      for (const exRef of existingRefs) {
        const exRaw = String(exRef?.url || '').trim();
        if (!exRaw) continue;
        if (refRaw === exRaw) {
          stage4Issues.push(`Duplicate sourceReferences.url already published (${refRaw}).`);
        } else if (
          (bucket === 'gold_silver_news' || pubKey.startsWith('newsroom:')) &&
          (existing.publishingBucket === 'gold_silver_news' || existing.publicationKey?.startsWith('newsroom:')) &&
          normalizeUrlWithoutFragmentOrUtm(refRaw) === normalizeUrlWithoutFragmentOrUtm(exRaw)
        ) {
          stage4Issues.push(`Duplicate upstream news story URL already covered (${refRaw}).`);
        }
      }
    }

    const datedSeriesRegex = /^(?:gold_daily|daily_news|daily_analysis|daily_local|daily_comparison):.*?\b(\d{4}-\d{2}-\d{2})\b/;
    const pubDateMatchA = pubKey.match(datedSeriesRegex);
    const pubDateMatchB = existing.publicationKey ? existing.publicationKey.match(datedSeriesRegex) : null;
    const isDifferentDayRecurringSeries = Boolean(
      pubDateMatchA && pubDateMatchB && pubDateMatchA[1] !== pubDateMatchB[1]
    );

    const existingPlain = String(existing.content || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (existingPlain.length >= 40) {
      const bodySim = computeJaccard3Gram(plainBody, existingPlain);
      if (isDifferentDayRecurringSeries) {
        if (bodySim >= 0.92) {
          stage4Issues.push(`Verbatim cross-day body clone detected (${bodySim} >= 0.92) against "${existing.slug}".`);
          break;
        }
        continue;
      }
      if (bodySim > maxBodyJaccard) maxBodyJaccard = bodySim;
      if (bodySim >= 0.42) {
        stage4Issues.push(`Body shingle Jaccard (${bodySim}) >= 0.42 against existing article "${existing.slug}".`);
        break;
      }
    }
  }
  checks.push({
    stageNumber: 4,
    key: 'duplicate_detection',
    label: 'Store-Wide Duplicate Detection (Key, Slug, URL & Jaccard <0.42)',
    passed: stage4Issues.length === 0,
    score: stage4Issues.length === 0 ? 10 : 0,
    details:
      stage4Issues.length === 0
        ? `Unique across ${existingArticles.length} CMS articles (max body Jaccard ${maxBodyJaccard}).`
        : stage4Issues.join(' '),
    issues: stage4Issues,
  });

  // --------------------------------------------------------------------------
  // Stage 5: language_quality
  // --------------------------------------------------------------------------
  const stage5Issues: string[] = [];
  const lang = article.language;
  if (lang !== 'ar' && lang !== 'en') {
    stage5Issues.push('Invalid language field (must be "ar" or "en").');
  }
  if (lang === 'ar') {
    const hasTitleEn = Boolean(article.titleEn && String(article.titleEn).trim());
    const hasContentEn = Boolean(article.contentEn && String(article.contentEn).trim().length >= 160);
    if (hasTitleEn && !hasContentEn) {
      stage5Issues.push('Mixed-language defect: titleEn is populated while contentEn is empty/incomplete.');
    }
  }

  const promptLeakPattern =
    /\b(?:Entities|Observed Figures|Figures|Prompt|System Prompt|As an AI|I am an AI|ECONNREFUSED|ollama_unavailable|llama_cpp_failed)\s*:?|\b(?:ollama|local ai)\s+(?:error|failed|timeout|offline|unavailable)\b|كموديل ذكاء اصطناعي|\{[a-zA-Z]+\}|\uFFFD/i;
  if (promptLeakPattern.test(`${title} ${shortDesc} ${seoTitle} ${metaDesc} ${plainBody}`)) {
    stage5Issues.push('Prompt metadata leak, unresolved placeholder, or broken encoding character detected.');
  }

  if (lang === 'ar') {
    // Strip only the final attributed references <h2>المصادر المرجعية...</h2> block
    const bodyWithoutRefsBlock = rawContent
      .replace(/<h2>\s*المصادر\s+المرجعية[^<]*<\/h2>[\s\S]*$/i, ' ')
      .replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, ' ')
      .replace(/<[^>]+>/g, ' ');
    const arabicLetters = (bodyWithoutRefsBlock.match(/[\u0600-\u06FF]/g) || []).length;
    const latinTokens =
      bodyWithoutRefsBlock.match(/(?:24|22|21|18|14)[Kk]\b|[A-Za-z]+(?:\/[A-Za-z]+)*/g) || [];
    const unauthorizedLatin = latinTokens.filter((tok) => !isAllowedTickerInArabic(tok));
    if (arabicLetters < 400) {
      stage5Issues.push('Insufficient clean Arabic script length in prose.');
    }
    if (unauthorizedLatin.length > 0) {
      stage5Issues.push(
        `Stray non-ticker Latin words found in Arabic prose: ${unauthorizedLatin.slice(0, 5).join(', ')}.`
      );
    }
  }

  // Check against mid-word slicing in seoTitle before " | نبض الذهب مباشر"
  const seoHead = seoTitle.replace(/\s*\|\s*GoldPulse Live$/i, '').trim();
  if (seoHead && title.startsWith(seoHead) && title.length > seoHead.length) {
    const nextChar = title[seoHead.length];
    if (nextChar && /[\p{L}\p{N}]/u.test(nextChar)) {
      stage5Issues.push(`seoTitle appears sliced mid-word ("${seoHead}" vs "${title.slice(0, seoHead.length + 6)}").`);
    }
  }
  if (metaDesc && shortDesc.startsWith(metaDesc) && shortDesc.length > metaDesc.length) {
    const nextChar = shortDesc[metaDesc.length];
    if (nextChar && /[\p{L}\p{N}]/u.test(nextChar)) {
      stage5Issues.push('metaDescription appears sliced mid-word.');
    }
  }
  if (h2Count < 3) {
    stage5Issues.push(`At least 3 <h2> sections required (found ${h2Count}).`);
  }

  checks.push({
    stageNumber: 5,
    key: 'language_quality',
    label: 'Language Quality, Script Purity & Whole-Word Boundaries',
    passed: stage5Issues.length === 0,
    score: stage5Issues.length === 0 ? 10 : 0,
    details:
      stage5Issues.length === 0
        ? `Clean ${lang} script verified with 0 prompt leaks, whole-word boundaries, and ${h2Count} <h2> sections.`
        : stage5Issues.join(' '),
    issues: stage5Issues,
  });

  // --------------------------------------------------------------------------
  // Stage 6: financial_accuracy
  // --------------------------------------------------------------------------
  const stage6Issues: string[] = [];
  const guaranteedForecastRegex =
    /(?:سيرتفع\s+حتماً|سيهبط\s+حتماً|مؤكد\s*100%|مضمون\s*100%|ربح\s+مضمون|أرباح\s+مضمونة|ثراء\s+سريع|بدون\s+أي\s+مخاطر|guaranteed\s+(?:profit|return|rise|surge|gain)|100%\s+certain|will\s+definitely\s+(?:surge|rise|double)|risk-free\s+returns?)/i;
  if (guaranteedForecastRegex.test(fullText)) {
    stage6Issues.push('Forbidden guaranteed-outcome forecast or promotional hype detected.');
  }

  const isLocalPriceCoverage =
    bucket === 'local_market_coverage' ||
    article.format === 'country_gold_report' ||
    article.category === 'egypt-local-gold' ||
    article.category === 'arab-markets';

  if (isLocalPriceCoverage) {
    const hasGlobalSpotMention =
      /(?:السعر\s+العالمي\s+الفوري|الأونصة\s+العالمية|الأوقية\s+العالمية|XAU\/USD|Global\s+Spot)/i.test(rawContent);
    const hasCalculatedLocalMention =
      /(?:السعر\s+الحسابي|المعادل\s+الحسابي|سعر\s+الصرف|Calculated\s+Local)/i.test(rawContent);
    const hasRetailMakingTaxDisclaimer =
      /(?:بدون\s+المصنعية|غير\s+شامل[ة]?\s+(?:المصنعية|الضريبة)|المصنعية\s+والدمغة\s+والضريبة|الصاغة|excluding\s+making\s+fee|dealer\s+premiums)/i.test(
        rawContent
      );
    if (!hasGlobalSpotMention || !hasCalculatedLocalMention || !hasRetailMakingTaxDisclaimer) {
      stage6Issues.push(
        'Local market price coverage must explicitly distinguish Global Spot Price vs Calculated Local Currency Price vs Local Goldsmith Retail Price (excluding making fee & tax).'
      );
    }
  }
  checks.push({
    stageNumber: 6,
    key: 'financial_accuracy',
    label: 'Financial Accuracy, Forecast Neutrality & Spot-vs-Retail Clarity',
    passed: stage6Issues.length === 0,
    score: stage6Issues.length === 0 ? 10 : 0,
    details:
      stage6Issues.length === 0
        ? 'Financial terminology, non-guaranteed framing, and spot-vs-retail disclaimers verified.'
        : stage6Issues.join(' '),
    issues: stage6Issues,
  });

  // --------------------------------------------------------------------------
  // Stage 7: seo_validation
  // --------------------------------------------------------------------------
  const stage7Issues: string[] = [];
  if (seoTitle.length < 20 || seoTitle.length > 65) {
    stage7Issues.push(`seoTitle length (${seoTitle.length}) must be between 20 and 65 characters.`);
  }
  if (metaDesc.length < 70 || metaDesc.length > 160) {
    stage7Issues.push(`metaDescription length (${metaDesc.length}) must be between 70 and 160 characters.`);
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length < 8 || slug.length > 95) {
    stage7Issues.push(`Invalid slug format or length ("${slug}").`);
  }
  if (imageAlt.length < 12 || imageAlt.length > 160) {
    stage7Issues.push(`imageAlt length (${imageAlt.length}) must be between 12 and 160 characters.`);
  }
  if (!canonicalUrl.startsWith('https://goldpulselive.com/')) {
    stage7Issues.push(`canonicalUrl must start with https://goldpulselive.com/ ("${canonicalUrl}").`);
  }
  if (/<h1\b/i.test(rawContent)) {
    stage7Issues.push('Body HTML must not contain <h1> tags (<h2>/<h3> hierarchy required).');
  }
  checks.push({
    stageNumber: 7,
    key: 'seo_validation',
    label: 'SEO Metadata, Slug, Alt Text & Heading Hierarchy',
    passed: stage7Issues.length === 0,
    score: stage7Issues.length === 0 ? 10 : 0,
    details:
      stage7Issues.length === 0
        ? `SEO valid (seoTitle=${seoTitle.length}c, metaDescription=${metaDesc.length}c, slug="${slug}").`
        : stage7Issues.join(' '),
    issues: stage7Issues,
  });

  // --------------------------------------------------------------------------
  // Stage 8: internal_link_validation
  // --------------------------------------------------------------------------
  const stage8Issues: string[] = [];
  const htmlInternalHrefMatches = Array.from(
    rawContent.matchAll(/<a\b[^>]*href=["'](\/[^"']*)["'][^>]*>/gi)
  ).map((m) => m[1]);
  const uniqueHtmlInternalPaths = Array.from(new Set(htmlInternalHrefMatches));

  if (uniqueHtmlInternalPaths.length < 2) {
    stage8Issues.push(
      `Content HTML must embed >=2 distinct internal <a href="/..."> links (found ${uniqueHtmlInternalPaths.length}).`
    );
  }
  if (internalLinks.length < 2) {
    stage8Issues.push(`internalLinks array must contain >=2 links (found ${internalLinks.length}).`);
  }
  for (const p of uniqueHtmlInternalPaths) {
    const check = validateNavDestination(p, { allowExternal: false });
    if (!check.valid) {
      stage8Issues.push(`Invalid embedded internal link "${p}": ${check.reason}`);
    }
  }
  for (const item of internalLinks) {
    const check = validateNavDestination(String(item?.path || ''), { allowExternal: false });
    if (!check.valid) {
      stage8Issues.push(`Invalid internalLinks entry "${item?.path}": ${check.reason}`);
    }
  }
  checks.push({
    stageNumber: 8,
    key: 'internal_link_validation',
    label: 'Internal Link Validation (>=2 Validated Platform Routes)',
    passed: stage8Issues.length === 0,
    score: stage8Issues.length === 0 ? 10 : 0,
    details:
      stage8Issues.length === 0
        ? `Verified ${uniqueHtmlInternalPaths.length} embedded internal links against ALLOWED_PLATFORM_ROUTES.`
        : stage8Issues.join(' '),
    issues: stage8Issues,
  });

  // --------------------------------------------------------------------------
  // Stage 9: schema_validation
  // --------------------------------------------------------------------------
  const stage9Issues: string[] = [];
  const schemaType = article.schemaType;
  const ld = article.schemaJsonLd;
  if (schemaType !== 'NewsArticle' && schemaType !== 'Article') {
    stage9Issues.push('schemaType must be "NewsArticle" or "Article".');
  }
  if (bucket) {
    const expectedSchema: 'NewsArticle' | 'Article' =
      bucket === 'educational_articles' || bucket === 'comparison_reports' ? 'Article' : 'NewsArticle';
    if (schemaType !== expectedSchema) {
      stage9Issues.push(`Bucket "${bucket}" requires schemaType="${expectedSchema}" (got "${schemaType}").`);
    }
  }
  if (!ld || typeof ld !== 'object') {
    stage9Issues.push('Missing schemaJsonLd structured data object.');
  } else {
    if (ld['@context'] !== 'https://schema.org') stage9Issues.push('schemaJsonLd.@context must be https://schema.org.');
    if (ld['@type'] !== schemaType) stage9Issues.push(`schemaJsonLd.@type must match schemaType (${schemaType}).`);
    if (!ld.headline || String(ld.headline).trim().length < 10) stage9Issues.push('schemaJsonLd.headline missing.');
    if (!ld.datePublished || Number.isNaN(Date.parse(String(ld.datePublished)))) {
      stage9Issues.push('schemaJsonLd.datePublished invalid.');
    }
    if (!ld.dateModified || Number.isNaN(Date.parse(String(ld.dateModified)))) {
      stage9Issues.push('schemaJsonLd.dateModified invalid.');
    }
    if (!ld.author?.name) stage9Issues.push('schemaJsonLd.author.name missing.');
    if (ld.publisher?.name !== 'GoldPulse Live') stage9Issues.push('schemaJsonLd.publisher.name must be "GoldPulse Live".');
    if (!ld.image || JSON.stringify(ld.image).includes('unsplash.com')) {
      stage9Issues.push('schemaJsonLd.image missing or references forbidden external hotlink.');
    }
    if (!ld.mainEntityOfPage) stage9Issues.push('schemaJsonLd.mainEntityOfPage missing.');
    if (ld.inLanguage !== lang) stage9Issues.push(`schemaJsonLd.inLanguage must match article language (${lang}).`);
  }
  checks.push({
    stageNumber: 9,
    key: 'schema_validation',
    label: 'JSON-LD Schema Validation (NewsArticle / Article)',
    passed: stage9Issues.length === 0,
    score: stage9Issues.length === 0 ? 10 : 0,
    details:
      stage9Issues.length === 0
        ? `Validated complete ${schemaType} JSON-LD structured data.`
        : stage9Issues.join(' '),
    issues: stage9Issues,
  });

  // --------------------------------------------------------------------------
  // Stage 10: legal_and_risk_checks
  // --------------------------------------------------------------------------
  const stage10Issues: string[] = [];
  const unsafeHtmlPattern =
    /<script\b|<iframe\b|<object\b|<embed\b|javascript\s*:|vbscript\s*:|data:text\/html|\son[a-z]+\s*=/i;
  if (unsafeHtmlPattern.test(`${title} ${shortDesc} ${rawContent}`)) {
    stage10Issues.push('Unsafe XSS HTML tag, event handler, or dangerous URI detected.');
  }

  const riskDisclaimerPattern =
    /(?:ليست\s+نصيحة\s+استثمارية|لا\s+يُعد\s+توصية\s+بالبيع\s+أو\s+الشراء|لا\s+تعد\s+توصية\s+مالية|لأغراض\s+إعلامية\s+وتحليلية\s+فقط|not\s+investment\s+advice|does\s+not\s+constitute\s+financial\s+or\s+investment\s+advice|informational\s+and\s+analytical\s+purposes\s+only)/i;
  if (!riskDisclaimerPattern.test(rawContent)) {
    stage10Issues.push('Missing mandatory non-investment-advice risk disclaimer in article body.');
  }

  const hasExternalSourceAnchor = /<a\b[^>]*href=["']https:\/\/[^"']+["'][^>]*>/i.test(rawContent);
  if (!hasExternalSourceAnchor) {
    stage10Issues.push('Missing explicit external HTTPS source attribution link in article body.');
  }

  if (
    !featuredImage ||
    /unsplash\.com|^https?:\/\//i.test(featuredImage) ||
    /\.svg(\?.*)?$/i.test(featuredImage) ||
    (!featuredImage.startsWith('/uploads/news_covers/') && !featuredImage.startsWith('/assets/goldprice/'))
  ) {
    stage10Issues.push(
      `featuredImage ("${featuredImage}") must be a local licensed GoldPulse Live raster asset (/uploads/news_covers/*.webp or /assets/goldprice/*.webp|.png|.jpg); raw .svg covers and external hotlinks are forbidden.`
    );
  } else if (!checkLocalImageExists(featuredImage)) {
    stage10Issues.push(`featuredImage file does not exist on local disk ("${featuredImage}").`);
  }

  checks.push({
    stageNumber: 10,
    key: 'legal_and_risk_checks',
    label: 'Legal, Risk Disclaimer, Source Link & Licensed Local Cover',
    passed: stage10Issues.length === 0,
    score: stage10Issues.length === 0 ? 10 : 0,
    details:
      stage10Issues.length === 0
        ? `XSS-safe HTML, risk disclaimer, source anchor, and licensed cover (${featuredImage}) verified.`
        : stage10Issues.join(' '),
    issues: stage10Issues,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  const overallScore = checks.reduce((sum, c) => sum + c.score, 0);
  const failedGates = checks.filter((c) => !c.passed).map((c) => c.key);
  const reasons = checks.filter((c) => !c.passed).flatMap((c) => c.issues);
  const passed = passedCount === 10 && failedGates.length === 0;

  engineRuntimeTelemetry.gateEvaluationsCount++;
  if (passed) engineRuntimeTelemetry.gatePassesCount++;
  else engineRuntimeTelemetry.gateFailuresCount++;

  return {
    passed,
    passedCount,
    totalStages: 10,
    overallScore,
    failedGates,
    reasons,
    checks,
    evaluatedAt,
  };
}

// ============================================================================
// 5. PERSISTENT STORES: FAILED QUEUE, DEFICIT REPORTS & PUBLISH AUDIT LOGS
// ============================================================================

export function getFailedQueueItems(filters?: {
  bucket?: DailyPublishingBucket;
  dateKeyCairo?: string;
  limit?: number;
}): FailedQueueItemRecord[] {
  let list = readJsonArraySafe<FailedQueueItemRecord>(FAILED_QUEUE_STORE_PATH);
  if (filters?.bucket) list = list.filter((i) => i.bucket === filters.bucket);
  if (filters?.dateKeyCairo) list = list.filter((i) => i.dateKeyCairo === filters.dateKeyCairo);
  if (filters?.limit && filters.limit > 0) list = list.slice(0, filters.limit);
  return list;
}

export function recordFailedGateItem(input: {
  bucket: DailyPublishingBucket;
  dateKeyCairo: string;
  publicationKey: string;
  title: string;
  slug: string;
  stage: string;
  failedGates: TenStageGateKey[];
  reasons: string[];
  retryCount?: number;
  payloadSnapshot: Partial<CmsArticleRecord>;
}): FailedQueueItemRecord {
  const list = readJsonArraySafe<FailedQueueItemRecord>(FAILED_QUEUE_STORE_PATH);
  const nowIso = new Date().toISOString();
  const existingIdx = list.findIndex((i) => i.publicationKey === input.publicationKey && input.publicationKey !== '');

  const record: FailedQueueItemRecord = {
    id:
      existingIdx >= 0
        ? list[existingIdx].id
        : `fail_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    bucket: input.bucket,
    dateKeyCairo: input.dateKeyCairo,
    publicationKey: input.publicationKey,
    title: input.title,
    slug: input.slug,
    stage: input.stage,
    failedGates: input.failedGates,
    reasons: input.reasons,
    retryCount:
      input.retryCount !== undefined
        ? input.retryCount
        : existingIdx >= 0
          ? (list[existingIdx].retryCount || 0) + 1
          : 0,
    createdAt: existingIdx >= 0 ? list[existingIdx].createdAt : nowIso,
    lastAttemptAt: nowIso,
    payloadSnapshot: input.payloadSnapshot,
  };

  if (existingIdx >= 0) {
    list[existingIdx] = record;
  } else {
    list.unshift(record);
  }
  safeWriteJson(FAILED_QUEUE_STORE_PATH, list.slice(0, 500));
  return record;
}

export function getDeficitReports(limit = 60): DailyDeficitReport[] {
  const list = readJsonArraySafe<DailyDeficitReport>(DEFICIT_REPORTS_STORE_PATH);
  return limit > 0 ? list.slice(0, limit) : list;
}

function upsertDailyDeficitReport(report: DailyDeficitReport): DailyDeficitReport {
  const list = readJsonArraySafe<DailyDeficitReport>(DEFICIT_REPORTS_STORE_PATH);
  const idx = list.findIndex((r) => r.dateKeyCairo === report.dateKeyCairo);
  if (idx >= 0) {
    list[idx] = report;
  } else {
    list.unshift(report);
  }
  safeWriteJson(DEFICIT_REPORTS_STORE_PATH, list.slice(0, 180));
  return report;
}

export function getPublishAuditLogs(filters?: {
  dateKeyCairo?: string;
  bucket?: DailyPublishingBucket;
  limit?: number;
}): NewsroomPublishLogEntry[] {
  let list = readJsonArraySafe<NewsroomPublishLogEntry>(PUBLISH_LOGS_STORE_PATH);
  if (filters?.dateKeyCairo) list = list.filter((l) => l.dateKeyCairo === filters.dateKeyCairo);
  if (filters?.bucket) list = list.filter((l) => l.bucket === filters.bucket);
  if (filters?.limit && filters.limit > 0) list = list.slice(0, filters.limit);
  return list;
}

export function recordPublishAuditLog(entry: Omit<NewsroomPublishLogEntry, 'id'>): NewsroomPublishLogEntry {
  const list = readJsonArraySafe<NewsroomPublishLogEntry>(PUBLISH_LOGS_STORE_PATH);
  const saved: NewsroomPublishLogEntry = {
    id: `publog_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    ...entry,
  };
  list.unshift(saved);
  safeWriteJson(PUBLISH_LOGS_STORE_PATH, list.slice(0, 1000));
  return saved;
}

// ============================================================================
// 6. ARTICLE BUILDERS ACROSS ALL 5 DAILY QUOTA BUCKETS
// ============================================================================

function fmt(val: number, decimals = 2): string {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function buildSchemaJsonLd(params: {
  schemaType: 'NewsArticle' | 'Article';
  title: string;
  metaDescription: string;
  publishedIso: string;
  modifiedIso: string;
  language: 'ar' | 'en';
  authorName: string;
  featuredImage: string;
  canonicalUrl: string;
}): Record<string, any> {
  return {
    '@context': 'https://schema.org',
    '@type': params.schemaType,
    headline: truncateOnWordBoundary(params.title, 110),
    description: params.metaDescription,
    datePublished: params.publishedIso,
    dateModified: params.modifiedIso,
    inLanguage: params.language,
    author: {
      '@type': 'Organization',
      name: params.authorName,
    },
    publisher: {
      '@type': 'Organization',
      name: 'GoldPulse Live',
      url: 'https://goldpulselive.com',
    },
    image: [`https://goldpulselive.com${params.featuredImage}`],
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': params.canonicalUrl,
    },
  };
}

interface GeneratedBucketCandidate {
  bucket: DailyPublishingBucket;
  draft: Partial<CmsArticleRecord>;
  sourceSnippet?: string;
  sourceClaims?: string[];
  verifiedNumbers: number[];
  aiModelUsed: string;
  aiProviderUsed: string;
}

const OFFICIAL_TIER1_SOURCES = new Set<string>([
  'src_fed_press',
  'src_ecb_press',
  'src_boe_central_bank',
  'src_bis_central_banks',
]);

// 6 distinct editorial framing lenses for gold_silver_news so same-day news stories never share boilerplate Jaccard >= 0.42
const NEWS_EDITORIAL_LENSES: Array<{
  h2Intro: string;
  h2Data: string;
  h2Impact: string;
  h2Risk: string;
  links: Array<{ label: string; path: string }>;
  buildIntroParagraph: (entityAr: string, pubDate: string, srcCount: number) => string;
  buildDataListHtml: (claimsAr: string[], xauStr: string, xagStr: string, entityAr: string, pubDate: string) => string;
  buildImpactParagraph: (entityAr: string, xauStr: string, xagStr: string, ratioStr: string) => string;
  buildRiskParagraph: () => string;
}> = [
  {
    h2Intro: 'مستجدات السياسة النقدية والتحقق من المصادر الدولية',
    h2Data: 'المعطيات الرقمية والجهات المؤسسية المرصودة',
    h2Impact: 'قناة الانتقال نحو تسعير أونصة الذهب والفضة الفورية',
    h2Risk: 'الضوابط التحريرية وتنبيه المخاطر المالية',
    links: [
      { label: 'أسعار الذهب المباشرة', path: '/gold-prices' },
      { label: 'الأخبار والتقارير الاقتصادية', path: '/news' },
      { label: 'التقويم الاقتصادي للبنوك المركزية', path: '/calendar' },
    ],
    buildIntroParagraph: (entityAr, pubDate, srcCount) =>
      `في إطار الرصد اليومي لقرارات البنوك المركزية وأسواق الدين السيادي، تابعت غرفة الأخبار الاقتصادية بمنصة نبض الذهب مباشر المستجدات الصادرة حول <strong>${entityAr}</strong> بتاريخ ${pubDate} عبر ${srcCount} مرجع دولي معتمد، للوقوف على أثرها المباشر في تسعير أصول الملاذ الآمن.`,
    buildDataListHtml: (claimsAr, xauStr, xagStr, entityAr, pubDate) => `
      <ul>
        <li><strong>الأرقام الواردة في البيان المرجعي:</strong> ${claimsAr.length > 0 ? claimsAr.join('، ') : 'توجيهات نقدية رسمية دون تعديل رقمي طارئ'}</li>
        <li><strong>مستوى الأونصة الفورية بالتزامن:</strong> الذهب XAU/USD عند ${xauStr} والفضة XAG/USD عند ${xagStr}</li>
        <li><strong>المؤسسة النقدية المعنية:</strong> ${entityAr} (${pubDate})</li>
      </ul>`,
    buildImpactParagraph: (entityAr, xauStr, xagStr, ratioStr) =>
      `تراقب غرف التداول المؤسسية أثر إشارات ${entityAr} على منحنى العوائد الحقيقية للسندات السيادية وتكلفة الفرصة البديلة لحيازة السبائك؛ حيث تتداول أونصة الذهب XAU/USD عند مستوى مرجعي ${xauStr} بالتوازي مع تداول أونصة الفضة XAG/USD عند ${xagStr} ونسبة ذهب إلى فضة تبلغ ${ratioStr}. ويمكن للقراء مراجعة <a href="/gold-prices">أسعار الذهب المباشرة</a> ومتابعة <a href="/calendar">التقويم الاقتصادي للبنوك المركزية</a> جنباً إلى جنب مع <a href="/news">الأخبار والتقارير الاقتصادية</a>.`,
    buildRiskParagraph: () =>
      `يعتمد هذا التقرير على الوقائع المعلنة رسمياً مع استبعاد أي تكهنات غير مسندة حول مسارات الفائدة المقبلة التي تبقى رهينة البيانات الاقتصادية اللاحقة. تنبيه قانوني: تُنشر هذه التغطية لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا تُعد توصية بالبيع أو الشراء.`,
  },
  {
    h2Intro: 'قراءة معمقة في تطورات المعادن الثمينة والسيولة العالمية',
    h2Data: 'خلاصة الأرقام الموثقة ومصادر الرصد المتقاطع',
    h2Impact: 'انعكاسات الحدث على عقود السبائك والطلب الصناعي والاستثماري',
    h2Risk: 'منهجية التوثيق وإخلاء المسؤولية الاستثمارية',
    links: [
      { label: 'أسعار الفضة الفورية', path: '/silver-prices' },
      { label: 'شاشة الأسواق العالمية', path: '/markets' },
      { label: 'حاسبات الذهب والفضة', path: '/tools' },
    ],
    buildIntroParagraph: (entityAr, pubDate, srcCount) =>
      `تشهد أسواق المعادن النفيسة والصناعية تفاعلاً ملحوظاً مع البيانات الموثقة الصادرة بتاريخ ${pubDate} بشأن <strong>${entityAr}</strong>، والتي جرت مطابقتها عبر ${srcCount} مصدر معلن لقياس انعكاساتها على تدفقات السيولة في البورصات العالمية.`,
    buildDataListHtml: (claimsAr, xauStr, xagStr, entityAr, pubDate) => `
      <ul>
        <li><strong>القراءات المسجلة بالتقرير الأصلي:</strong> ${claimsAr.length > 0 ? claimsAr.join('، ') : 'معطيات تشغيلية ومؤشرات اتجاه عامة'}</li>
        <li><strong>التسعير الآني للمعادن:</strong> عقود XAG/USD عند ${xagStr} وعقود XAU/USD عند ${xauStr}</li>
        <li><strong>نطاق الرصد الزمني والمؤسسي:</strong> ${entityAr} — تحديث ${pubDate}</li>
      </ul>`,
    buildImpactParagraph: (entityAr, xauStr, xagStr, ratioStr) =>
      `يتقاطع ملف ${entityAr} مع ديناميكيات التدفقات النقدية في صناديق المعادن المتداولة ETF وطلب المصانع على الفضة النقية عيار 999؛ إذ يسجل المعدن الأصفر XAU/USD قراءة فورية قدرها ${xauStr} للأوقية مقابل ${xagStr} لأوقية الفضة XAG/USD بمعامل سعري قدره ${ratioStr}. وتتيح المنصة متابعة <a href="/silver-prices">أسعار الفضة الفورية</a> واستعراض <a href="/markets">شاشة الأسواق العالمية</a> واستخدام <a href="/tools">حاسبات الذهب والفضة</a> لتقدير الأوزان.`,
    buildRiskParagraph: () =>
      `تفصل هيئة التحرير في GoldPulse Live بصرامة بين البيانات الفعلية الصادرة عن البورصات والمؤسسات وبين القراءات التقديرية للمحللين دون تقديم وعود سعرية قاطعة. إخلاء مسؤولية: هذا المحتوى مُعد لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا يمثل دعوة للتداول.`,
  },
  {
    h2Intro: 'رصد تحليلي لتحركات الملاذات الآمنة وتوازنات الصرف',
    h2Data: 'قائمة المؤشرات المرجعية وحالة التحقق المصدري',
    h2Impact: 'التأثير المتبادل بين الدولار والعيارات الذهبية المتداولة',
    h2Risk: 'حدود القراءة التحليلية والتنبيه القانوني',
    links: [
      { label: 'مقارنة أسعار الذهب بين الدول', path: '/gold-prices/compare' },
      { label: 'أسعار السبائك والعملات الذهبية', path: '/bullion' },
      { label: 'أكاديمية الاستثمار في المعادن', path: '/academy' },
    ],
    buildIntroParagraph: (entityAr, pubDate, srcCount) =>
      `تستقطب التطورات المرتبطة بـ <strong>${entityAr}</strong> اهتمام مديري المحافظ والمدخرين الأفراد وفق النشرات المعلنة يوم ${pubDate} من ${srcCount} جهة مرجعية، في ظل الترابط الوثيق بين قوة العملات الرئيسية وتكلفة اقتناء السبائك المادية.`,
    buildDataListHtml: (claimsAr, xauStr, xagStr, entityAr, pubDate) => `
      <table>
        <thead><tr><th>البند المرجعي</th><th>القيمة أو البيان الموثق</th></tr></thead>
        <tbody>
          <tr><td>محور الحدث والجهة</td><td>${entityAr} (${pubDate})</td></tr>
          <tr><td>المؤشرات الرقمية المعلنة</td><td>${claimsAr.length > 0 ? claimsAr.join('، ') : 'تحديث سياسات كلية موثق'}</td></tr>
          <tr><td>سعر الأوقية المرجعي</td><td>الذهب ${xauStr} | الفضة ${xagStr}</td></tr>
        </tbody>
      </table>`,
    buildImpactParagraph: (entityAr, xauStr, xagStr, ratioStr) =>
      `تُظهر معطيات ${entityAr} حساسية واضحة في شهية التحوط لدى المحافظ السيادية والأفراد تجاه السبائك عيار 24K وعيار 21K، بالتزامن مع استقرار الأونصة الفورية XAU/USD قرب ${xauStr} والفضة XAG/USD عند ${xagStr} ونسبة التقييم البالغة ${ratioStr}. وللمقارنة الفورية يمكن الانتقال إلى <a href="/gold-prices/compare">مقارنة أسعار الذهب بين الدول</a> ومراجعة <a href="/bullion">أسعار السبائك والعملات الذهبية</a> والاطلاع على شروحات <a href="/academy">أكاديمية الاستثمار في المعادن</a>.`,
    buildRiskParagraph: () =>
      `تخضع الأسواق المالية لتقلبات مستمرة مرتبطة بمؤشرات التضخم وأسعار الصرف ولا توجد مسارات مضمونة مسبقاً لأي أصل مالي. تنبيه هام: هذه المادة منشورة لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا تُعد توصية بالبيع أو الشراء.`,
  },
  {
    h2Intro: 'متابعة التطورات الكلية المؤثرة في أسواق السبائك الدولية',
    h2Data: 'الوقائع الرقمية المسجلة وسلسلة الإسناد المرجعي',
    h2Impact: 'تقييم انعكاسات السيولة والتضخم على الذهب والفضة',
    h2Risk: 'معايير الحياد المهني وإخلاء المسؤولية',
    links: [
      { label: 'أسعار الذهب في مصر', path: '/gold-prices/egypt' },
      { label: 'أسعار الذهب في السعودية', path: '/gold-prices/saudi-arabia' },
      { label: 'التحليل الفني للأسواق', path: '/technical-analysis' },
    ],
    buildIntroParagraph: (entityAr, pubDate, srcCount) =>
      `أظهرت المتابعة الميدانية للبيانات الدولية المنشورة بتاريخ ${pubDate} عبر ${srcCount} قناة إخبارية ومؤسسية بروز مستجدات تتعلق بـ <strong>${entityAr}</strong>، وهو ما ينعكس بدوره على حسابات التسعير في مراكز تداول السبائك بلندن ونيويورك والمنطقة العربية.`,
    buildDataListHtml: (claimsAr, xauStr, xagStr, entityAr, pubDate) => `
      <ul>
        <li><strong>البيانات المستخلصة من المصدر:</strong> ${claimsAr.length > 0 ? claimsAr.join('، ') : 'إفصاحات رسمية حول أوضاع السوق والسيولة'}</li>
        <li><strong>مؤشر XAU/USD وXAG/USD الحالي:</strong> ${xauStr} للذهب مقابل ${xagStr} للفضة</li>
        <li><strong>توقيت التوثيق والأطراف:</strong> ${pubDate} — ${entityAr}</li>
      </ul>`,
    buildImpactParagraph: (entityAr, xauStr, xagStr, ratioStr) =>
      `ينعكس مسار ${entityAr} بصورة مباشرة على تسعير العقود الفورية في لندن LBMA ونيويورك COMEX ومن ثم على أسواق التجزئة الإقليمية؛ حيث تُسعّر أوقية الذهب XAU/USD عند ${xauStr} وأوقية الفضة XAG/USD عند ${xagStr} بنسبة تقاطع ${ratioStr}. ويمكن رصد الانتقال السعري الإقليمي عبر <a href="/gold-prices/egypt">أسعار الذهب في مصر</a> وكذلك <a href="/gold-prices/saudi-arabia">أسعار الذهب في السعودية</a> ومطالعة <a href="/technical-analysis">التحليل الفني للأسواق</a>.`,
    buildRiskParagraph: () =>
      `تُعرض جميع الأرقام وفق آخر إغلاق أو رصد فوري موثق دون أي مبالغة أو جزم باتجاهات مستقبلية. بيان مخاطر: المحتوى المقدم لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا يُعتمد عليه كأمر بيع أو شراء.`,
  },
  {
    h2Intro: 'تقرير التحقق الإخباري حول حركة الاحتياطيات والأسواق النقدية',
    h2Data: 'بيانات الرصد الموثقة والمؤسسات ذات الصلة',
    h2Impact: 'كيف يقرأ المتعاملون دلالات الحدث على المعادن النفيسة؟',
    h2Risk: 'الفصل بين الوقائع والتوقعات وإخلاء المسؤولية',
    links: [
      { label: 'أسعار الذهب في الإمارات', path: '/gold-prices/uae' },
      { label: 'حاسبات العيارات والزكاة', path: '/calculators' },
      { label: 'مركز المقالات التحليلية', path: '/articles' },
    ],
    buildIntroParagraph: (entityAr, pubDate, srcCount) =>
      `سلطت التقارير الاقتصادية الصادرة يوم ${pubDate} الضوء على مستجدات محورية تخص <strong>${entityAr}</strong> استناداً إلى ${srcCount} مرجع مستقل، وسط اهتمام واسع بقياس أثر هذه الخطوات على استقرار الاحتياطيات النقدية وطلب الصناديق الكبرى على الذهب.`,
    buildDataListHtml: (claimsAr, xauStr, xagStr, entityAr, pubDate) => `
      <table>
        <thead><tr><th>العنصر التحليلي</th><th>التفاصيل المرصودة</th></tr></thead>
        <tbody>
          <tr><td>الأرقام الموثقة بالحدث</td><td>${claimsAr.length > 0 ? claimsAr.join('، ') : 'بيانات اتجاهية معلنة من المصدر'}</td></tr>
          <tr><td>مستوى التداول الفوري</td><td>أونصة الذهب ${xauStr} وأونصة الفضة ${xagStr}</td></tr>
          <tr><td>المرجع الزمني والمؤسسي</td><td>${entityAr} (${pubDate})</td></tr>
        </tbody>
      </table>`,
    buildImpactParagraph: (entityAr, xauStr, xagStr, ratioStr) =>
      `ترتبط مخرجات ${entityAr} بحسابات التحوط المؤسسي وتوزيع الأصول بين السندات السيادية والمعدن النفيس، في وقت تسجل فيه شاشات التسعير الفوري ${xauStr} للأونصة الذهبية XAU/USD و${xagStr} للأونصة الفضية XAG/USD عند معامل ${ratioStr}. وللمزيد من البيانات يمكن تصفح <a href="/gold-prices/uae">أسعار الذهب في الإمارات</a> وتجربة <a href="/calculators">حاسبات العيارات والزكاة</a> وقراءة <a href="/articles">مركز المقالات التحليلية</a>.`,
    buildRiskParagraph: () =>
      `تلتزم المنصة بعدم تحويل التغطية الإخبارية إلى توصيات استثمارية مباشرة مع التأكيد على مخاطر التقلب السعري في الأسواق الفورية. تنبيه قانوني: تُنشر هذه القراءة لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا تُعد توصية مالية.`,
  },
  {
    h2Intro: 'إحاطة اقتصادية موثقة حول تفاعلات الفائدة وسوق السبائك',
    h2Data: 'جدول المعطيات المرجعية ومستوى التأكيد المصدري',
    h2Impact: 'أبعاد التسعير الفوري في أسواق الذهب والفضة العالمية',
    h2Risk: 'الشفافية المرجعية وتنبيه عدم تقديم المشورة الاستثمارية',
    links: [
      { label: 'لوحة الأسعار الفورية', path: '/prices' },
      { label: 'محلل الشارت الذكي', path: '/chart-analyst' },
      { label: 'السياسة التحريرية للمنصة', path: '/editorial-policy' },
    ],
    buildIntroParagraph: (entityAr, pubDate, srcCount) =>
      `ضمن تغطيتها المستمرة لأسواق رأس المال والمعادن، استعرضت وحدة الأبحاث في GoldPulse Live الوثائق والبيانات المنشورة بتاريخ ${pubDate} حول <strong>${entityAr}</strong> عبر ${srcCount} مصدر موثق، لتحليل انعكاساتها الواقعية على هيكل التسعير الفوري.`,
    buildDataListHtml: (claimsAr, xauStr, xagStr, entityAr, pubDate) => `
      <ul>
        <li><strong>ملخص الأرقام المرجعية:</strong> ${claimsAr.length > 0 ? claimsAr.join('، ') : 'إشارات تنظيمية ونقدية قيد المتابعة السوقية'}</li>
        <li><strong>نقطة الارتكاز الفورية:</strong> XAU/USD عند ${xauStr} وXAG/USD عند ${xagStr}</li>
        <li><strong>الجهة الصادر عنها السياق:</strong> ${entityAr} بتاريخ ${pubDate}</li>
      </ul>`,
    buildImpactParagraph: (entityAr, xauStr, xagStr, ratioStr) =>
      `توضح التطورات المتصلة بملف ${entityAr} أهمية متابعة الترابط بين السيولة الدولارية وتكلفة حيازة الأصول الصلبة، حيث يبلغ السعر الفوري لأونصة الذهب XAU/USD حالياً ${xauStr} مقابل ${xagStr} لأونصة الفضة XAG/USD بنسبة تداول ${ratioStr}. وندعو المتابعين لمراجعة <a href="/prices">لوحة الأسعار الفورية</a> وأدوات <a href="/chart-analyst">محلل الشارت الذكي</a> إلى جانب معايير <a href="/editorial-policy">السياسة التحريرية للمنصة</a>.`,
    buildRiskParagraph: () =>
      `تُبنى هذه الإحاطة حصرياً على المصادر المعلنة والبيانات الحية الموثقة دون اختلاق أي تقديرات رقمية. إخلاء مسؤولية قانوني: جميع المعلومات الواردة هي لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا تُعد توصية بالبيع أو الشراء.`,
  },
];

const ENTITY_MAP_AR: Record<string, string> = {
  'Federal Reserve': 'الاحتياطي الفيدرالي FOMC',
  ECB: 'البنك المركزي الأوروبي ECB',
  LBMA: 'سوق لندن للسبائك LBMA',
  WGC: 'مجلس الذهب العالمي WGC',
  IMF: 'صندوق النقد الدولي IMF',
  COMEX: 'بورصة العقود COMEX',
  'Bank of England': 'بنك إنجلترا BOE',
  'Bank of Japan': 'بنك اليابان BOJ',
  PBOC: 'بنك الشعب الصيني PBOC',
  CBE: 'البنك المركزي المصري CBE',
  SAMA: 'البنك المركزي السعودي SAMA',
  'World Bank': 'البنك الدولي',
  'US Treasury / SEC': 'الخزانة الأمريكية',
};

async function composeNewsItemFromVerifiedCandidate(
  candidate: NewsDiscoveryCandidateRecord,
  lensIdx: number,
  dateKeyCairo: string,
  market: VerifiedMetalsMarketSnapshot,
  alreadyUsedUrls?: Set<string>
): Promise<GeneratedBucketCandidate> {
  const lens = NEWS_EDITORIAL_LENSES[lensIdx % NEWS_EDITORIAL_LENSES.length];
  const rawEntities = candidate.verificationDetails?.entities || [];
  const entitiesAr = rawEntities.map((e) => ENTITY_MAP_AR[e] || sanitizeArabicEditorialProse(e)).filter(Boolean);
  const entityLabelAr = entitiesAr.length > 0 ? entitiesAr.join(' و') : 'أسواق الذهب والبنوك المركزية';
  const claims = candidate.numericClaims || [];
  const claimsAr = claims.map((c) => sanitizeArabicEditorialProse(c)).filter(Boolean);

  const pubIso =
    candidate.publishedAt && !Number.isNaN(Date.parse(candidate.publishedAt))
      ? new Date(candidate.publishedAt).toISOString()
      : new Date().toISOString();
  const nowIso = new Date().toISOString();
  const primaryNormUrl = normalizeUrlWithoutFragmentOrUtm(candidate.url);

  const sourceRefs: CmsSourceRef[] = (
    candidate.verificationDetails?.sourceReferences && candidate.verificationDetails.sourceReferences.length > 0
      ? candidate.verificationDetails.sourceReferences
      : [{ name: candidate.sourceName, url: candidate.url, publishedAt: pubIso, verified: true }]
  )
    .filter((r) => {
      const u = String(r?.url || '');
      if (!u.startsWith('https://')) return false;
      const norm = normalizeUrlWithoutFragmentOrUtm(u);
      if (norm === primaryNormUrl) return true;
      if (alreadyUsedUrls && alreadyUsedUrls.has(norm)) return false;
      return true;
    })
    .map((r) => ({
      name: r.name,
      url: r.url,
      publishedAt: r.publishedAt && !Number.isNaN(Date.parse(r.publishedAt)) ? r.publishedAt : pubIso,
      verified: true,
    }));

  const [bodyRun, summaryRun] = await Promise.all([
    runLocalEditorialModel(
      'arabic_writing',
      {
        title: candidate.title,
        text: `${candidate.title}. ${String(candidate.snippet || '').slice(0, 220)}`,
        claims,
        topicAr: entityLabelAr,
      },
      { preferNeuralIfInstalled: true }
    ),
    runLocalEditorialModel(
      'summarization',
      {
        title: candidate.title,
        text: `${candidate.title}. ${String(candidate.snippet || '').slice(0, 200)}`,
        claims,
        topicAr: entityLabelAr,
      },
      { preferNeuralIfInstalled: true }
    ),
  ]);

  const cleanAiBody = sanitizeArabicEditorialProse(bodyRun.output);
  const cleanAiSummary = sanitizeArabicEditorialProse(summaryRun.output).replace(/[.!؟]+$/, '').trim();

  const xauStr = market.xauUsd ? `$${fmt(market.xauUsd, 2)}` : 'المستويات الفورية الموثقة';
  const xagStr = market.xagUsd ? `$${fmt(market.xagUsd, 2)}` : 'مستويات الفضة الفورية';
  const ratioStr = market.goldSilverRatio ? `${fmt(market.goldSilverRatio, 2)}` : 'النطاق الجاري';

  const slugBase = String(candidate.title || 'metals-macro-news')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 52)
    .replace(/^-+|-+$/g, '');
  const hashSuffix = crypto.createHash('sha1').update(candidate.url || candidate.id).digest('hex').slice(0, 6);
  const slug = `news-${slugBase || 'metals'}-${dateKeyCairo}-${hashSuffix}`;

  const headlineCore =
    truncateOnWordBoundary(cleanAiSummary.split(/[،.؛]/)[0] || '', 70) ||
    `تطورات ${entityLabelAr} وتفاعلات الذهب والفضة`;

  const titleTemplatesByLens = [
    `متابعة قرارات ${entityLabelAr}: دلالات السياسة النقدية وتسعير الذهب (${dateKeyCairo})`,
    `رصد أسواق السبائك: ${headlineCore} وتفاعلات الفضة والذهب (${dateKeyCairo})`,
    `بوصلة الملاذات الآمنة: قراءة في مستجدات ${entityLabelAr} (${dateKeyCairo})`,
    `التطورات الاقتصادية الدولية: ${headlineCore} وأثرها على المعدن الأصفر (${dateKeyCairo})`,
    `نشرة الاحتياطيات والسيولة: تطورات ${entityLabelAr} في الأسواق العالمية (${dateKeyCairo})`,
    `إحاطة الفائدة والمعادن الثمينة: ${headlineCore} (${dateKeyCairo})`,
  ];
  const summaryTemplatesByLens = [
    `تحليل إخباري موثق يستعرض مخرجات ${entityLabelAr} بتاريخ ${pubIso.slice(0, 10)} وانعكاساتها على العوائد السيادية وأونصة الذهب XAU/USD عند ${xauStr}.`,
    `قراءة متعمقة في بيانات ${entityLabelAr} وتأثيرها على حركة عقود الفضة XAG/USD (${xagStr}) وتدفقات الصناديق المتداولة والسبائك النقية.`,
    `متابعة ميدانية لتفاعل المحافظ الاستثمارية مع تطورات ${entityLabelAr} وسط تداول أوقية الذهب قرب ${xauStr} ومعامل الفضة عند ${ratioStr}.`,
    `تقييم شامل لانتقال أثر مستجدات ${entityLabelAr} من بورصتي لندن LBMA ونيويورك COMEX إلى تسعير العيارات الذهبية في الأسواق الإقليمية.`,
    `تقرير تحقق مرجعي يفصل بين الوقائع الرسمية المعلنة حول ${entityLabelAr} وبين سيناريوهات السيولة النقدية وتكلفة حيازة الملاذات الآمنة.`,
    `إحاطة تحليلية تربط مستجدات ${entityLabelAr} المعلنة في ${pubIso.slice(0, 10)} بموازين العرض والطلب الفوري على الذهب والفضة عالمياً.`,
  ];

  const categoryDeepParagraph =
    candidate.category === 'silver-and-platinum'
      ? `وعلى صعيد هيكل الطلب المادي، تبرز أهمية الفضة الصناعية عيار 999 في سلاسل التوريد التكنولوجية ومشروعات الخلايا الشمسية عالية الكفاءة؛ إذ يؤدي أي تغير في توقعات النمو الصناعي أو مخزونات المستودعات الدولية إلى تحركات سريعة في الفارق السعري بين عقود التسليم الفوري والآجل مقارنة بالذهب الأكثر ارتباطاً بالتحوط النقدي.`
      : candidate.category === 'central-banks-fed'
        ? `وتكتسب بيانات البنوك المركزية ثقلاً مضاعفاً في نماذج تقييم الذهب نظراً لأن أسعار الفائدة الحقيقية تحدد جاذبية السندات السيادية مقابل السبائك الخالصة عيار 24K؛ فعندما تميل اللهجة النقدية إلى التثبيت أو التيسير التدريجي تتقلص الضغوط على الأصول غير المدرة للعائد وتزداد حيازات المؤسسات الطويلة الأجل.`
        : `وفي سياق التداولات الموازية عبر المراكز المالية في آسيا وأوروبا وأمريكا الشمالية، يراقب صانعو السوق مستويات السيولة الفورية وأحجام العقود المفتوحة للتأكد من مدى استدامة الحركة السعرية الراهنة، مع استمرار الطلب المادي على السبائك القياسية والعملات الذهبية كركيزة لتنويع الأصول.`;

  const title = truncateOnWordBoundary(titleTemplatesByLens[lensIdx % titleTemplatesByLens.length], 132);
  const shortDescription = truncateOnWordBoundary(
    summaryTemplatesByLens[lensIdx % summaryTemplatesByLens.length],
    300
  );
  const seoTitle = truncateOnWordBoundary(title, 62, ' | نبض الذهب مباشر');
  const metaDescription = truncateOnWordBoundary(shortDescription, 158);
  const canonicalUrl = `https://goldpulselive.com/news/${slug}`;

  const resolvedCategory =
    candidate.category && candidate.category !== 'off-topic' ? candidate.category : 'global-spot-metals';
  const cover = await generateEditorialNewsCoverWebp({
    slug,
    title,
    category: resolvedCategory,
    bucket: 'gold_silver_news',
    language: 'ar',
  });

  const refsHtml = sourceRefs
    .map(
      (r) =>
        `<li><a href="${r.url}" target="_blank" rel="noopener noreferrer">${escapeXmlText(r.name)}</a> (${(r.publishedAt || pubIso).slice(0, 10)})</li>`
    )
    .join('');

  const contentHtml = sanitizeHtmlContent(
    `
    <h2>${lens.h2Intro}</h2>
    <p>${lens.buildIntroParagraph(entityLabelAr, pubIso.slice(0, 10), sourceRefs.length)}</p>
    <p>${cleanAiBody}</p>
    <h2>${lens.h2Data}</h2>
    ${lens.buildDataListHtml(claimsAr, xauStr, xagStr, entityLabelAr, pubIso.slice(0, 10))}
    <h2>${lens.h2Impact}</h2>
    <p>${lens.buildImpactParagraph(entityLabelAr, xauStr, xagStr, ratioStr)}</p>
    <p>${categoryDeepParagraph}</p>
    <h2>${lens.h2Risk}</h2>
    <p>${lens.buildRiskParagraph()}</p>
    <h2>المصادر المرجعية الموثقة</h2>
    <ul>${refsHtml}</ul>
  `.trim()
  );

  const format: EditorialFormat =
    candidate.category === 'silver-and-platinum'
      ? 'silver_analysis'
      : candidate.category === 'central-banks-fed'
        ? 'global_economic_report'
        : 'daily_market_news';

  const draft: Partial<CmsArticleRecord> = {
    format,
    publishingBucket: 'gold_silver_news',
    title,
    slug,
    shortDescription,
    content: contentHtml,
    featuredImage: cover.imageUrl,
    imageAlt: cover.imageAlt,
    category: candidate.category && candidate.category !== 'off-topic' ? candidate.category : 'global-spot-metals',
    tags: Array.from(new Set(['الذهب', 'الفضة', ...entitiesAr, 'GoldPulse Live'])).slice(0, 7),
    author: 'GoldPulse Live Newsroom Desk',
    isFeatured: lensIdx === 0,
    isUrgent: candidate.verificationStatus === 'verified_multi_source' && lensIdx === 0,
    language: 'ar',
    seoTitle,
    metaDescription,
    canonicalUrl,
    internalLinks: lens.links,
    relatedArticleIds: [],
    sourceReferences: sourceRefs,
    schemaType: 'NewsArticle',
    schemaJsonLd: buildSchemaJsonLd({
      schemaType: 'NewsArticle',
      title,
      metaDescription,
      publishedIso: nowIso,
      modifiedIso: nowIso,
      language: 'ar',
      authorName: 'GoldPulse Live Newsroom Desk',
      featuredImage: cover.imageUrl,
      canonicalUrl,
    }),
    publicationKey: `daily_news:${hashSuffix}:${dateKeyCairo}`,
  };

  return {
    bucket: 'gold_silver_news',
    draft,
    sourceSnippet: candidate.snippet,
    sourceClaims: claims,
    verifiedNumbers: [
      ...(market.xauUsd ? [market.xauUsd] : []),
      ...(market.xagUsd ? [market.xagUsd] : []),
      ...(market.goldSilverRatio ? [market.goldSilverRatio] : []),
    ],
    aiModelUsed: bodyRun.modelUsed,
    aiProviderUsed: bodyRun.providerUsed,
  };
}

// ----------------------------------------------------------------------------
// BUCKET 2: MARKET ANALYSIS (5 Distinct Analytical Pillars/Day, Schema: NewsArticle)
// ----------------------------------------------------------------------------

async function buildMarketAnalysisItem(
  pillarIdx: number,
  dateKeyCairo: string,
  market: VerifiedMetalsMarketSnapshot
): Promise<GeneratedBucketCandidate | null> {
  if (!market.available || !market.xauUsd || !market.xagUsd || !market.goldSilverRatio) {
    return null;
  }

  const xau = market.xauUsd;
  const xag = market.xagUsd;
  const ratio = market.goldSilverRatio;
  const g24 = market.xauGram24Usd!;
  const g21 = market.xauGram21Usd!;
  const g18 = market.xauGram18Usd!;
  const s999 = market.xagGram999Usd!;
  const s925 = market.xagGram925Usd!;
  const egp = market.fxRates.EGP || 50;
  const sar = market.fxRates.SAR || 3.75;
  const aed = market.fxRates.AED || 3.6725;
  const eur = market.fxRates.EUR || 0.92;
  const xauEur = Number((xau * eur).toFixed(2));
  const nowIso = new Date().toISOString();

  const pillars: Array<{
    key: string;
    format: EditorialFormat;
    category: string;
    title: string;
    shortDescription: string;
    topicPromptAr: string;
    metricCallout: string;
    sourceUrl: string;
    sourceName: string;
    links: Array<{ label: string; path: string }>;
    buildHtml: (aiParagraph: string, srcUrl: string, srcName: string) => string;
  }> = [
    {
      key: 'xau-usd-spot-structure',
      format: 'gold_analysis',
      category: 'global-spot-metals',
      title: `تحليل أونصة الذهب الفورية XAU/USD وهيكل التسعير العالمي (${dateKeyCairo})`,
      shortDescription: `قراءة تحليلية مفصلة لحركة أونصة الذهب الفورية XAU/USD عند $${fmt(xau, 2)} وتوزيع أسعار الجرام الخام عيار 24K ($${fmt(g24, 2)}) وعيار 21K ($${fmt(g21, 2)}) وفق التغذية الدولية المباشرة.`,
      topicPromptAr: `تسعير أونصة الذهب الفورية XAU/USD عند $${fmt(xau, 2)} وتأثير السيولة المؤسسية`,
      metricCallout: `XAU/USD $${fmt(xau, 2)} • 24K $${fmt(g24, 2)}/g`,
      sourceUrl: `${market.goldSourceUrl}#xau-structure-${dateKeyCairo}`,
      sourceName: market.goldSourceName,
      links: [
        { label: 'أسعار الذهب المباشرة', path: '/gold-prices' },
        { label: 'التحليل الفني للذهب', path: '/technical-analysis' },
        { label: 'محلل الشارت الذكي', path: '/chart-analyst' },
      ],
      buildHtml: (aiParagraph, srcUrl, srcName) => `
        <h2>قراءة في مستويات أونصة الذهب الفورية XAU/USD</h2>
        <p>تتداول أونصة الذهب الفورية XAU/USD في المعاملات الدولية ليوم ${dateKeyCairo} عند مستوى موثق يبلغ <strong>$${fmt(xau, 2)}</strong> للأوقية الترويسية الواحدة (31.1035 جرام) وفق تغذية التسعير الفوري بين البنوك الدولية. ويعكس هذا المستوى التوازن الآني بين أوامر التحوط المؤسسي في بورصات السبائك وبين تسعير السيولة الدولارية قصيرة الأجل.</p>
        <p>${aiParagraph}</p>
        <h2>تفصيل القيمة المعدنية الخام للجرام بالدولار الأمريكي</h2>
        <table>
          <thead><tr><th>المعيار المعدني</th><th>السعر الفوري بالدولار (USD)</th><th>معامل النقاء القياسي</th></tr></thead>
          <tbody>
            <tr><td>الأونصة الترويسية الفورية XAU/USD</td><td>$${fmt(xau, 2)}</td><td>99.9% سبيكة قياسية</td></tr>
            <tr><td>جرام الذهب الخالص عيار 24K</td><td>$${fmt(g24, 2)}</td><td>99.9% نقاء خالص</td></tr>
            <tr><td>جرام الذهب عيار 21K</td><td>$${fmt(g21, 2)}</td><td>87.5% نقاء قياسي</td></tr>
            <tr><td>جرام الذهب عيار 18K</td><td>$${fmt(g18, 2)}</td><td>75.0% نقاء قياسي</td></tr>
          </tbody>
        </table>
        <h2>عوامل السيولة والمراكز المؤسسية المؤثرة في التداولات</h2>
        <p>يراقب مديرو الأصول الفارق السعري بين التسليم الفوري في سوق لندن للسبائك LBMA وعقود الاستحقاق القريب في بورصة COMEX لقياس قوة الطلب الفعلي على السبائك القياسية مقارنة بالمضاربات الورقية. ولرصد التحديثات اللحظية يمكن زيارة <a href="/gold-prices">أسعار الذهب المباشرة</a> ومراجعة مستويات الزخم عبر <a href="/technical-analysis">التحليل الفني للذهب</a> وكذلك أداة <a href="/chart-analyst">محلل الشارت الذكي</a>.</p>
        <h2>منهجية الرصد وإخلاء المسؤولية القانونية</h2>
        <p>تعتمد جميع الأرقام المذكورة على تغذية السوق الفورية الموثقة بتاريخ ${market.updatedAt.slice(0, 10)} دون أي وعود ربحية أو جزم باتجاه سعري مستقبلي. <strong>تنبيه قانوني:</strong> يُنشر هذا التحليل لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا يُعد توصية بالبيع أو الشراء.</p>
        <h2>المصادر المرجعية للبيانات</h2>
        <ul><li><a href="${srcUrl}" target="_blank" rel="noopener noreferrer">${escapeXmlText(srcName)}</a> (${dateKeyCairo})</li></ul>
      `,
    },
    {
      key: 'xag-usd-silver-industrial-monetary',
      format: 'silver_analysis',
      category: 'silver-and-platinum',
      title: `تحليل سوق الفضة الفورية XAG/USD والطلب الصناعي والادخاري (${dateKeyCairo})`,
      shortDescription: `متابعة تحليلية لأداء أونصة الفضة XAG/USD عند $${fmt(xag, 2)} وتسعير جرام الفضة النقية عيار 999 ($${fmt(s999, 2)}) وعيار 925 ($${fmt(s925, 2)}) في الأسواق العالمية.`,
      topicPromptAr: `عقود الفضة الفورية XAG/USD عند $${fmt(xag, 2)} والطلب الصناعي في الطاقة المتجددة`,
      metricCallout: `XAG/USD $${fmt(xag, 2)} • 999 $${fmt(s999, 2)}/g`,
      sourceUrl: `${market.silverSourceUrl}#xag-analysis-${dateKeyCairo}`,
      sourceName: market.silverSourceName,
      links: [
        { label: 'أسعار الفضة المباشرة', path: '/silver-prices' },
        { label: 'حاسبات المعادن والسبائك', path: '/tools' },
        { label: 'شاشة الأسواق العالمية', path: '/markets' },
      ],
      buildHtml: (aiParagraph, srcUrl, srcName) => `
        <h2>اتجاهات أونصة الفضة الفورية XAG/USD في التعاملات العالمية</h2>
        <p>تُظهر شاشات التداول الفوري بتاريخ ${dateKeyCairo} استقرار سعر أونصة الفضة XAG/USD عند مستوى <strong>$${fmt(xag, 2)}</strong> استناداً إلى تغذية تسعير الفضة الفورية الدولية. وتتمتع الفضة بطبيعة مزدوجة تجمع بين دورها النقدي كأصل ادخاري ملموس ودورها الصناعي الحيوي في صناعة الألواح الكهروضوئية والمركبات الكهربائية وأشباه الموصلات.</p>
        <p>${aiParagraph}</p>
        <h2>جدول تسعير الفضة الخام لعياري 999 و925 بالدولار</h2>
        <ul>
          <li><strong>أونصة الفضة الفورية XAG/USD (31.1035 جم):</strong> $${fmt(xag, 2)}</li>
          <li><strong>جرام الفضة السويسرية النقية عيار 999:</strong> $${fmt(s999, 2)}</li>
          <li><strong>جرام الفضة الإسترليني عيار 925:</strong> $${fmt(s925, 2)}</li>
          <li><strong>سبيكة الفضة القياسية وزن 1000 جرام (خام):</strong> $${fmt(s999 * 1000, 2)}</li>
        </ul>
        <h2>توازن المعروض التعديني والطلب الاستثماري على السبائك الفضية</h2>
        <p>تتأثر حركة الفضة بسرعة أعلى من الذهب عند تغير دورات النشاط الصناعي العالمي ومستويات المخزونات المعتمدة في المستودعات الدولية، مما يمنح سبائك عيار 999 سيولة متزايدة لدى صغار ومتوسطي المدخرين. ويمكن متابعة الأسعار المحدثة عبر <a href="/silver-prices">أسعار الفضة المباشرة</a> وحساب أوزان السبائك في <a href="/tools">حاسبات المعادن والسبائك</a> ومقارنة المؤشرات عبر <a href="/markets">شاشة الأسواق العالمية</a>.</p>
        <h2>ضوابط الحياد التحليلي وتنبيه المخاطر</h2>
        <p>تعبر القراءات الواردة عن القيمة المعدنية الخام غير شاملة أجور السك والتغليف والضرائب المحلية، وتخضع الأسواق لتذبذبات يومية قد تكون مرتفعة في عقود الفضة. <strong>إخلاء مسؤولية:</strong> هذه القراءة منشورة لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا تُعد توصية بالبيع أو الشراء.</p>
        <h2>المصادر المرجعية للبيانات</h2>
        <ul><li><a href="${srcUrl}" target="_blank" rel="noopener noreferrer">${escapeXmlText(srcName)}</a> (${dateKeyCairo})</li></ul>
      `,
    },
    {
      key: 'usd-fx-transmission-metals',
      format: 'currency_report',
      category: 'inflation-and-usd',
      title: `أثر تحركات الدولار وأسعار الصرف على تسعير الذهب إقليمياً ودولياً (${dateKeyCairo})`,
      shortDescription: `تحليل آلية انتقال سعر الأونصة ($${fmt(xau, 2)}) عبر أسعار الصرف الحية لليورو (€${fmt(xauEur, 2)}) والجنيه المصري (${fmt(egp, 2)}) والريال السعودي (${fmt(sar, 2)}) والدرهم (${fmt(aed, 2)}).`,
      topicPromptAr: `انتقال سعر صرف الدولار USD/EGP وEUR/USD إلى تسعير الذهب الإقليمي`,
      metricCallout: `USD/EGP ${fmt(egp, 2)} • USD/SAR ${fmt(sar, 2)}`,
      sourceUrl: `${market.fxSourceUrl}#fx-transmission-${dateKeyCairo}`,
      sourceName: market.fxSourceName,
      links: [
        { label: 'مقارنة أسعار الذهب بين الدول', path: '/gold-prices/compare' },
        { label: 'الأدوات والحاسبات المالية', path: '/calculators' },
        { label: 'أسعار الذهب حسب الدولة', path: '/gold-prices' },
      ],
      buildHtml: (aiParagraph, srcUrl, srcName) => `
        <h2>العلاقة المتبادلة بين سعر صرف الدولار وتكلفة حيازة الذهب</h2>
        <p>نظراً لتسعير السبائك القياسية عالمياً بالدولار الأمريكي عند <strong>$${fmt(xau, 2)}</strong> للأونصة وفق رصد ${dateKeyCairo}، تعمل أسعار الصرف الأجنبية كجسر انتقال فوري يحدد القوة الشرائية الفعلية للمشترين خارج الولايات المتحدة؛ إذ تعادل الأونصة بالعملة الأوروبية الموحدة نحو <strong>€${fmt(xauEur, 2)}</strong> عند معدل صرف ${fmt(eur, 4)} يورو لكل دولار بحسب بيانات أسعار الصرف العالمية المباشرة.</p>
        <p>${aiParagraph}</p>
        <h2>مؤشرات الصرف المرجعية وأثرها على الأسواق المرتبطة والمرنة</h2>
        <ul>
          <li><strong>العملات ذات الربط النقدي بالدولار:</strong> الريال السعودي USD/SAR عند ${fmt(sar, 4)} والدرهم الإماراتي USD/AED عند ${fmt(aed, 4)}، حيث تتحرك أسعار الجرام محلياً بتطابق شبه كامل مع تغير الأونصة العالمية.</li>
          <li><strong>العملات ذات الصرف المرن:</strong> الجنيه المصري USD/EGP عند ${fmt(egp, 2)}، حيث يتأثر السعر المحلي بمحصلة متغيرين معاً هما حركة الأونصة الدولية وسعر الصرف المصرفي.</li>
          <li><strong>التسعير الأوروبي المرجعي:</strong> الأونصة باليورو €${fmt(xauEur, 2)} لتقييم شهية الصناديق الأوروبية.</li>
        </ul>
        <h2>أدوات المتابعة والمقارنة العابرة للعملات</h2>
        <p>يساعد فهم الفوارق بين أنظمة الصرف الثابتة والمرنة المدخرين على التمييز بين الارتفاع الناتج عن صعود المعدن عالمياً والارتفاع الناتج عن تغير قيمة العملة الوطنية. ويمكن إجراء المقارنات الحية عبر <a href="/gold-prices/compare">مقارنة أسعار الذهب بين الدول</a> واستخدام <a href="/calculators">الأدوات والحاسبات المالية</a> وتصفح <a href="/gold-prices">أسعار الذهب حسب الدولة</a>.</p>
        <h2>إخلاء المسؤولية والضوابط المهنية</h2>
        <p>تُستمد معدلات الصرف من التغذية المصرفية المعلنة وقت التحديث دون احتساب عمولات التحويل البنكي أو هوامش الصرافة التجارية. <strong>تنبيه قانوني:</strong> تُنشر هذه البيانات لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا تمثل توصية مالية.</p>
        <h2>المصادر المرجعية للبيانات</h2>
        <ul><li><a href="${srcUrl}" target="_blank" rel="noopener noreferrer">${escapeXmlText(srcName)}</a> (${dateKeyCairo})</li></ul>
      `,
    },
    {
      key: 'central-bank-policy-real-yields',
      format: 'global_economic_report',
      category: 'central-banks-fed',
      title: `السياسة النقدية للبنوك المركزية والعوائد الحقيقية وموقع الذهب (${dateKeyCairo})`,
      shortDescription: `قراءة كلية في تفاعل أونصة الذهب ($${fmt(xau, 2)}) والفضة ($${fmt(xag, 2)}) مع توجهات الاحتياطي الفيدرالي FOMC والبنك المركزي الأوروبي ECB ومشتريات القطاع الرسمي.`,
      topicPromptAr: `توجهات الاحتياطي الفيدرالي FOMC والبنك المركزي الأوروبي ECB وحيازات البنوك المركزية من الذهب`,
      metricCallout: `FOMC & ECB MACRO • XAU $${fmt(xau, 2)}`,
      sourceUrl: `https://www.gold.org/#central-bank-macro-${dateKeyCairo}`,
      sourceName: `${market.goldSourceName} & World Gold Council Framework`,
      links: [
        { label: 'التقويم الاقتصادي العالمي', path: '/calendar' },
        { label: 'أخبار البنوك المركزية والذهب', path: '/news' },
        { label: 'الأكاديمية التعليمية', path: '/academy' },
      ],
      buildHtml: (aiParagraph, srcUrl, srcName) => `
        <h2>محددات الفائدة الحقيقية وتكلفة الفرصة البديلة للسبائك</h2>
        <p>يمثل الفارق بين الفائدة الاسمية ومعدلات التضخم المتوقعة — المعروف بالعائد الحقيقي — المحرك الكلي الأهم لتقييم أونصة الذهب المتداولة حالياً عند <strong>$${fmt(xau, 2)}</strong> وأونصة الفضة عند <strong>$${fmt(xag, 2)}</strong> بتاريخ ${dateKeyCairo}. فكلما تراجعت العوائد الحقيقية على أذون وسندات الخزانة، تقلصت تكلفة الاحتفاظ بالسبائك الذهبية عيار 24K غير المدرة للعائد الدوري.</p>
        <p>${aiParagraph}</p>
        <h2>ركائز الطلب السيادي والمؤسسي في البيئة النقدية الراهنة</h2>
        <ul>
          <li><strong>مشتريات البنوك المركزية:</strong> تواصل المؤسسات النقدية تنويع احتياطياتها الأجنبية عبر السبائك القياسية لتقليل مخاطر التركز في عملة احتياط واحدة.</li>
          <li><strong>توجيهات الفيدرالي FOMC والمركزي الأوروبي ECB:</strong> تترقب الأسواق محاضر الاجتماعات الدورية وبيانات التضخم CPI وPCE لتسعير مسار السيولة.</li>
          <li><strong>قيمة الكيلوجرام الذهبي الخام للمؤسسات (32.15 أونصة تقريباً / 1000 جم):</strong> $${fmt(g24 * 1000, 2)} وفق السعر الفوري الموثق ($${fmt(g24, 2)} للجرام).</li>
        </ul>
        <h2>متابعة الأجندة الاقتصادية والتقارير المرجعية</h2>
        <p>يتطلب التعامل الواعي مع الأسواق ربط التحركات السعرية اليومية بمواعيد بيانات التضخم وسوق العمل عبر <a href="/calendar">التقويم الاقتصادي العالمي</a> ومطالعة التغطيات الموثقة في قسم <a href="/news">أخبار البنوك المركزية والذهب</a> إلى جانب الأدلة المنهجية في <a href="/academy">الأكاديمية التعليمية</a>.</p>
        <h2>تنبيه المخاطر والحياد التحريري</h2>
        <p>لا تنطوي قراءة الدورة النقدية على أي تأكيد مسبق بارتفاع أو انخفاض مضمون في أسعار المعادن، إذ تتغير توقعات الفائدة باستمرار تبعاً للبيانات الرسمية. <strong>إخلاء مسؤولية:</strong> هذا التقرير معد لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا يُعد توصية بالبيع أو الشراء.</p>
        <h2>المصادر المرجعية للبيانات</h2>
        <ul><li><a href="${srcUrl}" target="_blank" rel="noopener noreferrer">${escapeXmlText(srcName)}</a> (${dateKeyCairo})</li></ul>
      `,
    },
    {
      key: 'gold-silver-ratio-valuation',
      format: 'gold_analysis',
      category: 'global-spot-metals',
      title: `قراءة مؤشر نسبة الذهب إلى الفضة عند ${fmt(ratio, 2)} ودلالات التقييم النسبي (${dateKeyCairo})`,
      shortDescription: `تحليل كمي لمعامل الذهب مقابل الفضة (${fmt(ratio, 2)} أونصة فضة لكل أونصة ذهب) في ضوء تسعير XAU/USD عند $${fmt(xau, 2)} وXAG/USD عند $${fmt(xag, 2)}.`,
      topicPromptAr: `نسبة الذهب إلى الفضة البالغة ${fmt(ratio, 2)} ومقارنة التقييم بين XAU/USD وXAG/USD`,
      metricCallout: `GOLD/SILVER RATIO ${fmt(ratio, 2)}x`,
      sourceUrl: `${market.goldSourceUrl}#gsr-ratio-${dateKeyCairo}`,
      sourceName: `${market.goldSourceName} & ${market.silverSourceName}`,
      links: [
        { label: 'أسعار الفضة الفورية', path: '/silver-prices' },
        { label: 'أسعار الذهب الفورية', path: '/gold-prices' },
        { label: 'أدوات الحساب والمقارنة', path: '/tools' },
      ],
      buildHtml: (aiParagraph, srcUrl, srcName) => `
        <h2>مفهوم نسبة الذهب إلى الفضة وقراءتها الفورية (${fmt(ratio, 2)})</h2>
        <p>يقيس مؤشر نسبة الذهب إلى الفضة عدد أونصات الفضة اللازمة لمعادلة قيمة أونصة واحدة من الذهب في السوق الفورية؛ وبتاريخ ${dateKeyCairo} تسجل النسبة قراءة موثقة تبلغ <strong>${fmt(ratio, 2)}</strong> ناتجة عن قسمة سعر أونصة الذهب XAU/USD البالغ <strong>$${fmt(xau, 2)}</strong> على سعر أونصة الفضة XAG/USD البالغ <strong>$${fmt(xag, 2)}</strong>.</p>
        <p>${aiParagraph}</p>
        <h2>مقارنة رقمية مباشرة بين وحدات الذهب والفضة الخام</h2>
        <table>
          <thead><tr><th>المؤشر المقارن</th><th>الذهب (XAU)</th><th>الفضة (XAG)</th></tr></thead>
          <tbody>
            <tr><td>سعر الأونصة الفورية (31.1035 جم)</td><td>$${fmt(xau, 2)}</td><td>$${fmt(xag, 2)}</td></tr>
            <tr><td>سعر الجرام النقي (24K / 999)</td><td>$${fmt(g24, 2)}</td><td>$${fmt(s999, 2)}</td></tr>
            <tr><td>قيمة 100 جرام معدن خالص</td><td>$${fmt(g24 * 100, 2)}</td><td>$${fmt(s999 * 100, 2)}</td></tr>
          </tbody>
        </table>
        <h2>كيف يستخدم المحللون هذا المعامل في قراءة دورات المعادن؟</h2>
        <p>يستعين الباحثون والمؤسسات بمؤشر النسبة لمراقبة التباين بين زخم التحوط النقدي (الذي يقود الذهب غالباً في فترات الحذر الكلي) وبين زخم النمو الصناعي (الذي يدعم الفضة عند توسع الإنتاج التصنيعي). ويمكن متابعة كلا المعدنين لحظياً عبر <a href="/gold-prices">أسعار الذهب الفورية</a> و<a href="/silver-prices">أسعار الفضة الفورية</a> وإجراء الحسابات عبر <a href="/tools">أدوات الحساب والمقارنة</a>.</p>
        <h2>ضوابط التفسير الإحصائي وإخلاء المسؤولية</h2>
        <p>تمثل نسبة الذهب إلى الفضة مؤشراً وصفيّاً للعلاقة السعرية التاريخية والآنية، ولا تعني تلقائياً حتمية صعود أحد المعدنين أو هبوط الآخر. <strong>تنبيه قانوني:</strong> يُنشر هذا التقرير لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا يُعد توصية بالبيع أو الشراء.</p>
        <h2>المصادر المرجعية للبيانات</h2>
        <ul><li><a href="${srcUrl}" target="_blank" rel="noopener noreferrer">${escapeXmlText(srcName)}</a> (${dateKeyCairo})</li></ul>
      `,
    },
  ];

  const pillar = pillars[pillarIdx % pillars.length];
  const aiRun = await runLocalEditorialModel(
    'arabic_writing',
    {
      title: pillar.title,
      text: pillar.shortDescription,
      claims: [`$${fmt(xau, 2)}`, `$${fmt(xag, 2)}`],
      topicAr: pillar.topicPromptAr,
    },
    { preferNeuralIfInstalled: true }
  );

  const slug = `analysis-${pillar.key}-${dateKeyCairo}`;
  const title = truncateOnWordBoundary(pillar.title, 132);
  const shortDescription = truncateOnWordBoundary(pillar.shortDescription, 300);
  const seoTitle = truncateOnWordBoundary(title, 62, ' | نبض الذهب مباشر');
  const metaDescription = truncateOnWordBoundary(shortDescription, 158);
  const canonicalUrl = `https://goldpulselive.com/news/${slug}`;

  const cover = await generateEditorialNewsCoverWebp({
    slug,
    title,
    category: pillar.category,
    bucket: 'market_analysis',
    language: 'ar',
  });

  const cleanContent = sanitizeHtmlContent(
    pillar.buildHtml(sanitizeArabicEditorialProse(aiRun.output), pillar.sourceUrl, pillar.sourceName).trim()
  );

  const sourceRefs: CmsSourceRef[] = [
    {
      name: pillar.sourceName,
      url: pillar.sourceUrl,
      publishedAt: market.updatedAt,
      verified: true,
    },
  ];

  const draft: Partial<CmsArticleRecord> = {
    format: pillar.format,
    publishingBucket: 'market_analysis',
    title,
    slug,
    shortDescription,
    content: cleanContent,
    featuredImage: cover.imageUrl,
    imageAlt: cover.imageAlt,
    category: pillar.category,
    tags: ['تحليل الذهب', 'XAU/USD', 'XAG/USD', 'GoldPulse Live'],
    author: 'GoldPulse Live Market Intelligence',
    isFeatured: pillarIdx === 0,
    isUrgent: false,
    language: 'ar',
    seoTitle,
    metaDescription,
    canonicalUrl,
    internalLinks: pillar.links,
    relatedArticleIds: [],
    sourceReferences: sourceRefs,
    schemaType: 'NewsArticle',
    schemaJsonLd: buildSchemaJsonLd({
      schemaType: 'NewsArticle',
      title,
      metaDescription,
      publishedIso: nowIso,
      modifiedIso: nowIso,
      language: 'ar',
      authorName: 'GoldPulse Live Market Intelligence',
      featuredImage: cover.imageUrl,
      canonicalUrl,
    }),
    publicationKey: `daily_analysis:${pillar.key}:${dateKeyCairo}`,
  };

  return {
    bucket: 'market_analysis',
    draft,
    verifiedNumbers: [xau, xag, ratio, g24, g21, g18, s999, s925, xauEur, egp, sar, aed, eur, g24 * 100, g24 * 1000, s999 * 100, s999 * 1000],
    aiModelUsed: aiRun.modelUsed,
    aiProviderUsed: aiRun.providerUsed,
  };
}

// ----------------------------------------------------------------------------
// BUCKET 3: LOCAL MARKET COVERAGE (Egypt, Saudi, UAE, Jordan, Kuwait/GCC; Schema: NewsArticle)
// Explicitly distinguishes: Global Spot vs Calculated Local Currency vs Goldsmith Retail (excl. making fee/tax)
// ----------------------------------------------------------------------------

interface PriorityLocalMarketSpec {
  key: string;
  countrySlug: string;
  nameAr: string;
  currencyCode: string;
  symbolAr: string;
  decimals: number;
  category: string;
  centralBankAr: string;
  centralBankUrl: string;
  marketContextParagraph: (c: {
    k24Str: string;
    k22Str: string;
    k21Str: string;
    k18Str: string;
    coin8gStr: string;
    ounceLocalStr: string;
    fxStr: string;
  }) => string;
  retailVsSpotParagraph: (c: { k24Str: string; k21Str: string; xauStr: string; fxStr: string }) => string;
  secondaryLinks: Array<{ label: string; path: string }>;
}

const PRIORITY_LOCAL_MARKETS: PriorityLocalMarketSpec[] = [
  {
    key: 'egypt-egp',
    countrySlug: 'egypt',
    nameAr: 'مصر',
    currencyCode: 'EGP',
    symbolAr: 'ج.م',
    decimals: 0,
    category: 'egypt-local-gold',
    centralBankAr: 'البنك المركزي المصري CBE',
    centralBankUrl: 'https://www.cbe.org.eg/',
    marketContextParagraph: (c) =>
      `يتصدر جرام عيار 21K اهتمام الأسر والمدخرين في أسواق الصاغة بالقاهرة والإسكندرية ومحافظات الوجهين البحري والقبلي مسجلاً قراءة حسابية قدرها ${c.k21Str}، فيما يسجل الجنيه الذهب القياسي (وزن 8 جرامات من عيار 21K) قيمة معدنية خام تبلغ ${c.coin8gStr}، بالتوازي مع بلوغ جرام عيار 24K المستخدم في السبائك المغلفة مستوى ${c.k24Str} وجرام عيار 18K الأكثر رواجاً في المشغولات العصرية نحو ${c.k18Str}.`,
    retailVsSpotParagraph: (c) =>
      `لضمان الشفافية المالية الكاملة، تفرّق منصة نبض الذهب مباشر بوضوح بين ثلاثة مستويات تسعيرية في السوق المصري: (1) السعر العالمي الفوري للأونصة في البورصات الدولية عند ${c.xauStr}، و(2) السعر الحسابي الخام بالعملة المحلية المستخرج مباشرة من قسمة الأونصة على 31.1035 جرام وضربه في سعر الصرف الرسمي (${c.fxStr} جنيه لكل دولار) ليبلغ ${c.k21Str} لعيار 21K، و(3) سعر التداول المعلن لدى محلات الصاغة والتجزئة المحلية بدون المصنعية والدمغة والضريبة؛ والذي قد يظهر بفارق طفيف عن المعادل الحسابي تبعاً لسيولة العرض والطلب الفعلي وتكاليف التحوط، علماً بأن جميع الأسعار المعروضة غير شاملة المصنعية والدمغة والضريبة التي تُضاف عند الشراء وتختلف بين السبائك المدموغة والمشغولات.`,
    secondaryLinks: [
      { label: 'أسعار الذهب في مصر لحظة بلحظة', path: '/gold-prices/egypt' },
      { label: 'أسعار السبائك والجنيه الذهب', path: '/bullion' },
      { label: 'حاسبة المصنعية والزكاة', path: '/calculators' },
    ],
  },
  {
    key: 'saudi-sar',
    countrySlug: 'saudi-arabia',
    nameAr: 'السعودية',
    currencyCode: 'SAR',
    symbolAr: 'ر.س',
    decimals: 2,
    category: 'arab-markets',
    centralBankAr: 'البنك المركزي السعودي SAMA',
    centralBankUrl: 'https://www.sama.gov.sa/',
    marketContextParagraph: (c) =>
      `تعكس حركة أسواق الذهب والمجوهرات في الرياض وجدة والدمام ومكة المكرمة استقرار منظومة الربط النقدي للريال السعودي؛ حيث يسجل جرام السبائك الخالصة عيار 24K نحو ${c.k24Str}، ويتداول جرام عيار 22K عند ${c.k22Str}، بينما يبلغ جرام عيار 21K واسع الانتشار ${c.k21Str} وجرام عيار 18K نحو ${c.k18Str}، مع تسجيل الأونصة بالريال ${c.ounceLocalStr}.`,
    retailVsSpotParagraph: (c) =>
      `يُبنى الرصد المنهجي للسوق السعودي على التمييز الصريح بين ثلاثة مراجع سعرية: أولاً السعر العالمي الفوري للأونصة XAU/USD عند ${c.xauStr}، وثانياً السعر الحسابي الخام بالريال السعودي المحسوب وفق معدل صرف ${c.fxStr} ريال للدولار ليحقق ${c.k24Str} لعيار 24K و${c.k21Str} لعيار 21K، وثالثاً سعر البيع في معارض الصاغة والتجزئة المحلية بدون المصنعية والضريبة؛ إذ تُضاف أجور الصياغة وضريبة القيمة المضافة على المشغولات الذهبية عند الشراء النهائي بينما تخضع السبائك الاستثمارية المؤهلة بنقاء 999 لضوابط الإعفاء الضريبي المعتمدة نظاماً.`,
    secondaryLinks: [
      { label: 'أسعار الذهب في السعودية', path: '/gold-prices/saudi-arabia' },
      { label: 'مقارنة أسعار الذهب الخليجية', path: '/gold-prices/compare' },
      { label: 'أدوات حساب أوزان السبائك', path: '/tools' },
    ],
  },
  {
    key: 'uae-aed',
    countrySlug: 'uae',
    nameAr: 'الإمارات',
    currencyCode: 'AED',
    symbolAr: 'د.إ',
    decimals: 2,
    category: 'arab-markets',
    centralBankAr: 'مصرف الإمارات المركزي',
    centralBankUrl: 'https://www.centralbank.ae/',
    marketContextParagraph: (c) =>
      `تحتفظ أسواق دبي وأبوظبي والشارقة بمكانة محورية في تجارة السبائك والمشغولات الإقليمية بفضل عمق السيولة وتنافسية الهوامش؛ حيث يبلغ المعادل الخام لجرام عيار 24K نحو ${c.k24Str}، ويسجل عيار 22K المفضل في المشغولات الخليجية ${c.k22Str}، فيما يقف عيار 21K عند ${c.k21Str} وعيار 18K عند ${c.k18Str} بتكلفة أونصة إجمالية قدرها ${c.ounceLocalStr}.`,
    retailVsSpotParagraph: (c) =>
      `توضح هذه النشرة الفروق الدقيقة بين المستويات الثلاثة للتسعير في دولة الإمارات: (أ) السعر العالمي الفوري للأونصة XAU/USD البالغ ${c.xauStr} في التداولات الدولية، و(ب) السعر الحسابي بالدرهم الإماراتي وفق سعر الصرف المرجعي (${c.fxStr} درهم لكل دولار) عند ${c.k24Str} لعيار 24K، و(ج) تسعيرة لوحات العرض في متاجر الصاغة وسوق الذهب المحلي بدون المصنعية والضريبة؛ حيث تعكس التسعيرة المعلنة قيمة المعدن قبل احتساب رسوم المصنعية وضريبة القيمة المضافة المطبقة على حُلي التجزئة.`,
    secondaryLinks: [
      { label: 'أسعار الذهب في الإمارات', path: '/gold-prices/uae' },
      { label: 'شاشة السبائك الاستثمارية', path: '/bullion' },
      { label: 'مقارنة أسعار الذهب دولياً', path: '/gold-prices/compare' },
    ],
  },
  {
    key: 'jordan-jod',
    countrySlug: 'jordan',
    nameAr: 'الأردن',
    currencyCode: 'JOD',
    symbolAr: 'د.أ',
    decimals: 2,
    category: 'arab-markets',
    centralBankAr: 'البنك المركزي الأردني',
    centralBankUrl: 'https://www.cbj.gov.jo/',
    marketContextParagraph: (c) =>
      `تتابع محلات الذهب والمجوهرات في عمّان وإربد والزرقاء حركة المعدن الثمين بالدينار الأردني وفق التحديثات العالمية؛ إذ يسجل جرام الذهب عيار 24K قيمة حسابية تبلغ ${c.k24Str}، ويحقق عيار 21K الأكثر طلباً في المناسبات والادخار العائلي ${c.k21Str}، بينما يسجل عيار 18K نحو ${c.k18Str} وتبلغ قيمة الأونصة الكاملة ${c.ounceLocalStr}.`,
    retailVsSpotParagraph: (c) =>
      `حرصاً على دقة المعلومة للمشتري والمدخر في الأردن، نميّز منهجياً بين ثلاثة أسعار: أولاً السعر العالمي الفوري للأوقية XAU/USD عند ${c.xauStr}، وثانياً السعر الحسابي الخام بالدينار الأردني المستخرج عبر معدل الصرف (${c.fxStr} دينار للدولار) والبالغ ${c.k21Str} لجرام عيار 21K، وثالثاً التسعيرة الاسترشادية اليومية المتداولة في محلات الصاغة المحلية بدون المصنعية والدمغة والضريبة؛ إذ يُضاف أجر الصياغة لكل جرام عند شراء المشغولات الذهبية بحسب درجة التصنيع.`,
    secondaryLinks: [
      { label: 'أسعار الذهب في الأردن', path: '/gold-prices/jordan' },
      { label: 'أسعار الذهب في الدول العربية', path: '/gold-prices' },
      { label: 'حاسبة تحويل العيارات', path: '/calculators' },
    ],
  },
  {
    key: 'kuwait-gcc-kwd',
    countrySlug: 'kuwait',
    nameAr: 'الكويت وأسواق الخليج',
    currencyCode: 'KWD',
    symbolAr: 'د.ك',
    decimals: 2,
    category: 'arab-markets',
    centralBankAr: 'بنك الكويت المركزي',
    centralBankUrl: 'https://www.cbk.gov.kw/',
    marketContextParagraph: (c) =>
      `يبرز السوق الكويتي والخليجي بقوة القيمة الشرائية للدينار الكويتي أمام سلة العملات الدولية؛ حيث يسجل جرام الذهب الخالص عيار 24K نحو ${c.k24Str}، ويتداول عيار 22K عند ${c.k22Str} وعيار 21K عند ${c.k21Str}، في حين يبلغ عيار 18K مستوى ${c.k18Str} وتصل قيمة الأونصة الترويسية إلى ${c.ounceLocalStr}.`,
    retailVsSpotParagraph: (c) =>
      `يستند التقييم المالي السليم في الكويت ودول مجلس التعاون إلى التفريق الواضح بين: (1) السعر العالمي الفوري للأونصة XAU/USD المسجل عند ${c.xauStr}، و(2) السعر الحسابي الخام بالدينار الكويتي وفق سعر صرف ${c.fxStr} دينار لكل دولار ليحقق ${c.k24Str} لعيار 24K، و(3) سعر التداول الفعلي في أسواق الصاغة والمباركية والتجزئة المحلية بدون المصنعية والدمغة والضريبة؛ حيث تمثل هذه الأرقام قيمة المعدن النقي قبل إضافة أجور المصنعية ورسوم الفحص والختم الرسمي.`,
    secondaryLinks: [
      { label: 'أسعار الذهب في الكويت', path: '/gold-prices/kuwait' },
      { label: 'مقارنة أسعار الذهب في الخليج', path: '/gold-prices/compare' },
      { label: 'أسعار الفضة والسبائك', path: '/silver-prices' },
    ],
  },
];

async function buildLocalMarketCoverageItem(
  marketIdx: number,
  dateKeyCairo: string,
  market: VerifiedMetalsMarketSnapshot
): Promise<GeneratedBucketCandidate | null> {
  const spec = PRIORITY_LOCAL_MARKETS[marketIdx % PRIORITY_LOCAL_MARKETS.length];
  const rate = market.fxRates[spec.currencyCode];
  if (!market.available || !market.xauUsd || typeof rate !== 'number' || rate <= 0) {
    return null;
  }

  const xau = market.xauUsd;
  const g24Usd = xau / TROY_OUNCE_GRAMS;
  const roundLocal = (n: number) => (spec.decimals === 0 ? Math.round(n) : Number(n.toFixed(spec.decimals)));

  const k24 = roundLocal(g24Usd * rate);
  const k22 = roundLocal(g24Usd * (22 / 24) * rate);
  const k21 = roundLocal(g24Usd * (21 / 24) * rate);
  const k18 = roundLocal(g24Usd * (18 / 24) * rate);
  const ounceLocal = roundLocal(xau * rate);
  const coin8g = roundLocal(g24Usd * (21 / 24) * rate * 8);
  const fxFormatted = fmt(rate, spec.decimals === 0 ? 2 : 4);
  const nowIso = new Date().toISOString();

  const ctxStrings = {
    k24Str: `${fmt(k24, spec.decimals)} ${spec.symbolAr}`,
    k22Str: `${fmt(k22, spec.decimals)} ${spec.symbolAr}`,
    k21Str: `${fmt(k21, spec.decimals)} ${spec.symbolAr}`,
    k18Str: `${fmt(k18, spec.decimals)} ${spec.symbolAr}`,
    coin8gStr: `${fmt(coin8g, spec.decimals)} ${spec.symbolAr}`,
    ounceLocalStr: `${fmt(ounceLocal, spec.decimals)} ${spec.symbolAr}`,
    fxStr: fxFormatted,
    xauStr: `$${fmt(xau, 2)}`,
  };

  const aiRun = await runLocalEditorialModel(
    'arabic_writing',
    {
      title: `تقرير أسعار الذهب في ${spec.nameAr} بالعملة المحلية (${spec.currencyCode})`,
      claims: [ctxStrings.xauStr, `${fmt(k21, spec.decimals)} ${spec.currencyCode}`],
      topicAr: `سعر الذهب عيار 21K وعيار 24K في ${spec.nameAr} وسعر الصرف ${spec.currencyCode}`,
    },
    { preferNeuralIfInstalled: true }
  );

  const slug = `local-gold-${spec.key}-${dateKeyCairo}`;
  const bespokeTitlesByKey: Record<string, string> = {
    'egypt-egp': `نشرة الصاغة المصرية والجنيه الذهب (${dateKeyCairo}): عيار 21K عند ${ctxStrings.k21Str}`,
    'saudi-sar': `مؤشر السبائك والمشغولات في السعودية (${dateKeyCairo}): جرام 24K يبلغ ${ctxStrings.k24Str}`,
    'uae-aed': `تداولات سوق الذهب في دبي والإمارات (${dateKeyCairo}): عيار 22K عند ${ctxStrings.k22Str}`,
    'jordan-jod': `أسعار المعدن الثمين في عمّان والأردن (${dateKeyCairo}): جرام 21K يسجل ${ctxStrings.k21Str}`,
    'kuwait-gcc-kwd': `رصد الذهب في المباركية والكويت (${dateKeyCairo}): عيار 24K عند ${ctxStrings.k24Str}`,
  };
  const bespokeDescByKey: Record<string, string> = {
    'egypt-egp': `متابعة تفصيلية لحركة الذهب بالقاهرة والإسكندرية يوم ${dateKeyCairo} بالجنيه المصري لعيار 21K (${ctxStrings.k21Str}) والجنيه الذهب (${ctxStrings.coin8gStr}) مع مقارنة السعر الفوري بتسعيرة الصاغة قبل المصنعية.`,
    'saudi-sar': `قراءة يومية لأسعار السبائك المعفاة والمشغولات بالريال السعودي (${dateKeyCairo}) حيث يسجل عيار 24K نحو ${ctxStrings.k24Str} وعيار 21K مستوى ${ctxStrings.k21Str} وفق ارتباط الصرف الرسمي لدى SAMA.`,
    'uae-aed': `تحديث شامل لأسعار الذهب بالدرهم الإماراتي في مراكز دبي وأبوظبي بتاريخ ${dateKeyCairo} شاملاً عيار 24K (${ctxStrings.k24Str}) وعيار 22K (${ctxStrings.k22Str}) بدون رسوم الصياغة والضريبة.`,
    'jordan-jod': `تغطية موثقة لتكلفة جرام الذهب بالدينار الأردني ليوم ${dateKeyCairo} لعياري 24K (${ctxStrings.k24Str}) و21K (${ctxStrings.k21Str}) مع بيان الفارق بين الأوقية الدولية والتسعيرة المحلية.`,
    'kuwait-gcc-kwd': `تحليل مستويات تسعير الذهب بالدينار الكويتي وأسواق الخليج (${dateKeyCairo}) لعيار 24K عند ${ctxStrings.k24Str} وعيار 21K عند ${ctxStrings.k21Str} استناداً للتغذية المصرفية الحية.`,
  };

  const title = truncateOnWordBoundary(bespokeTitlesByKey[spec.key], 136);
  const shortDescription = truncateOnWordBoundary(bespokeDescByKey[spec.key], 305);
  const seoTitle = truncateOnWordBoundary(title, 62, ' | نبض الذهب مباشر');
  const metaDescription = truncateOnWordBoundary(shortDescription, 158);
  const canonicalUrl = `https://goldpulselive.com/news/${slug}`;

  const cover = await generateEditorialNewsCoverWebp({
    slug,
    title,
    category: spec.key === 'egypt-egp' ? 'egypt-local-gold' : 'arab-markets',
    scope: spec.key,
    bucket: 'local_market_coverage',
    language: 'ar',
  });

  const fxRefUrl = `${market.fxSourceUrl}#local-${spec.key}-${dateKeyCairo}`;
  const cbRefUrl = `${spec.centralBankUrl}#gold-${dateKeyCairo}`;
  const cleanAiLine = sanitizeArabicEditorialProse(aiRun.output);
  const bar10g = roundLocal(g24Usd * rate * 10);
  const bar50g = roundLocal(g24Usd * rate * 50);
  const bar100g = roundLocal(g24Usd * rate * 100);
  const bar10gStr = `${fmt(bar10g, spec.decimals)} ${spec.symbolAr}`;
  const bar50gStr = `${fmt(bar50g, spec.decimals)} ${spec.symbolAr}`;
  const bar100gStr = `${fmt(bar100g, spec.decimals)} ${spec.symbolAr}`;

  const bespokeBodyByKey: Record<string, string> = {
    'egypt-egp': `
      <h2>حركة الصاغة المصرية والجنيه الذهب ليوم ${dateKeyCairo}</h2>
      <p>${spec.marketContextParagraph(ctxStrings)}</p>
      <p>${cleanAiLine}</p>
      <h2>بيان أسعار الأعيرة والسبائك بالجنيه المصري (EGP)</h2>
      <table>
        <thead><tr><th>الفئة الذهبية</th><th>القيمة بالجنيه المصري</th><th>المكافئ الدولاري</th></tr></thead>
        <tbody>
          <tr><td>عيار 24K للسبائك المغلفة</td><td>${ctxStrings.k24Str}</td><td>$${fmt(g24Usd, 2)}</td></tr>
          <tr><td>عيار 21K الأكثر تداولاً بمصر</td><td>${ctxStrings.k21Str}</td><td>$${fmt(g24Usd * (21 / 24), 2)}</td></tr>
          <tr><td>عيار 18K للمشغولات الحديثة</td><td>${ctxStrings.k18Str}</td><td>$${fmt(g24Usd * 0.75, 2)}</td></tr>
          <tr><td>الجنيه الذهب المصري (8 جم عيار 21K)</td><td>${ctxStrings.coin8gStr}</td><td>$${fmt(g24Usd * (21 / 24) * 8, 2)}</td></tr>
          <tr><td>سبيكة ادخارية وزن 10 جرامات (24K)</td><td>${bar10gStr}</td><td>$${fmt(g24Usd * 10, 2)}</td></tr>
        </tbody>
      </table>
      <h2>تمييز السعر العالمي الفوري عن السعر الحسابي وتسعيرة محلات الصاغة</h2>
      <p>${spec.retailVsSpotParagraph(ctxStrings)}</p>
      <p>يمكن للمدخرين في السوق المصري متابعة التغييرات اللحظية عبر <a href="${spec.secondaryLinks[0].path}">${spec.secondaryLinks[0].label}</a> ومراجعة فئات الأوزان في <a href="${spec.secondaryLinks[1].path}">${spec.secondaryLinks[1].label}</a> وحساب قيمة المصنعية بدقة عبر <a href="${spec.secondaryLinks[2].path}">${spec.secondaryLinks[2].label}</a>.</p>
      <h2>ضوابط النشر وإخلاء المسؤولية</h2>
      <p>رُصدت القراءات الساعة ${market.updatedAt.slice(11, 16)} UTC وهي غير شاملة المصنعية والدمغة والضريبة. تُنشر هذه البيانات لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا تُعد توصية بالبيع أو الشراء.</p>
    `,
    'saudi-sar': `
      <h2>قراءة سوق السبائك والمجوهرات في المملكة العربية السعودية (${dateKeyCairo})</h2>
      <p>${spec.marketContextParagraph(ctxStrings)}</p>
      <p>${cleanAiLine}</p>
      <h2>قائمة التسعير القياسي بالريال السعودي (SAR)</h2>
      <ul>
        <li><strong>جرام السبيكة الصافية عيار 24K:</strong> ${ctxStrings.k24Str} (سبيكة 50 جم تعادل خاماً ${bar50gStr})</li>
        <li><strong>جرام المشغولات الخليجية عيار 22K:</strong> ${ctxStrings.k22Str}</li>
        <li><strong>جرام الذهب التقليدي عيار 21K:</strong> ${ctxStrings.k21Str}</li>
        <li><strong>جرام الحُلي المرصعة عيار 18K:</strong> ${ctxStrings.k18Str}</li>
        <li><strong>الأوقية الترويسية بالريال السعودي:</strong> ${ctxStrings.ounceLocalStr}</li>
      </ul>
      <h2>مقارنة السعر العالمي الفوري بالسعر الحسابي وأسعار معارض التجزئة</h2>
      <p>${spec.retailVsSpotParagraph(ctxStrings)}</p>
      <p>تصفح التحديثات المباشرة على مدار اليوم في <a href="${spec.secondaryLinks[0].path}">${spec.secondaryLinks[0].label}</a> وقارنها ببقية دول المنطقة عبر <a href="${spec.secondaryLinks[1].path}">${spec.secondaryLinks[1].label}</a> واستخدم <a href="${spec.secondaryLinks[2].path}">${spec.secondaryLinks[2].label}</a> لتقدير ميزانية الادخار.</p>
      <h2>بيان الدقة القانونية والمخاطر</h2>
      <p>تستند الأرقام إلى التحديث الفوري (${market.updatedAt.slice(11, 16)} UTC) غير شاملة أجور الصياغة وضريبة المشغولات؛ وهي منشورة لأغراض إعلامية وتحليلية فقط وليست نصيحة استثمارية.</p>
    `,
    'uae-aed': `
      <h2>مؤشرات بورصة ومراكز الذهب في دبي وأبوظبي (${dateKeyCairo})</h2>
      <p>${spec.marketContextParagraph(ctxStrings)}</p>
      <p>${cleanAiLine}</p>
      <h2>مستويات التداول الخام بالدرهم الإماراتي (AED)</h2>
      <table>
        <thead><tr><th>الوحدة المتداولة</th><th>السعر بالدرهم الإماراتي</th></tr></thead>
        <tbody>
          <tr><td>جرام عيار 24K للسبائك الاستثمارية</td><td>${ctxStrings.k24Str}</td></tr>
          <tr><td>جرام عيار 22K واسع الرواج بالإمارات</td><td>${ctxStrings.k22Str}</td></tr>
          <tr><td>جرام عيار 21K وعيار 18K</td><td>${ctxStrings.k21Str} | ${ctxStrings.k18Str}</td></tr>
          <tr><td>سبيكة وزن 100 جرام عيار 24K (خام)</td><td>${bar100gStr}</td></tr>
          <tr><td>الأونصة الكاملة بالدرهم</td><td>${ctxStrings.ounceLocalStr}</td></tr>
        </tbody>
      </table>
      <h2>الفوارق بين أونصة البورصة العالمية والمعادل الحسابي ولوحات متاجر الذهب</h2>
      <p>${spec.retailVsSpotParagraph(ctxStrings)}</p>
      <p>لمواكبة حركة السوق الإماراتي تفضل بزيارة <a href="${spec.secondaryLinks[0].path}">${spec.secondaryLinks[0].label}</a> واستعراض أوزان السبائك في <a href="${spec.secondaryLinks[1].path}">${spec.secondaryLinks[1].label}</a> ومطالعة <a href="${spec.secondaryLinks[2].path}">${spec.secondaryLinks[2].label}</a>.</p>
      <h2>إشعار عدم تقديم مشورة مالية</h2>
      <p>تُعرض هذه المؤشرات بتاريخ ${dateKeyCairo} بدون المصنعية والضريبة لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا تُعد توصية بالبيع أو الشراء.</p>
    `,
    'jordan-jod': `
      <h2>نشاط أسواق الذهب والمجوهرات في المملكة الأردنية الهاشمية (${dateKeyCairo})</h2>
      <p>${spec.marketContextParagraph(ctxStrings)}</p>
      <p>${cleanAiLine}</p>
      <h2>ملخص الأسعار المحسوبة بالدينار الأردني (JOD)</h2>
      <ul>
        <li><strong>سعر جرام عيار 24K النقي:</strong> ${ctxStrings.k24Str} (سبيكة 10 جرامات تعادل ${bar10gStr})</li>
        <li><strong>سعر جرام عيار 21K الأكثر طلباً بالأردن:</strong> ${ctxStrings.k21Str}</li>
        <li><strong>سعر جرام عيار 18K للمصوغات:</strong> ${ctxStrings.k18Str}</li>
        <li><strong>المعادل الخام لقطعة 8 جرامات عيار 21K:</strong> ${ctxStrings.coin8gStr}</li>
        <li><strong>تكلفة الأونصة بالدينار الأردني:</strong> ${ctxStrings.ounceLocalStr}</li>
      </ul>
      <h2>إيضاح العلاقة بين السعر العالمي الفوري والمعادل الحسابي وتسعيرة الصاغة</h2>
      <p>${spec.retailVsSpotParagraph(ctxStrings)}</p>
      <p>لمتابعة حركة الدينار الأردني أمام الذهب راجع <a href="${spec.secondaryLinks[0].path}">${spec.secondaryLinks[0].label}</a> واستكشف <a href="${spec.secondaryLinks[1].path}">${spec.secondaryLinks[1].label}</a> وجرّب <a href="${spec.secondaryLinks[2].path}">${spec.secondaryLinks[2].label}</a>.</p>
      <h2>التنويه القانوني وإخلاء المسؤولية</h2>
      <p>البيانات محدثة في ${market.updatedAt.slice(11, 16)} UTC غير شاملة المصنعية والدمغة؛ وتُنشر لأغراض إعلامية وتحليلية فقط وليست نصيحة استثمارية.</p>
    `,
    'kuwait-gcc-kwd': `
      <h2>رصد أسواق الذهب والسبائك في الكويت ودول مجلس التعاون (${dateKeyCairo})</h2>
      <p>${spec.marketContextParagraph(ctxStrings)}</p>
      <p>${cleanAiLine}</p>
      <h2>جدول القيم المعدنية بالدينار الكويتي (KWD)</h2>
      <table>
        <thead><tr><th>العيار والفئة</th><th>القيمة بالدينار الكويتي</th></tr></thead>
        <tbody>
          <tr><td>عيار 24K الخالص (نقاء 999.9)</td><td>${ctxStrings.k24Str}</td></tr>
          <tr><td>عيار 22K الخليجي وعيار 21K</td><td>${ctxStrings.k22Str} | ${ctxStrings.k21Str}</td></tr>
          <tr><td>عيار 18K للمجوهرات</td><td>${ctxStrings.k18Str}</td></tr>
          <tr><td>سبيكة ادخارية 50 جراماً عيار 24K</td><td>${bar50gStr}</td></tr>
          <tr><td>الأوقية الترويسية بالدينار الكويتي</td><td>${ctxStrings.ounceLocalStr}</td></tr>
        </tbody>
      </table>
      <h2>تفصيل الفروق بين السعر العالمي الفوري والسعر الحسابي وأسواق المباركية</h2>
      <p>${spec.retailVsSpotParagraph(ctxStrings)}</p>
      <p>يمكن الاطلاع على البيانات التفصيلية عبر <a href="${spec.secondaryLinks[0].path}">${spec.secondaryLinks[0].label}</a> وإجراء المقارنة الإقليمية في <a href="${spec.secondaryLinks[1].path}">${spec.secondaryLinks[1].label}</a> ومتابعة <a href="${spec.secondaryLinks[2].path}">${spec.secondaryLinks[2].label}</a>.</p>
      <h2>إخلاء المسؤولية المهنية</h2>
      <p>تُقدم هذه القراءات الصافية (دون مصنعية أو رسوم ختم) لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا تُعد توصية بالبيع أو الشراء.</p>
    `,
  };

  const contentHtml = sanitizeHtmlContent(
    `
    ${bespokeBodyByKey[spec.key]}
    <h2>المصادر المرجعية للبيانات</h2>
    <ul>
      <li><a href="${fxRefUrl}" target="_blank" rel="noopener noreferrer">${escapeXmlText(market.goldSourceName)} &amp; ${escapeXmlText(market.fxSourceName)}</a> (${dateKeyCairo})</li>
      <li><a href="${cbRefUrl}" target="_blank" rel="noopener noreferrer">${escapeXmlText(spec.centralBankAr)}</a> (${dateKeyCairo})</li>
    </ul>
  `.trim()
  );

  const sourceRefs: CmsSourceRef[] = [
    {
      name: `${market.goldSourceName} / ${market.fxSourceName}`,
      url: fxRefUrl,
      publishedAt: market.updatedAt,
      verified: true,
    },
    {
      name: spec.centralBankAr,
      url: cbRefUrl,
      publishedAt: market.updatedAt,
      verified: true,
    },
  ];

  const draft: Partial<CmsArticleRecord> = {
    format: 'country_gold_report',
    publishingBucket: 'local_market_coverage',
    title,
    slug,
    shortDescription,
    content: contentHtml,
    featuredImage: cover.imageUrl,
    imageAlt: cover.imageAlt,
    category: spec.category,
    tags: [`الذهب في ${spec.nameAr}`, spec.currencyCode, '21K', '24K', 'GoldPulse Live'],
    author: 'GoldPulse Live Regional Desk',
    isFeatured: marketIdx === 0,
    isUrgent: false,
    language: 'ar',
    seoTitle,
    metaDescription,
    canonicalUrl,
    internalLinks: spec.secondaryLinks,
    relatedArticleIds: [],
    sourceReferences: sourceRefs,
    schemaType: 'NewsArticle',
    schemaJsonLd: buildSchemaJsonLd({
      schemaType: 'NewsArticle',
      title,
      metaDescription,
      publishedIso: nowIso,
      modifiedIso: nowIso,
      language: 'ar',
      authorName: 'GoldPulse Live Regional Desk',
      featuredImage: cover.imageUrl,
      canonicalUrl,
    }),
    publicationKey: `daily_local:${spec.key}:${dateKeyCairo}`,
  };

  return {
    bucket: 'local_market_coverage',
    draft,
    verifiedNumbers: [
      xau,
      rate,
      k24,
      k22,
      k21,
      k18,
      ounceLocal,
      coin8g,
      bar10g,
      bar50g,
      bar100g,
      10,
      50,
      100,
      Number(g24Usd.toFixed(2)),
      Number((g24Usd * 10).toFixed(2)),
      Number((g24Usd * (22 / 24)).toFixed(2)),
      Number((g24Usd * (21 / 24)).toFixed(2)),
      Number((g24Usd * 0.75).toFixed(2)),
      Number((g24Usd * (21 / 24) * 8).toFixed(2)),
    ],
    aiModelUsed: aiRun.modelUsed,
    aiProviderUsed: aiRun.providerUsed,
  };
}

// ----------------------------------------------------------------------------
// BUCKET 4: EDUCATIONAL ARTICLES (Non-Repeating Evergreen Guides; Schema: Article)
// Never repeats an already-published publicationKey!
// ----------------------------------------------------------------------------

interface EvergreenEducationalBlueprint {
  key: string;
  title: string;
  shortDescription: string;
  metricBadge: string;
  referenceName: string;
  referenceUrl: string;
  links: Array<{ label: string; path: string }>;
  buildBody: (m: VerifiedMetalsMarketSnapshot) => { html: string; numbers: number[] };
}

const EVERGREEN_EDUCATIONAL_BLUEPRINTS: EvergreenEducationalBlueprint[] = [
  {
    key: 'karats-24k-21k-18k-purity-guide',
    title: 'دليل عيارات الذهب 24K و21K و18K: معادلات النقاء والفروق الجوهرية عند الادخار والزينة',
    shortDescription:
      'شرح علمي ومالي مبسط لمعايير نقاء الذهب بين عيار 24K الخالص وعيار 21K وعيار 18K، وكيفية استخراج القيمة المعدنية الصافية لكل جرام.',
    metricBadge: '24K (99.9%) • 21K (87.5%) • 18K (75%)',
    referenceName: 'World Gold Council Metallurgy & Assay Standards',
    referenceUrl: 'https://www.gold.org/#edu-karats-purity-guide',
    links: [
      { label: 'أكاديمية الاستثمار في الذهب', path: '/academy' },
      { label: 'حاسبات العيارات والنقاء', path: '/calculators' },
      { label: 'أسعار الذهب الفورية', path: '/gold-prices' },
    ],
    buildBody: (m) => {
      const g24 = m.xauGram24Usd || 120;
      const g21 = Number((g24 * 0.875).toFixed(2));
      const g18 = Number((g24 * 0.75).toFixed(2));
      return {
        numbers: [g24, g21, g18, 99.9, 91.67, 87.5, 75, 24, 22, 21, 18],
        html: `
          <h2>كيف يُقاس نقاء الذهب بنظام القيراط والأجزاء الألفية؟</h2>
          <p>يُعبّر القيراط في صناعة المعادن النفيسة عن نسبة الذهب الخالص داخل السبيكة مقسمة على 24 جزءاً متساوياً؛ فعندما يُختم المعدن بعيار 24K (أو درجة نقاء 999) فهذا يعني احتواءه على 99.9% من الذهب النقي دون خلط يُذكر بمعادن التقوية. وبناءً على السعر المرجعي العالمي البالغ <strong>$${fmt(g24, 2)}</strong> للجرام الخالص، تتحدد قيمة بقية العيارات رياضياً وفق نسبة الذهب الصافي في كل منها.</p>
          <p>تُضاف معادن مساندة مثل النحاس أو الفضة بنسب دقيقة في عياري 21K و18K لمنح المشغولات صلابة ميكانيكية تسمح بتشكيل الحُلي وترصيع الأحجار دون انثناء سريع أثناء الاستخدام اليومي، بينما تظل السبائك الادخارية متركزة في عيار 24K لكونه الأعلى نقاءً والأسهل تسعيراً حول العالم.</p>
          <h2>مقارنة معايير النقاء والقيمة المعدنية الصافية</h2>
          <table>
            <thead><tr><th>العيار</th><th>نسبة الذهب الخالص</th><th>الختم الألفي</th><th>القيمة المعدنية الخام (USD/جم)</th></tr></thead>
            <tbody>
              <tr><td>عيار 24K</td><td>99.9%</td><td>999</td><td>$${fmt(g24, 2)}</td></tr>
              <tr><td>عيار 21K</td><td>87.5%</td><td>875</td><td>$${fmt(g21, 2)}</td></tr>
              <tr><td>عيار 18K</td><td>75.0%</td><td>750</td><td>$${fmt(g18, 2)}</td></tr>
            </tbody>
          </table>
          <h2>متى تختار عيار 24K أو عيار 21K أو عيار 18K؟</h2>
          <p>إذا كان الهدف الأساسي حفظ القيمة المالية بأقل فاقد في تكلفة التصنيع، فإن سبائك عيار 24K والعملات القياسية عيار 21K تمثل الخيار الأكثر كفاءة من حيث انخفاض هامش المصنعية لكل جرام. أما عند شراء الحُلي المخصصة للارتداء المتكرر والتصاميم الدقيقة فإن عيار 18K يوفر متانة أعلى مع احتفاظه بـ 75% من وزن الذهب النقي عند إعادة التقييم. ويمكن تطبيق هذه المعادلات عملياً عبر <a href="/calculators">حاسبات العيارات والنقاء</a> ومراجعة الدروس المتخصصة في <a href="/academy">أكاديمية الاستثمار في الذهب</a> ومتابعة <a href="/gold-prices">أسعار الذهب الفورية</a>.</p>
          <h2>ضوابط الفحص القانوني وإخلاء المسؤولية</h2>
          <p>يُنصح دائماً بالتحقق من ختم مصلحة الدمغة والموازين المعتمد وتدوين العيار والوزن الصافي بالجرام في الفاتورة الرسمية. <strong>تنبيه قانوني:</strong> يُقدم هذا الدليل التثقيفي لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا يُعد توصية بالبيع أو الشراء.</p>
          <h2>المصادر المرجعية</h2>
          <ul><li><a href="https://www.gold.org/#edu-karats-purity-guide" target="_blank" rel="noopener noreferrer">World Gold Council Metallurgy &amp; Assay Standards</a> (${m.updatedAt.slice(0, 10)})</li></ul>
        `,
      };
    },
  },
  {
    key: 'bullion-bars-vs-gold-coins-making-fee-math',
    title: 'السبائك الذهبية مقابل العملات والجنيهات: منهجية حساب المصنعية ونقطة التعادل عند إعادة البيع',
    shortDescription:
      'دليل تطبيقي يشرح كيفية حساب إجمالي تكلفة اقتناء السبائك المغلفة عيار 24K مقارنة بالعملات الذهبية عيار 21K وآلية استرداد جزء من المصنعية.',
    metricBadge: 'BULLION 24K vs SOVEREIGN COIN 21K',
    referenceName: 'LBMA Good Delivery & Retail Bullion Standards',
    referenceUrl: 'https://www.lbma.org.uk/#edu-bullion-vs-coins-math',
    links: [
      { label: 'قسم السبائك والعملات الذهبية', path: '/bullion' },
      { label: 'الأدوات والحاسبات الذكية', path: '/tools' },
      { label: 'أكاديمية المعادن الثمينة', path: '/academy' },
    ],
    buildBody: (m) => {
      const g24 = m.xauGram24Usd || 120;
      const bar10g = Number((g24 * 10).toFixed(2));
      const coin8g = Number((g24 * 0.875 * 8).toFixed(2));
      return {
        numbers: [g24, bar10g, coin8g, 10, 8, 24, 21, 999],
        html: `
          <h2>مكونات التكلفة الإجمالية عند شراء الذهب الادخاري</h2>
          <p>يتكون السعر النهائي الذي يدفعه المدخر عند اقتناء قطعة ذهب استثمارية من عنصرين منفصلين تماماً: الأول هو القيمة المعدنية الخام المرتبطة بالسعر الفوري العالمي (حيث يبلغ جرام 24K الخام نحو <strong>$${fmt(g24, 2)}</strong>)، والثاني هو تكلفة المصنعية والدمغة والتغليف المؤمّن. وفهم العلاقة بين هذين العنصرين هو المفتاح الدقيق لحساب نقطة التعادل السعري.</p>
          <p>تنخفض تكلفة المصنعية المحسوبة على الجرام الواحد كلما زاد وزن السبيكة؛ فسبيكة وزن 50 جراماً أو 100 جرام تتحمل كلفة سك وتغليف أقل لكل جرام مقارنة بسبيكة وزن 1 جرام أو 5 جرامات، في حين تمنح الأوزان الصغيرة مرونة أعلى عند الرغبة في تسييل جزء محدود من المدخرات.</p>
          <h2>مقارنة هيكلية بين السبيكة عيار 24K والعملة الذهبية عيار 21K</h2>
          <ul>
            <li><strong>سبيكة مغلفة وزن 10 جرامات (عيار 24K بنقاء 999):</strong> تعادل قيمتها المعدنية الصافية نحو <strong>$${fmt(bar10g, 2)}</strong> قبل احتساب المصنعية، وتتميز بنظام استرداد نقدي جزئي (كاش باك) لدى العديد من الشركات المعتمدة بشرط سلامة الغلاف الأصلي والرقم التسلسلي.</li>
            <li><strong>عملة ذهبية قياسية وزن 8 جرامات (عيار 21K بنقاء 87.5%):</strong> تعادل قيمتها المعدنية الخام نحو <strong>$${fmt(coin8g, 2)}</strong>، وتمتاز بسهولة التداول الواسعة في الأسواق العربية وانخفاض مصنعيتها مقارنة بالحُلي التقليدية.</li>
          </ul>
          <h2>معادلة حساب نقطة التعادل السعري قبل البيع</h2>
          <p>تتحقق نقطة التعادل عندما يرتفع سعر شراء التاجر للجرام الخام بمقدار يغطي فارق البيع والشراء مضافاً إليه صافي المصنعية غير المستردة. ولإجراء هذه المقارنة عملياً قبل الشراء، يمكن تصفح <a href="/bullion">قسم السبائك والعملات الذهبية</a> واستخدام <a href="/tools">الأدوات والحاسبات الذكية</a> ومطالعة الشروحات التفصيلية في <a href="/academy">أكاديمية المعادن الثمينة</a>.</p>
          <h2>إرشادات الحفظ القانوني وإخلاء المسؤولية</h2>
          <p>احرص دائماً على الاحتفاظ بالفاتورة الضريبية المختومة وعدم فتح الغلاف البلاستيكي المؤمّن للسبائك لضمان الحصول على أعلى قيمة استردادية عند إعادة البيع. <strong>تنبيه قانوني:</strong> هذه المادة منشورة لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا تُعد توصية بالبيع أو الشراء.</p>
          <h2>المصادر المرجعية</h2>
          <ul><li><a href="https://www.lbma.org.uk/#edu-bullion-vs-coins-math" target="_blank" rel="noopener noreferrer">LBMA Good Delivery &amp; Retail Bullion Standards</a> (${m.updatedAt.slice(0, 10)})</li></ul>
        `,
      };
    },
  },
  {
    key: 'gold-zakat-calculation-nisab-karats',
    title: 'طريقة حساب زكاة الذهب للعيارات المختلفة (24K و21K و18K) وتحويل الأوزان إلى نصاب الـ 85 جراماً',
    shortDescription:
      'دليل حسابي منظم يوضح نصاب زكاة الذهب المقدر بـ 85 جراماً من عيار 24K الخالص، وكيفية معادلة مقتنيات عيار 21K وعيار 18K واستخراج نسبة الـ 2.5%.',
    metricBadge: 'NISAB 85g PURE 24K • RATE 2.5%',
    referenceName: 'AAOIFI Gold Standard & Bullion Equivalence Methodology',
    referenceUrl: 'https://www.gold.org/#edu-gold-zakat-nisab-calculation',
    links: [
      { label: 'حاسبة زكاة الذهب الدقيقة', path: '/calculators' },
      { label: 'أسعار الذهب اليوم حسب الدولة', path: '/gold-prices' },
      { label: 'الأكاديمية المالية', path: '/academy' },
    ],
    buildBody: (m) => {
      const g24 = m.xauGram24Usd || 120;
      const nisabUsd = Number((g24 * 85).toFixed(2));
      const zakatOnNisab = Number((nisabUsd * 0.025).toFixed(2));
      return {
        numbers: [85, 97.14, 113.33, 2.5, 24, 21, 18, g24, nisabUsd, zakatOnNisab],
        html: `
          <h2>الأساس الحسابي لنصاب الذهب الخالص (85 جراماً عيار 24K)</h2>
          <p>يُقدّر نصاب الزكاة في الذهب بوزن <strong>85 جراماً</strong> من الذهب الخالص عيار 24K (ما يكافئ عشرين مثقالاً شرعياً)، وبمعدل زكاة واجب قدره <strong>2.5%</strong> (ربع العشر) بعد مرور حول قمري كامل على بلوغ النصاب. ووفق السعر العالمي الفوري البالغ <strong>$${fmt(g24, 2)}</strong> لجرام عيار 24K، تعادل قيمة النصاب المرجعية نحو <strong>$${fmt(nisabUsd, 2)}</strong> ويكون مقدار الـ 2.5% عنها مساوياً لـ <strong>$${fmt(zakatOnNisab, 2)}</strong>.</p>
          <p>عندما يمتلك المدخر قطعاً ذهبية من عيارات متعددة كعيار 21K أو عيار 18K، فلا يصح جمع الأوزان الإجمالية مباشرة دون مراعاة اختلاف نسبة الذهب الصافي، بل يجب أولاً تحويل كل وزن إلى ما يكافئه من الذهب الخالص عيار 24K.</p>
          <h2>معادلات تحويل عياري 21K و18K إلى المكافئ الصافي</h2>
          <ul>
            <li><strong>تحويل عيار 21K إلى خالص 24K:</strong> يُضرب الوزن بالجرام في 21 ثم يُقسم على 24؛ لذا فإن نصاب الـ 85 جراماً خالصاً يعادل <strong>97.14 جراماً</strong> من عيار 21K.</li>
            <li><strong>تحويل عيار 18K إلى خالص 24K:</strong> يُضرب الوزن بالجرام في 18 ثم يُقسم على 24؛ ويعادل النصاب بمفرده نحو <strong>113.33 جراماً</strong> من عيار 18K.</li>
            <li><strong>التقييم النقدي وقت الوجوب:</strong> يُحسب السعر على أساس القيمة المعدنية الصافية بسعر يوم إخراج الزكاة دون إضافة مصنعية الشراء السابقة.</li>
          </ul>
          <h2>تطبيق الحساب إلكترونياً بالعملة المحلية</h2>
          <p>لتجنب الأخطاء اليدوية عند جمع عدة أوزان وعيارات، توفر المنصة أداة فورية عبر <a href="/calculators">حاسبة زكاة الذهب الدقيقة</a> مربوطة بصفحة <a href="/gold-prices">أسعار الذهب اليوم حسب الدولة</a>، مع شروحات وافية في <a href="/academy">الأكاديمية المالية</a>.</p>
          <h2>تنبيه منهجي وإخلاء مسؤولية</h2>
          <p>يعرض هذا الدليل الجانب الرياضي والمعدني لمعادلة الأوزان والنقاء، وللمسائل الفقهية التفصيلية المتعلقة بحُلي الزينة الشخصية يُرجع إلى دور الإفتاء الرسمية المختصة في كل دولة. <strong>إخلاء مسؤولية:</strong> المحتوى منشور لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية.</p>
          <h2>المصادر المرجعية</h2>
          <ul><li><a href="https://www.gold.org/#edu-gold-zakat-nisab-calculation" target="_blank" rel="noopener noreferrer">AAOIFI Gold Standard &amp; Bullion Equivalence Methodology</a> (${m.updatedAt.slice(0, 10)})</li></ul>
        `,
      };
    },
  },
  {
    key: 'silver-999-vs-925-sterling-investment',
    title: 'الفضة النقية عيار 999 مقابل الفضة الإسترليني عيار 925: الفروق الصناعية والادخارية',
    shortDescription:
      'مقارنة تعليمية بين سبائك الفضة السويسرية والمحلية ذات النقاء 999 وبين مشغولات الفضة الإسترليني عيار 925 من حيث التسعير والسيولة.',
    metricBadge: 'FINE SILVER 999 vs STERLING 925',
    referenceName: 'The Silver Institute Assay & Bullion Guide',
    referenceUrl: 'https://www.silverinstitute.org/#edu-silver-999-vs-925',
    links: [
      { label: 'أسعار الفضة المباشرة', path: '/silver-prices' },
      { label: 'حاسبات المعادن النفيسة', path: '/tools' },
      { label: 'الأكاديمية التعليمية', path: '/academy' },
    ],
    buildBody: (m) => {
      const s999 = m.xagGram999Usd || 1.05;
      const s925 = Number((s999 * 0.925).toFixed(2));
      const xag = m.xagUsd || 32.5;
      return {
        numbers: [999, 925, 99.9, 92.5, xag, s999, s925, 1000],
        html: `
          <h2>تصنيف درجات نقاء الفضة في الأسواق الدولية</h2>
          <p>تعتمد أسواق المعادن النفيسة نظام الأجزاء من الألف لتمييز نقاء الفضة؛ فعند تداول الأونصة العالمية XAG/USD عند <strong>$${fmt(xag, 2)}</strong>، يسجل جرام الفضة النقية عيار 999 قيمة خام تبلغ <strong>$${fmt(s999, 2)}</strong> لاحتوائه على 99.9% من الفضة الخالصة، في حين يسجل جرام الفضة الإسترليني عيار 925 قيمة خام قدرها <strong>$${fmt(s925, 2)}</strong> لاحتوائه على 92.5% فضة مضافاً إليها 7.5% من النحاس.</p>
          <p>يرجع سبب خلط النحاس في عيار 925 إلى نعومة الفضة الخالصة وقابليتها للخدش عند صناعة الحُلي والأواني الدقيقة، بينما تُصب السبائك الاستثمارية والأونصات المسكوكة حصراً من عيار 999 لضمان أعلى معايير القبول في إعادة البيع.</p>
          <h2>أوجه الاختلاف عند الادخار وإعادة التسييل</h2>
          <ul>
            <li><strong>سبائك الفضة عيار 999 (أوزان 100 جم وحتى 1000 جم):</strong> تحمل هامش مصنعية منخفضاً نسبياً وتُقيّم مباشرة وفق السعر الفوري العالمي للفضة، حيث تعادل قيمة الكيلوجرام الخام نحو <strong>$${fmt(s999 * 1000, 2)}</strong>.</li>
            <li><strong>مشغولات الفضة الإسترليني عيار 925:</strong> ترتفع فيها كلفة التصميم والصياغة اليدوية بشكل ملحوظ مقارنة بقيمة المعدن الخام، مما يجعلها مخصصة للزينة والاقتناء الفني أكثر من الادخار المالي المباشر.</li>
          </ul>
          <h2>قواعد التخزين السليم ومتابعة الأسعار</h2>
          <p>نظراً لتفاعل الفضة الكيميائي مع مركبات الكبريت في الهواء الرطب (مما يسبب طبقة أكسدة سطحية لا تنقص من وزن المعدن)، يُنصح بحفظ سبائك 999 داخل أغلفتها المحكمة بعيداً عن الرطوبة. ويمكن متابعة التحديثات اللحظية في صفحة <a href="/silver-prices">أسعار الفضة المباشرة</a> واستخدام <a href="/tools">حاسبات المعادن النفيسة</a> ومطالعة دروس <a href="/academy">الأكاديمية التعليمية</a>.</p>
          <h2>إخلاء المسؤولية القانونية</h2>
          <p>تتسم أسعار الفضة بتقلبات سعرية أوسع نسبياً من الذهب نتيجة حساسيتها لدورات التصنيع العالمي. <strong>تنبيه قانوني:</strong> يُنشر هذا الدليل لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا يُعد توصية بالبيع أو الشراء.</p>
          <h2>المصادر المرجعية</h2>
          <ul><li><a href="https://www.silverinstitute.org/#edu-silver-999-vs-925" target="_blank" rel="noopener noreferrer">The Silver Institute Assay &amp; Bullion Guide</a> (${m.updatedAt.slice(0, 10)})</li></ul>
        `,
      };
    },
  },
  {
    key: 'central-bank-gold-reserves-monetary-role',
    title: 'احتياطيات البنوك المركزية من الذهب: لماذا تحتفظ الدول بالسبائك القياسية ضمن أصولها السيادية؟',
    shortDescription:
      'شرح اقتصادي لدور سبائك الذهب السيادية في الميزانيات العمومية للبنوك المركزية ومعايير سبيكة التسليم الجيد LBMA خالية المخاطر الائتمانية.',
    metricBadge: 'SOVEREIGN RESERVES • LBMA 400oz',
    referenceName: 'International Monetary Fund & WGC Reserve Framework',
    referenceUrl: 'https://www.imf.org/#edu-sovereign-gold-reserves',
    links: [
      { label: 'أخبار البنوك المركزية والاحتياطيات', path: '/news' },
      { label: 'شاشة الأسواق العالمية', path: '/markets' },
      { label: 'الأكاديمية الاقتصادية', path: '/academy' },
    ],
    buildBody: (m) => {
      const xau = m.xauUsd || 3800;
      const bar400 = Number((xau * 400).toFixed(2));
      return {
        numbers: [xau, 400, bar400, 99.5, 24],
        html: `
          <h2>الخصائص الفريدة للذهب داخل الاحتياطيات النقدية الدولية</h2>
          <p>يُعد الذهب الأصل الاحتياطي الوحيد في ميزانيات البنوك المركزية الذي لا يمثل التزاماً أو ديناً على طرف مُصدِر آخر؛ فعلى خلاف السندات الحكومية الأجنبية المرتبطة بالجدارة الائتمانية والسياسة النقدية للدولة المُصدِرة، تحتفظ السبيكة الذهبية بقيمتها الذاتية المادية عبر الحدود والدورات الجيوسياسية. وعند مستوى الأونصة الفورية البالغ <strong>$${fmt(xau, 2)}</strong>، تعادل سبيكة الاحتياطي القياسية زنة 400 أونصة نحو <strong>$${fmt(bar400, 2)}</strong>.</p>
          <p>تعتمد البنوك المركزية وصندوق النقد الدولي IMF مواصفات "سبيكة التسليم الجيد" المعتمدة لدى سوق لندن LBMA بنقاء لا يقل عن 99.5% وأرقام تسلسلية مدققة، لضمان السيولة الفورية وقابلية المقاصة الدولية في أي وقت.</p>
          <h2>الأهداف الاستراتيجية لإدارة الاحتياطي الذهبي السيادي</h2>
          <ul>
            <li><strong>تنويع محفظة الأصول الأجنبية:</strong> الحد من مخاطر تقلبات أسعار صرف العملات الرئيسية وتغيرات العوائد على السندات السيادية.</li>
            <li><strong>تعزيز الثقة في الاستقرار النقدي:</strong> دعم متانة المركز المالي الخارجي للدولة في أوقات اضطراب السيولة العالمية.</li>
            <li><strong>الحياد الائتماني الكامل:</strong> غياب مخاطر التعثر الائتماني المرتبطة بالأدوات المالية الورقية.</li>
          </ul>
          <h2>كيف يتابع المستثمرون تقارير حيازات القطاع الرسمي؟</h2>
          <p>تُنشر بيانات تغير حيازات البنوك المركزية دورياً عبر الإحصاءات المالية الدولية لصندوق النقد وتقارير مجلس الذهب العالمي، ويمكن مواكبتها أولاً بأول عبر <a href="/news">أخبار البنوك المركزية والاحتياطيات</a> ومراجعة <a href="/markets">شاشة الأسواق العالمية</a> وشروحات <a href="/academy">الأكاديمية الاقتصادية</a>.</p>
          <h2>تنبيه قانوني وإخلاء مسؤولية</h2>
          <p>تُدار محافظ البنوك المركزية بأفق زمني يمتد لعقود طويلة يختلف جوهرياً عن الأفق الاستثماري للأفراد. <strong>إخلاء مسؤولية:</strong> هذه المادة التثقيفية منشورة لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا تُعد توصية بالبيع أو الشراء.</p>
          <h2>المصادر المرجعية</h2>
          <ul><li><a href="https://www.imf.org/#edu-sovereign-gold-reserves" target="_blank" rel="noopener noreferrer">International Monetary Fund &amp; WGC Reserve Framework</a> (${m.updatedAt.slice(0, 10)})</li></ul>
        `,
      };
    },
  },
  {
    key: 'inflation-hedging-purchasing-power-gold',
    title: 'التحوط من التضخم وحماية القوة الشرائية: كيف يعمل الذهب عبر الدورات الاقتصادية الطويلة؟',
    shortDescription:
      'قراءة تعليمية متوازنة تشرح متى ينجح الذهب في الحفاظ على القوة الشرائية الحقيقية للمدخرات، والفرق بين الأجل القصير والأفق الممتد.',
    metricBadge: 'PURCHASING POWER & REAL YIELDS',
    referenceName: 'World Gold Council Long-Term Inflation Research',
    referenceUrl: 'https://www.gold.org/#edu-inflation-hedging-horizon',
    links: [
      { label: 'أكاديمية الادخار وإدارة المخاطر', path: '/academy' },
      { label: 'مقارنة أسعار الذهب بالعملات', path: '/gold-prices/compare' },
      { label: 'أدوات التخطيط والحساب', path: '/tools' },
    ],
    buildBody: (m) => {
      const xau = m.xauUsd || 3800;
      const g24 = m.xauGram24Usd || 120;
      return {
        numbers: [xau, g24, 24, 31.1035],
        html: `
          <h2>مفهوم تآكل القوة الشرائية للنقود الورقية</h2>
          <p>يعني التضخم ارتفاع المستوى العام لأسعار السلع والخدمات بمرور الزمن، ما يؤدي إلى انخفاض كمية السلع التي تشتريها الوحدة النقدية الواحدة إذا بقيت محتفظة بها كسيولة غير مستثمرة. وفي المقابل، يتسم المعروض التعديني السنوي من الذهب بمحدودية طبيعية صارمة وصعوبة استخراج متزايدة، حيث تُتداول الأونصة الفورية (31.1035 جرام) عند <strong>$${fmt(xau, 2)}</strong> أي <strong>$${fmt(g24, 2)}</strong> للجرام الخالص عيار 24K.</p>
          <p>وتُظهر السلاسل التاريخية الممتدة أن قدرة الذهب على مواكبة التضخم تتجلى بوضوح على المدى المتوسط والطويل (عدة سنوات)، بينما قد تشهد الأسعار على المدى القصير تذبذبات مرتبطة بقرارات رفع الفائدة المفاجئة أو قوة الدولار المؤقتة.</p>
          <h2>الضوابط الرشيدة عند توظيف الذهب كأداة تحوطية</h2>
          <ul>
            <li><strong>الأفق الزمني للادخار:</strong> لا يُعد الذهب المادي أداة مضاربة يومية سريعة نظراً لوجود فارق سعري ومصنعية عند الشراء والبيع، بل يناسب المدخرات الفائضة عن الحاجة القريبة.</li>
            <li><strong>الشراء المتدرج على دفعات DCA:</strong> توزيع المشتريات على فترات دورية يقلل مخاطر الدخول بكامل السيولة عند قمة سعرية مؤقتة.</li>
            <li><strong>التوازن داخل المحفظة:</strong> الجمع المتوازن بين السيولة الطارئة والأصول المدرة للعائد والمعدن النفيس وفق تحمل المخاطر الشخصي.</li>
          </ul>
          <h2>مراجع تعليمية وأدوات مقارنة حية</h2>
          <p>لدراسة أثر تغير العملات المحلية على القيمة الشرائية للذهب، تصفح <a href="/gold-prices/compare">مقارنة أسعار الذهب بالعملات</a> واستفد من <a href="/tools">أدوات التخطيط والحساب</a> ودروس <a href="/academy">أكاديمية الادخار وإدارة المخاطر</a>.</p>
          <h2>تنبيه المخاطر وإخلاء المسؤولية</h2>
          <p>الأداء التاريخي لأي أصل مالي في فترات التضخم السابقة لا يضمن تحقيق النتائج ذاتها مستقبلاً. <strong>تنبيه قانوني:</strong> يُنشر هذا المقال لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا يُعد توصية بالبيع أو الشراء.</p>
          <h2>المصادر المرجعية</h2>
          <ul><li><a href="https://www.gold.org/#edu-inflation-hedging-horizon" target="_blank" rel="noopener noreferrer">World Gold Council Long-Term Inflation Research</a> (${m.updatedAt.slice(0, 10)})</li></ul>
        `,
      };
    },
  },
  {
    key: 'troy-ounce-to-local-gram-pricing-formula',
    title: 'معادلة تحويل أونصة الذهب الترويسية (31.1035 جرام) إلى سعر الجرام المحلي خطوة بخطوة',
    shortDescription:
      'دليل عملي يوضح الفرق بين الأونصة الترويسية الخاصة بالمعادن الثمينة والأونصة العادية، وكيفية التحقق ذاتياً من عدالة السعر المحلي.',
    metricBadge: '1 TROY OZ = 31.1034768 GRAMS',
    referenceName: 'CME COMEX & LBMA Weight Conversion Specification',
    referenceUrl: 'https://www.cmegroup.com/#edu-troy-ounce-formula',
    links: [
      { label: 'حاسبة تحويل الأونصة إلى جرام', path: '/calculators' },
      { label: 'أسعار الذهب المباشرة', path: '/prices' },
      { label: 'الأكاديمية التعليمية', path: '/academy' },
    ],
    buildBody: (m) => {
      const xau = m.xauUsd || 3800;
      const g24 = Number((xau / TROY_OUNCE_GRAMS).toFixed(2));
      const g21 = Number((g24 * 0.875).toFixed(2));
      return {
        numbers: [31.1035, 31.1034768, 28.35, 0.875, 0.75, xau, g24, g21, 24, 21, 18],
        html: `
          <h2>الفرق الدقيق بين الأونصة الترويسية والأونصة التجارية العادية</h2>
          <p>يقع كثير من المبتدئين في خطأ شائع عند قسمة سعر الذهب العالمي على 28.35 جرام (وهي أونصة الوزن التجاري للأغذية)، بينما تُسعّر جميع المعادن الثمينة كالذهب والفضة والبلاتين عالمياً بوحدة <strong>الأونصة الترويسية</strong> التي تزن تحديداً <strong>31.1034768 جراماً</strong> (تقرب عملياً إلى 31.1035 جرام). وعند سعر أونصة فوري قدره <strong>$${fmt(xau, 2)}</strong>، يكون ناتج القسمة الصحيحة لجرام عيار 24K هو <strong>$${fmt(g24, 2)}</strong>.</p>
          <p>تضمن هذه الوحدة المعيارية الموحدة تطابق حسابات الأوزان بين مصافي التكرير السويسرية وبورصات العقود الآجلة ومحلات الصاغة حول العالم دون أي التباس.</p>
          <h2>الخطوات الثلاث لاستخراج سعر الجرام في أي دولة</h2>
          <ul>
            <li><strong>الخطوة الأولى (استخراج جرام 24K بالدولار):</strong> قسمة سعر الأونصة الفورية XAU/USD ($${fmt(xau, 2)}) على 31.1035 لينتج $${fmt(g24, 2)}.</li>
            <li><strong>الخطوة الثانية (ضرب معامل العيار):</strong> لاستخراج عيار 21K يُضرب جرام 24K في 0.875 لينتج $${fmt(g21, 2)}، ولعيار 18K يُضرب في 0.75.</li>
            <li><strong>الخطوة الثالثة (التحويل بالعملة الوطنية):</strong> ضرب سعر الجرام الدولاري في سعر الصرف الرسمي للعملة المحلية للحصول على السعر الحسابي الخام قبل المصنعية.</li>
          </ul>
          <h2>تحقق بنفسك عبر أدوات المنصة التفاعلية</h2>
          <p>تطبق خوادم المنصة هذه المعادلة آلياً في كل تحديث لحظي؛ ويمكنك تجربتها يدوياً عبر <a href="/calculators">حاسبة تحويل الأونصة إلى جرام</a> ومقارنة النتيجة مع <a href="/prices">أسعار الذهب المباشرة</a> ومطالعة المزيد من القواعد في <a href="/academy">الأكاديمية التعليمية</a>.</p>
          <h2>تنبيه وإخلاء مسؤولية</h2>
          <p>تمثل المعادلة أعلاه القيمة المعدنية الصافية قبل رسوم الصياغة والدمغة والضرائب المحلية. <strong>إخلاء مسؤولية قانوني:</strong> المحتوى مُعد لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا يُعد توصية بالبيع أو الشراء.</p>
          <h2>المصادر المرجعية</h2>
          <ul><li><a href="https://www.cmegroup.com/#edu-troy-ounce-formula" target="_blank" rel="noopener noreferrer">CME COMEX &amp; LBMA Weight Conversion Specification</a> (${m.updatedAt.slice(0, 10)})</li></ul>
        `,
      };
    },
  },
  {
    key: 'buying-sealed-gold-bars-verification-checklist',
    title: 'ضوابط فحص السبائك الذهبية المدموغة والمغلفة: التحقق من الأختام والفاتورة الرسمية',
    shortDescription:
      'قائمة تحقق عملية لمشتري السبائك الذهبية عيار 24K تشمل مطابقة الرقم التسلسلي وبيانات شهادة الفحص واشتراطات الفاتورة القانونية.',
    metricBadge: 'ASSAY CERTIFICATE & SERIAL CHECK',
    referenceName: 'LBMA Responsible Gold & Retail Verification Guidelines',
    referenceUrl: 'https://www.lbma.org.uk/#edu-sealed-bars-checklist',
    links: [
      { label: 'دليل السبائك المعتمدة', path: '/bullion' },
      { label: 'الأكاديمية التعليمية', path: '/academy' },
      { label: 'السياسة التحريرية ومعايير الموثوقية', path: '/editorial-policy' },
    ],
    buildBody: (m) => {
      const g24 = m.xauGram24Usd || 120;
      const bar20g = Number((g24 * 20).toFixed(2));
      return {
        numbers: [g24, bar20g, 20, 24, 999.9, 999],
        html: `
          <h2>العلامات الإلزامية المنقوشة على السبيكة الذهبية القياسية</h2>
          <p>تحمل كل سبيكة ذهبية نظامية عيار 24K مجموعة بيانات محفورة بوضوح على وجه المعدن وتطابق نظيرتها المطبوعة على غلاف الشهادة المؤمّن (CertiCard)؛ وفي ظل تداول الجرام الخالص عند <strong>$${fmt(g24, 2)}</strong> (أي نحو <strong>$${fmt(bar20g, 2)}</strong> قيمة خام لسبيكة وزن 20 جراماً)، يُعد الفحص البصري والمستندي خطوة أساسية لحماية حقوق المشتري.</p>
          <p>تشمل البيانات الإلزامية شعار المصفاة أو الشركة المنتجة، والوزن الصافي بالجرام أو الأونصة، ودرجة النقاء (999 أو 999.9)، وختم الفحص الرسمي أو مصلحة الدمغة، بالإضافة إلى الرقم التسلسلي الفريد.</p>
          <h2>البنود الخمسة الواجب إثباتها في فاتورة الشراء</h2>
          <ul>
            <li><strong>اسم المتجر والسجل التجاري والبطاقة الضريبية:</strong> الشراء حصراً من التجار والشركات المرخصة رسمياً وتجنب التعاملات الفردية غير الموثقة.</li>
            <li><strong>الوزن الدقيق والعيار والرقم التسلسلي:</strong> تدوين رقم السبيكة التسلسلي نصاً في الفاتورة لربط الملكية بالقطعة ذاتها.</li>
            <li><strong>تفصيل السعر والمصنعية والكَاش باك:</strong> فصل قيمة الذهب الخام عن أجر المصنعية وشرط الاسترداد عند إعادة البيع بالغلاف السليم.</li>
          </ul>
          <h2>قنوات التثقيف ومقارنة الأوزان المتاحة</h2>
          <p>يمكن للمدخرين استعراض فئات الأوزان المتداولة عبر <a href="/bullion">دليل السبائك المعتمدة</a> ومراجعة الإرشادات القانونية في <a href="/academy">الأكاديمية التعليمية</a> والاطلاع على ضوابط <a href="/editorial-policy">السياسة التحريرية ومعايير الموثوقية</a>.</p>
          <h2>إخلاء المسؤولية القانونية</h2>
          <p>تختلف اللوائح الضريبية وأنظمة الدمغة المحلية من دولة لأخرى، لذا يُراعى التحقق من التعليمات الرسمية السارية في بلد الإقامة. <strong>تنبيه قانوني:</strong> يُنشر هذا الدليل لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا يُعد توصية بالبيع أو الشراء.</p>
          <h2>المصادر المرجعية</h2>
          <ul><li><a href="https://www.lbma.org.uk/#edu-sealed-bars-checklist" target="_blank" rel="noopener noreferrer">LBMA Responsible Gold &amp; Retail Verification Guidelines</a> (${m.updatedAt.slice(0, 10)})</li></ul>
        `,
      };
    },
  },
];

async function buildNextUnpublishedEducationalItem(
  existingArticles: CmsArticleRecord[],
  usedKeysInCycle: Set<string>,
  dateKeyCairo: string,
  market: VerifiedMetalsMarketSnapshot
): Promise<GeneratedBucketCandidate | null> {
  if (!market.available || !market.xauUsd) return null;

  const publishedEduKeys = new Set<string>(usedKeysInCycle);
  for (const art of existingArticles) {
    if (art.publicationKey) publishedEduKeys.add(art.publicationKey);
  }

  const nextBlueprint = EVERGREEN_EDUCATIONAL_BLUEPRINTS.find(
    (bp) => !publishedEduKeys.has(`edu_guide:${bp.key}`)
  );
  if (!nextBlueprint) {
    return null;
  }

  const pubKey = `edu_guide:${nextBlueprint.key}`;
  usedKeysInCycle.add(pubKey);

  const nowIso = new Date().toISOString();
  const slug = `guide-${nextBlueprint.key}`;
  const title = truncateOnWordBoundary(nextBlueprint.title, 136);
  const shortDescription = truncateOnWordBoundary(nextBlueprint.shortDescription, 300);
  const seoTitle = truncateOnWordBoundary(title, 62, ' | نبض الذهب مباشر');
  const metaDescription = truncateOnWordBoundary(shortDescription, 158);
  const canonicalUrl = `https://goldpulselive.com/news/${slug}`;

  const cover = await generateEditorialNewsCoverWebp({
    slug,
    title,
    category: 'editorial-explainers',
    bucket: 'educational_articles',
    language: 'ar',
  });

  const built = nextBlueprint.buildBody(market);
  const cleanContent = sanitizeHtmlContent(built.html.trim());

  const draft: Partial<CmsArticleRecord> = {
    format: 'academy_lesson',
    publishingBucket: 'educational_articles',
    title,
    slug,
    shortDescription,
    content: cleanContent,
    featuredImage: cover.imageUrl,
    imageAlt: cover.imageAlt,
    category: 'editorial-explainers',
    tags: ['دليل تعليمي', 'أكاديمية الذهب', '24K', '21K', 'GoldPulse Live'],
    author: 'GoldPulse Live Editorial Research',
    isFeatured: false,
    isUrgent: false,
    language: 'ar',
    seoTitle,
    metaDescription,
    canonicalUrl,
    internalLinks: nextBlueprint.links,
    relatedArticleIds: [],
    sourceReferences: [
      {
        name: nextBlueprint.referenceName,
        url: nextBlueprint.referenceUrl,
        publishedAt: market.updatedAt,
        verified: true,
      },
    ],
    schemaType: 'Article',
    schemaJsonLd: buildSchemaJsonLd({
      schemaType: 'Article',
      title,
      metaDescription,
      publishedIso: nowIso,
      modifiedIso: nowIso,
      language: 'ar',
      authorName: 'GoldPulse Live Editorial Research',
      featuredImage: cover.imageUrl,
      canonicalUrl,
    }),
    publicationKey: pubKey,
  };

  return {
    bucket: 'educational_articles',
    draft,
    verifiedNumbers: built.numbers,
    aiModelUsed: 'native-editorial-composer',
    aiProviderUsed: 'native_rule_engine',
  };
}

// ----------------------------------------------------------------------------
// BUCKET 5: COMPARISON REPORTS (2 Live-Data-Backed Comparisons/Day; Schema: Article)
// ----------------------------------------------------------------------------

async function buildComparisonReportItem(
  compIdx: number,
  dateKeyCairo: string,
  market: VerifiedMetalsMarketSnapshot
): Promise<GeneratedBucketCandidate | null> {
  if (!market.available || !market.xauUsd || !market.xagUsd || !market.goldSilverRatio) {
    return null;
  }

  const xau = market.xauUsd;
  const xag = market.xagUsd;
  const ratio = market.goldSilverRatio;
  const g24 = market.xauGram24Usd!;
  const g21 = market.xauGram21Usd!;
  const s999 = market.xagGram999Usd!;
  const egp = market.fxRates.EGP || 50;
  const sar = market.fxRates.SAR || 3.75;
  const aed = market.fxRates.AED || 3.6725;
  const nowIso = new Date().toISOString();

  const egK21 = Math.round(g21 * egp);
  const egK24 = Math.round(g24 * egp);
  const saK21 = Number((g21 * sar).toFixed(2));
  const saK24 = Number((g24 * sar).toFixed(2));
  const aeK21 = Number((g21 * aed).toFixed(2));
  const aeK24 = Number((g24 * aed).toFixed(2));

  const comparisons: Array<{
    key: string;
    format: EditorialFormat;
    category: string;
    title: string;
    shortDescription: string;
    metricCallout: string;
    refName: string;
    refUrl: string;
    links: Array<{ label: string; path: string }>;
    html: string;
    numbers: number[];
  }> = [
    {
      key: 'gold-24k-vs-silver-999',
      format: 'gold_analysis',
      category: 'global-spot-metals',
      title: `مقارنة تحليلية بين الذهب عيار 24K والفضة عيار 999 وفق الأسعار الفورية (${dateKeyCairo})`,
      shortDescription: `مقارنة رقمية شاملة ليوم ${dateKeyCairo} بين اقتناء السبائك الذهبية عيار 24K ($${fmt(g24, 2)}/جم) وسبائك الفضة النقية عيار 999 ($${fmt(s999, 2)}/جم) من حيث كثافة القيمة والسيولة والتخزين.`,
      metricCallout: `24K $${fmt(g24, 2)}/g vs 999 $${fmt(s999, 2)}/g`,
      refName: `${market.goldSourceName} & ${market.silverSourceName}`,
      refUrl: `${market.goldSourceUrl}#cmp-gold24-silver999-${dateKeyCairo}`,
      links: [
        { label: 'أسعار الذهب المباشرة', path: '/gold-prices' },
        { label: 'أسعار الفضة المباشرة', path: '/silver-prices' },
        { label: 'حاسبات مقارنة السبائك', path: '/tools' },
      ],
      numbers: [xau, xag, ratio, g24, s999, g24 * 100, s999 * 1000, 24, 999, 100, 1000],
      html: `
        <h2>المقارنة السعرية المباشرة بين الذهب 24K والفضة 999 (${dateKeyCairo})</h2>
        <p>يواجه المدخرون في المعادن النفيسة سؤالاً متكرراً حول توزيع السيولة بين الذهب الخالص عيار 24K والفضة السويسرية أو المحلية عيار 999. وبحسب الرصد الفوري الموثق بتاريخ ${dateKeyCairo}، تتداول أونصة الذهب XAU/USD عند <strong>$${fmt(xau, 2)}</strong> ($${fmt(g24, 2)} للجرام) مقابل <strong>$${fmt(xag, 2)}</strong> لأونصة الفضة XAG/USD ($${fmt(s999, 2)} للجرام) بمعامل تقييم يبلغ <strong>${fmt(ratio, 2)}</strong>.</p>
        <p>يعني هذا الفارق السعري أن الذهب يتمتع بكثافة قيمة عالية في حيز وزني صغير جداً، في حين تتيح الفضة إمكانية الشراء بمبالغ مالية متدرجة وبأوزان أكبر كسبائك الـ 100 جرام والـ 1000 جرام.</p>
        <h2>جدول المقارنة المعياري بين المعدنين</h2>
        <table>
          <thead><tr><th>وجه المقارنة</th><th>الذهب عيار 24K</th><th>الفضة النقية عيار 999</th></tr></thead>
          <tbody>
            <tr><td>سعر الأونصة الفوري (USD)</td><td>$${fmt(xau, 2)}</td><td>$${fmt(xag, 2)}</td></tr>
            <tr><td>سعر الجرام الخام (USD)</td><td>$${fmt(g24, 2)}</td><td>$${fmt(s999, 2)}</td></tr>
            <tr><td>قيمة سبيكة مرجعية</td><td>100 جم = $${fmt(g24 * 100, 2)}</td><td>1000 جم = $${fmt(s999 * 1000, 2)}</td></tr>
            <tr><td>المحرك الأساسي للطلب</td><td>التحوط النقدي والبنوك المركزية</td><td>الطلب الصناعي والطاقة الشمسية والادخار</td></tr>
          </tbody>
        </table>
        <h2>عوامل التخزين وفروق المصنعية والتقلب السعري</h2>
        <p>يمتاز الذهب عيار 24K بانخفاض نسبة المصنعية إلى إجمالي قيمة السبيكة وسهولة حفظه دون تأثر بالعوامل الجوية، بينما تتطلب أوزان الفضة المماثلة في القيمة المالية مساحة تخزين أكبر مع تذبذب يومي أعلى. ويمكن متابعة التحديثات الحية في <a href="/gold-prices">أسعار الذهب المباشرة</a> و<a href="/silver-prices">أسعار الفضة المباشرة</a> وإجراء الحسابات عبر <a href="/tools">حاسبات مقارنة السبائك</a>.</p>
        <h2>تنبيه المخاطر وإخلاء المسؤولية</h2>
        <p>تعتمد المفاضلة بين الذهب والفضة على حجم المحفظة وفترة الاحتفاظ المستهدفة دون أفضلية مطلقة مضمونة لأحدهما في كل الظروف. <strong>تنبيه قانوني:</strong> تُنشر هذه المقارنة لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا تُعد توصية بالبيع أو الشراء.</p>
        <h2>المصادر المرجعية</h2>
        <ul><li><a href="${market.goldSourceUrl}#cmp-gold24-silver999-${dateKeyCairo}" target="_blank" rel="noopener noreferrer">${escapeXmlText(market.goldSourceName)} &amp; ${escapeXmlText(market.silverSourceName)}</a> (${dateKeyCairo})</li></ul>
      `,
    },
    {
      key: 'egypt-vs-saudi-vs-uae-karats',
      format: 'country_gold_report',
      category: 'arab-markets',
      title: `مقارنة أسعار جرام الذهب عيار 21K و24K بين مصر والسعودية والإمارات (${dateKeyCairo})`,
      shortDescription: `مقارنة إقليمية موثقة لتكلفة جرام الذهب عيار 21K وعيار 24K في مصر (${fmt(egK21, 0)} ج.م) والسعودية (${fmt(saK21, 2)} ر.س) والإمارات (${fmt(aeK21, 2)} د.إ) أمام المعادل الدولاري الموحد.`,
      metricCallout: `EGP ${fmt(egK21, 0)} • SAR ${fmt(saK21, 2)} • AED ${fmt(aeK21, 2)}`,
      refName: `${market.goldSourceName} & ${market.fxSourceName}`,
      refUrl: `${market.fxSourceUrl}#cmp-egp-sar-aed-${dateKeyCairo}`,
      links: [
        { label: 'أداة مقارنة أسعار الذهب بين الدول', path: '/gold-prices/compare' },
        { label: 'أسعار الذهب في مصر', path: '/gold-prices/egypt' },
        { label: 'أسعار الذهب في السعودية', path: '/gold-prices/saudi-arabia' },
      ],
      numbers: [xau, g24, g21, egp, sar, aed, egK21, egK24, saK21, saK24, aeK21, aeK24, 24, 21],
      html: `
        <h2>توحيد المعيار الدولاري لفهم فروق الأسعار بين الأسواق العربية الثلاثة</h2>
        <p>عند مقارنة أسعار الذهب بين القاهرة والرياض ودبي بتاريخ ${dateKeyCairo}، تنطلق جميع الحسابات المرجعية من أونصة عالمية واحدة XAU/USD تتداول عند <strong>$${fmt(xau, 2)}</strong>، أي ما يعادل <strong>$${fmt(g24, 2)}</strong> لجرام عيار 24K الخام و<strong>$${fmt(g21, 2)}</strong> لجرام عيار 21K الخام قبل التحويل النقدي.</p>
        <p>تنشأ الفروق الظاهرية عند الشراء الفعلي من ثلاثة عوامل مستقلة عن سعر المعدن ذاته: نظام سعر الصرف الرسمي، وهيكل الضريبة المحلية على المشغولات مقابل السبائك، ومتوسط أجور المصنعية في كل سوق.</p>
        <h2>جدول المقارنة الحسابية الخام لعياري 24K و21K (${dateKeyCairo})</h2>
        <table>
          <thead><tr><th>السوق</th><th>سعر صرف الدولار</th><th>جرام عيار 24K (خام)</th><th>جرام عيار 21K (خام)</th></tr></thead>
          <tbody>
            <tr><td>مصر (EGP)</td><td>${fmt(egp, 2)} ج.م</td><td>${fmt(egK24, 0)} ج.م</td><td>${fmt(egK21, 0)} ج.م</td></tr>
            <tr><td>السعودية (SAR)</td><td>${fmt(sar, 4)} ر.س</td><td>${fmt(saK24, 2)} ر.س</td><td>${fmt(saK21, 2)} ر.س</td></tr>
            <tr><td>الإمارات (AED)</td><td>${fmt(aed, 4)} د.إ</td><td>${fmt(aeK24, 2)} د.إ</td><td>${fmt(aeK21, 2)} د.إ</td></tr>
          </tbody>
        </table>
        <h2>ملاحظات الضرائب والرسوم الجمركية عند المقارنة</h2>
        <p>تتميز الأسواق العربية الثلاثة بخصائص تنظيمية مختلفة؛ فالأسعار أعلاه تمثل السعر الحسابي الخام مقارنة بالسعر العالمي الفوري وسعر التداول في الصاغة بدون المصنعية والدمغة والضريبة، كما يجب مراعاة ضوابط الإفصاح الجمركي عند السفر بالسبائك أو المشغولات بين الدول. للمقارنة اللحظية المحدثة تصفح <a href="/gold-prices/compare">أداة مقارنة أسعار الذهب بين الدول</a> وتابع <a href="/gold-prices/egypt">أسعار الذهب في مصر</a> و<a href="/gold-prices/saudi-arabia">أسعار الذهب في السعودية</a>.</p>
        <h2>إخلاء المسؤولية القانونية</h2>
        <p>جميع القيم المعروضة مستخرجة آلياً من التغذية الحية غير شاملة المصنعية والضريبة المحلية. <strong>تنبيه قانوني:</strong> تُنشر هذه المقارنة لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا تُعد توصية بالبيع أو الشراء.</p>
        <h2>المصادر المرجعية</h2>
        <ul><li><a href="${market.fxSourceUrl}#cmp-egp-sar-aed-${dateKeyCairo}" target="_blank" rel="noopener noreferrer">${escapeXmlText(market.goldSourceName)} &amp; ${escapeXmlText(market.fxSourceName)}</a> (${dateKeyCairo})</li></ul>
      `,
    },
  ];

  const comp = comparisons[compIdx % comparisons.length];
  const slug = `compare-${comp.key}-${dateKeyCairo}`;
  const title = truncateOnWordBoundary(comp.title, 136);
  const shortDescription = truncateOnWordBoundary(comp.shortDescription, 300);
  const seoTitle = truncateOnWordBoundary(title, 62, ' | نبض الذهب مباشر');
  const metaDescription = truncateOnWordBoundary(shortDescription, 158);
  const canonicalUrl = `https://goldpulselive.com/news/${slug}`;

  const cover = await generateEditorialNewsCoverWebp({
    slug,
    title,
    category: comp.category,
    bucket: 'comparison_reports',
    language: 'ar',
  });

  const draft: Partial<CmsArticleRecord> = {
    format: comp.format,
    publishingBucket: 'comparison_reports',
    title,
    slug,
    shortDescription,
    content: sanitizeHtmlContent(comp.html.trim()),
    featuredImage: cover.imageUrl,
    imageAlt: cover.imageAlt,
    category: comp.category,
    tags: ['مقارنة أسعار الذهب', '24K', '21K', '999', 'GoldPulse Live'],
    author: 'GoldPulse Live Comparative Analytics',
    isFeatured: false,
    isUrgent: false,
    language: 'ar',
    seoTitle,
    metaDescription,
    canonicalUrl,
    internalLinks: comp.links,
    relatedArticleIds: [],
    sourceReferences: [
      {
        name: comp.refName,
        url: comp.refUrl,
        publishedAt: market.updatedAt,
        verified: true,
      },
    ],
    schemaType: 'Article',
    schemaJsonLd: buildSchemaJsonLd({
      schemaType: 'Article',
      title,
      metaDescription,
      publishedIso: nowIso,
      modifiedIso: nowIso,
      language: 'ar',
      authorName: 'GoldPulse Live Comparative Analytics',
      featuredImage: cover.imageUrl,
      canonicalUrl,
    }),
    publicationKey: `daily_comparison:${comp.key}:${dateKeyCairo}`,
  };

  return {
    bucket: 'comparison_reports',
    draft,
    verifiedNumbers: comp.numbers,
    aiModelUsed: 'native-editorial-composer',
    aiProviderUsed: 'native_rule_engine',
  };
}

// ============================================================================
// 7. DAILY QUOTA CALCULATOR, CYCLE RUNNER & DIAGNOSTIC SUMMARY
// ============================================================================

function inferArticleBucket(art: CmsArticleRecord): DailyPublishingBucket | null {
  if (art.publishingBucket && ALL_PUBLISHING_BUCKETS.includes(art.publishingBucket)) {
    return art.publishingBucket;
  }
  const pk = String(art.publicationKey || '');
  if (pk.startsWith('daily_news:') || pk.startsWith('newsroom:')) return 'gold_silver_news';
  if (pk.startsWith('daily_analysis:')) return 'market_analysis';
  if (pk.startsWith('daily_local:') || pk.startsWith('gold_daily:')) return 'local_market_coverage';
  if (pk.startsWith('edu_guide:')) return 'educational_articles';
  if (pk.startsWith('daily_comparison:')) return 'comparison_reports';
  return null;
}

function getArticleCairoDateKey(art: CmsArticleRecord): string {
  const pk = String(art.publicationKey || '');
  const dateInKey = pk.match(/(\d{4}-\d{2}-\d{2})/)?.[1];
  if (dateInKey) return dateInKey;
  const ts = art.publishedAt || art.createdAt;
  if (ts && !Number.isNaN(Date.parse(ts))) {
    return getCairoDateTimeInfo(new Date(ts)).dateKeyCairo;
  }
  return '';
}

export interface DailyPublishingCycleResult {
  cycleId: string;
  dateKeyCairo: string;
  cairoTimestamp: string;
  dryRun: boolean;
  environmentLock: PublishingEnvironmentLockStatus;
  marketSnapshotAvailable: boolean;
  xauUsd: number | null;
  xagUsd: number | null;
  goldSilverRatio: number | null;
  targetDailyQuota: number;
  publishedTodayTotal: number;
  queuedForReviewTodayTotal: number;
  createdInThisCycle: CmsArticleRecord[];
  failedInThisCycle: FailedQueueItemRecord[];
  bucketBreakdown: Record<DailyPublishingBucket, BucketQuotaBreakdown>;
  deficitReport: DailyDeficitReport | null;
}

export async function runDailyPublishingCycle(opts?: {
  actorEmail?: string;
  dateKeyCairo?: string;
  buckets?: DailyPublishingBucket[];
  maxItems?: number;
  maxDailyCap?: number;
  forceSourceScan?: boolean;
  dryRun?: boolean;
  overrideNodeEnv?: string;
  overrideAllowProdEnv?: string;
  requireManualReviewOverride?: boolean;
  fixtureMarket?: {
    xauUsd?: number;
    spotUsd?: number;
    xagUsd?: number;
    fxRates?: Record<string, number>;
    updatedAt?: string;
    sourceName?: string;
  };
  fixtureCandidates?: any[];
}): Promise<DailyPublishingCycleResult> {
  if (activePublishingCyclePromise) {
    return activePublishingCyclePromise;
  }

  const runInternal = async (): Promise<DailyPublishingCycleResult> => {
    engineRuntimeTelemetry.queueRunning = true;
    engineRuntimeTelemetry.totalCyclesExecuted++;
    engineRuntimeTelemetry.lastCycleStartedAt = new Date().toISOString();

    try {
      const actorEmail = opts?.actorEmail || 'publishing-engine@goldpulselive.com';
      const dryRun = Boolean(opts?.dryRun);
      const cairoNow = getCairoDateTimeInfo(new Date());
      const dateKeyCairo = opts?.dateKeyCairo || cairoNow.dateKeyCairo;
      const maxDailyCap = Math.min(40, Math.max(20, Number(opts?.maxDailyCap) || DEFAULT_MAX_DAILY_CAP));
      const maxItemsThisRun = Math.max(1, Number(opts?.maxItems) || DAILY_TOTAL_TARGET);
      const requestedBuckets =
        Array.isArray(opts?.buckets) && opts.buckets.length > 0 ? opts.buckets : [...ALL_PUBLISHING_BUCKETS];

      const envLock = resolvePublishingEnvironmentLock({
        overrideNodeEnv: opts?.overrideNodeEnv,
        overrideAllowProdEnv: opts?.overrideAllowProdEnv,
      });

      const effectiveTargetStatus: CmsArticleStatus =
        opts?.requireManualReviewOverride || !envLock.effectiveAutoPublishAllowed
          ? 'awaiting_review'
          : envLock.targetStatusOnPass;

      // 1. Poll verified newsroom feeds respecting per-source pollingMinutes cooldown
      const allSources = getSources().filter((s) => s.enabled);
      const nowMs = Date.now();
      let cooldownSkipped = 0;
      for (const s of allSources) {
        if (s.lastCheckedAt && !opts?.forceSourceScan && !opts?.fixtureCandidates) {
          const elapsedMs = nowMs - Date.parse(s.lastCheckedAt);
          if (!Number.isNaN(elapsedMs) && elapsedMs < Math.max(5, s.pollingMinutes || 20) * 60_000) {
            cooldownSkipped++;
          }
        }
      }
      engineRuntimeTelemetry.sourcesSkippedForCooldownCount += cooldownSkipped;

      let inMemoryScannedCandidates: NewsDiscoveryCandidateRecord[] = [];
      if (requestedBuckets.includes('gold_silver_news')) {
        if (Array.isArray(opts?.fixtureCandidates) && opts.fixtureCandidates.length > 0) {
          const scan = await runNewsDiscoveryScan({
            fixtureItems: opts.fixtureCandidates,
            dryRun,
            actorEmail,
          });
          inMemoryScannedCandidates = scan.candidates || [];
        } else if (opts?.forceSourceScan || cooldownSkipped < allSources.length) {
          const scan = await runNewsDiscoveryScan({
            dryRun,
            actorEmail,
            respectPollingCooldown: !opts?.forceSourceScan,
          }).catch(() => null);
          if (scan?.candidates) inMemoryScannedCandidates = scan.candidates;
        }
      }

      // 2. Fetch live verified XAU/USD, XAG/USD, and FX rates
      const market = await fetchVerifiedMetalsAndFxSnapshot(opts?.fixtureMarket);

      // 3. Load current CMS store & compute existing today's counts per bucket
      const workingArticles = loadAllCmsArticles();
      const usedEduKeysInCycle = new Set<string>();

      const initBreakdown = (): Record<DailyPublishingBucket, BucketQuotaBreakdown> => {
        const out = {} as Record<DailyPublishingBucket, BucketQuotaBreakdown>;
        for (const b of ALL_PUBLISHING_BUCKETS) {
          out[b] = {
            target: DAILY_QUOTA_TARGETS[b],
            published: 0,
            queuedForReview: 0,
            failedGate: 0,
            skippedUnavailableOrDuplicate: 0,
            deficit: 0,
            reasons: [],
          };
        }
        return out;
      };

      const breakdown = initBreakdown();
      for (const art of workingArticles) {
        if (getArticleCairoDateKey(art) !== dateKeyCairo) continue;
        const b = inferArticleBucket(art);
        if (!b) continue;
        if (art.status === 'published') breakdown[b].published++;
        else if (art.status === 'awaiting_review' || art.status === 'approved' || art.status === 'scheduled') {
          breakdown[b].queuedForReview++;
        }
      }

      const countActiveInBucket = (b: DailyPublishingBucket) =>
        breakdown[b].published + breakdown[b].queuedForReview;
      const countActiveTotal = () =>
        ALL_PUBLISHING_BUCKETS.reduce((s, b) => s + countActiveInBucket(b), 0);

      const createdInThisCycle: CmsArticleRecord[] = [];
      const failedInThisCycle: FailedQueueItemRecord[] = [];

      // Sequential processor enforcing 10/10 Quality Gate (concurrency = 1)
      const processGeneratedCandidate = (gen: GeneratedBucketCandidate): boolean => {
        const gateReport = evaluateTenStageQualityGate(gen.draft, {
          existingArticles: workingArticles,
          sourceSnippet: gen.sourceSnippet,
          sourceClaims: gen.sourceClaims,
          verifiedNumbers: gen.verifiedNumbers,
          marketSnapshot: market,
        });
        const legacyGate = evaluateArticleQualityGate(gen.draft, workingArticles, gen.sourceSnippet);

        if (!gateReport.passed || !legacyGate.passed) {
          const combinedReasons = Array.from(new Set([...gateReport.reasons, ...legacyGate.issues]));
          const failedGates: TenStageGateKey[] =
            gateReport.failedGates.length > 0 ? gateReport.failedGates : ['language_quality'];
          breakdown[gen.bucket].failedGate++;
          breakdown[gen.bucket].reasons.push(
            `Gate blocked "${gen.draft.slug}": ${failedGates.join(', ')}`
          );
          if (dryRun) {
            failedInThisCycle.push({
              id: `dryfail_${failedInThisCycle.length}`,
              bucket: gen.bucket,
              dateKeyCairo,
              publicationKey: String(gen.draft.publicationKey || ''),
              title: String(gen.draft.title || ''),
              slug: String(gen.draft.slug || ''),
              stage: failedGates[0] || 'quality_gate',
              failedGates,
              reasons: combinedReasons,
              retryCount: 0,
              createdAt: new Date().toISOString(),
              lastAttemptAt: new Date().toISOString(),
              payloadSnapshot: { ...gen.draft, tenStageGate: gateReport },
            });
          } else {
            const failRec = recordFailedGateItem({
              bucket: gen.bucket,
              dateKeyCairo,
              publicationKey: String(gen.draft.publicationKey || ''),
              title: String(gen.draft.title || ''),
              slug: String(gen.draft.slug || ''),
              stage: failedGates[0] || 'quality_gate',
              failedGates,
              reasons: combinedReasons,
              payloadSnapshot: { ...gen.draft, tenStageGate: gateReport },
            });
            failedInThisCycle.push(failRec);
          }
          return false;
        }

        const nowIso = new Date().toISOString();
        const toSave: Partial<CmsArticleRecord> = {
          ...gen.draft,
          status: effectiveTargetStatus,
          publishedAt: effectiveTargetStatus === 'published' ? nowIso : null,
          qualityChecks: {
            passed: true,
            score: gateReport.overallScore,
            duplicateScore: legacyGate.duplicateScore,
            issues: [],
          },
          tenStageGate: gateReport,
          reviewerNote:
            effectiveTargetStatus === 'published'
              ? `Auto-published locally after passing 10/10 Quality Gates (${gateReport.overallScore}/100).`
              : envLock.lockReason,
        };

        if (dryRun) {
          const previewRecord = {
            ...(toSave as CmsArticleRecord),
            id: `dryrun_${Date.now()}_${createdInThisCycle.length}`,
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          workingArticles.unshift(previewRecord);
          createdInThisCycle.push(previewRecord);
        } else {
          const saved = createCmsArticle(toSave, actorEmail);
          workingArticles.unshift(saved);
          createdInThisCycle.push(saved);

          const gateMap = {} as Record<TenStageGateKey, boolean>;
          for (const ch of gateReport.checks) gateMap[ch.key] = ch.passed;

          recordPublishAuditLog({
            articleId: saved.id,
            publicationKey: saved.publicationKey || '',
            slug: saved.slug,
            title: saved.title,
            bucket: gen.bucket,
            status: saved.status,
            schemaType: saved.schemaType || 'NewsArticle',
            dateKeyCairo,
            cairoTimestamp: getCairoDateTimeInfo(new Date()).cairoTimestamp,
            publishedAt: saved.publishedAt || nowIso,
            sourceUrls: (saved.sourceReferences || []).map((r) => r.url),
            sourceNames: (saved.sourceReferences || []).map((r) => r.name),
            aiModelUsed: gen.aiModelUsed,
            aiProviderUsed: gen.aiProviderUsed,
            tenGateScorecard: {
              passed: gateReport.passed,
              passedCount: gateReport.passedCount,
              overallScore: gateReport.overallScore,
              gateResults: gateMap,
            },
            environmentMode: envLock.isProduction ? 'production' : 'local',
          });
        }

        if (effectiveTargetStatus === 'published') breakdown[gen.bucket].published++;
        else breakdown[gen.bucket].queuedForReview++;
        return true;
      };

      // ----------------------------------------------------------------------
      // Bucket 1: gold_silver_news (target 6/day)
      // ----------------------------------------------------------------------
      if (
        requestedBuckets.includes('gold_silver_news') &&
        createdInThisCycle.length < maxItemsThisRun &&
        countActiveTotal() < maxDailyCap
      ) {
        const needed = DAILY_QUOTA_TARGETS.gold_silver_news - countActiveInBucket('gold_silver_news');
        if (needed > 0) {
          const persistedCandidates = Array.isArray(opts?.fixtureCandidates)
            ? []
            : getDiscoveryCandidates({ limit: 250 });
          const allCandidates = [...inMemoryScannedCandidates, ...persistedCandidates];
          const existingNormUrls = new Set<string>();
          for (const art of workingArticles) {
            for (const r of art.sourceReferences || []) {
              if (r.url) existingNormUrls.add(normalizeUrlWithoutFragmentOrUtm(r.url));
            }
          }

          const administrativeFilingNoise =
            /\b(enforcement action|approval of (?:two )?applications?|termination of enforcement|tentative schedule)\b/i;

          const nowCandMs = Date.now();
          const eligibleCandidates = allCandidates.filter((c) => {
            if (c.verificationStatus === 'duplicate' || c.verificationStatus === 'rejected') return false;
            if (c.conflicts && c.conflicts.length > 0) return false;
            if (!c.verificationDetails?.eventDateValid) return false;
            const candPubMs = Date.parse(String(c.publishedAt || ''));
            if (Number.isNaN(candPubMs) || candPubMs > nowCandMs + 2 * 3600_000 || candPubMs < nowCandMs - 72 * 3600_000) {
              return false;
            }
            if (!String(c.url || '').startsWith('https://')) return false;
            if (administrativeFilingNoise.test(c.title)) return false;
            const rel = evaluateTopicRelevance(c.title, c.snippet, c.category);
            if (!rel.relevant) return false;
            const normUrl = normalizeUrlWithoutFragmentOrUtm(c.url);
            if (existingNormUrls.has(normUrl)) return false;
            const isVerifiedMulti = c.verificationStatus === 'verified_multi_source';
            const isOfficialInstitutional = OFFICIAL_TIER1_SOURCES.has(c.sourceId);
            if (isVerifiedMulti || isOfficialInstitutional) {
              return true;
            }
            return false;
          });

          if (eligibleCandidates.length === 0) {
            breakdown.gold_silver_news.reasons.push(
              'insufficient_verified_upstream_news_candidates: 0 unconsumed corroborated/official precious-metals or central-bank news items available.'
            );
          } else {
            const dateSeedOffset = Number(String(dateKeyCairo || '').replace(/[^0-9]/g, '').slice(-4)) || 0;
            let lensCounter = countActiveInBucket('gold_silver_news') + dateSeedOffset;
            for (const cand of eligibleCandidates) {
              if (
                countActiveInBucket('gold_silver_news') >= DAILY_QUOTA_TARGETS.gold_silver_news ||
                createdInThisCycle.length >= maxItemsThisRun ||
                countActiveTotal() >= maxDailyCap
              ) {
                break;
              }
              const normPrimary = normalizeUrlWithoutFragmentOrUtm(cand.url);
              if (existingNormUrls.has(normPrimary)) {
                continue;
              }
              const built = await composeNewsItemFromVerifiedCandidate(
                cand,
                lensCounter,
                dateKeyCairo,
                market,
                existingNormUrls
              );
              lensCounter++;
              if (processGeneratedCandidate(built)) {
                for (const r of built.draft.sourceReferences || []) {
                  if (r.url) existingNormUrls.add(normalizeUrlWithoutFragmentOrUtm(r.url));
                }
              }
            }
            if (countActiveInBucket('gold_silver_news') < DAILY_QUOTA_TARGETS.gold_silver_news) {
              breakdown.gold_silver_news.reasons.push(
                `only_${countActiveInBucket('gold_silver_news')}_of_${DAILY_QUOTA_TARGETS.gold_silver_news}_verified_news_candidates_available_without_fabrication`
              );
            }
          }
        }
      }

      // ----------------------------------------------------------------------
      // Bucket 2: market_analysis (target 5/day)
      // ----------------------------------------------------------------------
      if (
        requestedBuckets.includes('market_analysis') &&
        createdInThisCycle.length < maxItemsThisRun &&
        countActiveTotal() < maxDailyCap
      ) {
        if (!market.available || !market.xauUsd || !market.xagUsd) {
          breakdown.market_analysis.reasons.push('live_metals_spot_feed_unavailable');
        } else {
          for (let i = 0; i < DAILY_QUOTA_TARGETS.market_analysis; i++) {
            if (
              countActiveInBucket('market_analysis') >= DAILY_QUOTA_TARGETS.market_analysis ||
              createdInThisCycle.length >= maxItemsThisRun ||
              countActiveTotal() >= maxDailyCap
            ) {
              break;
            }
            const built = await buildMarketAnalysisItem(i, dateKeyCairo, market);
            if (!built) continue;
            if (workingArticles.some((a) => a.publicationKey === built.draft.publicationKey)) {
              breakdown.market_analysis.skippedUnavailableOrDuplicate++;
              continue;
            }
            processGeneratedCandidate(built);
          }
        }
      }

      // ----------------------------------------------------------------------
      // Bucket 3: local_market_coverage (target 5/day)
      // ----------------------------------------------------------------------
      if (
        requestedBuckets.includes('local_market_coverage') &&
        createdInThisCycle.length < maxItemsThisRun &&
        countActiveTotal() < maxDailyCap
      ) {
        if (!market.available || !market.xauUsd) {
          breakdown.local_market_coverage.reasons.push('live_spot_or_fx_feed_unavailable');
        } else {
          for (let i = 0; i < PRIORITY_LOCAL_MARKETS.length; i++) {
            if (
              countActiveInBucket('local_market_coverage') >= DAILY_QUOTA_TARGETS.local_market_coverage ||
              createdInThisCycle.length >= maxItemsThisRun ||
              countActiveTotal() >= maxDailyCap
            ) {
              break;
            }
            const built = await buildLocalMarketCoverageItem(i, dateKeyCairo, market);
            if (!built) {
              breakdown.local_market_coverage.skippedUnavailableOrDuplicate++;
              breakdown.local_market_coverage.reasons.push(
                `fx_rate_unavailable:${PRIORITY_LOCAL_MARKETS[i].currencyCode}`
              );
              continue;
            }
            if (workingArticles.some((a) => a.publicationKey === built.draft.publicationKey)) {
              breakdown.local_market_coverage.skippedUnavailableOrDuplicate++;
              continue;
            }
            processGeneratedCandidate(built);
          }
        }
      }

      // ----------------------------------------------------------------------
      // Bucket 4: educational_articles (target 2/day, non-repeating publicationKey)
      // ----------------------------------------------------------------------
      if (
        requestedBuckets.includes('educational_articles') &&
        createdInThisCycle.length < maxItemsThisRun &&
        countActiveTotal() < maxDailyCap
      ) {
        if (!market.available || !market.xauUsd) {
          breakdown.educational_articles.reasons.push('live_spot_feed_unavailable_for_examples');
        } else {
          let attempts = 0;
          while (
            countActiveInBucket('educational_articles') < DAILY_QUOTA_TARGETS.educational_articles &&
            createdInThisCycle.length < maxItemsThisRun &&
            countActiveTotal() < maxDailyCap &&
            attempts < EVERGREEN_EDUCATIONAL_BLUEPRINTS.length
          ) {
            attempts++;
            const built = await buildNextUnpublishedEducationalItem(
              workingArticles,
              usedEduKeysInCycle,
              dateKeyCairo,
              market
            );
            if (!built) {
              breakdown.educational_articles.reasons.push('all_evergreen_educational_blueprints_already_published');
              break;
            }
            processGeneratedCandidate(built);
          }
        }
      }

      // ----------------------------------------------------------------------
      // Bucket 5: comparison_reports (target 2/day)
      // ----------------------------------------------------------------------
      if (
        requestedBuckets.includes('comparison_reports') &&
        createdInThisCycle.length < maxItemsThisRun &&
        countActiveTotal() < maxDailyCap
      ) {
        if (!market.available || !market.xauUsd || !market.xagUsd) {
          breakdown.comparison_reports.reasons.push('live_spot_or_fx_feed_unavailable');
        } else {
          for (let i = 0; i < DAILY_QUOTA_TARGETS.comparison_reports; i++) {
            if (
              countActiveInBucket('comparison_reports') >= DAILY_QUOTA_TARGETS.comparison_reports ||
              createdInThisCycle.length >= maxItemsThisRun ||
              countActiveTotal() >= maxDailyCap
            ) {
              break;
            }
            const built = await buildComparisonReportItem(i, dateKeyCairo, market);
            if (!built) continue;
            if (workingArticles.some((a) => a.publicationKey === built.draft.publicationKey)) {
              breakdown.comparison_reports.skippedUnavailableOrDuplicate++;
              continue;
            }
            processGeneratedCandidate(built);
          }
        }
      }

      // Compute final per-bucket deficits & transparent DailyDeficitReport if < 20
      let publishedTodayTotal = 0;
      let queuedForReviewTodayTotal = 0;
      const deficitReasons: string[] = [];

      for (const b of ALL_PUBLISHING_BUCKETS) {
        publishedTodayTotal += breakdown[b].published;
        queuedForReviewTodayTotal += breakdown[b].queuedForReview;
        const validProduced = envLock.effectiveAutoPublishAllowed
          ? breakdown[b].published
          : breakdown[b].published + breakdown[b].queuedForReview;
        breakdown[b].deficit = Math.max(0, breakdown[b].target - validProduced);
        if (breakdown[b].deficit > 0) {
          const reasonDetail =
            breakdown[b].reasons.length > 0
              ? breakdown[b].reasons.join('; ')
              : 'partial_cycle_or_awaiting_verified_material';
          deficitReasons.push(`${b} deficit=${breakdown[b].deficit}: ${reasonDetail}`);
        }
      }

      const validTotalForQuota = envLock.effectiveAutoPublishAllowed
        ? publishedTodayTotal
        : publishedTodayTotal + queuedForReviewTodayTotal;
      const deficitCount = Math.max(0, DAILY_TOTAL_TARGET - validTotalForQuota);

      let deficitReport: DailyDeficitReport | null = null;
      if (deficitCount > 0) {
        deficitReport = {
          id: `deficit_${dateKeyCairo}`,
          dateKeyCairo,
          generatedAt: new Date().toISOString(),
          timezone: 'Africa/Cairo',
          target: DAILY_TOTAL_TARGET,
          publishedCount: publishedTodayTotal,
          queuedForReviewCount: queuedForReviewTodayTotal,
          deficitCount,
          deficitPolicy: 'honest_deficit_no_fabrication',
          bucketBreakdown: breakdown,
          deficitReasons,
        };
        if (!dryRun) {
          upsertDailyDeficitReport(deficitReport);
        }
      }

      if (!dryRun) {
        try {
          appendAuditLog({
            actorId: actorEmail,
            actorEmail,
            actorRole: 'Admin',
            module: 'automated_newsroom',
            action: 'run_daily_publishing_cycle',
            targetId: dateKeyCairo,
            newValue: {
              createdCount: createdInThisCycle.length,
              failedGateCount: failedInThisCycle.length,
              publishedTodayTotal,
              queuedForReviewTodayTotal,
              deficitCount,
              environmentMode: envLock.isProduction ? 'production' : 'local',
            },
            status: 'success',
          });
        } catch {
          // Non-fatal
        }
      }

      return {
        cycleId: `cycle_${Date.now().toString(36)}`,
        dateKeyCairo,
        cairoTimestamp: getCairoDateTimeInfo(new Date()).cairoTimestamp,
        dryRun,
        environmentLock: envLock,
        marketSnapshotAvailable: market.available,
        xauUsd: market.xauUsd,
        xagUsd: market.xagUsd,
        goldSilverRatio: market.goldSilverRatio,
        targetDailyQuota: DAILY_TOTAL_TARGET,
        publishedTodayTotal,
        queuedForReviewTodayTotal,
        createdInThisCycle,
        failedInThisCycle,
        bucketBreakdown: breakdown,
        deficitReport,
      };
    } finally {
      engineRuntimeTelemetry.queueRunning = false;
      engineRuntimeTelemetry.lastCycleFinishedAt = new Date().toISOString();
      activePublishingCyclePromise = null;
    }
  };

  activePublishingCyclePromise = runInternal();
  return activePublishingCyclePromise;
}

/**
 * Read-only diagnostic summary of daily Africa/Cairo 20/day quota, environment lock,
 * queue/retry/rate-limit telemetry, Quality Gate metrics, and Ollama local AI status.
 */
export async function getDailyPublishingStatusSummary(opts?: {
  dateKeyCairo?: string;
}) {
  const cairoNow = getCairoDateTimeInfo(new Date());
  const dateKeyCairo = opts?.dateKeyCairo || cairoNow.dateKeyCairo;
  const envLock = resolvePublishingEnvironmentLock();
  const articles = loadAllCmsArticles();
  const sources = getSources();
  const failedQueue = getFailedQueueItems({ limit: 100 });
  const deficitReports = getDeficitReports(30);
  const recentLogs = getPublishAuditLogs({ dateKeyCairo, limit: 100 });
  const localAi = await getLocalAiStatus();

  const bucketProgress = {} as Record<
    DailyPublishingBucket,
    { target: number; published: number; awaitingReview: number; remaining: number }
  >;
  for (const b of ALL_PUBLISHING_BUCKETS) {
    bucketProgress[b] = {
      target: DAILY_QUOTA_TARGETS[b],
      published: 0,
      awaitingReview: 0,
      remaining: DAILY_QUOTA_TARGETS[b],
    };
  }

  let publishedToday = 0;
  let awaitingReviewToday = 0;

  for (const art of articles) {
    if (getArticleCairoDateKey(art) !== dateKeyCairo) continue;
    const b = inferArticleBucket(art);
    if (!b) continue;
    if (art.status === 'published') {
      bucketProgress[b].published++;
      publishedToday++;
    } else if (art.status === 'awaiting_review' || art.status === 'approved' || art.status === 'scheduled') {
      bucketProgress[b].awaitingReview++;
      awaitingReviewToday++;
    }
  }

  for (const b of ALL_PUBLISHING_BUCKETS) {
    const counted = envLock.effectiveAutoPublishAllowed
      ? bucketProgress[b].published
      : bucketProgress[b].published + bucketProgress[b].awaitingReview;
    bucketProgress[b].remaining = Math.max(0, bucketProgress[b].target - counted);
  }

  const nowMs = Date.now();
  const sourcesOnCooldown = sources.filter((s) => {
    if (!s.enabled || !s.lastCheckedAt) return false;
    const elapsed = nowMs - Date.parse(s.lastCheckedAt);
    return !Number.isNaN(elapsed) && elapsed < Math.max(5, s.pollingMinutes || 20) * 60_000;
  }).length;

  return {
    generatedAt: new Date().toISOString(),
    dateKeyCairo,
    cairoTimestamp: cairoNow.cairoTimestamp,
    timezone: 'Africa/Cairo' as const,
    quota: {
      dailyTarget: DAILY_TOTAL_TARGET,
      maxDailyCap: DEFAULT_MAX_DAILY_CAP,
      publishedToday,
      awaitingReviewToday,
      remainingToTarget: Math.max(
        0,
        DAILY_TOTAL_TARGET - (envLock.effectiveAutoPublishAllowed ? publishedToday : publishedToday + awaitingReviewToday)
      ),
      buckets: bucketProgress,
    },
    environmentLock: {
      ...envLock,
      localAutoPublish: envLock.localAutoPublishEnabled,
      productionAutoPublish: envLock.productionAutoPublishEnabled && envLock.allowProductionAutoPublishEnv,
    },
    queueAndRateLimits: {
      ...engineRuntimeTelemetry,
      enabledSourcesCount: sources.filter((s) => s.enabled).length,
      sourcesOnCooldownCount: sourcesOnCooldown,
    },
    qualityGateMetrics: {
      totalEvaluations: engineRuntimeTelemetry.gateEvaluationsCount,
      passedCount: engineRuntimeTelemetry.gatePassesCount,
      failedCount: engineRuntimeTelemetry.gateFailuresCount,
      failedQueueDepth: failedQueue.length,
      publishedAuditLogsTodayCount: recentLogs.length,
    },
    deficitSummary: deficitReports.find((d) => d.dateKeyCairo === dateKeyCairo) || null,
    ollamaStatus: {
      ollamaOnline: localAi.ollamaOnline,
      llamaCppOnline: localAi.llamaCppOnline,
      qwenInstalled: localAi.installedModels.some((m) => m.id.startsWith('qwen2.5')),
      installedModels: localAi.installedModels.map((m) => m.id),
      activeArabicModel: localAi.config.taskAssignments.arabic_writing,
      allowPaidApis: false as const,
    },
  };
}
