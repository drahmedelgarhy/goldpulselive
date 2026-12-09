import type { IndicatorReading, TrendDirection } from '../../src/types/chartAnalyst';

export interface OhlcvCandle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SwingPivot {
  index: number;
  timestamp: number;
  isoDate: string;
  price: number;
  type: 'high' | 'low';
}

export interface ClusteredLevel {
  price: number;
  touches: number;
  strength: 'Strong' | 'Moderate';
}

export interface FibonacciResult {
  swingHigh: number;
  swingLow: number;
  swingHighTs: number;
  swingLowTs: number;
  direction: 'upswing' | 'downswing';
  retracements: {
    r236: number;
    r382: number;
    r500: number;
    r618: number;
    r786: number;
  };
  extensions: {
    e1272: number;
    e1618: number;
  };
  nearestLevelLabel: string;
  summaryAr: string;
}

export interface TechnicalSnapshot {
  currentPrice: number;
  visibleHigh: number;
  visibleLow: number;
  candleCount: number;
  ema: {
    ema9: number | null;
    ema20: number | null;
    ema50: number | null;
    ema100: number | null;
    ema200: number | null;
    alignment: 'bullish_stack' | 'bearish_stack' | 'mixed';
    summaryAr: string;
  };
  rsi14: {
    value: number | null;
    prevValue: number | null;
    slope: 'rising' | 'falling' | 'flat';
    zone: 'overbought' | 'oversold' | 'bullish' | 'bearish' | 'neutral';
    divergence: 'bullish' | 'bearish' | 'none';
    summaryAr: string;
  };
  macd: {
    macd: number;
    signal: number;
    histogram: number;
    prevHistogram: number;
    crossover: 'bullish_cross' | 'bearish_cross' | 'bullish_momentum' | 'bearish_momentum';
    summaryAr: string;
  } | null;
  bollinger: {
    upper: number;
    middle: number;
    lower: number;
    bandwidthPct: number;
    percentB: number;
    isSqueeze: boolean;
    summaryAr: string;
  } | null;
  atr14: {
    value: number | null;
    pctOfPrice: number | null;
    regime: 'low_compression' | 'normal' | 'high_expansion' | 'extreme';
    ratioVsAvg: number | null;
    summaryAr: string;
  };
  vwap: {
    value: number | null;
    available: boolean;
    positionVsVwap: 'above' | 'below' | 'unavailable';
    summaryAr: string;
  };
  volumeAnalysis: {
    available: boolean;
    currentVolume: number | null;
    sma20Volume: number | null;
    rvol: number | null;
    state: 'climax' | 'above_average' | 'normal' | 'dry_up' | 'unavailable';
    pressure: 'buying' | 'selling' | 'neutral' | 'unavailable';
    summaryAr: string;
  };
  fibonacci: FibonacciResult | null;
  supportLevels: ClusteredLevel[];
  resistanceLevels: ClusteredLevel[];
  swings: SwingPivot[];
  structure: {
    trend: TrendDirection;
    strength: 'strong' | 'moderate' | 'weak';
    hhhl: boolean;
    lhll: boolean;
    summaryAr: string;
    momentumAr: string;
    volatilityAr: string;
    consolidationRange: { min: number; max: number } | null;
  };
  indicatorsList: IndicatorReading[];
}

export function roundPrice(val: number): number {
  if (!Number.isFinite(val)) return 0;
  if (Math.abs(val) >= 100) return Number(val.toFixed(2));
  if (Math.abs(val) >= 2) return Number(val.toFixed(4));
  return Number(val.toFixed(5));
}

/**
 * Compute Exponential Moving Average series across closing values using SMA warm-up.
 */
export function computeEmaSeries(values: number[], period: number): number[] {
  if (period < 1 || values.length < period) return [];
  const k = 2 / (period + 1);
  let ema = values.slice(0, period).reduce((acc, v) => acc + v, 0) / period;
  const series: number[] = new Array(period - 1).fill(NaN);
  series.push(ema);
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    series.push(ema);
  }
  return series;
}

export function computeLastEma(values: number[], period: number): number | null {
  const s = computeEmaSeries(values, period);
  if (!s.length) return null;
  const last = s[s.length - 1];
  return Number.isFinite(last) ? roundPrice(last) : null;
}

/**
 * Compute Wilder's Relative Strength Index (RSI) series & latest reading.
 */
export function computeRsi14(closes: number[], period: number = 14): {
  series: number[];
  value: number | null;
  prevValue: number | null;
} {
  if (closes.length <= period) {
    return { series: [], value: null, prevValue: null };
  }
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const delta = closes[i] - closes[i - 1];
    if (delta >= 0) gainSum += delta;
    else lossSum += Math.abs(delta);
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  const series: number[] = new Array(period).fill(NaN);
  const firstRsi = avgLoss === 0 ? 100 : Number((100 - 100 / (1 + avgGain / avgLoss)).toFixed(2));
  series.push(firstRsi);

  for (let i = period + 1; i < closes.length; i++) {
    const delta = closes[i] - closes[i - 1];
    const gain = delta > 0 ? delta : 0;
    const loss = delta < 0 ? Math.abs(delta) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    const val = avgLoss === 0 ? 100 : Number((100 - 100 / (1 + avgGain / avgLoss)).toFixed(2));
    series.push(val);
  }

  const value = Number.isFinite(series[series.length - 1]) ? series[series.length - 1] : null;
  const prevValue = series.length >= 2 && Number.isFinite(series[series.length - 2]) ? series[series.length - 2] : null;
  return { series, value, prevValue };
}

/**
 * Compute MACD (12, 26, 9) with crossover and histogram momentum classification.
 */
export function computeMacd12269(closes: number[]): TechnicalSnapshot['macd'] {
  if (closes.length < 35) return null;
  const ema12 = computeEmaSeries(closes, 12);
  const ema26 = computeEmaSeries(closes, 26);
  const macdLine: number[] = [];
  for (let i = 25; i < closes.length; i++) {
    if (Number.isFinite(ema12[i]) && Number.isFinite(ema26[i])) {
      macdLine.push(ema12[i] - ema26[i]);
    }
  }
  if (macdLine.length < 10) return null;
  const signalSeries = computeEmaSeries(macdLine, 9);
  const lastIdx = macdLine.length - 1;
  const prevIdx = macdLine.length - 2;
  const macd = macdLine[lastIdx];
  const signal = signalSeries[lastIdx];
  const prevMacd = macdLine[prevIdx];
  const prevSignal = signalSeries[prevIdx];
  if (!Number.isFinite(macd) || !Number.isFinite(signal)) return null;

  const histogram = macd - signal;
  const prevHistogram = Number.isFinite(prevSignal) ? prevMacd - prevSignal : histogram;

  let crossover: NonNullable<TechnicalSnapshot['macd']>['crossover'];
  if (prevHistogram <= 0 && histogram > 0) crossover = 'bullish_cross';
  else if (prevHistogram >= 0 && histogram < 0) crossover = 'bearish_cross';
  else if (histogram >= 0) crossover = 'bullish_momentum';
  else crossover = 'bearish_momentum';

  const labelAr =
    crossover === 'bullish_cross'
      ? 'تقاطع إيجابي صاعد حديث أعلى خط الإشارة'
      : crossover === 'bearish_cross'
      ? 'تقاطع سلبي هابط حديث أسفل خط الإشارة'
      : crossover === 'bullish_momentum'
      ? `زخم إيجابي ${histogram >= prevHistogram ? 'متزايد' : 'متباطئ'}`
      : `زخم سلبي ${histogram <= prevHistogram ? 'متزايد' : 'يتقلص'}`;

  return {
    macd: Number(macd.toFixed(4)),
    signal: Number(signal.toFixed(4)),
    histogram: Number(histogram.toFixed(4)),
    prevHistogram: Number(prevHistogram.toFixed(4)),
    crossover,
    summaryAr: `MACD: ${macd.toFixed(3)} | Signal: ${signal.toFixed(3)} | Hist: ${histogram.toFixed(3)} — ${labelAr}`,
  };
}

/**
 * Compute Bollinger Bands (20, 2) including Bandwidth and %B squeeze detection.
 */
export function computeBollinger20(closes: number[], period: number = 20): TechnicalSnapshot['bollinger'] {
  if (closes.length < period) return null;
  const slice = closes.slice(-period);
  const middle = slice.reduce((a, b) => a + b, 0) / period;
  const variance = slice.reduce((acc, v) => acc + Math.pow(v - middle, 2), 0) / period;
  const std = Math.sqrt(variance);
  const upper = middle + 2 * std;
  const lower = middle - 2 * std;
  const lastClose = closes[closes.length - 1];
  const width = upper - lower;
  const bandwidthPct = middle > 0 ? Number(((width / middle) * 100).toFixed(2)) : 0;
  const percentB = width > 0 ? Number(((lastClose - lower) / width).toFixed(2)) : 0.5;
  const isSqueeze = bandwidthPct > 0 && bandwidthPct <= 1.25;

  const summaryAr = isSqueeze
    ? `ضغط سعري (Bollinger Squeeze) بنطاق ${bandwidthPct}% — يُنذر بانفجار تذبذب وشيك.`
    : percentB >= 0.85
    ? 'السعر يضغط على الحد العلوي لبولينجر (تشبع نسبي / زخم قوي).'
    : percentB <= 0.15
    ? 'السعر يلامس الحد السفلي لبولينجر (تشبع هبوطي / منطقة ارتداد محتملة).'
    : 'السعر يتداول داخل النطاق المتوسط لبولينجر.';

  return {
    upper: roundPrice(upper),
    middle: roundPrice(middle),
    lower: roundPrice(lower),
    bandwidthPct,
    percentB,
    isSqueeze,
    summaryAr,
  };
}

/**
 * Compute Wilder Average True Range (ATR 14) and volatility regime vs baseline.
 */
export function computeAtr14(candles: OhlcvCandle[], period: number = 14): TechnicalSnapshot['atr14'] {
  if (candles.length <= period) {
    return {
      value: null,
      pctOfPrice: null,
      regime: 'normal',
      ratioVsAvg: null,
      summaryAr: 'عدد الشموع غير كافٍ لحساب ATR(14).',
    };
  }

  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const prevClose = candles[i - 1].close;
    trs.push(Math.max(c.high - c.low, Math.abs(c.high - prevClose), Math.abs(c.low - prevClose)));
  }

  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  const atrSeries: number[] = [atr];
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
    atrSeries.push(atr);
  }

  const lastClose = candles[candles.length - 1].close;
  const val = roundPrice(atr);
  const pctOfPrice = lastClose > 0 ? Number(((atr / lastClose) * 100).toFixed(3)) : null;
  const baseline = atrSeries.slice(-30).reduce((a, b) => a + b, 0) / Math.min(30, atrSeries.length);
  const ratioVsAvg = baseline > 0 ? Number((atr / baseline).toFixed(2)) : 1;

  let regime: TechnicalSnapshot['atr14']['regime'] = 'normal';
  if (ratioVsAvg < 0.72) regime = 'low_compression';
  else if (ratioVsAvg > 1.7) regime = 'extreme';
  else if (ratioVsAvg > 1.25) regime = 'high_expansion';

  const regimeAr =
    regime === 'low_compression'
      ? 'انكماش تقلب منخفض (Compression)'
      : regime === 'extreme'
      ? 'توسع تقلب حاد ومرتفع المخاطرة'
      : regime === 'high_expansion'
      ? 'توسع تقلب أعلى من المتوسط'
      : 'تذبذب متوازن ضمن المعدل الطبيعي';

  return {
    value: val,
    pctOfPrice,
    regime,
    ratioVsAvg,
    summaryAr: `ATR(14): ${val} (${pctOfPrice ?? 0}% من السعر) — ${regimeAr}`,
  };
}

/**
 * Compute Session / Anchored VWAP strictly from real volume data; never fabricates volume.
 */
export function computeSessionVwap(candles: OhlcvCandle[], timeframe: string): TechnicalSnapshot['vwap'] {
  const isIntraday = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4'].includes(timeframe);
  const windowCandles = isIntraday ? candles.slice(-36) : candles.slice(-20);
  let pvSum = 0;
  let vSum = 0;
  let nonZeroBars = 0;

  for (const c of windowCandles) {
    if (Number.isFinite(c.volume) && c.volume > 0) {
      nonZeroBars += 1;
      const typical = (c.high + c.low + c.close) / 3;
      pvSum += typical * c.volume;
      vSum += c.volume;
    }
  }

  if (nonZeroBars < 5 || !(vSum > 0)) {
    return {
      value: null,
      available: false,
      positionVsVwap: 'unavailable',
      summaryAr: 'غير متاح: مزود البيانات لا يوفر أحجام تداول حقيقية كافية لهذا الرمز/الإطار.',
    };
  }

  const vwap = roundPrice(pvSum / vSum);
  const lastClose = candles[candles.length - 1].close;
  const pos = lastClose >= vwap ? 'above' : 'below';
  return {
    value: vwap,
    available: true,
    positionVsVwap: pos,
    summaryAr: `VWAP الحقيقي عند ${vwap} — السعر يتداول ${pos === 'above' ? 'أعلى' : 'أسفل'} متوسط السعر المرجح بالحجم.`,
  };
}

/**
 * Analyze actual bar volumes strictly when real non-zero volume telemetry exists.
 */
export function computeVolumeMetrics(candles: OhlcvCandle[]): TechnicalSnapshot['volumeAnalysis'] {
  const recent = candles.slice(-25);
  const validVols = recent.filter((c) => Number.isFinite(c.volume) && c.volume > 0);
  if (validVols.length < 5) {
    return {
      available: false,
      currentVolume: null,
      sma20Volume: null,
      rvol: null,
      state: 'unavailable',
      pressure: 'unavailable',
      summaryAr: 'غير متاح: لا تتوفر بيانات حجم تداول حقيقية من المزود لهذا الأصل (الفوركس الفوري/السلع غالباً بدون حجم مركزي).',
    };
  }

  const last = candles[candles.length - 1];
  const baseline = validVols.slice(-20);
  const sma20 = baseline.reduce((s, c) => s + c.volume, 0) / baseline.length;
  const currentVol = last.volume > 0 ? last.volume : validVols[validVols.length - 1].volume;
  const rvol = sma20 > 0 ? Number((currentVol / sma20).toFixed(2)) : 1;

  let state: TechnicalSnapshot['volumeAnalysis']['state'] = 'normal';
  if (rvol >= 2.0) state = 'climax';
  else if (rvol >= 1.25) state = 'above_average';
  else if (rvol <= 0.65) state = 'dry_up';

  let upVol = 0;
  let downVol = 0;
  for (const c of recent.slice(-5)) {
    if (c.close >= c.open) upVol += c.volume;
    else downVol += c.volume;
  }
  const pressure: TechnicalSnapshot['volumeAnalysis']['pressure'] =
    upVol > downVol * 1.2 ? 'buying' : downVol > upVol * 1.2 ? 'selling' : 'neutral';

  const stateAr =
    state === 'climax'
      ? 'ذروة سيولة وحجم استثنائي'
      : state === 'above_average'
      ? 'حجم تداول أعلى من المتوسط'
      : state === 'dry_up'
      ? 'جفاف سيولة نسبي (هدوء التداول)'
      : 'حجم تداول طبيعي';

  return {
    available: true,
    currentVolume: Math.round(currentVol),
    sma20Volume: Math.round(sma20),
    rvol,
    state,
    pressure,
    summaryAr: `السيولة النسبية RVOL: ${rvol}x (${stateAr}) • ضغط ${
      pressure === 'buying' ? 'شرائي غالباً' : pressure === 'selling' ? 'بيعي غالباً' : 'متوازن'
    }`,
  };
}

/**
 * Identify confirmed fractal swing highs and swing lows (no future-leak lookahead bias past index + right).
 */
export function detectSwingPivots(candles: OhlcvCandle[], left: number = 2, right: number = 2): SwingPivot[] {
  const swings: SwingPivot[] = [];
  if (candles.length < left + right + 1) return swings;

  for (let i = left; i < candles.length - right; i++) {
    const center = candles[i];
    let isHigh = true;
    let isLow = true;
    let hasLowerNeighbor = false;
    let hasHigherNeighbor = false;
    for (let j = i - left; j <= i + right; j++) {
      if (j === i) continue;
      if (j < i) {
        if (candles[j].high >= center.high) isHigh = false;
        if (candles[j].low <= center.low) isLow = false;
      } else {
        // Permit equal high/low on right neighbor so 2-bar flat peaks/troughs emit once
        if (candles[j].high > center.high) isHigh = false;
        if (candles[j].low < center.low) isLow = false;
      }
      if (candles[j].high < center.high) hasLowerNeighbor = true;
      if (candles[j].low > center.low) hasHigherNeighbor = true;
    }
    if (isHigh && hasLowerNeighbor) {
      swings.push({
        index: i,
        timestamp: center.timestamp,
        isoDate: new Date(center.timestamp).toISOString(),
        price: roundPrice(center.high),
        type: 'high',
      });
    }
    if (isLow && hasHigherNeighbor) {
      swings.push({
        index: i,
        timestamp: center.timestamp,
        isoDate: new Date(center.timestamp).toISOString(),
        price: roundPrice(center.low),
        type: 'low',
      });
    }
  }
  return swings.sort((a, b) => a.index - b.index);
}

/**
 * Compute Fibonacci retracement and extension coordinates from the dominant swing leg.
 */
export function computeFibonacciRetracementLevels(candles: OhlcvCandle[]): FibonacciResult | null {
  if (candles.length < 15) return null;
  const slice = candles.slice(-65);
  let high = -Infinity;
  let low = Infinity;
  let highIdx = 0;
  let lowIdx = 0;
  let highTs = slice[0].timestamp;
  let lowTs = slice[0].timestamp;

  slice.forEach((c, idx) => {
    if (c.high > high) {
      high = c.high;
      highIdx = idx;
      highTs = c.timestamp;
    }
    if (c.low < low) {
      low = c.low;
      lowIdx = idx;
      lowTs = c.timestamp;
    }
  });

  const range = high - low;
  if (!(range > 0)) return null;

  const lastClose = candles[candles.length - 1].close;
  const direction: 'upswing' | 'downswing' = lowIdx < highIdx ? 'upswing' : 'downswing';

  const retracements =
    direction === 'upswing'
      ? {
          r236: roundPrice(high - range * 0.236),
          r382: roundPrice(high - range * 0.382),
          r500: roundPrice(high - range * 0.5),
          r618: roundPrice(high - range * 0.618),
          r786: roundPrice(high - range * 0.786),
        }
      : {
          r236: roundPrice(low + range * 0.236),
          r382: roundPrice(low + range * 0.382),
          r500: roundPrice(low + range * 0.5),
          r618: roundPrice(low + range * 0.618),
          r786: roundPrice(low + range * 0.786),
        };

  const extensions =
    direction === 'upswing'
      ? {
          e1272: roundPrice(high + range * 0.272),
          e1618: roundPrice(high + range * 0.618),
        }
      : {
          e1272: roundPrice(low - range * 0.272),
          e1618: roundPrice(low - range * 0.618),
        };

  const candidates = [
    { name: '23.6%', val: retracements.r236 },
    { name: '38.2%', val: retracements.r382 },
    { name: '50.0%', val: retracements.r500 },
    { name: '61.8% الذهبية', val: retracements.r618 },
    { name: '78.6%', val: retracements.r786 },
  ];
  let nearest = candidates[0];
  let minDist = Math.abs(lastClose - nearest.val);
  for (const item of candidates) {
    const d = Math.abs(lastClose - item.val);
    if (d < minDist) {
      minDist = d;
      nearest = item;
    }
  }

  return {
    swingHigh: roundPrice(high),
    swingLow: roundPrice(low),
    swingHighTs: highTs,
    swingLowTs: lowTs,
    direction,
    retracements,
    extensions,
    nearestLevelLabel: `Fib ${nearest.name} (${nearest.val})`,
    summaryAr: `فيبوناتشي (${direction === 'upswing' ? 'موجة صاعدة' : 'موجة هابطة'} ${roundPrice(low)}-${roundPrice(high)}): 38.2%: ${retracements.r382} | 50%: ${retracements.r500} | 61.8%: ${retracements.r618} — الأقرب: ${nearest.val}`,
  };
}

/**
 * Cluster fractal pivots into ranked Support (< currentPrice) and Resistance (> currentPrice) zones.
 */
export function clusterSupportResistance(
  swings: SwingPivot[],
  candles: OhlcvCandle[],
  currentPrice: number,
  atr: number
): { supportLevels: ClusteredLevel[]; resistanceLevels: ClusteredLevel[] } {
  const tolerance = Math.max(currentPrice * 0.0008, atr * 0.45);
  const rawPrices: number[] = swings.map((s) => s.price);

  // Include recent visible extremes if distant from swing set
  const recentSlice = candles.slice(-40);
  if (recentSlice.length) {
    rawPrices.push(roundPrice(Math.min(...recentSlice.map((c) => c.low))));
    rawPrices.push(roundPrice(Math.max(...recentSlice.map((c) => c.high))));
  }

  const clusters: Array<{ sum: number; count: number; avg: number }> = [];
  for (const p of rawPrices.sort((a, b) => a - b)) {
    const match = clusters.find((c) => Math.abs(c.avg - p) <= tolerance);
    if (match) {
      match.sum += p;
      match.count += 1;
      match.avg = match.sum / match.count;
    } else {
      clusters.push({ sum: p, count: 1, avg: p });
    }
  }

  const supportLevels: ClusteredLevel[] = clusters
    .filter((c) => c.avg < currentPrice - tolerance * 0.15)
    .map((c) => ({
      price: roundPrice(c.avg),
      touches: c.count,
      strength: (c.count >= 2 ? 'Strong' : 'Moderate') as 'Strong' | 'Moderate',
    }))
    .sort((a, b) => b.price - a.price)
    .slice(0, 4);

  const resistanceLevels: ClusteredLevel[] = clusters
    .filter((c) => c.avg > currentPrice + tolerance * 0.15)
    .map((c) => ({
      price: roundPrice(c.avg),
      touches: c.count,
      strength: (c.count >= 2 ? 'Strong' : 'Moderate') as 'Strong' | 'Moderate',
    }))
    .sort((a, b) => a.price - b.price)
    .slice(0, 4);

  return { supportLevels, resistanceLevels };
}

/**
 * Full deterministic technical analysis pipeline over real OHLCV candles.
 */
export function runNativeTechnicalAnalysis(candles: OhlcvCandle[], timeframe: string): TechnicalSnapshot {
  const clean = candles.filter((c) => Number.isFinite(c.close) && c.close > 0);
  const lastCandle = clean[clean.length - 1];
  const currentPrice = roundPrice(lastCandle.close);
  const visibleSlice = clean.slice(-100);
  const visibleHigh = roundPrice(Math.max(...visibleSlice.map((c) => c.high)));
  const visibleLow = roundPrice(Math.min(...visibleSlice.map((c) => c.low)));
  const closes = clean.map((c) => c.close);

  const ema9 = computeLastEma(closes, 9);
  const ema20 = computeLastEma(closes, 20);
  const ema50 = computeLastEma(closes, 50);
  const ema100 = computeLastEma(closes, 100);
  const ema200 = computeLastEma(closes, 200);

  let alignment: TechnicalSnapshot['ema']['alignment'] = 'mixed';
  if (
    ema9 !== null &&
    ema20 !== null &&
    ema50 !== null &&
    ema9 > ema20 &&
    ema20 > ema50 &&
    (ema200 === null || ema50 > ema200)
  ) {
    alignment = 'bullish_stack';
  } else if (
    ema9 !== null &&
    ema20 !== null &&
    ema50 !== null &&
    ema9 < ema20 &&
    ema20 < ema50 &&
    (ema200 === null || ema50 < ema200)
  ) {
    alignment = 'bearish_stack';
  }

  const emaParts = [
    ema9 !== null ? `EMA9: ${ema9}` : null,
    ema20 !== null ? `EMA20: ${ema20}` : null,
    ema50 !== null ? `EMA50: ${ema50}` : null,
    ema100 !== null ? `EMA100: ${ema100}` : null,
    ema200 !== null ? `EMA200: ${ema200}` : null,
  ].filter(Boolean);

  const emaSummaryAr = emaParts.length
    ? `${emaParts.join(' | ')} — ${
        alignment === 'bullish_stack'
          ? 'ترتيب صاعد متناسق للمتوسطات'
          : alignment === 'bearish_stack'
          ? 'ترتيب هابط متناسق للمتوسطات'
          : 'تداخل متوسطات (مرحلة انتقال أو تذبذب)'
      }`
    : 'بيانات الشموع أقل من الحد الأدنى لحساب المتوسطات.';

  const rsiRes = computeRsi14(closes, 14);
  const rsiSlope: TechnicalSnapshot['rsi14']['slope'] =
    rsiRes.value !== null && rsiRes.prevValue !== null
      ? rsiRes.value - rsiRes.prevValue > 0.6
        ? 'rising'
        : rsiRes.value - rsiRes.prevValue < -0.6
        ? 'falling'
        : 'flat'
      : 'flat';

  const rsiZone: TechnicalSnapshot['rsi14']['zone'] =
    rsiRes.value === null
      ? 'neutral'
      : rsiRes.value >= 70
      ? 'overbought'
      : rsiRes.value <= 30
      ? 'oversold'
      : rsiRes.value > 53
      ? 'bullish'
      : rsiRes.value < 47
      ? 'bearish'
      : 'neutral';

  const swings = detectSwingPivots(clean, 2, 2);
  let rsiDivergence: TechnicalSnapshot['rsi14']['divergence'] = 'none';
  if (rsiRes.series.length === clean.length) {
    const highSwings = swings.filter((s) => s.type === 'high' && Number.isFinite(rsiRes.series[s.index]));
    const lowSwings = swings.filter((s) => s.type === 'low' && Number.isFinite(rsiRes.series[s.index]));
    if (highSwings.length >= 2) {
      const a = highSwings[highSwings.length - 2];
      const b = highSwings[highSwings.length - 1];
      if (b.price > a.price && rsiRes.series[b.index] < rsiRes.series[a.index] - 2) {
        rsiDivergence = 'bearish';
      }
    }
    if (rsiDivergence === 'none' && lowSwings.length >= 2) {
      const a = lowSwings[lowSwings.length - 2];
      const b = lowSwings[lowSwings.length - 1];
      if (b.price < a.price && rsiRes.series[b.index] > rsiRes.series[a.index] + 2) {
        rsiDivergence = 'bullish';
      }
    }
  }

  const rsiZoneAr =
    rsiZone === 'overbought'
      ? 'تشبع شرائي (>=70)'
      : rsiZone === 'oversold'
      ? 'تشبع بيعي (<=30)'
      : rsiZone === 'bullish'
      ? 'زخم شرائي داعم'
      : rsiZone === 'bearish'
      ? 'زخم بيعي ضاغط'
      : 'منطقة حيادية';

  const macd = computeMacd12269(closes);
  const bollinger = computeBollinger20(closes, 20);
  const atr14 = computeAtr14(clean, 14);
  const atrFallback = atr14.value ?? Math.max(currentPrice * 0.004, (visibleHigh - visibleLow) / 14);
  const vwap = computeSessionVwap(clean, timeframe);
  const volumeAnalysis = computeVolumeMetrics(clean);
  const fibonacci = computeFibonacciRetracementLevels(clean);
  const { supportLevels, resistanceLevels } = clusterSupportResistance(swings, clean, currentPrice, atrFallback);

  // Market Structure (HH/HL vs LH/LL)
  const lastHighs = swings.filter((s) => s.type === 'high').slice(-2);
  const lastLows = swings.filter((s) => s.type === 'low').slice(-2);
  const hh = lastHighs.length === 2 && lastHighs[1].price > lastHighs[0].price;
  const hl = lastLows.length === 2 && lastLows[1].price > lastLows[0].price;
  const lh = lastHighs.length === 2 && lastHighs[1].price < lastHighs[0].price;
  const ll = lastLows.length === 2 && lastLows[1].price < lastLows[0].price;
  const hhhl = Boolean(hh && hl);
  const lhll = Boolean(lh && ll);

  let trendScore = 0;
  if (hhhl) trendScore += 2;
  else if (hh || hl) trendScore += 1;
  if (lhll) trendScore -= 2;
  else if (lh || ll) trendScore -= 1;
  if (alignment === 'bullish_stack') trendScore += 2;
  else if (alignment === 'bearish_stack') trendScore -= 2;
  else if (ema20 !== null) trendScore += currentPrice > ema20 ? 1 : -1;
  if (macd) trendScore += macd.histogram > 0 ? 1 : -1;
  if (rsiRes.value !== null) {
    if (rsiRes.value > 55) trendScore += 1;
    else if (rsiRes.value < 45) trendScore -= 1;
  }

  const trend: TrendDirection = trendScore >= 2 ? 'bullish' : trendScore <= -2 ? 'bearish' : 'sideways';
  const strength: 'strong' | 'moderate' | 'weak' =
    Math.abs(trendScore) >= 4 ? 'strong' : Math.abs(trendScore) >= 2 ? 'moderate' : 'weak';

  const recent20 = clean.slice(-20);
  const recent20High = Math.max(...recent20.map((c) => c.high));
  const recent20Low = Math.min(...recent20.map((c) => c.low));
  const isConsolidating = trend === 'sideways' && (recent20High - recent20Low) <= Math.max(currentPrice * 0.03, atrFallback * 4.5);

  const indicatorsList: IndicatorReading[] = [
    {
      name: 'EMA 9 / 20 / 50 / 100 / 200',
      valueText: emaParts.length ? emaParts.join(' | ') : null,
      signalAr: emaSummaryAr,
      source: emaParts.length ? 'market_feed' : 'not_available',
    },
    {
      name: 'RSI (14)',
      valueText: rsiRes.value !== null ? `${rsiRes.value}` : null,
      signalAr:
        rsiRes.value !== null
          ? `${rsiZoneAr}${rsiDivergence !== 'none' ? ` • انحراف ${rsiDivergence === 'bullish' ? 'صاعد' : 'هابط'}` : ''}`
          : 'غير كافٍ من الشموع',
      source: rsiRes.value !== null ? 'market_feed' : 'not_available',
    },
    {
      name: 'MACD (12,26,9)',
      valueText: macd ? `${macd.macd} / Sig ${macd.signal} (Hist ${macd.histogram})` : null,
      signalAr: macd ? macd.summaryAr : 'يحتاج 35 شمعة على الأقل',
      source: macd ? 'market_feed' : 'not_available',
    },
    {
      name: 'Bollinger Bands (20,2)',
      valueText: bollinger ? `${bollinger.lower} - ${bollinger.middle} - ${bollinger.upper}` : null,
      signalAr: bollinger ? bollinger.summaryAr : 'يحتاج 20 شمعة على الأقل',
      source: bollinger ? 'market_feed' : 'not_available',
    },
    {
      name: 'ATR (14)',
      valueText: atr14.value !== null ? `${atr14.value} (${atr14.pctOfPrice}%)` : null,
      signalAr: atr14.summaryAr,
      source: atr14.value !== null ? 'market_feed' : 'not_available',
    },
    {
      name: 'VWAP',
      valueText: vwap.available && vwap.value !== null ? `${vwap.value}` : null,
      signalAr: vwap.summaryAr,
      source: vwap.available ? 'market_feed' : 'not_available',
    },
    {
      name: 'Volume Analysis',
      valueText: volumeAnalysis.available ? `RVOL ${volumeAnalysis.rvol}x` : null,
      signalAr: volumeAnalysis.summaryAr,
      source: volumeAnalysis.available ? 'market_feed' : 'not_available',
    },
    {
      name: 'Fibonacci Retracement',
      valueText: fibonacci
        ? `38.2%: ${fibonacci.retracements.r382} | 50%: ${fibonacci.retracements.r500} | 61.8%: ${fibonacci.retracements.r618}`
        : null,
      signalAr: fibonacci ? fibonacci.summaryAr : 'غير كافٍ لتحديد موجة ارتداد',
      source: fibonacci ? 'market_feed' : 'not_available',
    },
  ];

  const structureSummaryAr = hhhl
    ? 'هيكل سوق صاعد قياسي (قمم أعلى HH وقيعان أعلى HL)'
    : lhll
    ? 'هيكل سوق هابط قياسي (قمم أدنى LH وقيعان أدنى LL)'
    : trend === 'bullish'
    ? 'ميل هيكلي صاعد مع ارتكاز أعلى المتوسطات'
    : trend === 'bearish'
    ? 'ميل هيكلي هابط مع ضغط بيعي أسفل المتوسطات'
    : 'نطاق تذبذب وتجميع عرضي دون سيطرة واضحة لأحد الطرفين';

  const momentumAr = macd
    ? `RSI(14)=${rsiRes.value ?? '-'} • ${macd.summaryAr}`
    : `RSI(14)=${rsiRes.value ?? '-'} (${rsiZoneAr})`;

  return {
    currentPrice,
    visibleHigh,
    visibleLow,
    candleCount: clean.length,
    ema: {
      ema9,
      ema20,
      ema50,
      ema100,
      ema200,
      alignment,
      summaryAr: emaSummaryAr,
    },
    rsi14: {
      value: rsiRes.value,
      prevValue: rsiRes.prevValue,
      slope: rsiSlope,
      zone: rsiZone,
      divergence: rsiDivergence,
      summaryAr:
        rsiRes.value !== null
          ? `RSI(14): ${rsiRes.value} (${rsiZoneAr})${
              rsiDivergence !== 'none' ? ` + دايفرجنس ${rsiDivergence === 'bullish' ? 'شرائي' : 'بيعي'}` : ''
            }`
          : 'غير متوفر',
    },
    macd,
    bollinger,
    atr14,
    vwap,
    volumeAnalysis,
    fibonacci,
    supportLevels,
    resistanceLevels,
    swings,
    structure: {
      trend,
      strength,
      hhhl,
      lhll,
      summaryAr: structureSummaryAr,
      momentumAr,
      volatilityAr: atr14.summaryAr,
      consolidationRange: isConsolidating ? { min: roundPrice(recent20Low), max: roundPrice(recent20High) } : null,
    },
    indicatorsList,
  };
}

// ============================================================================
// EXTENDED LIVE CONFLUENCE ENGINE FOR "الذهب صعود أم هبوط؟" & /technical-analysis
// ============================================================================

export interface StandardPivotLevels {
  pivot: number;
  r1: number;
  r2: number;
  r3: number;
  s1: number;
  s2: number;
  s3: number;
  basisCandleTimestamp: number;
}

export interface Adx14Reading {
  adx: number | null;
  plusDi: number | null;
  minusDi: number | null;
  regime: 'strong_trend' | 'developing_trend' | 'ranging';
}

export interface StochasticReading {
  k: number | null;
  d: number | null;
  zone: 'overbought' | 'oversold' | 'bullish' | 'bearish' | 'neutral';
}

export interface LiveIndicatorRow {
  id: string;
  nameAr: string;
  nameEn: string;
  value: string;
  status: 'bullish' | 'bearish' | 'neutral';
  signalAr: string;
  signalEn: string;
  noteAr: string;
  noteEn: string;
}

export interface LiveTechnicalSummaryPayload {
  symbol: string;
  timeframe: string;
  currentPrice: number;
  previousClose: number;
  changePercent: number;
  candleCount: number;
  computedAt: string;
  lastCandleAt: string;
  pivots: StandardPivotLevels;
  supportLevels: ClusteredLevel[];
  resistanceLevels: ClusteredLevel[];
  sma: {
    sma20: number | null;
    sma50: number | null;
    sma200: number | null;
  };
  adx14: Adx14Reading;
  stochastic: StochasticReading;
  verdict: {
    direction: 'bullish' | 'bearish' | 'neutral';
    statusKey: 'strong_buy' | 'buy' | 'neutral' | 'sell' | 'strong_sell';
    score: number;
    signalStrength: number;
    bullishCount: number;
    bearishCount: number;
    neutralCount: number;
    labelAr: string;
    labelEn: string;
    headlineAr: string;
    headlineEn: string;
    reasonsAr: string[];
    reasonsEn: string[];
  };
  indicatorsTable: LiveIndicatorRow[];
}

export function computeLastSma(values: number[], period: number): number | null {
  if (period < 1 || values.length < period) return null;
  const slice = values.slice(-period);
  const avg = slice.reduce((sum, v) => sum + v, 0) / period;
  return Number.isFinite(avg) ? roundPrice(avg) : null;
}

export function computeAdx14(candles: OhlcvCandle[], period = 14): Adx14Reading {
  if (candles.length < period * 2 + 1) {
    return { adx: null, plusDi: null, minusDi: null, regime: 'ranging' };
  }
  const tr: number[] = [];
  const plusDm: number[] = [];
  const minusDm: number[] = [];

  for (let i = 1; i < candles.length; i += 1) {
    const cur = candles[i];
    const prev = candles[i - 1];
    const upMove = cur.high - prev.high;
    const downMove = prev.low - cur.low;
    plusDm.push(upMove > downMove && upMove > 0 ? upMove : 0);
    minusDm.push(downMove > upMove && downMove > 0 ? downMove : 0);
    tr.push(Math.max(cur.high - cur.low, Math.abs(cur.high - prev.close), Math.abs(cur.low - prev.close)));
  }

  let smoothTr = tr.slice(0, period).reduce((a, b) => a + b, 0);
  let smoothPlus = plusDm.slice(0, period).reduce((a, b) => a + b, 0);
  let smoothMinus = minusDm.slice(0, period).reduce((a, b) => a + b, 0);

  const dxList: number[] = [];
  let lastPlusDi = 0;
  let lastMinusDi = 0;

  for (let i = period; i < tr.length; i += 1) {
    if (i > period) {
      smoothTr = smoothTr - smoothTr / period + tr[i];
      smoothPlus = smoothPlus - smoothPlus / period + plusDm[i];
      smoothMinus = smoothMinus - smoothMinus / period + minusDm[i];
    }
    const pDi = smoothTr > 0 ? (smoothPlus / smoothTr) * 100 : 0;
    const mDi = smoothTr > 0 ? (smoothMinus / smoothTr) * 100 : 0;
    const diSum = pDi + mDi;
    const dx = diSum > 0 ? (Math.abs(pDi - mDi) / diSum) * 100 : 0;
    dxList.push(dx);
    lastPlusDi = pDi;
    lastMinusDi = mDi;
  }

  if (dxList.length < period) {
    const rawAdx = dxList.length ? dxList[dxList.length - 1] : 0;
    return {
      adx: Number(rawAdx.toFixed(1)),
      plusDi: Number(lastPlusDi.toFixed(1)),
      minusDi: Number(lastMinusDi.toFixed(1)),
      regime: rawAdx >= 25 ? 'strong_trend' : rawAdx >= 18 ? 'developing_trend' : 'ranging',
    };
  }

  let adx = dxList.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < dxList.length; i += 1) {
    adx = (adx * (period - 1) + dxList[i]) / period;
  }

  return {
    adx: Number(adx.toFixed(1)),
    plusDi: Number(lastPlusDi.toFixed(1)),
    minusDi: Number(lastMinusDi.toFixed(1)),
    regime: adx >= 25 ? 'strong_trend' : adx >= 18 ? 'developing_trend' : 'ranging',
  };
}

export function computeStochastic1433(
  candles: OhlcvCandle[],
  kPeriod = 14,
  smoothK = 3,
  dPeriod = 3
): StochasticReading {
  if (candles.length < kPeriod + smoothK + dPeriod) {
    return { k: null, d: null, zone: 'neutral' };
  }
  const rawK: number[] = [];
  for (let i = kPeriod - 1; i < candles.length; i += 1) {
    const win = candles.slice(i - kPeriod + 1, i + 1);
    const highest = Math.max(...win.map((c) => c.high));
    const lowest = Math.min(...win.map((c) => c.low));
    const span = highest - lowest;
    rawK.push(span > 0 ? ((candles[i].close - lowest) / span) * 100 : 50);
  }
  const smoothedK: number[] = [];
  for (let i = smoothK - 1; i < rawK.length; i += 1) {
    const avg = rawK.slice(i - smoothK + 1, i + 1).reduce((a, b) => a + b, 0) / smoothK;
    smoothedK.push(avg);
  }
  if (smoothedK.length < dPeriod) {
    return { k: null, d: null, zone: 'neutral' };
  }
  const k = Number(smoothedK[smoothedK.length - 1].toFixed(1));
  const d = Number(
    (smoothedK.slice(-dPeriod).reduce((a, b) => a + b, 0) / dPeriod).toFixed(1)
  );
  let zone: StochasticReading['zone'] = 'neutral';
  if (k >= 80) zone = 'overbought';
  else if (k <= 20) zone = 'oversold';
  else if (k > d + 1.5 && k >= 50) zone = 'bullish';
  else if (k < d - 1.5 && k <= 50) zone = 'bearish';
  return { k, d, zone };
}

export function computeStandardPivots(candles: OhlcvCandle[], atrFallback: number): StandardPivotLevels {
  const ref = candles.length >= 2 ? candles[candles.length - 2] : candles[candles.length - 1];
  const high = ref.high;
  const low = ref.low;
  const close = ref.close;
  const rawRange = high - low;
  const effectiveRange = rawRange > 0 ? rawRange : Math.max(atrFallback, close * 0.004);
  const pivot = (high + low + close) / 3;
  const r1 = 2 * pivot - low;
  const s1 = 2 * pivot - high;
  const r2 = pivot + effectiveRange;
  const s2 = pivot - effectiveRange;
  const r3 = high + 2 * (pivot - low);
  const s3 = low - 2 * (high - pivot);

  return {
    pivot: roundPrice(pivot),
    r1: roundPrice(Math.max(r1, pivot + effectiveRange * 0.35)),
    r2: roundPrice(Math.max(r2, pivot + effectiveRange * 0.85)),
    r3: roundPrice(Math.max(r3, pivot + effectiveRange * 1.35)),
    s1: roundPrice(Math.min(s1, pivot - effectiveRange * 0.35)),
    s2: roundPrice(Math.min(s2, pivot - effectiveRange * 0.85)),
    s3: roundPrice(Math.min(s3, pivot - effectiveRange * 1.35)),
    basisCandleTimestamp: ref.timestamp,
  };
}

export function computeLiveTechnicalSummary(params: {
  symbol: string;
  timeframe: string;
  candles: OhlcvCandle[];
  liveSpotPrice?: number | null;
  liveChangePercent?: number | null;
  nowMs?: number;
}): LiveTechnicalSummaryPayload {
  const nowMs = params.nowMs ?? Date.now();
  const clean = params.candles
    .filter((c) => Number.isFinite(c.close) && c.close > 0)
    .map((c) => ({ ...c }));

  // Align the latest in-progress candle close/high/low with the authoritative live spot quote
  if (clean.length > 0 && params.liveSpotPrice && Number.isFinite(params.liveSpotPrice) && params.liveSpotPrice > 0) {
    const last = clean[clean.length - 1];
    const spot = Number(params.liveSpotPrice);
    // If series has a futures basis offset >0.05%, shift historical bars proportionally to spot parity
    const ratio = last.close > 0 ? spot / last.close : 1;
    if (ratio > 0.85 && ratio < 1.15 && Math.abs(1 - ratio) > 0.0005) {
      for (let i = 0; i < clean.length - 1; i += 1) {
        clean[i].open = roundPrice(clean[i].open * ratio);
        clean[i].high = roundPrice(clean[i].high * ratio);
        clean[i].low = roundPrice(clean[i].low * ratio);
        clean[i].close = roundPrice(clean[i].close * ratio);
      }
    }
    last.close = roundPrice(spot);
    if (spot > last.high) last.high = roundPrice(spot);
    if (spot < last.low) last.low = roundPrice(spot);
  }

  const snap = runNativeTechnicalAnalysis(clean, params.timeframe);
  const closes = clean.map((c) => c.close);
  const sma20 = computeLastSma(closes, 20);
  const sma50 = computeLastSma(closes, 50);
  const sma200 = computeLastSma(closes, 200);
  const adx14 = computeAdx14(clean, 14);
  const stochastic = computeStochastic1433(clean, 14, 3, 3);
  const atrVal = snap.atr14.value ?? Math.max(snap.currentPrice * 0.004, (snap.visibleHigh - snap.visibleLow) / 14);
  const pivots = computeStandardPivots(clean, atrVal);

  const prevCandleClose = clean.length >= 2 ? clean[clean.length - 2].close : snap.currentPrice;
  const computedChangePct =
    typeof params.liveChangePercent === 'number' && Number.isFinite(params.liveChangePercent)
      ? Number(params.liveChangePercent.toFixed(2))
      : prevCandleClose > 0
        ? Number((((snap.currentPrice - prevCandleClose) / prevCandleClose) * 100).toFixed(2))
        : 0;

  // Build 7 genuine, live-calculated indicator rows & tally confluence votes
  const rows: LiveIndicatorRow[] = [];
  let weightedPoints = 0;
  let maxPossiblePoints = 0;

  const castVote = (status: 'bullish' | 'bearish' | 'neutral', weight: number) => {
    maxPossiblePoints += weight;
    if (status === 'bullish') weightedPoints += weight;
    else if (status === 'bearish') weightedPoints -= weight;
  };

  // 1. RSI (14)
  const rsiVal = snap.rsi14.value;
  let rsiStatus: LiveIndicatorRow['status'] = 'neutral';
  if (rsiVal !== null) {
    if (rsiVal >= 54 && rsiVal < 76) rsiStatus = 'bullish';
    else if (rsiVal <= 46 && rsiVal > 24) rsiStatus = 'bearish';
    else if (rsiVal >= 76) rsiStatus = snap.structure.trend === 'bullish' ? 'neutral' : 'bearish';
    else if (rsiVal <= 24) rsiStatus = snap.structure.trend === 'bearish' ? 'neutral' : 'bullish';
    castVote(rsiStatus, 18);
  }
  rows.push({
    id: 'rsi14',
    nameAr: 'RSI (14) — مؤشر القوة النسبية',
    nameEn: 'RSI (14) — Relative Strength Index',
    value: rsiVal !== null ? rsiVal.toFixed(1) : '—',
    status: rsiStatus,
    signalAr: rsiVal === null ? 'غير متاح' : rsiVal >= 70 ? 'تشبع شرائي' : rsiVal <= 30 ? 'تشبع بيعي' : rsiStatus === 'bullish' ? 'زخم شرائي' : rsiStatus === 'bearish' ? 'زخم بيعي' : 'محايد',
    signalEn: rsiVal === null ? 'N/A' : rsiVal >= 70 ? 'Overbought' : rsiVal <= 30 ? 'Oversold' : rsiStatus === 'bullish' ? 'Bullish' : rsiStatus === 'bearish' ? 'Bearish' : 'Neutral',
    noteAr: rsiVal !== null ? `قراءة الزخم اللحظي عند ${rsiVal.toFixed(1)} (${snap.rsi14.slope === 'rising' ? 'ميل صاعد' : snap.rsi14.slope === 'falling' ? 'ميل هابط' : 'مستقر'})` : 'بيانات غير كافية',
    noteEn: rsiVal !== null ? `Momentum reading at ${rsiVal.toFixed(1)} (${snap.rsi14.slope} slope)` : 'Insufficient bars',
  });

  // 2. MACD (12, 26, 9)
  const macd = snap.macd;
  let macdStatus: LiveIndicatorRow['status'] = 'neutral';
  if (macd) {
    if (macd.crossover === 'bullish_cross' || (macd.histogram > 0 && macd.macd >= macd.signal)) macdStatus = 'bullish';
    else if (macd.crossover === 'bearish_cross' || (macd.histogram < 0 && macd.macd <= macd.signal)) macdStatus = 'bearish';
    castVote(macdStatus, 20);
  }
  rows.push({
    id: 'macd',
    nameAr: 'MACD (12, 26, 9) — تقارب وتباعد المتوسطات',
    nameEn: 'MACD (12, 26, 9) — Trend Momentum',
    value: macd ? `${macd.macd >= 0 ? '+' : ''}${macd.macd.toFixed(2)}` : '—',
    status: macdStatus,
    signalAr: !macd ? 'غير متاح' : macd.crossover === 'bullish_cross' ? 'تقاطع صاعد' : macd.crossover === 'bearish_cross' ? 'تقاطع هابط' : macdStatus === 'bullish' ? 'زخم صاعد' : 'زخم هابط',
    signalEn: !macd ? 'N/A' : macd.crossover === 'bullish_cross' ? 'Bullish Cross' : macd.crossover === 'bearish_cross' ? 'Bearish Cross' : macdStatus === 'bullish' ? 'Bullish' : 'Bearish',
    noteAr: macd ? `Signal: ${macd.signal.toFixed(2)} | Hist: ${macd.histogram >= 0 ? '+' : ''}${macd.histogram.toFixed(2)}` : 'يحتاج 35 شمعة',
    noteEn: macd ? `Signal: ${macd.signal.toFixed(2)} | Hist: ${macd.histogram >= 0 ? '+' : ''}${macd.histogram.toFixed(2)}` : 'Requires 35 bars',
  });

  // 3. EMA (20 / 50 / 200)
  const { ema20, ema50, ema200, alignment } = snap.ema;
  let emaStatus: LiveIndicatorRow['status'] = 'neutral';
  if (ema20 !== null && ema50 !== null) {
    if (alignment === 'bullish_stack' || (snap.currentPrice > ema20 && ema20 > ema50)) emaStatus = 'bullish';
    else if (alignment === 'bearish_stack' || (snap.currentPrice < ema20 && ema20 < ema50)) emaStatus = 'bearish';
    castVote(emaStatus, 22);
  }
  rows.push({
    id: 'ema',
    nameAr: 'EMA (20 / 50 / 200) — المتوسطات الأسّية',
    nameEn: 'EMA (20 / 50 / 200) — Exponential MAs',
    value: ema50 !== null ? `${ema20 ?? '—'} / ${ema50}` : `${ema20 ?? '—'}`,
    status: emaStatus,
    signalAr: emaStatus === 'bullish' ? 'ترتيب صاعد' : emaStatus === 'bearish' ? 'ترتيب هابط' : 'تداخل عرضي',
    signalEn: emaStatus === 'bullish' ? 'Bullish Stack' : emaStatus === 'bearish' ? 'Bearish Stack' : 'Mixed',
    noteAr: ema200 !== null ? `EMA200 عند ${ema200} (${snap.currentPrice >= ema200 ? 'السعر أعلى' : 'السعر أسفل'})` : `مقارنة السعر الحالي بـ EMA20/50`,
    noteEn: ema200 !== null ? `EMA200 at ${ema200} (Price ${snap.currentPrice >= ema200 ? 'above' : 'below'})` : `Price relative to EMA20/50`,
  });

  // 4. SMA (20 & 50) + Pivot Position
  let smaPivotStatus: LiveIndicatorRow['status'] = 'neutral';
  if (sma20 !== null) {
    if (snap.currentPrice > sma20 && snap.currentPrice > pivots.pivot) smaPivotStatus = 'bullish';
    else if (snap.currentPrice < sma20 && snap.currentPrice < pivots.pivot) smaPivotStatus = 'bearish';
    castVote(smaPivotStatus, 14);
  }
  rows.push({
    id: 'sma_pivot',
    nameAr: 'SMA (20 / 50) & الارتكاز المحوري',
    nameEn: 'SMA (20 / 50) & Floor Pivot',
    value: sma20 !== null ? `${sma20} | PP ${pivots.pivot}` : `PP ${pivots.pivot}`,
    status: smaPivotStatus,
    signalAr: smaPivotStatus === 'bullish' ? 'أعلى الارتكاز' : smaPivotStatus === 'bearish' ? 'أسفل الارتكاز' : 'قرب الارتكاز',
    signalEn: smaPivotStatus === 'bullish' ? 'Above Pivot' : smaPivotStatus === 'bearish' ? 'Below Pivot' : 'Near Pivot',
    noteAr: `السعر ${snap.currentPrice >= pivots.pivot ? 'أعلى' : 'أسفل'} مستوى الارتكاز ${pivots.pivot}`,
    noteEn: `Price trading ${snap.currentPrice >= pivots.pivot ? 'above' : 'below'} Pivot ${pivots.pivot}`,
  });

  // 5. Stochastic (14, 3, 3)
  let stochStatus: LiveIndicatorRow['status'] = 'neutral';
  if (stochastic.k !== null && stochastic.d !== null) {
    if (stochastic.zone === 'bullish' || (stochastic.zone === 'oversold' && stochastic.k > stochastic.d)) stochStatus = 'bullish';
    else if (stochastic.zone === 'bearish' || (stochastic.zone === 'overbought' && stochastic.k < stochastic.d)) stochStatus = 'bearish';
    castVote(stochStatus, 10);
  }
  rows.push({
    id: 'stoch',
    nameAr: 'Stochastic (14, 3, 3) — ستوكاستيك',
    nameEn: 'Stochastic Oscillator (14, 3, 3)',
    value: stochastic.k !== null ? `%K ${stochastic.k} / %D ${stochastic.d}` : '—',
    status: stochStatus,
    signalAr: stochastic.zone === 'overbought' ? 'تشبع شرائي' : stochastic.zone === 'oversold' ? 'تشبع بيعي' : stochStatus === 'bullish' ? 'تقاطع إيجابي' : stochStatus === 'bearish' ? 'تقاطع سلبي' : 'محايد',
    signalEn: stochastic.zone === 'overbought' ? 'Overbought' : stochastic.zone === 'oversold' ? 'Oversold' : stochStatus === 'bullish' ? 'Bullish' : stochStatus === 'bearish' ? 'Bearish' : 'Neutral',
    noteAr: stochastic.k !== null ? `تذبذب الزخم القصير بين %K (${stochastic.k}) و %D (${stochastic.d})` : 'بيانات غير كافية',
    noteEn: stochastic.k !== null ? `Short-term oscillator %K (${stochastic.k}) vs %D (${stochastic.d})` : 'Insufficient bars',
  });

  // 6. ADX (14) + Directional Movement
  let adxStatus: LiveIndicatorRow['status'] = 'neutral';
  if (adx14.adx !== null && adx14.plusDi !== null && adx14.minusDi !== null) {
    if (adx14.adx >= 20) {
      if (adx14.plusDi > adx14.minusDi + 1.5) adxStatus = 'bullish';
      else if (adx14.minusDi > adx14.plusDi + 1.5) adxStatus = 'bearish';
    }
    castVote(adxStatus, 16);
  }
  rows.push({
    id: 'adx14',
    nameAr: 'ADX (14) — قوة الاتجاه (+DI / -DI)',
    nameEn: 'ADX (14) — Trend Strength (+DI / -DI)',
    value: adx14.adx !== null ? `${adx14.adx} (+DI ${adx14.plusDi} / -DI ${adx14.minusDi})` : '—',
    status: adxStatus,
    signalAr: adx14.regime === 'strong_trend' ? (adxStatus === 'bullish' ? 'اتجاه صاعد قوي' : adxStatus === 'bearish' ? 'اتجاه هابط قوي' : 'قوة اتجاه عالية') : adx14.regime === 'developing_trend' ? 'اتجاه ناشئ' : 'نطاق عرضي',
    signalEn: adx14.regime === 'strong_trend' ? (adxStatus === 'bullish' ? 'Strong Uptrend' : adxStatus === 'bearish' ? 'Strong Downtrend' : 'Strong Trend') : adx14.regime === 'developing_trend' ? 'Developing' : 'Ranging',
    noteAr: adx14.adx !== null ? (adx14.adx >= 25 ? 'قراءة ADX أعلى من 25 تؤكد وجود اتجاه واضح' : 'قراءة ADX أقل من 25 تشير إلى تداول عرضي') : 'بيانات غير كافية',
    noteEn: adx14.adx !== null ? (adx14.adx >= 25 ? 'ADX >= 25 confirms active directional trend' : 'ADX < 25 indicates range-bound consolidation') : 'Insufficient bars',
  });

  // 7. Bollinger Bands (20, 2) & ATR (14)
  const bb = snap.bollinger;
  let volStatus: LiveIndicatorRow['status'] = 'neutral';
  if (bb) {
    if (bb.percentB > 0.6 && snap.currentPrice > bb.middle) volStatus = 'bullish';
    else if (bb.percentB < 0.4 && snap.currentPrice < bb.middle) volStatus = 'bearish';
    castVote(volStatus, 10);
  }
  rows.push({
    id: 'bb_atr',
    nameAr: 'Bollinger (20,2) & ATR (14) — التذبذب',
    nameEn: 'Bollinger (20,2) & ATR (14) — Volatility',
    value: `ATR ${atrVal} | %B ${bb ? bb.percentB : '—'}`,
    status: volStatus,
    signalAr: bb?.isSqueeze ? 'انضغاط سعري' : volStatus === 'bullish' ? 'نطاق علوي' : volStatus === 'bearish' ? 'نطاق سفلي' : 'نطاق متوازن',
    signalEn: bb?.isSqueeze ? 'Squeeze' : volStatus === 'bullish' ? 'Upper Half' : volStatus === 'bearish' ? 'Lower Half' : 'Balanced',
    noteAr: bb ? `نطاق بولينجر [${bb.lower} – ${bb.upper}] بمدى ATR قدره ${atrVal}` : snap.atr14.summaryAr,
    noteEn: bb ? `Bollinger [${bb.lower} – ${bb.upper}] with ATR(14) = ${atrVal}` : `ATR(14) = ${atrVal}`,
  });

  const score = maxPossiblePoints > 0 ? Math.max(-100, Math.min(100, Math.round((weightedPoints / maxPossiblePoints) * 100))) : 0;
  const bullishCount = rows.filter((r) => r.status === 'bullish').length;
  const bearishCount = rows.filter((r) => r.status === 'bearish').length;
  const neutralCount = rows.length - bullishCount - bearishCount;

  const direction: 'bullish' | 'bearish' | 'neutral' =
    score >= 20 ? 'bullish' : score <= -20 ? 'bearish' : 'neutral';
  const statusKey: LiveTechnicalSummaryPayload['verdict']['statusKey'] =
    score >= 60
      ? 'strong_buy'
      : score >= 20
        ? 'buy'
        : score <= -60
          ? 'strong_sell'
          : score <= -20
            ? 'sell'
            : 'neutral';

  const agreementRatio = rows.length > 0 ? Math.max(bullishCount, bearishCount) / rows.length : 0.5;
  const signalStrength = Math.min(96, Math.max(42, Math.round(38 + agreementRatio * 42 + (Math.abs(score) / 100) * 16)));

  const labelAr =
    statusKey === 'strong_buy'
      ? 'صعود قوي (شراء قوي)'
      : statusKey === 'buy'
        ? 'ميل صاعد (شراء)'
        : statusKey === 'strong_sell'
          ? 'هبوط قوي (بيع قوي)'
          : statusKey === 'sell'
            ? 'ميل هابط (بيع)'
            : 'اتجاه عرضي (محايد)';

  const labelEn =
    statusKey === 'strong_buy'
      ? 'Strong Bullish (Strong Buy)'
      : statusKey === 'buy'
        ? 'Bullish Bias (Buy)'
        : statusKey === 'strong_sell'
          ? 'Strong Bearish (Strong Sell)'
          : statusKey === 'sell'
            ? 'Bearish Bias (Sell)'
            : 'Sideways / Neutral';

  const primarySup = snap.supportLevels[0]?.price ?? pivots.s1;
  const primaryRes = snap.resistanceLevels[0]?.price ?? pivots.r1;

  const reasonsAr: string[] = [
    `السعر الحالي (${snap.currentPrice}) يتداول ${snap.currentPrice >= pivots.pivot ? 'أعلى' : 'أسفل'} مستوى الارتكاز المحوري (${pivots.pivot}) على إطار ${params.timeframe}.`,
    `توافق المؤشرات الفنية الحية: ${bullishCount} إيجابي مقابل ${bearishCount} سلبي و${neutralCount} محايد (درجة الزخم ${score > 0 ? `+${score}` : score}/100).`,
    rsiVal !== null && macd
      ? `مؤشر القوة النسبية RSI(14) عند ${rsiVal.toFixed(1)} بالتزامن مع هستوجرام MACD عند ${macd.histogram >= 0 ? '+' : ''}${macd.histogram.toFixed(2)}.`
      : `هيكل السوق الفني: ${snap.structure.summaryAr}.`,
    `أقرب دعم فني مرصود عند ${primarySup} بينما تقع المقاومة المحورية التالية عند ${primaryRes}.`,
  ];

  const reasonsEn: string[] = [
    `Live price (${snap.currentPrice}) is trading ${snap.currentPrice >= pivots.pivot ? 'above' : 'below'} the floor pivot (${pivots.pivot}) on the ${params.timeframe} timeframe.`,
    `Indicator confluence: ${bullishCount} Bullish vs ${bearishCount} Bearish and ${neutralCount} Neutral (Net Score ${score > 0 ? `+${score}` : score}/100).`,
    rsiVal !== null && macd
      ? `RSI(14) stands at ${rsiVal.toFixed(1)} alongside MACD histogram at ${macd.histogram >= 0 ? '+' : ''}${macd.histogram.toFixed(2)}.`
      : `Market structure regime: ${snap.structure.trend} (${snap.structure.strength}).`,
    `Nearest active support sits at ${primarySup} while immediate overhead resistance stands at ${primaryRes}.`,
  ];

  return {
    symbol: params.symbol,
    timeframe: params.timeframe,
    currentPrice: snap.currentPrice,
    previousClose: roundPrice(prevCandleClose),
    changePercent: computedChangePct,
    candleCount: clean.length,
    computedAt: new Date(nowMs).toISOString(),
    lastCandleAt: new Date(clean[clean.length - 1].timestamp).toISOString(),
    pivots,
    supportLevels: snap.supportLevels,
    resistanceLevels: snap.resistanceLevels,
    sma: { sma20, sma50, sma200 },
    adx14,
    stochastic,
    verdict: {
      direction,
      statusKey,
      score,
      signalStrength,
      bullishCount,
      bearishCount,
      neutralCount,
      labelAr,
      labelEn,
      headlineAr:
        direction === 'bullish'
          ? 'الذهب في مسار صاعد حالياً وفق المؤشرات الحية'
          : direction === 'bearish'
            ? 'الذهب تحت ضغط هابط حالياً وفق المؤشرات الحية'
            : 'الذهب يتحرك في نطاق عرضي متوازن حالياً',
      headlineEn:
        direction === 'bullish'
          ? 'Gold is currently in a Bullish trend across live indicators'
          : direction === 'bearish'
            ? 'Gold is currently under Bearish pressure across live indicators'
            : 'Gold is currently trading in a Neutral consolidation range',
      reasonsAr,
      reasonsEn,
    },
    indicatorsTable: rows,
  };
}
