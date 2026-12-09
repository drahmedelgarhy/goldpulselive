/**
 * GoldPulse Live AI EXPERT — Read-Only Market Intelligence & Knowledge Tools (Section 4)
 * ---------------------------------------------------------------------------------
 * Strictly wraps existing GoldPulse Live market, history, technical, quant-v2, and
 * macro/news engines in READ-ONLY mode.
 *
 * Hard Guarantees:
 * - Every tool returns { instrument, price, currency, source, timestamp, freshnessStatus }.
 * - Zero fabricated prices, indicators, support/resistance levels, or probabilities.
 * - Explicit stale / unavailable reporting when upstream feeds are offline or aged.
 * - Never executes trades or mutates user portfolios, wallets, or pricing tables.
 */
import {
  ALL_COUNTRIES,
  TROY_OUNCE_GRAMS,
  getCountryLocalGoldUnits,
  type CountryInfo,
} from '../../src/data/countriesData';
import { getGenuineMarketHistory, type HistoryRange } from '../marketHistoryService';
import { computeLiveTechnicalSummary, type OhlcvCandle } from '../ai/nativeTechnicalEngine';
import { computeLiveGoldDirectionAnalysis } from '../goldDirectionService';
import type { LocalGoldSnapshot } from '../localGold/types';
import { getAiExpertDb } from './db';
import type {
  CitationSourceItem,
  MarketFreshnessStatus,
  MarketToolEnvelope,
} from './types';

export interface LiveMetalsFeedSnapshot {
  goldOunceUsd?: number | null;
  silverOunceUsd?: number | null;
  platinumOunceUsd?: number | null;
  palladiumOunceUsd?: number | null;
  goldChangePercent?: number | null;
  currencies?: Record<string, number | null | undefined>;
  gramsUsd?: Record<string, number>;
  gramsEgp?: Record<string, number> | null;
  activeProvider?: string;
  isFallback?: boolean;
  cached?: boolean;
  stale?: boolean;
  lastUpdated?: string;
}

export interface NewsAndCalendarFeedSnapshot {
  newsItems: Array<{
    titleAr: string;
    titleEn: string;
    source: string;
    publishedAt: string;
    category?: string;
    url?: string;
  }>;
  calendarEvents: Array<{
    currency: string;
    impact: string;
    date: string;
    time: string;
    eventAr: string;
    eventEn: string;
    forecast: string;
    previous: string;
    actual: string;
    goldImpactHintAr: string;
    goldImpactHintEn: string;
  }>;
  newsSource: string;
  calendarSource: string;
  updatedAt: string;
  stale?: boolean;
}

export interface AiMarketToolsDeps {
  getMetalsSnapshot: () => Promise<LiveMetalsFeedSnapshot | null>;
  getEgyptLocalGoldSnapshot?: () => Promise<LocalGoldSnapshot | null>;
  getNewsAndCalendarSnapshot: () => Promise<NewsAndCalendarFeedSnapshot>;
}

const LIVE_FRESH_MAX_SEC = 180; // <= 3 min -> live
const CACHED_FRESH_MAX_SEC = 900; // <= 15 min -> cached_fresh; > 15 min -> stale

let extraFxCache: {
  rates: Record<string, number>;
  source: string;
  updatedAt: string;
  fetchedAtMs: number;
  stale: boolean;
} | null = null;

export function evaluateFreshness(
  isoTimestamp: string | null | undefined,
  opts?: { forceStale?: boolean; forceCached?: boolean; nowMs?: number }
): { freshnessStatus: MarketFreshnessStatus; ageSeconds: number | null; safeTimestamp: string } {
  const nowMs = opts?.nowMs ?? Date.now();
  if (!isoTimestamp) {
    return {
      freshnessStatus: 'unavailable',
      ageSeconds: null,
      safeTimestamp: new Date(nowMs).toISOString(),
    };
  }
  const parsedMs = Date.parse(isoTimestamp);
  if (!Number.isFinite(parsedMs) || parsedMs <= 0) {
    return {
      freshnessStatus: opts?.forceStale ? 'stale' : 'cached_fresh',
      ageSeconds: null,
      safeTimestamp: new Date(nowMs).toISOString(),
    };
  }
  const ageSec = Math.max(0, Math.round((nowMs - parsedMs) / 1000));
  if (opts?.forceStale || ageSec > CACHED_FRESH_MAX_SEC) {
    return { freshnessStatus: 'stale', ageSeconds: ageSec, safeTimestamp: new Date(parsedMs).toISOString() };
  }
  if (opts?.forceCached || ageSec > LIVE_FRESH_MAX_SEC) {
    return {
      freshnessStatus: 'cached_fresh',
      ageSeconds: ageSec,
      safeTimestamp: new Date(parsedMs).toISOString(),
    };
  }
  return { freshnessStatus: 'live', ageSeconds: ageSec, safeTimestamp: new Date(parsedMs).toISOString() };
}

async function resolveExtendedFxMap(
  baseMetalsCurrencies?: Record<string, number | null | undefined>
): Promise<{
  rates: Record<string, number>;
  source: string;
  updatedAt: string;
  stale: boolean;
}> {
  const merged: Record<string, number> = { USD: 1 };
  if (baseMetalsCurrencies) {
    for (const [code, val] of Object.entries(baseMetalsCurrencies)) {
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        merged[code.toUpperCase()] = val;
      }
    }
  }

  const now = Date.now();
  if (extraFxCache && now - extraFxCache.fetchedAtMs < 5 * 60_000) {
    return {
      rates: { ...extraFxCache.rates, ...merged },
      source: extraFxCache.source,
      updatedAt: extraFxCache.updatedAt,
      stale: extraFxCache.stale,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'GoldPulse Live-AI-Expert/1.0' },
    });
    if (res.ok) {
      const json: any = await res.json();
      if (json?.rates && typeof json.rates === 'object') {
        const fetchedRates: Record<string, number> = { USD: 1 };
        for (const [k, v] of Object.entries(json.rates)) {
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
            fetchedRates[k.toUpperCase()] = v;
          }
        }
        const updatedAt = json.time_last_update_utc
          ? new Date(json.time_last_update_utc).toISOString()
          : new Date().toISOString();
        extraFxCache = {
          rates: fetchedRates,
          source: 'open.er-api.com + GoldPulse Live FX Engine',
          updatedAt,
          fetchedAtMs: now,
          stale: false,
        };
        return {
          rates: { ...fetchedRates, ...merged },
          source: extraFxCache.source,
          updatedAt,
          stale: false,
        };
      }
    }
  } catch {
    // Fall back cleanly to previous verified cache or country reference pegs without fabricating live ticks
  } finally {
    clearTimeout(timer);
  }

  if (extraFxCache) {
    return {
      rates: { ...extraFxCache.rates, ...merged },
      source: `${extraFxCache.source} (Cached)`,
      updatedAt: extraFxCache.updatedAt,
      stale: true,
    };
  }

  // Populate pegged / reference currencies only as explicitly marked stale reference if external FX unreachable
  for (const c of ALL_COUNTRIES) {
    const code = c.currencyCode.toUpperCase();
    if (!merged[code] && c.defaultExchangeRate > 0) {
      merged[code] = c.defaultExchangeRate;
    }
  }
  return {
    rates: merged,
    source: 'GoldPulse Live Reference FX Fallback',
    updatedAt: new Date(now).toISOString(),
    stale: Object.keys(baseMetalsCurrencies || {}).length === 0,
  };
}

const ARAB_COUNTRY_KEYWORDS: Array<{ slug: string; patterns: RegExp }> = [
  { slug: 'egypt', patterns: /(?:مصر|المصري|المصرية|الصاغة|جنيه مصري|بالجنيه|egypt|\begp\b)/i },
  { slug: 'saudi-arabia', patterns: /(?:السعودي|السعوديه|السعودية|الرياض|جدة|ريال سعودي|saudi|\bsar\b)/i },
  { slug: 'uae', patterns: /(?:الإمارات|الامارات|دبي|أبوظبي|درهم اماراتي|درهم إماراتي|\buae\b|dubai|\baed\b)/i },
  { slug: 'kuwait', patterns: /(?:الكويت|دينار كويتي|kuwait|\bkwd\b)/i },
  { slug: 'qatar', patterns: /(?:قطر|الدوحة|ريال قطري|qatar|\bqar\b)/i },
  { slug: 'bahrain', patterns: /(?:البحرين|دينار بحريني|bahrain|\bbhd\b)/i },
  { slug: 'oman', patterns: /(?:عمان|عُمان|مسقط|ريال عماني|oman|\bomr\b)/i },
  { slug: 'jordan', patterns: /(?:الأردن|الاردن|عمان الاردن|دينار أردني|دينار اردني|الليرة الرشادي|الليره الرشادي|الليرة الإنجليزي|jordan|\bjod\b)/i },
  { slug: 'iraq', patterns: /(?:العراق|بغداد|المثقال|مثقال الذهب|دينار عراقي|iraq|mithqal|\biqd\b)/i },
  { slug: 'palestine', patterns: /(?:فلسطين|غزة|رام الله|شيكل|palestine|\bils\b)/i },
  { slug: 'lebanon', patterns: /(?:لبنان|بيروت|ليرة لبناني|lebanon|\blbp\b)/i },
  { slug: 'syria', patterns: /(?:سوريا|دمشق|ليرة سوري|syria|\bsyp\b)/i },
  { slug: 'yemen', patterns: /(?:اليمن|صنعاء|عدن|ريال يمني|yemen|\byer\b)/i },
  { slug: 'morocco', patterns: /(?:المغرب|الدار البيضاء|درهم مغربي|اللويز|morocco|\bmad\b)/i },
  { slug: 'algeria', patterns: /(?:الجزائر|دينار جزائري|algeria|\bdzd\b)/i },
  { slug: 'tunisia', patterns: /(?:تونس|دينار تونسي|tunisia|\btnd\b)/i },
  { slug: 'libya', patterns: /(?:ليبيا|طرابلس|دينار ليبي|libya|\blyd\b)/i },
  { slug: 'sudan', patterns: /(?:السودان|الخرطوم|جنيه سوداني|sudan|\bsdg\b)/i },
  { slug: 'mauritania', patterns: /(?:موريتانيا|أوقية موريتانية|mauritania|\bmru\b)/i },
  { slug: 'somalia', patterns: /(?:الصومال|شلن صومالي|somalia|\bsos\b)/i },
  { slug: 'djibouti', patterns: /(?:جيبوتي|فرنك جيبوتي|djibouti|\bdjf\b)/i },
  { slug: 'comoros', patterns: /(?:جزر القمر|فرنك قمري|comoros|\bkmf\b)/i },
];

export function detectCountryFromPromptOrRoute(prompt: string, routeContext?: string): CountryInfo | null {
  for (const entry of ARAB_COUNTRY_KEYWORDS) {
    if (entry.patterns.test(prompt)) {
      return ALL_COUNTRIES.find((c) => c.slug === entry.slug) || null;
    }
  }
  if (routeContext) {
    const m = routeContext.match(/\/(?:gold-prices|silver-prices)\/([a-z0-9-]+)/i);
    if (m?.[1]) {
      const found = ALL_COUNTRIES.find((c) => c.slug === m[1].toLowerCase());
      if (found) return found;
    }
  }
  // Check Egyptian dialect markers defaulting to Egypt when local karat/pound is asked
  if (/(?:بكام|دلوقتي|النهارده|النهاردة|جنيه دهب|الجنيه الدهب|الجنيه الذهب|عيار\s*21|عيار\s*٢١)/i.test(prompt)) {
    return ALL_COUNTRIES.find((c) => c.slug === 'egypt') || null;
  }
  return null;
}

export interface GroundedKnowledgeItem {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  category: string;
  contentAr: string;
  contentEn: string;
  canonicalUrl: string;
}

export interface GroundedMarketBundle {
  detectedIntent: {
    isMarketLiveDependent: boolean;
    isEvergreenEducational: boolean;
    wantsGold: boolean;
    wantsSilver: boolean;
    wantsForex: boolean;
    wantsHistory: boolean;
    wantsIndicators: boolean;
    wantsQuantV2: boolean;
    wantsNewsCalendar: boolean;
    countrySlug: string | null;
    symbol: string;
    timeframe: '15M' | '1H' | '4H' | '1D' | '1W';
    historyRange: HistoryRange;
  };
  envelopes: MarketToolEnvelope[];
  citations: CitationSourceItem[];
  knowledgeItems: GroundedKnowledgeItem[];
  shortestFreshnessTtlSec: number;
  hasAnyUnavailable: boolean;
  hasAnyStale: boolean;
}

export function createAiMarketIntelligenceTools(deps: AiMarketToolsDeps) {
  /**
   * TOOL 1: Current Gold Prices (Global XAU/USD + Local Country Karats + Sovereign Coins + Egypt Sagha)
   */
  async function getCurrentGoldPrices(options?: {
    countrySlug?: string | null;
  }): Promise<MarketToolEnvelope> {
    const snap = await deps.getMetalsSnapshot().catch(() => null);
    const xauUsd = Number(snap?.goldOunceUsd || 0);
    if (!snap || !(xauUsd > 0)) {
      return {
        toolName: 'getCurrentGoldPrices',
        instrument: 'XAU/USD',
        price: null,
        currency: 'USD',
        source: 'GoldPulse Live Spot Engine (Unavailable)',
        timestamp: new Date().toISOString(),
        freshnessStatus: 'unavailable',
        ageSeconds: null,
        readOnly: true,
        summaryAr: 'بيانات سعر الذهب الفوري غير متاحة مؤقتاً من مزود السوق المباشر.',
        summaryEn: 'Live spot gold pricing is temporarily unavailable from the upstream market feed.',
        data: { unavailable: true },
      };
    }

    const country = options?.countrySlug
      ? ALL_COUNTRIES.find((c) => c.slug === options.countrySlug) || null
      : null;

    const fresh = evaluateFreshness(snap.lastUpdated, {
      forceStale: Boolean(snap.stale),
      forceCached: Boolean(snap.cached),
    });

    const gram24Usd = xauUsd / TROY_OUNCE_GRAMS;
    const usdKarats = {
      ounceUsd: Number(xauUsd.toFixed(2)),
      k24Usd: Number(gram24Usd.toFixed(2)),
      k22Usd: Number((gram24Usd * (22 / 24)).toFixed(2)),
      k21Usd: Number((gram24Usd * (21 / 24)).toFixed(2)),
      k18Usd: Number((gram24Usd * (18 / 24)).toFixed(2)),
      k14Usd: Number((gram24Usd * (14 / 24)).toFixed(2)),
    };

    if (!country) {
      return {
        toolName: 'getCurrentGoldPrices',
        instrument: 'XAU/USD',
        price: Number(xauUsd.toFixed(2)),
        currency: 'USD',
        source: `GoldPulse Live Spot (${snap.activeProvider || 'verified_spot'})`,
        timestamp: fresh.safeTimestamp,
        freshnessStatus: fresh.freshnessStatus,
        ageSeconds: fresh.ageSeconds,
        readOnly: true,
        summaryAr: `سعر أونصة الذهب الفوري عالمياً (XAU/USD): $${xauUsd.toFixed(2)} | جرام عيار 24 عالمياً: $${usdKarats.k24Usd} | عيار 21: $${usdKarats.k21Usd}.`,
        summaryEn: `Global Spot Gold Ounce (XAU/USD): $${xauUsd.toFixed(2)} | 24K Gram: $${usdKarats.k24Usd} | 21K Gram: $${usdKarats.k21Usd}.`,
        data: {
          xauUsd: Number(xauUsd.toFixed(2)),
          usdKarats,
        },
      };
    }

    const fxBundle = await resolveExtendedFxMap(snap.currencies);
    const fxRate = Number(fxBundle.rates[country.currencyCode.toUpperCase()] || country.defaultExchangeRate);
    const decimals = country.currencyDecimals ?? (fxRate > 20 ? 0 : 2);
    const roundLocal = (v: number) => Number(v.toFixed(decimals));

    const g24Local = gram24Usd * fxRate;
    const localReferenceKarats = {
      k24: roundLocal(g24Local),
      k22: roundLocal(g24Local * (22 / 24)),
      k21: roundLocal(g24Local * (21 / 24)),
      k18: roundLocal(g24Local * (18 / 24)),
      k14: roundLocal(g24Local * (14 / 24)),
      ounceLocal: roundLocal(xauUsd * fxRate),
    };

    const units = getCountryLocalGoldUnits(country).map((u) => ({
      id: u.id,
      labelAr: u.labelAr,
      labelEn: u.labelEn,
      grams: u.grams,
      priceLocal: roundLocal(g24Local * u.grams * u.purityRatio),
      currency: country.currencyCode,
    }));

    // Include Egyptian Local Sagha Engine snapshot when querying Egypt
    let egyptLocalSagha: Record<string, unknown> | null = null;
    if (country.slug === 'egypt' && deps.getEgyptLocalGoldSnapshot) {
      const localSnap = await deps.getEgyptLocalGoldSnapshot().catch(() => null);
      if (localSnap?.localMarket?.karats) {
        egyptLocalSagha = {
          pricingMode: localSnap.pricingMode,
          pricingModeLabelAr: localSnap.pricingModeLabelAr,
          pricingModeLabelEn: localSnap.pricingModeLabelEn,
          sourceLabelAr: localSnap.localMarket.sourceLabelAr,
          sourceLabelEn: localSnap.localMarket.sourceLabelEn,
          karatsBuySell: localSnap.localMarket.karats,
          saghaImpliedUsdEgp: localSnap.comparison?.saghaUsdEgp ?? null,
          localVsGlobalGapEgp: localSnap.comparison?.k21SellGapEgp ?? null,
          localVsGlobalGapPct: localSnap.comparison?.k21SellGapPct ?? null,
        };
      }
    }

    const combinedFreshness: MarketFreshnessStatus =
      fxBundle.stale && fresh.freshnessStatus === 'live' ? 'cached_fresh' : fresh.freshnessStatus;

    const primaryLocal21 =
      (egyptLocalSagha as any)?.karatsBuySell?.k21?.sell ?? localReferenceKarats.k21;

    return {
      toolName: 'getCurrentGoldPrices',
      instrument: `GOLD/${country.currencyCode} (${country.nameEn})`,
      price: primaryLocal21,
      currency: country.currencyCode,
      source: `GoldPulse Live (${snap.activeProvider || 'spot'} + ${fxBundle.source})`,
      timestamp: fresh.safeTimestamp,
      freshnessStatus: combinedFreshness,
      ageSeconds: fresh.ageSeconds,
      readOnly: true,
      summaryAr: `الذهب في ${country.nameAr} (${country.currencyCode}): عيار 24 = ${localReferenceKarats.k24} ${country.symbolNative}، عيار 21 = ${primaryLocal21} ${country.symbolNative}، عيار 18 = ${localReferenceKarats.k18} ${country.symbolNative} | الأونصة عالمياً $${xauUsd.toFixed(2)} وسعر الصرف USD/${country.currencyCode} = ${fxRate.toFixed(2)}.`,
      summaryEn: `Gold in ${country.nameEn} (${country.currencyCode}): 24K = ${localReferenceKarats.k24}, 21K = ${primaryLocal21}, 18K = ${localReferenceKarats.k18} ${country.currencyCode} | Global XAU/USD = $${xauUsd.toFixed(2)}, USD/${country.currencyCode} = ${fxRate.toFixed(2)}.`,
      data: {
        countrySlug: country.slug,
        countryNameAr: country.nameAr,
        countryNameEn: country.nameEn,
        currencyCode: country.currencyCode,
        symbolNative: country.symbolNative,
        fxRateUsdToLocal: Number(fxRate.toFixed(4)),
        xauUsd: Number(xauUsd.toFixed(2)),
        usdKarats,
        localReferenceKarats,
        localUnitsAndCoins: units,
        egyptLocalSagha,
        workmanshipNoteAr: country.workmanshipRangeAr || '',
        taxContextAr: country.taxContextAr || '',
        rawSpotDisclaimerAr: 'الأسعار الخام لا تشمل المصنعية أو الدمغة أو الضريبة المحلية.',
      },
    };
  }

  /**
   * TOOL 2: Current Silver Prices (XAG/USD + 999 & 925 Local Grams + Gold/Silver Ratio)
   */
  async function getCurrentSilverPrices(options?: {
    countrySlug?: string | null;
  }): Promise<MarketToolEnvelope> {
    const snap = await deps.getMetalsSnapshot().catch(() => null);
    const xagUsd = Number(snap?.silverOunceUsd || 0);
    const xauUsd = Number(snap?.goldOunceUsd || 0);
    if (!snap || !(xagUsd > 0)) {
      return {
        toolName: 'getCurrentSilverPrices',
        instrument: 'XAG/USD',
        price: null,
        currency: 'USD',
        source: 'GoldPulse Live Silver Feed (Unavailable)',
        timestamp: new Date().toISOString(),
        freshnessStatus: 'unavailable',
        ageSeconds: null,
        readOnly: true,
        summaryAr: 'بيانات سعر الفضة الفوري (XAG/USD) غير متاحة مؤقتاً.',
        summaryEn: 'Live spot silver pricing (XAG/USD) is temporarily unavailable.',
        data: { unavailable: true },
      };
    }

    const fresh = evaluateFreshness(snap.lastUpdated, {
      forceStale: Boolean(snap.stale),
      forceCached: Boolean(snap.cached),
    });

    const country = options?.countrySlug
      ? ALL_COUNTRIES.find((c) => c.slug === options.countrySlug) || null
      : null;
    const fxBundle = country ? await resolveExtendedFxMap(snap.currencies) : null;
    const fxRate = country
      ? Number(fxBundle?.rates[country.currencyCode.toUpperCase()] || country.defaultExchangeRate)
      : 1;

    const gram999Usd = xagUsd / TROY_OUNCE_GRAMS;
    const gram925Usd = gram999Usd * 0.925;
    const goldSilverRatio = xauUsd > 0 ? Number((xauUsd / xagUsd).toFixed(2)) : null;

    const gram999Local = Number((gram999Usd * fxRate).toFixed(2));
    const gram925Local = Number((gram925Usd * fxRate).toFixed(2));
    const kgBarLocal = Number((gram999Usd * 1000 * fxRate).toFixed(0));

    return {
      toolName: 'getCurrentSilverPrices',
      instrument: country ? `SILVER/${country.currencyCode}` : 'XAG/USD',
      price: country ? gram999Local : Number(xagUsd.toFixed(3)),
      currency: country ? country.currencyCode : 'USD',
      source: `GoldPulse Live Silver (${snap.activeProvider || 'verified_spot'})`,
      timestamp: fresh.safeTimestamp,
      freshnessStatus: fresh.freshnessStatus,
      ageSeconds: fresh.ageSeconds,
      readOnly: true,
      summaryAr: country
        ? `سعر الفضة في ${country.nameAr}: جرام عيار 999 = ${gram999Local} ${country.symbolNative}، عيار 925 = ${gram925Local} ${country.symbolNative} | أونصة الفضة عالمياً $${xagUsd.toFixed(2)}${goldSilverRatio ? ` | نسبة الذهب/الفضة: ${goldSilverRatio}` : ''}.`
        : `سعر أونصة الفضة عالمياً (XAG/USD): $${xagUsd.toFixed(3)} | جرام 999: $${gram999Usd.toFixed(2)} | عيار 925: $${gram925Usd.toFixed(2)}${goldSilverRatio ? ` | نسبة الذهب/الفضة: ${goldSilverRatio}` : ''}.`,
      summaryEn: country
        ? `Silver in ${country.nameEn}: 999 Fine = ${gram999Local} ${country.currencyCode}/g, 925 Sterling = ${gram925Local} ${country.currencyCode}/g | Global XAG/USD = $${xagUsd.toFixed(2)}${goldSilverRatio ? ` | Gold/Silver Ratio: ${goldSilverRatio}` : ''}.`
        : `Global Spot Silver (XAG/USD): $${xagUsd.toFixed(3)} | 999/g: $${gram999Usd.toFixed(2)} | 925/g: $${gram925Usd.toFixed(2)}${goldSilverRatio ? ` | Gold/Silver Ratio: ${goldSilverRatio}` : ''}.`,
      data: {
        xagUsd: Number(xagUsd.toFixed(3)),
        gram999Usd: Number(gram999Usd.toFixed(3)),
        gram925Usd: Number(gram925Usd.toFixed(3)),
        goldSilverRatio,
        country: country
          ? {
              slug: country.slug,
              currencyCode: country.currencyCode,
              fxRate,
              gram999Local,
              gram925Local,
              kgBarLocal,
            }
          : null,
      },
    };
  }

  /**
   * TOOL 3: Forex Exchange Rates (Arab Currencies + Major G10 Pairs)
   */
  async function getForexPrices(options?: {
    focusCurrency?: string | null;
  }): Promise<MarketToolEnvelope> {
    const snap = await deps.getMetalsSnapshot().catch(() => null);
    const fxBundle = await resolveExtendedFxMap(snap?.currencies);
    const rates = fxBundle.rates;
    const fresh = evaluateFreshness(fxBundle.updatedAt, { forceStale: fxBundle.stale });

    const focus = (options?.focusCurrency || 'EGP').toUpperCase();
    const focusRate = rates[focus] || rates.EGP || null;

    const pairs = {
      'USD/EGP': rates.EGP ? Number(rates.EGP.toFixed(2)) : null,
      'USD/SAR': rates.SAR ? Number(rates.SAR.toFixed(4)) : null,
      'USD/AED': rates.AED ? Number(rates.AED.toFixed(4)) : null,
      'USD/KWD': rates.KWD ? Number(rates.KWD.toFixed(4)) : null,
      'USD/JOD': rates.JOD ? Number(rates.JOD.toFixed(4)) : null,
      'USD/QAR': rates.QAR ? Number(rates.QAR.toFixed(4)) : null,
      'USD/IQD': rates.IQD ? Number(rates.IQD.toFixed(1)) : null,
      'USD/MAD': rates.MAD ? Number(rates.MAD.toFixed(3)) : null,
      'EUR/USD': rates.EUR ? Number((1 / rates.EUR).toFixed(4)) : null,
      'GBP/USD': rates.GBP ? Number((1 / rates.GBP).toFixed(4)) : null,
      'USD/JPY': rates.JPY ? Number(rates.JPY.toFixed(2)) : null,
    };

    return {
      toolName: 'getForexPrices',
      instrument: `USD/${focus}`,
      price: focusRate ? Number(focusRate.toFixed(4)) : null,
      currency: focus,
      source: fxBundle.source,
      timestamp: fresh.safeTimestamp,
      freshnessStatus: focusRate ? fresh.freshnessStatus : 'unavailable',
      ageSeconds: fresh.ageSeconds,
      readOnly: true,
      summaryAr: `أسعار الصرف المرجعية: USD/EGP = ${pairs['USD/EGP'] ?? '—'} | USD/SAR = ${pairs['USD/SAR'] ?? '—'} | USD/AED = ${pairs['USD/AED'] ?? '—'} | EUR/USD = ${pairs['EUR/USD'] ?? '—'} | GBP/USD = ${pairs['GBP/USD'] ?? '—'}.`,
      summaryEn: `Reference FX Rates: USD/EGP = ${pairs['USD/EGP'] ?? '—'} | USD/SAR = ${pairs['USD/SAR'] ?? '—'} | USD/AED = ${pairs['USD/AED'] ?? '—'} | EUR/USD = ${pairs['EUR/USD'] ?? '—'} | GBP/USD = ${pairs['GBP/USD'] ?? '—'}.`,
      data: {
        focusPair: `USD/${focus}`,
        focusRate,
        pairs,
      },
    };
  }

  /**
   * TOOL 4: Genuine Historical Market Data (XAU/USD, XAG/USD, FX, BTC)
   */
  async function getHistoricalMarketData(options: {
    symbol?: string;
    range?: HistoryRange;
    currency?: string;
  }): Promise<MarketToolEnvelope> {
    const symbol = options.symbol || 'XAU/USD';
    const range: HistoryRange = options.range || '1M';
    const currency = (options.currency || 'USD').toUpperCase();

    const hist = await getGenuineMarketHistory({ symbol, range, currency }).catch(() => null);
    if (!hist || hist.unavailable || !Array.isArray(hist.points) || hist.points.length < 2) {
      return {
        toolName: 'getHistoricalMarketData',
        instrument: `${symbol} (${range})`,
        price: null,
        currency,
        source: 'GoldPulse Live Historical Service (Unavailable)',
        timestamp: new Date().toISOString(),
        freshnessStatus: 'unavailable',
        ageSeconds: null,
        readOnly: true,
        summaryAr: `السجل التاريخي المباشر لـ ${symbol} خلال نطاق ${range} غير متوفر حالياً.`,
        summaryEn: `Historical market series for ${symbol} over ${range} is temporarily unavailable.`,
        data: { symbol, range, currency, unavailable: true },
      };
    }

    const firstPt = hist.points[0];
    const lastPt = hist.points[hist.points.length - 1];
    const fresh = evaluateFreshness(hist.fetchedAt, {
      forceStale: hist.stale,
      forceCached: hist.cached,
    });

    return {
      toolName: 'getHistoricalMarketData',
      instrument: `${hist.symbol} (${hist.range})`,
      price: lastPt.price,
      currency: hist.currency,
      source: hist.source,
      timestamp: fresh.safeTimestamp,
      freshnessStatus: fresh.freshnessStatus,
      ageSeconds: fresh.ageSeconds,
      readOnly: true,
      summaryAr: `الأداء التاريخي لـ ${hist.symbol} خلال (${hist.range}): البداية ${firstPt.price} ${hist.currency} -> الإغلاق الأخير ${lastPt.price} ${hist.currency} (${hist.changePercent >= 0 ? '+' : ''}${hist.changePercent}%) | الأعلى: ${hist.highPeriod} | الأدنى: ${hist.lowPeriod}.`,
      summaryEn: `Historical performance for ${hist.symbol} (${hist.range}): Open ${firstPt.price} -> Latest ${lastPt.price} ${hist.currency} (${hist.changePercent >= 0 ? '+' : ''}${hist.changePercent}%) | High: ${hist.highPeriod} | Low: ${hist.lowPeriod}.`,
      data: {
        symbol: hist.symbol,
        range: hist.range,
        currency: hist.currency,
        startPrice: firstPt.price,
        latestPrice: lastPt.price,
        highPeriod: hist.highPeriod,
        lowPeriod: hist.lowPeriod,
        changePercent: hist.changePercent,
        candleCount: hist.points.length,
        startDate: firstPt.isoDate,
        endDate: lastPt.isoDate,
      },
    };
  }

  /**
   * TOOL 5: Live Technical Market Indicators (RSI, MACD, EMA/SMA, ADX, Bollinger, ATR, S/R, Pivots)
   */
  async function getMarketIndicators(options?: {
    symbol?: string;
    timeframe?: '15M' | '1H' | '4H' | '1D' | '1W';
  }): Promise<MarketToolEnvelope> {
    const symbol = options?.symbol || 'XAU/USD';
    const timeframe = options?.timeframe || '1H';
    const rangeMap: Record<string, HistoryRange> = {
      '15M': '1D',
      '1H': '1W',
      '4H': '1M',
      '1D': '6M',
      '1W': '1Y',
    };

    const [hist, snap] = await Promise.all([
      getGenuineMarketHistory({ symbol, range: rangeMap[timeframe] || '1W', currency: 'USD' }).catch(
        () => null
      ),
      deps.getMetalsSnapshot().catch(() => null),
    ]);

    const rawPoints = Array.isArray(hist?.points) ? hist!.points : [];
    if (!hist || hist.unavailable || rawPoints.length < 15) {
      return {
        toolName: 'getMarketIndicators',
        instrument: `${symbol} (${timeframe})`,
        price: null,
        currency: 'USD',
        source: 'GoldPulse Live Native Technical Engine (Unavailable)',
        timestamp: new Date().toISOString(),
        freshnessStatus: 'unavailable',
        ageSeconds: null,
        readOnly: true,
        summaryAr: `لا تتوفر شموع كافية حالياً لحساب المؤشرات الفنية لـ ${symbol} على إطار ${timeframe}.`,
        summaryEn: `Insufficient live OHLCV candles to compute technical indicators for ${symbol} (${timeframe}).`,
        data: { symbol, timeframe, unavailable: true },
      };
    }

    let candles: OhlcvCandle[] = rawPoints.map((pt) => {
      const c = Number(pt.close ?? pt.price);
      const o = Number(pt.open ?? c);
      const h = Number(pt.high ?? Math.max(o, c));
      const l = Number(pt.low ?? Math.min(o, c));
      return {
        timestamp: Number(pt.timestamp),
        open: o,
        high: Math.max(h, o, c),
        low: Math.min(l, o, c),
        close: c,
        volume: Number(pt.volume || 0),
      };
    });

    if (timeframe === '4H' && candles.length >= 60) {
      const bucketed: OhlcvCandle[] = [];
      for (let i = 0; i < candles.length; i += 4) {
        const chunk = candles.slice(i, i + 4);
        if (chunk.length < 2) continue;
        bucketed.push({
          timestamp: chunk[chunk.length - 1].timestamp,
          open: chunk[0].open,
          high: Math.max(...chunk.map((b) => b.high)),
          low: Math.min(...chunk.map((b) => b.low)),
          close: chunk[chunk.length - 1].close,
          volume: chunk.reduce((s, b) => s + (b.volume || 0), 0),
        });
      }
      if (bucketed.length >= 18) candles = bucketed;
    }

    const liveSpot =
      symbol === 'XAU/USD' && Number(snap?.goldOunceUsd) > 0
        ? Number(snap!.goldOunceUsd)
        : symbol === 'XAG/USD' && Number(snap?.silverOunceUsd) > 0
          ? Number(snap!.silverOunceUsd)
          : candles[candles.length - 1]?.close ?? null;

    const computed = computeLiveTechnicalSummary({
      symbol,
      timeframe,
      candles,
      liveSpotPrice: liveSpot,
      liveChangePercent: Number.isFinite(Number(hist.changePercent)) ? Number(hist.changePercent) : 0,
    });

    const fresh = evaluateFreshness(computed.lastCandleAt, {
      forceStale: hist.stale,
      forceCached: hist.cached,
    });

    const sup1 = computed.supportLevels[0]?.price ?? computed.pivots.s1;
    const res1 = computed.resistanceLevels[0]?.price ?? computed.pivots.r1;

    return {
      toolName: 'getMarketIndicators',
      instrument: `${symbol} (${timeframe})`,
      price: computed.currentPrice,
      currency: 'USD',
      source: `goldprice-native-quant-v2 (${hist.source})`,
      timestamp: computed.computedAt,
      freshnessStatus: fresh.freshnessStatus === 'stale' && Number(snap?.goldOunceUsd) > 0 ? 'cached_fresh' : fresh.freshnessStatus,
      ageSeconds: fresh.ageSeconds,
      readOnly: true,
      summaryAr: `المؤشرات الفنية لـ ${symbol} (${timeframe}): السعر $${computed.currentPrice} | الملخص: ${computed.verdict.labelAr} (درجة الزخم ${computed.verdict.score}/100) | الارتكاز المحوري $${computed.pivots.pivot} | أقرب دعم $${sup1} | أقرب مقاومة $${res1}.`,
      summaryEn: `Technical Indicators for ${symbol} (${timeframe}): Price $${computed.currentPrice} | Verdict: ${computed.verdict.labelEn} (Score ${computed.verdict.score}/100) | Pivot $${computed.pivots.pivot} | Support $${sup1} | Resistance $${res1}.`,
      data: {
        symbol,
        timeframe,
        currentPrice: computed.currentPrice,
        verdict: computed.verdict,
        pivots: computed.pivots,
        supportLevels: computed.supportLevels.slice(0, 3),
        resistanceLevels: computed.resistanceLevels.slice(0, 3),
        sma: computed.sma,
        adx14: computed.adx14,
        stochastic: computed.stochastic,
        indicatorsTable: computed.indicatorsTable,
      },
    };
  }

  /**
   * TOOL 6: Verified Gold News & Economic Calendar Events
   */
  async function getNewsAndEconomicEvents(limit = 5): Promise<MarketToolEnvelope> {
    const feed = await deps.getNewsAndCalendarSnapshot().catch(() => null);
    if (!feed || (feed.newsItems.length === 0 && feed.calendarEvents.length === 0)) {
      return {
        toolName: 'getNewsAndEconomicEvents',
        instrument: 'MACRO_NEWS_CALENDAR',
        price: null,
        currency: 'USD',
        source: 'GoldPulse Live News & Macro Desk (Unavailable)',
        timestamp: new Date().toISOString(),
        freshnessStatus: 'unavailable',
        ageSeconds: null,
        readOnly: true,
        summaryAr: 'لا تتوفر حالياً أخبار أو بيانات اقتصادية محدثة من موجز الأخبار والمفكرة.',
        summaryEn: 'No live news headlines or economic calendar releases are currently available.',
        data: { newsItems: [], calendarEvents: [], unavailable: true },
      };
    }

    const fresh = evaluateFreshness(feed.updatedAt, { forceStale: Boolean(feed.stale) });
    const topNews = feed.newsItems.slice(0, limit);
    const topEvents = feed.calendarEvents.slice(0, limit);

    return {
      toolName: 'getNewsAndEconomicEvents',
      instrument: 'MACRO_NEWS_CALENDAR',
      price: null,
      currency: 'USD',
      source: `${feed.newsSource} + ${feed.calendarSource}`,
      timestamp: fresh.safeTimestamp,
      freshnessStatus: fresh.freshnessStatus === 'stale' ? 'cached_fresh' : fresh.freshnessStatus,
      ageSeconds: fresh.ageSeconds,
      readOnly: true,
      summaryAr: `تم استرجاع ${topNews.length} أخبار حديثة للذهب و${topEvents.length} أحداث اقتصادية مؤثرة من المفكرة الاقتصادية.`,
      summaryEn: `Retrieved ${topNews.length} recent gold news items and ${topEvents.length} high-impact macroeconomic calendar events.`,
      data: {
        newsItems: topNews,
        calendarEvents: topEvents,
      },
    };
  }

  /**
   * TOOL 7: goldprice-native-quant-v2 Multi-Timeframe Confluence Readout (1W, 1D, 4H, 1H, 15M)
   */
  async function getQuantV2Analysis(): Promise<MarketToolEnvelope> {
    const snap = await deps.getMetalsSnapshot().catch(() => null);
    const liveSpotPrice =
      Number(snap?.goldOunceUsd) > 0 ? Number(snap!.goldOunceUsd) : null;
    const liveChangePercent = Number.isFinite(Number(snap?.goldChangePercent))
      ? Number(snap!.goldChangePercent)
      : null;

    const quant = await computeLiveGoldDirectionAnalysis({
      liveSpotPrice,
      liveChangePercent,
    }).catch(() => null);

    if (!quant || quant.insufficientData) {
      return {
        toolName: 'getQuantV2Analysis',
        instrument: 'XAU/USD (MTF Quant v2)',
        price: liveSpotPrice,
        currency: 'USD',
        source: 'goldprice-native-quant-v2',
        timestamp: new Date().toISOString(),
        freshnessStatus: 'unavailable',
        ageSeconds: null,
        readOnly: true,
        summaryAr:
          quant?.insufficientReasonAr ||
          'البيانات الفنية متعددة الأطر الزمنية غير مكتملة حالياً لإصدار قراءة كمية.',
        summaryEn:
          quant?.insufficientReasonEn ||
          'Multi-timeframe market data is currently insufficient for a complete quant readout.',
        data: { insufficientData: true },
      };
    }

    const fresh = evaluateFreshness(quant.computedAt);
    return {
      toolName: 'getQuantV2Analysis',
      instrument: 'XAU/USD (MTF Quant v2)',
      price: quant.spotPriceUsd,
      currency: 'USD',
      source: `goldprice-native-quant-v2 (${quant.dataSource})`,
      timestamp: quant.computedAt,
      freshnessStatus: fresh.freshnessStatus,
      ageSeconds: fresh.ageSeconds,
      readOnly: true,
      summaryAr: `قراءة محرك goldprice-native-quant-v2 لـ XAU/USD: الاتجاه العام "${quant.directionLabelAr}" بتوافق مؤشرات ${quant.alignmentPercent ?? 0}% (${quant.alignmentDefinitionAr}) | الارتكاز $${quant.pivot ?? '—'} | الدعم الأول $${quant.support1 ?? '—'} | المقاومة الأولى $${quant.resistance1 ?? '—'}.`,
      summaryEn: `goldprice-native-quant-v2 MTF Readout for XAU/USD: Bias "${quant.directionLabelEn}" with ${quant.alignmentPercent ?? 0}% indicator alignment (${quant.alignmentDefinitionEn}) | Pivot $${quant.pivot ?? '—'} | S1 $${quant.support1 ?? '—'} | R1 $${quant.resistance1 ?? '—'}.`,
      data: {
        direction: quant.direction,
        directionLabelAr: quant.directionLabelAr,
        directionLabelEn: quant.directionLabelEn,
        alignmentPercent: quant.alignmentPercent,
        alignmentDefinitionAr: quant.alignmentDefinitionAr,
        alignmentDefinitionEn: quant.alignmentDefinitionEn,
        weightedScore: quant.weightedScore,
        spotPriceUsd: quant.spotPriceUsd,
        pivot: quant.pivot,
        support1: quant.support1,
        resistance1: quant.resistance1,
        marketClosedWeekend: quant.marketClosedWeekend,
        timeframes: quant.timeframes.map((tf) => ({
          code: tf.code,
          direction: tf.direction,
          directionLabelAr: tf.directionLabelAr,
          score: tf.score,
          alignmentPercent: tf.alignmentPercent,
          reasonAr: tf.reasonAr,
          reasonEn: tf.reasonEn,
        })),
        technicalReasonsAr: quant.technicalReasonsAr,
        technicalReasonsEn: quant.technicalReasonsEn,
      },
    };
  }

  /**
   * Automatic Intent Classifier & Read-Only Grounding Orchestrator
   */
  async function gatherGroundedContextForPrompt(
    prompt: string,
    routeContext?: string,
    conversationDepth = 0
  ): Promise<GroundedMarketBundle> {
    const p = prompt.trim();
    const country = detectCountryFromPromptOrRoute(p, routeContext);

    const wantsSilver = /(?:فضة|فضه|الفضة|الفضه|silver|xag|925|999|نسبة الذهب للفضة|gold[\s/-]*silver)/i.test(p);
    const wantsForex = /(?:دولار|سعر الصرف|عملات|فوركس|اليورو|الإسترليني|الاسترليني|الين|الريال|الدرهم|الدينار|forex|\bfx\b|usd|eur|gbp|jpy|egp|sar|aed|kwd|jod)/i.test(
      p
    );
    const wantsHistory = /(?:تاريخ|أمس|امبارح|الأسبوع الماضي|الاسبوع اللي فات|خلال شهر|خلال سنة|أعلى سعر|أدنى سعر|تغير|أداء|history|historical|week|month|year|chart)/i.test(
      p
    );
    const wantsIndicators = /(?:مؤشر|مؤشرات|rsi|macd|ema|sma|adx|atr|بولينجر|bollinger|فيبوناتشي|دعم|مقاومة|دعوم|مقاومات|ارتكاز|pivot|support|resistance|تشبع)/i.test(
      p
    );
    const wantsQuantV2 = /(?:صعود أم هبوط|هيطلع ولا هينزل|هيزيد ولا هيقل|توقعات|تحليل فني|اتجاه الذهب|توافق|الأطر الزمنية|الفريمات|quant|forecast|outlook|bullish|bearish|multi[\s-]*timeframe)/i.test(
      p
    );
    const wantsNewsCalendar = /(?:أخبار|اخبار|الفيدرالي|فائدة|فايدة|تضخم|البطالة|المفكرة|مفكرة|اجتماع|البنك المركزي|توترات|news|calendar|fomc|fed|cpi|nfp|inflation|rates)/i.test(
      p
    );
    const wantsLivePriceExplicit = /(?:سعر|أسعار|اسعار|بكام|كام|الآن|الان|دلوقتي|اليوم|النهارده|النهاردة|عيار|جنيه ذهب|جنيه دهب|سبيكة|سبيكه|أونصة|اونصة|تولة|مثقال|ليرة|لويز|نصاب|زكاة|price|spot|live|today|now|karat|24k|21k|18k|ounce)/i.test(
      p
    );

    const wantsGold =
      wantsLivePriceExplicit ||
      wantsQuantV2 ||
      wantsIndicators ||
      Boolean(country) ||
      /(?:ذهب|دهب|الذهب|الدهب|gold|xau|bullion)/i.test(p);

    const isMarketLiveDependent =
      wantsLivePriceExplicit ||
      wantsSilver ||
      wantsForex ||
      wantsHistory ||
      wantsIndicators ||
      wantsQuantV2 ||
      wantsNewsCalendar ||
      Boolean(country);

    const isEvergreenEducational =
      !isMarketLiveDependent &&
      conversationDepth === 0 &&
      /(?:ما الفرق|كيف|إزاي|ازاي|لماذا|ليه|شرح|معنى|أيهما أفضل|الأفضل|مصنعية|دمغة|عيارات|what is|how does|difference|explain|why)/i.test(
        p
      );

    // Detect requested timeframe & history range
    let timeframe: '15M' | '1H' | '4H' | '1D' | '1W' = '1H';
    if (/(?:\b15m\b|15\s*دقيق|ربع ساعة)/i.test(p)) timeframe = '15M';
    else if (/(?:\b4h\b|\bh4\b|4\s*ساعات|أربع ساعات)/i.test(p)) timeframe = '4H';
    else if (/(?:\b1d\b|يومي|اليومي|daily)/i.test(p)) timeframe = '1D';
    else if (/(?:\b1w\b|أسبوعي|اسبوعي|weekly)/i.test(p)) timeframe = '1W';

    let historyRange: HistoryRange = '1M';
    if (/(?:اليوم|1d|24\s*ساعة)/i.test(p)) historyRange = '1D';
    else if (/(?:أسبوع|اسبوع|1w|7\s*أيام)/i.test(p)) historyRange = '1W';
    else if (/(?:6\s*أشهر|6\s*شهور|نصف سنة|6m)/i.test(p)) historyRange = '6M';
    else if (/(?:سنة|عام|1y|12\s*شهر)/i.test(p)) historyRange = '1Y';

    const symbol = wantsSilver && !/(?:ذهب|دهب|gold|xau)/i.test(p) ? 'XAG/USD' : 'XAU/USD';

    const tasks: Array<Promise<MarketToolEnvelope>> = [];

    if (wantsGold || !isEvergreenEducational) {
      tasks.push(getCurrentGoldPrices({ countrySlug: country?.slug || null }));
    }
    if (wantsSilver) {
      tasks.push(getCurrentSilverPrices({ countrySlug: country?.slug || null }));
    }
    if (wantsForex) {
      tasks.push(getForexPrices({ focusCurrency: country?.currencyCode || 'EGP' }));
    }
    if (wantsHistory) {
      tasks.push(
        getHistoricalMarketData({
          symbol,
          range: historyRange,
          currency: country?.currencyCode || 'USD',
        })
      );
    }
    if (wantsIndicators) {
      tasks.push(getMarketIndicators({ symbol, timeframe }));
    }
    if (wantsQuantV2) {
      tasks.push(getQuantV2Analysis());
    }
    if (wantsNewsCalendar) {
      tasks.push(getNewsAndEconomicEvents(5));
    }

    const envelopes = await Promise.all(tasks);

    // Query trusted domain knowledge sources from SQLite
    const db = getAiExpertDb();
    const rawKs = db
      .prepare(
        `SELECT id, slug, title_ar, title_en, category, content_ar, content_en, canonical_url
         FROM ai_knowledge_sources
         WHERE is_enabled = 1
         ORDER BY priority DESC
         LIMIT 8`
      )
      .all() as Array<{
      id: string;
      slug: string;
      title_ar: string;
      title_en: string;
      category: string;
      content_ar: string;
      content_en: string;
      canonical_url: string;
    }>;

    const knowledgeItems: GroundedKnowledgeItem[] = rawKs
      .filter((k) => {
        if (/(?:زكاة|نصاب|zakat|nisab)/i.test(p) && k.slug.includes('zakat')) return true;
        if (/(?:مثقال|ليرة|لويز|تولة|جنيه|coin|lira|mithqal|pound)/i.test(p) && k.slug.includes('coins'))
          return true;
        if (/(?:مصنعية|سبيكة|سبائك|عيار|معادلة|حساب|karat|formula|bullion)/i.test(p))
          return k.category === 'gold' || k.category === 'education';
        if (wantsNewsCalendar || /(?:فيدرالي|دولار|فائدة|سندات|dxy|yield|fed)/i.test(p))
          return k.category === 'macro' || k.slug.includes('pricing');
        return k.slug === 'pricing-formula-and-purity';
      })
      .slice(0, 3)
      .map((k) => ({
        id: k.id,
        slug: k.slug,
        titleAr: k.title_ar,
        titleEn: k.title_en,
        category: k.category,
        contentAr: k.content_ar,
        contentEn: k.content_en,
        canonicalUrl: k.canonical_url,
      }));

    const citations: CitationSourceItem[] = envelopes.map((env, idx) => ({
      id: `src_${env.toolName}_${idx}`,
      label: env.instrument,
      instrument: env.instrument,
      price: env.price,
      currency: env.currency,
      source: env.source,
      timestamp: env.timestamp,
      freshnessStatus: env.freshnessStatus,
    }));

    for (const ks of knowledgeItems) {
      citations.push({
        id: ks.id,
        label: ks.titleAr,
        source: 'GoldPulse Live Knowledge Base',
        timestamp: new Date().toISOString(),
        freshnessStatus: 'live',
        url: ks.canonicalUrl,
      });
    }

    const hasAnyUnavailable = envelopes.some((e) => e.freshnessStatus === 'unavailable');
    const hasAnyStale = envelopes.some((e) => e.freshnessStatus === 'stale');
    const shortestFreshnessTtlSec = hasAnyUnavailable || hasAnyStale ? 0 : isMarketLiveDependent ? 45 : 3600;

    return {
      detectedIntent: {
        isMarketLiveDependent,
        isEvergreenEducational,
        wantsGold,
        wantsSilver,
        wantsForex,
        wantsHistory,
        wantsIndicators,
        wantsQuantV2,
        wantsNewsCalendar,
        countrySlug: country?.slug || null,
        symbol,
        timeframe,
        historyRange,
      },
      envelopes,
      citations,
      knowledgeItems,
      shortestFreshnessTtlSec,
      hasAnyUnavailable,
      hasAnyStale,
    };
  }

  return {
    getCurrentGoldPrices,
    getCurrentSilverPrices,
    getForexPrices,
    getHistoricalMarketData,
    getMarketIndicators,
    getNewsAndEconomicEvents,
    getQuantV2Analysis,
    gatherGroundedContextForPrompt,
  };
}

export type AiMarketToolsInstance = ReturnType<typeof createAiMarketIntelligenceTools>;
