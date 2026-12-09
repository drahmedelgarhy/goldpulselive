import {
  AIAnalysisResult,
  CandleDataPoint,
  SmcElementCategory,
  SmcElementLocation,
} from '../../types/chartAnalyst';

export type ChartDetailDensity = 'compact' | 'standard' | 'advanced';

export interface ChartLayerVisibility {
  candlesticks: boolean;
  ema: boolean;
  fvg: boolean;
  orderBlocks: boolean;
  liquidity: boolean;
  structure: boolean;
  tradeSetup: boolean;
  supportResistance: boolean;
}

export const DEFAULT_LAYER_VISIBILITY: ChartLayerVisibility = {
  candlesticks: true,
  ema: true,
  fvg: true,
  orderBlocks: true,
  liquidity: true,
  structure: true,
  tradeSetup: true,
  supportResistance: true,
};

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface InstitutionalViewport {
  width: number;
  height: number;
  plotLeft: number;
  plotTop: number;
  plotBottom: number;
  plotHeight: number;
  candlesAreaRight: number;
  projectionLeft: number;
  projectionRight: number;
  plotRight: number;
  yAxisX: number;
  yAxisWidth: number;
  pillRailX: number;
  pillRailWidth: number;
  startIndex: number;
  endIndex: number;
  visibleCandles: CandleDataPoint[];
  stepW: number;
  candleBodyW: number;
  minPrice: number;
  maxPrice: number;
  priceSpan: number;
  priceToY: (price: number) => number;
  yToPrice: (y: number) => number;
  isPriceVisible: (price: number) => boolean;
}

export interface RightRailPillInput {
  id: string;
  label: string;
  price: number;
  color: string;
  bgColor: string;
  textColor?: string;
  priority: number;
  lineStyle: 'solid' | 'dashed' | 'dotted';
  kind: 'entry' | 'sl' | 'tp' | 'live' | 'sr';
}

export interface PlacedRightRailPill extends RightRailPillInput {
  anchorY: number;
  boxY: number;
  boxHeight: number;
  boxCenterY: number;
  needsLeader: boolean;
}

export interface PlacedZoneVisual {
  id: string;
  category: SmcElementCategory | 'SUPPORT_ZONE' | 'RESISTANCE_ZONE';
  title: string;
  detailText: string;
  minPrice: number;
  maxPrice: number;
  status: string;
  isActive: boolean;
  isPartial: boolean;
  x1: number;
  x2: number;
  yTop: number;
  yBottom: number;
  fillColor: string;
  strokeColor: string;
  dashed: boolean;
  labelBox: RectBox | null;
  hitBox: RectBox;
}

export interface PlacedStructureRay {
  id: string;
  kind: 'BOS' | 'CHoCH';
  direction: 'bullish' | 'bearish';
  price: number;
  noteAr: string;
  x1: number;
  x2: number;
  y: number;
  color: string;
  label: string;
  labelBox: RectBox | null;
}

export interface PlacedTradeBox {
  tradeType: 'BUY' | 'SELL';
  x: number;
  width: number;
  entryPrice: number;
  entryZoneMin: number | null;
  entryZoneMax: number | null;
  stopLoss: number;
  takeProfits: Array<{ label: string; price: number; y: number }>;
  entryY: number;
  slY: number;
  maxTpY: number;
  riskBox: RectBox;
  rewardBox: RectBox;
  entryZoneBox: RectBox | null;
  rrText: string;
  rrBadgeBox: RectBox | null;
}

export interface InteractiveHitZone {
  id: string;
  title: string;
  subtitle: string;
  priceText: string;
  statusLabel: string;
  accentColor: string;
  rect: RectBox;
}

export interface SmartAnnotationPlan {
  viewport: InstitutionalViewport;
  candleBoxes: RectBox[];
  pills: PlacedRightRailPill[];
  zones: PlacedZoneVisual[];
  structureRays: PlacedStructureRay[];
  tradeBox: PlacedTradeBox | null;
  equilibriumLineY: number | null;
  premiumBand: { y1: number; y2: number } | null;
  discountBand: { y1: number; y2: number } | null;
  hitZones: InteractiveHitZone[];
}

export interface ViewportRangeOptions {
  startIndex?: number;
  endIndex?: number;
  fitTradeSetup?: boolean;
  yScaleMultiplier?: number;
  yPanOffsetRatio?: number;
}

export interface RenderChartOptions {
  layers?: Partial<ChartLayerVisibility>;
  detailMode?: ChartDetailDensity;
  viewportRange?: ViewportRangeOptions;
  crosshair?: { x: number; y: number } | null;
  hoveredHitId?: string | null;
  showWatermark?: boolean;
  titleBannerText?: string;
  theme?: 'dark' | 'light';
}

const VALID_NUMBER = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0;

/**
 * Formats asset prices cleanly based on instrument magnitude.
 */
export function formatInstitutionalPrice(val: number | null | undefined): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '-';
  const abs = Math.abs(val);
  if (abs >= 10000) return val.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (abs >= 100) return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (abs >= 20) return val.toFixed(3);
  return val.toFixed(4);
}

/**
 * Normalizes Unix epoch timestamps to milliseconds.
 */
export function normalizeEpochMs(ts: number): number {
  return ts < 1e12 ? ts * 1000 : ts;
}

/**
 * Formats candle timestamps concisely for the X-axis and crosshair readout.
 */
export function formatInstitutionalTime(ts: number, timeframe: string, includeDate = false): string {
  const d = new Date(normalizeEpochMs(ts));
  if (Number.isNaN(d.getTime())) return '';
  const tf = (timeframe || '').toLowerCase();
  if (tf.includes('daily') || tf === 'd1' || tf.includes('week') || tf.includes('month')) {
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: includeDate ? '2-digit' : undefined });
  }
  if (includeDate) {
    return `${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} ${d.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  }
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Exponential Moving Average calculator matching nativeTechnicalEngine.ts.
 */
export function computeEmaSeries(values: number[], period: number): Array<number | null> {
  if (values.length < period) return values.map(() => null);
  const out: Array<number | null> = new Array(period - 1).fill(null);
  const k = 2 / (period + 1);
  let ema = values.slice(0, period).reduce((acc, v) => acc + v, 0) / period;
  out.push(ema);
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    out.push(ema);
  }
  return out;
}

/**
 * Checks whether two 2D rectangles overlap within optional padding.
 */
export function rectsOverlap(a: RectBox, b: RectBox, pad = 2): boolean {
  return !(
    a.x + a.width + pad <= b.x ||
    b.x + b.width + pad <= a.x ||
    a.y + a.height + pad <= b.y ||
    b.y + b.height + pad <= a.y
  );
}

/**
 * Extracts active execution levels from an analysis record.
 */
export function getSetupKeyLevels(analysis: Partial<AIAnalysisResult> | null | undefined) {
  const setup = analysis?.tradeSetupDetails;
  const tradeType = analysis?.tradeType || 'WAIT';
  const entryPrice = VALID_NUMBER(analysis?.optimalEntry)
    ? analysis!.optimalEntry!
    : VALID_NUMBER(setup?.entryPrice)
    ? setup!.entryPrice
    : null;
  const stopLoss = VALID_NUMBER(analysis?.stopLoss)
    ? analysis!.stopLoss!
    : VALID_NUMBER(setup?.stopLoss)
    ? setup!.stopLoss
    : null;
  const tp1 = VALID_NUMBER(analysis?.takeProfit1)
    ? analysis!.takeProfit1!
    : VALID_NUMBER(setup?.takeProfit1)
    ? setup!.takeProfit1
    : null;
  const tp2 = VALID_NUMBER(analysis?.takeProfit2)
    ? analysis!.takeProfit2!
    : VALID_NUMBER(setup?.takeProfit2)
    ? setup!.takeProfit2
    : null;
  const tp3 = VALID_NUMBER(analysis?.takeProfit3)
    ? analysis!.takeProfit3!
    : VALID_NUMBER(setup?.takeProfit3)
    ? setup!.takeProfit3
    : null;
  const entryZoneMin = VALID_NUMBER(setup?.optimalEntryZone?.min) ? setup!.optimalEntryZone!.min : null;
  const entryZoneMax = VALID_NUMBER(setup?.optimalEntryZone?.max) ? setup!.optimalEntryZone!.max : null;

  return { tradeType, entryPrice, stopLoss, tp1, tp2, tp3, entryZoneMin, entryZoneMax };
}

/**
 * Computes institutional plot viewport and 1:1 bijective price <-> Y coordinate mapping.
 */
export function computeInstitutionalViewport(
  width: number,
  height: number,
  candles: CandleDataPoint[],
  analysis: Partial<AIAnalysisResult> | null | undefined,
  options: ViewportRangeOptions = {}
): InstitutionalViewport {
  const safeW = Math.max(236, width);
  const safeH = Math.max(300, height);
  const isUltraNarrow = safeW < 340;
  const isMobileWidth = safeW < 540;
  const isCompactWidth = safeW < 760;

  const yAxisGap = isUltraNarrow ? 3 : isMobileWidth ? 4 : 8;
  const yAxisWidth = isUltraNarrow ? 44 : isMobileWidth ? 52 : isCompactWidth ? 64 : 76;
  const railGap = isUltraNarrow ? 4 : isMobileWidth ? 6 : 8;
  const pillRailWidth = isUltraNarrow
    ? Math.max(72, Math.min(84, Math.round(safeW * 0.285)))
    : isMobileWidth
    ? Math.max(88, Math.min(104, Math.round(safeW * 0.27)))
    : isCompactWidth
    ? 118
    : 156;
  const rightMargin = isMobileWidth ? 2 : 4;
  const rightTotalGutter = yAxisGap + yAxisWidth + railGap + pillRailWidth + rightMargin;

  const plotLeft = isUltraNarrow ? 4 : isMobileWidth ? 6 : isCompactWidth ? 10 : 16;
  const plotTop = isUltraNarrow ? 32 : isMobileWidth ? 34 : isCompactWidth ? 36 : 42;
  const plotBottom = safeH - (isMobileWidth ? 26 : isCompactWidth ? 28 : 32);
  const plotHeight = Math.max(120, plotBottom - plotTop);

  const minPlotSpan = isUltraNarrow ? 74 : isMobileWidth ? 110 : isCompactWidth ? 170 : 220;
  const plotRight = Math.max(plotLeft + minPlotSpan, safeW - rightTotalGutter);
  const totalPlotW = plotRight - plotLeft;
  const projectionWidth = isUltraNarrow
    ? Math.min(38, Math.max(30, Math.round(totalPlotW * 0.28)))
    : isMobileWidth
    ? Math.min(52, Math.max(34, Math.round(totalPlotW * 0.22)))
    : Math.min(isCompactWidth ? 90 : 158, Math.max(isCompactWidth ? 68 : 108, Math.round(totalPlotW * 0.145)));
  const candlesAreaRight = Math.max(plotLeft + (isUltraNarrow ? 46 : isMobileWidth ? 72 : 140), plotRight - projectionWidth);
  const projectionLeft = candlesAreaRight;
  const projectionRight = plotRight;

  const totalCandles = candles.length;
  const defaultWindow = Math.min(totalCandles, 95);
  const rawEnd = options.endIndex !== undefined ? Math.round(options.endIndex) : totalCandles;
  const endIndex = Math.max(Math.min(totalCandles, rawEnd), Math.min(totalCandles, 12));
  const rawStart =
    options.startIndex !== undefined ? Math.round(options.startIndex) : Math.max(0, endIndex - defaultWindow);
  const startIndex = Math.max(0, Math.min(rawStart, Math.max(0, endIndex - 12)));
  const visibleCandles = candles.slice(startIndex, endIndex);

  const lows = visibleCandles.map((c) => c.low).filter(VALID_NUMBER);
  const highs = visibleCandles.map((c) => c.high).filter(VALID_NUMBER);
  let minP = lows.length ? Math.min(...lows) : 0;
  let maxP = highs.length ? Math.max(...highs) : 1;

  const baseCandleSpan = Math.max(maxP - minP, minP * 0.0025);
  const fitTradeSetup = options.fitTradeSetup !== false;

  if (fitTradeSetup && analysis && analysis.tradeType !== 'WAIT') {
    const setup = getSetupKeyLevels(analysis);
    const setupLevels = [
      analysis.currentPrice,
      setup.entryPrice,
      setup.stopLoss,
      setup.tp1,
      setup.tp2,
      setup.tp3,
    ].filter(VALID_NUMBER);

    for (const lvl of setupLevels) {
      // Keep candles readable; only pull in trade levels reasonably proportional to visible structure
      if (lvl >= minP - baseCandleSpan * 1.15 && lvl <= maxP + baseCandleSpan * 1.15) {
        if (lvl < minP) minP = lvl;
        if (lvl > maxP) maxP = lvl;
      }
    }
  } else if (VALID_NUMBER(analysis?.currentPrice)) {
    const cp = analysis!.currentPrice!;
    if (cp >= minP - baseCandleSpan * 0.4 && cp <= maxP + baseCandleSpan * 0.4) {
      minP = Math.min(minP, cp);
      maxP = Math.max(maxP, cp);
    }
  }

  let span = Math.max(maxP - minP, minP * 0.0025);
  minP -= span * 0.075;
  maxP += span * 0.075;
  span = Math.max(maxP - minP, 1e-6);

  const yMult = options.yScaleMultiplier && options.yScaleMultiplier > 0 ? options.yScaleMultiplier : 1;
  const yPan = options.yPanOffsetRatio || 0;
  if (yMult !== 1 || yPan !== 0) {
    const mid = (minP + maxP) / 2 + yPan * span;
    const half = (span / 2) / yMult;
    minP = mid - half;
    maxP = mid + half;
    span = Math.max(maxP - minP, 1e-6);
  }

  const count = Math.max(1, visibleCandles.length);
  const candleSpanW = candlesAreaRight - plotLeft;
  const stepW = candleSpanW / count;
  const candleBodyW = Math.max(2.5, Math.min(16, stepW * 0.66));

  const priceToY = (price: number): number =>
    plotBottom - ((price - minP) / span) * plotHeight;
  const yToPrice = (y: number): number =>
    minP + ((plotBottom - y) / plotHeight) * span;
  const isPriceVisible = (price: number): boolean =>
    VALID_NUMBER(price) && price >= minP && price <= maxP;

  return {
    width: safeW,
    height: safeH,
    plotLeft,
    plotTop,
    plotBottom,
    plotHeight,
    candlesAreaRight,
    projectionLeft,
    projectionRight,
    plotRight,
    yAxisX: plotRight + yAxisGap,
    yAxisWidth,
    pillRailX: plotRight + yAxisGap + yAxisWidth + railGap,
    pillRailWidth,
    startIndex,
    endIndex,
    visibleCandles,
    stepW,
    candleBodyW,
    minPrice: minP,
    maxPrice: maxP,
    priceSpan: span,
    priceToY,
    yToPrice,
    isPriceVisible,
  };
}

/**
 * Deterministic 1D interval collision solver for right-rail execution and S/R price pills.
 * Guarantees zero vertical overlap while preserving true anchorY coordinates for leader lines.
 */
export function solveRightRailPills(
  inputs: RightRailPillInput[],
  viewport: InstitutionalViewport
): PlacedRightRailPill[] {
  const pillHeight = viewport.width < 760 ? 20 : 22;
  const minGap = 4;
  const minCenterY = viewport.plotTop + pillHeight / 2 + 2;
  const maxCenterY = viewport.plotBottom - pillHeight / 2 - 2;
  const usableHeight = Math.max(24, maxCenterY - minCenterY);
  const maxAllowedPills = Math.max(3, Math.floor(usableHeight / (pillHeight + minGap)));

  // Filter strictly visible & deduplicate close identical prices with lower priority
  const visible = inputs
    .filter((p) => viewport.isPriceVisible(p.price))
    .sort((a, b) => a.priority - b.priority);

  const selected: RightRailPillInput[] = [];
  for (const item of visible) {
    if (selected.length >= maxAllowedPills) break;
    // Skip lower-priority S/R if an identical level is already represented on the rail
    const isDuplicateLevel = selected.some(
      (s) => Math.abs(s.price - item.price) / Math.max(item.price, 1e-6) < 0.00015 && item.kind === 'sr'
    );
    if (!isDuplicateLevel) selected.push(item);
  }

  if (selected.length === 0) return [];

  // Map anchorY and sort top-to-bottom vertically
  const items: PlacedRightRailPill[] = selected
    .map((p) => {
      const anchorY = viewport.priceToY(p.price);
      const clampedCenter = Math.max(minCenterY, Math.min(maxCenterY, anchorY));
      return {
        ...p,
        anchorY,
        boxCenterY: clampedCenter,
        boxY: clampedCenter - pillHeight / 2,
        boxHeight: pillHeight,
        needsLeader: false,
      };
    })
    .sort((a, b) => a.anchorY - b.anchorY);

  const stride = pillHeight + minGap;

  // Forward pass: resolve downward collisions
  for (let i = 1; i < items.length; i++) {
    if (items[i].boxCenterY < items[i - 1].boxCenterY + stride) {
      items[i].boxCenterY = items[i - 1].boxCenterY + stride;
    }
  }

  // Clamp last element to bottom edge and pull upward (backward pass)
  if (items[items.length - 1].boxCenterY > maxCenterY) {
    items[items.length - 1].boxCenterY = maxCenterY;
  }
  for (let i = items.length - 2; i >= 0; i--) {
    if (items[i].boxCenterY > items[i + 1].boxCenterY - stride) {
      items[i].boxCenterY = items[i + 1].boxCenterY - stride;
    }
  }

  // Final upper clamp safety pass (only pushes down within capacity since count <= maxAllowedPills)
  if (items[0].boxCenterY < minCenterY) {
    items[0].boxCenterY = minCenterY;
    for (let i = 1; i < items.length; i++) {
      if (items[i].boxCenterY < items[i - 1].boxCenterY + stride) {
        items[i].boxCenterY = items[i - 1].boxCenterY + stride;
      }
    }
  }

  for (const item of items) {
    item.boxY = Math.round(item.boxCenterY - pillHeight / 2);
    item.needsLeader = Math.abs(item.boxCenterY - item.anchorY) > 1.75;
  }

  return items;
}

function findCandleXByIso(
  isoDate: string | undefined,
  viewport: InstitutionalViewport
): number {
  const { visibleCandles, plotLeft, stepW } = viewport;
  if (!isoDate || visibleCandles.length === 0) {
    return plotLeft;
  }
  const targetMs = Date.parse(isoDate);
  if (!Number.isFinite(targetMs)) {
    return plotLeft;
  }
  const firstMs = normalizeEpochMs(visibleCandles[0].timestamp);
  if (targetMs <= firstMs) {
    return plotLeft;
  }

  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < visibleCandles.length; i++) {
    const ms = normalizeEpochMs(visibleCandles[i].timestamp);
    const diff = Math.abs(ms - targetMs);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return plotLeft + bestIdx * stepW;
}

interface ZonePalette {
  shortCode: string;
  fill: string;
  stroke: string;
  mutedFill: string;
  mutedStroke: string;
  accentHex: string;
}

function getSmcPalette(el: SmcElementLocation): ZonePalette {
  const isBull = el.direction === 'bullish';
  switch (el.category) {
    case 'FVG':
    case 'IMBALANCE':
    case 'DISPLACEMENT':
      return isBull
        ? {
            shortCode: 'FVG +',
            fill: 'rgba(223, 190, 111, 0.12)',
            stroke: '#DFBE6F',
            mutedFill: 'rgba(223, 190, 111, 0.04)',
            mutedStroke: 'rgba(223, 190, 111, 0.42)',
            accentHex: '#DFBE6F',
          }
        : {
            shortCode: 'FVG -',
            fill: 'rgba(212, 215, 222, 0.10)',
            stroke: '#D4D7DE',
            mutedFill: 'rgba(212, 215, 222, 0.035)',
            mutedStroke: 'rgba(212, 215, 222, 0.42)',
            accentHex: '#D4D7DE',
          };
    case 'IFVG':
      return {
        shortCode: 'IFVG',
        fill: 'rgba(201, 162, 75, 0.10)',
        stroke: '#C9A24B',
        mutedFill: 'rgba(201, 162, 75, 0.035)',
        mutedStroke: 'rgba(201, 162, 75, 0.42)',
        accentHex: '#C9A24B',
      };
    case 'BULLISH_OB':
    case 'DEMAND_ZONE':
      return {
        shortCode: el.category === 'DEMAND_ZONE' ? 'Demand' : 'OB +',
        fill: 'rgba(230, 206, 138, 0.13)',
        stroke: '#E6CE8A',
        mutedFill: 'rgba(230, 206, 138, 0.04)',
        mutedStroke: 'rgba(230, 206, 138, 0.45)',
        accentHex: '#E6CE8A',
      };
    case 'BEARISH_OB':
    case 'SUPPLY_ZONE':
      return {
        shortCode: el.category === 'SUPPLY_ZONE' ? 'Supply' : 'OB -',
        fill: 'rgba(176, 181, 191, 0.12)',
        stroke: '#B0B5BF',
        mutedFill: 'rgba(176, 181, 191, 0.035)',
        mutedStroke: 'rgba(176, 181, 191, 0.42)',
        accentHex: '#B0B5BF',
      };
    case 'BREAKER_BLOCK':
    case 'MITIGATION_BLOCK':
      return {
        shortCode: el.category === 'BREAKER_BLOCK' ? 'Breaker' : 'Mitig.',
        fill: 'rgba(201, 162, 75, 0.09)',
        stroke: '#8C6A22',
        mutedFill: 'rgba(201, 162, 75, 0.03)',
        mutedStroke: 'rgba(140, 106, 34, 0.45)',
        accentHex: '#C9A24B',
      };
    case 'BSL':
    case 'SSL':
    case 'EQUAL_HIGHS':
    case 'EQUAL_LOWS':
    case 'LIQUIDITY_POOL':
    case 'LIQUIDITY_SWEEP':
    case 'INDUCEMENT':
      return {
        shortCode:
          el.category === 'EQUAL_HIGHS'
            ? 'EQH $$$'
            : el.category === 'EQUAL_LOWS'
            ? 'EQL $$$'
            : el.category === 'BSL'
            ? 'BSL $$$'
            : el.category === 'SSL'
            ? 'SSL $$$'
            : el.category === 'LIQUIDITY_SWEEP'
            ? 'Sweep'
            : 'Liq $$$',
        fill: 'rgba(201, 162, 75, 0.09)',
        stroke: '#C9A24B',
        mutedFill: 'rgba(201, 162, 75, 0.03)',
        mutedStroke: 'rgba(201, 162, 75, 0.4)',
        accentHex: '#C9A24B',
      };
    default:
      return {
        shortCode: el.category,
        fill: 'rgba(138, 143, 153, 0.08)',
        stroke: '#8A8F99',
        mutedFill: 'rgba(138, 143, 153, 0.03)',
        mutedStroke: 'rgba(138, 143, 153, 0.35)',
        accentHex: '#8A8F99',
      };
  }
}

function isFvgCategory(cat: SmcElementCategory): boolean {
  return cat === 'FVG' || cat === 'IFVG' || cat === 'IMBALANCE' || cat === 'DISPLACEMENT';
}

function isOrderBlockCategory(cat: SmcElementCategory): boolean {
  return (
    cat === 'BULLISH_OB' ||
    cat === 'BEARISH_OB' ||
    cat === 'BREAKER_BLOCK' ||
    cat === 'MITIGATION_BLOCK' ||
    cat === 'SUPPLY_ZONE' ||
    cat === 'DEMAND_ZONE'
  );
}

function isLiquidityCategory(cat: SmcElementCategory): boolean {
  return (
    cat === 'LIQUIDITY_POOL' ||
    cat === 'LIQUIDITY_SWEEP' ||
    cat === 'EQUAL_HIGHS' ||
    cat === 'EQUAL_LOWS' ||
    cat === 'BSL' ||
    cat === 'SSL' ||
    cat === 'INDUCEMENT'
  );
}

function statusRank(status: SmcElementLocation['status']): number {
  if (!status || status === 'unmitigated' || status === 'active') return 0;
  if (status === 'partially_mitigated') return 1;
  return 2; // mitigated / swept
}

function translateStatusAr(status: string | undefined): string {
  switch (status) {
    case 'unmitigated':
    case 'active':
      return 'نشطة (غير مُختبرة)';
    case 'partially_mitigated':
      return 'مُختبرة جزئياً';
    case 'mitigated':
      return 'مُختبرة بالكامل';
    case 'swept':
      return 'تم سحب السيولة';
    default:
      return 'مفعّلة';
  }
}

/**
 * Builds a complete, collision-free Smart Annotation Plan for both interactive canvas & high-res static PNG export.
 */
export function buildSmartAnnotationPlan(
  width: number,
  height: number,
  candles: CandleDataPoint[],
  analysis: Partial<AIAnalysisResult> | null | undefined,
  options: {
    layers?: Partial<ChartLayerVisibility>;
    detailMode?: ChartDetailDensity;
    viewportRange?: ViewportRangeOptions;
  } = {}
): SmartAnnotationPlan {
  const layers: ChartLayerVisibility = { ...DEFAULT_LAYER_VISIBILITY, ...options.layers };
  const detailMode: ChartDetailDensity = options.detailMode || 'standard';
  const viewport = computeInstitutionalViewport(width, height, candles, analysis, options.viewportRange);

  const candleBoxes: RectBox[] = [];
  for (let i = 0; i < viewport.visibleCandles.length; i++) {
    const c = viewport.visibleCandles[i];
    const xCenter = viewport.plotLeft + (i + 0.5) * viewport.stepW;
    const yH = viewport.priceToY(c.high);
    const yL = viewport.priceToY(c.low);
    candleBoxes.push({
      x: xCenter - viewport.candleBodyW / 2 - 2,
      y: Math.min(yH, yL) - 2,
      width: viewport.candleBodyW + 4,
      height: Math.max(4, Math.abs(yL - yH) + 4),
    });
  }

  const occupiedLabels: RectBox[] = [];
  const hitZones: InteractiveHitZone[] = [];

  const placeNonCollidingBadge = (
    preferredX: number,
    preferredY: number,
    badgeW: number,
    badgeH: number,
    minYBound: number,
    maxYBound: number,
    allowInsideCandles = false
  ): RectBox | null => {
    const clampedX = Math.max(viewport.plotLeft + 4, Math.min(viewport.projectionRight - badgeW - 4, preferredX));
    const candidateYs = [
      preferredY,
      preferredY - badgeH - 3,
      preferredY + badgeH + 3,
      preferredY - (badgeH + 3) * 2,
      preferredY + (badgeH + 3) * 2,
    ];
    for (const cy of candidateYs) {
      if (cy < minYBound || cy + badgeH > maxYBound) continue;
      const box: RectBox = { x: clampedX, y: cy, width: badgeW, height: badgeH };
      if (occupiedLabels.some((r) => rectsOverlap(box, r, 3))) continue;
      if (!allowInsideCandles && candleBoxes.some((c) => rectsOverlap(box, c, 2))) continue;
      occupiedLabels.push(box);
      return box;
    }
    return null;
  };

  // 1. Dedicated Trade Setup Risk / Reward Box (projected inside the clean projection gutter!)
  let tradeBox: PlacedTradeBox | null = null;
  const setup = getSetupKeyLevels(analysis);
  if (
    layers.tradeSetup &&
    (setup.tradeType === 'BUY' || setup.tradeType === 'SELL') &&
    VALID_NUMBER(setup.entryPrice) &&
    VALID_NUMBER(setup.stopLoss)
  ) {
    const entryY = viewport.priceToY(setup.entryPrice);
    const slY = viewport.priceToY(setup.stopLoss);
    const tpsRaw = [
      setup.tp1 ? { label: 'TP1', price: setup.tp1 } : null,
      setup.tp2 ? { label: 'TP2', price: setup.tp2 } : null,
      setup.tp3 ? { label: 'TP3', price: setup.tp3 } : null,
    ].filter((x): x is { label: string; price: number } => Boolean(x));

    const takeProfits = tpsRaw.map((tp) => ({
      ...tp,
      y: Math.max(viewport.plotTop, Math.min(viewport.plotBottom, viewport.priceToY(tp.price))),
    }));

    const furthestTpY =
      takeProfits.length > 0
        ? setup.tradeType === 'BUY'
          ? Math.min(...takeProfits.map((t) => t.y))
          : Math.max(...takeProfits.map((t) => t.y))
        : entryY;

    const clampedEntryY = Math.max(viewport.plotTop, Math.min(viewport.plotBottom, entryY));
    const clampedSlY = Math.max(viewport.plotTop, Math.min(viewport.plotBottom, slY));

    const isNarrowView = viewport.width < 540;
    const isUltraNarrowView = viewport.width < 340;
    const boxX = viewport.projectionLeft + (isUltraNarrowView ? 2 : isNarrowView ? 3 : 6);
    const boxW = Math.max(20, viewport.projectionRight - boxX - (isNarrowView ? 2 : 4));

    const riskTop = Math.min(clampedEntryY, clampedSlY);
    const riskH = Math.max(4, Math.abs(clampedSlY - clampedEntryY));
    const rewardTop = Math.min(clampedEntryY, furthestTpY);
    const rewardH = Math.max(4, Math.abs(furthestTpY - clampedEntryY));

    let entryZoneBox: RectBox | null = null;
    if (setup.entryZoneMin && setup.entryZoneMax) {
      const zY1 = Math.max(viewport.plotTop, Math.min(viewport.plotBottom, viewport.priceToY(setup.entryZoneMax)));
      const zY2 = Math.max(viewport.plotTop, Math.min(viewport.plotBottom, viewport.priceToY(setup.entryZoneMin)));
      entryZoneBox = {
        x: viewport.plotLeft,
        y: Math.min(zY1, zY2),
        width: viewport.projectionRight - viewport.plotLeft,
        height: Math.max(6, Math.abs(zY2 - zY1)),
      };
    }

    const rrStr = isNarrowView
      ? (analysis?.riskRewardRatio ? `${analysis.riskRewardRatio}` : 'RR')
      : (analysis?.riskRewardRatio ? `R:R ${analysis.riskRewardRatio}` : 'SETUP');
    const rrW = Math.min(boxW, Math.max(isUltraNarrowView ? 24 : isNarrowView ? 28 : 58, rrStr.length * (isUltraNarrowView ? 4.8 : isNarrowView ? 5.6 : 7.2) + (isUltraNarrowView ? 4 : isNarrowView ? 6 : 12)));
    const rrBadgeY =
      setup.tradeType === 'BUY'
        ? Math.max(viewport.plotTop + 4, clampedEntryY - 24)
        : Math.min(viewport.plotBottom - 22, clampedEntryY + 4);
    const rrBadgeBox = placeNonCollidingBadge(
      isNarrowView ? boxX : boxX + 4,
      rrBadgeY,
      rrW,
      isNarrowView ? 17 : 19,
      viewport.plotTop + 2,
      viewport.plotBottom - 2,
      false
    );

    tradeBox = {
      tradeType: setup.tradeType,
      x: boxX,
      width: boxW,
      entryPrice: setup.entryPrice,
      entryZoneMin: setup.entryZoneMin,
      entryZoneMax: setup.entryZoneMax,
      stopLoss: setup.stopLoss,
      takeProfits,
      entryY: clampedEntryY,
      slY: clampedSlY,
      maxTpY: furthestTpY,
      riskBox: { x: boxX, y: riskTop, width: boxW, height: riskH },
      rewardBox: { x: boxX, y: rewardTop, width: boxW, height: rewardH },
      entryZoneBox,
      rrText: rrStr,
      rrBadgeBox,
    };

    hitZones.push({
      id: 'trade_setup_box',
      title: `خطة ${setup.tradeType} • ${rrStr}`,
      subtitle: analysis?.tradeSetupDetails?.entrySelectionReasonsAr || 'منطقة التنفيذ وإدارة المخاطر',
      priceText: `Entry ${formatInstitutionalPrice(setup.entryPrice)} | SL ${formatInstitutionalPrice(setup.stopLoss)}`,
      statusLabel: setup.tp1 ? `TP1 ${formatInstitutionalPrice(setup.tp1)}` : 'مفعل',
      accentColor: setup.tradeType === 'BUY' ? '#DFBE6F' : '#D4D7DE',
      rect: {
        x: boxX,
        y: Math.min(riskTop, rewardTop),
        width: boxW,
        height: Math.max(16, Math.max(riskTop + riskH, rewardTop + rewardH) - Math.min(riskTop, rewardTop)),
      },
    });
  }

  // 2. Smart Money Zones (FVG, Order Blocks, Liquidity, Supply/Demand)
  const smcElements = Array.isArray(analysis?.smcAnalysis?.elements)
    ? analysis!.smcAnalysis!.elements
    : [];

  const sortedSmc = smcElements
    .filter((el) => VALID_NUMBER(el.minPrice) && VALID_NUMBER(el.maxPrice))
    .map((el, idx) => {
      const mid = VALID_NUMBER(el.midPrice) ? el.midPrice : (el.minPrice + el.maxPrice) / 2;
      const dist = VALID_NUMBER(analysis?.currentPrice)
        ? Math.abs(mid - analysis!.currentPrice!) / Math.max(analysis!.currentPrice!, 1e-6)
        : idx * 0.01;
      return { el, rank: statusRank(el.status), dist, idx };
    })
    .filter(({ el, rank }) => {
      if (isFvgCategory(el.category) && !layers.fvg) return false;
      if (isOrderBlockCategory(el.category) && !layers.orderBlocks) return false;
      if (isLiquidityCategory(el.category) && !layers.liquidity) return false;
      if (detailMode === 'compact') return rank === 0;
      if (detailMode === 'standard') return rank <= 1;
      return true;
    })
    .sort((a, b) => a.rank - b.rank || a.dist - b.dist);

  const maxZonesByDensity = detailMode === 'compact' ? 3 : detailMode === 'standard' ? 7 : 14;
  const zones: PlacedZoneVisual[] = [];

  for (const item of sortedSmc) {
    if (zones.length >= maxZonesByDensity) break;
    const { el, idx } = item;
    const topP = Math.max(el.minPrice, el.maxPrice);
    const botP = Math.min(el.minPrice, el.maxPrice);
    const rawYTop = viewport.priceToY(topP);
    const rawYBot = viewport.priceToY(botP);

    if (rawYBot < viewport.plotTop || rawYTop > viewport.plotBottom) continue;

    const yTop = Math.max(viewport.plotTop, rawYTop);
    const rawH = Math.abs(rawYBot - rawYTop);
    const yBottom = Math.min(viewport.plotBottom, Math.max(yTop + 4, rawYTop + rawH));

    const startX = findCandleXByIso(el.detectedAt, viewport);
    const isMitigated = statusRank(el.status) === 2;
    const isPartial = statusRank(el.status) === 1;
    const x2 = isMitigated ? Math.min(viewport.candlesAreaRight, startX + Math.max(90, viewport.stepW * 18)) : viewport.projectionRight;
    const x1 = Math.min(startX, viewport.candlesAreaRight - 28);

    const pal = getSmcPalette(el);
    const isNarrowLayout = viewport.width < 460;
    const isUltraNarrowLayout = viewport.width < 340;
    const displayTitle = isNarrowLayout
      ? pal.shortCode
          .replace('Supply', 'SUP')
          .replace('Demand', 'DEM')
          .replace('EQH $$$', 'EQH')
          .replace('EQL $$$', 'EQL')
          .replace('Liq $$$', 'LIQ')
          .replace('BSL $$$', 'BSL')
          .replace('SSL $$$', 'SSL')
          .replace(' ', '')
      : pal.shortCode;
    const maxProjTagW = Math.max(22, viewport.projectionRight - viewport.projectionLeft - (isUltraNarrowLayout ? 3 : 8));
    const zoneTagW = Math.min(
      maxProjTagW,
      Math.max(isUltraNarrowLayout ? 22 : isNarrowLayout ? 28 : 44, displayTitle.length * (isUltraNarrowLayout ? 4.8 : isNarrowLayout ? 5.6 : 7) + (isUltraNarrowLayout ? 5 : 10))
    );
    // Place zone labels cleanly in the projection buffer (right of last candle) or at left border if mitigated!
    const preferredLabelX = isMitigated ? x1 + 4 : viewport.projectionRight - zoneTagW - (isUltraNarrowLayout ? 2 : 4);
    const preferredLabelY = yTop + Math.max(2, Math.min((yBottom - yTop - 16) / 2, 4));
    const labelBox =
      detailMode === 'compact' || !isMitigated
        ? placeNonCollidingBadge(
            preferredLabelX,
            preferredLabelY,
            zoneTagW,
            isUltraNarrowLayout ? 14 : 16,
            viewport.plotTop + 2,
            viewport.plotBottom - 2,
            false
          )
        : null;

    const id = `smc_${el.category}_${idx}`;
    const hitBox: RectBox = {
      x: x1,
      y: yTop,
      width: Math.max(16, x2 - x1),
      height: Math.max(8, yBottom - yTop),
    };

    zones.push({
      id,
      category: el.category,
      title: displayTitle,
      detailText: el.locationAr || pal.shortCode,
      minPrice: botP,
      maxPrice: topP,
      status: translateStatusAr(el.status),
      isActive: !isMitigated && !isPartial,
      isPartial,
      x1,
      x2,
      yTop,
      yBottom,
      fillColor: isMitigated ? pal.mutedFill : isPartial ? pal.mutedFill : pal.fill,
      strokeColor: isMitigated ? pal.mutedStroke : pal.stroke,
      dashed: isMitigated || isPartial || isLiquidityCategory(el.category),
      labelBox,
      hitBox,
    });

    hitZones.push({
      id,
      title: `${pal.shortCode} (${el.direction === 'bullish' ? 'صاعد' : el.direction === 'bearish' ? 'هابط' : 'محايد'})`,
      subtitle: el.locationAr || 'نطاق سيولة / أموال ذكية معتمد من المحرك',
      priceText: `${formatInstitutionalPrice(botP)} – ${formatInstitutionalPrice(topP)}`,
      statusLabel: translateStatusAr(el.status),
      accentColor: pal.accentHex,
      rect: hitBox,
    });
  }

  // 3. BOS & CHoCH Structural Break Rays
  const structureRays: PlacedStructureRay[] = [];
  if (layers.structure) {
    const rawStructure: Array<{ kind: 'BOS' | 'CHoCH'; direction: 'bullish' | 'bearish'; price: number; noteAr: string; detectedAt?: string }> = [];
    for (const pt of analysis?.priceAction?.choch || []) {
      if (VALID_NUMBER(pt.price)) rawStructure.push({ kind: 'CHoCH', ...pt });
    }
    for (const pt of analysis?.priceAction?.bos || []) {
      if (VALID_NUMBER(pt.price)) rawStructure.push({ kind: 'BOS', ...pt });
    }

    const maxRays = detailMode === 'compact' ? 2 : detailMode === 'standard' ? 4 : 8;
    const recentRays = rawStructure.slice(-maxRays);
    recentRays.forEach((pt, idx) => {
      if (!viewport.isPriceVisible(pt.price)) return;
      const y = viewport.priceToY(pt.price);
      const x1 = Math.min(viewport.candlesAreaRight - 40, findCandleXByIso(pt.detectedAt, viewport));
      const x2 = Math.min(viewport.candlesAreaRight + 12, x1 + Math.max(70, viewport.stepW * 16));
      const isBull = pt.direction === 'bullish';
      const color = isBull ? '#DFBE6F' : '#D4D7DE';
      const label = `${pt.kind} ${isBull ? '▲' : '▼'}`;
      const badgeW = 54;
      const preferredBadgeX = Math.min(viewport.projectionRight - badgeW - 6, Math.max(viewport.plotLeft + 6, x2 - badgeW));
      const badgeY = isBull ? y - 18 : y + 3;
      const labelBox = placeNonCollidingBadge(
        preferredBadgeX,
        badgeY,
        badgeW,
        15,
        viewport.plotTop + 2,
        viewport.plotBottom - 2,
        false
      );

      const id = `struct_${pt.kind}_${idx}`;
      structureRays.push({
        id,
        kind: pt.kind,
        direction: pt.direction,
        price: pt.price,
        noteAr: pt.noteAr || `${pt.kind} عند ${formatInstitutionalPrice(pt.price)}`,
        x1,
        x2,
        y,
        color,
        label,
        labelBox,
      });

      hitZones.push({
        id,
        title: `${pt.kind} (${isBull ? 'كسر هيكل صاعد' : 'تغير هيكل هابط'})`,
        subtitle: pt.noteAr,
        priceText: formatInstitutionalPrice(pt.price),
        statusLabel: 'هيكل السوق',
        accentColor: color,
        rect: { x: x1, y: y - 8, width: Math.max(24, x2 - x1), height: 16 },
      });
    });
  }

  // 4. Premium / Discount / Equilibrium Background Context (Advanced or Standard with Structure)
  let equilibriumLineY: number | null = null;
  let premiumBand: { y1: number; y2: number } | null = null;
  let discountBand: { y1: number; y2: number } | null = null;
  if (layers.structure && detailMode !== 'compact') {
    const eq = analysis?.smcAnalysis?.equilibriumPrice;
    if (VALID_NUMBER(eq) && viewport.isPriceVisible(eq)) {
      equilibriumLineY = viewport.priceToY(eq);
    }
    if (detailMode === 'advanced') {
      const prem = analysis?.smcAnalysis?.premiumZone;
      const disc = analysis?.smcAnalysis?.discountZone;
      if (prem && VALID_NUMBER(prem.minPrice) && VALID_NUMBER(prem.maxPrice)) {
        const py1 = Math.max(viewport.plotTop, viewport.priceToY(Math.max(prem.minPrice, prem.maxPrice)));
        const py2 = Math.min(viewport.plotBottom, viewport.priceToY(Math.min(prem.minPrice, prem.maxPrice)));
        if (py2 > py1) premiumBand = { y1: py1, y2: py2 };
      }
      if (disc && VALID_NUMBER(disc.minPrice) && VALID_NUMBER(disc.maxPrice)) {
        const dy1 = Math.max(viewport.plotTop, viewport.priceToY(Math.max(disc.minPrice, disc.maxPrice)));
        const dy2 = Math.min(viewport.plotBottom, viewport.priceToY(Math.min(disc.minPrice, disc.maxPrice)));
        if (dy2 > dy1) discountBand = { y1: dy1, y2: dy2 };
      }
    }
  }

  // 5. Right-Rail Execution + S/R Price Pills (100% Anti-Collision)
  const pillInputs: RightRailPillInput[] = [];

  if (layers.tradeSetup && setup.tradeType !== 'WAIT') {
    if (VALID_NUMBER(setup.entryPrice)) {
      pillInputs.push({
        id: 'pill_entry',
        label: 'ENTRY',
        price: setup.entryPrice,
        color: '#E5E7EC',
        bgColor: '#17171D',
        textColor: '#F5F6F8',
        priority: 1,
        lineStyle: 'solid',
        kind: 'entry',
      });
    }
    if (VALID_NUMBER(setup.stopLoss)) {
      pillInputs.push({
        id: 'pill_sl',
        label: 'SL',
        price: setup.stopLoss,
        color: '#B0B5BF',
        bgColor: '#141418',
        textColor: '#D4D7DE',
        priority: 2,
        lineStyle: 'solid',
        kind: 'sl',
      });
    }
    if (VALID_NUMBER(setup.tp1)) {
      pillInputs.push({
        id: 'pill_tp1',
        label: 'TP1',
        price: setup.tp1,
        color: '#DFBE6F',
        bgColor: '#16130C',
        textColor: '#E6CE8A',
        priority: 3,
        lineStyle: 'dashed',
        kind: 'tp',
      });
    }
    if (VALID_NUMBER(setup.tp2)) {
      pillInputs.push({
        id: 'pill_tp2',
        label: 'TP2',
        price: setup.tp2,
        color: '#C9A24B',
        bgColor: '#1B160C',
        textColor: '#EFE0B4',
        priority: 4,
        lineStyle: 'dashed',
        kind: 'tp',
      });
    }
    if (VALID_NUMBER(setup.tp3) && detailMode !== 'compact') {
      pillInputs.push({
        id: 'pill_tp3',
        label: 'TP3',
        price: setup.tp3,
        color: '#E6CE8A',
        bgColor: '#1B160C',
        textColor: '#F5F6F8',
        priority: 5,
        lineStyle: 'dotted',
        kind: 'tp',
      });
    }
  }

  if (VALID_NUMBER(analysis?.currentPrice)) {
    pillInputs.push({
      id: 'pill_live',
      label: 'LIVE',
      price: analysis!.currentPrice!,
      color: '#C9A24B',
      bgColor: '#C9A24B',
      textColor: '#050506',
      priority: 3,
      lineStyle: 'dotted',
      kind: 'live',
    });
  }

  if (layers.supportResistance && detailMode !== 'compact') {
    const srCap = detailMode === 'standard' ? 2 : 3;
    const resLevels = (analysis?.resistanceLevels || []).filter(VALID_NUMBER).slice(0, srCap);
    const supLevels = (analysis?.supportLevels || []).filter(VALID_NUMBER).slice(0, srCap);

    resLevels.forEach((p, idx) => {
      pillInputs.push({
        id: `pill_res_${idx}`,
        label: `R${idx + 1}`,
        price: p,
        color: 'rgba(176, 181, 191, 0.75)',
        bgColor: '#141418',
        textColor: '#D4D7DE',
        priority: 10 + idx,
        lineStyle: 'dashed',
        kind: 'sr',
      });
    });

    supLevels.forEach((p, idx) => {
      pillInputs.push({
        id: `pill_sup_${idx}`,
        label: `S${idx + 1}`,
        price: p,
        color: 'rgba(201, 162, 75, 0.75)',
        bgColor: '#16130C',
        textColor: '#DFBE6F',
        priority: 15 + idx,
        lineStyle: 'dashed',
        kind: 'sr',
      });
    });
  }

  const pills = solveRightRailPills(pillInputs, viewport);

  return {
    viewport,
    candleBoxes,
    pills,
    zones,
    structureRays,
    tradeBox,
    equilibriumLineY,
    premiumBand,
    discountBand,
    hitZones,
  };
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * Renders the complete Institutional Chart + Smart Annotation Plan onto any HTML5 2D Canvas context.
 */
export function renderInstitutionalChartOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  candles: CandleDataPoint[],
  analysis: Partial<AIAnalysisResult> | null | undefined,
  options: RenderChartOptions = {}
): SmartAnnotationPlan {
  const layers: ChartLayerVisibility = { ...DEFAULT_LAYER_VISIBILITY, ...options.layers };
  const detailMode: ChartDetailDensity = options.detailMode || 'standard';

  const plan = buildSmartAnnotationPlan(width, height, candles, analysis, {
    layers,
    detailMode,
    viewportRange: options.viewportRange,
  });
  const { viewport } = plan;

  const isUltraNarrow = viewport.width < 340;
  const isMobileWidth = viewport.width < 540;
  const isLight = options.theme === 'light';

  // 1. Canvas Background (Pearl Ivory & Champagne in Light Mode | Deep Obsidian & Gold in Dark Mode)
  ctx.save();
  // Enforce LTR layout direction so technical badges ("FVG +", "BOS ▼", prices) never invert inside RTL DOM pages
  ctx.direction = 'ltr';
  ctx.fillStyle = isLight ? '#FCF9F3' : '#050506';
  ctx.fillRect(0, 0, width, height);

  const grad = ctx.createRadialGradient(
    viewport.plotLeft + (viewport.candlesAreaRight - viewport.plotLeft) * 0.45,
    viewport.plotTop + viewport.plotHeight * 0.45,
    30,
    viewport.plotLeft + (viewport.candlesAreaRight - viewport.plotLeft) * 0.5,
    viewport.plotTop + viewport.plotHeight * 0.5,
    width * 0.65
  );
  grad.addColorStop(0, isLight ? 'rgba(212, 168, 71, 0.10)' : 'rgba(212, 168, 71, 0.06)');
  grad.addColorStop(1, isLight ? 'rgba(252, 249, 243, 0)' : 'rgba(5, 5, 6, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle divider lines separating plot, Y-axis, and right pill rail
  ctx.strokeStyle = isLight ? 'rgba(166, 128, 48, 0.22)' : 'rgba(214, 218, 226, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(viewport.plotRight, viewport.plotTop);
  ctx.lineTo(viewport.plotRight, viewport.plotBottom);
  ctx.moveTo(viewport.plotLeft, viewport.plotBottom);
  ctx.lineTo(viewport.plotRight, viewport.plotBottom);
  ctx.stroke();

  // 2. Price & Time Grid
  const ySteps = isMobileWidth ? 5 : 6;
  ctx.font = isUltraNarrow
    ? '600 8.5px ui-monospace, SFMono-Regular, Menlo, monospace'
    : isMobileWidth
    ? '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace'
    : '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= ySteps; i++) {
    const ratio = i / ySteps;
    const p = viewport.minPrice + ratio * viewport.priceSpan;
    const y = viewport.priceToY(p);

    ctx.strokeStyle = isLight ? 'rgba(166, 128, 48, 0.14)' : 'rgba(214, 218, 226, 0.10)';
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(viewport.plotLeft, y);
    ctx.lineTo(viewport.plotRight, y);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = isLight ? '#5C564B' : '#8E94A0';
    ctx.textAlign = 'left';
    const labelY = i === ySteps ? y + 7 : i === 0 ? y - 6 : y;
    ctx.fillText(formatInstitutionalPrice(p), viewport.yAxisX, labelY);
  }

  const tf = analysis?.timeframe || 'H1';
  const candleSpanPx = Math.max(60, viewport.candlesAreaRight - viewport.plotLeft);
  const maxXLabelsByWidth = Math.max(2, Math.min(8, Math.floor(candleSpanPx / (isUltraNarrow ? 62 : isMobileWidth ? 58 : 96))));
  const xTickCount = Math.min(maxXLabelsByWidth, Math.max(2, Math.floor(viewport.visibleCandles.length / 12)));
  ctx.font = isUltraNarrow
    ? '500 8.5px ui-monospace, SFMono-Regular, Menlo, monospace'
    : isMobileWidth
    ? '500 9.5px ui-monospace, SFMono-Regular, Menlo, monospace'
    : '500 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textBaseline = 'alphabetic';
  for (let i = 0; i < xTickCount; i++) {
    const idx = Math.min(
      viewport.visibleCandles.length - 1,
      Math.round((i / Math.max(1, xTickCount - 1)) * (viewport.visibleCandles.length - 1))
    );
    const x = viewport.plotLeft + (idx + 0.5) * viewport.stepW;
    ctx.strokeStyle = isLight ? 'rgba(166, 128, 48, 0.12)' : 'rgba(214, 218, 226, 0.08)';
    ctx.setLineDash([3, 7]);
    ctx.beginPath();
    ctx.moveTo(x, viewport.plotTop);
    ctx.lineTo(x, viewport.plotBottom);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = isLight ? '#5C564B' : '#8E94A0';
    // Keep outer edge timestamps from overhanging past plotLeft or candlesAreaRight
    const textX = Math.max(viewport.plotLeft + 18, Math.min(viewport.candlesAreaRight - 18, x));
    ctx.textAlign = 'center';
    ctx.fillText(formatInstitutionalTime(viewport.visibleCandles[idx].timestamp, tf), textX, viewport.plotBottom + (isMobileWidth ? 16 : 18));
  }

  // Optional Subtle Watermark
  if (options.showWatermark !== false) {
    ctx.fillStyle = isLight ? 'rgba(184, 137, 45, 0.09)' : 'rgba(212, 168, 71, 0.06)';
    ctx.font = isUltraNarrow ? '800 12px Cairo, sans-serif' : isMobileWidth ? '800 15px Cairo, sans-serif' : '800 26px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `GoldPulse Live • ${analysis?.pairSymbol || 'CHART'} • ${tf}`,
      viewport.plotLeft + (viewport.candlesAreaRight - viewport.plotLeft) / 2,
      viewport.plotTop + viewport.plotHeight * 0.5
    );
  }

  // Clip inside plot area for candles, zones, EMAs, and trade setup boxes
  ctx.save();
  ctx.beginPath();
  ctx.rect(
    viewport.plotLeft,
    viewport.plotTop,
    viewport.projectionRight - viewport.plotLeft,
    viewport.plotHeight
  );
  ctx.clip();

  // 3. Premium / Discount left indicator + Equilibrium line
  if (plan.premiumBand) {
    ctx.fillStyle = 'rgba(176, 181, 191, 0.22)';
    ctx.fillRect(viewport.plotLeft, plan.premiumBand.y1, 5, plan.premiumBand.y2 - plan.premiumBand.y1);
  }
  if (plan.discountBand) {
    ctx.fillStyle = 'rgba(201, 162, 75, 0.22)';
    ctx.fillRect(viewport.plotLeft, plan.discountBand.y1, 5, plan.discountBand.y2 - plan.discountBand.y1);
  }
  if (plan.equilibriumLineY !== null) {
    ctx.strokeStyle = 'rgba(201, 162, 75, 0.45)';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(viewport.plotLeft, plan.equilibriumLineY);
    ctx.lineTo(viewport.candlesAreaRight, plan.equilibriumLineY);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 4. Entry Zone Background Band (when range is provided)
  if (plan.tradeBox?.entryZoneBox) {
    const eb = plan.tradeBox.entryZoneBox;
    ctx.fillStyle = 'rgba(212, 215, 222, 0.08)';
    ctx.fillRect(eb.x, eb.y, eb.width, eb.height);
    ctx.strokeStyle = 'rgba(212, 215, 222, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(eb.x, eb.y, eb.width, eb.height);
  }

  // 5. Smart Money / Liquidity Zones
  for (const z of plan.zones) {
    const isHovered = options.hoveredHitId === z.id;
    ctx.fillStyle = isHovered ? 'rgba(201, 162, 75, 0.22)' : z.fillColor;
    ctx.fillRect(z.x1, z.yTop, z.x2 - z.x1, z.yBottom - z.yTop);

    ctx.strokeStyle = isHovered ? '#DFBE6F' : z.strokeColor;
    ctx.lineWidth = z.isActive || isHovered ? 1.25 : 1;
    ctx.setLineDash(z.dashed ? [5, 4] : []);
    ctx.strokeRect(z.x1, z.yTop, z.x2 - z.x1, z.yBottom - z.yTop);
    ctx.setLineDash([]);
  }

  // 6. Real Volume Histogram (in Advanced Mode only, strictly genuine non-zero volume)
  const hasRealVolume =
    detailMode === 'advanced' &&
    viewport.visibleCandles.some((c) => typeof c.volume === 'number' && c.volume > 0);
  if (hasRealVolume) {
    const maxVol = Math.max(...viewport.visibleCandles.map((c) => c.volume || 0), 1);
    const volMaxH = viewport.plotHeight * 0.14;
    const barW = Math.max(2, viewport.candleBodyW * 0.9);
    for (let i = 0; i < viewport.visibleCandles.length; i++) {
      const c = viewport.visibleCandles[i];
      if (!c.volume || c.volume <= 0) continue;
      const cx = viewport.plotLeft + (i + 0.5) * viewport.stepW;
      const bh = Math.max(2, (c.volume / maxVol) * volMaxH);
      ctx.fillStyle = c.close >= c.open ? 'rgba(201, 162, 75, 0.18)' : 'rgba(176, 181, 191, 0.16)';
      ctx.fillRect(cx - barW / 2, viewport.plotBottom - bh, barW, bh);
    }
  }

  // 7. Exponential Moving Averages (EMA 20 & 50 in standard; + EMA 9 & 200 in advanced)
  if (layers.ema && candles.length >= 20) {
    const closes = candles.map((c) => c.close);
    const drawEma = (period: number, color: string, lw = 1.6, dash: number[] = []) => {
      const fullSeries = computeEmaSeries(closes, period);
      const sliced = fullSeries.slice(viewport.startIndex, viewport.endIndex);
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.setLineDash(dash);
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < sliced.length; i++) {
        const val = sliced[i];
        if (val === null || !Number.isFinite(val)) continue;
        const x = viewport.plotLeft + (i + 0.5) * viewport.stepW;
        const y = viewport.priceToY(val);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);
    };

    if (detailMode === 'advanced') {
      drawEma(200, 'rgba(138, 143, 153, 0.75)', 1.5, [6, 4]);
      drawEma(9, 'rgba(201, 162, 75, 0.72)', 1.25);
    }
    drawEma(50, 'rgba(212, 215, 222, 0.85)', 1.65);
    drawEma(20, 'rgba(230, 206, 138, 0.92)', 1.75);
  }

  // 8. Dedicated Trade Setup Risk & Reward Projection Tool (clear of all candlesticks!)
  if (plan.tradeBox) {
    const tb = plan.tradeBox;
    // Risk shading (silver/platinum)
    ctx.fillStyle = 'rgba(176, 181, 191, 0.11)';
    ctx.fillRect(tb.riskBox.x, tb.riskBox.y, tb.riskBox.width, tb.riskBox.height);
    ctx.strokeStyle = 'rgba(212, 215, 222, 0.42)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tb.riskBox.x, tb.riskBox.y, tb.riskBox.width, tb.riskBox.height);

    // Reward shading (champagne gold)
    ctx.fillStyle = 'rgba(201, 162, 75, 0.12)';
    ctx.fillRect(tb.rewardBox.x, tb.rewardBox.y, tb.rewardBox.width, tb.rewardBox.height);
    ctx.strokeStyle = 'rgba(223, 190, 111, 0.50)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tb.rewardBox.x, tb.rewardBox.y, tb.rewardBox.width, tb.rewardBox.height);
  }

  // 9. Crisp Candlesticks (Unmistakable Bullish vs Bearish Financial Clarity)
  if (layers.candlesticks) {
    for (let i = 0; i < viewport.visibleCandles.length; i++) {
      const c = viewport.visibleCandles[i];
      const cx = Math.round(viewport.plotLeft + (i + 0.5) * viewport.stepW) + 0.5;
      const isBull = c.close >= c.open;
      const color = isBull ? (isLight ? '#10B981' : '#34D399') : isLight ? '#E11D48' : '#F43F5E';
      const wickColor = isBull ? (isLight ? '#059669' : '#10B981') : isLight ? '#BE123C' : '#FB7185';

      const yH = viewport.priceToY(c.high);
      const yL = viewport.priceToY(c.low);
      const yO = viewport.priceToY(c.open);
      const yC = viewport.priceToY(c.close);

      ctx.strokeStyle = wickColor;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(cx, yH);
      ctx.lineTo(cx, yL);
      ctx.stroke();

      const top = Math.min(yO, yC);
      const h = Math.max(2, Math.abs(yC - yO));
      ctx.fillStyle = color;
      ctx.fillRect(cx - viewport.candleBodyW / 2, top, viewport.candleBodyW, h);
    }
  }

  // 10. Horizontal Level Lines for All Solved Pills + BOS/CHoCH Rays
  for (const ray of plan.structureRays) {
    ctx.strokeStyle = ray.color;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(ray.x1, ray.y);
    ctx.lineTo(ray.x2, ray.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const pill of plan.pills) {
    ctx.strokeStyle = pill.color;
    ctx.lineWidth = pill.kind === 'sr' ? 1.15 : 1.4;
    ctx.setLineDash(pill.lineStyle === 'dashed' ? [6, 4] : pill.lineStyle === 'dotted' ? [2, 4] : []);
    ctx.beginPath();
    ctx.moveTo(pill.kind === 'sr' ? viewport.plotLeft : Math.max(viewport.plotLeft, viewport.candlesAreaRight - viewport.stepW * 12), pill.anchorY);
    ctx.lineTo(viewport.plotRight, pill.anchorY);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 11. Non-Colliding Badges (Zone Tags + BOS/CHoCH + R:R Badge)
  ctx.font = isUltraNarrow
    ? '700 7.5px ui-monospace, SFMono-Regular, Menlo, monospace'
    : isMobileWidth
    ? '700 8.5px ui-monospace, SFMono-Regular, Menlo, monospace'
    : '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  for (const z of plan.zones) {
    if (!z.labelBox) continue;
    const b = z.labelBox;
    ctx.fillStyle = 'rgba(7, 7, 9, 0.90)';
    fillRoundedRect(ctx, b.x, b.y, b.width, b.height, 4);
    ctx.fill();
    ctx.strokeStyle = z.strokeColor;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = z.strokeColor;
    ctx.fillText(z.title, b.x + b.width / 2, b.y + b.height / 2);
  }

  for (const ray of plan.structureRays) {
    if (!ray.labelBox) continue;
    const b = ray.labelBox;
    ctx.fillStyle = 'rgba(7, 7, 9, 0.90)';
    fillRoundedRect(ctx, b.x, b.y, b.width, b.height, 4);
    ctx.fill();
    ctx.strokeStyle = ray.color;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = ray.color;
    ctx.fillText(ray.label, b.x + b.width / 2, b.y + b.height / 2);
  }

  if (plan.tradeBox?.rrBadgeBox) {
    const b = plan.tradeBox.rrBadgeBox;
    ctx.fillStyle = '#111115';
    fillRoundedRect(ctx, b.x, b.y, b.width, b.height, 5);
    ctx.fill();
    ctx.strokeStyle = '#C9A24B';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#E6CE8A';
    ctx.font = isUltraNarrow
      ? '800 7.5px ui-monospace, SFMono-Regular, Menlo, monospace'
      : isMobileWidth
      ? '800 8.5px ui-monospace, SFMono-Regular, Menlo, monospace'
      : '800 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(plan.tradeBox.rrText, b.x + b.width / 2, b.y + b.height / 2);
  }

  ctx.restore(); // end clip inside plot area

  // 12. Right-Rail Execution Price Pills + Leader Lines (strictly zero overlap!)
  const railX = viewport.pillRailX;
  const railW = viewport.pillRailWidth;
  const pillPadX = isUltraNarrow ? 2.5 : isMobileWidth ? 3.5 : 6;
  const bendStart = Math.max(viewport.plotRight + 2, railX - (isUltraNarrow ? 4 : isMobileWidth ? 6 : 8));
  const bendMid = Math.max(bendStart + 1, railX - 2);
  ctx.font = isUltraNarrow
    ? '700 8px ui-monospace, SFMono-Regular, Menlo, monospace'
    : isMobileWidth
    ? '700 9px ui-monospace, SFMono-Regular, Menlo, monospace'
    : '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textBaseline = 'middle';

  for (const pill of plan.pills) {
    const yCenter = pill.boxCenterY;

    // Angled leader line from true price axis right edge to separated pill (muted across Y-axis text)
    ctx.strokeStyle = pill.color;
    ctx.lineWidth = 1.1;
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.moveTo(viewport.plotRight, pill.anchorY);
    ctx.lineTo(bendStart, pill.anchorY);
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(bendStart, pill.anchorY);
    if (pill.needsLeader) {
      ctx.lineTo(bendMid, yCenter);
      ctx.lineTo(railX, yCenter);
    } else {
      ctx.lineTo(railX, pill.anchorY);
    }
    ctx.stroke();

    // Anchor dot on plotRight axis
    ctx.fillStyle = pill.color;
    ctx.beginPath();
    ctx.arc(viewport.plotRight, pill.anchorY, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Pill Body
    ctx.fillStyle = pill.bgColor;
    fillRoundedRect(ctx, railX, pill.boxY, railW, pill.boxHeight, isMobileWidth ? 4 : 5);
    ctx.fill();
    ctx.strokeStyle = pill.color;
    ctx.lineWidth = 1;
    ctx.stroke();

    const displayLabel = isUltraNarrow && pill.label === 'ENTRY' ? 'ENT' : pill.label;
    ctx.fillStyle = pill.textColor || '#F5F6F8';
    ctx.textAlign = 'left';
    ctx.fillText(displayLabel, railX + pillPadX, yCenter);
    ctx.textAlign = 'right';
    ctx.fillText(formatInstitutionalPrice(pill.price), railX + railW - pillPadX, yCenter);
  }

  // 13. Top Compact OHLCV & Legend Header Strip inside topPad
  const latestCandle = viewport.visibleCandles[viewport.visibleCandles.length - 1];
  const headerText =
    options.titleBannerText ||
    (latestCandle
      ? isMobileWidth
        ? `${analysis?.pairSymbol || 'ASSET'} (${tf})  C:${formatInstitutionalPrice(latestCandle.close)}`
        : `${analysis?.pairSymbol || 'ASSET'} (${tf})  O:${formatInstitutionalPrice(latestCandle.open)}  H:${formatInstitutionalPrice(latestCandle.high)}  L:${formatInstitutionalPrice(latestCandle.low)}  C:${formatInstitutionalPrice(latestCandle.close)}`
      : `${analysis?.pairSymbol || 'ASSET'} (${tf})`);

  ctx.fillStyle = isLight ? 'rgba(255, 253, 249, 0.96)' : 'rgba(11, 11, 15, 0.94)';
  ctx.fillRect(0, 0, width, viewport.plotTop - 2);
  ctx.strokeStyle = isLight ? 'rgba(184, 137, 45, 0.35)' : 'rgba(212, 168, 71, 0.28)';
  ctx.beginPath();
  ctx.moveTo(0, viewport.plotTop - 2);
  ctx.lineTo(width, viewport.plotTop - 2);
  ctx.stroke();

  ctx.fillStyle = isLight ? '#171614' : '#F5F6F8';
  ctx.font = isUltraNarrow
    ? '700 9.5px ui-monospace, SFMono-Regular, Menlo, monospace'
    : isMobileWidth
    ? '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace'
    : '700 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(headerText, viewport.plotLeft, (viewport.plotTop - 2) / 2);

  if (layers.ema) {
    const emaRightX = isMobileWidth ? width - 6 : viewport.projectionRight - 6;
    const emaGap = isUltraNarrow ? 36 : isMobileWidth ? 44 : 52;
    ctx.textAlign = 'right';
    ctx.font = isUltraNarrow
      ? '700 8.5px ui-monospace, SFMono-Regular, Menlo, monospace'
      : isMobileWidth
      ? '700 9.5px ui-monospace, SFMono-Regular, Menlo, monospace'
      : '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = isLight ? '#8F6516' : '#E6CE8A';
    ctx.fillText('EMA20', emaRightX - emaGap, (viewport.plotTop - 2) / 2);
    ctx.fillStyle = isLight ? '#4E5666' : '#D4D7DE';
    ctx.fillText('EMA50', emaRightX, (viewport.plotTop - 2) / 2);
  }

  // 14. Interactive Crosshair (only in interactive component)
  if (
    options.crosshair &&
    options.crosshair.x >= viewport.plotLeft &&
    options.crosshair.x <= viewport.projectionRight &&
    options.crosshair.y >= viewport.plotTop &&
    options.crosshair.y <= viewport.plotBottom
  ) {
    const cx = options.crosshair.x;
    const cy = options.crosshair.y;

    ctx.strokeStyle = 'rgba(212, 215, 222, 0.42)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(viewport.plotLeft, cy);
    ctx.lineTo(viewport.plotRight, cy);
    ctx.moveTo(cx, viewport.plotTop);
    ctx.lineTo(cx, viewport.plotBottom);
    ctx.stroke();
    ctx.setLineDash([]);

    // Y-axis crosshair price tag
    const hoverPrice = viewport.yToPrice(cy);
    const yTagX = viewport.yAxisX - 2;
    const yTagW = viewport.yAxisWidth + 2;
    ctx.fillStyle = '#111115';
    fillRoundedRect(ctx, yTagX, cy - 10, yTagW, 20, 4);
    ctx.fill();
    ctx.strokeStyle = '#8A8F99';
    ctx.stroke();
    ctx.fillStyle = '#F5F6F8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = isMobileWidth
      ? '700 9px ui-monospace, SFMono-Regular, Menlo, monospace'
      : '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(formatInstitutionalPrice(hoverPrice), yTagX + yTagW / 2, cy);

    // X-axis crosshair time tag if over candles
    if (cx <= viewport.candlesAreaRight && viewport.visibleCandles.length > 0) {
      const cIdx = Math.max(
        0,
        Math.min(viewport.visibleCandles.length - 1, Math.floor((cx - viewport.plotLeft) / viewport.stepW))
      );
      const hoveredCandle = viewport.visibleCandles[cIdx];
      const timeTxt = formatInstitutionalTime(hoveredCandle.timestamp, tf, true);
      const maxAvailW = Math.max(60, viewport.candlesAreaRight - viewport.plotLeft);
      const tw = Math.min(maxAvailW, Math.max(78, timeTxt.length * (isMobileWidth ? 6.0 : 6.8) + 12));
      const tx = Math.max(viewport.plotLeft, Math.min(viewport.candlesAreaRight - tw, cx - tw / 2));

      ctx.fillStyle = '#111115';
      fillRoundedRect(ctx, tx, viewport.plotBottom + 3, tw, 20, 4);
      ctx.fill();
      ctx.strokeStyle = '#8A8F99';
      ctx.stroke();
      ctx.fillStyle = '#F5F6F8';
      ctx.fillText(timeTxt, tx + tw / 2, viewport.plotBottom + 13);
    }
  }

  ctx.restore();
  return plan;
}
