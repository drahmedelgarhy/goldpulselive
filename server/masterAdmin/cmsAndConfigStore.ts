import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  appendAuditLog,
  recordVersionSnapshot,
  verifyRollbackConflict,
} from './auditAndVersioning';
import { evaluateArticleQualityGate } from './automatedNewsroom';
import type {
  CmsArticleRecord,
  CmsArticleStatus,
  EditorialFormat,
  PageBuilderPage,
  PageSectionConfig,
  DesignTokensConfig,
  NavigationConfigStore,
  NavLinkConfig,
  MediaAssetRecord,
  TranslationEntry,
  PlatformConfigStore,
  VersionSnapshot,
} from './types';

const DATA_DIR = path.join(process.cwd(), 'src', 'data');
const UPLOADS_DIR = path.join(process.cwd(), 'uploads');

const CMS_ARTICLES_PATH = path.join(DATA_DIR, 'cms_articles_store.json');
const PAGE_BUILDER_PATH = path.join(DATA_DIR, 'page_builder_store.json');
const DESIGN_TOKENS_PATH = path.join(DATA_DIR, 'design_tokens_store.json');
const NAVIGATION_PATH = path.join(DATA_DIR, 'navigation_store.json');
const MEDIA_LIBRARY_PATH = path.join(DATA_DIR, 'media_library_store.json');
const SEO_OVERRIDES_PATH = path.join(DATA_DIR, 'seo_overrides_store.json');
const TRANSLATIONS_PATH = path.join(DATA_DIR, 'translations_store.json');
const PLATFORM_CONFIG_PATH = path.join(DATA_DIR, 'platform_config_store.json');
const GOLD_PUBLISHER_CONFIG_PATH = path.join(DATA_DIR, 'gold_publisher_config.json');

const SUPPORTED_LOCALES = new Set([
  'ar',
  'en',
  'fr',
  'de',
  'es',
  'pt',
  'it',
  'tr',
  'ru',
  'zh',
  'ja',
  'ko',
  'hi',
  'id',
]);

const jsonReadCache = new Map<string, { mtimeMs: number; size: number; data: unknown }>();

function atomicWriteJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const serialized = JSON.stringify(data, null, 2);
  const tmpPath = `${filePath}.tmp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  fs.writeFileSync(tmpPath, serialized, 'utf-8');
  try {
    fs.renameSync(tmpPath, filePath);
  } catch {
    fs.writeFileSync(filePath, serialized, 'utf-8');
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore tmp cleanup failure on Windows file lock
    }
  }
  try {
    const st = fs.statSync(filePath);
    jsonReadCache.set(filePath, { mtimeMs: st.mtimeMs, size: st.size, data });
  } catch {
    jsonReadCache.delete(filePath);
  }
}

function readJsonOrDefault<T>(filePath: string, defaultFactory: () => T, createIfAbsent = true): T {
  try {
    if (fs.existsSync(filePath)) {
      const st = fs.statSync(filePath);
      const cached = jsonReadCache.get(filePath);
      if (cached && cached.mtimeMs === st.mtimeMs && cached.size === st.size) {
        return cached.data as T;
      }
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      if (parsed !== null && parsed !== undefined) {
        jsonReadCache.set(filePath, { mtimeMs: st.mtimeMs, size: st.size, data: parsed });
        return parsed as T;
      }
    }
  } catch {
    // fallback to default
  }
  const fallback = defaultFactory();
  if (createIfAbsent) {
    try {
      atomicWriteJson(filePath, fallback);
    } catch {
      // ignore disk failure on read fallback
    }
  }
  return fallback;
}

// ============================================================================
// 1. HTML & SVG SANITIZERS
// ============================================================================

export function sanitizeHtmlContent(html: string): string {
  if (typeof html !== 'string' || !html) return '';
  let out = html;

  // Strip dangerous tags and their bodies
  out = out.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '');
  out = out.replace(/<script\b[^>]*\/?>/gi, '');
  out = out.replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject\s*>/gi, '');
  out = out.replace(/<foreignObject\b[^>]*\/?>/gi, '');
  out = out.replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe\s*>/gi, '');
  out = out.replace(/<iframe\b[^>]*\/?>/gi, '');
  out = out.replace(/<object\b[^>]*>[\s\S]*?<\/object\s*>/gi, '');
  out = out.replace(/<embed\b[^>]*\/?>/gi, '');
  out = out.replace(/<applet\b[^>]*>[\s\S]*?<\/applet\s*>/gi, '');
  out = out.replace(/<base\b[^>]*\/?>/gi, '');
  out = out.replace(/<meta\b[^>]*http-equiv\s*=\s*['"]?refresh['"]?[^>]*>/gi, '');
  out = out.replace(/<link\b[^>]*rel\s*=\s*['"]?import['"]?[^>]*>/gi, '');

  // Strip inline event handlers: on*=
  out = out.replace(/\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // Strip javascript:, vbscript:, data:text/html URIs in attributes
  out = out.replace(
    /(\s(?:href|src|xlink:href|action|formaction|poster|data)\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
    (full, attrPrefix, dq, sq, bare) => {
      const val = (dq ?? sq ?? bare ?? '').trim();
      const normalized = val.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
      if (
        normalized.startsWith('javascript:') ||
        normalized.startsWith('vbscript:') ||
        normalized.startsWith('data:text/html') ||
        normalized.startsWith('data:application/xhtml')
      ) {
        return `${attrPrefix}"#"`;
      }
      return full;
    }
  );

  // Strip CSS expression() or url(javascript:...) inside inline style
  out = out.replace(/expression\s*\([^)]*\)/gi, '');
  out = out.replace(/url\s*\(\s*(['"]?)\s*(?:javascript|vbscript):[^)]*\)/gi, 'url()');

  return out;
}

export function sanitizeSvgContent(svg: string): string {
  if (typeof svg !== 'string' || !svg) return '';
  let out = sanitizeHtmlContent(svg);

  // Strip SVG animation/scripting vectors that can mutate href/on*
  out = out.replace(/<handler\b[^>]*>[\s\S]*?<\/handler\s*>/gi, '');
  out = out.replace(/<listener\b[^>]*\/?>/gi, '');
  out = out.replace(
    /<(?:set|animate|animateTransform|animateMotion)\b[^>]*attributeName\s*=\s*['"]?(?:href|xlink:href|on[a-z]+)['"]?[^>]*\/?>/gi,
    ''
  );
  out = out.replace(
    /<(?:set|animate)\b[^>]*attributeName\s*=\s*['"]?(?:href|xlink:href|on[a-z]+)['"]?[^>]*>[\s\S]*?<\/(?:set|animate)\s*>/gi,
    ''
  );

  // Strip bare javascript: URIs anywhere inside SVG markup
  out = out.replace(/(?:javascript|vbscript)\s*:/gi, 'blocked:');

  return out.trim();
}

// ============================================================================
// 2. APPROVED PALETTE VALIDATOR (Obsidian / Charcoal / Silver / White / Metallic Gold)
// ============================================================================

const FORBIDDEN_HEX_COLORS = new Set([
  // Bright yellow / amber
  '#ffff00',
  '#ffff33',
  '#ffea00',
  '#facc15',
  '#fde047',
  '#fef08a',
  '#eab308',
  '#ffd700',
  '#f59e0b',
  '#fbbf24',
  // Purple / violet
  '#8b5cf6',
  '#a855f7',
  '#9333ea',
  '#7c3aed',
  '#c084fc',
  '#6d28d9',
  '#a78bfa',
  '#d946ef',
  '#ff00ff',
  // Green / emerald
  '#10b981',
  '#22c55e',
  '#16a34a',
  '#059669',
  '#4ade80',
  '#34d399',
  '#00ff00',
  // Red / rose
  '#ef4444',
  '#dc2626',
  '#f87171',
  '#ff0000',
  '#e11d48',
  '#f43f5e',
  // Neon cyan / blue / pink
  '#00ffff',
  '#06b6d4',
  '#22d3ee',
  '#38bdf8',
  '#3b82f6',
  '#ec4899',
  '#f472b6',
  '#ff1493',
  '#ff007f',
]);

function normalizeHex(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  }
  if (/^#[0-9a-f]{8}$/.test(s)) return s.slice(0, 7);
  return null;
}

function parseRgbColor(raw: string): { r: number; g: number; b: number; hex: string | null } | null {
  const trimmed = raw.trim().toLowerCase();
  const hex = normalizeHex(trimmed);
  if (hex) {
    return {
      r: parseInt(hex.slice(1, 3), 16),
      g: parseInt(hex.slice(3, 5), 16),
      b: parseInt(hex.slice(5, 7), 16),
      hex,
    };
  }
  const rgbaMatch = trimmed.match(
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(0|1|0?\.\d+))?\s*\)$/
  );
  if (rgbaMatch) {
    const r = Math.min(255, Number(rgbaMatch[1]));
    const g = Math.min(255, Number(rgbaMatch[2]));
    const b = Math.min(255, Number(rgbaMatch[3]));
    const computedHex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    return { r, g, b, hex: computedHex };
  }
  return null;
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l: l * 100 };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  h *= 60;

  return { h, s: s * 100, l: l * 100 };
}

export function validateApprovedPalette(palette: Record<string, any>): {
  valid: boolean;
  rejected: Array<{ token: string; value: string; reason: string }>;
} {
  const rejected: Array<{ token: string; value: string; reason: string }> = [];
  if (!palette || typeof palette !== 'object') {
    return {
      valid: false,
      rejected: [{ token: 'palette', value: String(palette), reason: 'Palette object is required' }],
    };
  }

  for (const [token, rawVal] of Object.entries(palette)) {
    if (typeof rawVal !== 'string' || !rawVal.trim()) {
      rejected.push({ token, value: String(rawVal), reason: 'Color value must be a non-empty string' });
      continue;
    }
    const val = rawVal.trim().toLowerCase();
    if (val === 'transparent' || val === 'none') continue;

    const parsed = parseRgbColor(val);
    if (!parsed) {
      rejected.push({ token, value: rawVal, reason: 'Unsupported color format (use hex or rgb/rgba)' });
      continue;
    }

    if (parsed.hex && FORBIDDEN_HEX_COLORS.has(parsed.hex)) {
      rejected.push({
        token,
        value: rawVal,
        reason: 'Forbidden bright yellow, purple, green, red, or neon color token',
      });
      continue;
    }

    const { h, s, l } = rgbToHsl(parsed.r, parsed.g, parsed.b);

    // Monochrome / Obsidian / Charcoal / Silver / White
    if (s <= 18) {
      continue;
    }

    // Restrained Metallic Gold / Warm Champagne / Deep Gold Obsidian
    const isRestrainedMetallicGold = h >= 35 && h <= 47 && s <= 76 && l >= 5 && l <= 82;
    if (isRestrainedMetallicGold) {
      continue;
    }

    rejected.push({
      token,
      value: rawVal,
      reason: `Color outside GoldPulse Live approved obsidian/silver/metallic-gold palette (h=${Math.round(h)}, s=${Math.round(s)}%)`,
    });
  }

  return {
    valid: rejected.length === 0,
    rejected,
  };
}

// ============================================================================
// 3. ALLOWED PLATFORM ROUTES & DESTINATION VALIDATOR
// ============================================================================

export const ALLOWED_PLATFORM_ROUTES: string[] = [
  '/',
  '/prices',
  '/gold-prices',
  '/gold-prices/:slug',
  '/gold-prices/compare',
  '/silver-prices',
  '/silver-prices/:slug',
  '/markets',
  '/markets/:category',
  '/cryptocurrencies',
  '/cryptocurrencies/:slug',
  '/signals',
  '/chart-analyst',
  '/technical-analysis',
  '/tools',
  '/tools/:slug',
  '/calculators',
  '/bullion',
  '/calendar',
  '/portfolio',
  '/watchlist',
  '/academy',
  '/academy/:slug',
  '/news',
  '/articles',
  '/news/:slug',
  '/downloads',
  '/affiliate',
  '/dashboard',
  '/al-sagha',
  '/al-sagha/*',
  '/library',
  '/library/*',
  '/about',
  '/privacy',
  '/terms',
  '/editorial-policy',
  '/en/*',
];

const ADDITIONAL_APP_ROUTES: string[] = [
  '/prices/:slug',
  '/gold-prices/history',
  '/gold-prices/:slug/history',
  '/silver-prices/:slug',
  '/tools/:slug',
  '/crypto',
  '/crypto/:slug',
  '/stocks',
  '/stocks/:slug',
  '/articles/:slug',
  '/dashboard/:tab',
  '/buy-tokens',
  '/cookies',
  '/disclaimer',
  '/risk-disclosure',
  '/refund-policy',
  '/delete-account',
  '/contact',
  '/faq',
  '/help-center',
];

function matchRoutePattern(pathname: string, pattern: string): boolean {
  if (pattern === '/') return pathname === '/';
  if (pattern.endsWith('/*')) {
    const base = pattern.slice(0, -2);
    return pathname === base || pathname.startsWith(`${base}/`);
  }

  const pathSegs = pathname.split('/').filter(Boolean);
  const patSegs = pattern.split('/').filter(Boolean);
  if (pathSegs.length !== patSegs.length) return false;

  for (let i = 0; i < patSegs.length; i += 1) {
    if (patSegs[i].startsWith(':')) {
      if (!pathSegs[i]) return false;
      continue;
    }
    if (patSegs[i] !== pathSegs[i]) return false;
  }
  return true;
}

export function validateNavDestination(
  dest: string,
  opts?: { allowExternal?: boolean }
): { valid: boolean; reason?: string } {
  if (typeof dest !== 'string' || !dest.trim()) {
    return { valid: false, reason: 'Destination cannot be empty' };
  }
  const trimmed = dest.trim();
  const compactLower = trimmed.replace(/[\u0000-\u0020]+/g, '').toLowerCase();

  if (
    compactLower.startsWith('javascript:') ||
    compactLower.startsWith('vbscript:') ||
    compactLower.startsWith('data:')
  ) {
    return { valid: false, reason: 'Unsafe URI scheme rejected' };
  }

  // Allow verified in-app modal/action anchors like #contact, #privacy, #sitemap
  if (trimmed === '#contact' || trimmed === '#privacy' || trimmed === '#sitemap') {
    return { valid: true };
  }

  // External HTTP/HTTPS URL
  if (/^https?:\/\//i.test(trimmed)) {
    if (opts?.allowExternal === false) {
      return { valid: false, reason: 'External URLs are not permitted for this slot' };
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return { valid: true };
      }
      return { valid: false, reason: 'Invalid external protocol' };
    } catch {
      return { valid: false, reason: 'Malformed external URL' };
    }
  }

  if (!trimmed.startsWith('/')) {
    return { valid: false, reason: 'Internal destination must begin with /' };
  }

  // Strip query string and hash
  let pathname = trimmed.split('?')[0].split('#')[0].toLowerCase().replace(/\/+$/, '') || '/';

  // Strip supported locale prefix (/{lang}/...)
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length > 0 && SUPPORTED_LOCALES.has(segments[0])) {
    segments.shift();
    pathname = '/' + segments.join('/');
  }

  const allPatterns = [...ALLOWED_PLATFORM_ROUTES, ...ADDITIONAL_APP_ROUTES].filter(
    (p) => p !== '/en/*'
  );

  for (const pattern of allPatterns) {
    if (matchRoutePattern(pathname, pattern)) {
      return { valid: true };
    }
  }

  return {
    valid: false,
    reason: `Route "${dest}" is not a registered GoldPulse Live platform route`,
  };
}

// ============================================================================
// 4. COMPLETE CMS (cms_articles_store.json)
// ============================================================================

const VALID_ARTICLE_STATUSES = new Set<CmsArticleStatus>([
  'draft',
  'awaiting_review',
  'approved',
  'scheduled',
  'published',
  'archived',
  'rejected',
]);

function readCmsArticlesRaw(): CmsArticleRecord[] {
  const list = readJsonOrDefault<CmsArticleRecord[]>(CMS_ARTICLES_PATH, () => []);
  return Array.isArray(list) ? list : [];
}

function writeCmsArticlesRaw(articles: CmsArticleRecord[]): void {
  atomicWriteJson(CMS_ARTICLES_PATH, articles);
}

function makeSlug(input: string): string {
  const cleaned = String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^\u0600-\u06FFa-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || `article-${Date.now()}`;
}

function ensureUniqueArticleSlug(baseSlug: string, articles: CmsArticleRecord[], excludeId?: string): string {
  let candidate = makeSlug(baseSlug);
  let counter = 2;
  while (articles.some((a) => a.slug === candidate && a.id !== excludeId)) {
    candidate = `${makeSlug(baseSlug)}-${counter}`;
    counter += 1;
  }
  return candidate;
}

export function listCmsArticles(filters?: {
  status?: CmsArticleStatus | 'all';
  format?: EditorialFormat | 'all';
  category?: string;
  language?: 'ar' | 'en' | 'all';
  search?: string;
  isFeatured?: boolean;
  isUrgent?: boolean;
  page?: number;
  limit?: number;
}): {
  items: CmsArticleRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
} {
  let items = readCmsArticlesRaw();

  if (filters?.status && filters.status !== 'all') {
    items = items.filter((a) => a.status === filters.status);
  }
  if (filters?.format && filters.format !== 'all') {
    items = items.filter((a) => a.format === filters.format);
  }
  if (filters?.category && filters.category !== 'all') {
    const cat = filters.category.trim().toLowerCase();
    items = items.filter(
      (a) =>
        String(a.category || '').toLowerCase() === cat ||
        String(a.subcategory || '').toLowerCase() === cat
    );
  }
  if (filters?.language && filters.language !== 'all') {
    items = items.filter((a) => a.language === filters.language);
  }
  if (typeof filters?.isFeatured === 'boolean') {
    items = items.filter((a) => Boolean(a.isFeatured) === filters.isFeatured);
  }
  if (typeof filters?.isUrgent === 'boolean') {
    items = items.filter((a) => Boolean(a.isUrgent) === filters.isUrgent);
  }
  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    items = items.filter((a) =>
      [a.title, a.titleEn || '', a.slug, a.shortDescription, a.category, a.author, ...(a.tags || [])]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }

  items = [...items].sort(
    (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
  );

  const total = items.length;
  const limit = Math.max(1, Math.min(200, Number(filters?.limit) || 20));
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.max(1, Math.min(totalPages, Number(filters?.page) || 1));
  const start = (page - 1) * limit;

  return {
    items: items.slice(start, start + limit),
    total,
    page,
    limit,
    totalPages,
  };
}

export function getCmsArticleById(idOrSlug: string): CmsArticleRecord | null {
  if (!idOrSlug) return null;
  const key = idOrSlug.trim();
  const articles = readCmsArticlesRaw();
  return articles.find((a) => a.id === key || a.slug === key) || null;
}

type CmsArticlePublishedListener = (article: CmsArticleRecord, meta?: { actorEmail?: string; source?: string }) => void;
const cmsArticlePublishedListeners: CmsArticlePublishedListener[] = [];

export function registerCmsArticlePublishedListener(listener: CmsArticlePublishedListener): () => void {
  cmsArticlePublishedListeners.push(listener);
  return () => {
    const idx = cmsArticlePublishedListeners.indexOf(listener);
    if (idx !== -1) cmsArticlePublishedListeners.splice(idx, 1);
  };
}

function notifyCmsArticlePublished(article: CmsArticleRecord, meta?: { actorEmail?: string; source?: string }) {
  for (const listener of cmsArticlePublishedListeners) {
    try {
      listener(article, meta);
    } catch (e) {
      console.error('[cmsAndConfigStore] publish listener failed', e);
    }
  }
}

export function createCmsArticle(
  input: Partial<CmsArticleRecord>,
  actorEmail: string
): CmsArticleRecord {
  const articles = readCmsArticlesRaw();
  const now = new Date().toISOString();
  const status: CmsArticleStatus =
    input.status && VALID_ARTICLE_STATUSES.has(input.status) ? input.status : 'draft';

  const id = input.id || `art_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const slug = ensureUniqueArticleSlug(input.slug || input.titleEn || input.title || id, articles);

  const record: CmsArticleRecord = {
    id,
    format: input.format || 'daily_market_news',
    title: String(input.title || '').trim(),
    titleEn: input.titleEn ? String(input.titleEn).trim() : undefined,
    slug,
    shortDescription: String(input.shortDescription || '').trim(),
    shortDescriptionEn: input.shortDescriptionEn ? String(input.shortDescriptionEn).trim() : undefined,
    content: sanitizeHtmlContent(String(input.content || '')),
    contentEn: input.contentEn ? sanitizeHtmlContent(String(input.contentEn)) : undefined,
    featuredImage: String(input.featuredImage || '').trim(),
    imageAlt: String(input.imageAlt || input.title || '').trim(),
    category: String(input.category || 'breaking-gold').trim(),
    subcategory: input.subcategory ? String(input.subcategory).trim() : undefined,
    tags: Array.isArray(input.tags) ? input.tags.map((t) => String(t).trim()).filter(Boolean) : [],
    author: String(input.author || actorEmail || 'GoldPulse Live Editorial').trim(),
    contributors: Array.isArray(input.contributors) ? input.contributors.map(String) : [],
    isFeatured: Boolean(input.isFeatured),
    isUrgent: Boolean(input.isUrgent),
    language: input.language === 'en' ? 'en' : 'ar',
    status,
    createdAt: now,
    updatedAt: now,
    scheduledAt: input.scheduledAt || null,
    publishedAt: status === 'published' ? input.publishedAt || now : input.publishedAt || null,
    seoTitle: String(input.seoTitle || input.title || '').trim(),
    metaDescription: String(input.metaDescription || input.shortDescription || '').trim(),
    canonicalUrl: String(input.canonicalUrl || `https://goldpulselive.com/news/${slug}`).trim(),
    internalLinks: Array.isArray(input.internalLinks) ? input.internalLinks : [],
    relatedArticleIds: Array.isArray(input.relatedArticleIds) ? input.relatedArticleIds : [],
    sourceReferences: Array.isArray(input.sourceReferences) ? input.sourceReferences : [],
    qualityChecks: input.qualityChecks,
    schemaType: input.schemaType,
    schemaJsonLd: input.schemaJsonLd,
    publishingBucket: input.publishingBucket,
    tenStageGate: input.tenStageGate,
    publicationKey: input.publicationKey,
    reviewerNote: input.reviewerNote,
  };

  articles.unshift(record);
  writeCmsArticlesRaw(articles);

  recordVersionSnapshot('cms', articles, actorEmail, `Created article: ${record.title || record.id}`);
  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'cms_articles',
    action: 'create',
    targetId: record.id,
    newValue: { id: record.id, slug: record.slug, status: record.status, title: record.title },
    status: 'success',
  });

  if (record.status === 'published') {
    notifyCmsArticlePublished(record, { actorEmail, source: 'cms_create_published' });
  }

  return record;
}

export function updateCmsArticle(
  id: string,
  updates: Partial<CmsArticleRecord>,
  actorEmail: string
): CmsArticleRecord | null {
  const articles = readCmsArticlesRaw();
  const idx = articles.findIndex((a) => a.id === id);
  if (idx === -1) return null;

  const prev = articles[idx];
  const now = new Date().toISOString();
  const nextStatus: CmsArticleStatus =
    updates.status && VALID_ARTICLE_STATUSES.has(updates.status) ? updates.status : prev.status;

  const nextSlug =
    updates.slug && updates.slug !== prev.slug
      ? ensureUniqueArticleSlug(updates.slug, articles, id)
      : prev.slug;

  const updated: CmsArticleRecord = {
    ...prev,
    ...updates,
    id: prev.id,
    createdAt: prev.createdAt,
    slug: nextSlug,
    status: nextStatus,
    content: updates.content !== undefined ? sanitizeHtmlContent(String(updates.content)) : prev.content,
    contentEn:
      updates.contentEn !== undefined ? sanitizeHtmlContent(String(updates.contentEn)) : prev.contentEn,
    publishedAt:
      nextStatus === 'published' && !prev.publishedAt
        ? updates.publishedAt || now
        : updates.publishedAt !== undefined
        ? updates.publishedAt
        : prev.publishedAt,
    updatedAt: now,
  };

  articles[idx] = updated;
  writeCmsArticlesRaw(articles);

  recordVersionSnapshot('cms', articles, actorEmail, `Updated article: ${updated.title || updated.id}`);
  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'cms_articles',
    action: 'edit',
    targetId: updated.id,
    previousValue: { status: prev.status, title: prev.title, slug: prev.slug },
    newValue: { status: updated.status, title: updated.title, slug: updated.slug },
    status: 'success',
  });

  if (prev.status !== 'published' && updated.status === 'published') {
    notifyCmsArticlePublished(updated, { actorEmail, source: 'cms_update_published' });
  }

  return updated;
}

export function deleteCmsArticle(id: string, actorEmail: string): boolean {
  const articles = readCmsArticlesRaw();
  const idx = articles.findIndex((a) => a.id === id);
  if (idx === -1) return false;

  const [removed] = articles.splice(idx, 1);
  writeCmsArticlesRaw(articles);

  recordVersionSnapshot('cms', articles, actorEmail, `Deleted article: ${removed.title || removed.id}`);
  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'cms_articles',
    action: 'delete',
    targetId: removed.id,
    previousValue: { id: removed.id, title: removed.title, status: removed.status },
    status: 'success',
  });

  return true;
}

export function bulkActionCmsArticles(
  ids: string[],
  action: 'publish' | 'archive' | 'draft' | 'awaiting_review' | 'approve' | 'reject' | 'delete',
  actorEmail: string,
  note?: string
): {
  affected: number;
  items: CmsArticleRecord[];
  blockedCount: number;
  blockedItems: Array<{ id: string; title: string; score: number; issues: string[] }>;
} {
  if (!Array.isArray(ids) || ids.length === 0) {
    return { affected: 0, items: [], blockedCount: 0, blockedItems: [] };
  }
  const idSet = new Set(ids.map(String));
  let articles = readCmsArticlesRaw();
  const now = new Date().toISOString();
  const affectedItems: CmsArticleRecord[] = [];
  const blockedItems: Array<{ id: string; title: string; score: number; issues: string[] }> = [];
  let qualityMetadataDirty = false;

  if (action === 'delete') {
    const remaining: CmsArticleRecord[] = [];
    for (const art of articles) {
      if (idSet.has(art.id)) {
        affectedItems.push(art);
      } else {
        remaining.push(art);
      }
    }
    articles = remaining;
  } else {
    const statusMap: Record<Exclude<typeof action, 'delete'>, CmsArticleStatus> = {
      publish: 'published',
      archive: 'archived',
      draft: 'draft',
      awaiting_review: 'awaiting_review',
      approve: 'approved',
      reject: 'rejected',
    };
    const targetStatus = statusMap[action];
    const snapshotBeforeBatch = [...articles];
    articles = articles.map((art) => {
      if (!idSet.has(art.id)) return art;

      // Enforce pre-publish quality gate on bulk publish — ZERO bypass path
      if (targetStatus === 'published') {
        const quality = evaluateArticleQualityGate(art, snapshotBeforeBatch);
        if (!quality.passed || quality.score < 75) {
          blockedItems.push({
            id: art.id,
            title: art.title,
            score: quality.score,
            issues: quality.issues,
          });
          qualityMetadataDirty = true;
          return {
            ...art,
            qualityChecks: {
              passed: quality.passed,
              score: quality.score,
              duplicateScore: quality.duplicateScore,
              issues: quality.issues,
            },
            reviewerNote:
              note !== undefined
                ? note
                : `Bulk publish blocked by quality gate (score ${quality.score}): ${quality.issues.join('; ')}`,
            updatedAt: now,
          };
        }
        const updatedPublished: CmsArticleRecord = {
          ...art,
          status: 'published',
          updatedAt: now,
          publishedAt: art.publishedAt || now,
          qualityChecks: {
            passed: quality.passed,
            score: quality.score,
            duplicateScore: quality.duplicateScore,
            issues: quality.issues,
          },
          reviewerNote: note !== undefined ? note : art.reviewerNote,
        };
        affectedItems.push(updatedPublished);
        return updatedPublished;
      }

      const updated: CmsArticleRecord = {
        ...art,
        status: targetStatus,
        updatedAt: now,
        publishedAt: art.publishedAt,
        reviewerNote: note !== undefined ? note : art.reviewerNote,
      };
      affectedItems.push(updated);
      return updated;
    });
  }

  const snapshotBeforeBatch = [...articles];
  const prevStatusById = new Map(snapshotBeforeBatch.map((a) => [a.id, a.status]));
  if (affectedItems.length > 0 || qualityMetadataDirty) {
    writeCmsArticlesRaw(articles);
    if (affectedItems.length > 0) {
      recordVersionSnapshot(
        'cms',
        articles,
        actorEmail,
        `Bulk ${action} on ${affectedItems.length} articles`
      );
      appendAuditLog({
        actorId: actorEmail,
        actorEmail,
        actorRole: 'Admin',
        module: 'cms_articles',
        action: `bulk_${action}`,
        newValue: {
          ids: affectedItems.map((i) => i.id),
          count: affectedItems.length,
          blockedCount: blockedItems.length,
        },
        reason: note,
        status: 'success',
      });
      if (action === 'publish') {
        for (const item of affectedItems) {
          if (item.status === 'published' && prevStatusById.get(item.id) !== 'published') {
            notifyCmsArticlePublished(item, { actorEmail, source: 'cms_bulk_publish' });
          }
        }
      }
    }
  }

  if (blockedItems.length > 0) {
    appendAuditLog({
      actorId: actorEmail,
      actorEmail,
      actorRole: 'Admin',
      module: 'cms_articles',
      action: 'bulk_publish_blocked_quality_gate',
      newValue: { blockedCount: blockedItems.length, blockedIds: blockedItems.map((b) => b.id) },
      reason: 'Articles failed pre-publish quality gate during bulk publish',
      status: 'denied',
    });
  }

  return {
    affected: affectedItems.length,
    items: affectedItems,
    blockedCount: blockedItems.length,
    blockedItems,
  };
}

export function getPublicCmsArticles(
  lang?: 'ar' | 'en',
  opts?: { category?: string; format?: EditorialFormat; limit?: number; offset?: number }
): CmsArticleRecord[] {
  const nowMs = Date.now();
  let items = readCmsArticlesRaw().filter((a) => {
    if (a.status !== 'published') return false;
    if (a.scheduledAt && new Date(a.scheduledAt).getTime() > nowMs) return false;
    if (lang === 'ar') return a.language === 'ar';
    if (lang === 'en') return a.language === 'en' || Boolean(a.titleEn && a.contentEn);
    return true;
  });

  if (opts?.category && opts.category !== 'all') {
    const c = opts.category.trim().toLowerCase();
    items = items.filter(
      (a) =>
        String(a.category || '').toLowerCase() === c ||
        String(a.subcategory || '').toLowerCase() === c
    );
  }
  if (opts?.format) {
    items = items.filter((a) => a.format === opts.format);
  }

  items.sort(
    (a, b) =>
      new Date(b.publishedAt || b.updatedAt || b.createdAt).getTime() -
      new Date(a.publishedAt || a.updatedAt || a.createdAt).getTime()
  );

  const offset = Math.max(0, Number(opts?.offset) || 0);
  const limit = opts?.limit ? Math.max(1, Math.min(200, Number(opts.limit))) : items.length;
  return items.slice(offset, offset + limit);
}

// ============================================================================
// 5. PAGE BUILDER (page_builder_store.json — 17 platform page types)
// ============================================================================

const VALID_BG_TOKENS = new Set(['obsidian', 'charcoal', 'surface', 'elevated']);
const VALID_BORDER_TOKENS = new Set(['subtle', 'silver', 'gold-hairline']);
const VALID_TEXT_TOKENS = new Set(['white', 'silver', 'muted']);
const VALID_SPACING = new Set(['compact', 'normal', 'relaxed']);
const VALID_ALIGNMENT = new Set(['start', 'center']);
const VALID_SECTION_TYPES = new Set([
  'hero',
  'ticker',
  'prices_table',
  'cards',
  'banner',
  'faq',
  'news',
  'tools',
  'downloads',
  'custom',
]);

function createDefaultPageBuilderPages(): PageBuilderPage[] {
  const now = new Date().toISOString();
  const defs: Array<{
    id: string;
    pageType: string;
    routePath: string;
    titleAr: string;
    titleEn: string;
    lockedDesign?: boolean;
    sections: PageSectionConfig[];
  }> = [
    {
      id: 'page_home',
      pageType: 'home',
      routePath: '/',
      titleAr: 'الصفحة الرئيسية',
      titleEn: 'Homepage',
      lockedDesign: true,
      sections: [
        {
          id: 'home_hero',
          key: 'hero',
          type: 'hero',
          headingAr: 'أسعار الذهب والفضة والعملات الرقمية لحظة بلحظة',
          headingEn: 'Live Gold, Silver & Crypto Market Intelligence',
          descriptionAr: 'تغطية فورية لأسعار الذهب عيار 24 و21 و18 في مصر والدول العربية والأسواق العالمية.',
          descriptionEn: 'Real-time spot gold, local karat pricing across MEA, and institutional market tools.',
          buttonLabelAr: 'أسعار الذهب اليوم',
          buttonLabelEn: 'Live Gold Prices',
          buttonDestination: '/gold-prices/egypt',
          secondaryButtonLabelAr: 'تحليل الشارت',
          secondaryButtonDestination: '/chart-analyst',
          bgToken: 'obsidian',
          borderToken: 'gold-hairline',
          textToken: 'white',
          spacing: 'normal',
          alignment: 'start',
          visible: true,
          responsiveVisibility: { desktop: true, tablet: true, mobile: true },
          order: 1,
        },
        {
          id: 'home_ticker',
          key: 'live_ticker',
          type: 'ticker',
          headingAr: 'شريط الأسعار المباشر',
          headingEn: 'Live Market Ticker',
          descriptionAr: 'حركة الأونصة الفورية وأهم المؤشرات العالمية.',
          descriptionEn: 'Live spot ounce and key global benchmarks.',
          bgToken: 'charcoal',
          borderToken: 'subtle',
          textToken: 'silver',
          spacing: 'compact',
          alignment: 'start',
          visible: true,
          responsiveVisibility: { desktop: true, tablet: true, mobile: true },
          order: 2,
        },
        {
          id: 'home_prices',
          key: 'egypt_gold_table',
          type: 'prices_table',
          headingAr: 'جدول أسعار الذهب في مصر',
          headingEn: 'Egypt Gold Karat Prices',
          descriptionAr: 'تحديث لحظي لعيارات الذهب والجنيه الذهب والفضة.',
          descriptionEn: 'Live karat breakdown and sovereign gold pound.',
          bgToken: 'surface',
          borderToken: 'subtle',
          textToken: 'white',
          spacing: 'normal',
          alignment: 'start',
          visible: true,
          responsiveVisibility: { desktop: true, tablet: true, mobile: true },
          order: 3,
        },
        {
          id: 'home_news',
          key: 'latest_news',
          type: 'news',
          headingAr: 'أحدث المقالات والأخبار الاقتصادية',
          headingEn: 'Latest Market News & Reports',
          descriptionAr: 'تغطية يومية محدثة لحركة الذهب والاقتصاد العالمي.',
          descriptionEn: 'Daily verified market reports and macroeconomic digests.',
          buttonLabelAr: 'عرض جميع المقالات',
          buttonLabelEn: 'View All Articles',
          buttonDestination: '/news',
          bgToken: 'charcoal',
          borderToken: 'subtle',
          textToken: 'white',
          spacing: 'normal',
          alignment: 'start',
          visible: true,
          responsiveVisibility: { desktop: true, tablet: true, mobile: true },
          order: 4,
        },
      ],
    },
    { id: 'page_prices', pageType: 'prices', routePath: '/prices', titleAr: 'مركز الأسعار العالمية', titleEn: 'Global Prices Hub', sections: [] },
    { id: 'page_gold_prices', pageType: 'gold_prices', routePath: '/gold-prices', titleAr: 'أسعار الذهب', titleEn: 'Gold Prices', sections: [] },
    { id: 'page_gold_country', pageType: 'gold_country', routePath: '/gold-prices/:slug', titleAr: 'أسعار الذهب حسب الدولة', titleEn: 'Country Gold Prices', sections: [] },
    { id: 'page_gold_compare', pageType: 'gold_compare', routePath: '/gold-prices/compare', titleAr: 'مقارنة أسعار الذهب بين الدول', titleEn: 'Multi-Country Gold Comparison', sections: [] },
    { id: 'page_silver_prices', pageType: 'silver_prices', routePath: '/silver-prices', titleAr: 'أسعار الفضة', titleEn: 'Silver Prices', sections: [] },
    { id: 'page_bullion', pageType: 'bullion', routePath: '/bullion', titleAr: 'مركز السبائك والمسكوكات', titleEn: 'Bullion & Coins Center', sections: [] },
    { id: 'page_cryptocurrencies', pageType: 'cryptocurrencies', routePath: '/cryptocurrencies', titleAr: 'العملات الرقمية', titleEn: 'Cryptocurrencies Hub', sections: [] },
    { id: 'page_signals', pageType: 'signals', routePath: '/signals', titleAr: 'إشارات التداول', titleEn: 'Trading Signals', sections: [] },
    { id: 'page_chart_analyst', pageType: 'chart_analyst', routePath: '/chart-analyst', titleAr: 'تحليل الشارت', titleEn: 'Chart Analyst', sections: [] },
    { id: 'page_technical_analysis', pageType: 'technical_analysis', routePath: '/technical-analysis', titleAr: 'التحليل الفني', titleEn: 'Technical Analysis', sections: [] },
    { id: 'page_tools', pageType: 'tools', routePath: '/tools', titleAr: 'الأدوات والحاسبات', titleEn: 'Tools & Calculators', sections: [] },
    { id: 'page_calendar', pageType: 'calendar', routePath: '/calendar', titleAr: 'التقويم الاقتصادي', titleEn: 'Economic Calendar', sections: [] },
    { id: 'page_academy', pageType: 'academy', routePath: '/academy', titleAr: 'الأكاديمية التعليمية', titleEn: 'Learning Academy', sections: [] },
    { id: 'page_news', pageType: 'news', routePath: '/news', titleAr: 'الأخبار والمقالات', titleEn: 'News & Articles', sections: [] },
    { id: 'page_downloads', pageType: 'downloads', routePath: '/downloads', titleAr: 'مركز التحميل', titleEn: 'Download Center', sections: [] },
    { id: 'page_affiliate', pageType: 'affiliate', routePath: '/affiliate', titleAr: 'برنامج التسويق بالعمولة', titleEn: 'Affiliate Program', sections: [] },
  ];

  return defs.map((d) => ({
    ...d,
    lockedDesign: Boolean(d.lockedDesign),
    sections:
      d.sections.length > 0
        ? d.sections
        : [
            {
              id: `${d.pageType}_hero`,
              key: 'page_hero',
              type: 'hero',
              headingAr: d.titleAr,
              headingEn: d.titleEn,
              descriptionAr: `إدارة عناوين ومحتوى صفحة ${d.titleAr} ضمن الهوية البصرية المعتمدة.`,
              descriptionEn: `Manage ${d.titleEn} page headings and structured sections.`,
              bgToken: 'charcoal',
              borderToken: 'subtle',
              textToken: 'white',
              spacing: 'normal',
              alignment: 'start',
              visible: true,
              responsiveVisibility: { desktop: true, tablet: true, mobile: true },
              order: 1,
            },
          ],
    updatedAt: now,
  }));
}

function validateAndSanitizeSection(sec: PageSectionConfig): PageSectionConfig {
  if (!sec || typeof sec !== 'object') {
    throw new Error('Invalid page section object');
  }
  if (!VALID_SECTION_TYPES.has(sec.type)) {
    throw new Error(`Invalid section type: ${String(sec.type)}`);
  }
  if (sec.bgToken && !VALID_BG_TOKENS.has(sec.bgToken)) {
    throw new Error(`Invalid bgToken: ${sec.bgToken}`);
  }
  if (sec.borderToken && !VALID_BORDER_TOKENS.has(sec.borderToken)) {
    throw new Error(`Invalid borderToken: ${sec.borderToken}`);
  }
  if (sec.textToken && !VALID_TEXT_TOKENS.has(sec.textToken)) {
    throw new Error(`Invalid textToken: ${sec.textToken}`);
  }
  if (sec.spacing && !VALID_SPACING.has(sec.spacing)) {
    throw new Error(`Invalid spacing: ${sec.spacing}`);
  }
  if (sec.alignment && !VALID_ALIGNMENT.has(sec.alignment)) {
    throw new Error(`Invalid alignment: ${sec.alignment}`);
  }
  if (sec.buttonDestination) {
    const res = validateNavDestination(sec.buttonDestination);
    if (!res.valid) {
      throw new Error(`Invalid section buttonDestination (${sec.buttonDestination}): ${res.reason}`);
    }
  }
  if (sec.secondaryButtonDestination) {
    const res = validateNavDestination(sec.secondaryButtonDestination);
    if (!res.valid) {
      throw new Error(
        `Invalid section secondaryButtonDestination (${sec.secondaryButtonDestination}): ${res.reason}`
      );
    }
  }
  if (sec.scheduledAt && Number.isNaN(new Date(sec.scheduledAt).getTime())) {
    throw new Error(`Invalid scheduledAt timestamp on section ${sec.id}`);
  }

  const sanitizedCards = Array.isArray(sec.cards)
    ? sec.cards.map((card) => {
        if (card.destination) {
          const check = validateNavDestination(card.destination);
          if (!check.valid) {
            throw new Error(`Invalid card destination (${card.destination}): ${check.reason}`);
          }
        }
        return {
          ...card,
          titleAr: sanitizeHtmlContent(String(card.titleAr || '')),
          titleEn: card.titleEn ? sanitizeHtmlContent(String(card.titleEn)) : undefined,
          descriptionAr: card.descriptionAr
            ? sanitizeHtmlContent(String(card.descriptionAr))
            : undefined,
        };
      })
    : undefined;

  return {
    ...sec,
    id: String(sec.id || `sec_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`),
    key: String(sec.key || sec.id || 'custom_section').trim(),
    headingAr: sanitizeHtmlContent(String(sec.headingAr || '')),
    headingEn: sanitizeHtmlContent(String(sec.headingEn || '')),
    descriptionAr: sanitizeHtmlContent(String(sec.descriptionAr || '')),
    descriptionEn: sanitizeHtmlContent(String(sec.descriptionEn || '')),
    visible: Boolean(sec.visible),
    order: Number.isFinite(Number(sec.order)) ? Number(sec.order) : 0,
    cards: sanitizedCards,
  };
}

export function getPageBuilderPages(): PageBuilderPage[] {
  const pages = readJsonOrDefault<PageBuilderPage[]>(
    PAGE_BUILDER_PATH,
    createDefaultPageBuilderPages
  );
  return Array.isArray(pages) ? pages : createDefaultPageBuilderPages();
}

export function getPageBuilderPage(pageIdOrType: string): PageBuilderPage | null {
  const key = String(pageIdOrType || '').trim();
  const pages = getPageBuilderPages();
  return (
    pages.find((p) => p.id === key || p.pageType === key || p.routePath === key) || null
  );
}

export function savePageBuilderPage(
  pageIdOrType: string,
  updates: Partial<PageBuilderPage>,
  actorEmail: string,
  opts?: { allowLockedOverride?: boolean }
): PageBuilderPage {
  const pages = getPageBuilderPages();
  const idx = pages.findIndex(
    (p) => p.id === pageIdOrType || p.pageType === pageIdOrType || p.routePath === pageIdOrType
  );
  if (idx === -1) {
    throw new Error(`Page Builder entry not found: ${pageIdOrType}`);
  }

  const existing = pages[idx];
  if (existing.lockedDesign && !opts?.allowLockedOverride) {
    throw new Error(
      'الصفحة الرئيسية مقفلة تصميمياً (lockedDesign: true) للحفاظ على تخطيط البث الحي. قم بتمرير التأكيد الصريح لتعديل الصفحة.'
    );
  }

  const nextSections = updates.sections
    ? updates.sections.map(validateAndSanitizeSection).sort((a, b) => a.order - b.order)
    : existing.sections;

  const updated: PageBuilderPage = {
    ...existing,
    titleAr: updates.titleAr !== undefined ? sanitizeHtmlContent(updates.titleAr) : existing.titleAr,
    titleEn: updates.titleEn !== undefined ? sanitizeHtmlContent(updates.titleEn) : existing.titleEn,
    lockedDesign:
      opts?.allowLockedOverride && typeof updates.lockedDesign === 'boolean'
        ? updates.lockedDesign
        : existing.lockedDesign,
    sections: nextSections,
    updatedAt: new Date().toISOString(),
  };

  pages[idx] = updated;
  atomicWriteJson(PAGE_BUILDER_PATH, pages);

  recordVersionSnapshot(
    'page_builder',
    pages,
    actorEmail,
    `Updated page builder for ${updated.pageType}`
  );
  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'page_builder',
    action: 'edit',
    targetId: updated.id,
    previousValue: { pageType: existing.pageType, sectionCount: existing.sections.length },
    newValue: { pageType: updated.pageType, sectionCount: updated.sections.length },
    status: 'success',
  });

  return updated;
}

export function getPublicPageSections(pageIdOrType: string): PageSectionConfig[] {
  const page = getPageBuilderPage(pageIdOrType);
  if (!page) return [];
  const nowMs = Date.now();
  return [...(page.sections || [])]
    .filter((s) => s.visible && (!s.scheduledAt || new Date(s.scheduledAt).getTime() <= nowMs))
    .sort((a, b) => a.order - b.order);
}

// ============================================================================
// 6. DESIGN MANAGER (design_tokens_store.json — draft + live + history/rollback)
// ============================================================================

export function createDefaultDesignTokens(): DesignTokensConfig {
  return {
    activePalette: {
      black: '#050506',
      charcoal: '#0A0A0D',
      surface: '#111115',
      elevated: '#17171D',
      silver: '#D4D7DE',
      white: '#F5F6F8',
      muted: '#8A8F99',
      metallicGold: '#C9A24B',
      goldBorder: 'rgba(201, 162, 75, 0.35)',
    },
    typography: {
      fontFamilyAr: "'Cairo', system-ui, -apple-system, sans-serif",
      fontFamilyEn: 'Inter, system-ui, sans-serif',
      baseFontSizePx: 16,
      headingWeight: 800,
      bodyWeight: 500,
    },
    components: {
      cardRadiusPx: 16,
      buttonRadiusPx: 12,
      borderStyle: 'hairline',
      shadowLevel: 'subtle',
      reducedMotion: false,
      decorativeSparklesAllowed: false,
    },
    updatedAt: new Date().toISOString(),
    updatedBy: 'system',
  };
}

interface DesignTokensStoreShape {
  draft: DesignTokensConfig;
  live: DesignTokensConfig;
}

export function getDesignTokensState(): DesignTokensStoreShape {
  return readJsonOrDefault<DesignTokensStoreShape>(DESIGN_TOKENS_PATH, () => {
    const def = createDefaultDesignTokens();
    return { draft: { ...def }, live: { ...def } };
  });
}

export function getPublicDesignTokens(): DesignTokensConfig {
  return getDesignTokensState().live;
}

function mergeAndValidateDesignTokens(
  base: DesignTokensConfig,
  partial: Partial<DesignTokensConfig>,
  actorEmail: string
): DesignTokensConfig {
  const mergedPalette = {
    ...base.activePalette,
    ...(partial.activePalette || {}),
  };

  const paletteCheck = validateApprovedPalette(mergedPalette);
  if (!paletteCheck.valid) {
    const details = paletteCheck.rejected.map((r) => `${r.token}=${r.value} (${r.reason})`).join('; ');
    throw new Error(`تم رفض لوحة الألوان لأنها تحتوي على ألوان غير معتمدة: ${details}`);
  }

  return {
    activePalette: mergedPalette,
    typography: {
      ...base.typography,
      ...(partial.typography || {}),
    },
    components: {
      ...base.components,
      ...(partial.components || {}),
      decorativeSparklesAllowed: false,
    },
    updatedAt: new Date().toISOString(),
    updatedBy: actorEmail,
  };
}

export function saveDesignDraft(
  partial: Partial<DesignTokensConfig>,
  actorEmail: string
): DesignTokensStoreShape {
  const state = getDesignTokensState();
  const nextDraft = mergeAndValidateDesignTokens(state.draft, partial, actorEmail);
  const nextState: DesignTokensStoreShape = {
    draft: nextDraft,
    live: state.live,
  };
  atomicWriteJson(DESIGN_TOKENS_PATH, nextState);

  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'design_theme',
    action: 'edit_draft',
    targetId: 'design_draft',
    previousValue: state.draft.activePalette,
    newValue: nextDraft.activePalette,
    status: 'success',
  });

  return nextState;
}

export function publishDesignTokens(
  actorEmail: string,
  summary?: string
): {
  draft: DesignTokensConfig;
  live: DesignTokensConfig;
  snapshot: VersionSnapshot<DesignTokensConfig>;
} {
  const state = getDesignTokensState();
  const paletteCheck = validateApprovedPalette(state.draft.activePalette);
  if (!paletteCheck.valid) {
    throw new Error('Cannot publish invalid color palette');
  }

  const publishedLive: DesignTokensConfig = {
    ...state.draft,
    components: {
      ...state.draft.components,
      decorativeSparklesAllowed: false,
    },
    updatedAt: new Date().toISOString(),
    updatedBy: actorEmail,
  };

  const nextState: DesignTokensStoreShape = {
    draft: publishedLive,
    live: publishedLive,
  };

  atomicWriteJson(DESIGN_TOKENS_PATH, nextState);
  const snapshot = recordVersionSnapshot(
    'design',
    publishedLive,
    actorEmail,
    summary || 'Published design tokens to live'
  );

  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'design_theme',
    action: 'publish',
    targetId: snapshot.id,
    previousValue: state.live.activePalette,
    newValue: publishedLive.activePalette,
    status: 'success',
  });

  return {
    draft: publishedLive,
    live: publishedLive,
    snapshot,
  };
}

export function restoreDesignVersion(
  targetVersionId: string,
  actorEmail: string,
  forceConfirm?: boolean
): {
  ok: boolean;
  statusCode?: number;
  newerVersionsCount?: number;
  message?: string;
  draft?: DesignTokensConfig;
  live?: DesignTokensConfig;
  snapshot?: VersionSnapshot<DesignTokensConfig>;
} {
  const conflict = verifyRollbackConflict('design', targetVersionId, forceConfirm);
  if (!conflict.ok || !conflict.target) {
    return {
      ok: false,
      statusCode: conflict.target ? 409 : 404,
      newerVersionsCount: conflict.newerVersionsCount,
      message: conflict.message,
    };
  }

  const currentState = getDesignTokensState();
  const restored = mergeAndValidateDesignTokens(
    createDefaultDesignTokens(),
    conflict.target.payload as Partial<DesignTokensConfig>,
    actorEmail
  );

  const nextState: DesignTokensStoreShape = {
    draft: restored,
    live: restored,
  };
  atomicWriteJson(DESIGN_TOKENS_PATH, nextState);

  const snapshot = recordVersionSnapshot(
    'design',
    restored,
    actorEmail,
    `Rolled back design tokens to v${conflict.target.versionNumber}`
  );

  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'design_theme',
    action: 'restore',
    targetId: targetVersionId,
    previousValue: currentState.live.activePalette,
    newValue: restored.activePalette,
    status: 'success',
  });

  return {
    ok: true,
    draft: restored,
    live: restored,
    snapshot,
  };
}

// ============================================================================
// 7. NAVIGATION STORE (navigation_store.json)
// ============================================================================

function createDefaultNavigationConfig(): NavigationConfigStore {
  return {
    headerLinks: [
      { id: 'hdr_home', labelAr: 'الرئيسية', labelEn: 'Home', destination: '/', visible: true, order: 0, lockedOrder: true },
      { id: 'hdr_news', labelAr: 'المقالات', labelEn: 'Articles', destination: '/news', visible: true, order: 1 },
      { id: 'hdr_gold_eg', labelAr: 'الذهب', labelEn: 'Gold', destination: '/gold-prices/egypt', visible: true, order: 2 },
      { id: 'hdr_metals', labelAr: 'المعادن', labelEn: 'Metals', destination: '/silver-prices/egypt', visible: true, order: 3 },
      { id: 'hdr_crypto', labelAr: 'العملات', labelEn: 'Markets', destination: '/cryptocurrencies', visible: true, order: 4 },
      { id: 'hdr_technical', labelAr: 'التحليل الفني', labelEn: 'Technical', destination: '/technical-analysis', visible: true, order: 5 },
      { id: 'hdr_community', labelAr: 'المجتمع', labelEn: 'Community', destination: '/community', visible: true, order: 6 },
      { id: 'hdr_tools', labelAr: 'الأدوات', labelEn: 'Tools', destination: '/tools', visible: true, order: 7 },
    ],
    mobileBottomNav: [
      { id: 'mob_news', labelAr: 'المقالات', labelEn: 'Articles', destination: '/news', iconName: 'Newspaper', visible: true, order: 0 },
      { id: 'mob_gold', labelAr: 'أسعار الذهب', labelEn: 'Gold Prices', destination: '/gold-prices/egypt', iconName: 'Coins', visible: true, order: 1 },
      { id: 'mob_home', labelAr: 'الرئيسية', labelEn: 'Home', destination: '/', iconName: 'Home', visible: true, order: 2, lockedOrder: true },
      { id: 'mob_community', labelAr: 'المجتمع', labelEn: 'Community', destination: '/community', iconName: 'Users', visible: true, order: 3 },
      { id: 'mob_analyst', labelAr: 'تحليل الشارت', labelEn: 'Chart AI', destination: '/chart-analyst', iconName: 'CandlestickChart', visible: true, order: 4 },
    ],
    drawerCategories: [
      {
        id: 'markets',
        titleAr: 'الأسواق',
        titleEn: 'Markets',
        order: 0,
        visible: true,
        items: [
          { id: 'mkt_gold_eg', labelAr: 'أسعار الذهب في مصر', labelEn: 'Egypt Gold Prices', destination: '/gold-prices/egypt', visible: true, order: 0 },
          { id: 'mkt_gold_ksa', labelAr: 'أسعار الذهب في السعودية', labelEn: 'Saudi Arabia Gold Prices', destination: '/gold-prices/saudi-arabia', visible: true, order: 1 },
          { id: 'mkt_gold_uae', labelAr: 'أسعار الذهب في الإمارات', labelEn: 'UAE Gold Prices', destination: '/gold-prices/uae', visible: true, order: 2 },
          { id: 'mkt_silver', labelAr: 'أسعار الفضة', labelEn: 'Silver Prices', destination: '/silver-prices/egypt', visible: true, order: 3 },
          { id: 'mkt_prices', labelAr: 'مركز الأسعار والأسواق العالمية', labelEn: 'Global Prices & Markets Hub', destination: '/prices', visible: true, order: 4 },
          { id: 'mkt_bullion', labelAr: 'مركز السبائك والمسكوكات', labelEn: 'Bullion & Gold Coins Center', destination: '/bullion', visible: true, order: 5 },
          { id: 'mkt_compare', labelAr: 'مقارنة أسعار الذهب بين الدول', labelEn: 'Multi-Country Gold Comparison', destination: '/gold-prices/compare', visible: true, order: 6 },
          { id: 'mkt_crypto', labelAr: 'العملات الرقمية المباشرة', labelEn: 'Live Cryptocurrencies Hub', destination: '/cryptocurrencies', visible: true, order: 7 },
          { id: 'mkt_stocks', labelAr: 'الأسهم والمؤشرات العالمية', labelEn: 'Global Stocks & Indices', destination: '/prices/stocks', visible: true, order: 8 },
          { id: 'mkt_calendar', labelAr: 'التقويم الاقتصادي للذهب', labelEn: 'Gold Economic Calendar', destination: '/calendar', visible: true, order: 9 },
        ],
      },
      {
        id: 'trading',
        titleAr: 'التداول والتحليل',
        titleEn: 'Trading & Analysis',
        order: 1,
        visible: true,
        items: [
          { id: 'trd_analyst', labelAr: 'تحليل الشارت بالذكاء الاصطناعي', labelEn: 'AI Chart Analyst', destination: '/chart-analyst', visible: true, order: 0 },
          { id: 'trd_technical', labelAr: 'التحليل الفني المباشر ومؤشرات السوق', labelEn: 'Live Technical Analysis & Indicators', destination: '/technical-analysis', visible: true, order: 1 },
        ],
      },
      {
        id: 'tools',
        titleAr: 'الأدوات والحاسبات',
        titleEn: 'Tools & Calculators',
        order: 2,
        visible: true,
        items: [
          { id: 'tool_all', labelAr: 'جميع الأدوات والحاسبات', labelEn: 'All Tools & Calculators', destination: '/tools', visible: true, order: 0 },
          { id: 'tool_making', labelAr: 'حاسبة الذهب والمصنعية', labelEn: 'Gold & Making Fee Calculator', destination: '/tools/gold-making-fee', visible: true, order: 1 },
          { id: 'tool_zakat', labelAr: 'حاسبة زكاة الذهب', labelEn: 'Gold Zakat Calculator', destination: '/tools/gold-zakat', visible: true, order: 2 },
          { id: 'tool_avg', labelAr: 'حاسبة متوسط الاستثمار', labelEn: 'Gold Investment Average', destination: '/tools/gold-investment-avg', visible: true, order: 3 },
          { id: 'tool_fx', labelAr: 'محول العملات المباشر', labelEn: 'Live Currency Converter', destination: '/tools/currency-converter', visible: true, order: 4 },
          { id: 'tool_lot', labelAr: 'حاسبة حجم اللوت وإدارة المخاطر', labelEn: 'Lot Size & Risk Calculator', destination: '/tools/lot-size', visible: true, order: 5 },
        ],
      },
      {
        id: 'content',
        titleAr: 'المحتوى والمعرفة',
        titleEn: 'Content & Knowledge',
        order: 3,
        visible: true,
        items: [
          { id: 'cnt_news', labelAr: 'المقالات والأخبار الاقتصادية', labelEn: 'Articles & Economic News', destination: '/news', visible: true, order: 0 },
          { id: 'cnt_library', labelAr: 'موسوعة نبض الذهب المعرفية', labelEn: 'Knowledge Encyclopedia', destination: '/library', visible: true, order: 1 },
        ],
      },
      {
        id: 'investment',
        titleAr: 'الاستثمار والمتابعة',
        titleEn: 'Investment & Tracking',
        order: 4,
        visible: true,
        items: [
          { id: 'inv_portfolio', labelAr: 'محفظة الذهب الافتراضية', labelEn: 'Virtual Gold Portfolio', destination: '/portfolio', visible: true, order: 0 },
          { id: 'inv_watchlist', labelAr: 'قائمة المتابعة وتنبيهات الأسعار', labelEn: 'Watchlist & Price Alerts', destination: '/watchlist', visible: true, order: 1 },
        ],
      },
      {
        id: 'memberships',
        titleAr: 'العضويات والخدمات',
        titleEn: 'Memberships & Services',
        order: 5,
        visible: true,
        items: [
          { id: 'srv_tokens', labelAr: 'العضويات وباقات التوكنز', labelEn: 'Memberships & Token Packs', destination: '/buy-tokens', visible: true, order: 0 },
          { id: 'srv_downloads', labelAr: 'مركز التحميل والتطبيقات', labelEn: 'Download Center & Apps', destination: '/downloads', visible: true, order: 1 },
          { id: 'srv_faq', labelAr: 'المساعدة والأسئلة الشائعة', labelEn: 'Help & FAQ', destination: '/faq', visible: true, order: 2 },
          { id: 'srv_about', labelAr: 'من نحن', labelEn: 'About GoldPulse Live', destination: '/about', visible: true, order: 3 },
          { id: 'srv_contact', labelAr: 'تواصل معنا', labelEn: 'Contact Us', destination: '/contact', visible: true, order: 4 },
        ],
      },
      {
        id: 'affiliate',
        titleAr: 'الشراكة والتسويق',
        titleEn: 'Partnership & Affiliate',
        order: 6,
        visible: true,
        items: [
          { id: 'aff_program', labelAr: 'برنامج التسويق بالعمولة', labelEn: 'Affiliate Partner Program', destination: '/affiliate', visible: true, order: 0 },
          { id: 'aff_dash', labelAr: 'لوحة المسوق وروابط الإحالة', labelEn: 'Affiliate Dashboard & Links', destination: '/dashboard/affiliate', visible: true, order: 1 },
        ],
      },
      {
        id: 'account',
        titleAr: 'حسابي',
        titleEn: 'My Account',
        order: 7,
        visible: true,
        items: [
          { id: 'acc_overview', labelAr: 'لوحة التحكم', labelEn: 'Dashboard Overview', destination: '/dashboard/overview', visible: true, order: 0 },
          { id: 'acc_profile', labelAr: 'الملف الشخصي', labelEn: 'My Profile', destination: '/dashboard/profile', visible: true, order: 1 },
          { id: 'acc_sub', labelAr: 'الاشتراك الحالي', labelEn: 'Current Subscription', destination: '/dashboard/subscription', visible: true, order: 2 },
          { id: 'acc_wallet', labelAr: 'المحفظة والفواتير', labelEn: 'Wallet & Invoices', destination: '/dashboard/wallet', visible: true, order: 3 },
          { id: 'acc_notifs', labelAr: 'الإشعارات', labelEn: 'Notifications', destination: '/dashboard/notifications', visible: true, order: 4 },
          { id: 'acc_settings', labelAr: 'الإعدادات', labelEn: 'Settings', destination: '/dashboard/settings', visible: true, order: 5 },
        ],
      },
    ],
    footerGroups: [
      {
        id: 'sec_main_nav',
        titleAr: 'أقسام الموقع الرئيسية',
        titleEn: 'Main Sections',
        items: [
          { id: 'ftr_home', labelAr: 'الرئيسية', labelEn: 'Home', destination: '/', visible: true, order: 0 },
          { id: 'ftr_gold_eg', labelAr: 'أسعار الذهب في مصر', labelEn: 'Gold Prices in Egypt', destination: '/gold-prices/egypt', visible: true, order: 1 },
          { id: 'ftr_prices', labelAr: 'الأسعار العالمية', labelEn: 'Global Prices', destination: '/prices', visible: true, order: 2 },
          { id: 'ftr_crypto', labelAr: 'العملات المشفرة', labelEn: 'Cryptocurrencies', destination: '/cryptocurrencies', visible: true, order: 3 },
          { id: 'ftr_analyst', labelAr: 'تحليل الشارت', labelEn: 'Chart Analysis', destination: '/chart-analyst', visible: true, order: 4 },
          { id: 'ftr_signals', labelAr: 'توصيات وإشارات التداول', labelEn: 'Trading Signals', destination: '/signals', visible: true, order: 5 },
          { id: 'ftr_affiliate', labelAr: 'برنامج التسويق بالعمولة', labelEn: 'Affiliate Program', destination: '/affiliate', visible: true, order: 6 },
          { id: 'ftr_academy', labelAr: 'الأكاديمية التعليمية', labelEn: 'Learning Academy', destination: '/academy', visible: true, order: 7 },
          { id: 'ftr_downloads', labelAr: 'مركز التحميل', labelEn: 'Download Center', destination: '/downloads', visible: true, order: 8 },
        ],
      },
      {
        id: 'sec_legal',
        titleAr: 'المعلومات القانونية',
        titleEn: 'Legal Information',
        items: [
          { id: 'ftr_privacy', labelAr: 'سياسة الخصوصية', labelEn: 'Privacy Policy', destination: '/privacy', visible: true, order: 0 },
          { id: 'ftr_terms', labelAr: 'شروط الاستخدام', labelEn: 'Terms of Service', destination: '/terms', visible: true, order: 1 },
          { id: 'ftr_editorial', labelAr: 'السياسة التحريرية', labelEn: 'Editorial Policy', destination: '/editorial-policy', visible: true, order: 2 },
          { id: 'ftr_about', labelAr: 'من نحن', labelEn: 'About Us', destination: '/about', visible: true, order: 3 },
        ],
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

function validateNavLinkArray(links: NavLinkConfig[], groupName: string): NavLinkConfig[] {
  return links.map((lnk, idx) => {
    const check = validateNavDestination(lnk.destination, {
      allowExternal: Boolean(lnk.external),
    });
    if (!check.valid) {
      throw new Error(`Invalid destination in ${groupName} (${lnk.destination}): ${check.reason}`);
    }
    return {
      ...lnk,
      id: String(lnk.id || `nav_${groupName}_${idx}`),
      labelAr: sanitizeHtmlContent(String(lnk.labelAr || '')),
      labelEn: sanitizeHtmlContent(String(lnk.labelEn || '')),
      visible: Boolean(lnk.visible),
      order: Number.isFinite(Number(lnk.order)) ? Number(lnk.order) : idx,
    };
  });
}

function buildValidatedNavigationConfig(
  next: Partial<NavigationConfigStore>,
  fallback: NavigationConfigStore
): NavigationConfigStore {
  const headerLinks = next.headerLinks
    ? validateNavLinkArray(next.headerLinks, 'headerLinks')
    : fallback.headerLinks;

  let mobileBottomNav = next.mobileBottomNav
    ? validateNavLinkArray(next.mobileBottomNav, 'mobileBottomNav')
    : fallback.mobileBottomNav;

  // Enforce locked center Home item in mobileBottomNav (RTL index 2)
  const homeIdx = mobileBottomNav.findIndex((i) => i.destination === '/');
  if (homeIdx === -1) {
    throw new Error('mobileBottomNav must preserve the Home (/) item');
  }
  if (mobileBottomNav[homeIdx].order !== 2) {
    throw new Error('عنصر الرئيسية (/) في شريط الجوال مقفل في المنتصف (order: 2, lockedOrder: true)');
  }
  mobileBottomNav = mobileBottomNav.map((item) =>
    item.destination === '/' ? { ...item, lockedOrder: true } : item
  );

  const drawerCategories = next.drawerCategories
    ? next.drawerCategories.map((cat, idx) => ({
        ...cat,
        id: String(cat.id || `cat_${idx}`),
        titleAr: sanitizeHtmlContent(String(cat.titleAr || '')),
        titleEn: sanitizeHtmlContent(String(cat.titleEn || '')),
        order: Number.isFinite(Number(cat.order)) ? Number(cat.order) : idx,
        visible: Boolean(cat.visible),
        items: validateNavLinkArray(cat.items || [], `drawer:${cat.id}`),
      }))
    : fallback.drawerCategories;

  const footerGroups = next.footerGroups
    ? next.footerGroups.map((grp, idx) => ({
        ...grp,
        id: String(grp.id || `ftr_${idx}`),
        titleAr: sanitizeHtmlContent(String(grp.titleAr || '')),
        titleEn: sanitizeHtmlContent(String(grp.titleEn || '')),
        items: validateNavLinkArray(grp.items || [], `footer:${grp.id}`),
      }))
    : fallback.footerGroups;

  return {
    headerLinks,
    mobileBottomNav,
    drawerCategories,
    footerGroups,
    updatedAt: new Date().toISOString(),
  };
}

export function getNavigationConfig(): NavigationConfigStore {
  return readJsonOrDefault<NavigationConfigStore>(
    NAVIGATION_PATH,
    createDefaultNavigationConfig
  );
}

export function saveNavigationConfig(
  next: Partial<NavigationConfigStore>,
  actorEmail: string
): NavigationConfigStore {
  const current = getNavigationConfig();
  const updated = buildValidatedNavigationConfig(next, current);

  atomicWriteJson(NAVIGATION_PATH, updated);
  recordVersionSnapshot('navigation', updated, actorEmail, 'Updated navigation config');
  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'navigation',
    action: 'edit',
    targetId: 'navigation_store',
    status: 'success',
  });

  return updated;
}

// ============================================================================
// 8. MEDIA LIBRARY (media_library_store.json + binary dimension parser + usage scan)
// ============================================================================

export function parseImageDimensions(
  buffer: Buffer,
  extOrMime?: string
): { width: number | null; height: number | null } {
  if (!Buffer.isBuffer(buffer) || buffer.length < 10) {
    return { width: null, height: null };
  }

  // PNG: 8-byte signature + IHDR chunk
  if (
    buffer.length >= 24 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return {
      width: buffer.readUInt32BE(16),
      height: buffer.readUInt32BE(20),
    };
  }

  // GIF87a / GIF89a
  const gifSig = buffer.toString('ascii', 0, 6);
  if (gifSig === 'GIF87a' || gifSig === 'GIF89a') {
    return {
      width: buffer.readUInt16LE(6),
      height: buffer.readUInt16LE(8),
    };
  }

  // WEBP (RIFF....WEBP)
  if (
    buffer.length >= 30 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    const chunkType = buffer.toString('ascii', 12, 16);
    if (chunkType === 'VP8 ' && buffer[23] === 0x9d && buffer[24] === 0x01 && buffer[25] === 0x2a) {
      return {
        width: buffer.readUInt16LE(26) & 0x3fff,
        height: buffer.readUInt16LE(28) & 0x3fff,
      };
    }
    if (chunkType === 'VP8L' && buffer[20] === 0x2f) {
      const b0 = buffer[21];
      const b1 = buffer[22];
      const b2 = buffer[23];
      const b3 = buffer[24];
      return {
        width: 1 + (((b1 & 0x3f) << 8) | b0),
        height: 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6)),
      };
    }
    if (chunkType === 'VP8X') {
      return {
        width: 1 + (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16)),
        height: 1 + (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16)),
      };
    }
  }

  // JPEG (0xFF 0xD8)
  if (buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2;
    while (offset + 4 <= buffer.length) {
      while (offset < buffer.length && buffer[offset] !== 0xff) {
        offset += 1;
      }
      while (offset + 1 < buffer.length && buffer[offset + 1] === 0xff) {
        offset += 1;
      }
      if (offset + 2 > buffer.length) break;
      const marker = buffer[offset + 1];
      if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
        offset += 2;
        continue;
      }
      if (marker === 0xda) break;
      if (offset + 4 > buffer.length) break;
      const segLen = buffer.readUInt16BE(offset + 2);
      if (segLen < 2) break;

      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof && offset + 9 <= buffer.length) {
        return {
          height: buffer.readUInt16BE(offset + 5),
          width: buffer.readUInt16BE(offset + 7),
        };
      }
      offset += 2 + segLen;
    }
  }

  // SVG fallback dimension parsing
  if (String(extOrMime || '').toLowerCase().includes('svg')) {
    const head = buffer.toString('utf-8', 0, Math.min(buffer.length, 2048));
    const wMatch = head.match(/\bwidth\s*=\s*['"](\d+(?:\.\d+)?)/i);
    const hMatch = head.match(/\bheight\s*=\s*['"](\d+(?:\.\d+)?)/i);
    if (wMatch && hMatch) {
      return { width: Math.round(Number(wMatch[1])), height: Math.round(Number(hMatch[1])) };
    }
    const vbMatch = head.match(/\bviewBox\s*=\s*['"][\d.\s-]+\s+[\d.\s-]+\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)['"]/i);
    if (vbMatch) {
      return { width: Math.round(Number(vbMatch[1])), height: Math.round(Number(vbMatch[2])) };
    }
  }

  return { width: null, height: null };
}

function inferMimeFromExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'svg':
      return 'image/svg+xml';
    case 'pdf':
      return 'application/pdf';
    default:
      return 'application/octet-stream';
  }
}

function readMediaStoreRaw(): MediaAssetRecord[] {
  const list = readJsonOrDefault<MediaAssetRecord[]>(MEDIA_LIBRARY_PATH, () => []);
  return Array.isArray(list) ? list : [];
}

function writeMediaStoreRaw(items: MediaAssetRecord[]): void {
  atomicWriteJson(MEDIA_LIBRARY_PATH, items);
}

function walkDirectoryFiles(dirPath: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dirPath)) return results;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkDirectoryFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

export function syncUploadsDirectory(): MediaAssetRecord[] {
  const store = readMediaStoreRaw();
  const knownUrls = new Set(store.map((a) => a.url));
  let changed = false;

  const files = walkDirectoryFiles(UPLOADS_DIR);
  for (const filePath of files) {
    const rel = path.relative(UPLOADS_DIR, filePath).split(path.sep).join('/');
    const url = `/uploads/${rel}`;
    if (knownUrls.has(url)) continue;

    const ext = path.extname(filePath).replace(/^\./, '').toLowerCase() || 'bin';
    const fileName = path.basename(filePath);
    const folder = rel.includes('/') ? rel.split('/')[0] : 'media';
    const stat = fs.statSync(filePath);
    let width: number | null = null;
    let height: number | null = null;

    try {
      const buf = fs.readFileSync(filePath);
      const dims = parseImageDimensions(buf, ext);
      width = dims.width;
      height = dims.height;
    } catch {
      // ignore unreadables
    }

    const now = stat.mtime.toISOString();
    store.unshift({
      id: `media_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      fileName,
      url,
      folder,
      mimeType: inferMimeFromExt(ext),
      ext,
      sizeBytes: stat.size,
      width,
      height,
      altAr: fileName.replace(/\.[^.]+$/, ''),
      altEn: fileName.replace(/\.[^.]+$/, ''),
      captionAr: '',
      optimized: ext === 'webp',
      previousUrl: null,
      createdAt: now,
      updatedAt: now,
    });
    knownUrls.add(url);
    changed = true;
  }

  if (changed) {
    writeMediaStoreRaw(store);
  }
  return store;
}

export function listMediaAssets(filters?: {
  folder?: string;
  search?: string;
  type?: string;
}): MediaAssetRecord[] {
  let assets = syncUploadsDirectory();

  if (filters?.folder && filters.folder !== 'all') {
    const f = filters.folder.trim().toLowerCase();
    assets = assets.filter((a) => String(a.folder || '').toLowerCase() === f);
  }
  if (filters?.type && filters.type !== 'all') {
    const t = filters.type.trim().toLowerCase();
    assets = assets.filter(
      (a) =>
        String(a.ext || '').toLowerCase() === t ||
        String(a.mimeType || '').toLowerCase().includes(t)
    );
  }
  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    assets = assets.filter((a) =>
      [a.fileName, a.url, a.folder, a.altAr, a.altEn || '', a.captionAr || '']
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }

  return [...assets].sort(
    (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
  );
}

export function registerMediaAsset(
  input: {
    fileName: string;
    url: string;
    folder?: string;
    mimeType?: string;
    ext?: string;
    sizeBytes?: number;
    width?: number | null;
    height?: number | null;
    altAr?: string;
    altEn?: string;
    captionAr?: string;
    optimized?: boolean;
    buffer?: Buffer;
  },
  actorEmail: string
): MediaAssetRecord {
  const store = readMediaStoreRaw();
  const ext =
    (input.ext || path.extname(input.fileName || input.url).replace(/^\./, '') || 'png').toLowerCase();
  const mimeType = input.mimeType || inferMimeFromExt(ext);

  let width = input.width ?? null;
  let height = input.height ?? null;
  let sizeBytes = input.sizeBytes ?? 0;

  if (input.buffer && Buffer.isBuffer(input.buffer)) {
    let buf = input.buffer;
    if (ext === 'svg' || mimeType.includes('svg')) {
      const sanitized = sanitizeSvgContent(buf.toString('utf-8'));
      buf = Buffer.from(sanitized, 'utf-8');
    }
    sizeBytes = buf.length;
    const dims = parseImageDimensions(buf, ext);
    if (width === null) width = dims.width;
    if (height === null) height = dims.height;
  } else if (input.url.startsWith('/uploads/')) {
    const resolvedRoot = path.resolve(UPLOADS_DIR) + path.sep;
    const resolved = path.resolve(UPLOADS_DIR, input.url.replace(/^\/uploads\//, ''));
    if (resolved.startsWith(resolvedRoot) && fs.existsSync(resolved)) {
      const buf = fs.readFileSync(resolved);
      sizeBytes = sizeBytes || buf.length;
      const dims = parseImageDimensions(buf, ext);
      if (width === null) width = dims.width;
      if (height === null) height = dims.height;
    }
  }

  const now = new Date().toISOString();
  const record: MediaAssetRecord = {
    id: `media_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    fileName: String(input.fileName || path.basename(input.url)).trim(),
    url: String(input.url).trim(),
    folder: String(input.folder || 'media').trim(),
    mimeType,
    ext,
    sizeBytes,
    width,
    height,
    altAr: String(input.altAr || input.fileName || '').trim(),
    altEn: input.altEn ? String(input.altEn).trim() : undefined,
    captionAr: input.captionAr ? String(input.captionAr).trim() : undefined,
    optimized: Boolean(input.optimized || ext === 'webp'),
    previousUrl: null,
    createdAt: now,
    updatedAt: now,
  };

  store.unshift(record);
  writeMediaStoreRaw(store);

  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'media_library',
    action: 'create',
    targetId: record.id,
    newValue: { id: record.id, url: record.url, width: record.width, height: record.height },
    status: 'success',
  });

  return record;
}

export function updateMediaAsset(
  id: string,
  updates: {
    fileName?: string;
    folder?: string;
    altAr?: string;
    altEn?: string;
    captionAr?: string;
    optimized?: boolean;
  },
  actorEmail: string
): MediaAssetRecord | null {
  const store = readMediaStoreRaw();
  const idx = store.findIndex((a) => a.id === id);
  if (idx === -1) return null;

  const prev = store[idx];
  const updated: MediaAssetRecord = {
    ...prev,
    fileName: updates.fileName !== undefined ? String(updates.fileName).trim() : prev.fileName,
    folder: updates.folder !== undefined ? String(updates.folder).trim() : prev.folder,
    altAr: updates.altAr !== undefined ? String(updates.altAr).trim() : prev.altAr,
    altEn: updates.altEn !== undefined ? String(updates.altEn).trim() : prev.altEn,
    captionAr: updates.captionAr !== undefined ? String(updates.captionAr).trim() : prev.captionAr,
    optimized: updates.optimized !== undefined ? Boolean(updates.optimized) : prev.optimized,
    updatedAt: new Date().toISOString(),
  };

  store[idx] = updated;
  writeMediaStoreRaw(store);

  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'media_library',
    action: 'edit',
    targetId: updated.id,
    previousValue: { fileName: prev.fileName, folder: prev.folder, altAr: prev.altAr },
    newValue: { fileName: updated.fileName, folder: updated.folder, altAr: updated.altAr },
    status: 'success',
  });

  return updated;
}

export interface AssetUsageLocation {
  domain: 'cms_articles' | 'page_builder' | 'navigation' | 'platform_config' | 'gold_publisher';
  id: string;
  title: string;
  field: string;
}

function replaceAssetUrlAcrossDomains(oldUrl: string, newUrl: string, actorEmail: string): number {
  let replacements = 0;

  // 1. CMS Articles
  const articles = readCmsArticlesRaw();
  let articlesChanged = false;
  const nextArticles = articles.map((art) => {
    let changed = false;
    const copy = { ...art };
    if (copy.featuredImage === oldUrl) {
      copy.featuredImage = newUrl;
      changed = true;
    }
    if (copy.content && copy.content.includes(oldUrl)) {
      copy.content = copy.content.split(oldUrl).join(newUrl);
      changed = true;
    }
    if (copy.contentEn && copy.contentEn.includes(oldUrl)) {
      copy.contentEn = copy.contentEn.split(oldUrl).join(newUrl);
      changed = true;
    }
    if (changed) {
      copy.updatedAt = new Date().toISOString();
      articlesChanged = true;
      replacements += 1;
    }
    return copy;
  });
  if (articlesChanged) {
    writeCmsArticlesRaw(nextArticles);
    recordVersionSnapshot('cms', nextArticles, actorEmail, `Replaced asset URL ${oldUrl} -> ${newUrl}`);
  }

  // 2. Page Builder
  const pages = getPageBuilderPages();
  let pagesChanged = false;
  const nextPages = pages.map((page) => {
    let pageModified = false;
    const nextSections = (page.sections || []).map((sec) => {
      if (sec.imageUrl === oldUrl) {
        pageModified = true;
        replacements += 1;
        return { ...sec, imageUrl: newUrl };
      }
      return sec;
    });
    if (pageModified) {
      pagesChanged = true;
      return { ...page, sections: nextSections, updatedAt: new Date().toISOString() };
    }
    return page;
  });
  if (pagesChanged) {
    atomicWriteJson(PAGE_BUILDER_PATH, nextPages);
    recordVersionSnapshot(
      'page_builder',
      nextPages,
      actorEmail,
      `Replaced asset URL ${oldUrl} -> ${newUrl}`
    );
  }

  // 3. Platform Config (Ad Slots & Banners)
  const config = getPlatformConfig();
  let cfgChanged = false;
  const nextAdSlots = (config.adSlots || []).map((slot) => {
    if (slot.imageUrl === oldUrl || slot.destination === oldUrl) {
      cfgChanged = true;
      replacements += 1;
      return {
        ...slot,
        imageUrl: slot.imageUrl === oldUrl ? newUrl : slot.imageUrl,
        destination: slot.destination === oldUrl ? newUrl : slot.destination,
      };
    }
    return slot;
  });
  const nextBanners = (config.banners || []).map((b) => {
    if (b.destination === oldUrl) {
      cfgChanged = true;
      replacements += 1;
      return { ...b, destination: newUrl };
    }
    return b;
  });
  if (cfgChanged) {
    const nextCfg = {
      ...config,
      adSlots: nextAdSlots,
      banners: nextBanners,
      updatedAt: new Date().toISOString(),
    };
    atomicWriteJson(PLATFORM_CONFIG_PATH, nextCfg);
    recordVersionSnapshot(
      'system_config',
      nextCfg,
      actorEmail,
      `Replaced asset URL ${oldUrl} -> ${newUrl}`
    );
  }

  // 4. Navigation icon/destination matches
  const nav = getNavigationConfig();
  let navChanged = false;
  const replaceNavArr = (items: NavLinkConfig[]) =>
    items.map((item) => {
      if (item.iconName === oldUrl || item.destination === oldUrl) {
        navChanged = true;
        replacements += 1;
        return {
          ...item,
          iconName: item.iconName === oldUrl ? newUrl : item.iconName,
          destination: item.destination === oldUrl ? newUrl : item.destination,
        };
      }
      return item;
    });
  const nextNav: NavigationConfigStore = {
    ...nav,
    headerLinks: replaceNavArr(nav.headerLinks || []),
    mobileBottomNav: replaceNavArr(nav.mobileBottomNav || []),
    drawerCategories: (nav.drawerCategories || []).map((cat) => ({
      ...cat,
      items: replaceNavArr(cat.items || []),
    })),
    footerGroups: (nav.footerGroups || []).map((grp) => ({
      ...grp,
      items: replaceNavArr(grp.items || []),
    })),
    updatedAt: new Date().toISOString(),
  };
  if (navChanged) {
    atomicWriteJson(NAVIGATION_PATH, nextNav);
    recordVersionSnapshot('navigation', nextNav, actorEmail, `Replaced asset URL ${oldUrl} -> ${newUrl}`);
  }

  // 5. Gold Publisher Config (optional)
  if (fs.existsSync(GOLD_PUBLISHER_CONFIG_PATH)) {
    try {
      const gpCfg = JSON.parse(fs.readFileSync(GOLD_PUBLISHER_CONFIG_PATH, 'utf-8'));
      if (gpCfg && gpCfg.defaultFeaturedImage === oldUrl) {
        gpCfg.defaultFeaturedImage = newUrl;
        atomicWriteJson(GOLD_PUBLISHER_CONFIG_PATH, gpCfg);
        replacements += 1;
      }
    } catch {
      // ignore optional config failure
    }
  }

  return replacements;
}

export function replaceMediaAsset(
  id: string,
  replacement: {
    url: string;
    fileName?: string;
    mimeType?: string;
    ext?: string;
    sizeBytes?: number;
    width?: number | null;
    height?: number | null;
    buffer?: Buffer;
  },
  actorEmail: string
): MediaAssetRecord | null {
  const store = readMediaStoreRaw();
  const idx = store.findIndex((a) => a.id === id);
  if (idx === -1) return null;

  const prev = store[idx];
  const ext =
    (replacement.ext || path.extname(replacement.fileName || replacement.url).replace(/^\./, '') || prev.ext).toLowerCase();

  let width = replacement.width ?? prev.width ?? null;
  let height = replacement.height ?? prev.height ?? null;
  let sizeBytes = replacement.sizeBytes ?? prev.sizeBytes;

  if (replacement.buffer && Buffer.isBuffer(replacement.buffer)) {
    sizeBytes = replacement.buffer.length;
    const dims = parseImageDimensions(replacement.buffer, ext);
    width = dims.width;
    height = dims.height;
  }

  const nextUrl = String(replacement.url).trim();
  const updated: MediaAssetRecord = {
    ...prev,
    previousUrl: prev.url,
    url: nextUrl,
    fileName: replacement.fileName ? String(replacement.fileName).trim() : prev.fileName,
    mimeType: replacement.mimeType || inferMimeFromExt(ext),
    ext,
    sizeBytes,
    width,
    height,
    updatedAt: new Date().toISOString(),
  };

  store[idx] = updated;
  writeMediaStoreRaw(store);

  if (prev.url !== nextUrl) {
    replaceAssetUrlAcrossDomains(prev.url, nextUrl, actorEmail);
  }

  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'media_library',
    action: 'replace',
    targetId: updated.id,
    previousValue: { url: prev.url },
    newValue: { url: updated.url, previousUrl: updated.previousUrl },
    status: 'success',
  });

  return updated;
}

export function scanAssetUsage(url: string): AssetUsageLocation[] {
  if (!url || typeof url !== 'string') return [];
  const target = url.trim();
  const usedIn: AssetUsageLocation[] = [];

  // 1. CMS Articles
  const articles = readCmsArticlesRaw();
  for (const art of articles) {
    if (art.featuredImage === target) {
      usedIn.push({
        domain: 'cms_articles',
        id: art.id,
        title: art.title || art.slug,
        field: 'featuredImage',
      });
    } else if (
      (art.content && art.content.includes(target)) ||
      (art.contentEn && art.contentEn.includes(target))
    ) {
      usedIn.push({
        domain: 'cms_articles',
        id: art.id,
        title: art.title || art.slug,
        field: 'content',
      });
    }
  }

  // 2. Page Builder
  const pages = getPageBuilderPages();
  for (const page of pages) {
    for (const sec of page.sections || []) {
      if (sec.imageUrl === target) {
        usedIn.push({
          domain: 'page_builder',
          id: page.id,
          title: `${page.titleAr} -> ${sec.headingAr || sec.key}`,
          field: `sections[${sec.id}].imageUrl`,
        });
      }
      if (sec.cards?.some((c) => c.iconName === target || c.destination === target)) {
        usedIn.push({
          domain: 'page_builder',
          id: page.id,
          title: `${page.titleAr} -> ${sec.headingAr || sec.key}`,
          field: `sections[${sec.id}].cards`,
        });
      }
    }
  }

  // 3. Navigation
  const nav = getNavigationConfig();
  const checkNavList = (items: NavLinkConfig[], groupName: string) => {
    for (const item of items) {
      if (item.iconName === target || item.destination === target) {
        usedIn.push({
          domain: 'navigation',
          id: item.id,
          title: item.labelAr || item.labelEn,
          field: groupName,
        });
      }
    }
  };
  checkNavList(nav.headerLinks || [], 'headerLinks');
  checkNavList(nav.mobileBottomNav || [], 'mobileBottomNav');
  for (const cat of nav.drawerCategories || []) {
    checkNavList(cat.items || [], `drawer:${cat.id}`);
  }
  for (const grp of nav.footerGroups || []) {
    checkNavList(grp.items || [], `footer:${grp.id}`);
  }

  // 4. Platform Config (Banners & Ad Slots)
  const cfg = getPlatformConfig();
  for (const b of cfg.banners || []) {
    if (b.destination === target) {
      usedIn.push({
        domain: 'platform_config',
        id: b.id,
        title: b.titleAr,
        field: 'banners',
      });
    }
  }
  for (const slot of cfg.adSlots || []) {
    if (slot.imageUrl === target || slot.destination === target) {
      usedIn.push({
        domain: 'platform_config',
        id: slot.id,
        title: slot.name,
        field: 'adSlots',
      });
    }
  }

  // 5. Gold Publisher Config (optional)
  if (fs.existsSync(GOLD_PUBLISHER_CONFIG_PATH)) {
    try {
      const gpCfg = JSON.parse(fs.readFileSync(GOLD_PUBLISHER_CONFIG_PATH, 'utf-8'));
      if (gpCfg?.defaultFeaturedImage === target) {
        usedIn.push({
          domain: 'gold_publisher',
          id: 'gold_publisher_config',
          title: 'Gold Publisher Default Featured Image',
          field: 'defaultFeaturedImage',
        });
      }
    } catch {
      // ignore optional config parse error
    }
  }

  return usedIn;
}

export function getUnusedMedia(): MediaAssetRecord[] {
  const assets = syncUploadsDirectory();
  return assets.filter((asset) => scanAssetUsage(asset.url).length === 0);
}

export function deleteMediaAsset(
  id: string,
  actorEmail: string,
  opts?: { replacementUrl?: string; forceConfirm?: boolean; deleteFileFromDisk?: boolean }
): {
  deleted: boolean;
  conflict?: boolean;
  usedIn?: AssetUsageLocation[];
  replacedUsages?: number;
} {
  const store = readMediaStoreRaw();
  const idx = store.findIndex((a) => a.id === id);
  if (idx === -1) {
    return { deleted: false };
  }

  const target = store[idx];
  const usedIn = scanAssetUsage(target.url);
  let replacedUsages = 0;

  if (usedIn.length > 0) {
    if (opts?.replacementUrl && opts.replacementUrl.trim()) {
      replacedUsages = replaceAssetUrlAcrossDomains(
        target.url,
        opts.replacementUrl.trim(),
        actorEmail
      );
    } else if (!opts?.forceConfirm) {
      return {
        deleted: false,
        conflict: true,
        usedIn,
      };
    }
  }

  store.splice(idx, 1);
  writeMediaStoreRaw(store);

  if (opts?.deleteFileFromDisk && target.url.startsWith('/uploads/')) {
    const relative = target.url.replace(/^\/uploads\//, '');
    const resolvedRoot = path.resolve(UPLOADS_DIR) + path.sep;
    const fullPath = path.resolve(UPLOADS_DIR, relative);
    if (fullPath.startsWith(resolvedRoot) && fs.existsSync(fullPath)) {
      try {
        fs.unlinkSync(fullPath);
      } catch {
        // ignore fs unlink failure
      }
    }
  }

  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'media_library',
    action: 'delete',
    targetId: target.id,
    previousValue: { url: target.url, fileName: target.fileName },
    newValue: opts?.replacementUrl
      ? { replacementUrl: opts.replacementUrl, replacedUsages }
      : undefined,
    status: 'success',
  });

  return {
    deleted: true,
    replacedUsages,
  };
}

// ============================================================================
// 9. SEO OVERRIDES (seo_overrides_store.json) & TRANSLATIONS (translations_store.json)
// ============================================================================

export interface SeoOverrideRecord {
  id: string;
  routePath: string;
  locale: string;
  title: string;
  metaDescription: string;
  canonicalUrl: string;
  robots: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  twitterTitle?: string;
  twitterDescription?: string;
  twitterImage?: string;
  schemaType?: string;
  structuredDataJson?: string;
  keywords?: string[];
  updatedAt: string;
  updatedBy: string;
}

export interface SeoOverridesStore {
  globalDefaults: {
    siteName: string;
    canonicalBaseUrl: string;
    defaultOgImage: string;
    defaultRobots: string;
    twitterHandle: string;
  };
  overrides: SeoOverrideRecord[];
}

function createDefaultSeoOverridesStore(): SeoOverridesStore {
  return {
    globalDefaults: {
      siteName: 'GoldPulse Live',
      canonicalBaseUrl: 'https://goldpulselive.com',
      defaultOgImage: '/og-goldpulselive.png',
      defaultRobots: 'index, follow',
      twitterHandle: '@GoldPriceDay',
    },
    overrides: [],
  };
}

export function getSeoOverrides(): SeoOverridesStore {
  return readJsonOrDefault<SeoOverridesStore>(
    SEO_OVERRIDES_PATH,
    createDefaultSeoOverridesStore
  );
}

export function saveSeoOverride(
  record: Partial<SeoOverrideRecord> & { routePath: string },
  actorEmail: string
): SeoOverrideRecord {
  const store = getSeoOverrides();
  const locale = String(record.locale || 'ar').trim().toLowerCase();
  const routePath = String(record.routePath || '/').trim() || '/';
  const now = new Date().toISOString();

  const existingIdx = store.overrides.findIndex(
    (o) => (record.id && o.id === record.id) || (o.routePath === routePath && o.locale === locale)
  );

  const nextRecord: SeoOverrideRecord = {
    id:
      existingIdx >= 0
        ? store.overrides[existingIdx].id
        : record.id || `seo_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    routePath,
    locale,
    title: sanitizeHtmlContent(String(record.title || '')),
    metaDescription: sanitizeHtmlContent(String(record.metaDescription || '')),
    canonicalUrl: String(
      record.canonicalUrl ||
        `${store.globalDefaults.canonicalBaseUrl}${locale === 'ar' ? '' : `/${locale}`}${routePath === '/' ? '' : routePath}`
    ).trim(),
    robots: String(record.robots || store.globalDefaults.defaultRobots).trim(),
    ogTitle: sanitizeHtmlContent(String(record.ogTitle || record.title || '')),
    ogDescription: sanitizeHtmlContent(String(record.ogDescription || record.metaDescription || '')),
    ogImage: String(record.ogImage || store.globalDefaults.defaultOgImage).trim(),
    twitterTitle: record.twitterTitle ? sanitizeHtmlContent(record.twitterTitle) : undefined,
    twitterDescription: record.twitterDescription
      ? sanitizeHtmlContent(record.twitterDescription)
      : undefined,
    twitterImage: record.twitterImage,
    schemaType: record.schemaType,
    structuredDataJson: record.structuredDataJson,
    keywords: Array.isArray(record.keywords) ? record.keywords.map(String) : [],
    updatedAt: now,
    updatedBy: actorEmail,
  };

  if (existingIdx >= 0) {
    store.overrides[existingIdx] = nextRecord;
  } else {
    store.overrides.unshift(nextRecord);
  }

  atomicWriteJson(SEO_OVERRIDES_PATH, store);
  recordVersionSnapshot('seo', store, actorEmail, `Updated SEO override for ${locale}:${routePath}`);
  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'seo',
    action: existingIdx >= 0 ? 'edit' : 'create',
    targetId: nextRecord.id,
    newValue: { routePath, locale, title: nextRecord.title },
    status: 'success',
  });

  return nextRecord;
}

export function deleteSeoOverride(id: string, actorEmail: string): boolean {
  const store = getSeoOverrides();
  const idx = store.overrides.findIndex((o) => o.id === id);
  if (idx === -1) return false;
  const [removed] = store.overrides.splice(idx, 1);
  atomicWriteJson(SEO_OVERRIDES_PATH, store);
  recordVersionSnapshot('seo', store, actorEmail, `Deleted SEO override ${removed.routePath}`);
  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'seo',
    action: 'delete',
    targetId: removed.id,
    status: 'success',
  });
  return true;
}

export function getPublicSeoForRoute(routePath: string, lang = 'ar'): SeoOverrideRecord | null {
  const store = getSeoOverrides();
  const cleanRoute = String(routePath || '/').split('?')[0].replace(/\/+$/, '') || '/';
  const locale = String(lang || 'ar').toLowerCase();
  return (
    store.overrides.find((o) => o.routePath === cleanRoute && o.locale === locale) ||
    store.overrides.find((o) => o.routePath === cleanRoute && o.locale === 'ar') ||
    null
  );
}

// Translations Store
function readTranslationsRaw(): TranslationEntry[] {
  const list = readJsonOrDefault<TranslationEntry[]>(TRANSLATIONS_PATH, () => []);
  return Array.isArray(list) ? list : [];
}

function writeTranslationsRaw(entries: TranslationEntry[]): void {
  atomicWriteJson(TRANSLATIONS_PATH, entries);
}

export function listTranslations(filters?: {
  namespace?: string;
  language?: string;
  status?: TranslationEntry['translations'][string]['status'] | 'all';
  search?: string;
}): TranslationEntry[] {
  let entries = readTranslationsRaw();
  if (filters?.namespace && filters.namespace !== 'all') {
    entries = entries.filter((e) => e.namespace === filters.namespace);
  }
  if (filters?.language && filters?.status && filters.status !== 'all') {
    const lang = filters.language;
    entries = entries.filter((e) => (e.translations?.[lang]?.status || 'missing') === filters.status);
  } else if (filters?.status && filters.status !== 'all') {
    entries = entries.filter((e) =>
      Object.values(e.translations || {}).some((t) => t.status === filters.status)
    );
  }
  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    entries = entries.filter(
      (e) =>
        e.key.toLowerCase().includes(q) ||
        e.sourceAr.toLowerCase().includes(q) ||
        e.sourceEn.toLowerCase().includes(q) ||
        Object.values(e.translations || {}).some((t) => t.text.toLowerCase().includes(q))
    );
  }
  return entries;
}

export function upsertTranslationEntry(
  entry: TranslationEntry,
  actorEmail: string
): TranslationEntry {
  const entries = readTranslationsRaw();
  const now = new Date().toISOString();
  const normalizedTranslations: TranslationEntry['translations'] = {};

  for (const [lang, val] of Object.entries(entry.translations || {})) {
    normalizedTranslations[lang] = {
      text: sanitizeHtmlContent(String(val?.text || '')),
      status: val?.status || 'missing',
      updatedAt: val?.updatedAt || now,
    };
  }

  const cleanEntry: TranslationEntry = {
    key: String(entry.key).trim(),
    namespace: String(entry.namespace || 'common').trim(),
    sourceAr: sanitizeHtmlContent(String(entry.sourceAr || '')),
    sourceEn: sanitizeHtmlContent(String(entry.sourceEn || '')),
    translations: normalizedTranslations,
  };

  const idx = entries.findIndex((e) => e.key === cleanEntry.key);
  if (idx >= 0) {
    entries[idx] = cleanEntry;
  } else {
    entries.unshift(cleanEntry);
  }

  writeTranslationsRaw(entries);
  recordVersionSnapshot('translations', entries, actorEmail, `Upserted translation key: ${cleanEntry.key}`);
  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'translations',
    action: idx >= 0 ? 'edit' : 'create',
    targetId: cleanEntry.key,
    status: 'success',
  });

  return cleanEntry;
}

export function updateTranslationStatus(
  key: string,
  lang: string,
  status: TranslationEntry['translations'][string]['status'],
  text?: string,
  actorEmail = 'system'
): TranslationEntry | null {
  const entries = readTranslationsRaw();
  const idx = entries.findIndex((e) => e.key === key);
  if (idx === -1) return null;

  const entry = { ...entries[idx], translations: { ...(entries[idx].translations || {}) } };
  const existingLang = entry.translations[lang] || { text: '', status: 'missing' as const };
  entry.translations[lang] = {
    text: text !== undefined ? sanitizeHtmlContent(text) : existingLang.text,
    status,
    updatedAt: new Date().toISOString(),
  };

  entries[idx] = entry;
  writeTranslationsRaw(entries);
  recordVersionSnapshot(
    'translations',
    entries,
    actorEmail,
    `Translation ${key}[${lang}] -> ${status}`
  );
  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'translations',
    action: status === 'approved' ? 'approve' : status === 'published' ? 'publish' : 'edit',
    targetId: `${key}:${lang}`,
    newValue: { status, lang },
    status: 'success',
  });

  return entry;
}

export function getPublicTranslations(lang: string): Record<string, string> {
  const cleanLang = String(lang || 'ar').trim().toLowerCase();
  const entries = readTranslationsRaw();
  const out: Record<string, string> = {};

  for (const entry of entries) {
    const loc = entry.translations?.[cleanLang];
    if (!loc) continue;
    // Strictly exclude machine_draft and missing from public translations
    if (loc.status === 'machine_draft' || loc.status === 'missing') continue;
    if (loc.status === 'approved' || loc.status === 'published' || loc.status === 'reviewed') {
      if (loc.text) {
        out[entry.key] = loc.text;
      }
    }
  }
  return out;
}

// ============================================================================
// 10. PLATFORM CONFIG & FEATURE FLAGS (platform_config_store.json)
// ============================================================================

function createDefaultPlatformConfig(): PlatformConfigStore {
  return {
    featureFlags: {
      livePricesEnabled: true,
      chartAnalystEnabled: true,
      tradingSignalsEnabled: false,
      aiAssistantEnabled: false,
      autoSignalsPublicPublishing: false,
      newsroomAutoPublishEnabled: false,
      goldReportsAutoPublishEnabled: false,
      localAutoPublishEnabled: true,
      productionAutoPublishEnabled: false,
      academyEnabled: false,
      affiliateEnabled: false,
      downloadsEnabled: true,
      newsletterEnabled: true,
      androidMetaAdsEnabled: false,
      androidUnityAdsEnabled: false,
    },
    featureFlagAudit: {},
    maintenanceMode: {
      enabled: false,
      messageAr: 'المنصة في وضع الصيانة المجدولة وسنعود خلال دقائق.',
      messageEn: 'Platform is undergoing scheduled maintenance and will return shortly.',
    },
    defaultLanguage: 'ar',
    timezone: 'Africa/Cairo',
    displayLimits: {
      homepageNewsCount: 6,
      signalsPreviewCount: 6,
      cryptoCoinsLimit: 100,
      articlesPerPage: 18,
    },
    marketProviders: {
      primaryGold: 'goldapi',
      primaryCrypto: 'binance',
      fxProvider: 'open_er_api',
      allowMockFallback: false,
    },
    appDownloads: {
      windowsUrl: '',
      windowsEnabled: false,
      windowsVersion: '1.0.0',
      macUrl: '',
      macEnabled: false,
      macVersion: '1.0.0',
      androidUrl: 'https://play.google.com/store/apps/details?id=com.goldpulselive.live',
      androidEnabled: true,
      androidVersion: '1.0.1',
      iosUrl: 'https://apps.apple.com/app/gold-pulse-live-gold-price/id6845749095',
      iosEnabled: true,
      iosVersion: '1.0.0',
    },
    banners: [],
    adSlots: [],
    branding: {
      logoHorizontalUrl: '',
      logoIconUrl: '',
      updatedAt: '',
    },
    googleIntegrations: {
      ga4MeasurementId: '',
      gtmContainerId: '',
      gtmEnabled: false,
      gscVerificationToken: '',
      updatedAt: '',
    },
    notificationTemplates: [],
    updatedAt: new Date().toISOString(),
  };
}

export function getPlatformConfig(): PlatformConfigStore {
  const defaults = createDefaultPlatformConfig();
  const cfg = readJsonOrDefault<PlatformConfigStore>(
    PLATFORM_CONFIG_PATH,
    createDefaultPlatformConfig
  );
  const merged: PlatformConfigStore = {
    ...defaults,
    ...cfg,
    featureFlags: {
      ...defaults.featureFlags,
      ...(cfg?.featureFlags || {}),
      aiAssistantEnabled: cfg?.featureFlags?.aiAssistantEnabled === true,
    },
    featureFlagAudit: {
      ...(defaults.featureFlagAudit || {}),
      ...(cfg?.featureFlagAudit || {}),
    },
    marketProviders: {
      ...(cfg?.marketProviders || defaults.marketProviders),
      allowMockFallback: false,
    },
    branding: {
      ...(defaults.branding || { logoHorizontalUrl: '', logoIconUrl: '', updatedAt: '' }),
      ...(cfg?.branding || {}),
    },
    googleIntegrations: {
      ...(defaults.googleIntegrations || {
        ga4MeasurementId: '',
        gtmContainerId: '',
        gtmEnabled: false,
        gscVerificationToken: '',
        updatedAt: '',
      }),
      ...(cfg?.googleIntegrations || {}),
    },
  };
  if (
    cfg?.featureFlags &&
    (cfg.featureFlags.localAutoPublishEnabled === undefined ||
      cfg.featureFlags.productionAutoPublishEnabled === undefined)
  ) {
    try {
      atomicWriteJson(PLATFORM_CONFIG_PATH, merged);
    } catch {
      // Non-fatal if read-only fs
    }
  }
  return merged;
}

export function savePlatformConfig(
  updates: Partial<PlatformConfigStore>,
  actorEmail: string
): PlatformConfigStore {
  const current = getPlatformConfig();

  if (Array.isArray(updates.banners)) {
    for (const b of updates.banners) {
      const check = validateNavDestination(b.destination);
      if (!check.valid) {
        throw new Error(`Invalid banner destination (${b.destination}): ${check.reason}`);
      }
    }
  }

  if (Array.isArray(updates.adSlots)) {
    for (const s of updates.adSlots) {
      if (s.destination) {
        const check = validateNavDestination(s.destination);
        if (!check.valid) {
          throw new Error(`Invalid adSlot destination (${s.destination}): ${check.reason}`);
        }
      }
    }
  }

  const nowIso = new Date().toISOString();
  const nextFeatureFlags: Record<string, boolean> = {
    ...current.featureFlags,
    ...(updates.featureFlags || {}),
    aiAssistantEnabled:
      typeof updates.featureFlags?.aiAssistantEnabled === 'boolean'
        ? updates.featureFlags.aiAssistantEnabled
        : current.featureFlags?.aiAssistantEnabled === true,
  };
  const nextFeatureFlagAudit: Record<string, { value: boolean; updatedAt: string; updatedBy: string }> = {
    ...(current.featureFlagAudit || {}),
    ...(updates.featureFlagAudit || {}),
  };
  if (
    typeof updates.featureFlags?.aiAssistantEnabled === 'boolean' &&
    (updates.featureFlags.aiAssistantEnabled !== (current.featureFlags?.aiAssistantEnabled === true) ||
      !nextFeatureFlagAudit.aiAssistantEnabled)
  ) {
    nextFeatureFlagAudit.aiAssistantEnabled = {
      value: nextFeatureFlags.aiAssistantEnabled,
      updatedAt: nowIso,
      updatedBy: actorEmail,
    };
  }

  const next: PlatformConfigStore = {
    ...current,
    ...updates,
    featureFlags: nextFeatureFlags,
    featureFlagAudit: nextFeatureFlagAudit,
    maintenanceMode: {
      ...current.maintenanceMode,
      ...(updates.maintenanceMode || {}),
      messageAr: sanitizeHtmlContent(
        String(updates.maintenanceMode?.messageAr ?? current.maintenanceMode.messageAr)
      ),
      messageEn: sanitizeHtmlContent(
        String(updates.maintenanceMode?.messageEn ?? current.maintenanceMode.messageEn)
      ),
    },
    displayLimits: {
      ...current.displayLimits,
      ...(updates.displayLimits || {}),
    },
    marketProviders: {
      ...current.marketProviders,
      ...(updates.marketProviders || {}),
      allowMockFallback: false,
    },
    appDownloads: {
      ...current.appDownloads,
      ...(updates.appDownloads || {}),
    },
    banners: updates.banners ?? current.banners,
    adSlots: updates.adSlots ?? current.adSlots,
    branding: updates.branding
      ? {
          logoHorizontalUrl: String(
            updates.branding.logoHorizontalUrl ?? current.branding?.logoHorizontalUrl ?? ''
          ).trim(),
          logoIconUrl: String(
            updates.branding.logoIconUrl ?? current.branding?.logoIconUrl ?? ''
          ).trim(),
          updatedAt: new Date().toISOString(),
        }
      : current.branding,
    googleIntegrations: updates.googleIntegrations
      ? {
          ga4MeasurementId: String(
            updates.googleIntegrations.ga4MeasurementId ??
              current.googleIntegrations?.ga4MeasurementId ??
              ''
          ).trim(),
          gtmContainerId: String(
            updates.googleIntegrations.gtmContainerId ??
              current.googleIntegrations?.gtmContainerId ??
              ''
          ).trim(),
          gtmEnabled: Boolean(
            updates.googleIntegrations.gtmEnabled ?? current.googleIntegrations?.gtmEnabled ?? false
          ),
          gscVerificationToken: String(
            updates.googleIntegrations.gscVerificationToken ??
              current.googleIntegrations?.gscVerificationToken ??
              ''
          ).trim(),
          updatedAt: new Date().toISOString(),
        }
      : current.googleIntegrations,
    notificationTemplates: updates.notificationTemplates ?? current.notificationTemplates,
    updatedAt: new Date().toISOString(),
  };

  atomicWriteJson(PLATFORM_CONFIG_PATH, next);
  recordVersionSnapshot('system_config', next, actorEmail, 'Updated platform configuration');
  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'system_config',
    action: 'configure',
    targetId: 'platform_config',
    previousValue: {
      maintenanceMode: current.maintenanceMode,
      defaultLanguage: current.defaultLanguage,
      featureFlags: current.featureFlags,
    },
    newValue: {
      maintenanceMode: next.maintenanceMode,
      defaultLanguage: next.defaultLanguage,
      featureFlags: next.featureFlags,
    },
    status: 'success',
  });

  return next;
}

export interface AiAssistantFlagState {
  aiAssistantEnabled: boolean;
  updatedAt: string;
  updatedBy: string | null;
}

/**
 * Single Source of Truth for GoldPulse Live AI Assistant availability across Web & Android.
 * Reads directly from persistent `platform_config_store.json` (never build-time env vars).
 * Completely independent from GoldPulse Live Chart Analyst.
 */
export function getAiAssistantFlagState(): AiAssistantFlagState {
  const cfg = getPlatformConfig();
  const enabled = cfg.featureFlags?.aiAssistantEnabled === true;
  const meta = cfg.featureFlagAudit?.aiAssistantEnabled;
  return {
    aiAssistantEnabled: enabled,
    updatedAt: meta?.updatedAt || cfg.updatedAt || new Date().toISOString(),
    updatedBy: meta?.updatedBy || null,
  };
}

export function setAiAssistantEnabledFlag(
  enabled: boolean,
  actorEmail: string
): AiAssistantFlagState {
  const prev = getAiAssistantFlagState().aiAssistantEnabled;
  const nextVal = Boolean(enabled);
  const nowIso = new Date().toISOString();
  savePlatformConfig(
    {
      featureFlags: {
        aiAssistantEnabled: nextVal,
      },
      featureFlagAudit: {
        aiAssistantEnabled: {
          value: nextVal,
          updatedAt: nowIso,
          updatedBy: actorEmail,
        },
      },
    },
    actorEmail
  );
  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'system_config',
    action: 'toggle_ai_assistant',
    targetId: 'aiAssistantEnabled',
    previousValue: { aiAssistantEnabled: prev },
    newValue: { aiAssistantEnabled: nextVal },
    reason: `Unified remote flag aiAssistantEnabled changed ${prev} -> ${nextVal}`,
    status: 'success',
  });
  return {
    aiAssistantEnabled: nextVal,
    updatedAt: nowIso,
    updatedBy: actorEmail,
  };
}

export function getPublicRuntimeConfig() {
  const cfg = getPlatformConfig();
  const rawDownloads = cfg.appDownloads || createDefaultPlatformConfig().appDownloads;
  const isLegacyOrPlaceholder = (u: string) =>
    !u ||
    /com\.goldpulselive\.app/i.test(u) ||
    /com\.goldprice\.day\.app/i.test(u) ||
    /goldpulselive\.com/i.test(u) ||
    /id123456789/i.test(u);

  const normalizedAndroidUrl = isLegacyOrPlaceholder(String(rawDownloads.androidUrl || '').trim())
    ? 'https://play.google.com/store/apps/details?id=com.goldpulselive.live'
    : String(rawDownloads.androidUrl).trim();
  const normalizedWindowsUrl = isLegacyOrPlaceholder(String(rawDownloads.windowsUrl || '').trim())
    ? ''
    : String(rawDownloads.windowsUrl).trim();
  const normalizedMacUrl = isLegacyOrPlaceholder(String(rawDownloads.macUrl || '').trim())
    ? ''
    : String(rawDownloads.macUrl).trim();
  const normalizedIosUrl = isLegacyOrPlaceholder(String(rawDownloads.iosUrl || '').trim())
    ? 'https://apps.apple.com/app/gold-pulse-live-gold-price/id6845749095'
    : String(rawDownloads.iosUrl).trim();

  return {
    featureFlags: cfg.featureFlags,
    maintenanceMode: cfg.maintenanceMode,
    defaultLanguage: cfg.defaultLanguage,
    timezone: cfg.timezone,
    displayLimits: cfg.displayLimits,
    appDownloads: {
      ...rawDownloads,
      androidUrl: normalizedAndroidUrl,
      androidEnabled: rawDownloads.androidEnabled !== false,
      windowsUrl: normalizedWindowsUrl,
      windowsEnabled: Boolean(normalizedWindowsUrl) && rawDownloads.windowsEnabled === true,
      macUrl: normalizedMacUrl,
      macEnabled: Boolean(normalizedMacUrl) && rawDownloads.macEnabled === true,
      iosUrl: normalizedIosUrl,
      iosEnabled: rawDownloads.iosEnabled !== false && Boolean(normalizedIosUrl),
    },
    banners: (cfg.banners || []).filter((b) => b.active),
    adSlots: (cfg.adSlots || []).filter((s) => s.enabled),
    branding: cfg.branding || { logoHorizontalUrl: '', logoIconUrl: '', updatedAt: '' },
    googleIntegrations: {
      ga4MeasurementId: cfg.googleIntegrations?.ga4MeasurementId || '',
      gtmContainerId: cfg.googleIntegrations?.gtmContainerId || '',
      gtmEnabled: Boolean(cfg.googleIntegrations?.gtmEnabled),
    },
    updatedAt: cfg.updatedAt,
  };
}

const KNOWN_PLATFORM_ENV_KEYS: Array<{ key: string; category: string }> = [
  { key: 'JWT_SECRET', category: 'auth' },
  { key: 'OWNER_FIREBASE_UID', category: 'auth' },
  { key: 'OWNER_ADMIN_EMAIL', category: 'auth' },
  { key: 'FIREBASE_PROJECT_ID', category: 'auth' },
  { key: 'GOLD_API_KEY', category: 'market_data' },
  { key: 'METALPRICE_API_KEY', category: 'market_data' },
  { key: 'TWELVEDATA_API_KEY', category: 'market_data' },
  { key: 'FINNHUB_API_KEY', category: 'market_data' },
  { key: 'RESEND_API_KEY', category: 'email' },
  { key: 'SMTP_HOST', category: 'email' },
  { key: 'SMTP_PASS', category: 'email' },
  { key: 'KASHIER_ENVIRONMENT', category: 'payments' },
  { key: 'KASHIER_MERCHANT_ID', category: 'payments' },
  { key: 'KASHIER_API_KEY', category: 'payments' },
  { key: 'KASHIER_SECRET_KEY', category: 'payments' },
  { key: 'KASHIER_WEBHOOK_SECRET', category: 'payments' },
  { key: 'PAYPAL_ENVIRONMENT', category: 'payments' },
  { key: 'PAYPAL_CLIENT_ID', category: 'payments' },
  { key: 'PAYPAL_CLIENT_SECRET', category: 'payments' },
  { key: 'PAYPAL_WEBHOOK_ID', category: 'payments' },
  { key: 'STRIPE_SECRET_KEY', category: 'payments' },
  { key: 'VAPID_PUBLIC_KEY', category: 'notifications' },
  { key: 'VAPID_PRIVATE_KEY', category: 'notifications' },
  { key: 'VITE_GA_MEASUREMENT_ID', category: 'seo_analytics' },
  { key: 'VITE_FIREBASE_MEASUREMENT_ID', category: 'seo_analytics' },
  { key: 'GOOGLE_SITE_VERIFICATION', category: 'seo_analytics' },
  { key: 'GSC_SITE_URL', category: 'seo_analytics' },
  { key: 'GSC_SERVICE_ACCOUNT_JSON', category: 'seo_analytics' },
];

export function getMaskedSecretsStatus(): Array<{
  key: string;
  category: string;
  configured: boolean;
}> {
  return KNOWN_PLATFORM_ENV_KEYS.map((item) => ({
    key: item.key,
    category: item.category,
    configured: Boolean(process.env[item.key] && String(process.env[item.key]).trim().length > 0),
  }));
}

// ============================================================================
// 11. UNIFIED DOMAIN RESTORE FROM SNAPSHOT
// ============================================================================

export function restoreDomainFromSnapshot(
  snapshot: VersionSnapshot,
  actorEmail: string
): { success: boolean; domain: VersionSnapshot['domain']; restoredSnapshot: VersionSnapshot } {
  if (!snapshot || !snapshot.domain) {
    throw new Error('Invalid snapshot provided for restore');
  }

  let nextPayload: any;

  switch (snapshot.domain) {
    case 'cms': {
      const list = Array.isArray(snapshot.payload) ? snapshot.payload : [];
      writeCmsArticlesRaw(list);
      nextPayload = list;
      break;
    }
    case 'page_builder': {
      const pages = Array.isArray(snapshot.payload) ? snapshot.payload : [];
      const validated = pages.map((p: PageBuilderPage) => ({
        ...p,
        sections: (p.sections || []).map(validateAndSanitizeSection),
        updatedAt: new Date().toISOString(),
      }));
      atomicWriteJson(PAGE_BUILDER_PATH, validated);
      nextPayload = validated;
      break;
    }
    case 'design': {
      const restoredDesign = mergeAndValidateDesignTokens(
        createDefaultDesignTokens(),
        snapshot.payload as Partial<DesignTokensConfig>,
        actorEmail
      );
      atomicWriteJson(DESIGN_TOKENS_PATH, {
        draft: restoredDesign,
        live: restoredDesign,
      });
      nextPayload = restoredDesign;
      break;
    }
    case 'navigation': {
      const navPayload = (snapshot.payload || {}) as Partial<NavigationConfigStore>;
      nextPayload = buildValidatedNavigationConfig(navPayload, createDefaultNavigationConfig());
      atomicWriteJson(NAVIGATION_PATH, nextPayload);
      break;
    }
    case 'seo': {
      const seoPayload = snapshot.payload as SeoOverridesStore;
      atomicWriteJson(SEO_OVERRIDES_PATH, seoPayload);
      nextPayload = seoPayload;
      break;
    }
    case 'translations': {
      const trList = Array.isArray(snapshot.payload) ? snapshot.payload : [];
      writeTranslationsRaw(trList);
      nextPayload = trList;
      break;
    }
    case 'system_config': {
      const cfgPayload = {
        ...createDefaultPlatformConfig(),
        ...(snapshot.payload || {}),
        marketProviders: {
          ...(snapshot.payload?.marketProviders || createDefaultPlatformConfig().marketProviders),
          allowMockFallback: false,
        },
        updatedAt: new Date().toISOString(),
      };
      atomicWriteJson(PLATFORM_CONFIG_PATH, cfgPayload);
      nextPayload = cfgPayload;
      break;
    }
    default:
      throw new Error(`Unsupported version restore domain: ${String(snapshot.domain)}`);
  }

  const restoredSnapshot = recordVersionSnapshot(
    snapshot.domain,
    nextPayload,
    actorEmail,
    `Restored ${snapshot.domain} from v${snapshot.versionNumber}`
  );

  appendAuditLog({
    actorId: actorEmail,
    actorEmail,
    actorRole: 'Admin',
    module: 'backup_restore',
    action: 'restore',
    targetId: snapshot.id,
    newValue: { domain: snapshot.domain, restoredFromVersion: snapshot.versionNumber },
    status: 'success',
  });

  return {
    success: true,
    domain: snapshot.domain,
    restoredSnapshot,
  };
}
