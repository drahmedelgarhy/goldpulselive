/**
 * Central Configuration for Market Data Cache TTLs and Dynamic Market State Rules.
 * All TTL values are in milliseconds and can be adjusted directly in this file
 * without changing any underlying application code logic.
 */

export interface MarketCacheConfig {
  /** Crypto cache TTL in milliseconds (24/7 high volatility market) */
  cryptoTtlMs: number;
  /** Gold cache TTL in milliseconds */
  goldTtlMs: number;
  /** Silver cache TTL in milliseconds */
  silverTtlMs: number;
  /** Forex cache TTLs in milliseconds */
  forex: {
    activeSessionTtlMs: number;
    offSessionTtlMs: number;
  };
  /** Stocks cache TTLs in milliseconds */
  stocks: {
    marketOpenTtlMs: number;
    marketClosedTtlMs: number;
  };
  /** Indices & Commodities cache TTLs in milliseconds */
  indices: {
    marketOpenTtlMs: number;
    marketClosedTtlMs: number;
  };
  /** Smart Refresh demand window: inactivity time in ms before auto-refresh pauses for an unrequested asset */
  demandWindowMs: number;
}

export const MARKET_CACHE_CONFIG: MarketCacheConfig = {
  cryptoTtlMs: 3000,      // 3 seconds
  goldTtlMs: 5000,        // 5 seconds
  silverTtlMs: 5000,      // 5 seconds
  forex: {
    activeSessionTtlMs: 3000, // 3 seconds during active trading sessions
    offSessionTtlMs: 5000,    // 5 seconds outside active sessions
  },
  stocks: {
    marketOpenTtlMs: 5000,    // 5 seconds during market hours
    marketClosedTtlMs: 45000, // 30 - 60 seconds (45s default) after market close
  },
  indices: {
    marketOpenTtlMs: 5000,    // 5 seconds during trading hours
    marketClosedTtlMs: 30000, // 30 seconds after market close
  },
  demandWindowMs: 60000,   // 60 seconds idle timeout for Smart Demand Refresh
};

/**
 * Checks whether US Equity / Stock markets are currently in open trading hours.
 * US regular market hours: Mon-Fri 09:30 - 16:00 EST / EDT (13:30 - 20:00 UTC).
 */
export function isStockMarketOpen(now: Date = new Date()): boolean {
  const day = now.getUTCDay(); // 0 = Sun, 6 = Sat
  if (day === 0 || day === 6) return false;

  const utcHours = now.getUTCHours();
  const utcMins = now.getUTCMinutes();
  const utcTotalMins = utcHours * 60 + utcMins;

  // 13:30 UTC = 810 mins, 20:00 UTC = 1200 mins
  return utcTotalMins >= 810 && utcTotalMins < 1200;
}

/**
 * Checks whether Forex active trading hours (London / New York overlap) are active.
 * Mon-Fri 08:00 - 21:00 UTC.
 */
export function isForexActiveSession(now: Date = new Date()): boolean {
  const day = now.getUTCDay();
  if (day === 0 || day === 6) return false;

  const utcHours = now.getUTCHours();
  return utcHours >= 8 && utcHours < 21;
}

/**
 * Calculates dynamic cache TTL in milliseconds based on asset category and real-time market status.
 */
export function getMarketTtlMs(category: string, assetSymbol?: string): number {
  const cat = (category || '').toLowerCase().trim();
  const sym = (assetSymbol || '').toUpperCase().trim();

  if (cat === 'crypto') {
    return MARKET_CACHE_CONFIG.cryptoTtlMs; // 3 seconds
  }

  if (cat === 'gold' || sym === 'XAU' || sym === 'XAU/USD' || sym === 'GOLD' || sym.includes('GOLD')) {
    return MARKET_CACHE_CONFIG.goldTtlMs; // 5 seconds
  }

  if (cat === 'silver' || sym === 'XAG' || sym === 'XAG/USD' || sym === 'SILVER' || sym.includes('SILVER')) {
    return MARKET_CACHE_CONFIG.silverTtlMs; // 5 seconds
  }

  if (cat === 'forex' || sym.includes('/') || sym.includes('USD') || sym.includes('EUR')) {
    return isForexActiveSession()
      ? MARKET_CACHE_CONFIG.forex.activeSessionTtlMs // 3 seconds active
      : MARKET_CACHE_CONFIG.forex.offSessionTtlMs;   // 5 seconds inactive
  }

  if (cat === 'stocks' || cat === 'stock') {
    return isStockMarketOpen()
      ? MARKET_CACHE_CONFIG.stocks.marketOpenTtlMs   // 5 seconds open
      : MARKET_CACHE_CONFIG.stocks.marketClosedTtlMs; // 30-60 seconds closed
  }

  if (cat === 'indices' || cat === 'index' || cat === 'commodities' || sym === 'OIL' || sym === 'WTI' || sym === 'NATGAS') {
    return isStockMarketOpen()
      ? MARKET_CACHE_CONFIG.indices.marketOpenTtlMs   // 5 seconds trading
      : MARKET_CACHE_CONFIG.indices.marketClosedTtlMs; // 30 seconds closed
  }

  if (cat === 'metals') {
    return Math.min(MARKET_CACHE_CONFIG.goldTtlMs, MARKET_CACHE_CONFIG.silverTtlMs); // 5 seconds
  }

  return 5000;
}
