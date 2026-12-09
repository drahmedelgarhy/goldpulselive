/**
 * GoldPulse Live Egyptian Local Gold Pricing — Pure Math, Sanity & Anomaly Guards
 * ---------------------------------------------------------------------------
 * - Troy Ounce standard = 31.1034768 grams of 24K fine gold (999.9).
 * - Strictly separates Global Reference, Local Price Gap, Local Premium,
 *   Dealer Bid/Ask Spread, Making Fee, and Stamp/VAT.
 * - Implied Sagha Dollar is returned ONLY when verified local quote AND fresh
 *   global XAU/USD are both present and valid.
 */
import type {
  GlobalReferenceKarats,
  KaratQuote,
  LocalEgyptKarats,
  LocalGoldEngineConfig,
  PriceGapBreakdown,
  RawAdapterQuote,
} from './types';

export const TROY_OUNCE_GRAMS = 31.1034768;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function roundInt(n: number): number {
  return Math.round(n);
}

export function buildKaratQuote(sell: number, buy: number): KaratQuote {
  const s = round2(sell);
  const b = round2(buy);
  return {
    sell: s,
    buy: b,
    spread: round2(s - b),
  };
}

/**
 * Derives consistent 24K/22K/21K/18K/14K + Gold Pound quotes from a 21K anchor
 * when a source only publishes 21K (or when admin chooses auto-derive from 21K).
 */
export function deriveKaratsFrom21k(k21Sell: number, k21Buy: number): LocalEgyptKarats {
  const k24Sell = roundInt((k21Sell * 24) / 21);
  const k24Buy = roundInt((k21Buy * 24) / 21);
  const k22Sell = roundInt((k21Sell * 22) / 21);
  const k22Buy = roundInt((k21Buy * 22) / 21);
  const k18Sell = roundInt((k21Sell * 18) / 21);
  const k18Buy = roundInt((k21Buy * 18) / 21);
  const k14Sell = roundInt((k21Sell * 14) / 21);
  const k14Buy = roundInt((k21Buy * 14) / 21);
  return {
    k24: buildKaratQuote(k24Sell, k24Buy),
    k22: buildKaratQuote(k22Sell, k22Buy),
    k21: buildKaratQuote(roundInt(k21Sell), roundInt(k21Buy)),
    k18: buildKaratQuote(k18Sell, k18Buy),
    k14: buildKaratQuote(k14Sell, k14Buy),
    goldPound: buildKaratQuote(roundInt(k21Sell * 8), roundInt(k21Buy * 8)),
  };
}

/**
 * Computes independent Global Reference theoretical EGP prices from XAU/USD + Bank USD/EGP.
 */
export function computeGlobalReference(params: {
  xauUsd: number;
  bankUsdEgp: number;
  providerName?: string;
  updatedAt?: string | null;
  isFresh?: boolean;
  isFallback?: boolean;
}): GlobalReferenceKarats {
  const xau = Number(params.xauUsd) || 0;
  const fx = Number(params.bankUsdEgp) || 0;
  const k24 = xau > 0 && fx > 0 ? round2((xau * fx) / TROY_OUNCE_GRAMS) : 0;
  const k22 = round2(k24 * (22 / 24));
  const k21 = round2(k24 * (21 / 24));
  const k18 = round2(k24 * (18 / 24));
  const k14 = round2(k24 * (14 / 24));
  const goldPound = round2(k21 * 8);
  return {
    xauUsd: round2(xau),
    bankUsdEgp: round2(fx),
    k24,
    k22,
    k21,
    k18,
    k14,
    goldPound,
    providerName: params.providerName || 'Global Spot Reference',
    updatedAt: params.updatedAt || null,
    isFresh: Boolean(params.isFresh),
    isFallback: Boolean(params.isFallback),
  };
}

/**
 * Builds theoretical fallback karats matching GoldPulse Live's standard reference spread
 * when NO local Sagha source is active/healthy.
 */
export function buildCalculatedFallbackKarats(globalRef: GlobalReferenceKarats): LocalEgyptKarats {
  const k24Sell = roundInt(globalRef.k24);
  const k22Sell = roundInt(globalRef.k22);
  const k21Sell = roundInt(globalRef.k21);
  const k18Sell = roundInt(globalRef.k18);
  const k14Sell = roundInt(globalRef.k14);
  return {
    k24: buildKaratQuote(k24Sell, Math.max(0, k24Sell - 25)),
    k22: buildKaratQuote(k22Sell, Math.max(0, k22Sell - 22)),
    k21: buildKaratQuote(k21Sell, Math.max(0, k21Sell - 20)),
    k18: buildKaratQuote(k18Sell, Math.max(0, k18Sell - 18)),
    k14: buildKaratQuote(k14Sell, Math.max(0, k14Sell - 15)),
    goldPound: buildKaratQuote(k21Sell * 8, Math.max(0, (k21Sell - 20) * 8)),
  };
}

/**
 * Computes Price Gap (EGP & %) + Implied Sagha Dollar (strictly gated on verified local + fresh global).
 */
export function computeGapAndSaghaDollar(params: {
  localKarats: LocalEgyptKarats;
  globalRef: GlobalReferenceKarats;
  isVerifiedLocal: boolean;
  isLocalFresh: boolean;
}): PriceGapBreakdown {
  const { localKarats, globalRef, isVerifiedLocal, isLocalFresh } = params;
  const dealerSpread21kEgp = round2(localKarats.k21.sell - localKarats.k21.buy);
  const dealerSpread24kEgp = round2(localKarats.k24.sell - localKarats.k24.buy);

  const canComputeGap =
    isVerifiedLocal &&
    localKarats.k24.sell > 0 &&
    globalRef.k24 > 0 &&
    globalRef.xauUsd > 500 &&
    globalRef.bankUsdEgp > 5;

  // Compute exact 24K equivalent from 21K if both exist to match Cairo Sagha convention precisely
  const effectiveLocal24 = localKarats.k24.sell;
  const gap24Egp = canComputeGap ? round2(effectiveLocal24 - globalRef.k24) : null;
  const gap21Egp = canComputeGap ? round2(localKarats.k21.sell - globalRef.k21) : null;
  const gapPercent =
    canComputeGap && globalRef.k24 > 0 ? round2(((effectiveLocal24 - globalRef.k24) / globalRef.k24) * 100) : null;

  // STRICT RULE: Implied Sagha Dollar is ONLY exposed when verified fresh local quote AND fresh global XAU/USD exist!
  const canComputeSaghaDollar = canComputeGap && isLocalFresh && globalRef.isFresh && !globalRef.isFallback;
  const saghaUsdEgp = canComputeSaghaDollar
    ? round2((effectiveLocal24 * TROY_OUNCE_GRAMS) / globalRef.xauUsd)
    : null;
  const saghaDollarDeltaEgp =
    saghaUsdEgp !== null && globalRef.bankUsdEgp > 0 ? round2(saghaUsdEgp - globalRef.bankUsdEgp) : null;

  return {
    isVerifiedLocal,
    gap24Egp,
    gap21Egp,
    gapPercent,
    saghaUsdEgp,
    saghaDollarDeltaEgp,
    dealerSpread21kEgp,
    dealerSpread24kEgp,
    conceptualSeparation: {
      localPremiumNoteAr:
        'علاوة السوق المحلي (Local Premium) تعكس العرض والطلب المحلي وتكلفة الاستيراد والسيولة في مصر، وهي المسبب الرئيسي للفجوة السعرية فوق السعر العالمي النظري.',
      localPremiumNoteEn:
        'Local Premium reflects domestic Egyptian supply/demand, import logistics, and liquidity — driving the Price Gap above theoretical global parity.',
      dealerSpreadNoteAr:
        'هامش التاجر (الفرق بين سعر البيع والشراء) منفصل تمامًا عن الفجوة السعرية؛ وتخصم بعض المحلات 1% إلى 2% إضافية عند شراء المشغولات المستعملة.',
      dealerSpreadNoteEn:
        'Dealer Bid/Ask Spread (Sell minus Buy) is strictly separate from the Price Gap; some shops also deduct 1%–2% when buying back used jewelry.',
      makingFeeExcluded: true,
      stampAndVatExcluded: true,
      makingFeeAndTaxNoteAr:
        'المصنعية ورسوم الدمغة وضريبة القيمة المضافة غير مضافة إطلاقًا إلى سعر الجرام الخام أعلاه وتُحتسب بشكل مستقل حسب نوع القطعة والشركة.',
      makingFeeAndTaxNoteEn:
        'Making fees (Masna’iya), hallmarking stamp fees, and VAT are strictly excluded from raw gram prices and calculated separately per item.',
    },
  };
}

export interface ValidationOutcome {
  valid: boolean;
  stale: boolean;
  anomaly: boolean;
  reasons: string[];
}

/**
 * Validates freshness, bid/ask sanity, karat proportionality, single-tick jump limits,
 * and extreme gap bounds before allowing a local quote to be shown as live.
 */
export function validateLocalQuote(params: {
  quote: RawAdapterQuote;
  globalRef: GlobalReferenceKarats;
  config: LocalGoldEngineConfig;
  previousK21Sell?: number | null;
  nowMs?: number;
  ignoreStaleForManualExpiry?: boolean;
}): ValidationOutcome {
  const { quote, globalRef, config, previousK21Sell, ignoreStaleForManualExpiry } = params;
  const nowMs = params.nowMs ?? Date.now();
  const reasons: string[] = [];
  let stale = false;
  let anomaly = false;

  const { k24, k21, k18, k14 } = quote.karats;
  const pairs: Array<[string, KaratQuote]> = [
    ['24K', k24],
    ['21K', k21],
    ['18K', k18],
    ['14K', k14],
  ];

  // 1. Positive values & Sell >= Buy sanity
  for (const [label, q] of pairs) {
    if (!Number.isFinite(q.sell) || !Number.isFinite(q.buy) || q.sell <= 0 || q.buy <= 0) {
      anomaly = true;
      reasons.push(`invalid_non_positive_${label}`);
    } else if (q.buy > q.sell) {
      anomaly = true;
      reasons.push(`inverted_buy_above_sell_${label}`);
    } else {
      const spreadPct = ((q.sell - q.buy) / q.sell) * 100;
      if (spreadPct > config.maxSpreadPercent) {
        anomaly = true;
        reasons.push(`excessive_spread_${label}:${spreadPct.toFixed(2)}%`);
      }
    }
  }

  // 2. Karat proportionality (24K / 21K should be within ±2% of 24/21 = 1.142857)
  if (k24.sell > 0 && k21.sell > 0) {
    const ratio = k24.sell / k21.sell;
    const expected = 24 / 21;
    if (Math.abs(ratio - expected) / expected > 0.02) {
      anomaly = true;
      reasons.push(`karat_ratio_mismatch_24_21:${ratio.toFixed(4)}`);
    }
  }

  // 3. Freshness / Staleness guard
  if (ignoreStaleForManualExpiry) {
    const expIso = typeof quote.metadata?.expiresAt === 'string' ? quote.metadata.expiresAt : null;
    if (expIso) {
      const expMs = Date.parse(expIso);
      if (!Number.isFinite(expMs) || expMs <= nowMs) {
        stale = true;
        reasons.push('manual_override_expired');
      }
    }
  } else {
    const updatedMs = Date.parse(quote.providerUpdatedAt || quote.fetchedAt);
    if (!Number.isFinite(updatedMs)) {
      stale = true;
      reasons.push('missing_provider_timestamp');
    } else {
      const ageMin = (nowMs - updatedMs) / 60_000;
      if (ageMin > config.maxStaleMinutes) {
        stale = true;
        reasons.push(`stale_quote_age_min:${ageMin.toFixed(1)}`);
      }
      if (updatedMs - nowMs > 10 * 60_000) {
        anomaly = true;
        reasons.push('future_timestamp_anomaly');
      }
    }
  }

  // 4. Single-tick jump guard against last known verified 21K sell
  if (previousK21Sell && previousK21Sell > 0 && k21.sell > 0) {
    const jumpPct = (Math.abs(k21.sell - previousK21Sell) / previousK21Sell) * 100;
    if (jumpPct > config.maxJumpPercent) {
      anomaly = true;
      reasons.push(`anomalous_jump_percent:${jumpPct.toFixed(2)}%`);
    }
  }

  // 5. Extreme gap guard vs Global Reference
  if (globalRef.k24 > 0 && k24.sell > 0) {
    const gapPct = Math.abs(((k24.sell - globalRef.k24) / globalRef.k24) * 100);
    if (gapPct > config.maxGapPercent) {
      anomaly = true;
      reasons.push(`anomalous_global_gap_percent:${gapPct.toFixed(2)}%`);
    }
  }

  return {
    valid: !stale && !anomaly && reasons.length === 0,
    stale,
    anomaly,
    reasons,
  };
}

export function medianOf(values: number[]): number {
  const clean = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (clean.length === 0) return 0;
  const mid = Math.floor(clean.length / 2);
  return clean.length % 2 === 1 ? clean[mid] : round2((clean[mid - 1] + clean[mid]) / 2);
}

/**
 * Aggregates multiple validated local quotes via Median (resistant to a single outlier source).
 */
export function aggregateQuotesMedian(quotes: RawAdapterQuote[]): LocalEgyptKarats {
  const k24Sell = roundInt(medianOf(quotes.map((q) => q.karats.k24.sell)));
  const k24Buy = roundInt(medianOf(quotes.map((q) => q.karats.k24.buy)));
  const k22Sell = roundInt(medianOf(quotes.map((q) => q.karats.k22.sell)));
  const k22Buy = roundInt(medianOf(quotes.map((q) => q.karats.k22.buy)));
  const k21Sell = roundInt(medianOf(quotes.map((q) => q.karats.k21.sell)));
  const k21Buy = roundInt(medianOf(quotes.map((q) => q.karats.k21.buy)));
  const k18Sell = roundInt(medianOf(quotes.map((q) => q.karats.k18.sell)));
  const k18Buy = roundInt(medianOf(quotes.map((q) => q.karats.k18.buy)));
  const k14Sell = roundInt(medianOf(quotes.map((q) => q.karats.k14.sell)));
  const k14Buy = roundInt(medianOf(quotes.map((q) => q.karats.k14.buy)));
  return {
    k24: buildKaratQuote(k24Sell, k24Buy),
    k22: buildKaratQuote(k22Sell, k22Buy),
    k21: buildKaratQuote(k21Sell, k21Buy),
    k18: buildKaratQuote(k18Sell, k18Buy),
    k14: buildKaratQuote(k14Sell, k14Buy),
    goldPound: buildKaratQuote(k21Sell * 8, k21Buy * 8),
  };
}
