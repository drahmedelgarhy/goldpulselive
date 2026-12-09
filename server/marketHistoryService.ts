import fs from 'fs';
import path from 'path';

export type HistoryRange = '1D' | '1W' | '1M' | '6M' | '1Y' | 'ALL';

export interface HistoryPoint {
  timestamp: number;
  dateLabel: string;
  isoDate: string;
  price: number;
  open?: number;
  high?: number;
  low?: number;
  close?: number;
  volume?: number;
}

export interface MarketHistoryResponse {
  success: boolean;
  symbol: string;
  range: HistoryRange;
  currency: string;
  karat?: string;
  unit: 'ounce' | 'gram' | 'unit';
  source: string;
  cached: boolean;
  stale: boolean;
  unavailable: boolean;
  fxRateUsed: number;
  fetchedAt: string;
  changePercent: number;
  highPeriod: number;
  lowPeriod: number;
  points: HistoryPoint[];
  message?: string;
}

const HISTORY_CACHE_FILE = path.join(process.cwd(), 'src', 'data', 'market_history_cache.json');
const memHistoryCache = new Map<string, { res: MarketHistoryResponse; expiresAt: number }>();
let fxRatesCache: { rates: Record<string, number>; expiresAt: number } = {
  rates: { USD: 1, EGP: 49.5, SAR: 3.75, AED: 3.6725, KWD: 0.307, QAR: 3.64, BHD: 0.376, OMR: 0.385, JOD: 0.709, EUR: 0.92, GBP: 0.79 },
  expiresAt: 0,
};

const SYMBOL_TO_YAHOO: Record<string, string> = {
  'XAU/USD': 'GC=F',
  'XAUUSD': 'GC=F',
  'GOLD': 'GC=F',
  'XAG/USD': 'SI=F',
  'XAGUSD': 'SI=F',
  'SILVER': 'SI=F',
  'XPT/USD': 'PL=F',
  'XPTUSD': 'PL=F',
  'PLATINUM': 'PL=F',
  'XPD/USD': 'PA=F',
  'XPDUSD': 'PA=F',
  'PALLADIUM': 'PA=F',
  'BTC/USD': 'BTC-USD',
  'BTCUSD': 'BTC-USD',
  'BTC': 'BTC-USD',
  'ETH/USD': 'ETH-USD',
  'ETHUSD': 'ETH-USD',
  'ETH': 'ETH-USD',
  'USD/EGP': 'EGP=X',
  'USDEGP': 'EGP=X',
  'USD/SAR': 'SAR=X',
  'USDSAR': 'SAR=X',
  'USD/AED': 'AED=X',
  'USDAED': 'AED=X',
  'USD/JOD': 'JOD=X',
  'USDJOD': 'JOD=X',
  'USD/KWD': 'KWD=X',
  'USDKWD': 'KWD=X',
  'EUR/USD': 'EURUSD=X',
  'GBP/USD': 'GBPUSD=X',
  'NASDAQ': '^NDX',
  'NAS100': '^NDX',
  'SPX': '^GSPC',
  'DJI': '^DJI',
  'USOIL': 'CL=F',
  'WTI': 'CL=F',
  'BRENT': 'BZ=F',
  'NATGAS': 'NG=F',
};

const SYMBOL_TO_COINGECKO: Record<string, string> = {
  'BTC/USD': 'bitcoin',
  'BTCUSD': 'bitcoin',
  'BTC': 'bitcoin',
  'ETH/USD': 'ethereum',
  'ETHUSD': 'ethereum',
  'ETH': 'ethereum',
};

function readDiskHistoryCache(): Record<string, MarketHistoryResponse> {
  try {
    if (fs.existsSync(HISTORY_CACHE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(HISTORY_CACHE_FILE, 'utf-8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore malformed cache file
  }
  return {};
}

function writeDiskHistoryCache(key: string, entry: MarketHistoryResponse) {
  try {
    const dir = path.dirname(HISTORY_CACHE_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const store = readDiskHistoryCache();
    store[key] = entry;
    const keys = Object.keys(store);
    if (keys.length > 180) {
      delete store[keys[0]];
    }
    const tmp = `${HISTORY_CACHE_FILE}.tmp_${Date.now()}`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf-8');
    fs.renameSync(tmp, HISTORY_CACHE_FILE);
  } catch {
    // Non-fatal persistence failure
  }
}

async function fetchLiveFxRates(): Promise<Record<string, number>> {
  const now = Date.now();
  if (now < fxRatesCache.expiresAt) return fxRatesCache.rates;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as any;
      if (json?.rates && typeof json.rates === 'object') {
        fxRatesCache = {
          rates: { ...fxRatesCache.rates, ...json.rates, USD: 1 },
          expiresAt: now + 5 * 60_000,
        };
      }
    }
  } catch {
    // Keep cached rates on transient error
  }
  return fxRatesCache.rates;
}

function formatDateLabel(epochMs: number, range: HistoryRange): string {
  const d = new Date(epochMs);
  if (range === '1D') {
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  if (range === '1W') {
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) +
      ' ' +
      d.toLocaleTimeString('en-US', { hour: '2-digit', hour12: false });
  }
  if (range === 'ALL' || range === '1Y') {
    return d.toLocaleDateString('en-US', { year: '2-digit', month: 'short', day: 'numeric' });
  }
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

async function fetchYahooHistory(
  yahooTicker: string,
  range: HistoryRange
): Promise<{ points: HistoryPoint[]; source: string } | null> {
  const rangeMap: Record<HistoryRange, { yRange: string; interval: string }> = {
    '1D': { yRange: '1d', interval: '15m' },
    '1W': { yRange: '5d', interval: '1h' },
    '1M': { yRange: '1mo', interval: '1d' },
    '6M': { yRange: '6mo', interval: '1d' },
    '1Y': { yRange: '1y', interval: '1wk' },
    'ALL': { yRange: '10y', interval: '1mo' },
  };
  const cfg = rangeMap[range] || rangeMap['1M'];
  const urls = [
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooTicker)}?range=${cfg.yRange}&interval=${cfg.interval}`,
    `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooTicker)}?range=${cfg.yRange}&interval=${cfg.interval}`,
  ];

  for (const url of urls) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;

      const json = (await res.json()) as any;
      const result = json?.chart?.result?.[0];
      const timestamps: number[] = result?.timestamp || [];
      const quote = result?.indicators?.quote?.[0] || {};
      const closes: Array<number | null> = quote.close || [];
      const opens: Array<number | null> = quote.open || [];
      const highs: Array<number | null> = quote.high || [];
      const lows: Array<number | null> = quote.low || [];
      const volumes: Array<number | null> = quote.volume || [];

      const points: HistoryPoint[] = [];
      for (let i = 0; i < timestamps.length; i++) {
        const closeVal = closes[i];
        if (typeof closeVal !== 'number' || !Number.isFinite(closeVal) || closeVal <= 0) continue;
        const tsMs = timestamps[i] * 1000;
        points.push({
          timestamp: tsMs,
          dateLabel: formatDateLabel(tsMs, range),
          isoDate: new Date(tsMs).toISOString(),
          price: Number(closeVal.toFixed(4)),
          close: Number(closeVal.toFixed(4)),
          open: typeof opens[i] === 'number' ? Number((opens[i] as number).toFixed(4)) : undefined,
          high: typeof highs[i] === 'number' ? Number((highs[i] as number).toFixed(4)) : undefined,
          low: typeof lows[i] === 'number' ? Number((lows[i] as number).toFixed(4)) : undefined,
          volume: typeof volumes[i] === 'number' ? Number(volumes[i]) : undefined,
        });
      }

      if (points.length >= 2) {
        return { points, source: `Yahoo Finance (${yahooTicker})` };
      }
    } catch {
      // Try next host
    }
  }
  return null;
}

async function fetchCoinGeckoHistory(
  coinId: string,
  range: HistoryRange
): Promise<{ points: HistoryPoint[]; source: string } | null> {
  const daysMap: Record<HistoryRange, string> = {
    '1D': '1',
    '1W': '7',
    '1M': '30',
    '6M': '180',
    '1Y': '365',
    'ALL': 'max',
  };
  const days = daysMap[range] || '30';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://api.coingecko.com/api/v3/coins/${coinId}/market_chart?vs_currency=usd&days=${days}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as any;
    const rawPrices: Array<[number, number]> = json?.prices || [];
    const points: HistoryPoint[] = rawPrices
      .filter((p) => Array.isArray(p) && typeof p[1] === 'number' && p[1] > 0)
      .map(([tsMs, price]) => ({
        timestamp: tsMs,
        dateLabel: formatDateLabel(tsMs, range),
        isoDate: new Date(tsMs).toISOString(),
        price: Number(price.toFixed(2)),
        close: Number(price.toFixed(2)),
      }));
    if (points.length >= 2) {
      return { points, source: `CoinGecko (${coinId})` };
    }
  } catch {
    // Ignore error
  }
  return null;
}

export async function getGenuineMarketHistory(params: {
  symbol?: string;
  range?: string;
  currency?: string;
  karat?: string;
  unit?: string;
}): Promise<MarketHistoryResponse> {
  const rawSymbol = String(params.symbol || 'XAU/USD').trim().toUpperCase();
  const normalizedRange = (['1D', '1W', '1M', '6M', '1Y', 'ALL'].includes(
    String(params.range || '1M').toUpperCase()
  )
    ? String(params.range || '1M').toUpperCase()
    : '1M') as HistoryRange;
  const currency = String(params.currency || 'USD').trim().toUpperCase();
  const karatNum = params.karat ? Number(String(params.karat).replace(/[^0-9.]/g, '')) : 0;
  const unitMode: 'ounce' | 'gram' | 'unit' =
    params.unit === 'gram' || karatNum > 0
      ? 'gram'
      : rawSymbol.startsWith('X')
      ? 'ounce'
      : 'unit';

  const baseKey = `${rawSymbol}__${normalizedRange}`;
  const fullKey = `${baseKey}__${currency}__${karatNum || '0'}__${unitMode}`;
  const ttlMs = normalizedRange === '1D' ? 60_000 : 10 * 60_000;

  const memHit = memHistoryCache.get(fullKey);
  if (memHit && Date.now() < memHit.expiresAt) {
    return { ...memHit.res, cached: true };
  }

  const yahooTicker = SYMBOL_TO_YAHOO[rawSymbol] || SYMBOL_TO_YAHOO[rawSymbol.replace('/', '')];
  const cgId = SYMBOL_TO_COINGECKO[rawSymbol] || SYMBOL_TO_COINGECKO[rawSymbol.replace('/', '')];

  let upstream: { points: HistoryPoint[]; source: string } | null = null;
  if (yahooTicker) {
    upstream = await fetchYahooHistory(yahooTicker, normalizedRange);
  }
  if (!upstream && cgId) {
    upstream = await fetchCoinGeckoHistory(cgId, normalizedRange);
  }

  if (upstream && upstream.points.length >= 2) {
    const rates = currency === 'USD' ? { USD: 1 } : await fetchLiveFxRates();
    const fxRate = currency === 'USD' ? 1 : Number(rates[currency] || 1);
    const purityRatio = karatNum > 0 ? Math.min(1, karatNum / 24) : 1;
    const unitDivisor = unitMode === 'gram' ? 31.1034768 : 1;
    const multiplier = (fxRate * purityRatio) / unitDivisor;
    const decimals = currency === 'KWD' || currency === 'BHD' || currency === 'OMR' || rawSymbol.includes('EUR') || rawSymbol.includes('GBP') ? 3 : 2;

    const scaledPoints: HistoryPoint[] = upstream.points.map((pt) => {
      const scaledClose = Number((pt.price * multiplier).toFixed(decimals));
      return {
        ...pt,
        price: scaledClose,
        close: scaledClose,
        open: pt.open !== undefined ? Number((pt.open * multiplier).toFixed(decimals)) : undefined,
        high: pt.high !== undefined ? Number((pt.high * multiplier).toFixed(decimals)) : undefined,
        low: pt.low !== undefined ? Number((pt.low * multiplier).toFixed(decimals)) : undefined,
      };
    });

    const first = scaledPoints[0].price;
    const last = scaledPoints[scaledPoints.length - 1].price;
    const changePercent = first > 0 ? Number((((last - first) / first) * 100).toFixed(2)) : 0;
    const highPeriod = Math.max(...scaledPoints.map((p) => p.price));
    const lowPeriod = Math.min(...scaledPoints.map((p) => p.price));

    const response: MarketHistoryResponse = {
      success: true,
      symbol: rawSymbol,
      range: normalizedRange,
      currency,
      karat: karatNum > 0 ? String(karatNum) : undefined,
      unit: unitMode,
      source: upstream.source,
      cached: false,
      stale: false,
      unavailable: false,
      fxRateUsed: fxRate,
      fetchedAt: new Date().toISOString(),
      changePercent,
      highPeriod,
      lowPeriod,
      points: scaledPoints,
    };

    memHistoryCache.set(fullKey, { res: response, expiresAt: Date.now() + ttlMs });
    writeDiskHistoryCache(fullKey, response);
    return response;
  }

  // Persisted genuine cache fallback (clearly tagged stale + cached; never fabricated data)
  const diskStore = readDiskHistoryCache();
  const cachedEntry = diskStore[fullKey];
  if (cachedEntry && Array.isArray(cachedEntry.points) && cachedEntry.points.length >= 2) {
    return {
      ...cachedEntry,
      cached: true,
      stale: true,
      unavailable: false,
      source: `${cachedEntry.source} (Cached Archive)`,
    };
  }

  return {
    success: false,
    symbol: rawSymbol,
    range: normalizedRange,
    currency,
    karat: karatNum > 0 ? String(karatNum) : undefined,
    unit: unitMode,
    source: 'unavailable',
    cached: false,
    stale: false,
    unavailable: true,
    fxRateUsed: 1,
    fetchedAt: new Date().toISOString(),
    changePercent: 0,
    highPeriod: 0,
    lowPeriod: 0,
    points: [],
    message: 'البيانات التاريخية المباشرة غير متوفرة مؤقتاً لهذا الأصل. يرجى المحاولة بعد قليل.',
  };
}
