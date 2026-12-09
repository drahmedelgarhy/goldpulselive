import { useEffect, useState } from 'react';
import { resolveApiUrl } from './capacitorRuntimeBridge';

export interface TechnicalIndicatorRowDto {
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

export interface TechnicalSummaryDto {
  success: boolean;
  symbol: string;
  timeframe: string;
  currentPrice: number;
  previousClose: number;
  changePercent: number;
  candleCount: number;
  computedAt: string;
  lastCandleAt: string;
  source: string;
  pivots: {
    pivot: number;
    r1: number;
    r2: number;
    r3: number;
    s1: number;
    s2: number;
    s3: number;
    basisCandleTimestamp: number;
  };
  supportLevels: Array<{ price: number; touches: number; strength: 'Strong' | 'Moderate' }>;
  resistanceLevels: Array<{ price: number; touches: number; strength: 'Strong' | 'Moderate' }>;
  sma: {
    sma20: number | null;
    sma50: number | null;
    sma200: number | null;
  };
  adx14: {
    adx: number | null;
    plusDi: number | null;
    minusDi: number | null;
    regime: 'strong_trend' | 'developing_trend' | 'ranging';
  };
  stochastic: {
    k: number | null;
    d: number | null;
    zone: 'overbought' | 'oversold' | 'bullish' | 'bearish' | 'neutral';
  };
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
  indicatorsTable: TechnicalIndicatorRowDto[];
}

const CACHE_TTL_MS = 30_000;
const summaryCache = new Map<string, { expiresAt: number; data: TechnicalSummaryDto }>();
const inflightMap = new Map<string, Promise<TechnicalSummaryDto | null>>();

export async function fetchTechnicalSummary(
  symbol = 'XAU/USD',
  timeframe = '4H',
  force = false
): Promise<TechnicalSummaryDto | null> {
  const key = `${symbol.toUpperCase()}|${timeframe.toUpperCase()}`;
  const now = Date.now();
  if (!force) {
    const hit = summaryCache.get(key);
    if (hit && hit.expiresAt > now) {
      return hit.data;
    }
    const existing = inflightMap.get(key);
    if (existing) return existing;
  }

  const reqPromise = (async () => {
    try {
      const url = resolveApiUrl(
        `/api/markets/technical-summary?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`
      );
      const res = await fetch(url);
      if (!res.ok) return summaryCache.get(key)?.data || null;
      const json = (await res.json()) as TechnicalSummaryDto;
      if (json?.success && json.verdict) {
        summaryCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, data: json });
        return json;
      }
      return summaryCache.get(key)?.data || null;
    } catch {
      return summaryCache.get(key)?.data || null;
    } finally {
      inflightMap.delete(key);
    }
  })();

  inflightMap.set(key, reqPromise);
  return reqPromise;
}

// Shared singleton poller so Header, MobileBottomNav & MobileHomeRedesign share ONE 60s timer instead of 3!
const goldPulseListeners = new Set<(dto: TechnicalSummaryDto | null) => void>();
let goldPulseSharedTimer: number | null = null;

function notifyGoldPulseListeners(dto: TechnicalSummaryDto | null) {
  goldPulseListeners.forEach((cb) => {
    try {
      cb(dto);
    } catch {}
  });
}

function triggerSharedGoldPulseFetch() {
  void fetchTechnicalSummary('XAU/USD', '4H').then((res) => {
    if (res) notifyGoldPulseListeners(res);
  });
}

function subscribeSharedGoldPulse(cb: (dto: TechnicalSummaryDto | null) => void): () => void {
  goldPulseListeners.add(cb);
  if (goldPulseSharedTimer === null && typeof window !== 'undefined') {
    triggerSharedGoldPulseFetch();
    goldPulseSharedTimer = window.setInterval(triggerSharedGoldPulseFetch, 60_000);
  } else {
    const cached = summaryCache.get('XAU/USD|4H');
    if (cached && cached.expiresAt > Date.now()) {
      cb(cached.data);
    } else {
      triggerSharedGoldPulseFetch();
    }
  }
  return () => {
    goldPulseListeners.delete(cb);
    if (goldPulseListeners.size === 0 && goldPulseSharedTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(goldPulseSharedTimer);
      goldPulseSharedTimer = null;
    }
  };
}

export function useGoldDirectionPulse(enabled = true): {
  direction: 'bullish' | 'bearish' | 'neutral' | null;
  score: number | null;
  summary: TechnicalSummaryDto | null;
} {
  const [summary, setSummary] = useState<TechnicalSummaryDto | null>(() => {
    const cached = summaryCache.get('XAU/USD|4H');
    return cached ? cached.data : null;
  });

  useEffect(() => {
    if (!enabled) return;
    return subscribeSharedGoldPulse((res) => {
      if (res) setSummary(res);
    });
  }, [enabled]);

  return {
    direction: summary?.verdict?.direction ?? null,
    score: summary?.verdict?.score ?? null,
    summary,
  };
}
