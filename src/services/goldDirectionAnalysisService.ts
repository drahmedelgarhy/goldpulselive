import { resolveApiUrl } from './capacitorRuntimeBridge';

export type GoldDirectionCode = 'bullish' | 'bearish' | 'neutral' | 'insufficient';
export type GoldTimeframeCode = '1D' | '4H' | '1H' | '15M' | '1W';
export type TimeframeRelation = 'supports' | 'opposes' | 'neutral' | 'unavailable';

export interface GoldTimeframeReadout {
  readonly code: GoldTimeframeCode;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly weight: number;
  readonly available: boolean;
  readonly direction: 'bullish' | 'bearish' | 'neutral' | 'unavailable';
  readonly directionLabelAr: string;
  readonly directionLabelEn: string;
  readonly relationToPrimary: TimeframeRelation;
  readonly relationLabelAr: string;
  readonly relationLabelEn: string;
  readonly score: number | null;
  readonly alignmentPercent: number | null;
  readonly bullishCount: number;
  readonly neutralCount: number;
  readonly bearishCount: number;
  readonly candleCount: number;
  readonly lastCandleAt: string | null;
  readonly reasonAr: string;
  readonly reasonEn: string;
}

export interface GoldDirectionAnalysisSnapshot {
  readonly snapshotId: string;
  readonly symbol: 'XAU/USD';
  readonly insufficientData: boolean;
  readonly insufficientReasonAr?: string;
  readonly insufficientReasonEn?: string;
  readonly marketClosedWeekend: boolean;
  readonly direction: GoldDirectionCode;
  readonly directionLabelAr: string;
  readonly directionLabelEn: string;
  readonly alignmentPercent: number | null;
  readonly alignmentDefinitionAr: string;
  readonly alignmentDefinitionEn: string;
  readonly weightedScore: number | null;
  readonly spotPriceUsd: number | null;
  readonly changePercent: number | null;
  readonly pivot: number | null;
  readonly support1: number | null;
  readonly resistance1: number | null;
  readonly timeframes: readonly GoldTimeframeReadout[];
  readonly timeframeSummaryAr: string;
  readonly timeframeSummaryEn: string;
  readonly technicalReasonsAr: readonly string[];
  readonly technicalReasonsEn: readonly string[];
  readonly computedAt: string;
  readonly latestCandleAt: string | null;
  readonly dataSource: string;
}

export function deepFreezeSnapshot<T>(obj: T): Readonly<T> {
  if (obj === null || typeof obj !== 'object') return obj;
  Object.freeze(obj);
  for (const key of Object.keys(obj as Record<string, unknown>)) {
    const val = (obj as Record<string, unknown>)[key];
    if (val && typeof val === 'object' && !Object.isFrozen(val)) {
      deepFreezeSnapshot(val);
    }
  }
  return obj;
}

export function createInsufficientGoldDirectionSnapshot(
  reasonAr = 'بيانات غير كافية حالياً لتحديد اتجاه الذهب بدقة من مؤشرات السوق الحية.',
  reasonEn = 'Insufficient live market data to determine gold technical direction right now.'
): GoldDirectionAnalysisSnapshot {
  const nowIso = new Date().toISOString();
  const payload: GoldDirectionAnalysisSnapshot = {
    snapshotId: `gp_gold_insuff_${Date.now()}`,
    symbol: 'XAU/USD',
    insufficientData: true,
    insufficientReasonAr: reasonAr,
    insufficientReasonEn: reasonEn,
    marketClosedWeekend: false,
    direction: 'insufficient',
    directionLabelAr: 'بيانات غير كافية',
    directionLabelEn: 'Insufficient Data',
    alignmentPercent: null,
    alignmentDefinitionAr:
      'قوة توافق المؤشرات الفنية عبر الأطر الزمنية (وليست احتمال ربح أو ضمانًا لحركة السعر)',
    alignmentDefinitionEn:
      'Multi-timeframe technical indicator alignment strength (not a profit probability or price guarantee)',
    weightedScore: null,
    spotPriceUsd: null,
    changePercent: null,
    pivot: null,
    support1: null,
    resistance1: null,
    timeframes: [],
    timeframeSummaryAr: reasonAr,
    timeframeSummaryEn: reasonEn,
    technicalReasonsAr: [reasonAr],
    technicalReasonsEn: [reasonEn],
    computedAt: nowIso,
    latestCandleAt: null,
    dataSource: 'unavailable',
  };
  return deepFreezeSnapshot(payload);
}

/**
 * Fetches live multi-timeframe Gold Direction Analysis from the real GoldPulse Live backend
 * (`GET /api/markets/gold-direction-analysis`) and returns a deeply frozen immutable Snapshot.
 */
export async function fetchGoldDirectionAnalysisSnapshot(
  forceRefresh = false
): Promise<GoldDirectionAnalysisSnapshot> {
  const url = resolveApiUrl(
    `/api/markets/gold-direction-analysis${forceRefresh ? '?refresh=1' : ''}`
  );
  const controller = new AbortController();
  const timer = typeof window !== 'undefined' ? window.setTimeout(() => controller.abort(), 12_000) : null;

  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || typeof json !== 'object') {
      return createInsufficientGoldDirectionSnapshot();
    }

    const cloned: GoldDirectionAnalysisSnapshot = {
      snapshotId: String(json.snapshotId || `gp_gold_${Date.now()}`),
      symbol: 'XAU/USD',
      insufficientData: Boolean(json.insufficientData || json.direction === 'insufficient'),
      insufficientReasonAr: json.insufficientReasonAr ? String(json.insufficientReasonAr) : undefined,
      insufficientReasonEn: json.insufficientReasonEn ? String(json.insufficientReasonEn) : undefined,
      marketClosedWeekend: Boolean(json.marketClosedWeekend),
      direction:
        json.direction === 'bullish' ||
        json.direction === 'bearish' ||
        json.direction === 'neutral'
          ? json.direction
          : 'insufficient',
      directionLabelAr: String(json.directionLabelAr || 'بيانات غير كافية'),
      directionLabelEn: String(json.directionLabelEn || 'Insufficient Data'),
      alignmentPercent:
        typeof json.alignmentPercent === 'number' && Number.isFinite(json.alignmentPercent)
          ? Math.round(json.alignmentPercent)
          : null,
      alignmentDefinitionAr: String(
        json.alignmentDefinitionAr ||
          'قوة توافق المؤشرات الفنية عبر الأطر الزمنية (وليست احتمال ربح أو ضمانًا لحركة السعر)'
      ),
      alignmentDefinitionEn: String(
        json.alignmentDefinitionEn ||
          'Multi-timeframe technical indicator alignment strength (not a profit probability or price guarantee)'
      ),
      weightedScore:
        typeof json.weightedScore === 'number' && Number.isFinite(json.weightedScore)
          ? Math.round(json.weightedScore)
          : null,
      spotPriceUsd:
        typeof json.spotPriceUsd === 'number' && Number.isFinite(json.spotPriceUsd)
          ? Number(json.spotPriceUsd)
          : null,
      changePercent:
        typeof json.changePercent === 'number' && Number.isFinite(json.changePercent)
          ? Number(json.changePercent)
          : null,
      pivot:
        typeof json.pivot === 'number' && Number.isFinite(json.pivot) ? Number(json.pivot) : null,
      support1:
        typeof json.support1 === 'number' && Number.isFinite(json.support1)
          ? Number(json.support1)
          : null,
      resistance1:
        typeof json.resistance1 === 'number' && Number.isFinite(json.resistance1)
          ? Number(json.resistance1)
          : null,
      timeframes: Array.isArray(json.timeframes)
        ? json.timeframes.map((tf: any) => ({ ...tf }))
        : [],
      timeframeSummaryAr: String(json.timeframeSummaryAr || ''),
      timeframeSummaryEn: String(json.timeframeSummaryEn || ''),
      technicalReasonsAr: Array.isArray(json.technicalReasonsAr)
        ? json.technicalReasonsAr.map((r: any) => String(r))
        : [],
      technicalReasonsEn: Array.isArray(json.technicalReasonsEn)
        ? json.technicalReasonsEn.map((r: any) => String(r))
        : [],
      computedAt: String(json.computedAt || new Date().toISOString()),
      latestCandleAt: json.latestCandleAt ? String(json.latestCandleAt) : null,
      dataSource: String(json.dataSource || 'goldprice_engine'),
    };

    return deepFreezeSnapshot(cloned);
  } catch {
    return createInsufficientGoldDirectionSnapshot();
  } finally {
    if (timer !== null && typeof window !== 'undefined') {
      window.clearTimeout(timer);
    }
  }
}
