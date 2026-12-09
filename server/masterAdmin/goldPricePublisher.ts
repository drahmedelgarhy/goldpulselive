import fs from 'fs';
import path from 'path';
import type { CmsArticleRecord, CmsArticleStatus, CmsSourceRef, GoldPublisherConfig } from './types';
import { appendAuditLog } from './auditAndVersioning';
import {
  createCmsArticle,
  listCmsArticles,
  sanitizeHtmlContent,
  updateCmsArticle,
} from './cmsAndConfigStore';
import { evaluateArticleQualityGate } from './automatedNewsroom';
import { generateEditorialNewsCoverWebp } from './editorialCoverGenerator';

const GOLD_PUBLISHER_CONFIG_PATH = path.join(process.cwd(), 'src', 'data', 'gold_publisher_config.json');
const TROY_OUNCE_GRAMS = 31.1034768;

export function createDefaultGoldPublisherConfig(): GoldPublisherConfig {
  return {
    enabled: true,
    autoPublishEnabled: false,
    publishTimeCairo: '00:05',
    timezone: 'Africa/Cairo',
    frequency: 'daily',
    unavailableDataPolicy: 'skip',
    taxDisclaimer: 'الأسعار غير شاملة الضريبة والدمغة',
    countrySlugs: [
      'egypt',
      'saudi-arabia',
      'uae',
      'usa',
      'kuwait',
      'qatar',
      'bahrain',
      'oman',
      'jordan',
      'uk',
      'germany',
    ],
    targetReports: [
      {
        key: 'egypt_ar',
        scope: 'egypt',
        language: 'ar',
        titleTemplate: 'سعر الذهب اليوم في مصر — {dateAr}',
        enabled: true,
      },
      {
        key: 'saudi_ar',
        scope: 'saudi-arabia',
        language: 'ar',
        titleTemplate: 'سعر الذهب اليوم في السعودية — {dateAr}',
        enabled: true,
      },
      {
        key: 'uae_ar',
        scope: 'uae',
        language: 'ar',
        titleTemplate: 'سعر الذهب اليوم في الإمارات — {dateAr}',
        enabled: true,
      },
      {
        key: 'us_en',
        scope: 'united-states',
        language: 'en',
        titleTemplate: 'Gold Price Today in the United States — {dateEn}',
        enabled: true,
      },
      {
        key: 'arab_ar',
        scope: 'arab-countries',
        language: 'ar',
        titleTemplate: 'أسعار الذهب اليوم في الدول العربية — {dateAr}',
        enabled: true,
      },
      {
        key: 'global_ar',
        scope: 'global',
        language: 'ar',
        titleTemplate: 'أسعار الذهب اليوم حول العالم — {dateAr}',
        enabled: true,
      },
    ],
    seoKeywords: [
      'سعر الذهب اليوم',
      'سعر الذهب عيار 21',
      'سعر الذهب اليوم في مصر',
      'سعر الذهب اليوم في السعودية',
      'سعر الذهب اليوم في الإمارات',
      'Gold Price Today in the United States',
      'أسعار الذهب اليوم في الدول العربية',
      'أسعار الذهب اليوم حول العالم',
      'XAU/USD',
    ],
    defaultFeaturedImage: '/assets/goldprice/editorial_plates/spot-gold-vault.webp',
  };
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

function safeWriteJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmp = `${filePath}.tmp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  try {
    fs.renameSync(tmp, filePath);
  } catch {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    } catch {
      // Ignore cleanup
    }
  }
}

export function getGoldPublisherConfig(): GoldPublisherConfig {
  const defaults = createDefaultGoldPublisherConfig();
  try {
    if (fs.existsSync(GOLD_PUBLISHER_CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(GOLD_PUBLISHER_CONFIG_PATH, 'utf-8'));
      if (parsed && typeof parsed === 'object') {
        return {
          ...defaults,
          ...parsed,
          autoPublishEnabled:
            typeof parsed.autoPublishEnabled === 'boolean' ? parsed.autoPublishEnabled : false,
          timezone: 'Africa/Cairo',
          targetReports:
            Array.isArray(parsed.targetReports) && parsed.targetReports.length > 0
              ? parsed.targetReports
              : defaults.targetReports,
        };
      }
    }
  } catch {
    // Fallback to defaults
  }
  return defaults;
}

export function updateGoldPublisherConfig(
  patch: Partial<GoldPublisherConfig>,
  actorEmail = 'admin@goldpulselive.com'
): GoldPublisherConfig {
  const current = getGoldPublisherConfig();
  if (patch.publishTimeCairo !== undefined) {
    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(String(patch.publishTimeCairo).trim())) {
      throw new Error('Invalid publishTimeCairo format (expected HH:mm in 24-hour time)');
    }
  }
  const next: GoldPublisherConfig = {
    ...current,
    ...patch,
    autoPublishEnabled:
      typeof patch.autoPublishEnabled === 'boolean'
        ? patch.autoPublishEnabled
        : Boolean(current.autoPublishEnabled),
    timezone: 'Africa/Cairo',
    publishTimeCairo: patch.publishTimeCairo ? String(patch.publishTimeCairo).trim() : current.publishTimeCairo,
    taxDisclaimer:
      patch.taxDisclaimer !== undefined
        ? String(patch.taxDisclaimer).trim() || current.taxDisclaimer
        : current.taxDisclaimer,
    unavailableDataPolicy:
      patch.unavailableDataPolicy === 'publish_notice' ? 'publish_notice' : 'skip',
    targetReports:
      Array.isArray(patch.targetReports) && patch.targetReports.length > 0
        ? patch.targetReports
        : current.targetReports,
  };

  safeWriteJson(GOLD_PUBLISHER_CONFIG_PATH, next);

  try {
    appendAuditLog({
      actorId: actorEmail,
      actorEmail,
      actorRole: 'Admin',
      module: 'gold_publishing',
      action: 'update_gold_publisher_config',
      targetId: 'gold_publisher_config',
      previousValue: current,
      newValue: next,
      status: 'success',
    });
  } catch {
    // Non-fatal
  }

  return next;
}

export function getCairoDateKey(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

async function fetchJsonTimeout(url: string, timeoutMs = 4500, headers?: Record<string, string>): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: headers || { 'User-Agent': 'GoldPulse Live-Publisher/2.0' },
    });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface LiveMarketSnapshot {
  spotUsd: number | null;
  updatedAt: string | null;
  fxUpdatedAt: string | null;
  dataSource: string;
  fxRates: Record<string, number>;
  unavailableSlugs: string[];
}

async function fetchLiveGoldAndFx(): Promise<LiveMarketSnapshot> {
  let spotUsd: number | null = null;
  let dataSource = 'unavailable';

  // 1. Optional env key providers (if configured on server)
  if (process.env.GOLDAPI_KEY) {
    const gRes = await fetchJsonTimeout('https://www.goldapi.io/api/XAU/USD', 3500, {
      'x-access-token': process.env.GOLDAPI_KEY,
    });
    if (typeof gRes?.price === 'number' && gRes.price > 0) {
      spotUsd = Number(gRes.price.toFixed(2));
      dataSource = 'GoldAPI Live XAU/USD';
    }
  }
  if (!spotUsd && process.env.METALSDEV_KEY) {
    const mRes = await fetchJsonTimeout(
      `https://api.metals.dev/v1/latest?api_key=${process.env.METALSDEV_KEY}&currency=USD&unit=toz`,
      3500
    );
    if (typeof mRes?.metals?.gold === 'number' && mRes.metals.gold > 0) {
      spotUsd = Number(mRes.metals.gold.toFixed(2));
      dataSource = 'Metals.dev Live XAU/USD';
    }
  }

  // 2. Public interbank / open feeds
  const [sqJson, gaJson, erJson] = await Promise.all([
    !spotUsd
      ? fetchJsonTimeout('https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAU/USD', 4000)
      : Promise.resolve(null),
    !spotUsd ? fetchJsonTimeout('https://api.gold-api.com/price/XAU', 4000) : Promise.resolve(null),
    fetchJsonTimeout('https://open.er-api.com/v6/latest/USD', 4500),
  ]);

  if (!spotUsd && Array.isArray(sqJson)) {
    const p = sqJson?.[0]?.spreadProfilePrices?.[0];
    if (p && typeof p.bid === 'number' && typeof p.ask === 'number' && p.bid > 0 && p.ask >= p.bid) {
      spotUsd = Number(((p.bid + p.ask) * 0.5).toFixed(2));
      dataSource = 'Swissquote Interbank XAU/USD BBO';
    }
  }
  if (!spotUsd && typeof gaJson?.price === 'number' && gaJson.price > 0) {
    spotUsd = Number(gaJson.price.toFixed(2));
    dataSource = 'Gold-API Spot XAU/USD';
  }

  const fxRates: Record<string, number> = { USD: 1 };
  let fxFresh = false;
  let fxUpdatedAt: string | null = null;
  if (erJson && erJson.result === 'success' && erJson.rates && typeof erJson.rates === 'object') {
    const lastUnix = Number(erJson.time_last_update_unix || 0);
    const ageHours = lastUnix > 0 ? (Date.now() - lastUnix * 1000) / 3600_000 : 0;
    // Never accept stale >48h rates as live
    if (ageHours <= 48) {
      fxFresh = true;
      fxUpdatedAt = lastUnix > 0 ? new Date(lastUnix * 1000).toISOString() : new Date().toISOString();
      for (const [k, v] of Object.entries(erJson.rates)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          fxRates[k.toUpperCase()] = v;
        }
      }
      if (!spotUsd && typeof erJson.rates.XAU === 'number' && erJson.rates.XAU > 0) {
        spotUsd = Number((1 / erJson.rates.XAU).toFixed(2));
        dataSource = 'Open ER-API XAU/USD';
      }
    }
  }

  // Secondary live free FX fallback if primary open.er-api fails (never static defaults)
  if (!fxFresh) {
    const faJson = await fetchJsonTimeout(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
      4500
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
        fxUpdatedAt = faJson.date ? new Date(faJson.date).toISOString() : new Date().toISOString();
      }
    }
  }

  if (!fxFresh) {
    // Only USD is known without live FX
    return {
      spotUsd,
      updatedAt: spotUsd ? new Date().toISOString() : null,
      fxUpdatedAt: null,
      dataSource: spotUsd ? `${dataSource} (FX unavailable)` : 'unavailable',
      fxRates: { USD: 1 },
      unavailableSlugs: ['egypt', 'saudi-arabia', 'uae', 'arab-countries'],
    };
  }

  return {
    spotUsd,
    updatedAt: spotUsd ? new Date().toISOString() : null,
    fxUpdatedAt,
    dataSource,
    fxRates,
    unavailableSlugs: [],
  };
}

interface CountryGoldCalc {
  slug: string;
  nameAr: string;
  nameEn: string;
  currencyCode: string;
  symbolAr: string;
  decimals: number;
  ounce: number;
  k24: number;
  k22: number;
  k21: number;
  k18: number;
  fxRate: number;
}

const COUNTRY_PRICE_META: Array<{
  slug: string;
  nameAr: string;
  nameEn: string;
  currencyCode: string;
  symbolAr: string;
  decimals: number;
  group: 'arab' | 'global';
}> = [
  { slug: 'egypt', nameAr: 'مصر', nameEn: 'Egypt', currencyCode: 'EGP', symbolAr: 'ج.م', decimals: 0, group: 'arab' },
  { slug: 'saudi-arabia', nameAr: 'السعودية', nameEn: 'Saudi Arabia', currencyCode: 'SAR', symbolAr: 'ر.س', decimals: 2, group: 'arab' },
  { slug: 'uae', nameAr: 'الإمارات', nameEn: 'UAE', currencyCode: 'AED', symbolAr: 'د.إ', decimals: 2, group: 'arab' },
  { slug: 'kuwait', nameAr: 'الكويت', nameEn: 'Kuwait', currencyCode: 'KWD', symbolAr: 'د.ك', decimals: 2, group: 'arab' },
  { slug: 'qatar', nameAr: 'قطر', nameEn: 'Qatar', currencyCode: 'QAR', symbolAr: 'ر.ق', decimals: 2, group: 'arab' },
  { slug: 'bahrain', nameAr: 'البحرين', nameEn: 'Bahrain', currencyCode: 'BHD', symbolAr: 'د.ب', decimals: 2, group: 'arab' },
  { slug: 'oman', nameAr: 'عُمان', nameEn: 'Oman', currencyCode: 'OMR', symbolAr: 'ر.ع', decimals: 2, group: 'arab' },
  { slug: 'jordan', nameAr: 'الأردن', nameEn: 'Jordan', currencyCode: 'JOD', symbolAr: 'د.أ', decimals: 2, group: 'arab' },
  { slug: 'united-states', nameAr: 'الولايات المتحدة', nameEn: 'United States', currencyCode: 'USD', symbolAr: '$', decimals: 2, group: 'global' },
  { slug: 'eurozone', nameAr: 'منطقة اليورو', nameEn: 'Eurozone', currencyCode: 'EUR', symbolAr: '€', decimals: 2, group: 'global' },
  { slug: 'uk', nameAr: 'المملكة المتحدة', nameEn: 'United Kingdom', currencyCode: 'GBP', symbolAr: '£', decimals: 2, group: 'global' },
  { slug: 'switzerland', nameAr: 'سويسرا', nameEn: 'Switzerland', currencyCode: 'CHF', symbolAr: 'CHF', decimals: 2, group: 'global' },
  { slug: 'canada', nameAr: 'كندا', nameEn: 'Canada', currencyCode: 'CAD', symbolAr: 'C$', decimals: 2, group: 'global' },
  { slug: 'australia', nameAr: 'أستراليا', nameEn: 'Australia', currencyCode: 'AUD', symbolAr: 'A$', decimals: 2, group: 'global' },
  { slug: 'japan', nameAr: 'اليابان', nameEn: 'Japan', currencyCode: 'JPY', symbolAr: '¥', decimals: 0, group: 'global' },
  { slug: 'turkey', nameAr: 'تركيا', nameEn: 'Turkey', currencyCode: 'TRY', symbolAr: '₺', decimals: 2, group: 'global' },
];

function computeCountryGold(
  spotUsd: number,
  meta: (typeof COUNTRY_PRICE_META)[number],
  fxRates: Record<string, number>,
  unavailableSlugs: Set<string>
): CountryGoldCalc | null {
  if (unavailableSlugs.has(meta.slug)) return null;
  if (meta.slug === 'united-states' && unavailableSlugs.has('usa')) return null;

  const rate = meta.currencyCode === 'USD' ? (fxRates.USD ?? 1) : fxRates[meta.currencyCode];
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) {
    return null;
  }

  const gram24Usd = spotUsd / TROY_OUNCE_GRAMS;
  const roundVal = (n: number) =>
    meta.decimals === 0 ? Math.round(n) : Number(n.toFixed(meta.decimals));

  return {
    slug: meta.slug,
    nameAr: meta.nameAr,
    nameEn: meta.nameEn,
    currencyCode: meta.currencyCode,
    symbolAr: meta.symbolAr,
    decimals: meta.decimals,
    ounce: roundVal(spotUsd * rate),
    k24: roundVal(gram24Usd * rate),
    k22: roundVal(gram24Usd * (22 / 24) * rate),
    k21: roundVal(gram24Usd * (21 / 24) * rate),
    k18: roundVal(gram24Usd * (18 / 24) * rate),
    fxRate: Number(rate.toFixed(4)),
  };
}

function formatNum(val: number, decimals: number): string {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function buildReportContent(params: {
  report: GoldPublisherConfig['targetReports'][number];
  config: GoldPublisherConfig;
  dateKeyCairo: string;
  spotUsd: number | null;
  updatedAt: string | null;
  dataSource: string;
  fxRates: Record<string, number>;
  unavailableSlugs: Set<string>;
  unavailableNoticeOnly: boolean;
}): {
  available: boolean;
  title: string;
  slug: string;
  shortDescription: string;
  content: string;
  seoTitle: string;
  metaDescription: string;
  internalLinks: Array<{ label: string; path: string }>;
  featuredImage: string;
} {
  const { report, config, dateKeyCairo, spotUsd, updatedAt, dataSource, fxRates, unavailableSlugs, unavailableNoticeOnly } = params;
  const isAr = report.language === 'ar';
  const title = report.titleTemplate
    .replace(/\{dateAr\}/g, dateKeyCairo)
    .replace(/\{dateEn\}/g, dateKeyCairo);
  const slug = `gold-${report.scope}-${dateKeyCairo}-${report.language}`;
  const timestampDisplay = updatedAt || new Date().toISOString();

  if (unavailableNoticeOnly || !spotUsd || spotUsd <= 0 || unavailableSlugs.has(report.scope)) {
    const noticeAr = `تعذر تحديث أسعار الذهب المباشرة لنطاق (${report.scope}) بتاريخ ${dateKeyCairo} بسبب عدم توفر تغذية البيانات الفورية حالياً. لا تعرض المنصة أسعاراً تقديرية أو قديمة على أنها حية.`;
    const noticeEn = `Live market pricing for (${report.scope}) on ${dateKeyCairo} is currently unavailable from upstream feeds. GoldPulse Live never substitutes stale or fabricated figures as live prices.`;
    return {
      available: false,
      title,
      slug,
      shortDescription: isAr ? noticeAr : noticeEn,
      content: isAr
        ? `<h2>تنبيه حالة البيانات</h2><p>${noticeAr}</p><p><strong>حالة المصدر:</strong> ${dataSource} | <strong>وقت الفحص:</strong> ${timestampDisplay}</p><p><strong>ملاحظة:</strong> ${config.taxDisclaimer}.</p>`
        : `<h2>Market Feed Status Notice</h2><p>${noticeEn}</p><p><strong>Feed Status:</strong> ${dataSource} | <strong>Checked At:</strong> ${timestampDisplay}</p><p><strong>Disclaimer:</strong> Prices exclude applicable state/local sales taxes and dealer premiums.</p>`,
      seoTitle: `${title.slice(0, 58)} | نبض الذهب مباشر`,
      metaDescription: (isAr ? noticeAr : noticeEn).slice(0, 155),
      internalLinks: [{ label: isAr ? 'أسعار الذهب المباشرة' : 'Live Gold Prices', path: '/' }],
      featuredImage: config.defaultFeaturedImage || '/assets/goldprice/gold-bullion-weights.png',
    };
  }

  // Scope resolution
  if (report.scope === 'egypt' || report.scope === 'saudi-arabia' || report.scope === 'uae' || report.scope === 'united-states') {
    const meta = COUNTRY_PRICE_META.find((c) => c.slug === report.scope)!;
    const calc = computeCountryGold(spotUsd, meta, fxRates, unavailableSlugs);
    if (!calc) {
      return {
        available: false,
        title,
        slug,
        shortDescription: isAr
          ? `بيانات سعر الصرف المباشر للعملة (${meta.currencyCode}) غير متاحة حالياً بتاريخ ${dateKeyCairo}.`
          : `Live FX conversion data for ${meta.nameEn} (${meta.currencyCode}) is currently unavailable for ${dateKeyCairo}.`,
        content: '',
        seoTitle: `${title.slice(0, 58)} | نبض الذهب مباشر`,
        metaDescription: '',
        internalLinks: [{ label: isAr ? 'أسعار الذهب' : 'Gold Prices', path: '/' }],
        featuredImage: config.defaultFeaturedImage,
      };
    }

    if (!isAr) {
      const shortDescription = `Live US gold spot benchmarks on ${dateKeyCairo}: 24K $${formatNum(calc.k24, 2)}/g, 21K $${formatNum(calc.k21, 2)}/g, 18K $${formatNum(calc.k18, 2)}/g, Ounce $${formatNum(calc.ounce, 2)} (${dataSource}).`;
      const content = `
        <h2>United States Gold Spot Summary (${dateKeyCairo})</h2>
        <p>Based on live international bullion pricing from <strong>${dataSource}</strong> updated at <strong>${timestampDisplay}</strong>, spot gold in the United States trades at <strong>$${formatNum(calc.ounce, 2)}</strong> per troy ounce.</p>
        <table>
          <thead><tr><th>Benchmark / Karat</th><th>Price (USD)</th></tr></thead>
          <tbody>
            <tr><td>Troy Ounce (31.10g)</td><td>$${formatNum(calc.ounce, 2)}</td></tr>
            <tr><td>24K Pure Gold (1g)</td><td>$${formatNum(calc.k24, 2)}</td></tr>
            <tr><td>22K Gold (1g)</td><td>$${formatNum(calc.k22, 2)}</td></tr>
            <tr><td>21K Gold (1g)</td><td>$${formatNum(calc.k21, 2)}</td></tr>
            <tr><td>18K Gold (1g)</td><td>$${formatNum(calc.k18, 2)}</td></tr>
          </tbody>
        </table>
        <h2>Data Attribution & Tax Disclaimer</h2>
        <p><strong>Data Source Status:</strong> Live (${dataSource}) | <strong>Last Updated:</strong> ${timestampDisplay}</p>
        <p><strong>Tax & Premium Disclaimer:</strong> Spot benchmark figures above reflect raw metal value only; prices exclude applicable state/local sales taxes, dealer premiums, and minting fees.</p>
      `.trim();

      return {
        available: true,
        title,
        slug,
        shortDescription,
        content,
        seoTitle: `${title.slice(0, 58)} | نبض الذهب مباشر`,
        metaDescription: shortDescription.slice(0, 155),
        internalLinks: [
          { label: 'US Gold Price Tracker', path: '/gold-prices/usa' },
          { label: 'Global Gold Markets', path: '/gold-prices' },
        ],
        featuredImage: '/assets/goldprice/gold-bullion-weights.png',
      };
    }

    const countryRouteSlug = report.scope;
    const featuredImg =
      report.scope === 'egypt'
        ? '/assets/goldprice/egyptian-gold-pound.png'
        : '/assets/goldprice/gold-bullion-weights.png';

    const shortDescription =
      report.scope === 'egypt'
        ? `نشرة الصاغة المصرية ليوم ${dateKeyCairo} بالجنيه المصري: جرام عيار 21 عند ${formatNum(calc.k21, calc.decimals)} ${calc.symbolAr}، وعيار 24 بقيمة ${formatNum(calc.k24, calc.decimals)} ${calc.symbolAr}، وعيار 18 بنحو ${formatNum(calc.k18, calc.decimals)} ${calc.symbolAr}، وتكلفة الأونصة ${formatNum(calc.ounce, calc.decimals)} ${calc.symbolAr}. ${config.taxDisclaimer}.`
        : report.scope === 'saudi-arabia'
          ? `رصد سوق السبائك والمشغولات في المملكة العربية السعودية (${dateKeyCairo}) بالريال: بلغ جرام 24 نحو ${formatNum(calc.k24, calc.decimals)} ${calc.symbolAr}، واستقر عيار 21 قرب ${formatNum(calc.k21, calc.decimals)} ${calc.symbolAr}، وعيار 18 عند ${formatNum(calc.k18, calc.decimals)} ${calc.symbolAr}، وسجلت الأوقية ${formatNum(calc.ounce, calc.decimals)} ${calc.symbolAr}. ${config.taxDisclaimer}.`
          : `مؤشرات تسعير المعدن النفيس في أسواق وبورصة الإمارات بتاريخ ${dateKeyCairo} بالدرهم: عيار 24 يتداول عند ${formatNum(calc.k24, calc.decimals)} ${calc.symbolAr}، وسعر جرام 21 يبلغ ${formatNum(calc.k21, calc.decimals)} ${calc.symbolAr}، وعيار 18 يعادل ${formatNum(calc.k18, calc.decimals)} ${calc.symbolAr}، مع أونصة قدرها ${formatNum(calc.ounce, calc.decimals)} ${calc.symbolAr}. ${config.taxDisclaimer}.`;

    const content = `
      <h2>جدول أسعار الذهب في ${calc.nameAr} (${dateKeyCairo})</h2>
      <p>يستعرض التقرير اليومي المحدث من <strong>منصة نبض الذهب مباشر</strong> متوسط أسعار الذهب الفورية في ${calc.nameAr} بالعملة المحلية (${calc.currencyCode}) وفق سعر الأونصة العالمية <strong>$${formatNum(spotUsd, 2)}</strong> وسعر صرف 1 دولار = ${calc.fxRate} ${calc.currencyCode}.</p>
      <table>
        <thead><tr><th>العيار / الوحدة</th><th>السعر بالعملة المحلية (${calc.currencyCode})</th></tr></thead>
        <tbody>
          <tr><td>سعر جرام الذهب عيار 24</td><td>${formatNum(calc.k24, calc.decimals)} ${calc.symbolAr}</td></tr>
          <tr><td>سعر جرام الذهب عيار 22</td><td>${formatNum(calc.k22, calc.decimals)} ${calc.symbolAr}</td></tr>
          <tr><td>سعر جرام الذهب عيار 21</td><td>${formatNum(calc.k21, calc.decimals)} ${calc.symbolAr}</td></tr>
          <tr><td>سعر جرام الذهب عيار 18</td><td>${formatNum(calc.k18, calc.decimals)} ${calc.symbolAr}</td></tr>
          <tr><td>سعر الأونصة (31.10 جم)</td><td>${formatNum(calc.ounce, calc.decimals)} ${calc.symbolAr}</td></tr>
        </tbody>
      </table>
      <h2>بيانات المصدر والتوقيت والتنبيه الضريبي</h2>
      <ul>
        <li><strong>مصدر البيانات وحالته:</strong> تغذية مباشرة (${dataSource})</li>
        <li><strong>توقيت التحديث (UTC):</strong> ${timestampDisplay}</li>
        <li><strong>تنبيه هام:</strong> ${config.taxDisclaimer}.</li>
      </ul>
    `.trim();

    return {
      available: true,
      title,
      slug,
      shortDescription,
      content,
      seoTitle: `${title.slice(0, 58)} | نبض الذهب مباشر`,
      metaDescription: shortDescription.slice(0, 155),
      internalLinks: [
        { label: `أسعار الذهب في ${calc.nameAr} لحظة بلحظة`, path: `/gold-prices/${countryRouteSlug}` },
        { label: 'مقارنة أسعار الذهب بين الدول', path: '/gold-prices/compare' },
      ],
      featuredImage: featuredImg,
    };
  }

  // Regional / Global Multi-Country Reports ('arab-countries' or 'global')
  const targetMetaList =
    report.scope === 'arab-countries'
      ? COUNTRY_PRICE_META.filter((c) => c.group === 'arab')
      : COUNTRY_PRICE_META;

  const rows: CountryGoldCalc[] = [];
  for (const m of targetMetaList) {
    const calc = computeCountryGold(spotUsd, m, fxRates, unavailableSlugs);
    if (calc) rows.push(calc);
  }

  if (rows.length === 0) {
    return {
      available: false,
      title,
      slug,
      shortDescription: `تعذر الحصول على أسعار الصرف الحية لدول نطاق (${report.scope}) بتاريخ ${dateKeyCairo}.`,
      content: '',
      seoTitle: `${title.slice(0, 58)} | نبض الذهب مباشر`,
      metaDescription: '',
      internalLinks: [{ label: 'أسعار الذهب حسب الدولة', path: '/gold-prices' }],
      featuredImage: config.defaultFeaturedImage,
    };
  }

  const tableRowsHtml = rows
    .map(
      (r) =>
        `<tr><td>${r.nameAr} (${r.currencyCode})</td><td>${formatNum(r.k24, r.decimals)} ${r.symbolAr}</td><td>${formatNum(r.k21, r.decimals)} ${r.symbolAr}</td><td>${formatNum(r.k18, r.decimals)} ${r.symbolAr}</td><td>${formatNum(r.ounce, r.decimals)} ${r.symbolAr}</td></tr>`
    )
    .join('');

  const headingLabel =
    report.scope === 'arab-countries' ? 'الدول العربية' : 'الأسواق العالمية';

  const shortDescription =
    report.scope === 'arab-countries'
      ? `متابعة إقليمية لأسعار الذهب في ${rows.length} أسواق عربية (مصر والخليج والمشرق) ليوم ${dateKeyCairo} بالعملات الوطنية وفق أونصة فورية ($${formatNum(spotUsd, 2)}). ${config.taxDisclaimer}.`
      : `مسح دولي شامل لتكلفة جرام وأونصة الذهب ($${formatNum(spotUsd, 2)}) عبر ${rows.length} سوقاً عالمياً وعربياً أمام سلة العملات الرئيسية بتاريخ ${dateKeyCairo}. ${config.taxDisclaimer}.`;

  const content = `
    <h2>مؤشر أسعار الذهب في ${headingLabel} (${dateKeyCairo})</h2>
    <p>ترصد منصة <strong>GoldPulse Live</strong> حركة المعدن النفيس عند مستوى عالمي <strong>$${formatNum(spotUsd, 2)}</strong> للأونصة وفق تغذية <strong>${dataSource}</strong> بتاريخ <strong>${timestampDisplay}</strong>، مع التحويل الفوري للأعيرة الرئيسية (عيار 24 وعيار 21 وعيار 18 والأونصة) بالعملات المحلية.</p>
    <table>
      <thead><tr><th>الدولة / العملة</th><th>عيار 24</th><th>عيار 21</th><th>عيار 18</th><th>الأونصة</th></tr></thead>
      <tbody>${tableRowsHtml}</tbody>
    </table>
    <h2>التوثيق الزمني والتنبيه القانوني</h2>
    <ul>
      <li><strong>حالة المصدر:</strong> تغذية حية (${dataSource})</li>
      <li><strong>وقت الرصد:</strong> ${timestampDisplay}</li>
      <li><strong>التنبيه الضريبي:</strong> ${config.taxDisclaimer}.</li>
    </ul>
  `.trim();

  return {
    available: true,
    title,
    slug,
    shortDescription,
    content,
    seoTitle: `${title.slice(0, 58)} | نبض الذهب مباشر`,
    metaDescription: shortDescription.slice(0, 155),
    internalLinks: [
      { label: 'أسعار الذهب في جميع الدول', path: '/gold-prices' },
      { label: 'أداة مقارنة أسعار الذهب', path: '/gold-prices/compare' },
    ],
    featuredImage:
      report.scope === 'global'
        ? '/assets/goldprice/earth-globe.jpg'
        : '/assets/goldprice/gold-silver-bullion.png',
  };
}

export interface GoldReportDiagnostic {
  key: string;
  scope: string;
  language: string;
  articleId: string;
  status: CmsArticleStatus;
  publicationKey: string;
  spotUsd: number | null;
  dataSource: string;
  updatedAt: string | null;
  fxUpdatedAt: string | null;
  currencyCodes: string[];
  sampleRates: Record<string, number>;
  taxDisclaimerPresent: boolean;
  qualityScore: number;
  qualityPassed: boolean;
}

export interface GenerateGoldReportsResult {
  dateKeyCairo: string;
  spotUsd: number | null;
  updatedAt: string | null;
  fxUpdatedAt?: string | null;
  dataSource: string;
  createdArticles: CmsArticleRecord[];
  skipped: Array<{ key: string; scope: string; reason: string; publicationKey: string }>;
  errors: string[];
  reportDiagnostics?: GoldReportDiagnostic[];
}

/**
 * Generate daily gold price reports across the 6 configured scopes using live server-fetched
 * XAU/USD & FX rates (or verified test fixtures), strictly avoiding fabricated prices or duplicates.
 */
export async function generateDailyGoldReports(opts: {
  actorEmail: string;
  publishStatus?: 'draft' | 'published';
  fixturePrices?: {
    spotUsd: number;
    updatedAt: string;
    fxRates: Record<string, number>;
    unavailableSlugs?: string[];
  };
  dateKeyCairo?: string;
  reportKeys?: string[];
}): Promise<GenerateGoldReportsResult> {
  const actorEmail = opts?.actorEmail || 'scheduler@goldpulselive.com';
  const config = getGoldPublisherConfig();
  const dateKeyCairo = opts?.dateKeyCairo || getCairoDateKey(new Date());
  const requestedPublishStatus: CmsArticleStatus =
    opts?.publishStatus === 'published' && config.autoPublishEnabled === true ? 'published' : 'draft';

  let market: LiveMarketSnapshot;
  if (opts?.fixturePrices) {
    const fp = opts.fixturePrices;
    const validSpot = typeof fp.spotUsd === 'number' && Number.isFinite(fp.spotUsd) && fp.spotUsd > 0;
    const normalizedFx: Record<string, number> = { USD: 1 };
    for (const [k, v] of Object.entries(fp.fxRates || {})) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        normalizedFx[k.toUpperCase()] = v;
      }
    }
    market = {
      spotUsd: validSpot ? Number(fp.spotUsd.toFixed(2)) : null,
      updatedAt: fp.updatedAt || new Date().toISOString(),
      fxUpdatedAt: fp.updatedAt || new Date().toISOString(),
      dataSource: validSpot ? 'Verified Market Feed Snapshot' : 'unavailable',
      fxRates: normalizedFx,
      unavailableSlugs: Array.isArray(fp.unavailableSlugs) ? fp.unavailableSlugs : [],
    };
  } else {
    market = await fetchLiveGoldAndFx();
  }

  const unavailableSlugsSet = new Set((market.unavailableSlugs || []).map((s) => s.toLowerCase()));
  const existingArticles = loadAllCmsArticles();

  const createdArticles: CmsArticleRecord[] = [];
  const skipped: GenerateGoldReportsResult['skipped'] = [];
  const errors: string[] = [];
  const reportDiagnostics: GoldReportDiagnostic[] = [];

  const targetReports = config.targetReports.filter((r) => {
    if (!r.enabled) return false;
    if (opts?.reportKeys && opts.reportKeys.length > 0) {
      return opts.reportKeys.includes(r.key) || opts.reportKeys.includes(r.scope);
    }
    return true;
  });

  for (const report of targetReports) {
    const publicationKey = `gold_daily:${report.scope}:${dateKeyCairo}:${report.language}`;

    // Idempotency guard against existing CMS articles
    const alreadyExists = existingArticles.some(
      (a) => a.publicationKey === publicationKey && a.status !== 'rejected'
    );
    if (alreadyExists) {
      skipped.push({
        key: report.key,
        scope: report.scope,
        reason: 'already_published_for_date',
        publicationKey,
      });
      continue;
    }

    const scopeUnavailable =
      !market.spotUsd ||
      market.spotUsd <= 0 ||
      unavailableSlugsSet.has(report.scope) ||
      (report.scope === 'united-states' && unavailableSlugsSet.has('usa'));

    if (scopeUnavailable && config.unavailableDataPolicy === 'skip') {
      skipped.push({
        key: report.key,
        scope: report.scope,
        reason: 'market_data_unavailable',
        publicationKey,
      });
      continue;
    }

    const built = buildReportContent({
      report,
      config,
      dateKeyCairo,
      spotUsd: market.spotUsd,
      updatedAt: market.updatedAt,
      dataSource: market.dataSource,
      fxRates: market.fxRates,
      unavailableSlugs: unavailableSlugsSet,
      unavailableNoticeOnly: scopeUnavailable && config.unavailableDataPolicy === 'publish_notice',
    });

    if (!built.available && config.unavailableDataPolicy === 'skip') {
      skipped.push({
        key: report.key,
        scope: report.scope,
        reason: 'fx_rate_unavailable',
        publicationKey,
      });
      continue;
    }

    const cleanHtml = sanitizeHtmlContent ? sanitizeHtmlContent(built.content) : built.content;
    const sourceRefs: CmsSourceRef[] = [
      {
        name: market.dataSource || 'GoldPulse Live Live Spot Engine',
        url: 'https://goldpulselive.com/',
        publishedAt: market.updatedAt || new Date().toISOString(),
        verified: Boolean(market.spotUsd && market.spotUsd > 0),
      },
    ];

    const reportCategory =
      report.scope === 'egypt'
        ? 'egypt-local-gold'
        : report.scope === 'saudi-arabia' || report.scope === 'uae' || report.scope === 'arab-countries'
          ? 'arab-markets'
          : 'global-spot-metals';
    const generatedCover = await generateEditorialNewsCoverWebp({
      slug: built.slug,
      title: built.title,
      category: reportCategory,
      scope: report.scope,
      bucket: reportCategory === 'global-spot-metals' ? 'gold_silver_news' : 'local_market_coverage',
      language: report.language,
    });

    const draftPayload: Partial<CmsArticleRecord> = {
      format: 'country_gold_report',
      title: built.title,
      titleEn: report.language === 'en' ? built.title : undefined,
      slug: built.slug,
      shortDescription: built.shortDescription,
      shortDescriptionEn: report.language === 'en' ? built.shortDescription : undefined,
      content: cleanHtml,
      contentEn: report.language === 'en' ? cleanHtml : undefined,
      featuredImage: generatedCover.imageUrl,
      imageAlt: generatedCover.imageAlt,
      category: reportCategory,
      tags: Array.from(new Set([report.scope, dateKeyCairo, 'XAU/USD', ...config.seoKeywords.slice(0, 3)])),
      author: 'GoldPulse Live Market Desk',
      isFeatured: report.scope === 'egypt' || report.scope === 'global',
      isUrgent: false,
      language: report.language,
      seoTitle: built.seoTitle,
      metaDescription: built.metaDescription,
      canonicalUrl: `https://goldpulselive.com/news/${built.slug}`,
      internalLinks: built.internalLinks,
      relatedArticleIds: [],
      sourceReferences: sourceRefs,
      publicationKey,
    };

    const quality = evaluateArticleQualityGate(draftPayload, existingArticles);
    draftPayload.qualityChecks = {
      passed: quality.passed,
      score: quality.score,
      duplicateScore: quality.duplicateScore,
      issues: quality.issues,
    };

    const finalStatus: CmsArticleStatus =
      requestedPublishStatus === 'draft'
        ? 'draft'
        : built.available && quality.passed && quality.score >= 75
          ? 'published'
          : 'awaiting_review';

    try {
      let created = createCmsArticle(
        {
          ...draftPayload,
          status: finalStatus,
          publishedAt: finalStatus === 'published' ? new Date().toISOString() : null,
        },
        actorEmail
      );
      if (finalStatus === 'published' && created.status !== 'published') {
        const transitioned = updateCmsArticle(
          created.id,
          {
            status: 'published',
            publishedAt: new Date().toISOString(),
            reviewerNote: 'Daily Gold Report quality gate passed',
          },
          actorEmail
        );
        if (transitioned) created = transitioned;
      }
      createdArticles.push(created);
      existingArticles.push(created);

      const scopeCurrencies =
        report.scope === 'arab-countries'
          ? COUNTRY_PRICE_META.filter((c) => c.group === 'arab').map((c) => c.currencyCode)
          : report.scope === 'global'
            ? COUNTRY_PRICE_META.map((c) => c.currencyCode)
            : [COUNTRY_PRICE_META.find((c) => c.slug === report.scope)?.currencyCode || 'USD'];
      const sampleRates: Record<string, number> = {};
      for (const code of scopeCurrencies) {
        if (typeof market.fxRates[code] === 'number') {
          sampleRates[code] = market.fxRates[code];
        }
      }
      const taxDisclaimerPresent =
        report.language === 'ar'
          ? built.content.includes(config.taxDisclaimer)
          : built.content.toLowerCase().includes('prices exclude applicable');

      reportDiagnostics.push({
        key: report.key,
        scope: report.scope,
        language: report.language,
        articleId: created.id,
        status: created.status,
        publicationKey,
        spotUsd: market.spotUsd,
        dataSource: market.dataSource,
        updatedAt: market.updatedAt,
        fxUpdatedAt: market.fxUpdatedAt,
        currencyCodes: scopeCurrencies,
        sampleRates,
        taxDisclaimerPresent,
        qualityScore: quality.score,
        qualityPassed: quality.passed,
      });
    } catch (err: any) {
      errors.push(`${report.key}: ${err?.message || 'create_failed'}`);
    }
  }

  try {
    appendAuditLog({
      actorId: actorEmail,
      actorEmail,
      actorRole: 'Admin',
      module: 'gold_publishing',
      action: 'generate_daily_gold_reports',
      targetId: dateKeyCairo,
      newValue: {
        createdCount: createdArticles.length,
        skippedCount: skipped.length,
        errorsCount: errors.length,
        spotUsd: market.spotUsd,
        dataSource: market.dataSource,
      },
      status: errors.length > 0 && createdArticles.length === 0 ? 'failed' : 'success',
    });
  } catch {
    // Non-fatal
  }

  return {
    dateKeyCairo,
    spotUsd: market.spotUsd,
    updatedAt: market.updatedAt,
    fxUpdatedAt: market.fxUpdatedAt,
    dataSource: market.dataSource,
    createdArticles,
    skipped,
    errors,
    reportDiagnostics,
  };
}
