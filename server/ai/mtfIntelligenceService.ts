import type {
  MtfTimeframeKey,
  MultiTimeframeAnalysis,
  MultiTimeframeFrameSummary,
  IndicatorReading,
  TrendDirection,
} from '../../src/types/chartAnalyst';
import { getGenuineMarketHistory } from '../marketHistoryService';
import {
  type OhlcvCandle,
  computeEmaSeries,
  computeLastEma,
  computeRsi14,
  computeMacd12269,
  computeBollinger20,
  computeAtr14,
  computeSessionVwap,
  computeVolumeMetrics,
  computeFibonacciRetracementLevels,
  roundPrice,
} from './nativeTechnicalEngine';

export interface DataFreshnessInfo {
  isStale: boolean;
  ageMinutes: number | null;
  isWeekendClosure: boolean;
  sourceName: string;
  lastCandleAt: string | null;
  noticeAr: string;
}

export interface MtfComputationResult {
  mtfAnalysis: MultiTimeframeAnalysis;
  feedIndicators: IndicatorReading[];
  latestMarketPrice: number | null;
  referenceIndicatorsSummary: Record<string, any>;
  primaryCandles?: OhlcvCandle[];
  selectedTimeframe?: MtfTimeframeKey;
  candleSourceName?: string;
  dataFreshness?: DataFreshnessInfo;
}

function getMtfCacheTtlMs(timeframe?: string | null): number {
  const tf = String(timeframe || '').toUpperCase();
  if (tf === 'M1' || tf === '1M') return 30_000;
  if (tf === 'M5' || tf === '5M' || tf === 'M15' || tf === '15M') return 90_000;
  if (tf === 'M30' || tf === '30M' || tf === 'H1' || tf === '1H' || tf === 'H4' || tf === '4H') return 180_000;
  return 600_000;
}

const mtfMemoryCache = new Map<string, { expiresAt: number; result: MtfComputationResult }>();
const inFlightMtfRequests = new Map<string, Promise<MtfComputationResult>>();

const YAHOO_SYMBOL_MAP: Record<string, string> = {
  XAUUSD: 'GC=F',
  XAU: 'GC=F',
  GOLD: 'GC=F',
  XAGUSD: 'SI=F',
  XAG: 'SI=F',
  SILVER: 'SI=F',
  XPTUSD: 'PL=F',
  PLATINUM: 'PL=F',
  XPDUSD: 'PA=F',
  PALLADIUM: 'PA=F',
  EURUSD: 'EURUSD=X',
  GBPUSD: 'GBPUSD=X',
  USDJPY: 'JPY=X',
  AUDUSD: 'AUDUSD=X',
  USDCAD: 'CAD=X',
  USDCHF: 'CHF=X',
  NZDUSD: 'NZDUSD=X',
  EURGBP: 'EURGBP=X',
  EURJPY: 'EURJPY=X',
  GBPJPY: 'GBPJPY=X',
  USDEGP: 'EGP=X',
  BTCUSD: 'BTC-USD',
  BTCUSDT: 'BTC-USD',
  BTC: 'BTC-USD',
  ETHUSD: 'ETH-USD',
  ETHUSDT: 'ETH-USD',
  ETH: 'ETH-USD',
  SOLUSD: 'SOL-USD',
  SOLUSDT: 'SOL-USD',
  BNBUSD: 'BNB-USD',
  BNBUSDT: 'BNB-USD',
  XRPUSD: 'XRP-USD',
  XRPUSDT: 'XRP-USD',
  NASDAQ: '^NDX',
  NAS100: '^NDX',
  NDX: '^NDX',
  USTEC: '^NDX',
  SPX: '^GSPC',
  SPX500: '^GSPC',
  US500: '^GSPC',
  DJI: '^DJI',
  US30: '^DJI',
  DXY: 'DX-Y.NYB',
  USOIL: 'CL=F',
  WTI: 'CL=F',
  BRENT: 'BZ=F',
  UKOIL: 'BZ=F',
  NATGAS: 'NG=F',
  AAPL: 'AAPL',
  MSFT: 'MSFT',
  NVDA: 'NVDA',
  TSLA: 'TSLA',
  AMZN: 'AMZN',
  META: 'META',
  GOOGL: 'GOOGL',
  NFLX: 'NFLX',
};

function getBinanceTimeframeInterval(tf: MtfTimeframeKey): string {
  switch (tf) {
    case 'Monthly': return '1M';
    case 'Weekly': return '1w';
    case 'Daily': return '1d';
    case 'H4': return '4h';
    case 'H1': return '1h';
    case 'M30': return '30m';
    case 'M15': return '15m';
    case 'M5': return '5m';
    case 'M1': return '1m';
  }
}

export function resolveBinanceSymbol(rawSymbol?: string | null): string | null {
  const key = normalizeTradingSymbolKey(rawSymbol);
  if (!key) return null;
  const map: Record<string, string> = {
    'BTC': 'BTCUSDT', 'BTCUSD': 'BTCUSDT', 'BTCUSDT': 'BTCUSDT', 'XBTUSD': 'BTCUSDT',
    'ETH': 'ETHUSDT', 'ETHUSD': 'ETHUSDT', 'ETHUSDT': 'ETHUSDT',
    'SOL': 'SOLUSDT', 'SOLUSD': 'SOLUSDT', 'SOLUSDT': 'SOLUSDT',
    'BNB': 'BNBUSDT', 'BNBUSD': 'BNBUSDT', 'BNBUSDT': 'BNBUSDT',
    'XRP': 'XRPUSDT', 'XRPUSD': 'XRPUSDT', 'XRPUSDT': 'XRPUSDT',
    'ADA': 'ADAUSDT', 'ADAUSD': 'ADAUSDT', 'ADAUSDT': 'ADAUSDT',
    'DOGE': 'DOGEUSDT', 'DOGEUSD': 'DOGEUSDT', 'DOGEUSDT': 'DOGEUSDT',
    'AVAX': 'AVAXUSDT', 'AVAXUSD': 'AVAXUSDT', 'AVAXUSDT': 'AVAXUSDT',
    'DOT': 'DOTUSDT', 'DOTUSD': 'DOTUSDT', 'DOTUSDT': 'DOTUSDT',
    'LINK': 'LINKUSDT', 'LINKUSD': 'LINKUSDT', 'LINKUSDT': 'LINKUSDT',
    'LTC': 'LTCUSDT', 'LTCUSD': 'LTCUSDT', 'LTCUSDT': 'LTCUSDT',
    'MATIC': 'MATICUSDT', 'MATICUSD': 'MATICUSDT', 'MATICUSDT': 'MATICUSDT',
    'TON': 'TONUSDT', 'TONUSD': 'TONUSDT', 'TONUSDT': 'TONUSDT',
    'TRX': 'TRXUSDT', 'TRXUSD': 'TRXUSDT', 'TRXUSDT': 'TRXUSDT',
    'PAXG': 'PAXGUSDT', 'PAXGUSD': 'PAXGUSDT', 'PAXGUSDT': 'PAXGUSDT',
  };
  return map[key] || null;
}

export async function fetchBinanceCandles(
  binanceSymbol: string,
  interval: string,
  limit: number = 220,
  timeoutMs: number = 3500
): Promise<OhlcvCandle[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const url = `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(binanceSymbol)}&interval=${encodeURIComponent(interval)}&limit=${Math.min(Math.max(limit, 30), 500)}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'GoldPulse Live-Engine/2.0' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    const out: OhlcvCandle[] = [];
    for (const r of rows) {
      if (!Array.isArray(r) || r.length < 6) continue;
      const openTime = Number(r[0]);
      const open = Number(r[1]);
      const high = Number(r[2]);
      const low = Number(r[3]);
      const close = Number(r[4]);
      const volume = Number(r[5]) || 0;
      if (
        Number.isFinite(openTime) &&
        Number.isFinite(open) &&
        Number.isFinite(high) &&
        Number.isFinite(low) &&
        Number.isFinite(close) &&
        open > 0 && high > 0 && low > 0 && close > 0
      ) {
        out.push({ timestamp: openTime, open, high, low, close, volume });
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function normalizeTradingSymbolKey(rawSymbol?: string | null): string {
  if (!rawSymbol) return '';
  return String(rawSymbol)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .trim();
}

export function resolveYahooTicker(rawSymbol?: string | null): string | null {
  const norm = normalizeTradingSymbolKey(rawSymbol);
  if (!norm) return null;
  if (YAHOO_SYMBOL_MAP[norm]) return YAHOO_SYMBOL_MAP[norm];
  // Handle common FX 6-letter pairs directly (e.g. CADJPY -> CADJPY=X)
  if (/^[A-Z]{6}$/.test(norm) && !norm.startsWith('XAU') && !norm.startsWith('XAG')) {
    return `${norm}=X`;
  }
  return null;
}

async function fetchYahooCandles(
  ticker: string,
  range: string,
  interval: string,
  timeoutMs: number = 3500
): Promise<OhlcvCandle[]> {
  const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
  for (const host of hosts) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const url = `https://${host}/v8/finance/chart/${encodeURIComponent(ticker)}?range=${encodeURIComponent(range)}&interval=${encodeURIComponent(interval)}`;
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;

      const json = (await res.json()) as any;
      const result = json?.chart?.result?.[0];
      const timestamps: number[] = result?.timestamp || [];
      const q = result?.indicators?.quote?.[0] || {};
      const closes: Array<number | null> = q.close || [];
      const opens: Array<number | null> = q.open || [];
      const highs: Array<number | null> = q.high || [];
      const lows: Array<number | null> = q.low || [];
      const volumes: Array<number | null> = q.volume || [];

      const out: OhlcvCandle[] = [];
      for (let i = 0; i < timestamps.length; i++) {
        const c = closes[i];
        if (typeof c !== 'number' || !Number.isFinite(c) || c <= 0) continue;
        const o = typeof opens[i] === 'number' && Number.isFinite(opens[i]) ? (opens[i] as number) : c;
        const h = typeof highs[i] === 'number' && Number.isFinite(highs[i]) ? (highs[i] as number) : Math.max(o, c);
        const l = typeof lows[i] === 'number' && Number.isFinite(lows[i]) ? (lows[i] as number) : Math.min(o, c);
        const v = typeof volumes[i] === 'number' && Number.isFinite(volumes[i]) ? Math.max(0, volumes[i] as number) : 0;
        out.push({
          timestamp: timestamps[i] * 1000,
          open: o,
          high: Math.max(h, o, c),
          low: Math.min(l, o, c),
          close: c,
          volume: v,
        });
      }
      if (out.length >= 10) return out;
    } catch {
      // Try next host cleanly
    }
  }
  return [];
}

function aggregateFourHourCandles(h1Candles: OhlcvCandle[]): OhlcvCandle[] {
  if (h1Candles.length < 8) return [];
  const grouped = new Map<number, OhlcvCandle>();
  const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;
  for (const bar of h1Candles) {
    const bucket = Math.floor(bar.timestamp / FOUR_HOURS_MS) * FOUR_HOURS_MS;
    const existing = grouped.get(bucket);
    if (!existing) {
      grouped.set(bucket, { ...bar, timestamp: bucket });
    } else {
      existing.high = Math.max(existing.high, bar.high);
      existing.low = Math.min(existing.low, bar.low);
      existing.close = bar.close;
      existing.volume += bar.volume;
    }
  }
  return Array.from(grouped.values()).sort((a, b) => a.timestamp - b.timestamp);
}

// ---------- Deterministic Mathematical Indicator Calculations ----------

// Core indicator math delegated to nativeTechnicalEngine.ts (single source of truth)
function computeLastRsi(closes: number[], period: number = 14): number | null {
  return computeRsi14(closes, period).value;
}

function computeMacd(closes: number[]): { macd: number; signal: number; histogram: number } | null {
  const m = computeMacd12269(closes);
  return m ? { macd: m.macd, signal: m.signal, histogram: m.histogram } : null;
}

function computeBollinger(closes: number[], period: number = 20): { upper: number; middle: number; lower: number } | null {
  const b = computeBollinger20(closes, period);
  return b ? { upper: b.upper, middle: b.middle, lower: b.lower } : null;
}

function computeAtr(candles: OhlcvCandle[], period: number = 14): number | null {
  return computeAtr14(candles, period)?.value ?? null;
}

function computeVwap(candles: OhlcvCandle[], timeframe: string = 'H1'): number | null {
  const v = computeSessionVwap(candles, timeframe);
  return v.available ? v.value : null;
}

function computeFibonacciRetracement(candles: OhlcvCandle[]) {
  return computeFibonacciRetracementLevels(candles);
}

function evaluateFrameTrend(candles: OhlcvCandle[]): {
  trend: TrendDirection | 'unavailable';
  lastClose: number | null;
  ema9: number | null;
  ema20: number | null;
  ema50: number | null;
  ema100: number | null;
  ema200: number | null;
  rsi14: number | null;
  candleCount: number;
  structureNoteAr: string;
} {
  if (candles.length < 10) {
    return {
      trend: 'unavailable',
      lastClose: null,
      ema9: null,
      ema20: null,
      ema50: null,
      ema100: null,
      ema200: null,
      rsi14: null,
      candleCount: candles.length,
      structureNoteAr: 'بيانات الشموع غير متوفرة لهذا الإطار.',
    };
  }
  const closes = candles.map((c) => c.close);
  const lastClose = roundPrice(closes[closes.length - 1]);
  const ema9 = computeLastEma(closes, 9);
  const ema20 = computeLastEma(closes, 20);
  const ema50 = computeLastEma(closes, 50);
  const ema100 = computeLastEma(closes, 100);
  const ema200 = computeLastEma(closes, 200);
  const rsi14 = computeLastRsi(closes, 14);

  const recentHighs = candles.slice(-20, -1).map((c) => c.high);
  const recentLows = candles.slice(-20, -1).map((c) => c.low);
  const prevHigh = recentHighs.length ? Math.max(...recentHighs) : lastClose;
  const prevLow = recentLows.length ? Math.min(...recentLows) : lastClose;

  let score = 0;
  if (ema9 !== null) score += lastClose > ema9 ? 0.5 : -0.5;
  if (ema20 !== null) score += lastClose > ema20 ? 1 : -1;
  if (ema50 !== null) score += lastClose > ema50 ? 1 : -1;
  if (ema20 !== null && ema50 !== null) score += ema20 > ema50 ? 1 : -1;
  if (ema100 !== null) score += lastClose > ema100 ? 0.5 : -0.5;
  if (ema200 !== null) score += lastClose > ema200 ? 1 : -1;
  if (rsi14 !== null) {
    if (rsi14 > 54) score += 1;
    else if (rsi14 < 46) score -= 1;
  }

  let trend: TrendDirection = 'sideways';
  if (score >= 2) trend = 'bullish';
  else if (score <= -2) trend = 'bearish';

  const posVsRange = lastClose > prevHigh * 0.998 ? 'بالقرب من قمة النطاق' : lastClose < prevLow * 1.002 ? 'بالقرب من قاع النطاق' : 'داخل النطاق السعري';
  const trendAr = trend === 'bullish' ? 'اتجاه صاعد' : trend === 'bearish' ? 'اتجاه هابط' : 'حركة عرضية متوازنة';
  const rsiPart = rsi14 !== null ? ` • RSI(14): ${rsi14}` : '';
  const emaPart = ema20 !== null ? ` • EMA20: ${ema20}` : '';

  return {
    trend,
    lastClose,
    ema9,
    ema20,
    ema50,
    ema100,
    ema200,
    rsi14,
    candleCount: candles.length,
    structureNoteAr: `${trendAr} (${posVsRange})${emaPart}${rsiPart}`,
  };
}

function summarizeBias(frames: MultiTimeframeFrameSummary[]): TrendDirection | 'unavailable' {
  const valid = frames.filter((f) => f.available && f.trend !== 'unavailable');
  if (!valid.length) return 'unavailable';
  let bull = 0;
  let bear = 0;
  for (const f of valid) {
    if (f.trend === 'bullish') bull++;
    else if (f.trend === 'bearish') bear++;
  }
  if (bull > bear) return 'bullish';
  if (bear > bull) return 'bearish';
  return 'sideways';
}

function normalizeTimeframeAlias(tf?: string | null): MtfTimeframeKey {
  const clean = String(tf || 'H1').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.includes('MN') || clean === '1MTH' || clean === 'MONTHLY' || clean === '1MO') return 'Monthly';
  if (clean === 'W' || clean === '1W' || clean === 'W1' || clean === 'WEEKLY') return 'Weekly';
  if (clean === 'D' || clean === '1D' || clean === 'D1' || clean === 'DAILY') return 'Daily';
  if (clean === '4H' || clean === 'H4' || clean === '240') return 'H4';
  if (clean === '1H' || clean === 'H1' || clean === '60') return 'H1';
  if (clean === '30M' || clean === 'M30' || clean === '30') return 'M30';
  if (clean === '15M' || clean === 'M15' || clean === '15') return 'M15';
  if (clean === '5M' || clean === 'M5' || clean === '5') return 'M5';
  if (clean === '1M' || clean === 'M1' || clean === '1') return 'M1';
  return 'H1';
}

function getExpectedTfIntervalMs(tf: MtfTimeframeKey): number {
  switch (tf) {
    case 'M1': return 60_000;
    case 'M5': return 300_000;
    case 'M15': return 900_000;
    case 'M30': return 1_800_000;
    case 'H1': return 3_600_000;
    case 'H4': return 14_400_000;
    case 'Daily': return 86_400_000;
    case 'Weekly': return 7 * 86_400_000;
    case 'Monthly': return 31 * 86_400_000;
  }
}

function isTraditionalMarketWeekendNow(nowMs: number = Date.now()): boolean {
  const d = new Date(nowMs);
  const day = d.getUTCDay();
  const hour = d.getUTCHours();
  return day === 6 || (day === 5 && hour >= 22) || (day === 0 && hour < 22);
}

function computeFreshnessForCandles(
  candles: OhlcvCandle[],
  tf: MtfTimeframeKey,
  sourceName: string,
  isCryptoFeed: boolean
): DataFreshnessInfo {
  if (!candles.length) {
    return {
      isStale: true,
      ageMinutes: null,
      isWeekendClosure: !isCryptoFeed && isTraditionalMarketWeekendNow(),
      sourceName,
      lastCandleAt: null,
      noticeAr: 'لا توجد شموع متاحة لهذا الإطار.',
    };
  }
  const lastTs = candles[candles.length - 1].timestamp;
  const ageMs = Math.max(0, Date.now() - lastTs);
  const ageMinutes = Math.round(ageMs / 60_000);
  const isWeekendClosure = !isCryptoFeed && isTraditionalMarketWeekendNow();
  const tfMs = getExpectedTfIntervalMs(tf);
  const maxFreshMs = tf === 'Monthly'
    ? 40 * 86_400_000
    : tf === 'Weekly'
    ? 12 * 86_400_000
    : tf === 'Daily'
    ? 4 * 86_400_000
    : Math.max(tfMs * 4, 2 * 3_600_000);
  const isStale = ageMs > maxFreshMs;
  const lastCandleAt = new Date(lastTs).toISOString();
  const noticeAr = isStale
    ? isWeekendClosure
      ? `الأسواق التقليدية مغلقة في عطلة نهاية الأسبوع — آخر إغلاق مسجل بتاريخ ${lastCandleAt.slice(0, 16).replace('T', ' ')} UTC (منذ ${ageMinutes} دقيقة).`
      : `بيانات هذا الإطار من ${sourceName} متأخرة نسبياً (آخر شمعة منذ ${ageMinutes} دقيقة).`
    : `تغذية مباشرة وحديثة من ${sourceName} (آخر شمعة منذ ${ageMinutes <= 1 ? 'أقل من دقيقة' : `${ageMinutes} دقيقة`}).`;
  return {
    isStale,
    ageMinutes,
    isWeekendClosure,
    sourceName,
    lastCandleAt,
    noticeAr,
  };
}

export async function analyzeMultiTimeframeContext(
  symbol?: string | null,
  uploadedTimeframe?: string | null
): Promise<MtfComputationResult> {
  const normalizedPreferredTf = normalizeTimeframeAlias(uploadedTimeframe);
  const cacheKey = `${normalizeTradingSymbolKey(symbol)}__${normalizedPreferredTf}`;
  const cached = mtfMemoryCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.result;
  }
  const existingInFlight = inFlightMtfRequests.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const taskPromise = runAnalyzeMultiTimeframeContext(symbol, cacheKey, normalizedPreferredTf);
  inFlightMtfRequests.set(cacheKey, taskPromise);
  try {
    return await taskPromise;
  } finally {
    inFlightMtfRequests.delete(cacheKey);
  }
}

async function runAnalyzeMultiTimeframeContext(
  symbol: string | null | undefined,
  cacheKey: string,
  normalizedPreferredTf: MtfTimeframeKey
): Promise<MtfComputationResult> {
  const binanceSym = resolveBinanceSymbol(symbol);
  const yahooTicker = resolveYahooTicker(symbol);
  const allOrder: MtfTimeframeKey[] = ['Monthly', 'Weekly', 'Daily', 'H4', 'H1', 'M30', 'M15', 'M5', 'M1'];

  if (!yahooTicker && !binanceSym) {
    const emptyFrames: MultiTimeframeFrameSummary[] = allOrder.map((tf) => ({
      timeframe: tf,
      available: false,
      trend: 'unavailable',
      candleCount: 0,
      isStale: true,
      structureNoteAr: 'غير متاح في مزود البيانات لهذا الرمز',
    }));
    return {
      mtfAnalysis: {
        available: false,
        sourceLabel: 'Unavailable',
        noticeAr: 'الرمز غير مدعوم أو لا تتوفر له تغذية شموع تاريخية حقيقية.',
        longTermBias: 'unavailable',
        mediumTermBias: 'unavailable',
        shortTermBias: 'unavailable',
        frames: emptyFrames,
        confluencesAr: [],
        strongConfluencesAr: [],
        weakConfluencesAr: [],
        conflictsAr: [],
      },
      feedIndicators: [],
      latestMarketPrice: null,
      referenceIndicatorsSummary: {},
      primaryCandles: [],
      selectedTimeframe: normalizedPreferredTf,
      candleSourceName: 'Unavailable',
      dataFreshness: {
        isStale: true,
        ageMinutes: null,
        isWeekendClosure: false,
        sourceName: 'Unavailable',
        lastCandleAt: null,
        noticeAr: 'لا تتوفر بيانات سوق حقيقية لهذا الرمز.',
      },
    };
  }

  const candleMap = new Map<MtfTimeframeKey, OhlcvCandle[]>();
  let sourceName = yahooTicker ? 'Yahoo Finance v8' : 'Binance Spot REST';
  const isCryptoFeed = Boolean(binanceSym);

  if (binanceSym) {
    sourceName = `Binance Spot (${binanceSym})`;
    const binanceSettled = await Promise.allSettled(
      allOrder.map(async (tf) => {
        const candles = await fetchBinanceCandles(binanceSym, getBinanceTimeframeInterval(tf), 240, 3500);
        return { tf, candles };
      })
    );
    for (const item of binanceSettled) {
      if (item.status === 'fulfilled' && item.value.candles.length >= 10) {
        candleMap.set(item.value.tf, item.value.candles);
      }
    }
  }

  if (candleMap.size === 0 && yahooTicker) {
    sourceName = `Yahoo Finance v8 (${yahooTicker})`;
    const specs: Array<{ tf: MtfTimeframeKey; range: string; interval: string }> = [
      { tf: 'Monthly', range: '5y', interval: '1mo' },
      { tf: 'Weekly', range: '2y', interval: '1wk' },
      { tf: 'Daily', range: '1y', interval: '1d' },
      { tf: 'H1', range: '1mo', interval: '1h' },
      { tf: 'M30', range: '1mo', interval: '30m' },
      { tf: 'M15', range: '5d', interval: '15m' },
      { tf: 'M5', range: '5d', interval: '5m' },
      { tf: 'M1', range: '5d', interval: '1m' },
    ];
    const settled = await Promise.allSettled(
      specs.map(async (s) => {
        const candles = await fetchYahooCandles(yahooTicker, s.range, s.interval, 4000);
        return { tf: s.tf, candles: s.tf === 'M1' ? candles.slice(-300) : candles };
      })
    );
    for (const item of settled) {
      if (item.status === 'fulfilled' && item.value.candles.length >= 10) {
        candleMap.set(item.value.tf, item.value.candles);
      }
    }
    const h1Candles = candleMap.get('H1') || [];
    const h4Candles = aggregateFourHourCandles(h1Candles);
    if (h4Candles.length >= 10) {
      candleMap.set('H4', h4Candles);
    }
  }

  // Fallback to existing platform getGenuineMarketHistory for Daily if direct calls failed
  if (candleMap.size === 0 && symbol) {
    try {
      const hist = await getGenuineMarketHistory({ symbol, range: '6M', currency: 'USD' });
      if (hist.success && hist.points.length >= 15) {
        sourceName = 'GoldPulse Live Historical Service';
        candleMap.set(
          'Daily',
          hist.points.map((p) => ({
            timestamp: p.timestamp,
            open: p.open ?? p.price,
            high: p.high ?? p.price,
            low: p.low ?? p.price,
            close: p.close ?? p.price,
            volume: p.volume ?? 0,
          }))
        );
      }
    } catch {
      // Ignore fallback error
    }
  }

  if (candleMap.size === 0) {
    const emptyFrames: MultiTimeframeFrameSummary[] = allOrder.map((tf) => ({
      timeframe: tf,
      available: false,
      trend: 'unavailable',
      candleCount: 0,
      isStale: true,
      structureNoteAr: 'تعذر جلب الشموع من المزود مؤقتاً',
    }));
    return {
      mtfAnalysis: {
        available: false,
        sourceLabel: sourceName,
        noticeAr: 'تعذر جلب الشموع التاريخية الحقيقية من مزود البيانات حالياً — لم يتم خصم أي توكن.',
        longTermBias: 'unavailable',
        mediumTermBias: 'unavailable',
        shortTermBias: 'unavailable',
        frames: emptyFrames,
        confluencesAr: [],
        strongConfluencesAr: [],
        weakConfluencesAr: [],
        conflictsAr: [],
      },
      feedIndicators: [],
      latestMarketPrice: null,
      referenceIndicatorsSummary: {},
      primaryCandles: [],
      selectedTimeframe: normalizedPreferredTf,
      candleSourceName: sourceName,
      dataFreshness: {
        isStale: true,
        ageMinutes: null,
        isWeekendClosure: !isCryptoFeed && isTraditionalMarketWeekendNow(),
        sourceName,
        lastCandleAt: null,
        noticeAr: 'فشل جلب الشموع من مزود السوق.',
      },
    };
  }

  const frames: MultiTimeframeFrameSummary[] = allOrder.map((tf) => {
    const candles = candleMap.get(tf) || [];
    if (candles.length < 10) {
      return {
        timeframe: tf,
        available: false,
        trend: 'unavailable',
        candleCount: candles.length,
        isStale: true,
        structureNoteAr: 'شموع غير كافية',
      };
    }
    const evaluated = evaluateFrameTrend(candles);
    const frameFreshness = computeFreshnessForCandles(candles, tf, sourceName, isCryptoFeed);
    return {
      timeframe: tf,
      available: true,
      trend: evaluated.trend,
      lastClose: evaluated.lastClose,
      ema9: evaluated.ema9,
      ema20: evaluated.ema20,
      ema50: evaluated.ema50,
      ema100: evaluated.ema100,
      ema200: evaluated.ema200,
      rsi14: evaluated.rsi14,
      candleCount: evaluated.candleCount,
      isStale: frameFreshness.isStale,
      structureNoteAr: evaluated.structureNoteAr,
    };
  });

  const longTermBias = summarizeBias(frames.filter((f) => f.timeframe === 'Monthly' || f.timeframe === 'Weekly' || f.timeframe === 'Daily'));
  const mediumTermBias = summarizeBias(frames.filter((f) => f.timeframe === 'H4' || f.timeframe === 'H1'));
  const shortTermBias = summarizeBias(frames.filter((f) => f.timeframe === 'M30' || f.timeframe === 'M15' || f.timeframe === 'M5' || f.timeframe === 'M1'));

  const strongConfluencesAr: string[] = [];
  const weakConfluencesAr: string[] = [];
  const conflictsAr: string[] = [];

  if (longTermBias !== 'unavailable' && mediumTermBias !== 'unavailable') {
    if (longTermBias === mediumTermBias && longTermBias !== 'sideways') {
      const label = longTermBias === 'bullish' ? 'الصاعد' : 'الهابط';
      strongConfluencesAr.push(`توافق مؤسسي قوي بين الاتجاه طويل المدى (Monthly/Weekly/Daily: ${label}) والفريمات المتوسطة (H4 / H1).`);
    } else if (longTermBias !== mediumTermBias && longTermBias !== 'sideways' && mediumTermBias !== 'sideways') {
      conflictsAr.push(
        `تعارض هيكلي بين الاتجاه طويل المدى (${longTermBias === 'bullish' ? 'صاعد' : 'هابط'}) والاتجاه المتوسط (${mediumTermBias === 'bullish' ? 'صاعد' : 'هابط'}) — يرفع مخاطر التداول عكس الاتجاه الأكبر.`
      );
    } else {
      weakConfluencesAr.push('اتجاه متوسط متذبذب مقارنة بالاتجاه العام طويل المدى — يُفضّل انتظار كسر وتأكيد واضح.');
    }
  }

  if (mediumTermBias !== 'unavailable' && shortTermBias !== 'unavailable') {
    if (mediumTermBias === shortTermBias && mediumTermBias !== 'sideways') {
      const label = mediumTermBias === 'bullish' ? 'صاعد' : 'هابط';
      strongConfluencesAr.push(`تناغم الزخم قصير المدى (M30/M15/M5) في الاتجاه الـ${label} مع H1 و H4.`);
    } else if (mediumTermBias !== shortTermBias && mediumTermBias !== 'sideways' && shortTermBias !== 'sideways') {
      conflictsAr.push(
        `موجة تصحيح قصيرة المدى (${shortTermBias === 'bullish' ? 'ارتداد صاعد' : 'تصحيح هابط'}) تعاكس الاتجاه المتوسط مؤقتاً.`
      );
    } else {
      weakConfluencesAr.push('زخم الفريمات السريعة في مرحلة تجميع أو ضعف تذبذب مؤقت.');
    }
  }

  const confluencesAr = [...strongConfluencesAr, ...weakConfluencesAr];

  // Select exact requested timeframe when >= 20 bars (or >= 10 bars); otherwise clean ordered fallback
  const fallbackOrder: MtfTimeframeKey[] = [normalizedPreferredTf, 'H1', 'H4', 'Daily', 'M15', 'M30', 'M5', 'Weekly'];
  let selectedTf: MtfTimeframeKey = normalizedPreferredTf;
  let anchorCandles: OhlcvCandle[] = [];
  for (const tfCandidate of fallbackOrder) {
    const arr = candleMap.get(tfCandidate);
    if (arr && arr.length >= 20) {
      selectedTf = tfCandidate;
      anchorCandles = arr;
      break;
    }
  }
  if (!anchorCandles.length) {
    for (const [k, arr] of candleMap.entries()) {
      if (arr.length > anchorCandles.length) {
        selectedTf = k;
        anchorCandles = arr;
      }
    }
  }

  const dataFreshness = computeFreshnessForCandles(anchorCandles, selectedTf, sourceName, isCryptoFeed);
  if (selectedTf !== normalizedPreferredTf) {
    dataFreshness.noticeAr += ` (تم استخدام شموع ${selectedTf} كأقرب بديل فعلي لعدم توفر ${normalizedPreferredTf} بكمية كافية).`;
  }

  const anchorCloses = anchorCandles.map((c) => c.close);
  const latestMarketPrice = roundPrice(anchorCloses[anchorCloses.length - 1]);
  const ema9 = computeLastEma(anchorCloses, 9);
  const ema20 = computeLastEma(anchorCloses, 20);
  const ema50 = computeLastEma(anchorCloses, 50);
  const ema100 = computeLastEma(anchorCloses, 100);
  const ema200 = computeLastEma(anchorCloses, 200);
  const rsi14 = computeLastRsi(anchorCloses, 14);
  const macdVal = computeMacd(anchorCloses);
  const bb = computeBollinger(anchorCloses, 20);
  const atr14 = computeAtr(anchorCandles, 14);
  const vwapObj = computeSessionVwap(anchorCandles, selectedTf);
  const volObj = computeVolumeMetrics(anchorCandles);
  const fib = computeFibonacciRetracement(anchorCandles);

  const feedIndicators: IndicatorReading[] = [];
  if (rsi14 !== null) {
    feedIndicators.push({
      name: 'RSI (14)',
      valueText: `${rsi14}`,
      signalAr: rsi14 >= 70 ? 'تشبع شرائي (Overbought)' : rsi14 <= 30 ? 'تشبع بيعي (Oversold)' : rsi14 >= 55 ? 'زخم شرائي إيجابي' : rsi14 <= 45 ? 'ضغط بيعي سلبي' : 'منطقة توازن',
      source: 'market_feed',
    });
  }
  if (macdVal !== null) {
    feedIndicators.push({
      name: 'MACD (12,26,9)',
      valueText: `${macdVal.macd} / Sig: ${macdVal.signal}`,
      signalAr: macdVal.histogram >= 0 ? 'تقاطع وزخم إيجابي أعلى خط الإشارة' : 'ضغط سلبي أسفل خط الإشارة',
      source: 'market_feed',
    });
  }
  if (ema9 !== null || ema20 !== null || ema50 !== null || ema100 !== null || ema200 !== null) {
    const parts = [
      ema9 !== null ? `EMA9: ${ema9}` : null,
      ema20 !== null ? `EMA20: ${ema20}` : null,
      ema50 !== null ? `EMA50: ${ema50}` : null,
      ema100 !== null ? `EMA100: ${ema100}` : null,
      ema200 !== null ? `EMA200: ${ema200}` : null,
    ].filter(Boolean);
    feedIndicators.push({
      name: 'Moving Averages (EMA 9/20/50/100/200)',
      valueText: parts.join(' | '),
      signalAr:
        ema20 !== null && latestMarketPrice > ema20
          ? 'السعر يتداول أعلى المتوسط السريع EMA 20'
          : 'السعر يتداول أسفل المتوسط السريع EMA 20',
      source: 'market_feed',
    });
  }
  if (bb !== null) {
    feedIndicators.push({
      name: 'Bollinger Bands (20,2)',
      valueText: `U: ${bb.upper} | M: ${bb.middle} | L: ${bb.lower}`,
      signalAr:
        latestMarketPrice >= bb.upper
          ? 'ملامسة الحد العلوي لبولينجر'
          : latestMarketPrice <= bb.lower
          ? 'ملامسة الحد السفلي لبولينجر'
          : 'تداول داخل نطاق القناة الوسطى',
      source: 'market_feed',
    });
  }
  if (atr14 !== null) {
    feedIndicators.push({
      name: 'ATR (14)',
      valueText: `${atr14}`,
      signalAr: `متوسط المدى السعري الحقيقي للتذبذب (${((atr14 / latestMarketPrice) * 100).toFixed(2)}%)`,
      source: 'market_feed',
    });
  }
  feedIndicators.push(
    volObj.available && volObj.sma20Volume !== null && volObj.currentVolume !== null && volObj.rvol !== null
      ? {
          name: 'Volume Profile',
          valueText: `${Math.round(volObj.currentVolume).toLocaleString('en-US')} (x${volObj.rvol.toFixed(2)} من المتوسط)`,
          signalAr: volObj.summaryAr,
          source: 'market_feed',
        }
      : {
          name: 'Volume Profile',
          valueText: 'غير متاح من مزود البيانات لهذه الأداة',
          signalAr: 'مزود السوق لا يبث حجم تداول حقيقي (Real Volume) — تم الاستبعاد منعاً للأرقام الوهمية',
          source: 'market_feed',
        }
  );
  feedIndicators.push(
    vwapObj.available && vwapObj.value !== null
      ? {
          name: 'VWAP',
          valueText: `${vwapObj.value}`,
          signalAr: latestMarketPrice >= vwapObj.value ? 'السعر أعلى متوسط السيولة المرجح VWAP' : 'السعر أسفل متوسط السيولة المرجح VWAP',
          source: 'market_feed',
        }
      : {
          name: 'VWAP',
          valueText: 'غير متاح (يتطلب حجم تداول فعلي)',
          signalAr: 'تم تعطيل VWAP لعدم توفر أحجام تداول حقيقية من مزود هذا الأصل',
          source: 'market_feed',
        }
  );
  if (fib !== null) {
    feedIndicators.push({
      name: 'Fibonacci Retracement',
      valueText: `38.2%: ${fib.retracements.r382} | 50%: ${fib.retracements.r500} | 61.8%: ${fib.retracements.r618}`,
      signalAr: `محسوب من موجة (${fib.swingLow} -> ${fib.swingHigh})`,
      source: 'market_feed',
    });
  }

  const availableCount = frames.filter((f) => f.available).length;
  const result: MtfComputationResult = {
    mtfAnalysis: {
      available: true,
      sourceLabel: sourceName,
      noticeAr: `تم التحليل الكمي لـ ${availableCount} إطار زمني حقيقي من ${sourceName}. ${dataFreshness.noticeAr}`,
      longTermBias,
      mediumTermBias,
      shortTermBias,
      frames,
      confluencesAr,
      strongConfluencesAr,
      weakConfluencesAr,
      conflictsAr,
    },
    feedIndicators,
    latestMarketPrice,
    referenceIndicatorsSummary: {
      sourceName,
      yahooTicker,
      binanceSymbol: binanceSym,
      selectedTimeframe: selectedTf,
      candleCount: anchorCandles.length,
      latestMarketPrice,
      rsi14,
      macd: macdVal,
      ema9,
      ema20,
      ema50,
      ema100,
      ema200,
      bollinger: bb,
      atr14,
      vwap: vwapObj.available ? vwapObj.value : null,
      volumeAvailable: volObj.available,
      fibonacci: fib,
    },
    primaryCandles: anchorCandles,
    selectedTimeframe: selectedTf,
    candleSourceName: sourceName,
    dataFreshness,
  };

  const ttlMs = getMtfCacheTtlMs(normalizedPreferredTf);
  mtfMemoryCache.set(cacheKey, { expiresAt: Date.now() + ttlMs, result });
  return result;
}

export async function verifySetupOutcomeFromMarket(item: {
  symbol?: string | null;
  pairSymbol?: string | null;
  tradeType?: string;
  timestamp?: string;
  optimalEntry?: number | null;
  stopLoss?: number | null;
  takeProfit1?: number | null;
  takeProfit2?: number | null;
  takeProfit3?: number | null;
}): Promise<{
  checked: boolean;
  suggestedStatus: 'PENDING' | 'TP1_HIT' | 'TP2_HIT' | 'TP3_HIT' | 'SL_HIT';
  observedPrice: number | null;
  noteAr: string;
}> {
  const symbol = item.symbol || item.pairSymbol;
  const binanceSym = resolveBinanceSymbol(symbol);
  const ticker = resolveYahooTicker(symbol);
  if (!binanceSym && !ticker) {
    return {
      checked: false,
      suggestedStatus: 'PENDING',
      observedPrice: null,
      noteAr: 'لا يتوفر مزود أسعار تاريخية مباشر لهذا الرمز للتحقق الآلي — يرجى التحديث يدوياً.',
    };
  }

  const entry = Number(item.optimalEntry);
  const sl = Number(item.stopLoss);
  const tp1 = Number(item.takeProfit1);
  const tp2 = Number(item.takeProfit2);
  const tp3 = Number(item.takeProfit3);
  if (!Number.isFinite(entry) || !Number.isFinite(sl) || !Number.isFinite(tp1)) {
    return {
      checked: false,
      suggestedStatus: 'PENDING',
      observedPrice: null,
      noteAr: 'مستويات الصفقة غير مكتملة للتحقق الآلي.',
    };
  }

  const createdMs = item.timestamp ? new Date(item.timestamp).getTime() : Date.now() - 24 * 3600_000;
  let candles: OhlcvCandle[] = [];
  if (binanceSym) {
    candles = await fetchBinanceCandles(binanceSym, '1h', 300, 4000);
  }
  if (!candles.length && ticker) {
    candles = await fetchYahooCandles(ticker, '1mo', '1h', 4000);
  }
  if (!candles.length) {
    return {
      checked: false,
      suggestedStatus: 'PENDING',
      observedPrice: null,
      noteAr: 'تعذر جلب الشموع الحديثة من السوق حالياً.',
    };
  }

  const latestPrice = candles[candles.length - 1].close;
  const postCandles = candles.filter((c) => c.timestamp >= createdMs);
  if (!postCandles.length) {
    return {
      checked: true,
      suggestedStatus: 'PENDING',
      observedPrice: latestPrice,
      noteAr: `السعر الحالي بالسوق ${latestPrice} — لم تتشكل شموع إضافية كافية بعد وقت إنشاء التحليل.`,
    };
  }

  const isBuy = String(item.tradeType || '').toUpperCase() === 'BUY' || (String(item.tradeType || '').toUpperCase() === 'WAIT' && tp1 > entry);

  // Determine chronological first hit carefully
  let status: 'PENDING' | 'TP1_HIT' | 'TP2_HIT' | 'TP3_HIT' | 'SL_HIT' = 'PENDING';
  for (const bar of postCandles) {
    if (isBuy) {
      if (bar.low <= sl) {
        if (status === 'PENDING') status = 'SL_HIT';
        break;
      }
      if (Number.isFinite(tp3) && bar.high >= tp3) status = 'TP3_HIT';
      else if (Number.isFinite(tp2) && bar.high >= tp2 && status !== 'TP3_HIT') status = 'TP2_HIT';
      else if (bar.high >= tp1 && status === 'PENDING') status = 'TP1_HIT';
    } else {
      if (bar.high >= sl) {
        if (status === 'PENDING') status = 'SL_HIT';
        break;
      }
      if (Number.isFinite(tp3) && bar.low <= tp3) status = 'TP3_HIT';
      else if (Number.isFinite(tp2) && bar.low <= tp2 && status !== 'TP3_HIT') status = 'TP2_HIT';
      else if (bar.low <= tp1 && status === 'PENDING') status = 'TP1_HIT';
    }
  }

  const statusLabels: Record<string, string> = {
    TP3_HIT: 'تم التحقق من بيانات السوق الفعلية: السعر حقق الهدف الثالث (TP3)!',
    TP2_HIT: 'تم التحقق من بيانات السوق الفعلية: السعر حقق الهدف الثاني (TP2).',
    TP1_HIT: 'تم التحقق من بيانات السوق الفعلية: السعر حقق الهدف الأول (TP1).',
    SL_HIT: 'تم التحقق من بيانات السوق الفعلية: تم ضرب مستوى وقف الخسارة (SL).',
    PENDING: `الصفقة ما زالت جارية — السعر الحالي بالسوق ${latestPrice}.`,
  };

  return {
    checked: true,
    suggestedStatus: status,
    observedPrice: latestPrice,
    noteAr: statusLabels[status],
  };
}
