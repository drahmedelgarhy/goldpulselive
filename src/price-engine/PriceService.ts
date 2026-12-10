import { Capacitor } from '@capacitor/core';
import { MarketAsset, EgyptGoldKarat, EgyptianGoldPackage } from '../types';
import { INITIAL_MARKET_ASSETS } from '../constants/marketConstants';
import { cacheManager, isPlausibleAssetPrice } from './CacheManager';
import { DataNormalizer } from './DataNormalizer';
import { providerManager } from './ProviderManager';
import { healthMonitor } from './HealthMonitor';
import { connectionManager } from './ConnectionManager';
import { PriceObserver, SymbolObserver, PriceTickEvent, ProviderHealth } from './types';

function normalizeCdnMetalUsdValue(symbol: string, rawVal: unknown): number | null {
  const n = Number(rawVal);
  if (!Number.isFinite(n) || n <= 0) return null;
  // fawazahmed0 currencies/<metal>.json returns { <metal>: { usd: 3655.08 } } (already USD/oz)
  // whereas currencies/usd.json returns { usd: { xau: 0.00027 } } (metal per 1 USD -> requires 1/n)
  const candidate = n > 1 ? n : 1 / n;
  return isPlausibleAssetPrice(symbol, candidate) ? candidate : null;
}

export class PriceService {
  private assets: Record<string, MarketAsset> = {};
  private rawCurrencyRates: Record<string, number> = {};
  private egyptGoldKarats: EgyptGoldKarat[] = [];
  private egyptGoldPackages: EgyptianGoldPackage[] = [];
  private egyptGoldCards: MarketAsset[] = [];
  private saghaDollarRateEgp: number | null = null;
  private saghaDollarDeltaEgp = 0;
  private saghaBuySpread21Egp = 20;
  
  private observers: Set<PriceObserver> = new Set();
  private symbolObservers: Map<string, Set<SymbolObserver>> = new Map();

  private isInitialized = false;
  public isReconnecting = false;
  private notifyTimer: ReturnType<typeof setTimeout> | null = null;
  private lastObserverFlushMs = 0;
  private lastCachePersistMs = 0;
  private lastForexFetchMs = 0;
  private lastSlowFeedsFetchMs = 0;
  private pendingObserverFlush = false;
  private visibilityListenerBound = false;
  private isRefreshingFeeds = false;

  constructor() {
    this.bootstrap();
  }

  // 1. Instant Bootstrap from Validated Cache or SSR Live Snapshot (never stale 2024 fakes)
  private bootstrap(): void {
    const cachedAssets = cacheManager.loadAssets();
    const cachedEgypt = cacheManager.loadEgyptGold();
    const ssrLive =
      (typeof window !== 'undefined' && (window as any).__GP_SSR_INIT__?.liveMarket) || null;

    // Seed metadata shell with price: 0 until validated cache / SSR / live API fills real quotes
    const seeded: Record<string, MarketAsset> = {};
    for (const [k, v] of Object.entries(INITIAL_MARKET_ASSETS)) {
      seeded[k] = {
        ...v,
        price: 0,
        change: 0,
        changePercent: 0,
        open: undefined,
        high: undefined,
        low: undefined,
        prevClose: undefined,
        isLive: false,
        dataStatus: 'cached',
        lastUpdated: 'جاري جلب السعر المباشر...',
      };
    }

    if (cachedAssets && Object.keys(cachedAssets).length > 0) {
      this.assets = { ...seeded, ...cachedAssets };
    } else {
      this.assets = seeded;
    }
    this.ensureExtendedAssets();

    // Hydrate from SSR live snapshot if present and plausible
    if (ssrLive) {
      const ssrXau = Number(ssrLive.xauUsd);
      const ssrXag = Number(ssrLive.xagUsd);
      const ssrEgp = Number(ssrLive.fxRates?.EGP || ssrLive.usdEgp);
      if (isPlausibleAssetPrice('XAU/USD', ssrXau) && !isPlausibleAssetPrice('XAU/USD', this.assets['XAU/USD']?.price)) {
        this.assets['XAU/USD'] = DataNormalizer.normalizeAsset(this.assets['XAU/USD'], 'XAU/USD', ssrXau, {
          providerName: 'SSR Live Snapshot',
        });
      }
      if (isPlausibleAssetPrice('XAG/USD', ssrXag) && !isPlausibleAssetPrice('XAG/USD', this.assets['XAG/USD']?.price)) {
        this.assets['XAG/USD'] = DataNormalizer.normalizeAsset(this.assets['XAG/USD'], 'XAG/USD', ssrXag, {
          providerName: 'SSR Live Snapshot',
        });
      }
      if (isPlausibleAssetPrice('USD/EGP', ssrEgp) && !isPlausibleAssetPrice('USD/EGP', this.assets['USD/EGP']?.price)) {
        this.assets['USD/EGP'] = DataNormalizer.normalizeAsset(this.assets['USD/EGP'], 'USD/EGP', ssrEgp, {
          providerName: 'SSR Live Snapshot',
        });
      }
    }

    if (cachedEgypt && cachedEgypt.length > 0) {
      this.egyptGoldKarats = cachedEgypt;
    }

    // Recalculate local Egypt Gold ONLY when valid real spot + FX exist
    this.recalculateEgyptGold();

    this.isInitialized = true;
  }

  // Ensure all required expanded assets are registered (price: 0 until live API provides quote)
  private ensureExtendedAssets(): void {
    const defaultExtended: Partial<Record<string, Partial<MarketAsset>>> = {
      'USD/JPY': { nameAr: 'الدولار / الين الياباني', nameEn: 'USD/JPY', category: 'forex', unit: 'ين' },
      'USD/CHF': { nameAr: 'الدولار / الفرنك السويسري', nameEn: 'USD/CHF', category: 'forex', unit: 'فرنك' },
      'USD/KWD': { nameAr: 'الدولار / الدينار الكويتي', nameEn: 'USD/KWD', category: 'forex', unit: 'د.ك' },
      'AUD/USD': { nameAr: 'الدولار الأسترالي / الأمريكي', nameEn: 'AUD/USD', category: 'forex', unit: 'دولار' },
      'USD/CAD': { nameAr: 'الدولار الأمريكي / الكندي', nameEn: 'USD/CAD', category: 'forex', unit: 'دولار' },
      'NZD/USD': { nameAr: 'الدولار النيوزيلندي / الأمريكي', nameEn: 'NZD/USD', category: 'forex', unit: 'دولار' },
      'OIL': { nameAr: 'خام برنت (Brent Oil)', nameEn: 'Brent Oil', category: 'indices', unit: 'دولار / برميل' },
      'WTI': { nameAr: 'خام غرب تكساس (WTI Oil)', nameEn: 'WTI Oil', category: 'indices', unit: 'دولار / برميل' },
      'USOIL': { nameAr: 'النفط الخام WTI', nameEn: 'WTI Crude Oil', category: 'indices', unit: 'دولار / برميل' },
      'NATGAS': { nameAr: 'الغاز الطبيعي (Natural Gas)', nameEn: 'Natural Gas', category: 'indices', unit: 'دولار' },
      'NASDAQ': { nameAr: 'مؤشر ناسداك (NASDAQ 100)', nameEn: 'NASDAQ 100', category: 'indices', unit: 'نقطة' },
      'NAS100': { nameAr: 'ناسداك 100 (NAS100)', nameEn: 'NAS100', category: 'indices', unit: 'نقطة' },
      'US100': { nameAr: 'مؤشر ناسداك (US100)', nameEn: 'US100', category: 'indices', unit: 'نقطة' },
      'SPX': { nameAr: 'مؤشر إس آند بي 500 (S&P 500)', nameEn: 'S&P 500', category: 'indices', unit: 'نقطة' },
      'DJI': { nameAr: 'مؤشر داو جونز (Dow Jones)', nameEn: 'Dow Jones', category: 'indices', unit: 'نقطة' },
      'US10Y': { nameAr: 'عائد السندات الأمريكية 10 سنوات', nameEn: 'US 10Y Yield', category: 'indices', unit: '%' },
      'VIX': { nameAr: 'مؤشر تذبذب الأسواق (VIX Index)', nameEn: 'VIX Index', category: 'indices', unit: 'نقطة' },
    };

    Object.entries(defaultExtended).forEach(([sym, meta]) => {
      if (!this.assets[sym]) {
        this.assets[sym] = {
          id: sym.toLowerCase().replace(/[^a-z0-9]/g, '-'),
          symbol: sym,
          nameAr: meta.nameAr || sym,
          nameEn: meta.nameEn || sym,
          category: (meta.category as any) || 'indices',
          price: 0,
          change: 0,
          changePercent: 0,
          unit: meta.unit || 'USD',
          isLive: false,
          dataStatus: 'cached',
          lastUpdated: 'جاري جلب السعر المباشر...',
        };
      }
    });
  }

  // 2. Start Real-Time Feeds (WS & Smart Polling)
  public startRealTimeEngine(): void {
    this.ensureExtendedAssets();
    this.bindVisibilityFlush();

    // Start WebSocket for crypto live ticks (coalesced UI observer updates)
    connectionManager.initWebSocket(({ symbol, price, bid, ask, open, high, low }) => {
      this.updateSingleAssetPrice(symbol, price, {
        providerName: 'Binance Live WebSocket Stream',
        bid,
        ask,
        open,
        high,
        low,
      });
      this.scheduleNotifyObservers();
    });

    const isNative = Capacitor.isNativePlatform();
    const pollMs = isNative ? 8000 : 6000;

    // Start Unified Smart Polling (coalesced to reduce main-thread re-render & GC pressure)
    connectionManager.startUnifiedPolling(pollMs, async () => {
      await this.refreshAllMarketFeeds();
    });
  }

  // 3. Main Multi-Provider Fetch & Failover Execution
  public async refreshAllMarketFeeds(): Promise<Record<string, MarketAsset>> {
    if (this.isRefreshingFeeds) {
      return { ...this.assets };
    }
    this.isRefreshingFeeds = true;
    try {
    const nowRefresh = Date.now();
    const shouldFetchForex = nowRefresh - this.lastForexFetchMs >= 300_000 || !this.assets['USD/EGP']?.price;
    const shouldFetchSlowFeeds = nowRefresh - this.lastSlowFeedsFetchMs >= 60_000 || !this.assets['NASDAQ']?.price;

    // 3A. Fetch Live Spot Gold (XAU/USD), Silver (XAG/USD), Platinum, Palladium & Core FX via First-Party Backend Proxy FIRST
    let backendMetalsSucceeded = false;
    try {
      const goldEndpoints = [
        { url: '/api/markets/metals', name: 'GoldPulse Live Backend Metals Proxy', timeoutMs: 6500 },
        { url: 'https://api.gold-api.com/price/XAU', name: 'Gold-API Live Spot Secondary', timeoutMs: 4000 },
        { url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.json', name: 'Metals CDN Tertiary Provider', timeoutMs: 4000 },
      ];

      const goldRes = await providerManager.fetchWithFailover<any>('metals', goldEndpoints);
      if (goldRes.data) {
        this.isReconnecting = false;
        const d = goldRes.data;
        const providerName = goldRes.providerUsed;
        const latencyMs = goldRes.latencyMs;

        if (typeof d.goldOunceUsd === 'number' && isPlausibleAssetPrice('XAU/USD', d.goldOunceUsd)) {
          backendMetalsSucceeded = true;
          this.updateSingleAssetPrice('XAU/USD', d.goldOunceUsd, {
            providerName: d.activeProvider || providerName,
            latencyMs,
            prevClose: typeof d.goldPrevCloseUsd === 'number' && d.goldPrevCloseUsd > 0 ? d.goldPrevCloseUsd : undefined,
            changePercent: typeof d.goldChangePercent === 'number' && Number.isFinite(d.goldChangePercent) ? d.goldChangePercent : undefined,
          });
          if (typeof d.silverOunceUsd === 'number' && isPlausibleAssetPrice('XAG/USD', d.silverOunceUsd)) {
            this.updateSingleAssetPrice('XAG/USD', d.silverOunceUsd, {
              providerName: d.activeProvider || providerName,
              latencyMs,
              prevClose: typeof d.silverPrevCloseUsd === 'number' && d.silverPrevCloseUsd > 0 ? d.silverPrevCloseUsd : undefined,
              changePercent: typeof d.silverChangePercent === 'number' && Number.isFinite(d.silverChangePercent) ? d.silverChangePercent : undefined,
            });
          }
          if (typeof d.platinumOunceUsd === 'number' && isPlausibleAssetPrice('XPT/USD', d.platinumOunceUsd)) {
            this.updateSingleAssetPrice('XPT/USD', d.platinumOunceUsd, {
              providerName: d.activeProvider || providerName,
              latencyMs,
            });
          }
          if (typeof d.palladiumOunceUsd === 'number' && isPlausibleAssetPrice('XPD/USD', d.palladiumOunceUsd)) {
            this.updateSingleAssetPrice('XPD/USD', d.palladiumOunceUsd, {
              providerName: d.activeProvider || providerName,
              latencyMs,
            });
          }
          if (d.currencies && typeof d.currencies === 'object') {
            if (typeof d.currencies.EGP === 'number' && d.currencies.EGP > 0) {
              this.rawCurrencyRates.EGP = d.currencies.EGP;
              this.updateSingleAssetPrice('USD/EGP', d.currencies.EGP, { providerName: d.activeProvider || providerName });
            }
            if (typeof d.currencies.SAR === 'number' && d.currencies.SAR > 0) {
              this.rawCurrencyRates.SAR = d.currencies.SAR;
              this.updateSingleAssetPrice('USD/SAR', d.currencies.SAR, { providerName: d.activeProvider || providerName });
            }
            if (typeof d.currencies.AED === 'number' && d.currencies.AED > 0) {
              this.rawCurrencyRates.AED = d.currencies.AED;
              this.updateSingleAssetPrice('USD/AED', d.currencies.AED, { providerName: d.activeProvider || providerName });
            }
            if (typeof d.currencies.EUR === 'number' && d.currencies.EUR > 0) {
              this.rawCurrencyRates.EUR = d.currencies.EUR;
              this.updateSingleAssetPrice('EUR/USD', 1 / d.currencies.EUR, {
                providerName: d.activeProvider || providerName,
                changePercent: typeof d.eurChangePercent === 'number' && Number.isFinite(d.eurChangePercent) ? d.eurChangePercent : undefined,
              });
            }
          }
        } else if (typeof d.price === 'number' && isPlausibleAssetPrice('XAU/USD', d.price)) {
          this.updateSingleAssetPrice('XAU/USD', d.price, {
            providerName,
            latencyMs,
            open: d.open_price,
            high: d.high_price,
            low: d.low_price,
            prevClose: d.prev_close_price,
            bid: d.bid,
            ask: d.ask,
          });
        } else if (d.xau && d.xau.usd) {
          const normalizedGold = normalizeCdnMetalUsdValue('XAU/USD', d.xau.usd);
          if (normalizedGold !== null) {
            this.updateSingleAssetPrice('XAU/USD', normalizedGold, {
              providerName,
              latencyMs,
            });
          }
        }
      } else {
        this.isReconnecting = true;
      }
    } catch (e) {
      this.isReconnecting = true;
    }

    if (!backendMetalsSucceeded || !isPlausibleAssetPrice('XAG/USD', this.assets['XAG/USD']?.price)) {
      try {
        const silverEndpoints = [
          { url: 'https://api.gold-api.com/price/XAG', name: 'Gold-API Silver Spot Secondary', timeoutMs: 4000 },
          { url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xag.json', name: 'Metals Silver CDN Tertiary Provider', timeoutMs: 4000 },
          { url: '/api/markets/metals', name: 'GoldPulse Live Backend Silver Proxy', timeoutMs: 6500 },
        ];

        const silverRes = await providerManager.fetchWithFailover<any>('metals_xag', silverEndpoints);
        if (silverRes.data) {
          const d = silverRes.data;
          const providerName = silverRes.providerUsed;
          const latencyMs = silverRes.latencyMs;

          if (typeof d.price === 'number' && isPlausibleAssetPrice('XAG/USD', d.price)) {
            this.updateSingleAssetPrice('XAG/USD', d.price, {
              providerName,
              latencyMs,
              open: d.open_price,
              high: d.high_price,
              low: d.low_price,
              prevClose: d.prev_close_price,
              bid: d.bid,
              ask: d.ask,
            });
          } else if (d.xag && d.xag.usd) {
            const normalizedSilver = normalizeCdnMetalUsdValue('XAG/USD', d.xag.usd);
            if (normalizedSilver !== null) {
              this.updateSingleAssetPrice('XAG/USD', normalizedSilver, {
                providerName,
                latencyMs,
              });
            }
          } else if (typeof d.silverOunceUsd === 'number' && isPlausibleAssetPrice('XAG/USD', d.silverOunceUsd)) {
            this.updateSingleAssetPrice('XAG/USD', d.silverOunceUsd, {
              providerName: d.activeProvider || providerName,
              latencyMs,
            });
          }
        }
      } catch (e) {}
    }

    // 3B. Fetch Forex & Currency Rates (throttled to every 5 minutes after initial load)
    if (shouldFetchForex) {
      try {
        const forexEndpoints = [
          { url: '/api/markets/fx-rates', name: 'GoldPulse Live Backend FX Proxy', timeoutMs: 6500 },
          { url: 'https://open.er-api.com/v6/latest/USD', name: 'OpenER API Secondary', timeoutMs: 4000 },
          { url: 'https://api.exchangerate-api.com/v4/latest/USD', name: 'ExchangeRate-API Tertiary', timeoutMs: 4000 },
          { url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json', name: 'Fawazahmed CDN Fallback', timeoutMs: 4000 },
        ];

        const res = await providerManager.fetchWithFailover<any>('forex', forexEndpoints);
        if (res.data) {
          const rates = res.data.rates || res.data.usd;
          if (rates) {
            this.lastForexFetchMs = nowRefresh;
            this.rawCurrencyRates = { ...this.rawCurrencyRates, ...rates };
            if (rates.EGP || rates.egp) this.updateSingleAssetPrice('USD/EGP', rates.EGP || rates.egp);
            if (rates.SAR || rates.sar) this.updateSingleAssetPrice('USD/SAR', rates.SAR || rates.sar);
            if (rates.AED || rates.aed) this.updateSingleAssetPrice('USD/AED', rates.AED || rates.aed);
            if (rates.KWD || rates.kwd) this.updateSingleAssetPrice('USD/KWD', rates.KWD || rates.kwd);
            if (rates.EUR || rates.eur) this.updateSingleAssetPrice('EUR/USD', 1 / (rates.EUR || rates.eur));
            if (rates.GBP || rates.gbp) this.updateSingleAssetPrice('GBP/USD', 1 / (rates.GBP || rates.gbp));
            if (rates.JPY || rates.jpy) this.updateSingleAssetPrice('USD/JPY', rates.JPY || rates.jpy);
            if (rates.CHF || rates.chf) this.updateSingleAssetPrice('USD/CHF', rates.CHF || rates.chf);
            if (rates.AUD || rates.aud) this.updateSingleAssetPrice('AUD/USD', 1 / (rates.AUD || rates.aud));
            if (rates.CAD || rates.cad) this.updateSingleAssetPrice('USD/CAD', rates.CAD || rates.cad);
            if (rates.NZD || rates.nzd) this.updateSingleAssetPrice('NZD/USD', 1 / (rates.NZD || rates.nzd));

            // Spot Metal fallback from currency feeds if direct API unavailable
            if (!isPlausibleAssetPrice('XAU/USD', this.assets['XAU/USD']?.price)) {
              const xauNorm = normalizeCdnMetalUsdValue('XAU/USD', rates.xau || rates.XAU);
              if (xauNorm !== null) this.updateSingleAssetPrice('XAU/USD', xauNorm);
            }
            if (!isPlausibleAssetPrice('XAG/USD', this.assets['XAG/USD']?.price)) {
              const xagNorm = normalizeCdnMetalUsdValue('XAG/USD', rates.xag || rates.XAG);
              if (xagNorm !== null) this.updateSingleAssetPrice('XAG/USD', xagNorm);
            }

            // DXY Index calculated from live Euro & GBP weights
            const eur = this.assets['EUR/USD']?.price || 1.0850;
            const gbp = this.assets['GBP/USD']?.price || 1.2950;
            const dxyCalc = Number((100 * Math.pow(1 / eur, 0.576) * Math.pow(1 / gbp, 0.119)).toFixed(2));
            if (dxyCalc > 80 && dxyCalc < 120) {
              this.updateSingleAssetPrice('DXY', dxyCalc);
            }
          }
        }
      } catch (e) {}
    }

    // 3C. Fetch Crypto Prices (BTC, ETH) only if WS is disconnected or price missing
    if (!connectionManager.getStatus().isWsConnected || !this.assets['BTC/USD']?.price) {
      try {
        const cryptoEndpoints = [
          { url: '/api/markets/crypto', name: 'GoldPulse Live Backend Crypto Proxy', timeoutMs: 5000 },
          { url: 'https://data-api.binance.vision/api/v3/ticker/24hr?symbols=%5B%22BTCUSDT%22,%22ETHUSDT%22%5D', name: 'Binance Public 24h Ticker', timeoutMs: 4000 },
          { url: 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd', name: 'CoinGecko Public Price', timeoutMs: 4000 },
        ];

        const cryptoRes = await providerManager.fetchWithFailover<any>('crypto', cryptoEndpoints);
        if (cryptoRes.data) {
          if (Array.isArray(cryptoRes.data.items)) {
            for (const item of cryptoRes.data.items) {
              const sym = String(item?.symbol || '').toUpperCase();
              const pct = typeof item?.changePercent === 'number' && Number.isFinite(item.changePercent) ? item.changePercent : undefined;
              if (sym === 'BTC' && typeof item.price === 'number' && item.price > 0) {
                this.updateSingleAssetPrice('BTC/USD', item.price, {
                  providerName: cryptoRes.data.activeProvider || cryptoRes.providerUsed,
                  changePercent: pct,
                });
              }
              if (sym === 'ETH' && typeof item.price === 'number' && item.price > 0) {
                this.updateSingleAssetPrice('ETH/USD', item.price, {
                  providerName: cryptoRes.data.activeProvider || cryptoRes.providerUsed,
                  changePercent: pct,
                });
              }
            }
          } else if (Array.isArray(cryptoRes.data)) {
            for (const tick of cryptoRes.data) {
              const p = parseFloat(tick?.lastPrice ?? tick?.price);
              const pct = parseFloat(tick?.priceChangePercent || '0');
              const meta = {
                providerName: cryptoRes.providerUsed,
                changePercent: Number.isFinite(pct) ? pct : undefined,
                open: parseFloat(tick?.openPrice || '0') || undefined,
                high: parseFloat(tick?.highPrice || '0') || undefined,
                low: parseFloat(tick?.lowPrice || '0') || undefined,
                prevClose: parseFloat(tick?.prevClosePrice || '0') || undefined,
              };
              if (tick?.symbol === 'BTCUSDT' && Number.isFinite(p) && p > 0) {
                this.updateSingleAssetPrice('BTC/USD', p, meta);
              }
              if (tick?.symbol === 'ETHUSDT' && Number.isFinite(p) && p > 0) {
                this.updateSingleAssetPrice('ETH/USD', p, meta);
              }
            }
          } else {
            if (cryptoRes.data.bitcoin?.usd) this.updateSingleAssetPrice('BTC/USD', cryptoRes.data.bitcoin.usd, { providerName: cryptoRes.providerUsed });
            if (cryptoRes.data.ethereum?.usd) this.updateSingleAssetPrice('ETH/USD', cryptoRes.data.ethereum.usd, { providerName: cryptoRes.providerUsed });
          }
        }
      } catch (e) {}
    }

    // 3D & 3E. Fetch Indices, Stocks, Platinum & Palladium (throttled to every 60s after initial load)
    if (shouldFetchSlowFeeds) {
      this.lastSlowFeedsFetchMs = nowRefresh;
      try {
        const proxyRes = await fetch('/api/markets/indices');
        if (proxyRes.ok) {
          const pData = await proxyRes.json();
          if (pData.nasdaq?.price) {
            const n = pData.nasdaq;
            const metaObj = { open: n.open, high: n.high, low: n.low, prevClose: n.prevClose, providerName: 'GoldPulse Live Indices Proxy' };
            this.updateSingleAssetPrice('NASDAQ', n.price, metaObj);
            this.updateSingleAssetPrice('NAS100', n.price, metaObj);
            this.updateSingleAssetPrice('US100', n.price, metaObj);
          }
          if (pData.spx?.price) {
            const s = pData.spx;
            const metaObj = { open: s.open, high: s.high, low: s.low, prevClose: s.prevClose, providerName: 'GoldPulse Live Indices Proxy' };
            this.updateSingleAssetPrice('SPX', s.price, metaObj);
            this.updateSingleAssetPrice('SPX500', s.price, metaObj);
          }
          if (pData.dji?.price) {
            const d = pData.dji;
            const metaObj = { open: d.open, high: d.high, low: d.low, prevClose: d.prevClose, providerName: 'GoldPulse Live Indices Proxy' };
            this.updateSingleAssetPrice('DJI', d.price, metaObj);
            this.updateSingleAssetPrice('US30', d.price, metaObj);
          }
          if (pData.usoil?.price) {
            const o = pData.usoil;
            const metaObj = { open: o.open, high: o.high, low: o.low, prevClose: o.prevClose, providerName: 'GoldPulse Live Indices Proxy' };
            this.updateSingleAssetPrice('USOIL', o.price, metaObj);
            this.updateSingleAssetPrice('WTI', o.price, metaObj);
          }
        }
      } catch (e) {}

      try {
        const stocksRes = await fetch('/api/markets/stocks');
        if (stocksRes.ok) {
          const sData = await stocksRes.json();
          if (Array.isArray(sData?.items)) {
            for (const st of sData.items) {
              if (st?.ticker && typeof st.price === 'number' && st.price > 0 && this.assets[st.ticker]) {
                this.updateSingleAssetPrice(st.ticker, st.price, {
                  open: st.open,
                  high: st.high,
                  low: st.low,
                  providerName: sData.activeProvider || 'GoldPulse Live Stocks Proxy',
                });
              }
            }
          }
        }
      } catch (e) {}

      if (!isPlausibleAssetPrice('XPT/USD', this.assets['XPT/USD']?.price) || !isPlausibleAssetPrice('XPD/USD', this.assets['XPD/USD']?.price)) {
        try {
          const fetchMetalSpot = async (
            targetSym: 'XPT/USD' | 'XPD/USD',
            goldApiSym: string,
            categoryKey: string
          ) => {
            const endpoints = [
              { url: `https://api.gold-api.com/price/${goldApiSym}`, name: `Gold-API ${goldApiSym} Primary`, timeoutMs: 4000 },
              {
                url: `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/${goldApiSym.toLowerCase()}.json`,
                name: `Metals CDN ${goldApiSym} Secondary`,
                timeoutMs: 4000,
              },
            ];
            const mRes = await providerManager.fetchWithFailover<any>(categoryKey, endpoints);
            if (mRes.data) {
              const d = mRes.data;
              if (typeof d.price === 'number' && isPlausibleAssetPrice(targetSym, d.price)) {
                this.updateSingleAssetPrice(targetSym, d.price, {
                  providerName: mRes.providerUsed,
                  latencyMs: mRes.latencyMs,
                  open: d.open_price,
                  high: d.high_price,
                  low: d.low_price,
                  prevClose: d.prev_close_price,
                });
              } else if (d[goldApiSym.toLowerCase()]?.usd) {
                const normVal = normalizeCdnMetalUsdValue(targetSym, d[goldApiSym.toLowerCase()].usd);
                if (normVal !== null) {
                  this.updateSingleAssetPrice(targetSym, normVal, {
                    providerName: mRes.providerUsed,
                    latencyMs: mRes.latencyMs,
                  });
                }
              }
            }
          };

          await Promise.all([
            fetchMetalSpot('XPT/USD', 'XPT', 'metals_xpt'),
            fetchMetalSpot('XPD/USD', 'XPD', 'metals_xpd'),
          ]);
        } catch (e) {}
      }
    }

    // Evaluate staleness on core feeds so cached/stale assets are never falsely flagged as Live
    const checkNow = Date.now();
    Object.keys(this.assets).forEach((sym) => {
      const a = this.assets[sym];
      if (!a) return;
      if (!a.lastTickEpochMs) {
        a.isLive = false;
        a.dataStatus = 'cached';
      } else {
        const ageMs = checkNow - a.lastTickEpochMs;
        if (ageMs > 180_000) {
          a.isLive = false;
          a.dataStatus = 'stale';
        } else if (ageMs > 45_000) {
          a.isLive = true;
          a.dataStatus = 'delayed';
        } else {
          a.isLive = true;
          a.dataStatus = 'live';
        }
      }
    });

    // Recalculate Egyptian Gold prices from updated Gold spot & USD/EGP rate
    this.recalculateEgyptGold();

    // Debounce synchronous localStorage serialization to once every 15s to prevent main-thread GC/jank
    const nowPersist = Date.now();
    if (nowPersist - this.lastCachePersistMs >= 15_000) {
      this.lastCachePersistMs = nowPersist;
      cacheManager.saveAssets(this.assets);
      cacheManager.saveEgyptGold(this.egyptGoldKarats);
    }

    // Notify all UI observers (coalesced)
    this.scheduleNotifyObservers(true);

    return { ...this.assets };
    } finally {
      this.isRefreshingFeeds = false;
    }
  }

  public updateSingleAssetPrice(
    symbol: string, 
    newPrice: number, 
    meta: {
      providerName?: string;
      bid?: number;
      ask?: number;
      open?: number;
      high?: number;
      low?: number;
      prevClose?: number;
      changePercent?: number;
      latencyMs?: number;
    } = {}
  ): void {
    const existing = this.assets[symbol];
    if (!existing) return;
    if (!isPlausibleAssetPrice(symbol, newPrice)) return;

    const prevPrice = existing.price;
    if (
      Math.abs(prevPrice - newPrice) < 0.00001 &&
      meta.open === undefined &&
      meta.high === undefined &&
      meta.prevClose === undefined &&
      meta.changePercent === undefined
    ) {
      return;
    }

    const direction: 'up' | 'down' | 'neutral' = newPrice > prevPrice ? 'up' : newPrice < prevPrice ? 'down' : 'neutral';

    const normalized = DataNormalizer.normalizeAsset(existing, symbol, newPrice, meta);
    this.assets[symbol] = normalized;

    if (typeof import.meta !== 'undefined' && (import.meta as any).env?.DEV) {
      console.log(`[GoldPulse Live Price Tick Debug Panel]`, {
        Provider: normalized.providerName || meta.providerName || 'Live API Engine',
        Timestamp: new Date().toISOString(),
        'Current Price': normalized.price,
        '24H Change': `${normalized.change >= 0 ? '+' : ''}${normalized.change} (${normalized.changePercent}%)`,
      });
    }

    // Emit tick event to specific symbol observers
    const tickEvent: PriceTickEvent = {
      symbol,
      price: normalized.price,
      prevPrice,
      change: normalized.change,
      changePercent: normalized.changePercent,
      direction,
      timestamp: normalized.updatedAt || new Date().toLocaleTimeString('ar-EG-u-nu-latn'),
    };

    const specificObs = this.symbolObservers.get(symbol);
    if (specificObs) {
      specificObs.forEach((obs) => obs(normalized, tickEvent));
    }
  }

  // Dynamic Sagha Dollar Rate or Offset vs official Bank USD/EGP (set from /api/markets/egypt-local-gold)
  public setEgyptSaghaConfig(opts: { rateEgp?: number | null; deltaEgp?: number; spread21Egp?: number }): void {
    const cleanRate =
      opts.rateEgp !== null &&
      opts.rateEgp !== undefined &&
      Number.isFinite(Number(opts.rateEgp)) &&
      Number(opts.rateEgp) >= 10
        ? Math.round(Math.max(10, Math.min(250, Number(opts.rateEgp))) * 100) / 100
        : null;
    const cleanDelta =
      opts.deltaEgp !== undefined && Number.isFinite(Number(opts.deltaEgp))
        ? Math.round(Math.max(-15, Math.min(25, Number(opts.deltaEgp))) * 100) / 100
        : 0;
    const cleanSpread =
      opts.spread21Egp !== undefined && Number.isFinite(Number(opts.spread21Egp))
        ? Math.max(0, Math.min(200, Math.round(Number(opts.spread21Egp))))
        : this.saghaBuySpread21Egp;

    if (
      cleanRate === this.saghaDollarRateEgp &&
      Math.abs(cleanDelta - this.saghaDollarDeltaEgp) < 0.001 &&
      cleanSpread === this.saghaBuySpread21Egp
    ) {
      return;
    }

    this.saghaDollarRateEgp = cleanRate;
    this.saghaDollarDeltaEgp = cleanDelta;
    this.saghaBuySpread21Egp = cleanSpread;
    this.recalculateEgyptGold();
    this.notifyObservers();
  }

  public setEgyptSaghaOffset(deltaEgp: number, spread21Egp?: number): void {
    this.setEgyptSaghaConfig({ rateEgp: null, deltaEgp, spread21Egp });
  }

  public getEgyptSaghaOffset(): { rateEgp: number | null; deltaEgp: number; spread21Egp: number } {
    return {
      rateEgp: this.saghaDollarRateEgp,
      deltaEgp: this.saghaDollarDeltaEgp,
      spread21Egp: this.saghaBuySpread21Egp,
    };
  }

  // Recalculate Egypt Gold prices strictly from valid Gold Spot & USD/EGP (or Admin explicit Sagha Dollar)
  private recalculateEgyptGold(): void {
    const goldSpot = this.assets['XAU/USD']?.price;
    const usdEgp = this.assets['USD/EGP']?.price;
    if (!isPlausibleAssetPrice('XAU/USD', goldSpot) || !isPlausibleAssetPrice('USD/EGP', usdEgp)) {
      return;
    }
    const goldSpotChangePercent = this.assets['XAU/USD']?.changePercent || 0;
    const usdEgpChangePercent = this.assets['USD/EGP']?.changePercent || 0;

    const { karats, packages, goldCards } = DataNormalizer.calculateEgyptGold(
      goldSpot,
      usdEgp,
      goldSpotChangePercent,
      usdEgpChangePercent,
      {
        saghaDollarRateEgp: this.saghaDollarRateEgp,
        saghaDollarDeltaEgp: this.saghaDollarDeltaEgp,
        saghaBuySpread21Egp: this.saghaBuySpread21Egp,
      }
    );
    this.egyptGoldKarats = karats;
    this.egyptGoldPackages = packages;
    this.egyptGoldCards = goldCards;
  }

  public getFreshnessSummary(): {
    isLive: boolean;
    status: 'live' | 'delayed' | 'stale' | 'cached';
    latestTickEpochMs: number;
  } {
    const keySymbols = ['XAU/USD', 'XAG/USD', 'USD/EGP', 'BTC/USD'];
    let latestTick = 0;
    for (const sym of keySymbols) {
      const ts = this.assets[sym]?.lastTickEpochMs || 0;
      if (ts > latestTick) latestTick = ts;
    }
    if (!latestTick) {
      return { isLive: false, status: 'cached', latestTickEpochMs: 0 };
    }
    const ageMs = Date.now() - latestTick;
    if (ageMs > 180_000) {
      return { isLive: false, status: 'stale', latestTickEpochMs: latestTick };
    }
    if (ageMs > 45_000) {
      return { isLive: true, status: 'delayed', latestTickEpochMs: latestTick };
    }
    return { isLive: true, status: 'live', latestTickEpochMs: latestTick };
  }

  // 4. Public Accessors
  public getAllPrices(): Record<string, MarketAsset> {
    return { ...this.assets };
  }

  public getAsset(symbol: string): MarketAsset | undefined {
    return this.assets[symbol];
  }

  public getEgyptGoldPrices(): EgyptGoldKarat[] {
    return [...this.egyptGoldKarats];
  }

  public getEgyptGoldPackages(): EgyptianGoldPackage[] {
    return [...this.egyptGoldPackages];
  }

  public getEgyptGoldCards(): MarketAsset[] {
    return [...this.egyptGoldCards];
  }

  public getExchangeRate(currencyCode: string, fallbackRate: number = 1.0): number {
    const codeUpper = currencyCode.toUpperCase();
    if (codeUpper === 'USD') return 1.0;
    
    // Check direct rate in rawCurrencyRates
    if (this.rawCurrencyRates[codeUpper] && typeof this.rawCurrencyRates[codeUpper] === 'number') {
      return this.rawCurrencyRates[codeUpper];
    }
    if (this.rawCurrencyRates[currencyCode.toLowerCase()] && typeof this.rawCurrencyRates[currencyCode.toLowerCase()] === 'number') {
      return this.rawCurrencyRates[currencyCode.toLowerCase()];
    }

    // Check tracked assets
    if (codeUpper === 'EGP' && this.assets['USD/EGP']?.price) return this.assets['USD/EGP'].price;
    if (codeUpper === 'KWD' && this.assets['USD/KWD']?.price) return this.assets['USD/KWD'].price;
    if (codeUpper === 'EUR' && this.assets['EUR/USD']?.price) return 1 / this.assets['EUR/USD'].price;
    if (codeUpper === 'GBP' && this.assets['GBP/USD']?.price) return 1 / this.assets['GBP/USD'].price;
    if (codeUpper === 'JPY' && this.assets['USD/JPY']?.price) return this.assets['USD/JPY'].price;
    if (codeUpper === 'CAD' && this.assets['USD/CAD']?.price) return this.assets['USD/CAD'].price;
    if (codeUpper === 'CHF' && this.assets['USD/CHF']?.price) return this.assets['USD/CHF'].price;
    if (codeUpper === 'AUD' && this.assets['AUD/USD']?.price) return 1 / this.assets['AUD/USD'].price;
    if (codeUpper === 'NZD' && this.assets['NZD/USD']?.price) return 1 / this.assets['NZD/USD'].price;

    return fallbackRate;
  }

  public getHealthMap(): Record<string, ProviderHealth> {
    return healthMonitor.getHealthMap();
  }

  // 5. Subscription Observer System
  public subscribe(observer: PriceObserver): () => void {
    this.observers.add(observer);
    // Send immediate initial data call
    observer({ ...this.assets });

    return () => {
      this.observers.delete(observer);
    };
  }

  public subscribeSymbol(symbol: string, observer: SymbolObserver): () => void {
    if (!this.symbolObservers.has(symbol)) {
      this.symbolObservers.set(symbol, new Set());
    }
    const set = this.symbolObservers.get(symbol)!;
    set.add(observer);

    if (this.assets[symbol]) {
      observer(this.assets[symbol]);
    }

    return () => {
      set.delete(observer);
      if (set.size === 0) {
        this.symbolObservers.delete(symbol);
      }
    };
  }

  private bindVisibilityFlush(): void {
    if (this.visibilityListenerBound || typeof document === 'undefined') return;
    this.visibilityListenerBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.pendingObserverFlush) {
        this.pendingObserverFlush = false;
        this.notifyObservers();
      }
    });
  }

  private scheduleNotifyObservers(immediateIfElapsed = false): void {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      this.pendingObserverFlush = true;
      return;
    }

    const minIntervalMs = Capacitor.isNativePlatform() ? 2500 : 1500;
    const elapsed = Date.now() - this.lastObserverFlushMs;

    if (immediateIfElapsed && elapsed >= minIntervalMs && this.notifyTimer === null) {
      this.notifyObservers();
      return;
    }

    if (this.notifyTimer !== null) return;
    const waitMs = Math.max(80, minIntervalMs - elapsed);
    this.notifyTimer = setTimeout(() => {
      this.notifyTimer = null;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        this.pendingObserverFlush = true;
        return;
      }
      this.notifyObservers();
    }, waitMs);
  }

  private notifyObservers(): void {
    this.lastObserverFlushMs = Date.now();
    this.pendingObserverFlush = false;
    const current = { ...this.assets };
    this.observers.forEach((obs) => obs(current));
  }
}

export const priceService = new PriceService();
