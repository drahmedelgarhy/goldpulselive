import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Request } from 'express';
import { getArticleAnalyticsDb, runArticleAnalyticsTransaction } from './articleAnalyticsDb';
import { ALL_KNOWLEDGE_ARTICLES } from '../../src/data/articles';

export type ArticleAnalyticsPlatform = 'web' | 'android_app' | 'ios_app';
export type ArticleAcquisitionSource =
  | 'push_notification'
  | 'search'
  | 'social'
  | 'direct'
  | 'external_referral'
  | 'internal_web'
  | 'in_app';
export type ArticleDeviceType = 'mobile' | 'tablet' | 'desktop';
export type ArticleContentType = 'cms_news' | 'encyclopedia' | 'academy' | 'knowledge';
export type ArticleDateRangePreset = 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'custom';

export interface ArticleCatalogEntry {
  id: string;
  slug: string;
  title: string;
  titleEn?: string;
  category: string;
  author: string;
  status: string;
  publishedAt: string | null;
  createdAt: string | null;
  articleType: ArticleContentType;
  path: string;
}

export interface NotificationCampaignRecord {
  campaignId: string;
  title: string;
  type: string;
  link: string;
  sentCount: number;
  deliveredCount: number;
  openedCount: number;
  createdAt: string | null;
  status: string;
}

export interface ArticleViewIngestPayload {
  event_id?: string;
  article_id?: string;
  article_slug?: string;
  article_title?: string;
  article_type?: string;
  timestamp?: number | string;
  platform?: string;
  acquisition_source?: string;
  referrer?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  notification_campaign_id?: string | null;
  session_id?: string;
  anonymous_viewer_id?: string;
  reading_duration?: number;
  scroll_depth?: number;
  device_type?: string;
  consent_granted?: boolean;
}

export interface ArticleEngagementUpdatePayload {
  event_id?: string;
  reading_duration?: number;
  scroll_depth?: number;
  consent_granted?: boolean;
}

export interface ResolvedDateWindow {
  preset: ArticleDateRangePreset;
  startDate: string; // YYYY-MM-DD (UTC)
  endDate: string; // YYYY-MM-DD (UTC)
  prevStartDate: string;
  prevEndDate: string;
  daysCount: number;
}

const ENGAGED_READING_THRESHOLD_SEC = 15;
const ENGAGED_SCROLL_THRESHOLD_PCT = 50;
const MAX_READING_DURATION_SEC = 3600;
const HASH_SALT = process.env.ARTICLE_ANALYTICS_HASH_SALT || 'goldprice_article_analytics_privacy_v1';

const BOT_UA_PATTERN =
  /(bot\b|crawler|spider|slurp|mediapartners|adsbot|bingpreview|facebookexternalhit|facebot|whatsapp|telegrambot|twitterbot|discordbot|linkedinbot|pinterest|slackbot|applebot|duckduckbot|yandexbot|baiduspider|semrush|ahrefs|mj12bot|dotbot|screaming frog|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|statuscake|datadog|headlesschrome|phantomjs|selenium|puppeteer|playwright|curl\/|wget\/|python-requests|python-urllib|aiohttp|axios\/|node-fetch|go-http-client|scrapy|httpclient|okhttp\/[0-3])/i;

const PII_PATTERN = /([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|bearer\s+[a-z0-9._-]+|eyJ[a-zA-Z0-9_-]{10,})/i;
const SAFE_ID_PATTERN = /^[A-Za-z0-9_.:-]{4,120}$/;

const SEARCH_DOMAINS = [
  'google.',
  'bing.com',
  'duckduckgo.com',
  'yahoo.com',
  'yandex.',
  'baidu.com',
  'ecosia.org',
  'search.brave.com',
  'chatgpt.com',
  'perplexity.ai',
  'claude.ai',
  'gemini.google.com',
  'copilot.microsoft.com',
];

const SOCIAL_DOMAINS = [
  'facebook.com',
  'm.facebook.com',
  'l.facebook.com',
  'lm.facebook.com',
  'fb.com',
  'instagram.com',
  'l.instagram.com',
  't.co',
  'twitter.com',
  'x.com',
  't.me',
  'telegram.org',
  'web.telegram.org',
  'whatsapp.com',
  'wa.me',
  'youtube.com',
  'youtu.be',
  'tiktok.com',
  'linkedin.com',
  'lnkd.in',
  'reddit.com',
  'snapchat.com',
  'threads.net',
];

const OWN_DOMAINS = ['goldpulselive.com', 'www.goldpulselive.com', 'localhost', '127.0.0.1'];

// Mtime-cached read-only catalogs (strictly independent of article publishing / notification writes)
let cachedCatalog: { mtimeKey: string; list: ArticleCatalogEntry[]; byId: Map<string, ArticleCatalogEntry>; bySlug: Map<string, ArticleCatalogEntry> } | null = null;
let cachedCampaigns: { mtimeKey: string; map: Map<string, NotificationCampaignRecord> } | null = null;

function safeStatMtime(filePath: string): string {
  try {
    const st = fs.statSync(filePath);
    return `${st.mtimeMs}:${st.size}`;
  } catch {
    return 'missing';
  }
}

export function loadArticleCatalogReadOnly(): {
  list: ArticleCatalogEntry[];
  byId: Map<string, ArticleCatalogEntry>;
  bySlug: Map<string, ArticleCatalogEntry>;
} {
  const cmsPath = path.join(process.cwd(), 'src', 'data', 'cms_articles_store.json');
  const encPath = path.join(process.cwd(), 'src', 'data', 'encyclopedia_articles_store.json');
  const mtimeKey = `${safeStatMtime(cmsPath)}|${safeStatMtime(encPath)}`;
  if (cachedCatalog && cachedCatalog.mtimeKey === mtimeKey) {
    return cachedCatalog;
  }

  const list: ArticleCatalogEntry[] = [];
  const byId = new Map<string, ArticleCatalogEntry>();
  const bySlug = new Map<string, ArticleCatalogEntry>();

  // 1. CMS News & Editorial Articles
  try {
    if (fs.existsSync(cmsPath)) {
      const parsed = JSON.parse(fs.readFileSync(cmsPath, 'utf-8'));
      const rawArr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.articles) ? parsed.articles : [];
      for (const item of rawArr) {
        if (!item || typeof item !== 'object') continue;
        const id = String(item.id || '').trim();
        const slug = String(item.slug || item.slugAr || id).trim();
        if (!id) continue;
        const entry: ArticleCatalogEntry = {
          id,
          slug,
          title: String(item.title || item.titleAr || slug).trim(),
          titleEn: item.titleEn ? String(item.titleEn).trim() : undefined,
          category: String(item.category || 'uncategorized').trim(),
          author: String(item.author || 'GoldPulse Live Editorial Desk').trim(),
          status: String(item.status || 'published').trim().toLowerCase(),
          publishedAt: item.publishedAt || item.createdAt || null,
          createdAt: item.createdAt || null,
          articleType: 'cms_news',
          path: `/news/${slug}`,
        };
        list.push(entry);
        byId.set(entry.id, entry);
        if (entry.slug) bySlug.set(entry.slug.toLowerCase(), entry);
      }
    }
  } catch {
    // non-fatal read error
  }

  // 2. Encyclopedia Articles
  try {
    if (fs.existsSync(encPath)) {
      const parsed = JSON.parse(fs.readFileSync(encPath, 'utf-8'));
      const rawArr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.articles) ? parsed.articles : [];
      for (const item of rawArr) {
        if (!item || typeof item !== 'object') continue;
        const id = String(item.id || '').trim();
        const slug = String(item.slug || id).trim();
        if (!id || byId.has(id)) continue;
        const entry: ArticleCatalogEntry = {
          id,
          slug,
          title: String(item.title || slug).trim(),
          titleEn: item.titleEn ? String(item.titleEn).trim() : undefined,
          category: String(item.categoryId || 'encyclopedia').trim(),
          author: String(item.approvedBy || 'GoldPulse Live Encyclopedia Desk').trim(),
          status: String(item.status || 'published').trim().toLowerCase(),
          publishedAt: item.publishedAt || item.createdAt || null,
          createdAt: item.createdAt || null,
          articleType: 'encyclopedia',
          path: `/encyclopedia/${slug}`,
        };
        list.push(entry);
        byId.set(entry.id, entry);
        if (entry.slug && !bySlug.has(entry.slug.toLowerCase())) {
          bySlug.set(entry.slug.toLowerCase(), entry);
        }
      }
    }
  } catch {
    // non-fatal read error
  }

  // 3. Static SEO Knowledge Hub Articles (/articles/:slug)
  try {
    for (const ka of ALL_KNOWLEDGE_ARTICLES) {
      const id = `knowledge:${ka.slug}`;
      if (byId.has(id)) continue;
      const entry: ArticleCatalogEntry = {
        id,
        slug: ka.slug,
        title: ka.titleAr || ka.titleEn || ka.slug,
        titleEn: ka.titleEn,
        category: ka.category || 'knowledge',
        author: ka.authorName || 'GoldPulse Live Editorial Desk',
        status: 'published',
        publishedAt: ka.publishedAt || null,
        createdAt: ka.publishedAt || null,
        articleType: 'knowledge',
        path: `/articles/${ka.slug}`,
      };
      list.push(entry);
      byId.set(entry.id, entry);
      if (!bySlug.has(entry.slug.toLowerCase())) {
        bySlug.set(entry.slug.toLowerCase(), entry);
      }
    }
  } catch {
    // non-fatal
  }

  cachedCatalog = { mtimeKey, list, byId, bySlug };
  return cachedCatalog;
}

export function loadNotificationCampaignsReadOnly(): Map<string, NotificationCampaignRecord> {
  const customCampaignPath = process.env.ARTICLE_ANALYTICS_CAMPAIGNS_PATH?.trim();
  const campaignsPath = customCampaignPath || path.join(process.cwd(), 'src', 'data', 'notification_campaigns.json');
  const legacyPath = path.join(process.cwd(), 'src', 'data', 'notifications_store.json');
  const mtimeKey = `${safeStatMtime(campaignsPath)}|${safeStatMtime(legacyPath)}`;
  if (cachedCampaigns && cachedCampaigns.mtimeKey === mtimeKey) {
    return cachedCampaigns.map;
  }

  const map = new Map<string, NotificationCampaignRecord>();
  try {
    if (fs.existsSync(campaignsPath)) {
      const parsed = JSON.parse(fs.readFileSync(campaignsPath, 'utf-8'));
      const arr = Array.isArray(parsed) ? parsed : [];
      for (const c of arr) {
        const cid = String(c?.campaignId || '').trim();
        if (!cid) continue;
        const counts = c?.counts && typeof c.counts === 'object' ? c.counts : {};
        map.set(cid, {
          campaignId: cid,
          title: String(c?.title || c?.titleEn || cid).trim(),
          type: String(c?.type || 'SYSTEM_ANNOUNCEMENT').trim(),
          link: String(c?.link || '/').trim(),
          sentCount: Number(counts.sent ?? c?.succeededTargets ?? 0) || 0,
          deliveredCount: Number(counts.delivered ?? 0) || 0,
          openedCount: Number(counts.opened ?? 0) || 0,
          createdAt: c?.createdAt || null,
          status: String(c?.status || 'completed').trim(),
        });
      }
    }
  } catch {
    // ignore
  }

  try {
    if (fs.existsSync(legacyPath)) {
      const parsed = JSON.parse(fs.readFileSync(legacyPath, 'utf-8'));
      const arr = Array.isArray(parsed) ? parsed : [];
      for (const n of arr) {
        const nid = String(n?.id || '').trim();
        if (!nid || map.has(nid)) continue;
        map.set(nid, {
          campaignId: nid,
          title: String(n?.title || nid).trim(),
          type: String(n?.type || 'SYSTEM_ANNOUNCEMENT').trim(),
          link: String(n?.link || '/').trim(),
          sentCount: n?.pushSent ? 1 : 0,
          deliveredCount: 0,
          openedCount: Array.isArray(n?.readByUsers) ? n.readByUsers.length : 0,
          createdAt: n?.createdAt || null,
          status: n?.archived ? 'archived' : 'sent',
        });
      }
    }
  } catch {
    // ignore
  }

  cachedCampaigns = { mtimeKey, map };
  return map;
}

export function clearArticleAnalyticsCachesForTests(): void {
  cachedCatalog = null;
  cachedCampaigns = null;
}

function hashPrivacyId(prefix: string, raw: string): string {
  return crypto.createHash('sha256').update(`${HASH_SALT}:${prefix}:${raw}`).digest('hex').slice(0, 24);
}

function cleanText(val: unknown, maxLen = 120): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed || PII_PATTERN.test(trimmed)) return '';
  return trimmed.slice(0, maxLen);
}

function sanitizeReferrer(rawRef: unknown): { domain: string; url: string } {
  if (typeof rawRef !== 'string' || !rawRef.trim()) return { domain: '', url: '' };
  const trimmed = rawRef.trim().slice(0, 500);
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { domain: '', url: '' };
    }
    const domain = parsed.hostname.toLowerCase().replace(/^www\./, '').slice(0, 120);
    if (!domain || PII_PATTERN.test(domain)) {
      return { domain: '', url: '' };
    }
    // Strip query string & fragment completely first to guarantee zero PII/token leakage
    const cleanPath = PII_PATTERN.test(parsed.pathname) ? '/' : parsed.pathname;
    const cleanUrl = `${parsed.origin}${cleanPath}`.slice(0, 240);
    return { domain, url: cleanUrl };
  } catch {
    return { domain: '', url: '' };
  }
}

export function isBotUserAgent(userAgent: string): boolean {
  if (!userAgent || !userAgent.trim()) return false;
  return BOT_UA_PATTERN.test(userAgent);
}

function normalizePlatform(rawPlatform: unknown, userAgent: string): ArticleAnalyticsPlatform {
  const p = String(rawPlatform || '').trim().toLowerCase();
  if (p === 'android_app' || p === 'android') return 'android_app';
  if (p === 'ios_app' || p === 'ios') return 'ios_app';
  if (p === 'web') return 'web';
  const ua = String(userAgent || '').toLowerCase();
  if (
    ua.includes('goldpulselive-android') ||
    ua.includes('com.goldpulselive.app') ||
    ua.includes('goldprice-android') ||
    ua.includes('day.goldprice.app')
  ) {
    return 'android_app';
  }
  if (ua.includes('goldpulselive-ios') || ua.includes('goldprice-ios')) return 'ios_app';
  return 'web';
}

function normalizeDeviceType(rawDevice: unknown, platform: ArticleAnalyticsPlatform, userAgent: string): ArticleDeviceType {
  const d = String(rawDevice || '').trim().toLowerCase();
  if (d === 'mobile' || d === 'tablet' || d === 'desktop') return d;
  const ua = String(userAgent || '').toLowerCase();
  if (/ipad|tablet|playbook|silk/i.test(ua)) return 'tablet';
  if (platform === 'android_app' || platform === 'ios_app' || /mobi|android|iphone|ipod/i.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
}

function normalizeArticleType(raw: unknown): ArticleContentType {
  const v = String(raw || '').trim().toLowerCase();
  if (v === 'encyclopedia' || v === 'academy' || v === 'knowledge') return v;
  return 'cms_news';
}

function domainMatches(domain: string, patterns: string[]): boolean {
  if (!domain) return false;
  return patterns.some((pat) => {
    if (pat.endsWith('.')) {
      return domain.startsWith(pat) || domain.includes(`.${pat}`);
    }
    return domain === pat || domain.endsWith(`.${pat}`);
  });
}

function resolveAcquisitionSource(params: {
  explicitSource?: string;
  validatedCampaignId: string | null;
  utmSource?: string;
  utmMedium?: string;
  referrerDomain: string;
  platform: ArticleAnalyticsPlatform;
}): ArticleAcquisitionSource {
  // 1. Verified Push Notification campaign always takes highest attribution precedence
  if (params.validatedCampaignId) {
    return 'push_notification';
  }

  const explicit = String(params.explicitSource || '').trim().toLowerCase();
  const utmSource = String(params.utmSource || '').trim().toLowerCase();
  const utmMedium = String(params.utmMedium || '').trim().toLowerCase();

  // Check UTM hints first (excluding spoofed push without a validated campaign ID)
  if (utmMedium === 'social' || /^(facebook|fb|instagram|ig|twitter|x|telegram|t\.me|whatsapp|youtube|tiktok|linkedin|reddit)$/.test(utmSource)) {
    return 'social';
  }
  if (utmMedium === 'organic' || utmMedium === 'cpc' || /^(google|bing|duckduckgo|yahoo|yandex|chatgpt|perplexity|claude|gemini)$/.test(utmSource)) {
    return 'search';
  }
  if (utmMedium === 'referral' && utmSource && !OWN_DOMAINS.includes(utmSource)) {
    return 'external_referral';
  }

  // Check Referrer domain
  if (params.referrerDomain) {
    if (domainMatches(params.referrerDomain, SEARCH_DOMAINS)) return 'search';
    if (domainMatches(params.referrerDomain, SOCIAL_DOMAINS)) return 'social';
    if (domainMatches(params.referrerDomain, OWN_DOMAINS)) {
      return params.platform === 'web' ? 'internal_web' : 'in_app';
    }
    return 'external_referral';
  }

  // Respect non-push explicit client hints if valid
  if (explicit === 'search' || explicit === 'social' || explicit === 'external_referral' || explicit === 'internal_web' || explicit === 'in_app' || explicit === 'direct') {
    return explicit;
  }

  return params.platform === 'web' ? 'direct' : 'in_app';
}

export function validateNotificationCampaignId(rawCampaignId: unknown): {
  valid: boolean;
  campaignId: string | null;
  campaign: NotificationCampaignRecord | null;
} {
  if (typeof rawCampaignId !== 'string') return { valid: false, campaignId: null, campaign: null };
  const trimmed = rawCampaignId.trim();
  if (!trimmed || !SAFE_ID_PATTERN.test(trimmed)) return { valid: false, campaignId: null, campaign: null };
  const campaigns = loadNotificationCampaignsReadOnly();
  const found = campaigns.get(trimmed) || null;
  if (!found) {
    return { valid: false, campaignId: null, campaign: null };
  }
  return { valid: true, campaignId: found.campaignId, campaign: found };
}

export function recordArticleViewEvent(
  req: Request,
  body: ArticleViewIngestPayload
): {
  accepted: boolean;
  deduplicated?: boolean;
  filtered?: boolean;
  reason?: string;
  eventId?: string;
  platform?: ArticleAnalyticsPlatform;
  acquisitionSource?: ArticleAcquisitionSource;
  notificationCampaignId?: string | null;
} {
  if (body?.consent_granted === false) {
    return { accepted: false, filtered: true, reason: 'consent_denied' };
  }

  const userAgent = String(req.headers['user-agent'] || '');
  if (isBotUserAgent(userAgent)) {
    return { accepted: false, filtered: true, reason: 'bot_filtered' };
  }

  const eventId = typeof body?.event_id === 'string' ? body.event_id.trim() : '';
  if (!eventId || !SAFE_ID_PATTERN.test(eventId)) {
    return { accepted: false, reason: 'invalid_event_id' };
  }

  const rawArticleId = cleanText(body?.article_id, 120);
  const rawSlug = cleanText(body?.article_slug, 180);
  const catalog = loadArticleCatalogReadOnly();
  const catalogMatch =
    (rawArticleId && catalog.byId.get(rawArticleId)) ||
    (rawSlug && catalog.bySlug.get(rawSlug.toLowerCase())) ||
    null;

  const articleId = catalogMatch?.id || rawArticleId || rawSlug;
  const articleSlug = catalogMatch?.slug || rawSlug || articleId;
  if (!articleId) {
    return { accepted: false, reason: 'missing_article_id' };
  }

  const articleTitleSnapshot = catalogMatch?.title || cleanText(body?.article_title, 220) || articleSlug;
  const articleType: ArticleContentType = catalogMatch?.articleType || normalizeArticleType(body?.article_type);

  const platform = normalizePlatform(body?.platform, userAgent);
  const deviceType = normalizeDeviceType(body?.device_type, platform, userAgent);

  // Validate notification campaign against actual campaign registry
  const campaignCheck = validateNotificationCampaignId(body?.notification_campaign_id);
  const validatedCampaignId = campaignCheck.valid ? campaignCheck.campaignId : null;

  const ref = sanitizeReferrer(body?.referrer);
  const acquisitionSource = resolveAcquisitionSource({
    explicitSource: body?.acquisition_source,
    validatedCampaignId,
    utmSource: body?.utm_source,
    utmMedium: body?.utm_medium,
    referrerDomain: ref.domain,
    platform,
  });

  // Timestamp clamped to sane window (allow test timestamps up to 120d back, never far future)
  const now = Date.now();
  let occurredAt = now;
  if (body?.timestamp !== undefined && body?.timestamp !== null) {
    const parsedTs = typeof body.timestamp === 'number' ? body.timestamp : Date.parse(String(body.timestamp));
    if (Number.isFinite(parsedTs) && parsedTs <= now + 5 * 60 * 1000 && parsedTs >= now - 180 * 86400 * 1000) {
      occurredAt = Math.floor(parsedTs);
    }
  }
  const dt = new Date(occurredAt);
  const dateUtc = dt.toISOString().slice(0, 10);
  const hourUtc = dt.getUTCHours();

  // Privacy-safe server-side SHA-256 hashing of anonymous viewer & session IDs (zero PII)
  const rawViewer =
    cleanText(body?.anonymous_viewer_id, 96) ||
    `${String(req.headers['accept-language'] || '').slice(0, 24)}:${userAgent.slice(0, 48)}:${dateUtc}`;
  const rawSession = cleanText(body?.session_id, 96) || `${rawViewer}:${Math.floor(occurredAt / (30 * 60 * 1000))}`;
  const viewerHash = hashPrivacyId('v', rawViewer);
  const sessionId = hashPrivacyId('s', rawSession);

  const readingDurationSec = Math.max(
    0,
    Math.min(MAX_READING_DURATION_SEC, Math.floor(Number(body?.reading_duration || 0) || 0))
  );
  const maxScrollDepth = Math.max(0, Math.min(100, Math.floor(Number(body?.scroll_depth || 0) || 0)));
  const isEngaged =
    readingDurationSec >= ENGAGED_READING_THRESHOLD_SEC || maxScrollDepth >= ENGAGED_SCROLL_THRESHOLD_PCT ? 1 : 0;

  // Strict event_id deduplication inside an atomic SQLite transaction
  const txResult = runArticleAnalyticsTransaction((db) => {
    const existing = db.prepare(`SELECT event_id FROM article_view_events WHERE event_id = ?`).get(eventId);
    if (existing) {
      return { deduplicated: true };
    }

    const viewerRow = db
      .prepare(`SELECT first_seen_at, total_views FROM article_viewer_first_seen WHERE viewer_hash = ?`)
      .get(viewerHash) as { first_seen_at: number; total_views: number } | undefined;

    const isReturningViewer = viewerRow ? 1 : 0;
    if (viewerRow) {
      db.prepare(`UPDATE article_viewer_first_seen SET total_views = total_views + 1 WHERE viewer_hash = ?`).run(
        viewerHash
      );
    } else {
      db.prepare(
        `INSERT INTO article_viewer_first_seen (viewer_hash, first_seen_at, first_seen_date, total_views)
         VALUES (?, ?, ?, 1)`
      ).run(viewerHash, occurredAt, dateUtc);
    }

    db.prepare(
      `INSERT INTO article_view_events (
        event_id, article_id, article_slug, article_title_snapshot, article_type,
        occurred_at, date_utc, hour_utc,
        platform, acquisition_source, referrer_domain, referrer_url,
        notification_campaign_id, session_id, viewer_hash, device_type,
        is_returning_viewer, reading_duration_sec, max_scroll_depth, is_engaged,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      eventId,
      articleId,
      articleSlug,
      articleTitleSnapshot,
      articleType,
      occurredAt,
      dateUtc,
      hourUtc,
      platform,
      acquisitionSource,
      ref.domain,
      ref.url,
      validatedCampaignId,
      sessionId,
      viewerHash,
      deviceType,
      isReturningViewer,
      readingDurationSec,
      maxScrollDepth,
      isEngaged,
      now,
      now
    );

    db.prepare(
      `INSERT INTO article_analytics_daily_rollup (
        date_utc, article_id, article_type, platform, acquisition_source,
        views, engaged_views, total_reading_sec, scroll_sum, scroll_samples, returning_views
      ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)
      ON CONFLICT(date_utc, article_id, platform, acquisition_source) DO UPDATE SET
        views = views + 1,
        engaged_views = engaged_views + excluded.engaged_views,
        total_reading_sec = total_reading_sec + excluded.total_reading_sec,
        scroll_sum = scroll_sum + excluded.scroll_sum,
        scroll_samples = scroll_samples + excluded.scroll_samples,
        returning_views = returning_views + excluded.returning_views`
    ).run(
      dateUtc,
      articleId,
      articleType,
      platform,
      acquisitionSource,
      isEngaged,
      readingDurationSec,
      maxScrollDepth,
      maxScrollDepth > 0 ? 1 : 0,
      isReturningViewer
    );

    return { deduplicated: false };
  });

  if (txResult.deduplicated) {
    return {
      accepted: true,
      deduplicated: true,
      reason: 'duplicate_event_id',
      eventId,
    };
  }

  return {
    accepted: true,
    deduplicated: false,
    eventId,
    platform,
    acquisitionSource,
    notificationCampaignId: validatedCampaignId,
  };
}

export function recordArticleEngagementUpdate(
  req: Request,
  body: ArticleEngagementUpdatePayload
): { accepted: boolean; updated?: boolean; reason?: string } {
  if (body?.consent_granted === false) {
    return { accepted: false, reason: 'consent_denied' };
  }
  const userAgent = String(req.headers['user-agent'] || '');
  if (isBotUserAgent(userAgent)) {
    return { accepted: false, reason: 'bot_filtered' };
  }

  const eventId = typeof body?.event_id === 'string' ? body.event_id.trim() : '';
  if (!eventId || !SAFE_ID_PATTERN.test(eventId)) {
    return { accepted: false, reason: 'invalid_event_id' };
  }

  const nextDuration = Math.max(
    0,
    Math.min(MAX_READING_DURATION_SEC, Math.floor(Number(body?.reading_duration || 0) || 0))
  );
  const nextScroll = Math.max(0, Math.min(100, Math.floor(Number(body?.scroll_depth || 0) || 0)));

  return runArticleAnalyticsTransaction((db) => {
    const row = db
      .prepare(
        `SELECT date_utc, article_id, platform, acquisition_source, reading_duration_sec, max_scroll_depth, is_engaged
         FROM article_view_events WHERE event_id = ?`
      )
      .get(eventId) as
      | {
          date_utc: string;
          article_id: string;
          platform: string;
          acquisition_source: string;
          reading_duration_sec: number;
          max_scroll_depth: number;
          is_engaged: number;
        }
      | undefined;

    if (!row) {
      return { accepted: false, updated: false, reason: 'event_not_found' };
    }

    const finalDuration = Math.max(row.reading_duration_sec, nextDuration);
    const finalScroll = Math.max(row.max_scroll_depth, nextScroll);
    const finalEngaged =
      finalDuration >= ENGAGED_READING_THRESHOLD_SEC || finalScroll >= ENGAGED_SCROLL_THRESHOLD_PCT ? 1 : 0;

    const durationDelta = finalDuration - row.reading_duration_sec;
    const scrollDelta = finalScroll - row.max_scroll_depth;
    const scrollSampleDelta = row.max_scroll_depth === 0 && finalScroll > 0 ? 1 : 0;
    const engagedDelta = finalEngaged - row.is_engaged;

    if (durationDelta === 0 && scrollDelta === 0 && engagedDelta === 0) {
      return { accepted: true, updated: false };
    }

    db.prepare(
      `UPDATE article_view_events
       SET reading_duration_sec = ?, max_scroll_depth = ?, is_engaged = ?, updated_at = ?
       WHERE event_id = ?`
    ).run(finalDuration, finalScroll, finalEngaged, Date.now(), eventId);

    db.prepare(
      `UPDATE article_analytics_daily_rollup
       SET total_reading_sec = total_reading_sec + ?,
           scroll_sum = scroll_sum + ?,
           scroll_samples = scroll_samples + ?,
           engaged_views = engaged_views + ?
       WHERE date_utc = ? AND article_id = ? AND platform = ? AND acquisition_source = ?`
    ).run(
      durationDelta,
      scrollDelta,
      scrollSampleDelta,
      engagedDelta,
      row.date_utc,
      row.article_id,
      row.platform,
      row.acquisition_source
    );

    return { accepted: true, updated: true };
  });
}

function formatUtcDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function shiftDateUtc(isoDate: string, deltaDays: number): string {
  const dt = new Date(`${isoDate}T00:00:00.000Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatUtcDate(dt);
}

function isValidIsoDate(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function resolveArticleDateWindow(params: {
  range?: string;
  startDate?: string;
  endDate?: string;
}): ResolvedDateWindow {
  const today = formatUtcDate(new Date());
  const rawRange = String(params.range || '7d').trim().toLowerCase();

  let preset: ArticleDateRangePreset = '7d';
  let startDate = shiftDateUtc(today, -6);
  let endDate = today;

  if (rawRange === 'today') {
    preset = 'today';
    startDate = today;
    endDate = today;
  } else if (rawRange === 'yesterday') {
    preset = 'yesterday';
    startDate = shiftDateUtc(today, -1);
    endDate = startDate;
  } else if (rawRange === '30d') {
    preset = '30d';
    startDate = shiftDateUtc(today, -29);
    endDate = today;
  } else if (rawRange === '90d') {
    preset = '90d';
    startDate = shiftDateUtc(today, -89);
    endDate = today;
  } else if (rawRange === 'custom' && params.startDate && params.endDate) {
    const s = String(params.startDate).trim();
    const e = String(params.endDate).trim();
    if (isValidIsoDate(s) && isValidIsoDate(e)) {
      preset = 'custom';
      startDate = s <= e ? s : e;
      endDate = s <= e ? e : s;
      // Cap custom range to 366 days for query safety
      const startMs = Date.parse(`${startDate}T00:00:00.000Z`);
      const endMs = Date.parse(`${endDate}T00:00:00.000Z`);
      const span = Math.round((endMs - startMs) / 86400000) + 1;
      if (span > 366) {
        startDate = shiftDateUtc(endDate, -365);
      }
    }
  }

  const startMs = Date.parse(`${startDate}T00:00:00.000Z`);
  const endMs = Date.parse(`${endDate}T00:00:00.000Z`);
  const daysCount = Math.max(1, Math.round((endMs - startMs) / 86400000) + 1);
  const prevEndDate = shiftDateUtc(startDate, -1);
  const prevStartDate = shiftDateUtc(prevEndDate, -(daysCount - 1));

  return {
    preset,
    startDate,
    endDate,
    prevStartDate,
    prevEndDate,
    daysCount,
  };
}

function enumerateDateKeys(startDate: string, endDate: string): string[] {
  const keys: string[] = [];
  let cursor = startDate;
  let guard = 0;
  while (cursor <= endDate && guard < 400) {
    keys.push(cursor);
    cursor = shiftDateUtc(cursor, 1);
    guard++;
  }
  return keys;
}

/**
 * Reads any pre-existing legacy article-path counters from platform_analytics_store.json
 * strictly as UNATTRIBUTED historical data (never fabricating sources or mixing with tracked events).
 */
export function getLegacyHistoricalArticleSummary(trackingStartedAt: string | null): {
  legacyUnattributedViews: number;
  legacyUniquePaths: number;
  legacyDateRange: { from: string | null; to: string | null };
  trackingStartedAt: string | null;
  hasLegacyData: boolean;
} {
  const storePath = path.join(process.cwd(), 'src', 'data', 'platform_analytics_store.json');
  const cutoffDate = trackingStartedAt ? trackingStartedAt.slice(0, 10) : null;
  let total = 0;
  const paths = new Set<string>();
  const dates: string[] = [];

  try {
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(fs.readFileSync(storePath, 'utf-8'));
      const daily = parsed?.daily && typeof parsed.daily === 'object' ? parsed.daily : {};
      for (const [dateKey, bucket] of Object.entries<any>(daily)) {
        if (cutoffDate && dateKey >= cutoffDate) continue;
        let dayHits = 0;
        for (const platKey of ['web', 'android_app']) {
          const pages = bucket?.[platKey]?.pages;
          if (!pages || typeof pages !== 'object') continue;
          for (const [pagePath, cnt] of Object.entries<any>(pages)) {
            if (/^\/(ar|en)?\/?(news|articles|academy|encyclopedia)\//i.test(pagePath)) {
              const n = Number(cnt || 0);
              if (n > 0) {
                dayHits += n;
                paths.add(pagePath);
              }
            }
          }
        }
        if (dayHits > 0) {
          total += dayHits;
          dates.push(dateKey);
        }
      }
    }
  } catch {
    // non-fatal
  }

  dates.sort();
  return {
    legacyUnattributedViews: total,
    legacyUniquePaths: paths.size,
    legacyDateRange: {
      from: dates[0] || null,
      to: dates[dates.length - 1] || null,
    },
    trackingStartedAt,
    hasLegacyData: total > 0,
  };
}

function pctChange(current: number, previous: number): { pct: number | null; direction: 'up' | 'down' | 'flat' | 'new' } {
  if (previous <= 0) {
    if (current > 0) return { pct: null, direction: 'new' };
    return { pct: 0, direction: 'flat' };
  }
  const raw = ((current - previous) / previous) * 100;
  const rounded = Number(raw.toFixed(1));
  return {
    pct: rounded,
    direction: rounded > 1 ? 'up' : rounded < -1 ? 'down' : 'flat',
  };
}

export function getArticleAnalyticsOverview(params: {
  range?: string;
  startDate?: string;
  endDate?: string;
}) {
  const db = getArticleAnalyticsDb();
  const window = resolveArticleDateWindow(params);

  const metaRow = db
    .prepare(`SELECT value FROM article_analytics_meta WHERE key = 'tracking_started_at'`)
    .get() as { value: string } | undefined;
  const trackingStartedAt = metaRow?.value || null;

  const summaryRow = db
    .prepare(
      `SELECT
        COUNT(*) AS total_views,
        COUNT(DISTINCT viewer_hash) AS unique_viewers,
        COUNT(DISTINCT session_id) AS sessions,
        SUM(CASE WHEN platform = 'web' THEN 1 ELSE 0 END) AS website_views,
        SUM(CASE WHEN platform = 'android_app' THEN 1 ELSE 0 END) AS android_views,
        SUM(CASE WHEN platform = 'ios_app' THEN 1 ELSE 0 END) AS ios_views,
        SUM(CASE WHEN acquisition_source = 'push_notification' THEN 1 ELSE 0 END) AS push_views,
        SUM(CASE WHEN is_engaged = 1 THEN 1 ELSE 0 END) AS engaged_views,
        SUM(reading_duration_sec) AS total_reading_sec,
        SUM(CASE WHEN max_scroll_depth > 0 THEN max_scroll_depth ELSE 0 END) AS scroll_sum,
        SUM(CASE WHEN max_scroll_depth > 0 THEN 1 ELSE 0 END) AS scroll_samples,
        SUM(CASE WHEN is_returning_viewer = 1 THEN 1 ELSE 0 END) AS returning_views,
        SUM(CASE WHEN is_returning_viewer = 0 THEN 1 ELSE 0 END) AS new_views
      FROM article_view_events
      WHERE date_utc BETWEEN ? AND ?`
    )
    .get(window.startDate, window.endDate) as Record<string, any>;

  const prevRow = db
    .prepare(
      `SELECT
        COUNT(*) AS total_views,
        COUNT(DISTINCT viewer_hash) AS unique_viewers,
        SUM(CASE WHEN acquisition_source = 'push_notification' THEN 1 ELSE 0 END) AS push_views,
        SUM(CASE WHEN is_engaged = 1 THEN 1 ELSE 0 END) AS engaged_views
      FROM article_view_events
      WHERE date_utc BETWEEN ? AND ?`
    )
    .get(window.prevStartDate, window.prevEndDate) as Record<string, any>;

  const totalViews = Number(summaryRow?.total_views || 0);
  const uniqueViewers = Number(summaryRow?.unique_viewers || 0);
  const sessions = Number(summaryRow?.sessions || 0);
  const websiteViews = Number(summaryRow?.website_views || 0);
  const androidViews = Number(summaryRow?.android_views || 0);
  const iosViews = Number(summaryRow?.ios_views || 0);
  const pushAttributedViews = Number(summaryRow?.push_views || 0);
  const engagedViews = Number(summaryRow?.engaged_views || 0);
  const totalReadingSec = Number(summaryRow?.total_reading_sec || 0);
  const scrollSum = Number(summaryRow?.scroll_sum || 0);
  const scrollSamples = Number(summaryRow?.scroll_samples || 0);

  const avgReadingTimeSec = totalViews > 0 ? Math.round(totalReadingSec / totalViews) : 0;
  const avgScrollDepthPct = scrollSamples > 0 ? Math.round(scrollSum / scrollSamples) : 0;
  const engagementRate = totalViews > 0 ? Number(((engagedViews / totalViews) * 100).toFixed(1)) : 0;

  // Distinct new vs returning visitors in this window
  const visitorSplitRow = db
    .prepare(
      `SELECT
        COUNT(DISTINCT CASE WHEN is_returning_viewer = 0 THEN viewer_hash END) AS new_visitors,
        COUNT(DISTINCT CASE WHEN is_returning_viewer = 1 THEN viewer_hash END) AS returning_visitors
      FROM article_view_events
      WHERE date_utc BETWEEN ? AND ?`
    )
    .get(window.startDate, window.endDate) as { new_visitors?: number; returning_visitors?: number };

  // Acquisition sources breakdown
  const sourceRows = db
    .prepare(
      `SELECT acquisition_source AS source, COUNT(*) AS views, COUNT(DISTINCT viewer_hash) AS unique_viewers
       FROM article_view_events
       WHERE date_utc BETWEEN ? AND ?
       GROUP BY acquisition_source
       ORDER BY views DESC`
    )
    .all(window.startDate, window.endDate) as Array<{ source: string; views: number; unique_viewers: number }>;

  const sourceMap = new Map<string, { views: number; uniqueViewers: number }>();
  for (const r of sourceRows) {
    sourceMap.set(r.source, { views: Number(r.views || 0), uniqueViewers: Number(r.unique_viewers || 0) });
  }

  // Daily series (padded with zero days across selected window)
  const dailyRows = db
    .prepare(
      `SELECT
        date_utc AS date,
        COUNT(*) AS views,
        COUNT(DISTINCT viewer_hash) AS unique_viewers,
        SUM(CASE WHEN platform = 'web' THEN 1 ELSE 0 END) AS web,
        SUM(CASE WHEN platform = 'android_app' THEN 1 ELSE 0 END) AS android,
        SUM(CASE WHEN platform = 'ios_app' THEN 1 ELSE 0 END) AS ios,
        SUM(CASE WHEN acquisition_source = 'push_notification' THEN 1 ELSE 0 END) AS push,
        SUM(CASE WHEN is_engaged = 1 THEN 1 ELSE 0 END) AS engaged
      FROM article_view_events
      WHERE date_utc BETWEEN ? AND ?
      GROUP BY date_utc
      ORDER BY date_utc ASC`
    )
    .all(window.startDate, window.endDate) as Array<Record<string, any>>;

  const dailyByKey = new Map(dailyRows.map((r) => [String(r.date), r]));
  const dailySeries = enumerateDateKeys(window.startDate, window.endDate).map((dateKey) => {
    const r = dailyByKey.get(dateKey);
    const views = Number(r?.views || 0);
    const engaged = Number(r?.engaged || 0);
    return {
      date: dateKey,
      views,
      uniqueViewers: Number(r?.unique_viewers || 0),
      web: Number(r?.web || 0),
      android: Number(r?.android || 0),
      ios: Number(r?.ios || 0),
      app: Number(r?.android || 0) + Number(r?.ios || 0),
      push: Number(r?.push || 0),
      engagementRate: views > 0 ? Number(((engaged / views) * 100).toFixed(1)) : 0,
    };
  });

  // Hourly series (0..23 UTC)
  const hourlyRows = db
    .prepare(
      `SELECT
        hour_utc AS hour,
        COUNT(*) AS views,
        SUM(CASE WHEN platform = 'web' THEN 1 ELSE 0 END) AS web,
        SUM(CASE WHEN platform IN ('android_app', 'ios_app') THEN 1 ELSE 0 END) AS app,
        SUM(CASE WHEN acquisition_source = 'push_notification' THEN 1 ELSE 0 END) AS push
      FROM article_view_events
      WHERE date_utc BETWEEN ? AND ?
      GROUP BY hour_utc
      ORDER BY hour_utc ASC`
    )
    .all(window.startDate, window.endDate) as Array<Record<string, any>>;
  const hourlyMap = new Map(hourlyRows.map((r) => [Number(r.hour), r]));
  const hourlySeries = Array.from({ length: 24 }, (_, hour) => {
    const r = hourlyMap.get(hour);
    return {
      hour,
      label: `${String(hour).padStart(2, '0')}:00`,
      views: Number(r?.views || 0),
      web: Number(r?.web || 0),
      app: Number(r?.app || 0),
      push: Number(r?.push || 0),
    };
  });

  // Device breakdown
  const deviceRows = db
    .prepare(
      `SELECT device_type AS device, COUNT(*) AS views
       FROM article_view_events
       WHERE date_utc BETWEEN ? AND ?
       GROUP BY device_type
       ORDER BY views DESC`
    )
    .all(window.startDate, window.endDate) as Array<{ device: string; views: number }>;

  // Top notification campaigns driving real article reads
  const campaignRows = db
    .prepare(
      `SELECT
        notification_campaign_id AS campaign_id,
        COUNT(*) AS views,
        COUNT(DISTINCT viewer_hash) AS unique_viewers,
        COUNT(DISTINCT article_id) AS articles_reached,
        SUM(CASE WHEN platform = 'web' THEN 1 ELSE 0 END) AS web_views,
        SUM(CASE WHEN platform = 'android_app' THEN 1 ELSE 0 END) AS android_views,
        SUM(CASE WHEN platform = 'ios_app' THEN 1 ELSE 0 END) AS ios_views,
        AVG(reading_duration_sec) AS avg_reading_sec,
        SUM(CASE WHEN is_engaged = 1 THEN 1 ELSE 0 END) AS engaged_views
      FROM article_view_events
      WHERE date_utc BETWEEN ? AND ? AND notification_campaign_id IS NOT NULL
      GROUP BY notification_campaign_id
      ORDER BY views DESC
      LIMIT 15`
    )
    .all(window.startDate, window.endDate) as Array<Record<string, any>>;

  const campaignsRegistry = loadNotificationCampaignsReadOnly();
  const topCampaigns = campaignRows.map((r) => {
    const cid = String(r.campaign_id);
    const meta = campaignsRegistry.get(cid);
    const views = Number(r.views || 0);
    const engaged = Number(r.engaged_views || 0);
    return {
      campaignId: cid,
      title: meta?.title || cid,
      type: meta?.type || 'ARTICLE_PUBLISHED',
      sentCount: meta?.sentCount ?? null,
      openedCount: meta?.openedCount ?? null,
      views,
      uniqueViewers: Number(r.unique_viewers || 0),
      articlesReached: Number(r.articles_reached || 0),
      webViews: Number(r.web_views || 0),
      androidViews: Number(r.android_views || 0),
      iosViews: Number(r.ios_views || 0),
      avgReadingTimeSec: Math.round(Number(r.avg_reading_sec || 0)),
      engagementRate: views > 0 ? Number(((engaged / views) * 100).toFixed(1)) : 0,
    };
  });

  const searchViews = sourceMap.get('search')?.views || 0;
  const socialViews = sourceMap.get('social')?.views || 0;
  const directViews =
    (sourceMap.get('direct')?.views || 0) +
    (sourceMap.get('internal_web')?.views || 0) +
    (sourceMap.get('in_app')?.views || 0);
  const externalReferralViews = sourceMap.get('external_referral')?.views || 0;

  return {
    generatedAt: new Date().toISOString(),
    window,
    kpis: {
      totalViews,
      uniqueViewers,
      sessions,
      websiteViews,
      androidViews,
      iosViews,
      appViews: androidViews + iosViews,
      pushAttributedViews,
      avgReadingTimeSec,
      avgScrollDepthPct,
      engagementRate,
      trends: {
        totalViews: pctChange(totalViews, Number(prevRow?.total_views || 0)),
        uniqueViewers: pctChange(uniqueViewers, Number(prevRow?.unique_viewers || 0)),
        pushAttributedViews: pctChange(pushAttributedViews, Number(prevRow?.push_views || 0)),
      },
    },
    charts: {
      websiteVsAppVsPush: [
        { key: 'website', labelAr: 'الموقع (Web)', views: websiteViews, axis: 'platform' },
        { key: 'app', labelAr: 'التطبيق (Android + iOS)', views: androidViews + iosViews, axis: 'platform' },
        { key: 'push', labelAr: 'إشعارات Push (مصدر استحواذ)', views: pushAttributedViews, axis: 'acquisition' },
      ],
      androidVsIos: [
        { key: 'android_app', labelAr: 'تطبيق Android', views: androidViews },
        { key: 'ios_app', labelAr: 'تطبيق iOS', views: iosViews },
      ],
      channelMix: [
        { key: 'search', labelAr: 'محركات البحث', views: searchViews },
        { key: 'social', labelAr: 'التواصل الاجتماعي', views: socialViews },
        { key: 'direct', labelAr: 'مباشر وداخلي', views: directViews },
        { key: 'push_notification', labelAr: 'إشعارات Push', views: pushAttributedViews },
        { key: 'external_referral', labelAr: 'مصادر خارجية أخرى', views: externalReferralViews },
      ],
      acquisitionDetailed: sourceRows.map((r) => ({
        source: r.source,
        views: Number(r.views || 0),
        uniqueViewers: Number(r.unique_viewers || 0),
      })),
      dailySeries,
      hourlySeries,
      newVsReturning: {
        newVisitors: Number(visitorSplitRow?.new_visitors || 0),
        returningVisitors: Number(visitorSplitRow?.returning_visitors || 0),
        newViews: Number(summaryRow?.new_views || 0),
        returningViews: Number(summaryRow?.returning_views || 0),
      },
      devices: deviceRows.map((r) => ({ device: r.device, views: Number(r.views || 0) })),
    },
    topCampaigns,
    historicalData: getLegacyHistoricalArticleSummary(trackingStartedAt),
    attributionRules: {
      singleEventPerVisit: true,
      pushCountsOnlyActualVisits: true,
      activeReadingTimeOnly: true,
      engagedDefinition: `قراءة نشطة ≥ ${ENGAGED_READING_THRESHOLD_SEC} ثانية أو عمق تمرير ≥ ${ENGAGED_SCROLL_THRESHOLD_PCT}%`,
    },
  };
}

export interface ArticlePerformanceRow {
  articleId: string;
  slug: string;
  title: string;
  category: string;
  author: string;
  status: string;
  articleType: ArticleContentType;
  publishedAt: string | null;
  totalViews: number;
  uniqueViewers: number;
  sessions: number;
  websiteViews: number;
  androidViews: number;
  iosViews: number;
  pushViews: number;
  avgReadingTimeSec: number;
  avgScrollDepthPct: number;
  engagementRate: number;
  trendPct: number | null;
  trendDirection: 'up' | 'down' | 'flat' | 'new';
}

export function listArticleAnalyticsPerformance(params: {
  range?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  category?: string;
  author?: string;
  status?: string;
  articleType?: string;
  onlyWithViews?: boolean;
  sortBy?: string;
  sortDir?: string;
  page?: number;
  pageSize?: number;
}) {
  const db = getArticleAnalyticsDb();
  const window = resolveArticleDateWindow(params);
  const catalog = loadArticleCatalogReadOnly();

  const currentRows = db
    .prepare(
      `SELECT
        article_id,
        MAX(article_slug) AS article_slug,
        MAX(article_title_snapshot) AS article_title_snapshot,
        MAX(article_type) AS article_type,
        COUNT(*) AS total_views,
        COUNT(DISTINCT viewer_hash) AS unique_viewers,
        COUNT(DISTINCT session_id) AS sessions,
        SUM(CASE WHEN platform = 'web' THEN 1 ELSE 0 END) AS website_views,
        SUM(CASE WHEN platform = 'android_app' THEN 1 ELSE 0 END) AS android_views,
        SUM(CASE WHEN platform = 'ios_app' THEN 1 ELSE 0 END) AS ios_views,
        SUM(CASE WHEN acquisition_source = 'push_notification' THEN 1 ELSE 0 END) AS push_views,
        AVG(reading_duration_sec) AS avg_reading_sec,
        SUM(CASE WHEN max_scroll_depth > 0 THEN max_scroll_depth ELSE 0 END) AS scroll_sum,
        SUM(CASE WHEN max_scroll_depth > 0 THEN 1 ELSE 0 END) AS scroll_samples,
        SUM(CASE WHEN is_engaged = 1 THEN 1 ELSE 0 END) AS engaged_views
      FROM article_view_events
      WHERE date_utc BETWEEN ? AND ?
      GROUP BY article_id`
    )
    .all(window.startDate, window.endDate) as Array<Record<string, any>>;

  const prevRows = db
    .prepare(
      `SELECT article_id, COUNT(*) AS prev_views
       FROM article_view_events
       WHERE date_utc BETWEEN ? AND ?
       GROUP BY article_id`
    )
    .all(window.prevStartDate, window.prevEndDate) as Array<{ article_id: string; prev_views: number }>;

  const prevMap = new Map(prevRows.map((r) => [String(r.article_id), Number(r.prev_views || 0)]));
  const statsMap = new Map(currentRows.map((r) => [String(r.article_id), r]));

  const combinedMap = new Map<string, ArticlePerformanceRow>();

  // Include all catalog articles (CMS news + encyclopedia) so admins can evaluate both top performers and 0-view articles
  for (const entry of catalog.list) {
    const s = statsMap.get(entry.id);
    const totalViews = Number(s?.total_views || 0);
    const engaged = Number(s?.engaged_views || 0);
    const scrollSamples = Number(s?.scroll_samples || 0);
    const prevViews = prevMap.get(entry.id) || 0;
    const trend = pctChange(totalViews, prevViews);
    combinedMap.set(entry.id, {
      articleId: entry.id,
      slug: entry.slug,
      title: entry.title,
      category: entry.category,
      author: entry.author,
      status: entry.status,
      articleType: entry.articleType,
      publishedAt: entry.publishedAt,
      totalViews,
      uniqueViewers: Number(s?.unique_viewers || 0),
      sessions: Number(s?.sessions || 0),
      websiteViews: Number(s?.website_views || 0),
      androidViews: Number(s?.android_views || 0),
      iosViews: Number(s?.ios_views || 0),
      pushViews: Number(s?.push_views || 0),
      avgReadingTimeSec: Math.round(Number(s?.avg_reading_sec || 0)),
      avgScrollDepthPct: scrollSamples > 0 ? Math.round(Number(s?.scroll_sum || 0) / scrollSamples) : 0,
      engagementRate: totalViews > 0 ? Number(((engaged / totalViews) * 100).toFixed(1)) : 0,
      trendPct: trend.pct,
      trendDirection: trend.direction,
    });
  }

  // Also include tracked articles not in cms/encyclopedia JSON (e.g. academy / static knowledge articles)
  for (const s of currentRows) {
    const id = String(s.article_id);
    if (combinedMap.has(id)) continue;
    const totalViews = Number(s.total_views || 0);
    const engaged = Number(s.engaged_views || 0);
    const scrollSamples = Number(s.scroll_samples || 0);
    const prevViews = prevMap.get(id) || 0;
    const trend = pctChange(totalViews, prevViews);
    const aType = normalizeArticleType(s.article_type);
    combinedMap.set(id, {
      articleId: id,
      slug: String(s.article_slug || id),
      title: String(s.article_title_snapshot || s.article_slug || id),
      category: aType === 'academy' ? 'academy' : aType === 'knowledge' ? 'knowledge' : 'uncategorized',
      author: 'GoldPulse Live Editorial Desk',
      status: 'published',
      articleType: aType,
      publishedAt: null,
      totalViews,
      uniqueViewers: Number(s.unique_viewers || 0),
      sessions: Number(s.sessions || 0),
      websiteViews: Number(s.website_views || 0),
      androidViews: Number(s.android_views || 0),
      iosViews: Number(s.ios_views || 0),
      pushViews: Number(s.push_views || 0),
      avgReadingTimeSec: Math.round(Number(s.avg_reading_sec || 0)),
      avgScrollDepthPct: scrollSamples > 0 ? Math.round(Number(s.scroll_sum || 0) / scrollSamples) : 0,
      engagementRate: totalViews > 0 ? Number(((engaged / totalViews) * 100).toFixed(1)) : 0,
      trendPct: trend.pct,
      trendDirection: trend.direction,
    });
  }

  const allItems = Array.from(combinedMap.values());

  // Collect filter facets before applying user filters
  const categories = Array.from(new Set(allItems.map((i) => i.category).filter(Boolean))).sort();
  const authors = Array.from(new Set(allItems.map((i) => i.author).filter(Boolean))).sort();
  const statuses = Array.from(new Set(allItems.map((i) => i.status).filter(Boolean))).sort();

  const q = String(params.search || '').trim().toLowerCase();
  const catFilter = String(params.category || '').trim().toLowerCase();
  const authorFilter = String(params.author || '').trim().toLowerCase();
  const statusFilter = String(params.status || '').trim().toLowerCase();
  const typeFilter = String(params.articleType || '').trim().toLowerCase();

  let filtered = allItems.filter((item) => {
    if (params.onlyWithViews && item.totalViews <= 0) return false;
    if (catFilter && catFilter !== 'all' && item.category.toLowerCase() !== catFilter) return false;
    if (authorFilter && authorFilter !== 'all' && item.author.toLowerCase() !== authorFilter) return false;
    if (statusFilter && statusFilter !== 'all' && item.status.toLowerCase() !== statusFilter) return false;
    if (typeFilter && typeFilter !== 'all' && item.articleType.toLowerCase() !== typeFilter) return false;
    if (q) {
      const hay = `${item.title} ${item.slug} ${item.articleId} ${item.category} ${item.author}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sortBy = String(params.sortBy || 'totalViews');
  const sortDir = String(params.sortDir || 'desc').toLowerCase() === 'asc' ? 1 : -1;

  filtered.sort((a, b) => {
    switch (sortBy) {
      case 'title':
        return a.title.localeCompare(b.title) * sortDir;
      case 'publishedAt':
        return (Date.parse(a.publishedAt || '1970-01-01') - Date.parse(b.publishedAt || '1970-01-01')) * sortDir;
      case 'uniqueViewers':
        return (a.uniqueViewers - b.uniqueViewers) * sortDir;
      case 'websiteViews':
        return (a.websiteViews - b.websiteViews) * sortDir;
      case 'androidViews':
        return (a.androidViews - b.androidViews) * sortDir;
      case 'iosViews':
        return (a.iosViews - b.iosViews) * sortDir;
      case 'pushViews':
        return (a.pushViews - b.pushViews) * sortDir;
      case 'avgReadingTimeSec':
        return (a.avgReadingTimeSec - b.avgReadingTimeSec) * sortDir;
      case 'engagementRate':
        return (a.engagementRate - b.engagementRate) * sortDir;
      case 'trendPct':
        return ((a.trendPct ?? -9999) - (b.trendPct ?? -9999)) * sortDir;
      case 'totalViews':
      default:
        if (a.totalViews !== b.totalViews) return (a.totalViews - b.totalViews) * sortDir;
        return (Date.parse(a.publishedAt || '1970-01-01') - Date.parse(b.publishedAt || '1970-01-01')) * -1;
    }
  });

  const pageSize = Math.max(1, Math.min(200, Number(params.pageSize || 25) || 25));
  const totalCount = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.max(1, Math.min(totalPages, Number(params.page || 1) || 1));
  const items = filtered.slice((page - 1) * pageSize, page * pageSize);

  return {
    window,
    pagination: { page, pageSize, totalCount, totalPages },
    facets: { categories, authors, statuses },
    items,
  };
}

export function getArticleAnalyticsDetail(
  articleIdOrSlug: string,
  params: { range?: string; startDate?: string; endDate?: string }
) {
  const db = getArticleAnalyticsDb();
  const window = resolveArticleDateWindow(params);
  const catalog = loadArticleCatalogReadOnly();
  const trimmed = String(articleIdOrSlug || '').trim();

  const catalogMatch = catalog.byId.get(trimmed) || catalog.bySlug.get(trimmed.toLowerCase()) || null;
  const targetId = catalogMatch?.id || trimmed;

  const summaryRow = db
    .prepare(
      `SELECT
        MAX(article_slug) AS article_slug,
        MAX(article_title_snapshot) AS article_title_snapshot,
        MAX(article_type) AS article_type,
        COUNT(*) AS total_views,
        COUNT(DISTINCT viewer_hash) AS unique_viewers,
        COUNT(DISTINCT session_id) AS sessions,
        SUM(CASE WHEN platform = 'web' THEN 1 ELSE 0 END) AS website_views,
        SUM(CASE WHEN platform = 'android_app' THEN 1 ELSE 0 END) AS android_views,
        SUM(CASE WHEN platform = 'ios_app' THEN 1 ELSE 0 END) AS ios_views,
        SUM(CASE WHEN acquisition_source = 'push_notification' THEN 1 ELSE 0 END) AS push_views,
        SUM(CASE WHEN is_engaged = 1 THEN 1 ELSE 0 END) AS engaged_views,
        SUM(reading_duration_sec) AS total_reading_sec,
        SUM(CASE WHEN max_scroll_depth > 0 THEN max_scroll_depth ELSE 0 END) AS scroll_sum,
        SUM(CASE WHEN max_scroll_depth > 0 THEN 1 ELSE 0 END) AS scroll_samples,
        COUNT(DISTINCT CASE WHEN is_returning_viewer = 1 THEN viewer_hash END) AS returning_viewers,
        COUNT(DISTINCT CASE WHEN is_returning_viewer = 0 THEN viewer_hash END) AS new_viewers
      FROM article_view_events
      WHERE article_id = ? AND date_utc BETWEEN ? AND ?`
    )
    .get(targetId, window.startDate, window.endDate) as Record<string, any>;

  const prevRow = db
    .prepare(
      `SELECT COUNT(*) AS total_views FROM article_view_events WHERE article_id = ? AND date_utc BETWEEN ? AND ?`
    )
    .get(targetId, window.prevStartDate, window.prevEndDate) as { total_views?: number };

  const totalViews = Number(summaryRow?.total_views || 0);
  const uniqueViewers = Number(summaryRow?.unique_viewers || 0);
  const engagedViews = Number(summaryRow?.engaged_views || 0);
  const scrollSamples = Number(summaryRow?.scroll_samples || 0);
  const returningViewers = Number(summaryRow?.returning_viewers || 0);
  const newViewers = Number(summaryRow?.new_viewers || 0);

  const sourceRows = db
    .prepare(
      `SELECT acquisition_source AS source, COUNT(*) AS views, COUNT(DISTINCT viewer_hash) AS unique_viewers
       FROM article_view_events
       WHERE article_id = ? AND date_utc BETWEEN ? AND ?
       GROUP BY acquisition_source
       ORDER BY views DESC`
    )
    .all(targetId, window.startDate, window.endDate) as Array<{ source: string; views: number; unique_viewers: number }>;

  const dailyRows = db
    .prepare(
      `SELECT
        date_utc AS date,
        COUNT(*) AS views,
        COUNT(DISTINCT viewer_hash) AS unique_viewers,
        SUM(CASE WHEN platform = 'web' THEN 1 ELSE 0 END) AS web,
        SUM(CASE WHEN platform = 'android_app' THEN 1 ELSE 0 END) AS android,
        SUM(CASE WHEN platform = 'ios_app' THEN 1 ELSE 0 END) AS ios,
        SUM(CASE WHEN acquisition_source = 'push_notification' THEN 1 ELSE 0 END) AS push,
        AVG(reading_duration_sec) AS avg_reading_sec,
        SUM(CASE WHEN is_engaged = 1 THEN 1 ELSE 0 END) AS engaged
      FROM article_view_events
      WHERE article_id = ? AND date_utc BETWEEN ? AND ?
      GROUP BY date_utc
      ORDER BY date_utc ASC`
    )
    .all(targetId, window.startDate, window.endDate) as Array<Record<string, any>>;
  const dailyMap = new Map(dailyRows.map((r) => [String(r.date), r]));
  const dailySeries = enumerateDateKeys(window.startDate, window.endDate).map((dateKey) => {
    const r = dailyMap.get(dateKey);
    const views = Number(r?.views || 0);
    const engaged = Number(r?.engaged || 0);
    return {
      date: dateKey,
      views,
      uniqueViewers: Number(r?.unique_viewers || 0),
      web: Number(r?.web || 0),
      android: Number(r?.android || 0),
      ios: Number(r?.ios || 0),
      push: Number(r?.push || 0),
      avgReadingTimeSec: Math.round(Number(r?.avg_reading_sec || 0)),
      engagementRate: views > 0 ? Number(((engaged / views) * 100).toFixed(1)) : 0,
    };
  });

  const hourlyRows = db
    .prepare(
      `SELECT hour_utc AS hour, COUNT(*) AS views
       FROM article_view_events
       WHERE article_id = ? AND date_utc BETWEEN ? AND ?
       GROUP BY hour_utc`
    )
    .all(targetId, window.startDate, window.endDate) as Array<{ hour: number; views: number }>;
  const hourlyMap = new Map(hourlyRows.map((r) => [Number(r.hour), Number(r.views || 0)]));
  const hourlySeries = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    views: hourlyMap.get(hour) || 0,
  }));

  const refRows = db
    .prepare(
      `SELECT
        CASE WHEN referrer_domain = '' THEN '(direct / app)' ELSE referrer_domain END AS domain,
        COUNT(*) AS views,
        COUNT(DISTINCT viewer_hash) AS unique_viewers
       FROM article_view_events
       WHERE article_id = ? AND date_utc BETWEEN ? AND ?
       GROUP BY domain
       ORDER BY views DESC
       LIMIT 20`
    )
    .all(targetId, window.startDate, window.endDate) as Array<{ domain: string; views: number; unique_viewers: number }>;

  const deviceRows = db
    .prepare(
      `SELECT device_type AS device, COUNT(*) AS views
       FROM article_view_events
       WHERE article_id = ? AND date_utc BETWEEN ? AND ?
       GROUP BY device_type
       ORDER BY views DESC`
    )
    .all(targetId, window.startDate, window.endDate) as Array<{ device: string; views: number }>;

  const campaignRows = db
    .prepare(
      `SELECT
        notification_campaign_id AS campaign_id,
        COUNT(*) AS views,
        COUNT(DISTINCT viewer_hash) AS unique_viewers,
        SUM(CASE WHEN platform = 'web' THEN 1 ELSE 0 END) AS web_views,
        SUM(CASE WHEN platform = 'android_app' THEN 1 ELSE 0 END) AS android_views,
        SUM(CASE WHEN platform = 'ios_app' THEN 1 ELSE 0 END) AS ios_views,
        AVG(reading_duration_sec) AS avg_reading_sec,
        SUM(CASE WHEN is_engaged = 1 THEN 1 ELSE 0 END) AS engaged_views
       FROM article_view_events
       WHERE article_id = ? AND date_utc BETWEEN ? AND ? AND notification_campaign_id IS NOT NULL
       GROUP BY notification_campaign_id
       ORDER BY views DESC`
    )
    .all(targetId, window.startDate, window.endDate) as Array<Record<string, any>>;

  const campaignsRegistry = loadNotificationCampaignsReadOnly();
  const notificationCampaigns = campaignRows.map((r) => {
    const cid = String(r.campaign_id);
    const meta = campaignsRegistry.get(cid);
    const views = Number(r.views || 0);
    const engaged = Number(r.engaged_views || 0);
    const sent = meta?.sentCount ?? null;
    return {
      campaignId: cid,
      title: meta?.title || cid,
      type: meta?.type || 'ARTICLE_PUBLISHED',
      createdAt: meta?.createdAt || null,
      sentCount: sent,
      deliveredCount: meta?.deliveredCount ?? null,
      openedCount: meta?.openedCount ?? null,
      views,
      uniqueViewers: Number(r.unique_viewers || 0),
      webViews: Number(r.web_views || 0),
      androidViews: Number(r.android_views || 0),
      iosViews: Number(r.ios_views || 0),
      avgReadingTimeSec: Math.round(Number(r.avg_reading_sec || 0)),
      engagementRate: views > 0 ? Number(((engaged / views) * 100).toFixed(1)) : 0,
      visitRatePct: sent && sent > 0 ? Number(((views / sent) * 100).toFixed(1)) : null,
    };
  });

  const articleMeta = catalogMatch || {
    id: targetId,
    slug: String(summaryRow?.article_slug || targetId),
    title: String(summaryRow?.article_title_snapshot || summaryRow?.article_slug || targetId),
    category: 'uncategorized',
    author: 'GoldPulse Live Editorial Desk',
    status: 'published',
    publishedAt: null,
    createdAt: null,
    articleType: normalizeArticleType(summaryRow?.article_type),
    path: `/news/${String(summaryRow?.article_slug || targetId)}`,
  };

  return {
    generatedAt: new Date().toISOString(),
    window,
    article: articleMeta,
    kpis: {
      totalViews,
      uniqueViewers,
      sessions: Number(summaryRow?.sessions || 0),
      websiteViews: Number(summaryRow?.website_views || 0),
      androidViews: Number(summaryRow?.android_views || 0),
      iosViews: Number(summaryRow?.ios_views || 0),
      pushAttributedViews: Number(summaryRow?.push_views || 0),
      avgReadingTimeSec: totalViews > 0 ? Math.round(Number(summaryRow?.total_reading_sec || 0) / totalViews) : 0,
      avgScrollDepthPct: scrollSamples > 0 ? Math.round(Number(summaryRow?.scroll_sum || 0) / scrollSamples) : 0,
      engagementRate: totalViews > 0 ? Number(((engagedViews / totalViews) * 100).toFixed(1)) : 0,
      returningViewers,
      newViewers,
      returningRatePct: uniqueViewers > 0 ? Number(((returningViewers / uniqueViewers) * 100).toFixed(1)) : 0,
      trend: pctChange(totalViews, Number(prevRow?.total_views || 0)),
    },
    platformDistribution: [
      { key: 'web', labelAr: 'الموقع (Web)', views: Number(summaryRow?.website_views || 0) },
      { key: 'android_app', labelAr: 'تطبيق Android', views: Number(summaryRow?.android_views || 0) },
      { key: 'ios_app', labelAr: 'تطبيق iOS', views: Number(summaryRow?.ios_views || 0) },
    ],
    trafficSources: sourceRows.map((r) => ({
      source: r.source,
      views: Number(r.views || 0),
      uniqueViewers: Number(r.unique_viewers || 0),
      sharePct: totalViews > 0 ? Number(((Number(r.views || 0) / totalViews) * 100).toFixed(1)) : 0,
    })),
    dailySeries,
    hourlySeries,
    referralSources: refRows.map((r) => ({
      domain: r.domain,
      views: Number(r.views || 0),
      uniqueViewers: Number(r.unique_viewers || 0),
      sharePct: totalViews > 0 ? Number(((Number(r.views || 0) / totalViews) * 100).toFixed(1)) : 0,
    })),
    deviceDistribution: deviceRows.map((r) => ({ device: r.device, views: Number(r.views || 0) })),
    notificationCampaigns,
  };
}

function escapeCsvCell(val: unknown): string {
  let s = val === null || val === undefined ? '' : String(val);
  // Prevent CSV formula injection in spreadsheet software
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function buildArticleAnalyticsCsv(params: {
  scope: 'articles' | 'article' | 'sources';
  articleId?: string;
  range?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  category?: string;
  author?: string;
  status?: string;
  articleType?: string;
  onlyWithViews?: boolean;
}): { filename: string; csv: string } {
  const window = resolveArticleDateWindow(params);
  const dateTag = `${window.startDate}_to_${window.endDate}`;

  if (params.scope === 'sources') {
    const overview = getArticleAnalyticsOverview(params);
    const headers = ['Section', 'Key', 'Label', 'Views', 'UniqueViewers', 'StartDate', 'EndDate'];
    const rows: unknown[][] = [];
    for (const p of overview.charts.websiteVsAppVsPush) {
      rows.push(['Platform/Push', p.key, p.labelAr, p.views, '', window.startDate, window.endDate]);
    }
    for (const m of overview.charts.androidVsIos) {
      rows.push(['MobileOS', m.key, m.labelAr, m.views, '', window.startDate, window.endDate]);
    }
    for (const src of overview.charts.acquisitionDetailed) {
      rows.push(['AcquisitionSource', src.source, src.source, src.views, src.uniqueViewers, window.startDate, window.endDate]);
    }
    for (const c of overview.topCampaigns) {
      rows.push(['PushCampaign', c.campaignId, c.title, c.views, c.uniqueViewers, window.startDate, window.endDate]);
    }
    return {
      filename: `goldprice-article-sources-${dateTag}.csv`,
      csv: toCsv(headers, rows),
    };
  }

  if (params.scope === 'article' && params.articleId) {
    const detail = getArticleAnalyticsDetail(params.articleId, params);
    const headers = [
      'Section',
      'DateOrKey',
      'TotalViews',
      'UniqueViewers',
      'WebsiteViews',
      'AndroidViews',
      'IosViews',
      'PushViews',
      'AvgReadingSec',
      'EngagementRatePct',
    ];
    const rows: unknown[][] = [
      [
        'Summary',
        detail.article.title,
        detail.kpis.totalViews,
        detail.kpis.uniqueViewers,
        detail.kpis.websiteViews,
        detail.kpis.androidViews,
        detail.kpis.iosViews,
        detail.kpis.pushAttributedViews,
        detail.kpis.avgReadingTimeSec,
        detail.kpis.engagementRate,
      ],
    ];
    for (const d of detail.dailySeries) {
      rows.push([
        'Daily',
        d.date,
        d.views,
        d.uniqueViewers,
        d.web,
        d.android,
        d.ios,
        d.push,
        d.avgReadingTimeSec,
        d.engagementRate,
      ]);
    }
    for (const s of detail.trafficSources) {
      rows.push(['TrafficSource', s.source, s.views, s.uniqueViewers, '', '', '', '', '', s.sharePct]);
    }
    for (const c of detail.notificationCampaigns) {
      rows.push([
        'PushCampaign',
        `${c.campaignId} (${c.title})`,
        c.views,
        c.uniqueViewers,
        c.webViews,
        c.androidViews,
        c.iosViews,
        c.views,
        c.avgReadingTimeSec,
        c.engagementRate,
      ]);
    }
    const safeSlug = detail.article.slug.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
    return {
      filename: `goldprice-article-${safeSlug}-${dateTag}.csv`,
      csv: toCsv(headers, rows),
    };
  }

  // Default: all articles performance
  const perf = listArticleAnalyticsPerformance({ ...params, page: 1, pageSize: 200 });
  const headers = [
    'ArticleID',
    'Slug',
    'Title',
    'Type',
    'Category',
    'Author',
    'Status',
    'PublishedAt',
    'TotalViews',
    'UniqueViewers',
    'WebsiteViews',
    'AndroidViews',
    'IosViews',
    'PushAttributedViews',
    'AvgReadingTimeSec',
    'AvgScrollDepthPct',
    'EngagementRatePct',
    'TrendPct',
    'TrendDirection',
  ];
  const rows = perf.items.map((i) => [
    i.articleId,
    i.slug,
    i.title,
    i.articleType,
    i.category,
    i.author,
    i.status,
    i.publishedAt || '',
    i.totalViews,
    i.uniqueViewers,
    i.websiteViews,
    i.androidViews,
    i.iosViews,
    i.pushViews,
    i.avgReadingTimeSec,
    i.avgScrollDepthPct,
    i.engagementRate,
    i.trendPct ?? '',
    i.trendDirection,
  ]);
  return {
    filename: `goldprice-articles-analytics-${dateTag}.csv`,
    csv: toCsv(headers, rows),
  };
}
