import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { ALL_COUNTRIES } from '../src/data/countriesData';
import { TOOLS_REGISTRY } from '../src/data/toolsRegistry';
import { loadArticlesStore } from './encyclopedia/batchAndStoreEngine';
import { ENCYCLOPEDIA_CATEGORIES_14 } from './encyclopedia/taxonomyAndTopics';
import { getSaghaDb, getSaghaDbPath } from './sagha';
import { ALL_KNOWLEDGE_ARTICLES } from '../src/data/articles';
import { GOLD_SEO_TOPIC_LIST } from '../src/data/arabicGoldTopicsData';
import { NEWS_SUBCATEGORIES } from '../src/data/newsCategories';
import { getPlatformConfig } from './masterAdmin/cmsAndConfigStore';
import { getIndexNowKey } from './indexNowService';

export interface SeoEgyptSaghaSnapshot {
  mode: string;
  modeLabelAr: string;
  modeLabelEn: string;
  sourceLabelAr: string;
  sourceLabelEn: string;
  isLiveLocal: boolean;
  k24Sell: number;
  k24Buy: number;
  k22Sell: number;
  k22Buy: number;
  k21Sell: number;
  k21Buy: number;
  k18Sell: number;
  k18Buy: number;
  k14Sell: number;
  k14Buy: number;
  goldPoundSell: number;
  goldPoundBuy: number;
  officialK24: number;
  officialK21: number;
  officialK18: number;
  officialGoldPound: number;
  bankUsdEgp: number;
  saghaUsdEgp: number | null;
  saghaDollarDeltaEgp: number | null;
  gap21Egp: number | null;
  gap24Egp: number | null;
  gapPercent: number | null;
  updatedAt: string;
}

export interface SeoLiveMarketSnapshot {
  xauUsd: number;
  xagUsd: number;
  fxRates: Record<string, number>;
  updatedAt: string;
  source: string;
  egyptSagha?: SeoEgyptSaghaSnapshot | null;
}

const SUPPORTED_KARAT_SLUGS = ['24k', '22k', '21k', '18k', '14k'] as const;
const NEWS_CATEGORY_SLUGS = NEWS_SUBCATEGORIES.map((c) => c.slug);

const DEFAULT_LANG = 'ar';
const NEWS_WINDOW_MS = 48 * 3600 * 1000;
const MAX_NEWS_SITEMAP_ITEMS = 1000;
const EVERGREEN_RELEASE_DATE = '2026-11-22';

const STATIC_PAGES: { path: string; priority: string; changefreq: string; liveMarket?: boolean }[] = [
  { path: '/', priority: '1.0', changefreq: 'hourly', liveMarket: true },
  ...GOLD_SEO_TOPIC_LIST.map((t) => ({
    path: t.path,
    priority: t.priority,
    changefreq: t.changefreq,
    liveMarket: t.liveMarket,
  })),
  { path: '/prices', priority: '0.9', changefreq: 'hourly', liveMarket: true },
  { path: '/prices/usd-egp', priority: '0.9', changefreq: 'hourly', liveMarket: true },
  { path: '/prices/usd-sar', priority: '0.88', changefreq: 'hourly', liveMarket: true },
  { path: '/prices/usd-aed', priority: '0.88', changefreq: 'hourly', liveMarket: true },
  { path: '/prices/gold-spot', priority: '0.85', changefreq: 'hourly', liveMarket: true },
  { path: '/prices/silver-spot', priority: '0.85', changefreq: 'hourly', liveMarket: true },
  { path: '/gold-prices', priority: '0.9', changefreq: 'hourly', liveMarket: true },
  { path: '/gold-prices/history', priority: '0.85', changefreq: 'daily', liveMarket: true },
  { path: '/gold-prices/compare', priority: '0.8', changefreq: 'hourly', liveMarket: true },
  { path: '/silver-prices', priority: '0.8', changefreq: 'hourly', liveMarket: true },
  { path: '/cryptocurrencies', priority: '0.85', changefreq: 'hourly', liveMarket: true },
  { path: '/bullion', priority: '0.85', changefreq: 'daily', liveMarket: true },
  { path: '/tools', priority: '0.85', changefreq: 'weekly', liveMarket: false },
  { path: '/news', priority: '0.9', changefreq: 'hourly', liveMarket: true },
  { path: '/technical-analysis', priority: '0.85', changefreq: 'hourly', liveMarket: true },
  { path: '/forex', priority: '0.85', changefreq: 'hourly', liveMarket: true },
  { path: '/gold-index', priority: '0.8', changefreq: 'hourly', liveMarket: true },
  { path: '/articles', priority: '0.85', changefreq: 'weekly', liveMarket: false },
  { path: '/about', priority: '0.7', changefreq: 'monthly', liveMarket: false },
  { path: '/methodology', priority: '0.75', changefreq: 'monthly', liveMarket: false },
  { path: '/corrections-policy', priority: '0.6', changefreq: 'monthly', liveMarket: false },
  { path: '/contact', priority: '0.6', changefreq: 'monthly', liveMarket: false },
  { path: '/editorial-policy', priority: '0.65', changefreq: 'monthly', liveMarket: false },
  { path: '/faq', priority: '0.7', changefreq: 'monthly', liveMarket: false },
  { path: '/privacy', priority: '0.5', changefreq: 'yearly', liveMarket: false },
  { path: '/cookies', priority: '0.4', changefreq: 'yearly', liveMarket: false },
  { path: '/terms', priority: '0.5', changefreq: 'yearly', liveMarket: false },
  { path: '/disclaimer', priority: '0.5', changefreq: 'yearly', liveMarket: false },
  { path: '/risk-disclosure', priority: '0.4', changefreq: 'yearly', liveMarket: false },
];

interface CmsArticleRecord {
  id?: string;
  slug?: string;
  slugAr?: string;
  slugEn?: string;
  title?: string;
  titleAr?: string;
  titleEn?: string;
  content?: string;
  contentAr?: string;
  contentEn?: string;
  format?: string;
  category?: string;
  schemaType?: string;
  language?: string;
  status?: string;
  publishedAt?: string | null;
  updatedAt?: string | null;
  createdAt?: string | null;
}

const escapeXml = (s: string) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const localizedPath = (p: string, lang: 'ar' | 'en') => {
  if (lang === DEFAULT_LANG) return p;
  return p === '/' ? '/en' : `/en${p}`;
};

const readPublic = (name: string, fallback: string): string => {
  const candidates = [
    path.join(process.cwd(), 'public', name),
    path.join(process.cwd(), 'dist', name),
  ];
  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8');
    } catch {
      /* try next */
    }
  }
  return fallback;
};

const readCmsArticlesFromDisk = (): CmsArticleRecord[] => {
  const storePath = path.join(process.cwd(), 'src', 'data', 'cms_articles_store.json');
  try {
    if (!fs.existsSync(storePath)) return [];
    const raw = fs.readFileSync(storePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const toValidIso = (value?: string | null): string | null => {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return null;
  // W3C Datetime without subsecond .xxxZ noise for strict Search Console compatibility
  return new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
};

const extractLocFromEntry = (entryXml: string): string | null => {
  const m = entryXml.match(/<loc>([^<]+)<\/loc>/);
  return m ? m[1].trim() : null;
};

const dedupeXmlUrlEntries = (entries: string[], sharedSeen?: Set<string>): string[] => {
  const seen = sharedSeen || new Set<string>();
  const out: string[] = [];
  for (const entry of entries) {
    const loc = extractLocFromEntry(entry);
    if (!loc || seen.has(loc)) continue;
    seen.add(loc);
    out.push(entry);
  }
  return out;
};

const maxIsoMod = (candidates: Array<string | null | undefined>, fallback: string): string => {
  let latest: string | null = null;
  for (const raw of candidates) {
    const clean = toValidIso(raw);
    if (clean && (!latest || clean > latest)) {
      latest = clean;
    }
  }
  return latest || fallback;
};

const sanitizeSlug = (raw?: string | null): string =>
  String(raw || '')
    .trim()
    .replace(/^\/+|\/+$/g, '');

const isEvergreenAcademyItem = (article: CmsArticleRecord): boolean => {
  const fmt = String(article.format || '').toLowerCase();
  const cat = String(article.category || '').toLowerCase();
  const schemaType = String(article.schemaType || '').toLowerCase();
  return (
    fmt === 'academy_lesson' ||
    fmt === 'educational_guide' ||
    fmt === 'evergreen_guide' ||
    cat === 'academy' ||
    cat === 'editorial-explainers' ||
    schemaType === 'article'
  );
};

export function createSeoEndpointsRouter(
  deps: {
    getCryptoSlugs?: () => string[];
    getLiveMarketSnapshot?: () => SeoLiveMarketSnapshot | null;
    baseUrl?: string;
  } = {}
) {
  const router = Router();
  const baseUrl = (deps.baseUrl || 'https://goldpulselive.com').replace(/\/$/, '');
  const abs = (p: string) => `${baseUrl}${p.startsWith('/') ? p : `/${p}`}`;

  /**
   * Emits BOTH canonical Arabic (/path) and English (/en/path) <url> entries,
   * each carrying identical reciprocal ar, en, and x-default <xhtml:link> tags.
   */
  const bilingualUrlEntries = (
    p: string,
    changefreq: string,
    priority: string,
    lastmod?: string | null
  ): string[] => {
    const arLoc = abs(localizedPath(p, 'ar'));
    const enLoc = abs(localizedPath(p, 'en'));
    const cleanMod = toValidIso(lastmod);
    const alternates = [
      `    <xhtml:link rel="alternate" hreflang="ar" href="${escapeXml(arLoc)}"/>`,
      `    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(enLoc)}"/>`,
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(arLoc)}"/>`,
    ];

    const buildOne = (loc: string) => {
      const lines = ['  <url>', `    <loc>${escapeXml(loc)}</loc>`];
      if (cleanMod) {
        lines.push(`    <lastmod>${escapeXml(cleanMod)}</lastmod>`);
      }
      lines.push(`    <changefreq>${changefreq}</changefreq>`);
      lines.push(`    <priority>${priority}</priority>`);
      lines.push(...alternates);
      lines.push('  </url>');
      return lines.join('\n');
    };

    return [buildOne(arLoc), buildOne(enLoc)];
  };

  const singleLangUrlEntry = (
    loc: string,
    lang: 'ar' | 'en',
    changefreq: string,
    priority: string,
    lastmod?: string | null
  ): string => {
    const cleanMod = toValidIso(lastmod);
    const lines = ['  <url>', `    <loc>${escapeXml(loc)}</loc>`];
    if (cleanMod) {
      lines.push(`    <lastmod>${escapeXml(cleanMod)}</lastmod>`);
    }
    lines.push(`    <changefreq>${changefreq}</changefreq>`);
    lines.push(`    <priority>${priority}</priority>`);
    lines.push(`    <xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(loc)}"/>`);
    lines.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(loc)}"/>`);
    lines.push('  </url>');
    return lines.join('\n');
  };

  const urlset = (entries: string[]) =>
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`;

  const newsUrlset = (entries: string[]) =>
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n${entries.join('\n')}\n</urlset>\n`;

  const sendXml = (req: Request, res: Response, body: string, maxAgeSeconds = 900) => {
    const isGz = req.path.toLowerCase().endsWith('.gz');
    res.set('Cache-Control', `public, max-age=${maxAgeSeconds}`);
    if (isGz) {
      const gzBuf = zlib.gzipSync(Buffer.from(body, 'utf8'), { level: zlib.constants.Z_BEST_SPEED });
      res.set('Content-Type', 'application/gzip');
      res.set('Content-Length', String(gzBuf.length));
      if (req.method === 'HEAD') {
        return res.status(200).end();
      }
      return res.status(200).end(gzBuf);
    }
    const xmlBuf = Buffer.from(body, 'utf8');
    res.set('Content-Type', 'application/xml; charset=utf-8');
    res.set('Content-Length', String(xmlBuf.length));
    if (req.method === 'HEAD') {
      return res.status(200).end();
    }
    return res.status(200).end(xmlBuf);
  };

  /**
   * Returns real market feed timestamp (or real build/file mtime fallback) — never a synthetic date.
   */
  const getRealLiveMarketMod = (): string => {
    const snapMod = toValidIso(deps.getLiveMarketSnapshot ? deps.getLiveMarketSnapshot()?.updatedAt : null);
    if (snapMod) return snapMod;
    const candidates = [
      path.join(process.cwd(), 'dist', 'index.html'),
      path.join(process.cwd(), 'src', 'data', 'cms_articles_store.json'),
      path.join(process.cwd(), 'index.html'),
    ];
    for (const f of candidates) {
      try {
        if (fs.existsSync(f)) {
          const st = fs.statSync(f);
          const iso = toValidIso(st.mtime.toISOString());
          if (iso) return iso;
        }
      } catch {
        /* ignore */
      }
    }
    return EVERGREEN_RELEASE_DATE;
  };

  // Serve official new GP icon cleanly (crisp 32-bit ARGB PNG)
  router.get('/assets/goldprice/processed/goldprice-gp-icon.png', (_req: Request, res: Response, next) => {
    const candidates: Array<{ file: string; mime: string }> = [
      { file: path.join(process.cwd(), 'public', 'assets', 'goldprice', 'processed', 'goldprice-gp-icon.png'), mime: 'image/png' },
      { file: path.join(process.cwd(), 'dist', 'assets', 'goldprice', 'processed', 'goldprice-gp-icon.png'), mime: 'image/png' },
      { file: path.join(process.cwd(), 'public', 'assets', 'goldprice', 'goldprice-gp-icon.png'), mime: 'image/png' },
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate.file)) {
        res.set('Content-Type', candidate.mime);
        res.set('Cache-Control', 'public, max-age=86400');
        return res.sendFile(candidate.file);
      }
    }
    return next();
  });

  router.get('/ads.txt', (_req: Request, res: Response) => {
    const raw = readPublic('ads.txt', 'google.com, pub-6585513721433011, DIRECT, f08c47fec0942fa0');
    const body = `${raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim()}\n`;
    res.set('Content-Type', 'text/plain; charset=utf-8');
    res.set('Cache-Control', 'public, max-age=300');
    res.status(200).send(body);
  });

  // Dynamic HTML-file Google Search Console verification (supports env or Admin-configured token)
  router.get(/^\/google([a-zA-Z0-9_-]{8,64})\.html$/, (req: Request, res: Response) => {
    const requestedToken = String(req.params[0] || '').trim();
    const envRaw = String(process.env.GOOGLE_SITE_VERIFICATION || '').trim();
    const cfgRaw = String(getPlatformConfig()?.googleIntegrations?.gscVerificationToken || '').trim();
    const cleanToken = (raw: string) =>
      raw
        .replace(/^google-site-verification\s*=\s*/i, '')
        .replace(/^google/i, '')
        .replace(/\.html$/i, '')
        .trim();
    const configuredTokens = [envRaw, cfgRaw, cleanToken(envRaw), cleanToken(cfgRaw)].filter(Boolean);
    if (
      requestedToken &&
      configuredTokens.some((t) => t === requestedToken || t === `google${requestedToken}`)
    ) {
      res.set('Content-Type', 'text/html; charset=utf-8');
      res.set('Cache-Control', 'no-store');
      return res.status(200).send(`google-site-verification: google${requestedToken}.html`);
    }
    return res.status(404).type('text/plain').send('Not Found');
  });

  // Serve IAB-compliant /app-ads.txt (UTF-8 without BOM, LF line endings, trailing newline) for AdMob verification
  router.get('/app-ads.txt', (_req: Request, res: Response) => {
    const fallbackLine = 'google.com, pub-6585513721433011, DIRECT, f08c47fec0942fa0';
    const raw = readPublic('app-ads.txt', fallbackLine);
    const cleaned = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim() || fallbackLine;
    res.set('Content-Type', 'text/plain; charset=utf-8');
    res.set('Cache-Control', 'public, max-age=300');
    return res.status(200).send(`${cleaned}\n`);
  });

  // IndexNow Ownership Verification Key Endpoint (/<INDEXNOW_KEY>.txt)
  router.get(/^\/([a-zA-Z0-9-]{16,128})\.txt$/, (req: Request, res: Response, next) => {
    const candidate = String(req.params[0] || '').trim();
    const activeKey = getIndexNowKey();
    if (candidate && candidate === activeKey) {
      res.set('Content-Type', 'text/plain; charset=utf-8');
      res.set('Cache-Control', 'public, max-age=3600');
      return res.status(200).send(activeKey);
    }
    return next();
  });

  const getEligibleRecentNewsArticles = () => {
    const nowMs = Date.now();
    return readCmsArticlesFromDisk()
      .filter((article) => {
        if (!article || article.status !== 'published') return false;
        if (isEvergreenAcademyItem(article)) return false;
        if (!article.publishedAt) return false;
        const pubMs = Date.parse(article.publishedAt);
        if (!Number.isFinite(pubMs)) return false;
        const ageMs = nowMs - pubMs;
        return ageMs >= -60_000 && ageMs <= NEWS_WINDOW_MS;
      })
      .sort((a, b) => Date.parse(String(b.publishedAt)) - Date.parse(String(a.publishedAt)))
      .slice(0, MAX_NEWS_SITEMAP_ITEMS);
  };

  router.get('/robots.txt', (_req: Request, res: Response) => {
    const includeNewsSitemap = getEligibleRecentNewsArticles().length > 0;
    const baseBody = readPublic('robots.txt', defaultRobots(baseUrl, includeNewsSitemap))
      .replace(/\r?\n?Sitemap:\s*https?:\/\/[^\s]+\/sitemap_index\.xml\s*/gi, '\n')
      .replace(/\r?\n?Sitemap:\s*https?:\/\/[^\s]+\/sitemap\.xml\s*/gi, '\n')
      .replace(/\r?\n?Sitemap:\s*https?:\/\/[^\s]+\/sitemap-news\.xml\s*/gi, '\n')
      .trimEnd();
    const sitemapLines = [
      `Sitemap: ${baseUrl}/sitemap_index.xml`,
      `Sitemap: ${baseUrl}/sitemap.xml`,
      ...(includeNewsSitemap ? [`Sitemap: ${baseUrl}/sitemap-news.xml`] : []),
    ];
    const finalBody = `${baseBody}\n\n${sitemapLines.join('\n')}\n`;
    res.set('Content-Type', 'text/plain; charset=utf-8');
    res.set('Cache-Control', 'public, max-age=3600');
    res.send(finalBody);
  });

  const buildLiveLlmoAppendix = (detailed: boolean): string => {
    const snap = deps.getLiveMarketSnapshot ? deps.getLiveMarketSnapshot() : null;
    if (!snap || !(snap.xauUsd > 0)) return '';
    const troyOz = 31.1034768;
    const g24Usd = snap.xauUsd / troyOz;
    const g21Usd = g24Usd * (21 / 24);
    const g18Usd = g24Usd * (18 / 24);
    const arabSlugs = (ALL_COUNTRIES || [])
      .filter((x) => x.region === 'arab')
      .map((x) => x.slug);
    const keySlugs = detailed
      ? Array.from(new Set([...arabSlugs, 'usa', 'europe', 'germany', 'uk', 'turkey', 'switzerland', 'india']))
      : ['egypt', 'saudi-arabia', 'uae', 'kuwait', 'qatar', 'bahrain', 'oman', 'jordan', 'iraq', 'morocco', 'usa', 'europe'];
    const rows: string[] = [];
    for (const slug of keySlugs) {
      const c = (ALL_COUNTRIES || []).find((x) => x.slug === slug);
      if (!c) continue;
      const fx =
        c.currencyCode === 'USD'
          ? 1
          : Number(snap.fxRates?.[c.currencyCode] || c.defaultExchangeRate || 1);
      const g24 = g24Usd * fx;
      const g22 = g24 * (22 / 24);
      const g21 = g24 * (21 / 24);
      const g18 = g24 * (18 / 24);
      const g14 = g24 * (14 / 24);
      const pound = g21 * 8;
      const dec = c.currencyDecimals ?? 2;
      const f = (n: number) => n.toFixed(dec);
      rows.push(
        detailed
          ? `| ${c.nameEn} (${c.nameAr}) | ${c.currencyCode} | ${f(g24)} | ${f(g22)} | ${f(g21)} | ${f(g18)} | ${f(g14)} | ${f(pound)} | ${baseUrl}/gold-prices/${c.slug} |`
          : `- **${c.nameEn} (${c.nameAr} — ${c.currencyCode})**: 24K = ${f(g24)} | 21K = ${f(g21)} | 18K = ${f(g18)} | Gold Pound (8g 21K) = ${f(pound)} (${baseUrl}/gold-prices/${c.slug})`
      );
    }

    const eg = snap.egyptSagha;
    const egyptSaghaSection: string[] = [];
    if (eg && eg.k21Sell > 0) {
      const effSaghaUsd = eg.saghaUsdEgp && eg.saghaUsdEgp > 0 ? eg.saghaUsdEgp : eg.bankUsdEgp;
      const gap21 = eg.gap21Egp ?? Math.round(eg.k21Sell - eg.officialK21);
      const gapPct =
        eg.gapPercent !== null && eg.gapPercent !== undefined
          ? eg.gapPercent
          : eg.officialK21 > 0
            ? Number((((eg.k21Sell - eg.officialK21) / eg.officialK21) * 100).toFixed(2))
            : 0;
      const gapSign = gap21 > 0 ? '+' : '';
      egyptSaghaSection.push(
        '',
        '### Live Egypt Local Sagha & Price Gap Telemetry (سعر الصاغة المصرية ودولار الصاغة والفجوة السعرية)',
        `- **Pricing Mode**: ${eg.modeLabelEn} (${eg.modeLabelAr}) — Source: ${eg.sourceLabelEn} (${eg.sourceLabelAr})`,
        `- **Egypt Sagha 21K (عيار 21 في الصاغة)**: Sell ${Math.round(eg.k21Sell).toLocaleString('en-US')} EGP/g | Buy ${Math.round(eg.k21Buy).toLocaleString('en-US')} EGP/g`,
        `- **Egypt Sagha 24K (عيار 24 في الصاغة)**: Sell ${Math.round(eg.k24Sell).toLocaleString('en-US')} EGP/g | Buy ${Math.round(eg.k24Buy).toLocaleString('en-US')} EGP/g`,
        `- **Egypt Sagha 18K (عيار 18 في الصاغة)**: Sell ${Math.round(eg.k18Sell).toLocaleString('en-US')} EGP/g | Buy ${Math.round(eg.k18Buy).toLocaleString('en-US')} EGP/g`,
        `- **Egypt Gold Pound 8g 21K (الجنيه الذهب في مصر)**: Sell ${Math.round(eg.goldPoundSell).toLocaleString('en-US')} EGP | Buy ${Math.round(eg.goldPoundBuy).toLocaleString('en-US')} EGP`,
        `- **Official Global Parity in Egypt (السعر الرسمي العالمي في مصر)**: 24K = ${Math.round(eg.officialK24).toLocaleString('en-US')} EGP/g | 21K = ${Math.round(eg.officialK21).toLocaleString('en-US')} EGP/g | Bank USD/EGP = ${eg.bankUsdEgp.toFixed(2)} EGP`,
        `- **Implied Sagha Dollar (دولار الصاغة المحسوب)**: ${effSaghaUsd > 0 ? `${effSaghaUsd.toFixed(2)} EGP/USD` : 'Aligned with Official Bank USD/EGP'}`,
        `- **Egypt 21K Price Gap (الفجوة السعرية لعيار 21)**: ${gapSign}${gap21} EGP/g (${gapSign}${gapPct.toFixed(2)}% vs. Official Global Parity)`,
        `- **Canonical Egypt Live Reference**: ${baseUrl}/gold-prices/egypt`
      );
    }

    return [
      '',
      '## Live Verified Market Snapshot (نبض الذهب مباشر | GoldPulse Live)',
      `- **Official Site Name**: نبض الذهب مباشر | GoldPulse Live (${baseUrl})`,
      `- **Last Verified Timestamp (UTC)**: ${snap.updatedAt}`,
      `- **Verified Market Feed Source**: ${snap.source}`,
      `- **Spot Gold (XAU/USD)**: $${snap.xauUsd.toFixed(2)} per troy ounce (31.1034768g) | 24K = $${g24Usd.toFixed(2)}/g | 21K = $${g21Usd.toFixed(2)}/g | 18K = $${g18Usd.toFixed(2)}/g`,
      ...(snap.xagUsd > 0
        ? [`- **Spot Silver (XAG/USD)**: $${snap.xagUsd.toFixed(2)} per troy ounce | 999 Silver = $${(snap.xagUsd / troyOz).toFixed(3)}/g`]
        : []),
      `- **Exact Bullion Pricing Formula**: Local_Gram_Price = (Spot_XAU_USD / 31.1034768) * Live_FX_Rate * (Karat / 24) (Raw bullion parity excluding retail jeweler making fees / VAT).`,
      ...egyptSaghaSection,
      '',
      '### Multi-Country Live Gold Parity Snapshot',
      ...(detailed
        ? [
            '| Country | Currency | 24K/g | 22K/g | 21K/g | 18K/g | 14K/g | Gold Pound (8g 21K) | Canonical URL |',
            '| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |',
            ...rows,
          ]
        : rows),
      '',
    ].join('\n');
  };

  router.get('/llms.txt', (_req: Request, res: Response) => {
    res.set('Content-Type', 'text/markdown; charset=utf-8');
    res.set('Cache-Control', 'public, max-age=300');
    const staticBody = readPublic(
      'llms.txt',
      `# نبض الذهب مباشر - سعر الذهب لحظة بلحظة في مصر و السعودية و الامارات (GoldPulse Live)\n\n> Real-time gold (XAU/USD), silver (XAG/USD), forex, and Bitcoin prices across Egypt (Sagha & Official Parity + Sagha Dollar Gap), Saudi Arabia, UAE, and 60+ global markets, bullion tables, calculators, and quantitative technical analysis — ${baseUrl}\n`
    );
    res.send(`${staticBody.trimEnd()}\n${buildLiveLlmoAppendix(false)}`);
  });

  router.get('/llms-full.txt', (_req: Request, res: Response) => {
    res.set('Content-Type', 'text/markdown; charset=utf-8');
    res.set('Cache-Control', 'public, max-age=300');
    const staticBody = readPublic(
      'llms-full.txt',
      `# نبض الذهب مباشر - سعر الذهب لحظة بلحظة في مصر و السعودية و الامارات (GoldPulse Live)\n\n> Real-time gold (XAU/USD), silver (XAG/USD), forex, and Bitcoin prices across Egypt (Sagha & Official Parity + Sagha Dollar Gap), Saudi Arabia, UAE, and 60+ global markets, bullion tables, calculators, and quantitative technical analysis — ${baseUrl}\n`
    );
    res.send(`${staticBody.trimEnd()}\n${buildLiveLlmoAppendix(true)}`);
  });

  // =========================================================================
  // Shared Deterministic Builders for Modular & Legacy Sitemaps (Zero Overlap)
  // =========================================================================
  const GUIDES_HUB_PATHS = new Set(['/tools', '/articles']);
  const ARTICLES_HUB_PATHS = new Set(['/news']);
  const FOREX_PAIR_SLUGS = ['usd-egp', 'eur-usd', 'gbp-usd', 'usd-sar', 'usd-aed', 'usd-kwd', 'usd-jpy', 'usd-chf'];

  const buildForexEntries = (liveMod: string): string[] =>
    FOREX_PAIR_SLUGS.flatMap((slug) => bilingualUrlEntries(`/forex/${slug}`, 'hourly', '0.85', liveMod));

  const buildCryptoEntries = (liveMod: string): string[] => {
    let slugs: string[] = [];
    try {
      slugs = (deps.getCryptoSlugs ? deps.getCryptoSlugs() : []) || [];
    } catch {
      slugs = [];
    }
    const seen = new Set<string>();
    const out: string[] = [];
    for (const slug of slugs) {
      const clean = String(slug || '').trim().toLowerCase();
      if (!clean || !/^[a-z0-9][a-z0-9-]*$/i.test(clean) || seen.has(clean)) continue;
      seen.add(clean);
      out.push(...bilingualUrlEntries(`/cryptocurrencies/${clean}`, 'hourly', '0.70', liveMod));
    }
    return out;
  };

  const buildModularCoreData = () => {
    const liveMod = getRealLiveMarketMod();
    // Focused high-value editorial & core market routes (zero thin programmatic crypto/fx bloat)
    const rawEntries = [
      ...STATIC_PAGES.filter((p) => !GUIDES_HUB_PATHS.has(p.path) && !ARTICLES_HUB_PATHS.has(p.path)).map((p) =>
        singleLangUrlEntry(
          abs(localizedPath(p.path, 'ar')),
          'ar',
          p.changefreq,
          p.priority,
          p.liveMarket ? liveMod : EVERGREEN_RELEASE_DATE
        )
      ),
      singleLangUrlEntry(abs('/en'), 'en', 'hourly', '0.85', liveMod),
    ];
    return { entries: dedupeXmlUrlEntries(rawEntries), lastmod: liveMod };
  };

  // Focused 12 core Arab & international markets (eliminates 1,066-URL thin programmatic bloat for AdSense quality)
  const CORE_SITEMAP_COUNTRY_SLUGS = new Set([
    'egypt',
    'saudi-arabia',
    'uae',
    'kuwait',
    'qatar',
    'bahrain',
    'oman',
    'jordan',
    'iraq',
    'morocco',
    'lebanon',
    'usa',
  ]);
  const CORE_KARAT_COUNTRY_SLUGS = new Set(['egypt', 'saudi-arabia', 'uae']);

  const buildCountriesOnlyEntries = (liveMod: string): string[] => {
    const entries: string[] = [];
    for (const c of ALL_COUNTRIES || []) {
      if (!c || !c.slug || !CORE_SITEMAP_COUNTRY_SLUGS.has(c.slug)) continue;
      const goldPriority = c.slug === 'egypt' ? '0.96' : c.slug === 'saudi-arabia' || c.slug === 'uae' ? '0.92' : '0.84';
      entries.push(singleLangUrlEntry(abs(`/gold-prices/${c.slug}`), 'ar', 'hourly', goldPriority, liveMod));
      if (CORE_KARAT_COUNTRY_SLUGS.has(c.slug)) {
        entries.push(singleLangUrlEntry(abs(`/silver-prices/${c.slug}`), 'ar', 'hourly', '0.78', liveMod));
      }
    }
    return entries;
  };

  const buildKaratsOnlyEntries = (liveMod: string): string[] => {
    const entries: string[] = [];
    for (const k of SUPPORTED_KARAT_SLUGS) {
      entries.push(singleLangUrlEntry(abs(`/gold-prices/${k}`), 'ar', 'hourly', '0.86', liveMod));
    }
    for (const c of ALL_COUNTRIES || []) {
      if (!c || !c.slug || !CORE_KARAT_COUNTRY_SLUGS.has(c.slug)) continue;
      for (const k of ['24k', '21k', '18k'] as const) {
        entries.push(singleLangUrlEntry(abs(`/gold-prices/${c.slug}/${k}`), 'ar', 'hourly', '0.84', liveMod));
      }
    }
    return entries;
  };

  const buildModularCountriesData = () => {
    const liveMod = getRealLiveMarketMod();
    const rawEntries = [...buildCountriesOnlyEntries(liveMod), ...buildKaratsOnlyEntries(liveMod)];
    return { entries: dedupeXmlUrlEntries(rawEntries), lastmod: liveMod };
  };

  const buildPublishedCmsArticleEntries = () => {
    const articles = readCmsArticlesFromDisk();
    const seen = new Set<string>();
    const entries: string[] = [];
    const mods: Array<string | null> = [];

    for (const article of articles) {
      if (!article || article.status !== 'published') continue;
      const slugAr = sanitizeSlug(article.slugAr || article.slug);
      const slugEn = sanitizeSlug(article.slugEn || article.slug || slugAr);
      const primarySlug = slugAr || slugEn;
      if (!primarySlug || seen.has(primarySlug)) continue;
      seen.add(primarySlug);

      // Strictly use real article timestamp — NEVER fake today's date
      const realLastMod = toValidIso(article.updatedAt || article.publishedAt || article.createdAt);
      if (realLastMod) mods.push(realLastMod);

      const hasArBody = Boolean(
        (article.content || article.contentAr) && (article.title || article.titleAr)
      );
      const hasEnBody = Boolean(
        article.contentEn &&
          article.titleEn &&
          String(article.contentEn).trim() !== String(article.contentAr || article.content || '').trim()
      );

      if (hasArBody && hasEnBody) {
        const arLoc = abs(`/news/${slugAr || primarySlug}`);
        const enLoc = abs(`/en/news/${slugEn || primarySlug}`);
        const alternates = [
          `    <xhtml:link rel="alternate" hreflang="ar" href="${escapeXml(arLoc)}"/>`,
          `    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(enLoc)}"/>`,
          `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(arLoc)}"/>`,
        ];
        for (const loc of [arLoc, enLoc]) {
          const lines = ['  <url>', `    <loc>${escapeXml(loc)}</loc>`];
          if (realLastMod) lines.push(`    <lastmod>${escapeXml(realLastMod)}</lastmod>`);
          lines.push('    <changefreq>daily</changefreq>');
          lines.push('    <priority>0.78</priority>');
          lines.push(...alternates);
          lines.push('  </url>');
          entries.push(lines.join('\n'));
        }
      } else {
        const lang: 'ar' | 'en' =
          String(article.language || '').toLowerCase() === 'en' || (!hasArBody && hasEnBody)
            ? 'en'
            : 'ar';
        const targetPath =
          lang === 'en'
            ? `/en/news/${slugEn || primarySlug}`
            : `/news/${slugAr || primarySlug}`;
        entries.push(singleLangUrlEntry(abs(targetPath), lang, 'daily', '0.78', realLastMod));
      }
    }

    return { entries, latestMod: maxIsoMod(mods, EVERGREEN_RELEASE_DATE), count: seen.size };
  };

  const buildModularArticlesData = () => {
    const cms = buildPublishedCmsArticleEntries();
    const hubMod = cms.count > 0 ? cms.latestMod : getRealLiveMarketMod();
    // Focus sitemap-articles.xml on /news hub + actual published original articles (no empty category bloat)
    const rawEntries = [
      singleLangUrlEntry(abs('/news'), 'ar', 'hourly', '0.88', hubMod),
      ...cms.entries,
    ];
    return { entries: dedupeXmlUrlEntries(rawEntries), lastmod: hubMod };
  };

  const buildKnowledgeEntries = () => {
    const entries: string[] = [];
    const mods: Array<string | null> = [];
    for (const art of ALL_KNOWLEDGE_ARTICLES) {
      const m = art.updatedAt || EVERGREEN_RELEASE_DATE;
      mods.push(m);
      entries.push(singleLangUrlEntry(abs(`/articles/${art.slug}`), 'ar', 'weekly', '0.82', m));
    }
    return { entries, latestMod: maxIsoMod(mods, EVERGREEN_RELEASE_DATE) };
  };

  const buildToolsEntries = () => {
    const seen = new Set<string>();
    const entries: string[] = [];
    for (const tool of TOOLS_REGISTRY || []) {
      if (!tool || !tool.slug) continue;
      const slug = sanitizeSlug(tool.slug);
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      entries.push(singleLangUrlEntry(abs(`/tools/${slug}`), 'ar', 'weekly', '0.82', EVERGREEN_RELEASE_DATE));
    }
    return entries;
  };

  const buildLibraryEntries = () => {
    const pubArticles = loadArticlesStore().filter(
      (a) => a && a.status === 'Published' && a.qualityReport?.canApproveOrPublish === true && a.qualityReport?.indexable === true
    );
    const entries: string[] = [];
    const mods: Array<string | null> = [];
    if (pubArticles.length > 0) {
      for (const art of pubArticles) {
        mods.push(art.updatedAt || art.publishedAt || art.createdAt);
      }
      const libHubMod = maxIsoMod(mods, EVERGREEN_RELEASE_DATE);
      entries.push(singleLangUrlEntry(abs('/library'), 'ar', 'daily', '0.85', libHubMod));
      for (const cat of ENCYCLOPEDIA_CATEGORIES_14) {
        const catPub = pubArticles.filter((a) => a.categoryId === cat.id);
        if (catPub.length > 0) {
          const catMod = maxIsoMod(
            catPub.map((a) => a.updatedAt || a.publishedAt || a.createdAt),
            libHubMod
          );
          entries.push(
            singleLangUrlEntry(abs(`/library/category/${cat.slug}`), 'ar', 'weekly', '0.80', catMod)
          );
        }
      }
      for (const art of pubArticles) {
        const lm = toValidIso(art.updatedAt || art.publishedAt || art.createdAt);
        entries.push(
          singleLangUrlEntry(abs(`/library/${art.slug}`), 'ar', 'monthly', '0.75', lm)
        );
      }
    }
    return { entries, latestMod: maxIsoMod(mods, EVERGREEN_RELEASE_DATE), count: pubArticles.length };
  };

  const buildModularGuidesData = () => {
    const know = buildKnowledgeEntries();
    const tools = buildToolsEntries();
    const rawEntries = [
      singleLangUrlEntry(abs('/articles'), 'ar', 'weekly', '0.85', know.latestMod),
      ...know.entries,
      singleLangUrlEntry(abs('/tools'), 'ar', 'weekly', '0.85', EVERGREEN_RELEASE_DATE),
      ...tools,
    ];
    const lastmod = maxIsoMod([know.latestMod, EVERGREEN_RELEASE_DATE], EVERGREEN_RELEASE_DATE);
    return { entries: dedupeXmlUrlEntries(rawEntries), lastmod };
  };

  const buildSaghaEntries = () => {
    const fallbackDate = getRealLiveMarketMod();
    const nowIso = new Date().toISOString();
    const entries: string[] = [];
    const mods: Array<string | null> = [];

    const coreHubs: Array<{ path: string; changefreq: string; priority: string }> = [
      { path: '/al-sagha', changefreq: 'hourly', priority: '0.90' },
      { path: '/al-sagha/used-gold', changefreq: 'hourly', priority: '0.88' },
      { path: '/al-sagha/shops', changefreq: 'daily', priority: '0.85' },
      { path: '/al-sagha/stores', changefreq: 'hourly', priority: '0.88' },
      { path: '/al-sagha/products', changefreq: 'hourly', priority: '0.86' },
      { path: '/al-sagha/bullion', changefreq: 'hourly', priority: '0.86' },
    ];

    for (const hub of coreHubs) {
      entries.push(...bilingualUrlEntries(hub.path, hub.changefreq, hub.priority, fallbackDate));
    }

    try {
      if (fs.existsSync(getSaghaDbPath())) {
        const db = getSaghaDb();

        const listingRows = db
          .prepare(`
            SELECT slug, updated_at, published_at, created_at
            FROM sagha_used_listings
            WHERE deleted_at IS NULL
              AND status = 'published'
              AND moderation_status = 'approved'
              AND (expires_at IS NULL OR expires_at > ?)
            ORDER BY published_at DESC, created_at DESC
          `)
          .all(nowIso) as Array<{
          slug: string;
          updated_at: string | null;
          published_at: string | null;
          created_at: string | null;
        }>;

        for (const l of listingRows) {
          const slug = sanitizeSlug(l.slug);
          if (!slug) continue;
          const lm = toValidIso(l.updated_at || l.published_at || l.created_at) || fallbackDate;
          mods.push(lm);
          entries.push(...bilingualUrlEntries(`/al-sagha/used-gold/${slug}`, 'daily', '0.80', lm));
        }

        const shopRows = db
          .prepare(`
            SELECT slug, updated_at, created_at
            FROM sagha_shops
            WHERE deleted_at IS NULL
              AND shop_status = 'active'
            ORDER BY is_featured DESC, created_at DESC
          `)
          .all() as Array<{ slug: string; updated_at: string | null; created_at: string | null }>;

        for (const sh of shopRows) {
          const slug = sanitizeSlug(sh.slug);
          if (!slug) continue;
          const lm = toValidIso(sh.updated_at || sh.created_at) || fallbackDate;
          mods.push(lm);
          entries.push(...bilingualUrlEntries(`/al-sagha/shops/${slug}`, 'weekly', '0.78', lm));
        }

        const storeRows = db
          .prepare(`
            SELECT
              COALESCE(sh.store_slug, sh.slug) AS effective_slug,
              sh.updated_at,
              sh.created_at
            FROM sagha_shops sh
            WHERE sh.deleted_at IS NULL
              AND sh.shop_status = 'active'
              AND COALESCE(sh.store_admin_suspended, 0) = 0
              AND EXISTS (
                SELECT 1 FROM sagha_shop_subscriptions sub
                WHERE sub.shop_id = sh.id
                  AND sub.status IN ('active', 'trial')
                  AND sub.expires_at IS NOT NULL
                  AND sub.expires_at > ?
              )
            ORDER BY sh.is_featured DESC, sh.updated_at DESC
          `)
          .all(nowIso) as Array<{
          effective_slug: string;
          updated_at: string | null;
          created_at: string | null;
        }>;

        for (const st of storeRows) {
          const slug = sanitizeSlug(st.effective_slug);
          if (!slug) continue;
          const lm = toValidIso(st.updated_at || st.created_at) || fallbackDate;
          mods.push(lm);
          entries.push(...bilingualUrlEntries(`/al-sagha/stores/${slug}`, 'daily', '0.84', lm));
        }

        const prodRows = db
          .prepare(`
            SELECT p.slug, p.updated_at, p.created_at
            FROM sagha_shop_products p
            JOIN sagha_shops sh ON sh.id = p.shop_id
            WHERE p.deleted_at IS NULL
              AND p.moderation_status = 'approved'
              AND p.stock_status != 'hidden'
              AND sh.deleted_at IS NULL
              AND sh.shop_status = 'active'
              AND COALESCE(sh.store_admin_suspended, 0) = 0
              AND EXISTS (
                SELECT 1 FROM sagha_shop_subscriptions sub
                WHERE sub.shop_id = sh.id
                  AND sub.status IN ('active', 'trial')
                  AND sub.expires_at IS NOT NULL
                  AND sub.expires_at > ?
              )
            ORDER BY p.updated_at DESC
          `)
          .all(nowIso) as Array<{ slug: string; updated_at: string | null; created_at: string | null }>;

        for (const pr of prodRows) {
          const slug = sanitizeSlug(pr.slug);
          if (!slug) continue;
          const lm = toValidIso(pr.updated_at || pr.created_at) || fallbackDate;
          mods.push(lm);
          entries.push(...bilingualUrlEntries(`/al-sagha/products/${slug}`, 'daily', '0.80', lm));
        }

        const populatedGovs = db
          .prepare(`
            SELECT g.slug
            FROM sagha_locations g
            WHERE g.level = 'governorate'
              AND g.is_active = 1
              AND (
                EXISTS (
                  SELECT 1 FROM sagha_used_listings l
                  WHERE l.governorate_id = g.id
                    AND l.deleted_at IS NULL
                    AND l.status = 'published'
                    AND l.moderation_status = 'approved'
                    AND (l.expires_at IS NULL OR l.expires_at > ?)
                )
                OR EXISTS (
                  SELECT 1 FROM sagha_shops sh
                  WHERE sh.governorate_id = g.id
                    AND sh.deleted_at IS NULL
                    AND sh.shop_status = 'active'
                )
              )
            ORDER BY g.sort_order ASC, g.id ASC
          `)
          .all(nowIso) as Array<{ slug: string }>;

        for (const g of populatedGovs) {
          const gSlug = sanitizeSlug(g.slug);
          if (!gSlug) continue;
          entries.push(...bilingualUrlEntries(`/al-sagha/location/${gSlug}`, 'daily', '0.82', fallbackDate));
        }

        const populatedCities = db
          .prepare(`
            SELECT g.slug AS gov_slug, ci.slug AS city_slug
            FROM sagha_locations ci
            JOIN sagha_locations g ON g.id = ci.parent_id
            WHERE ci.level = 'city'
              AND ci.is_active = 1
              AND g.level = 'governorate'
              AND g.is_active = 1
              AND (
                EXISTS (
                  SELECT 1 FROM sagha_used_listings l
                  WHERE l.governorate_id = g.id
                    AND l.city_id = ci.id
                    AND l.deleted_at IS NULL
                    AND l.status = 'published'
                    AND l.moderation_status = 'approved'
                    AND (l.expires_at IS NULL OR l.expires_at > ?)
                )
                OR EXISTS (
                  SELECT 1 FROM sagha_shops sh
                  WHERE sh.governorate_id = g.id
                    AND sh.city_id = ci.id
                    AND sh.deleted_at IS NULL
                    AND sh.shop_status = 'active'
                )
              )
            ORDER BY g.sort_order ASC, ci.sort_order ASC
          `)
          .all(nowIso) as Array<{ gov_slug: string; city_slug: string }>;

        for (const c of populatedCities) {
          const gSlug = sanitizeSlug(c.gov_slug);
          const cSlug = sanitizeSlug(c.city_slug);
          if (!gSlug || !cSlug) continue;
          entries.push(
            ...bilingualUrlEntries(`/al-sagha/location/${gSlug}/${cSlug}`, 'daily', '0.78', fallbackDate)
          );
        }

        const populatedCats = db
          .prepare(`
            SELECT c.slug
            FROM sagha_categories c
            WHERE c.is_active = 1
              AND (
                EXISTS (
                  SELECT 1 FROM sagha_used_listings l
                  WHERE l.category_id = c.id
                    AND l.deleted_at IS NULL
                    AND l.status = 'published'
                    AND l.moderation_status = 'approved'
                    AND (l.expires_at IS NULL OR l.expires_at > ?)
                )
                OR EXISTS (
                  SELECT 1 FROM sagha_shop_products p
                  JOIN sagha_shops sh ON sh.id = p.shop_id
                  WHERE p.category_id = c.id
                    AND p.deleted_at IS NULL
                    AND p.moderation_status = 'approved'
                    AND p.stock_status != 'hidden'
                    AND sh.deleted_at IS NULL
                    AND sh.shop_status = 'active'
                    AND COALESCE(sh.store_admin_suspended, 0) = 0
                    AND EXISTS (
                      SELECT 1 FROM sagha_shop_subscriptions sub
                      WHERE sub.shop_id = sh.id
                        AND sub.status IN ('active', 'trial')
                        AND sub.expires_at IS NOT NULL
                        AND sub.expires_at > ?
                    )
                )
              )
            ORDER BY c.sort_order ASC
          `)
          .all(nowIso, nowIso) as Array<{ slug: string }>;

        for (const cat of populatedCats) {
          const catSlug = sanitizeSlug(cat.slug);
          if (!catSlug) continue;
          entries.push(...bilingualUrlEntries(`/al-sagha/category/${catSlug}`, 'daily', '0.80', fallbackDate));
        }
      }
    } catch {
      // Safe fallback: return core Sagha hubs even if SQLite read encounters a transient lock
    }

    return { entries, latestMod: maxIsoMod(mods, fallbackDate) };
  };

  const buildModularProductsData = () => {
    const sagha = buildSaghaEntries();
    return { entries: dedupeXmlUrlEntries(sagha.entries), lastmod: maxIsoMod([sagha.latestMod], getRealLiveMarketMod()) };
  };

  // =========================================================================
  // 0. Canonical Sitemap Index (sitemap_index.xml & backward-compatible sitemap.xml + .gz)
  //    Strictly 5 mutually exclusive, verified non-empty modular sitemaps (zero cross-sitemap duplicates)
  // =========================================================================
  router.get(['/sitemap_index.xml', '/sitemap_index.xml.gz', '/sitemap.xml', '/sitemap.xml.gz'], (req: Request, res: Response) => {
    const core = buildModularCoreData();
    const countries = buildModularCountriesData();
    const articles = buildModularArticlesData();
    const guides = buildModularGuidesData();

    // Strictly 4 lean, high-value, 100%-original modular sitemaps (no empty /al-sagha marketplace bloat)
    const modularSitemaps: Array<{ path: string; lastmod: string; count: number }> = [
      { path: '/sitemap-core.xml', lastmod: core.lastmod, count: core.entries.length },
      { path: '/sitemap-countries.xml', lastmod: countries.lastmod, count: countries.entries.length },
      { path: '/sitemap-articles.xml', lastmod: articles.lastmod, count: articles.entries.length },
      { path: '/sitemap-guides.xml', lastmod: guides.lastmod, count: guides.entries.length },
    ].filter((s) => s.count > 0);

    const items = modularSitemaps
      .map(
        (s) =>
          `  <sitemap>\n    <loc>${escapeXml(abs(s.path))}</loc>\n    <lastmod>${escapeXml(s.lastmod)}</lastmod>\n  </sitemap>`
      )
      .join('\n');

    sendXml(
      req,
      res,
      `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</sitemapindex>\n`,
      300
    );
  });

  // =========================================================================
  // Modular Sitemaps (Phase 2 Architecture — Zero Duplicate <loc>s, .xml & .xml.gz)
  // =========================================================================
  router.get(['/sitemap-core.xml', '/sitemap-core.xml.gz'], (req: Request, res: Response) => {
    const { entries } = buildModularCoreData();
    sendXml(req, res, urlset(entries), 600);
  });

  router.get(['/sitemap-countries.xml', '/sitemap-countries.xml.gz'], (req: Request, res: Response) => {
    const { entries } = buildModularCountriesData();
    sendXml(req, res, urlset(entries), 600);
  });

  router.get(['/sitemap-articles.xml', '/sitemap-articles.xml.gz'], (req: Request, res: Response) => {
    const { entries } = buildModularArticlesData();
    sendXml(req, res, urlset(entries), 60);
  });

  router.get(['/sitemap-guides.xml', '/sitemap-guides.xml.gz'], (req: Request, res: Response) => {
    const { entries } = buildModularGuidesData();
    sendXml(req, res, urlset(entries), 600);
  });

  router.get(['/sitemap-products.xml', '/sitemap-products.xml.gz'], (req: Request, res: Response) => {
    const { entries } = buildModularProductsData();
    sendXml(req, res, urlset(entries), 300);
  });

  // =========================================================================
  // Preserved Legacy Sitemaps (100% Backward-Compatible — Never 404 Existing Integrations)
  // =========================================================================
  router.get(['/pages-sitemap.xml', '/pages-sitemap.xml.gz'], (req: Request, res: Response) => {
    const liveMod = getRealLiveMarketMod();
    const entries = dedupeXmlUrlEntries([
      ...STATIC_PAGES.flatMap((p) =>
        bilingualUrlEntries(p.path, p.changefreq, p.priority, p.liveMarket ? liveMod : EVERGREEN_RELEASE_DATE)
      ),
      ...NEWS_CATEGORY_SLUGS.flatMap((catSlug) =>
        bilingualUrlEntries(`/news/${catSlug}`, 'hourly', '0.78', liveMod)
      ),
    ]);
    sendXml(req, res, urlset(entries), 900);
  });

  router.get(['/countries-sitemap.xml', '/countries-sitemap.xml.gz', '/prices-sitemap.xml', '/prices-sitemap.xml.gz'], (req: Request, res: Response) => {
    const liveMod = getRealLiveMarketMod();
    sendXml(req, res, urlset(dedupeXmlUrlEntries(buildCountriesOnlyEntries(liveMod))), 900);
  });

  router.get(['/karats-sitemap.xml', '/karats-sitemap.xml.gz'], (req: Request, res: Response) => {
    const liveMod = getRealLiveMarketMod();
    sendXml(req, res, urlset(dedupeXmlUrlEntries(buildKaratsOnlyEntries(liveMod))), 900);
  });

  router.get(['/forex-sitemap.xml', '/forex-sitemap.xml.gz'], (req: Request, res: Response) => {
    const liveMod = getRealLiveMarketMod();
    sendXml(req, res, urlset(dedupeXmlUrlEntries(buildForexEntries(liveMod))), 900);
  });

  router.get(['/knowledge-sitemap.xml', '/knowledge-sitemap.xml.gz'], (req: Request, res: Response) => {
    sendXml(req, res, urlset(dedupeXmlUrlEntries(buildKnowledgeEntries().entries)), 900);
  });

  router.get(['/crypto-sitemap.xml', '/crypto-sitemap.xml.gz'], (req: Request, res: Response) => {
    const liveMod = getRealLiveMarketMod();
    sendXml(req, res, urlset(dedupeXmlUrlEntries(buildCryptoEntries(liveMod))), 900);
  });

  router.get(['/tools-sitemap.xml', '/tools-sitemap.xml.gz'], (req: Request, res: Response) => {
    sendXml(req, res, urlset(dedupeXmlUrlEntries(buildToolsEntries())), 900);
  });

  router.get(['/articles-sitemap.xml', '/articles-sitemap.xml.gz'], (req: Request, res: Response) => {
    sendXml(req, res, urlset(dedupeXmlUrlEntries(buildPublishedCmsArticleEntries().entries)), 60);
  });

  // Strict Google News Sitemap (last 48 hours ONLY, published news/analysis, max 1000)
  router.get(['/sitemap-news.xml', '/sitemap-news.xml.gz', '/news-sitemap.xml', '/news-sitemap.xml.gz'], (req: Request, res: Response) => {
    const eligible = getEligibleRecentNewsArticles();
    const seen = new Set<string>();
    const entries: string[] = [];

    for (const article of eligible) {
      const slugAr = sanitizeSlug(article.slugAr || article.slug);
      const slugEn = sanitizeSlug(article.slugEn || article.slug || slugAr);
      const primarySlug = slugAr || slugEn;
      if (!primarySlug || seen.has(primarySlug)) continue;
      seen.add(primarySlug);

      const pubIso = toValidIso(article.publishedAt);
      if (!pubIso) continue;

      const hasAr = Boolean(
        (article.content || article.contentAr) && (article.title || article.titleAr)
      );
      const hasEn = Boolean(article.contentEn && article.titleEn);
      const declaredLang = String(article.language || 'ar').toLowerCase();

      const buildNewsNode = (loc: string, lang: 'ar' | 'en', title: string) =>
        [
          '  <url>',
          `    <loc>${escapeXml(loc)}</loc>`,
          '    <news:news>',
          '      <news:publication>',
          '        <news:name>نبض الذهب مباشر | GoldPulse Live</news:name>',
          `        <news:language>${lang}</news:language>`,
          '      </news:publication>',
          `      <news:publication_date>${escapeXml(pubIso)}</news:publication_date>`,
          `      <news:title>${escapeXml(title)}</news:title>`,
          '    </news:news>',
          '  </url>',
        ].join('\n');

      if (declaredLang === 'en' && !hasAr) {
        const titleEn = String(article.titleEn || article.title || '').trim();
        if (titleEn) {
          entries.push(buildNewsNode(abs(`/en/news/${slugEn || primarySlug}`), 'en', titleEn));
        }
      } else {
        const titleAr = String(article.title || article.titleAr || article.titleEn || '').trim();
        if (titleAr) {
          entries.push(buildNewsNode(abs(`/news/${slugAr || primarySlug}`), 'ar', titleAr));
        }
        if (hasEn && article.titleEn && entries.length < MAX_NEWS_SITEMAP_ITEMS) {
          entries.push(
            buildNewsNode(
              abs(`/en/news/${slugEn || primarySlug}`),
              'en',
              String(article.titleEn).trim()
            )
          );
        }
      }
    }

    sendXml(req, res, newsUrlset(entries.slice(0, MAX_NEWS_SITEMAP_ITEMS)), 60);
  });

  router.get(['/library-sitemap.xml', '/library-sitemap.xml.gz'], (req: Request, res: Response) => {
    sendXml(req, res, urlset(dedupeXmlUrlEntries(buildLibraryEntries().entries)), 600);
  });

  router.get(['/sagha-sitemap.xml', '/sagha-sitemap.xml.gz'], (req: Request, res: Response) => {
    sendXml(req, res, urlset(dedupeXmlUrlEntries(buildSaghaEntries().entries)), 300);
  });

  // Standards-compliant RSS 2.0 Editorial Feed (/feed & /rss.xml) matching top AdSense gold news publishers
  router.get(['/feed', '/rss.xml'], (_req: Request, res: Response) => {
    const articles = readCmsArticlesFromDisk()
      .filter((a) => a && a.status === 'published' && (a.slug || a.slugAr))
      .sort(
        (a, b) =>
          Date.parse(String(b.publishedAt || b.createdAt || 0)) -
          Date.parse(String(a.publishedAt || a.createdAt || 0))
      )
      .slice(0, 30);

    const lastBuildDate =
      articles.length > 0 && articles[0].publishedAt
        ? new Date(articles[0].publishedAt).toUTCString()
        : new Date().toUTCString();

    const itemsXml = articles
      .map((a) => {
        const slug = sanitizeSlug(a.slugAr || a.slug);
        const link = abs(`/news/${slug}`);
        const title = String(a.titleAr || a.title || '').trim();
        const desc = String((a as any).shortDescription || (a as any).metaDescription || title).trim();
        const pubDate = a.publishedAt ? new Date(a.publishedAt).toUTCString() : lastBuildDate;
        const cat = String(a.category || 'gold-news');
        return [
          '    <item>',
          `      <title>${escapeXml(title)}</title>`,
          `      <link>${escapeXml(link)}</link>`,
          `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
          `      <pubDate>${escapeXml(pubDate)}</pubDate>`,
          `      <category>${escapeXml(cat)}</category>`,
          `      <description>${escapeXml(desc)}</description>`,
          '    </item>',
        ].join('\n');
      })
      .join('\n');

    const rssBody = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
      '  <channel>',
      '    <title>نبض الذهب مباشر — أخبار وتحليلات أسعار الذهب اليوم</title>',
      `    <link>${escapeXml(baseUrl)}</link>`,
      `    <atom:link href="${escapeXml(abs('/feed'))}" rel="self" type="application/rss+xml" />`,
      '    <description>تغطية يومية لأسعار الذهب بالثانية في مصر والسعودية والإمارات ودولار الصاغة وتقارير الفيدرالي والتضخم.</description>',
      '    <language>ar</language>',
      `    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>`,
      itemsXml,
      '  </channel>',
      '</rss>',
      '',
    ].join('\n');

    res.set('Content-Type', 'application/rss+xml; charset=utf-8');
    res.set('Cache-Control', 'public, max-age=300');
    res.status(200).send(rssBody);
  });

  return router;
}

function defaultRobots(baseUrl: string, includeNewsSitemap = false): string {
  const lines = [
    'User-agent: Googlebot',
    'Allow: /',
    'Allow: /en/',
    'Allow: /app',
    'Allow: /en/app',
    'Allow: /forex',
    'Allow: /gold-index',
    'Allow: /articles',
    'Allow: /assets/',
    'Allow: /brand/',
    'Allow: /uploads/',
    'Allow: /ads.txt',
    'Allow: /app-ads.txt',
    'Allow: /api/markets/',
    'Allow: /api/market-history',
    'Allow: /api/cms/public/',
    'Allow: /api/news/feed',
    'Allow: /api/encyclopedia/',
    'Allow: /api/sagha/',
    'Allow: /api/platform/runtime-config',
    'Allow: /api/chart-analyst/demo-showcase',
    'Disallow: /api/',
    'Disallow: /admin',
    'Disallow: /dashboard',
    'Disallow: /profile',
    'Disallow: /settings',
    'Disallow: /checkout',
    'Disallow: /login',
    'Disallow: /register',
    'Disallow: /forgot-password',
    'Disallow: /reset-password',
    'Disallow: /buy-tokens',
    'Disallow: /tokens',
    'Disallow: /buy-credits',
    'Disallow: /watchlist',
    'Disallow: /portfolio',
    'Disallow: /delete-account',
    'Disallow: /en/admin',
    'Disallow: /en/dashboard',
    'Disallow: /en/profile',
    'Disallow: /en/settings',
    'Disallow: /en/checkout',
    'Disallow: /en/login',
    'Disallow: /en/register',
    'Disallow: /en/forgot-password',
    'Disallow: /en/reset-password',
    'Disallow: /en/buy-tokens',
    'Disallow: /en/tokens',
    'Disallow: /en/buy-credits',
    'Disallow: /en/watchlist',
    'Disallow: /en/portfolio',
    'Disallow: /en/delete-account',
    'Disallow: /preview/',
    'Disallow: /en/preview/',
    'Disallow: /al-sagha/sell',
    'Disallow: /al-sagha/edit-listing',
    'Disallow: /al-sagha/register-shop',
    'Disallow: /al-sagha/my-account',
    'Disallow: /al-sagha/search',
    'Disallow: /en/al-sagha/sell',
    'Disallow: /en/al-sagha/edit-listing',
    'Disallow: /en/al-sagha/register-shop',
    'Disallow: /en/al-sagha/my-account',
    'Disallow: /en/al-sagha/search',
    'Disallow: /*?q=',
    'Disallow: /*?search=',
    '',
    'User-agent: Googlebot-Image',
    'Allow: /',
    'Allow: /en/',
    'Allow: /assets/',
    'Allow: /brand/',
    'Allow: /uploads/',
    'Disallow: /api/',
    'Disallow: /admin',
    'Disallow: /dashboard',
    'Disallow: /profile',
    'Disallow: /settings',
    'Disallow: /checkout',
    'Disallow: /login',
    'Disallow: /register',
    'Disallow: /buy-tokens',
    'Disallow: /preview/',
    '',
    'User-agent: Mediapartners-Google',
    'Allow: /',
    'Allow: /ads.txt',
    'Allow: /app-ads.txt',
    '',
    'User-agent: AdsBot-Google',
    'Allow: /',
    'Allow: /ads.txt',
    'Allow: /app-ads.txt',
    '',
    'User-agent: AdsBot-Google-Mobile',
    'Allow: /',
    'Allow: /ads.txt',
    'Allow: /app-ads.txt',
    '',
    'User-agent: Google-adstxt',
    'Allow: /ads.txt',
    'Allow: /app-ads.txt',
    '',
    'User-agent: OAI-SearchBot',
    'Allow: /',
    'Allow: /llms.txt',
    'Allow: /llms-full.txt',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    'User-agent: ChatGPT-User',
    'Allow: /',
    'Allow: /llms.txt',
    'Allow: /llms-full.txt',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    'User-agent: GPTBot',
    'Allow: /',
    'Allow: /llms.txt',
    'Allow: /llms-full.txt',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    'User-agent: PerplexityBot',
    'Allow: /',
    'Allow: /llms.txt',
    'Allow: /llms-full.txt',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    'User-agent: ClaudeBot',
    'Allow: /',
    'Allow: /llms.txt',
    'Allow: /llms-full.txt',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    'User-agent: Google-Extended',
    'Allow: /',
    'Allow: /llms.txt',
    'Allow: /llms-full.txt',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    'User-agent: *',
    'Allow: /',
    'Allow: /en/',
    'Allow: /app',
    'Allow: /en/app',
    'Allow: /forex',
    'Allow: /gold-index',
    'Allow: /articles',
    'Allow: /assets/',
    'Allow: /brand/',
    'Allow: /uploads/',
    'Allow: /ads.txt',
    'Allow: /app-ads.txt',
    'Allow: /api/markets/',
    'Allow: /api/market-history',
    'Allow: /api/cms/public/',
    'Allow: /api/news/feed',
    'Allow: /api/encyclopedia/',
    'Allow: /api/sagha/',
    'Allow: /api/platform/runtime-config',
    'Allow: /api/chart-analyst/demo-showcase',
    'Disallow: /api/',
    'Disallow: /admin',
    'Disallow: /dashboard',
    'Disallow: /profile',
    'Disallow: /settings',
    'Disallow: /checkout',
    'Disallow: /login',
    'Disallow: /register',
    'Disallow: /forgot-password',
    'Disallow: /reset-password',
    'Disallow: /buy-tokens',
    'Disallow: /tokens',
    'Disallow: /buy-credits',
    'Disallow: /watchlist',
    'Disallow: /portfolio',
    'Disallow: /delete-account',
    'Disallow: /en/admin',
    'Disallow: /en/dashboard',
    'Disallow: /en/profile',
    'Disallow: /en/settings',
    'Disallow: /en/checkout',
    'Disallow: /en/login',
    'Disallow: /en/register',
    'Disallow: /en/forgot-password',
    'Disallow: /en/reset-password',
    'Disallow: /en/buy-tokens',
    'Disallow: /en/tokens',
    'Disallow: /en/buy-credits',
    'Disallow: /en/watchlist',
    'Disallow: /en/portfolio',
    'Disallow: /en/delete-account',
    'Disallow: /preview/',
    'Disallow: /en/preview/',
    'Disallow: /al-sagha/sell',
    'Disallow: /al-sagha/edit-listing',
    'Disallow: /al-sagha/register-shop',
    'Disallow: /al-sagha/my-account',
    'Disallow: /al-sagha/search',
    'Disallow: /en/al-sagha/sell',
    'Disallow: /en/al-sagha/edit-listing',
    'Disallow: /en/al-sagha/register-shop',
    'Disallow: /en/al-sagha/my-account',
    'Disallow: /en/al-sagha/search',
    'Disallow: /*?q=',
    'Disallow: /*?search=',
    '',
    '# AI discovery: see /llms.txt and /llms-full.txt',
    `Sitemap: ${baseUrl}/sitemap_index.xml`,
    `Sitemap: ${baseUrl}/sitemap.xml`,
  ];
  if (includeNewsSitemap) {
    lines.push(`Sitemap: ${baseUrl}/sitemap-news.xml`);
  }
  lines.push('');
  return lines.join('\n');
}

export default createSeoEndpointsRouter;
