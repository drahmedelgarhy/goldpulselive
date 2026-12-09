import crypto from 'crypto';
import {
  computeLiveTechnicalSummary,
  type LiveTechnicalSummaryPayload,
  type OhlcvCandle,
} from './ai/nativeTechnicalEngine';
import { getGenuineMarketHistory } from './marketHistoryService';

export type GoldDirectionCode = 'bullish' | 'bearish' | 'neutral' | 'insufficient';
export type GoldTimeframeCode = '1D' | '4H' | '1H' | '15M' | '1W';
export type TimeframeRelation = 'supports' | 'opposes' | 'neutral' | 'unavailable';

export interface GoldTimeframeReadout {
  code: GoldTimeframeCode;
  labelAr: string;
  labelEn: string;
  weight: number;
  available: boolean;
  direction: 'bullish' | 'bearish' | 'neutral' | 'unavailable';
  directionLabelAr: string;
  directionLabelEn: string;
  relationToPrimary: TimeframeRelation;
  relationLabelAr: string;
  relationLabelEn: string;
  score: number | null;
  alignmentPercent: number | null;
  bullishCount: number;
  neutralCount: number;
  bearishCount: number;
  candleCount: number;
  lastCandleAt: string | null;
  reasonAr: string;
  reasonEn: string;
}

export interface GoldDirectionAnalysisPayload {
  snapshotId: string;
  symbol: 'XAU/USD';
  insufficientData: boolean;
  insufficientReasonAr?: string;
  insufficientReasonEn?: string;
  marketClosedWeekend: boolean;
  direction: GoldDirectionCode;
  directionLabelAr: string;
  directionLabelEn: string;
  alignmentPercent: number | null;
  alignmentDefinitionAr: string;
  alignmentDefinitionEn: string;
  weightedScore: number | null;
  spotPriceUsd: number | null;
  changePercent: number | null;
  pivot: number | null;
  support1: number | null;
  resistance1: number | null;
  timeframes: GoldTimeframeReadout[];
  timeframeSummaryAr: string;
  timeframeSummaryEn: string;
  technicalReasonsAr: string[];
  technicalReasonsEn: string[];
  computedAt: string;
  latestCandleAt: string | null;
  dataSource: string;
}

export const GOLD_TIMEFRAME_SPECS: Array<{
  code: GoldTimeframeCode;
  labelAr: string;
  labelEn: string;
  weight: number;
}> = [
  { code: '1D', labelAr: 'اليومي (1D)', labelEn: 'Daily (1D)', weight: 0.3 },
  { code: '4H', labelAr: '4 ساعات (4H)', labelEn: '4 Hours (4H)', weight: 0.3 },
  { code: '1H', labelAr: 'ساعة (1H)', labelEn: '1 Hour (1H)', weight: 0.2 },
  { code: '15M', labelAr: '15 دقيقة (15M)', labelEn: '15 Min (15M)', weight: 0.1 },
  { code: '1W', labelAr: 'الأسبوعي (1W)', labelEn: 'Weekly (1W)', weight: 0.1 },
];

const ALIGNMENT_DEF_AR =
  'قوة توافق المؤشرات الفنية عبر الأطر الزمنية (وليست احتمال ربح أو ضمانًا لحركة السعر)';
const ALIGNMENT_DEF_EN =
  'Multi-timeframe technical indicator alignment strength (not a profit probability or price guarantee)';

// 96 hours tolerates standard 48h weekend market closure + holiday overlap while flagging truly stale feeds
const MAX_STALE_CANDLE_AGE_MS = 96 * 60 * 60 * 1000;

function mapDirectionLabelAr(dir: 'bullish' | 'bearish' | 'neutral' | 'unavailable'): string {
  if (dir === 'bullish') return 'صعود';
  if (dir === 'bearish') return 'هبوط';
  if (dir === 'neutral') return 'محايد';
  return 'غير متاح';
}

function mapDirectionLabelEn(dir: 'bullish' | 'bearish' | 'neutral' | 'unavailable'): string {
  if (dir === 'bullish') return 'Bullish';
  if (dir === 'bearish') return 'Bearish';
  if (dir === 'neutral') return 'Neutral';
  return 'Unavailable';
}

function mapRelationToPrimary(
  frameDir: 'bullish' | 'bearish' | 'neutral' | 'unavailable',
  primaryDir: GoldDirectionCode
): { relation: TimeframeRelation; labelAr: string; labelEn: string } {
  if (frameDir === 'unavailable' || primaryDir === 'insufficient') {
    return { relation: 'unavailable', labelAr: 'غير متاح', labelEn: 'Unavailable' };
  }
  if (primaryDir === 'neutral') {
    if (frameDir === 'neutral') {
      return { relation: 'supports', labelAr: 'يدعم الحياد', labelEn: 'Supports Neutral' };
    }
    return {
      relation: 'neutral',
      labelAr: frameDir === 'bullish' ? 'ميل صاعد فرعي' : 'ميل هابط فرعي',
      labelEn: frameDir === 'bullish' ? 'Mild Bullish Tilt' : 'Mild Bearish Tilt',
    };
  }
  if (frameDir === primaryDir) {
    return { relation: 'supports', labelAr: 'يدعم الاتجاه', labelEn: 'Supports Trend' };
  }
  if (frameDir === 'neutral') {
    return { relation: 'neutral', labelAr: 'محايد', labelEn: 'Neutral' };
  }
  return { relation: 'opposes', labelAr: 'يعارض الاتجاه', labelEn: 'Opposes Trend' };
}

function computeFrameAlignmentPercent(summary: LiveTechnicalSummaryPayload): number {
  const totalVotes = Math.max(
    1,
    summary.verdict.bullishCount + summary.verdict.bearishCount + summary.verdict.neutralCount
  );
  const dominantVotes =
    summary.verdict.direction === 'bullish'
      ? summary.verdict.bullishCount
      : summary.verdict.direction === 'bearish'
        ? summary.verdict.bearishCount
        : summary.verdict.neutralCount;
  const voteRatio = Math.round((dominantVotes / totalVotes) * 100);
  const rawStrength = Math.round(Number(summary.verdict.signalStrength || 50));
  return Math.max(25, Math.min(98, Math.round(rawStrength * 0.65 + voteRatio * 0.35)));
}

function isWeekendUtc(nowMs: number): boolean {
  const d = new Date(nowMs);
  const day = d.getUTCDay();
  const hour = d.getUTCHours();
  // Spot gold closes Friday ~21:00 UTC and reopens Sunday ~22:00 UTC
  if (day === 6) return true;
  if (day === 5 && hour >= 21) return true;
  if (day === 0 && hour < 22) return true;
  return false;
}

/**
 * Pure multi-timeframe aggregator over genuine GoldPulse Live `computeLiveTechnicalSummary()` results.
 * Deterministic and fully unit-testable with real candle inputs or insufficient/stale datasets.
 */
export function buildGoldDirectionSnapshot(params: {
  summariesByTf: Partial<Record<GoldTimeframeCode, LiveTechnicalSummaryPayload | null>>;
  spotPriceUsd: number | null;
  changePercent: number | null;
  dataSource: string;
  nowMs?: number;
}): GoldDirectionAnalysisPayload {
  const nowMs = params.nowMs ?? Date.now();
  const computedAt = new Date(nowMs).toISOString();
  const validSpot =
    typeof params.spotPriceUsd === 'number' &&
    Number.isFinite(params.spotPriceUsd) &&
    params.spotPriceUsd > 0
      ? Number(params.spotPriceUsd.toFixed(2))
      : null;

  const availableEntries = GOLD_TIMEFRAME_SPECS.map((spec) => ({
    spec,
    summary: params.summariesByTf[spec.code] || null,
  })).filter(
    (entry): entry is { spec: (typeof GOLD_TIMEFRAME_SPECS)[number]; summary: LiveTechnicalSummaryPayload } =>
      Boolean(entry.summary && entry.summary.candleCount >= 15)
  );

  let latestCandleMs = 0;
  for (const { summary } of availableEntries) {
    const ts = Date.parse(summary.lastCandleAt || '');
    if (Number.isFinite(ts) && ts > latestCandleMs) {
      latestCandleMs = ts;
    }
  }
  const latestCandleAt = latestCandleMs > 0 ? new Date(latestCandleMs).toISOString() : null;
  const candleAgeMs = latestCandleMs > 0 ? Math.max(0, nowMs - latestCandleMs) : Infinity;
  const marketClosedWeekend = isWeekendUtc(nowMs) && candleAgeMs > 3 * 60 * 60 * 1000;

  const makeSnapshotId = (tag: string) => {
    const h = crypto
      .createHash('sha256')
      .update(`${tag}|${computedAt}|${validSpot ?? 'na'}|${availableEntries.length}`)
      .digest('hex')
      .slice(0, 10);
    return `gp_gold_${Math.floor(nowMs / 1000)}_${h}`;
  };

  // Strict honesty gate: NEVER fabricate direction when live candles or spot data are missing/stale
  const isStale = latestCandleMs > 0 && candleAgeMs > MAX_STALE_CANDLE_AGE_MS;
  if (availableEntries.length < 2 || validSpot === null || isStale) {
    const reasonAr =
      validSpot === null
        ? 'بيانات السعر الفوري للأونصة غير متوفرة حالياً من مزود السوق.'
        : isStale
          ? 'بيانات الشموع السوقية غير محدثة لفترة طويلة ولا تكفي لإصدار قراءة فنية موثوقة.'
          : 'عدد الأطر الزمنية المتاحة بالشموع الحية غير كافٍ لحساب توافق فني دقيق حالياً.';
    const reasonEn =
      validSpot === null
        ? 'Live XAU/USD spot benchmark is currently unavailable from the market feed.'
        : isStale
          ? 'Market OHLCV candle data is stale and insufficient for a reliable technical readout.'
          : 'Not enough live timeframe candle series are currently available to compute alignment.';

    const emptyFrames: GoldTimeframeReadout[] = GOLD_TIMEFRAME_SPECS.map((spec) => {
      const s = params.summariesByTf[spec.code];
      if (!s || s.candleCount < 15) {
        return {
          code: spec.code,
          labelAr: spec.labelAr,
          labelEn: spec.labelEn,
          weight: spec.weight,
          available: false,
          direction: 'unavailable',
          directionLabelAr: 'غير متاح',
          directionLabelEn: 'Unavailable',
          relationToPrimary: 'unavailable',
          relationLabelAr: 'غير متاح',
          relationLabelEn: 'Unavailable',
          score: null,
          alignmentPercent: null,
          bullishCount: 0,
          neutralCount: 0,
          bearishCount: 0,
          candleCount: s?.candleCount ?? 0,
          lastCandleAt: s?.lastCandleAt ?? null,
          reasonAr: 'لا تتوفر شموع كافية لهذا الإطار حالياً.',
          reasonEn: 'Insufficient live candles for this timeframe.',
        };
      }
      return {
        code: spec.code,
        labelAr: spec.labelAr,
        labelEn: spec.labelEn,
        weight: spec.weight,
        available: true,
        direction: s.verdict.direction,
        directionLabelAr: mapDirectionLabelAr(s.verdict.direction),
        directionLabelEn: mapDirectionLabelEn(s.verdict.direction),
        relationToPrimary: 'unavailable',
        relationLabelAr: 'بيانات غير كافية',
        relationLabelEn: 'Insufficient Data',
        score: s.verdict.score,
        alignmentPercent: computeFrameAlignmentPercent(s),
        bullishCount: s.verdict.bullishCount,
        neutralCount: s.verdict.neutralCount,
        bearishCount: s.verdict.bearishCount,
        candleCount: s.candleCount,
        lastCandleAt: s.lastCandleAt,
        reasonAr: s.verdict.reasonsAr[0] || s.verdict.headlineAr,
        reasonEn: s.verdict.reasonsEn[0] || s.verdict.headlineEn,
      };
    });

    return {
      snapshotId: makeSnapshotId('insufficient'),
      symbol: 'XAU/USD',
      insufficientData: true,
      insufficientReasonAr: reasonAr,
      insufficientReasonEn: reasonEn,
      marketClosedWeekend,
      direction: 'insufficient',
      directionLabelAr: 'بيانات غير كافية',
      directionLabelEn: 'Insufficient Data',
      alignmentPercent: null,
      alignmentDefinitionAr: ALIGNMENT_DEF_AR,
      alignmentDefinitionEn: ALIGNMENT_DEF_EN,
      weightedScore: null,
      spotPriceUsd: validSpot,
      changePercent: params.changePercent,
      pivot: null,
      support1: null,
      resistance1: null,
      timeframes: emptyFrames,
      timeframeSummaryAr: 'بيانات غير كافية لإصدار ملخص الأطر الزمنية حالياً.',
      timeframeSummaryEn: 'Insufficient live data to generate a multi-timeframe summary.',
      technicalReasonsAr: [reasonAr],
      technicalReasonsEn: [reasonEn],
      computedAt,
      latestCandleAt,
      dataSource: params.dataSource,
    };
  }

  // Compute weighted multi-timeframe score across genuine GoldPulse Live engine timeframes
  let totalWeight = 0;
  let weightedScoreSum = 0;
  let totalBullishVotes = 0;
  let totalBearishVotes = 0;
  let totalNeutralVotes = 0;

  for (const { spec, summary } of availableEntries) {
    totalWeight += spec.weight;
    weightedScoreSum += summary.verdict.score * spec.weight;
    totalBullishVotes += summary.verdict.bullishCount;
    totalBearishVotes += summary.verdict.bearishCount;
    totalNeutralVotes += summary.verdict.neutralCount;
  }

  const weightedScore = Math.round(weightedScoreSum / Math.max(0.01, totalWeight));
  const primaryDirection: GoldDirectionCode =
    weightedScore >= 18 ? 'bullish' : weightedScore <= -18 ? 'bearish' : 'neutral';

  // Compute honest technical alignment % from real timeframe & indicator agreement
  let supportingWeight = 0;
  let opposingWeight = 0;
  for (const { spec, summary } of availableEntries) {
    if (primaryDirection === 'neutral') {
      if (summary.verdict.direction === 'neutral' || Math.abs(summary.verdict.score) < 25) {
        supportingWeight += spec.weight;
      }
    } else if (summary.verdict.direction === primaryDirection) {
      supportingWeight += spec.weight;
    } else if (summary.verdict.direction !== 'neutral') {
      opposingWeight += spec.weight;
    }
  }

  const tfAlignmentRatio = supportingWeight / Math.max(0.01, totalWeight);
  const totalIndicatorVotes = Math.max(1, totalBullishVotes + totalBearishVotes + totalNeutralVotes);
  const dominantIndicatorVotes =
    primaryDirection === 'bullish'
      ? totalBullishVotes
      : primaryDirection === 'bearish'
        ? totalBearishVotes
        : totalNeutralVotes + Math.min(totalBullishVotes, totalBearishVotes);
  const indicatorAgreementRatio = dominantIndicatorVotes / totalIndicatorVotes;

  const rawAlignment =
    primaryDirection === 'neutral'
      ? Math.round(45 + tfAlignmentRatio * 25 + (1 - Math.min(1, Math.abs(weightedScore) / 30)) * 18)
      : Math.round(
          42 +
            tfAlignmentRatio * 30 +
            indicatorAgreementRatio * 22 +
            Math.min(1, Math.abs(weightedScore) / 80) * 10 -
            (opposingWeight / Math.max(0.01, totalWeight)) * 12
        );
  const alignmentPercent = Math.max(35, Math.min(96, rawAlignment));

  const timeframes: GoldTimeframeReadout[] = GOLD_TIMEFRAME_SPECS.map((spec) => {
    const summary = params.summariesByTf[spec.code];
    if (!summary || summary.candleCount < 15) {
      return {
        code: spec.code,
        labelAr: spec.labelAr,
        labelEn: spec.labelEn,
        weight: spec.weight,
        available: false,
        direction: 'unavailable',
        directionLabelAr: 'غير متاح',
        directionLabelEn: 'Unavailable',
        relationToPrimary: 'unavailable',
        relationLabelAr: 'غير متاح',
        relationLabelEn: 'Unavailable',
        score: null,
        alignmentPercent: null,
        bullishCount: 0,
        neutralCount: 0,
        bearishCount: 0,
        candleCount: summary?.candleCount ?? 0,
        lastCandleAt: summary?.lastCandleAt ?? null,
        reasonAr: 'لا تتوفر شموع كافية لهذا الإطار حالياً.',
        reasonEn: 'Insufficient live candles for this timeframe.',
      };
    }

    const rel = mapRelationToPrimary(summary.verdict.direction, primaryDirection);
    return {
      code: spec.code,
      labelAr: spec.labelAr,
      labelEn: spec.labelEn,
      weight: spec.weight,
      available: true,
      direction: summary.verdict.direction,
      directionLabelAr: mapDirectionLabelAr(summary.verdict.direction),
      directionLabelEn: mapDirectionLabelEn(summary.verdict.direction),
      relationToPrimary: rel.relation,
      relationLabelAr: rel.labelAr,
      relationLabelEn: rel.labelEn,
      score: summary.verdict.score,
      alignmentPercent: computeFrameAlignmentPercent(summary),
      bullishCount: summary.verdict.bullishCount,
      neutralCount: summary.verdict.neutralCount,
      bearishCount: summary.verdict.bearishCount,
      candleCount: summary.candleCount,
      lastCandleAt: summary.lastCandleAt,
      reasonAr: summary.verdict.reasonsAr[0] || summary.verdict.headlineAr,
      reasonEn: summary.verdict.reasonsEn[0] || summary.verdict.headlineEn,
    };
  });

  // Synthesize clear human-readable multi-timeframe summary
  const supportingFrames = timeframes.filter((f) => f.available && f.relationToPrimary === 'supports');
  const opposingFrames = timeframes.filter((f) => f.available && f.relationToPrimary === 'opposes');
  const neutralFrames = timeframes.filter((f) => f.available && f.relationToPrimary === 'neutral');

  const dirLabelAr = mapDirectionLabelAr(primaryDirection);
  const dirLabelEn = mapDirectionLabelEn(primaryDirection);

  const supportListAr = supportingFrames.map((f) => f.code).join('، ');
  const opposeListAr = opposingFrames.map((f) => f.code).join('، ');
  const neutralListAr = neutralFrames.map((f) => f.code).join('، ');

  const timeframeSummaryAr =
    primaryDirection === 'neutral'
      ? `الأطر الزمنية متوازنة دون تفوق حاسم (${totalBullishVotes} إشارة صعود مقابل ${totalBearishVotes} هبوط و${totalNeutralVotes} محايدة).`
      : supportingFrames.length > 0 && opposingFrames.length === 0
        ? `اتجاه ${dirLabelAr} مدعوم عبر ${supportingFrames.length} أطر زمنية (${supportListAr})${neutralFrames.length ? ` مع حياد على ${neutralListAr}` : ''}.`
        : supportingFrames.length > 0
          ? `اتجاه ${dirLabelAr} تدعمه أطر (${supportListAr}) بينما تعارضه أطر (${opposeListAr})${neutralFrames.length ? ` مع حياد على ${neutralListAr}` : ''}.`
          : `القراءة المجمّعة تشير إلى ${dirLabelAr} بدرجة توافق فني ${alignmentPercent}% عبر الأطر المتاحة.`;

  const supportListEn = supportingFrames.map((f) => f.code).join(', ');
  const opposeListEn = opposingFrames.map((f) => f.code).join(', ');
  const neutralListEn = neutralFrames.map((f) => f.code).join(', ');

  const timeframeSummaryEn =
    primaryDirection === 'neutral'
      ? `Timeframes are balanced with no decisive breakout (${totalBullishVotes} bullish vs ${totalBearishVotes} bearish and ${totalNeutralVotes} neutral readings).`
      : supportingFrames.length > 0 && opposingFrames.length === 0
        ? `${dirLabelEn} bias is supported across ${supportingFrames.length} timeframes (${supportListEn})${neutralFrames.length ? ` with ${neutralListEn} neutral` : ''}.`
        : supportingFrames.length > 0
          ? `${dirLabelEn} bias is backed by (${supportListEn}) while (${opposeListEn}) diverge${neutralFrames.length ? ` and (${neutralListEn}) remain neutral` : ''}.`
          : `Aggregate multi-timeframe reading favors ${dirLabelEn} at ${alignmentPercent}% indicator alignment.`;

  // Pick anchor timeframe (4H preferred, else 1D, else first available) for pivot/S1/R1 & technical reasons
  const anchorSummary =
    params.summariesByTf['4H'] ||
    params.summariesByTf['1D'] ||
    availableEntries[0].summary;

  const pivot = anchorSummary?.pivots?.pivot ?? null;
  const support1 =
    anchorSummary?.supportLevels?.[0]?.price ?? anchorSummary?.pivots?.s1 ?? null;
  const resistance1 =
    anchorSummary?.resistanceLevels?.[0]?.price ?? anchorSummary?.pivots?.r1 ?? null;

  const technicalReasonsAr: string[] = [
    timeframeSummaryAr,
    ...(anchorSummary?.verdict?.reasonsAr || []).slice(0, 3),
  ];
  const technicalReasonsEn: string[] = [
    timeframeSummaryEn,
    ...(anchorSummary?.verdict?.reasonsEn || []).slice(0, 3),
  ];

  return {
    snapshotId: makeSnapshotId(`${primaryDirection}_${weightedScore}`),
    symbol: 'XAU/USD',
    insufficientData: false,
    marketClosedWeekend,
    direction: primaryDirection,
    directionLabelAr: dirLabelAr,
    directionLabelEn: dirLabelEn,
    alignmentPercent,
    alignmentDefinitionAr: ALIGNMENT_DEF_AR,
    alignmentDefinitionEn: ALIGNMENT_DEF_EN,
    weightedScore,
    spotPriceUsd: validSpot,
    changePercent:
      typeof params.changePercent === 'number' && Number.isFinite(params.changePercent)
        ? Number(params.changePercent.toFixed(2))
        : anchorSummary?.changePercent ?? null,
    pivot,
    support1,
    resistance1,
    timeframes,
    timeframeSummaryAr,
    timeframeSummaryEn,
    technicalReasonsAr,
    technicalReasonsEn,
    computedAt,
    latestCandleAt,
    dataSource: params.dataSource,
  };
}

function toOhlcvCandles(points: any[]): OhlcvCandle[] {
  return points
    .map((pt) => {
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
    })
    .filter((bar) => Number.isFinite(bar.close) && bar.close > 0 && Number.isFinite(bar.timestamp));
}

function bucketTo4H(candles: OhlcvCandle[]): OhlcvCandle[] {
  if (candles.length < 60) return [];
  const out: OhlcvCandle[] = [];
  for (let i = 0; i < candles.length; i += 4) {
    const chunk = candles.slice(i, i + 4);
    if (chunk.length < 2) continue;
    out.push({
      timestamp: chunk[chunk.length - 1].timestamp,
      open: chunk[0].open,
      high: Math.max(...chunk.map((b) => b.high)),
      low: Math.min(...chunk.map((b) => b.low)),
      close: chunk[chunk.length - 1].close,
      volume: chunk.reduce((s, b) => s + (b.volume || 0), 0),
    });
  }
  return out.length >= 15 ? out : [];
}

let cachedDirectionResult: { expiresAt: number; payload: GoldDirectionAnalysisPayload } | null = null;

export async function computeLiveGoldDirectionAnalysis(params: {
  liveSpotPrice?: number | null;
  liveChangePercent?: number | null;
  forceRefresh?: boolean;
  nowMs?: number;
}): Promise<GoldDirectionAnalysisPayload> {
  const nowMs = params.nowMs ?? Date.now();
  if (!params.forceRefresh && cachedDirectionResult && cachedDirectionResult.expiresAt > nowMs) {
    return cachedDirectionResult.payload;
  }

  // Fetch genuine market OHLCV history windows in parallel:
  // - 1D (15m bars) -> 15M
  // - 1W (1h bars)  -> 1H
  // - 1M (1h bars)  -> aggregated 4H (~110+ 4H bars so EMA50/SMA50/MACD/ADX14 all compute cleanly!)
  // - 6M (1d bars)  -> 1D
  // - 1Y (1w/1d)    -> 1W
  const [hist15m, hist1w, hist1m, hist6m, hist1y] = await Promise.all([
    getGenuineMarketHistory({ symbol: 'XAU/USD', range: '1D', currency: 'USD' }).catch(() => null),
    getGenuineMarketHistory({ symbol: 'XAU/USD', range: '1W', currency: 'USD' }).catch(() => null),
    getGenuineMarketHistory({ symbol: 'XAU/USD', range: '1M', currency: 'USD' }).catch(() => null),
    getGenuineMarketHistory({ symbol: 'XAU/USD', range: '6M', currency: 'USD' }).catch(() => null),
    getGenuineMarketHistory({ symbol: 'XAU/USD', range: '1Y', currency: 'USD' }).catch(() => null),
  ]);

  const candles15mRaw = toOhlcvCandles(Array.isArray(hist15m?.points) ? hist15m.points : []);
  const candles1hRaw = toOhlcvCandles(Array.isArray(hist1w?.points) ? hist1w.points : []);
  const candles1mHourlyRaw = toOhlcvCandles(Array.isArray(hist1m?.points) ? hist1m.points : []);
  const candles4hRaw = bucketTo4H(candles1mHourlyRaw.length >= candles1hRaw.length ? candles1mHourlyRaw : candles1hRaw);
  const candles1dRaw = toOhlcvCandles(Array.isArray(hist6m?.points) ? hist6m.points : []);
  const candles1wRaw = toOhlcvCandles(Array.isArray(hist1y?.points) ? hist1y.points : []);

  // Determine authoritative spot price (in-memory live cache first, else latest genuine candle close)
  const fallbackClose =
    candles15mRaw[candles15mRaw.length - 1]?.close ??
    candles1hRaw[candles1hRaw.length - 1]?.close ??
    candles1dRaw[candles1dRaw.length - 1]?.close ??
    null;
  const spotPriceUsd =
    typeof params.liveSpotPrice === 'number' &&
    Number.isFinite(params.liveSpotPrice) &&
    params.liveSpotPrice > 0
      ? params.liveSpotPrice
      : fallbackClose;

  const changePercent =
    typeof params.liveChangePercent === 'number' && Number.isFinite(params.liveChangePercent)
      ? params.liveChangePercent
      : Number.isFinite(Number(hist15m?.changePercent))
        ? Number(hist15m?.changePercent)
        : Number.isFinite(Number(hist1w?.changePercent))
          ? Number(hist1w?.changePercent)
          : null;

  const summariesByTf: Partial<Record<GoldTimeframeCode, LiveTechnicalSummaryPayload | null>> = {};

  const computeFor = (code: GoldTimeframeCode, candles: OhlcvCandle[]) => {
    if (candles.length < 15) {
      summariesByTf[code] = null;
      return;
    }
    try {
      summariesByTf[code] = computeLiveTechnicalSummary({
        symbol: 'XAU/USD',
        timeframe: code,
        candles,
        liveSpotPrice: spotPriceUsd,
        liveChangePercent: changePercent,
        nowMs,
      });
    } catch {
      summariesByTf[code] = null;
    }
  };

  computeFor('1D', candles1dRaw);
  computeFor('4H', candles4hRaw);
  computeFor('1H', candles1hRaw);
  // Strictly use genuine 15M candles only — never substitute 1H candles as 15M
  computeFor('15M', candles15mRaw);
  computeFor('1W', candles1wRaw);

  const primarySource =
    hist1w?.source || hist6m?.source || hist15m?.source || hist1y?.source || 'market_ohlcv';
  const dataSource = spotPriceUsd ? `${primarySource}+live_spot` : primarySource;

  const payload = buildGoldDirectionSnapshot({
    summariesByTf,
    spotPriceUsd,
    changePercent,
    dataSource,
    nowMs,
  });

  // Short cache (25s) aligned with /api/markets/technical-summary
  cachedDirectionResult = {
    expiresAt: nowMs + (payload.insufficientData ? 10_000 : 25_000),
    payload,
  };

  return payload;
}
