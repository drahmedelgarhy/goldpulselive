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

const memCache = new Map<string, { data: MarketHistoryResponse; expiresAt: number }>();
const inflight = new Map<string, Promise<MarketHistoryResponse>>();

export async function fetchMarketHistory(params: {
  symbol: string;
  range: HistoryRange;
  currency?: string;
  karat?: string;
  unit?: 'ounce' | 'gram' | 'unit';
}): Promise<MarketHistoryResponse> {
  const symbol = (params.symbol || 'XAU/USD').toUpperCase();
  const range = params.range || '1M';
  const currency = (params.currency || 'USD').toUpperCase();
  const karat = params.karat || '';
  const unit = params.unit || (symbol.startsWith('X') ? 'ounce' : 'unit');

  const key = `${symbol}__${range}__${currency}__${karat}__${unit}`;
  const hit = memCache.get(key);
  if (hit && Date.now() < hit.expiresAt && !hit.data.unavailable) {
    return { ...hit.data, cached: true };
  }

  const running = inflight.get(key);
  if (running) return running;

  const qs = new URLSearchParams({
    symbol,
    range,
    currency,
    unit,
  });
  if (karat) qs.set('karat', karat);

  const reqPromise = (async (): Promise<MarketHistoryResponse> => {
    try {
      const res = await fetch(`/api/markets/history?${qs.toString()}`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as MarketHistoryResponse;
      if (data.success && Array.isArray(data.points) && data.points.length >= 2) {
        const ttl = range === '1D' ? 45_000 : 5 * 60_000;
        memCache.set(key, { data, expiresAt: Date.now() + ttl });
      }
      return data;
    } catch (err: any) {
      return {
        success: false,
        symbol,
        range,
        currency,
        karat: karat || undefined,
        unit,
        source: 'unavailable',
        cached: false,
        stale: true,
        unavailable: true,
        fxRateUsed: 1,
        fetchedAt: new Date().toISOString(),
        changePercent: 0,
        highPeriod: 0,
        lowPeriod: 0,
        points: [],
        message: err?.message || 'تعذر تحميل البيانات التاريخية المباشرة حالياً.',
      };
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, reqPromise);
  return reqPromise;
}
