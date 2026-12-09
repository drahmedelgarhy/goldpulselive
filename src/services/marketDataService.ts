import { MARKET_PROVIDERS_CONFIG } from '../config/marketProviders';
import { MARKET_CACHE_CONFIG, getMarketTtlMs } from '../config/marketCacheConfig';
import { healthCheckService } from './healthCheckService';
import { safeSetLocalStorage, safeGetLocalStorage } from '../utils/safeStorage';

export interface MetalsDataResponse {
  goldOunceUsd: number;
  silverOunceUsd: number;
  currencies: {
    EGP: number;
    SAR: number;
    AED: number;
  };
  gramsUsd: {
    k24: number;
    k21: number;
    k18: number;
    k14: number;
  };
  gramsEgp: {
    k24: number;
    k21: number;
    k18: number;
    k14: number;
    pound: number;
  };
  activeProvider: string;
  isFallback: boolean;
  lastUpdated: string;
  cached?: boolean;
}

export interface CryptoAssetItem {
  id: string;
  symbol: string;
  nameAr: string;
  nameEn: string;
  coingeckoId?: string;
  logo: string;
  price: number;
  changePercent: number;
  marketCap: string;
  volume: string;
  tvSymbol: string;
  rank: number;
  ath: string;
  atl: string;
  supply: string;
  desc: string;
  websiteUrl?: string;
  whitepaperUrl?: string;
}

export interface CryptoDataResponse {
  items: CryptoAssetItem[];
  activeProvider: string;
  isFallback: boolean;
  lastUpdated: string;
  cached?: boolean;
}

export interface StockAssetItem {
  id: string;
  ticker: string;
  nameAr: string;
  nameEn: string;
  categoryKey: 'tech' | 'ai' | 'ev' | 'banking' | 'energy' | 'health' | 'retail';
  logo: string;
  price: number;
  changePercent: number;
  marketCap: string;
  exchange: string;
  tvSymbol: string;
  foundedYear: number;
  ceo: string;
  sector: string;
  peRatio: string;
  dividendYield: string;
  week52High: string;
  week52Low: string;
  open?: number;
  high?: number;
  low?: number;
  volume?: string;
  desc: string;
}

export interface StocksDataResponse {
  items: StockAssetItem[];
  activeProvider: string;
  isFallback: boolean;
  marketStatus: 'open' | 'closed';
  lastUpdated: string;
  cached?: boolean;
}

type MarketListener = (category: 'metals' | 'crypto' | 'stocks', data: any) => void;

class MarketDataService {
  private metalsCache: MetalsDataResponse | null = null;
  private cryptoCache: CryptoDataResponse | null = null;
  private stocksCache: StocksDataResponse | null = null;

  private listeners: Set<MarketListener> = new Set();
  private binanceWs: WebSocket | null = null;
  private pollingTimer: any = null;

  // Smart Refresh Demand Tracking
  private demandMap: Map<string, number> = new Map();

  // In-Flight Request Deduplication Map
  private inflightRequests: Map<string, Promise<any>> = new Map();

  private wsIdleTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.loadFromStorage();
    this.startAutoRefresh();
    // Do NOT eagerly open a 1,500-pair !miniTicker@arr WebSocket at module import time;
    // open lazily only when a view actively demands crypto data.
  }

  /**
   * Register active user demand for a market category or symbol.
   */
  public touchDemand(categoryOrSymbol: string): void {
    if (!categoryOrSymbol) return;
    const key = categoryOrSymbol.toLowerCase().trim();
    this.demandMap.set(key, Date.now());
    if (key === 'crypto' && this.listeners.size > 0) {
      this.ensureCryptoWebsocket();
    }
  }

  /**
   * Check if an asset or category has active user demand in the configured window (60s)
   * or active UI listeners subscribed.
   */
  public hasActiveDemand(categoryOrSymbol: string): boolean {
    const key = categoryOrSymbol.toLowerCase().trim();
    const lastDemand = this.demandMap.get(key);
    if (lastDemand && (Date.now() - lastDemand < MARKET_CACHE_CONFIG.demandWindowMs)) {
      return true;
    }
    // If listeners are attached, consider primary categories in active demand
    if (this.listeners.size > 0 && ['metals', 'gold', 'silver', 'crypto', 'stocks'].includes(key)) {
      return true;
    }
    return false;
  }

  /**
   * Deduplicate concurrent duplicate requests for the same market asset/category.
   */
  private deduplicateRequest<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
    if (this.inflightRequests.has(key)) {
      return this.inflightRequests.get(key) as Promise<T>;
    }

    const promise = fetcher().finally(() => {
      this.inflightRequests.delete(key);
    });

    this.inflightRequests.set(key, promise);
    return promise;
  }

  // Load last saved values from localStorage for Instant Offline Availability
  private loadFromStorage() {
    try {
      const m = localStorage.getItem('gp_metals_data');
      if (m) this.metalsCache = JSON.parse(m);

      const c = localStorage.getItem('gp_crypto_data');
      if (c) this.cryptoCache = JSON.parse(c);

      const s = localStorage.getItem('gp_stocks_data');
      if (s) this.stocksCache = JSON.parse(s);
    } catch (e) {
      console.warn('LocalStorage cache parse notice:', e);
    }
  }

  private saveToStorage(key: string, data: any) {
    safeSetLocalStorage(key, JSON.stringify(data));
  }

  // Fetch Metals Data from Server API Layer
  public async getMetalsData(forceRefresh = false): Promise<MetalsDataResponse> {
    this.touchDemand('metals');
    this.touchDemand('gold');
    this.touchDemand('silver');

    const ttlMs = getMarketTtlMs('metals');
    if (!forceRefresh && this.metalsCache && Date.now() - new Date(this.metalsCache.lastUpdated).getTime() < ttlMs) {
      return this.metalsCache;
    }

    return this.deduplicateRequest('metals', async () => {
      try {
        const res = await fetch('/api/markets/metals');
        if (res.ok) {
          const data: MetalsDataResponse = await res.json();
          this.metalsCache = data;
          this.saveToStorage('gp_metals_data', data);
          healthCheckService.recordSuccess('marketData', data.activeProvider, 45);
          this.notify('metals', data);
          return data;
        }
      } catch (e) {
        healthCheckService.recordError('marketData', 'goldapi', 'تعذر الاتصال بخادم المعادن');
      }

      // Fallback if network or server unavailable (never fabricate stale prices)
      if (this.metalsCache && this.metalsCache.goldOunceUsd > 0) {
        return { ...this.metalsCache, isFallback: true };
      }

      return {
        goldOunceUsd: 0,
        silverOunceUsd: 0,
        currencies: { EGP: 0, SAR: 3.75, AED: 3.67 },
        gramsUsd: { k24: 0, k21: 0, k18: 0, k14: 0 },
        gramsEgp: { k24: 0, k21: 0, k18: 0, k14: 0, pound: 0 },
        activeProvider: 'unavailable',
        isFallback: true,
        lastUpdated: new Date().toISOString(),
      };
    });
  }

  // Fetch Crypto Data from Server API Layer
  public async getCryptoData(forceRefresh = false): Promise<CryptoDataResponse> {
    this.touchDemand('crypto');

    const ttlMs = getMarketTtlMs('crypto'); // 3000ms
    if (!forceRefresh && this.cryptoCache && Date.now() - new Date(this.cryptoCache.lastUpdated).getTime() < ttlMs) {
      return this.cryptoCache;
    }

    return this.deduplicateRequest('crypto', async () => {
      try {
        const res = await fetch('/api/markets/crypto');
        if (res.ok) {
          const data: CryptoDataResponse = await res.json();
          if (data.items && data.items.length > 0) {
            this.cryptoCache = data;
            this.saveToStorage('gp_crypto_data', data);
            healthCheckService.recordSuccess('marketData', data.activeProvider, 30);
            this.notify('crypto', data);
            return data;
          }
        }
      } catch (e) {
        healthCheckService.recordError('marketData', 'coingecko_pro', 'تعذر جلب العملات الرقمية');
      }

      if (this.cryptoCache) {
        return { ...this.cryptoCache, isFallback: true };
      }

      return {
        items: [
          { id: 'btcusd', symbol: 'BTC', nameAr: 'بيتكوين', nameEn: 'Bitcoin', logo: 'https://assets.coingecko.com/coins/images/1/large/bitcoin.png', price: 94850, changePercent: 2.32, marketCap: '$1.86T', volume: '$38.4B', tvSymbol: 'BINANCE:BTCUSDT', rank: 1, ath: '$108,900', atl: '$67.81', supply: '19.8M', desc: 'العملة المشفرة الأولى والأعلى من حيث القيمة السوقية' },
          { id: 'ethusd', symbol: 'ETH', nameAr: 'إيثيريوم', nameEn: 'Ethereum', logo: 'https://assets.coingecko.com/coins/images/279/large/ethereum.png', price: 3420.5, changePercent: 3.39, marketCap: '$412B', volume: '$19.2B', tvSymbol: 'BINANCE:ETHUSDT', rank: 2, ath: '$4,878.26', atl: '$0.43', supply: '120.4M', desc: 'شبكة العقود الذكية والتطبيقات اللامركزية الأولى' },
        ],
        activeProvider: 'binance_rest',
        isFallback: true,
        lastUpdated: new Date().toISOString(),
      };
    });
  }

  // Fetch Stocks Data from Server API Layer
  public async getStocksData(forceRefresh = false): Promise<StocksDataResponse> {
    this.touchDemand('stocks');

    const ttlMs = getMarketTtlMs('stocks'); // 5000ms open / 30-60s closed
    if (!forceRefresh && this.stocksCache && Date.now() - new Date(this.stocksCache.lastUpdated).getTime() < ttlMs) {
      return this.stocksCache;
    }

    return this.deduplicateRequest('stocks', async () => {
      try {
        const res = await fetch('/api/markets/stocks');
        if (res.ok) {
          const data: StocksDataResponse = await res.json();
          if (data.items && data.items.length > 0) {
            this.stocksCache = data;
            this.saveToStorage('gp_stocks_data', data);
            healthCheckService.recordSuccess('marketData', data.activeProvider, 65);
            this.notify('stocks', data);
            return data;
          }
        }
      } catch (e) {
        healthCheckService.recordError('marketData', 'twelvedata', 'تعذر الاتصال بأسواق الأسهم');
      }

      if (this.stocksCache) {
        return { ...this.stocksCache, isFallback: true };
      }

      return {
        items: [
          { id: 'aapl', ticker: 'AAPL', nameAr: 'أبل', nameEn: 'Apple Inc.', categoryKey: 'tech', logo: 'https://logo.clearbit.com/apple.com', price: 232.5, changePercent: 0.85, marketCap: '$3.55T', exchange: 'NASDAQ', tvSymbol: 'NASDAQ:AAPL', foundedYear: 1976, ceo: 'تيم كوك', sector: 'التكنولوجيا الاستهلاكية', peRatio: '33.8', dividendYield: '0.42%', week52High: '$237.23', week52Low: '$164.08', desc: 'الشركة العالمية لصناعة أجهزة الآيفون والماك.' },
          { id: 'msft', ticker: 'MSFT', nameAr: 'مايكروسوفت', nameEn: 'Microsoft', categoryKey: 'tech', logo: 'https://logo.clearbit.com/microsoft.com', price: 448.2, changePercent: 1.12, marketCap: '$3.33T', exchange: 'NASDAQ', tvSymbol: 'NASDAQ:MSFT', foundedYear: 1975, ceo: 'ساتيا ناديلا', sector: 'البرمجيات والسحابة', peRatio: '35.2', dividendYield: '0.72%', week52High: '$468.35', week52Low: '$309.45', desc: 'شركة البرمجيات والحلول السحابية الأولى عالمياً.' },
        ],
        activeProvider: 'yahoo_proxy',
        isFallback: true,
        marketStatus: 'closed',
        lastUpdated: new Date().toISOString(),
      };
    });
  }

  // Lazy Binance Real-Time WebSocket for Crypto Tickers (only opened when actively demanded)
  private ensureCryptoWebsocket() {
    if (typeof window === 'undefined') return;
    if (this.binanceWs && (this.binanceWs.readyState === WebSocket.OPEN || this.binanceWs.readyState === WebSocket.CONNECTING)) {
      return;
    }
    try {
      this.binanceWs = new WebSocket('wss://stream.binance.com:9443/ws/!miniTicker@arr');
      this.binanceWs.onmessage = (event) => {
        try {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
          if (!this.hasActiveDemand('crypto')) {
            this.closeCryptoWebsocket();
            return;
          }

          const tickers: any[] = JSON.parse(event.data);
          if (Array.isArray(tickers) && this.cryptoCache && this.cryptoCache.items) {
            let updated = false;
            const updatedItems = [...this.cryptoCache.items];

            tickers.forEach((t) => {
              if (t.s && t.s.endsWith('USDT')) {
                const sym = t.s.replace('USDT', '');
                const matchIdx = updatedItems.findIndex((c) => c.symbol.toUpperCase() === sym);
                if (matchIdx !== -1) {
                  const newPrice = parseFloat(t.c);
                  const openPrice = parseFloat(t.o);
                  if (!Number.isFinite(newPrice) || newPrice <= 0) return;
                  const pct = openPrice > 0 ? ((newPrice - openPrice) / openPrice) * 100 : 0;

                  updatedItems[matchIdx] = {
                    ...updatedItems[matchIdx],
                    price: newPrice,
                    changePercent: Number(pct.toFixed(2)),
                  };
                  updated = true;
                }
              }
            });

            if (updated) {
              this.cryptoCache = {
                ...this.cryptoCache,
                items: updatedItems,
                lastUpdated: new Date().toISOString(),
              };
              this.notify('crypto', this.cryptoCache);
            }
          }
        } catch (e) {}
      };

      this.binanceWs.onerror = () => {};
      this.binanceWs.onclose = () => {
        this.binanceWs = null;
      };
    } catch (e) {}
  }

  private closeCryptoWebsocket() {
    if (this.wsIdleTimer) {
      clearTimeout(this.wsIdleTimer);
      this.wsIdleTimer = null;
    }
    if (this.binanceWs) {
      try {
        this.binanceWs.onclose = null;
        this.binanceWs.close();
      } catch (e) {}
      this.binanceWs = null;
    }
  }

  /**
   * Smart Background Auto-Refresh Loop.
   * Periodically checks if active demand exists for each market before triggering network requests.
   * Unrequested assets generate 0 background requests.
   */
  private startAutoRefresh() {
    if (typeof window === 'undefined') return;
    this.pollingTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (this.listeners.size === 0 && this.demandMap.size === 0) return;

      // Smart Refresh: metals/gold/silver
      if (this.hasActiveDemand('metals') || this.hasActiveDemand('gold') || this.hasActiveDemand('silver')) {
        this.getMetalsData(true);
      }

      // Smart Refresh: stocks
      if (this.hasActiveDemand('stocks')) {
        this.getStocksData(true);
      }

      // Smart Refresh: crypto
      if (this.hasActiveDemand('crypto')) {
        if (!this.binanceWs || this.binanceWs.readyState !== WebSocket.OPEN) {
          this.getCryptoData(true);
        }
      } else if (this.binanceWs) {
        this.closeCryptoWebsocket();
      }
    }, 10000);
  }

  public subscribe(listener: MarketListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(category: 'metals' | 'crypto' | 'stocks', data: any) {
    this.listeners.forEach((l) => l(category, data));
  }
}

export const marketDataService = new MarketDataService();
