import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { MarketAsset, EgyptGoldPrice, EgyptianGoldPackage } from '../types';
import { priceService } from '../price-engine/PriceService';
import { DetailedMarketAsset, MASTER_MARKET_ASSETS, findAssetByIdOrSlug, mergeLiveAssetData } from '../data/marketsData';
import { priceAlertsService } from '../services/priceAlertsService';
import { localGoldApi, type LocalGoldSnapshotDto } from '../services/localGoldApi';
import { ALL_COUNTRIES, TROY_OUNCE_GRAMS } from '../data/countriesData';

export interface MarketDataContextType {
  assets: Record<string, MarketAsset>;
  liveMarketAssets: DetailedMarketAsset[];
  egyptGoldPrices: EgyptGoldPrice[];
  egyptGoldPackages: EgyptianGoldPackage[];
  egyptGoldCards: MarketAsset[];
  egyptLocalSnapshot: LocalGoldSnapshotDto | null;
  refreshEgyptLocalSnapshot: () => Promise<void>;
  marketPulseScore: number;
  marketPulseLabel: string;
  isLoading: boolean;
  isLive: boolean;
  isReconnecting: boolean;
  lastUpdated: Date;
  refreshData: () => Promise<void>;
  getAsset: (symbol: string) => MarketAsset | undefined;
  getLiveAsset: (queryOrAsset: string | DetailedMarketAsset | any) => DetailedMarketAsset | any;
  getLiveAssets: <T>(list: T[]) => T[];
  getExchangeRate: (currencyCode: string, fallbackRate?: number) => number;
}

const MarketDataContext = createContext<MarketDataContextType | undefined>(undefined);

export const MarketDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [assets, setAssets] = useState<Record<string, MarketAsset>>(() => priceService.getAllPrices());
  const [egyptGoldPrices, setEgyptGoldPrices] = useState<EgyptGoldPrice[]>(() => priceService.getEgyptGoldPrices());
  const [egyptGoldPackages, setEgyptGoldPackages] = useState<EgyptianGoldPackage[]>(() => priceService.getEgyptGoldPackages());
  const [egyptGoldCards, setEgyptGoldCards] = useState<MarketAsset[]>(() => priceService.getEgyptGoldCards());
  const [egyptLocalSnapshot, setEgyptLocalSnapshot] = useState<LocalGoldSnapshotDto | null>(null);

  const applyLocalGoldSnapshot = useCallback((snap: LocalGoldSnapshotDto | null) => {
    if (!snap) return;
    setEgyptLocalSnapshot(snap);
    if (snap.mode === 'global_calculated' || snap.sourceId === 'global_reference') {
      priceService.setEgyptSaghaConfig({
        rateEgp: null,
        deltaEgp: 0,
        spread21Egp: Number(snap.dynamicSaghaSpread21Egp ?? snap.gap?.dealerSpread21kEgp ?? 20),
      });
      return;
    }
    if (snap.sourceId === 'dynamic_sagha_delta') {
      priceService.setEgyptSaghaConfig({
        rateEgp: snap.dynamicSaghaRateEgp ?? null,
        deltaEgp: Number(snap.dynamicSaghaDeltaEgp ?? snap.gap?.saghaDollarDeltaEgp ?? 0),
        spread21Egp: Number(snap.dynamicSaghaSpread21Egp ?? snap.gap?.dealerSpread21kEgp ?? 20),
      });
      return;
    }
    priceService.setEgyptSaghaConfig({
      rateEgp: snap.gap?.saghaUsdEgp ?? null,
      deltaEgp: Number(snap.gap?.saghaDollarDeltaEgp ?? 0),
      spread21Egp: Number(snap.gap?.dealerSpread21kEgp ?? 20),
    });
  }, []);

  const refreshEgyptLocalSnapshot = useCallback(async () => {
    const snap = await localGoldApi.getPublicSnapshot();
    if (snap) applyLocalGoldSnapshot(snap);
  }, [applyLocalGoldSnapshot]);

  const [marketPulseScore, setMarketPulseScore] = useState<number>(78);
  const [marketPulseLabel, setMarketPulseLabel] = useState<string>('تفاؤل مرتفع (Greed)');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLive, setIsLive] = useState<boolean>(() => priceService.getFreshnessSummary().isLive);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const updateMarketPulse = useCallback((goldPrice: number, dxyPrice: number, goldChangePct: number = 0) => {
    let score = 50;
    if (goldPrice > 2700) score += 22;
    else if (goldPrice > 2400) score += 12;
    if (dxyPrice < 105) score += 10;
    else if (dxyPrice > 107) score -= 8;
    // Deterministic adjustment strictly from real live tick momentum
    if (Number.isFinite(goldChangePct)) {
      score += Math.max(-10, Math.min(10, Math.round(goldChangePct * 4)));
    }
    score = Math.max(15, Math.min(95, score));

    setMarketPulseScore(score);
    if (score >= 80) setMarketPulseLabel('تفاؤل شديد (Bullish)');
    else if (score >= 65) setMarketPulseLabel('تفاؤل مرتفع (Greed)');
    else if (score >= 45) setMarketPulseLabel('حيادي (Neutral)');
    else if (score >= 30) setMarketPulseLabel('حذر (Fear)');
    else setMarketPulseLabel('خوف شديد (Extreme Fear)');
  }, []);

  useEffect(() => {
    // Start Price Engine background worker and feeds
    priceService.startRealTimeEngine();

    const unsubscribe = priceService.subscribe((updatedAssets) => {
      setAssets(updatedAssets);
      setEgyptGoldPrices(priceService.getEgyptGoldPrices());
      setEgyptGoldPackages(priceService.getEgyptGoldPackages());
      setEgyptGoldCards(priceService.getEgyptGoldCards());

      const gold = updatedAssets['XAU/USD']?.price || 0;
      const goldChangePct = updatedAssets['XAU/USD']?.changePercent ?? 0;
      const dxy = updatedAssets['DXY']?.price || 104.25;
      if (gold > 0) {
        updateMarketPulse(gold, dxy, goldChangePct);
      }

      const freshness = priceService.getFreshnessSummary();
      setIsLive(freshness.isLive);
      if (freshness.latestTickEpochMs > 0) {
        setLastUpdated(new Date(freshness.latestTickEpochMs));
      }
      setIsLoading(false);
    });

    const handleReconnect = () => {
      priceService.refreshAllMarketFeeds().catch(() => {});
    };
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        priceService.refreshAllMarketFeeds().catch(() => {});
        void refreshEgyptLocalSnapshot();
      }
    };
    const handleLocalGoldUpdated = (e: Event) => {
      const detail = (e as CustomEvent<LocalGoldSnapshotDto | null>)?.detail;
      if (detail && detail.success) {
        applyLocalGoldSnapshot(detail);
      } else {
        void refreshEgyptLocalSnapshot();
      }
    };

    void refreshEgyptLocalSnapshot();
    const localGoldTimer =
      typeof window !== 'undefined'
        ? window.setInterval(() => {
            if (typeof document === 'undefined' || document.visibilityState === 'visible') {
              void refreshEgyptLocalSnapshot();
            }
          }, 30_000)
        : null;

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleReconnect);
      window.addEventListener('goldpulse:local-gold-updated', handleLocalGoldUpdated);
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      unsubscribe();
      if (localGoldTimer !== null && typeof window !== 'undefined') {
        window.clearInterval(localGoldTimer);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleReconnect);
        window.removeEventListener('goldpulse:local-gold-updated', handleLocalGoldUpdated);
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [updateMarketPulse, refreshEgyptLocalSnapshot, applyLocalGoldSnapshot]);

  const refreshData = useCallback(async () => {
    setIsLoading(true);
    await Promise.all([priceService.refreshAllMarketFeeds(), refreshEgyptLocalSnapshot()]);
    setIsLoading(false);
  }, [refreshEgyptLocalSnapshot]);

  const getAsset = useCallback(
    (symbol: string) => {
      return (
        assets[symbol] ||
        Object.values(assets).find(
          (a) => (a as MarketAsset).symbol?.toLowerCase() === symbol.toLowerCase()
        )
      );
    },
    [assets]
  );

  const liveMarketAssets = useMemo(() => {
    return MASTER_MARKET_ASSETS.map(a => mergeLiveAssetData(a, assets));
  }, [assets]);

  const getLiveAsset = useCallback(
    (queryOrAsset: string | DetailedMarketAsset | any) => {
      if (!queryOrAsset) return null;
      if (typeof queryOrAsset === 'string') {
        const canonical = findAssetByIdOrSlug(queryOrAsset);
        if (canonical) return mergeLiveAssetData(canonical, assets);
        // Fallback: search in assets map
        const raw = getAsset(queryOrAsset);
        if (raw) {
          return {
            id: raw.id || queryOrAsset,
            slug: queryOrAsset.toLowerCase(),
            ticker: raw.symbol.split('/')[0],
            providerSymbol: raw.symbol,
            category: raw.category || 'metals',
            symbol: raw.symbol,
            nameAr: raw.nameAr,
            nameEn: raw.nameEn || raw.symbol,
            price: raw.price,
            change: raw.change,
            changePercent: raw.changePercent,
            open: raw.open,
            high: raw.high,
            low: raw.low,
            prevClose: raw.prevClose,
            volume: (raw as any).volume,
            marketCap: (raw as any).marketCap,
            unit: raw.unit || 'USD',
            isLive: raw.isLive ?? false,
            dataStatus: raw.dataStatus || (raw.isLive ? 'live' : 'cached'),
            updatedAt: raw.updatedAt,
            lastTickEpochMs: raw.lastTickEpochMs,
          };
        }
        return null;
      }
      return mergeLiveAssetData(queryOrAsset, assets);
    },
    [assets, getAsset]
  );

  const getLiveAssets = useCallback(
    <T,>(list: T[]): T[] => {
      if (!Array.isArray(list)) return [];
      return list.map(item => mergeLiveAssetData(item as any, assets));
    },
    [assets]
  );

  const getExchangeRate = useCallback((currencyCode: string, fallbackRate?: number) => {
    return priceService.getExchangeRate(currencyCode, fallbackRate);
  }, [assets]);

  // Evaluate user price alerts strictly when genuine live feed data is active and user has >=1 active alert
  const lastAlertEvalRef = React.useRef<number>(0);
  useEffect(() => {
    if (!isLive) return;
    if (!priceAlertsService.getAlerts().some((a) => a.active)) return;
    const now = Date.now();
    if (now - lastAlertEvalRef.current < 12_000) return;
    lastAlertEvalRef.current = now;
    const assetValues = Object.values(assets);
    if (assetValues.length === 0) return;

    const quotes: Array<{
      symbol: string;
      price: number;
      dataStatus?: 'live' | 'delayed' | 'stale' | 'cached';
      currency?: string;
      countrySlug?: string;
      karat?: string;
    }> = [];

    for (const a of assetValues) {
      if (a && typeof a.price === 'number' && a.price > 0) {
        quotes.push({
          symbol: a.symbol,
          price: a.price,
          dataStatus: (a.dataStatus as any) || 'live',
          currency: (a.category as string) === 'egypt' ? 'EGP' : 'USD',
        });
      }
    }

    for (const eg of egyptGoldPrices) {
      if (eg && typeof eg.sellPrice === 'number' && eg.sellPrice > 0) {
        const rawNorm = String(eg.karat || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        const digits = String(eg.karat || '').replace(/[^0-9]/g, '');
        if (digits) {
          quotes.push({
            symbol: `GOLD-EGYPT-${digits}K`,
            price: eg.sellPrice,
            dataStatus: 'live',
            currency: 'EGP',
            countrySlug: 'egypt',
            karat: `${digits}K`,
          });
        }
        if (rawNorm && rawNorm !== `${digits}K`) {
          quotes.push({
            symbol: `GOLD-EGYPT-${rawNorm}`,
            price: eg.sellPrice,
            dataStatus: 'live',
            currency: 'EGP',
            countrySlug: 'egypt',
            karat: eg.karat,
          });
        }
      }
    }

    // Live Egypt 21K fair-price parity spread for 1-click SAGHA-FAIR-GAP-EGP alert
    const xauPrice = assets['XAU/USD']?.price || 0;
    const bankEgp = getExchangeRate('EGP', 50.15);
    const local21 = egyptGoldPrices.find((p) => String(p.karat).includes('21'))?.sellPrice || 0;
    if (xauPrice > 0 && bankEgp > 0 && local21 > 0) {
      const fair21 = (xauPrice / TROY_OUNCE_GRAMS) * bankEgp * (21 / 24);
      quotes.push({
        symbol: 'SAGHA-FAIR-GAP-EGP',
        price: Number((local21 - fair21).toFixed(2)),
        dataStatus: 'live',
        currency: 'EGP',
        countrySlug: 'egypt',
      });
    }

    // Evaluate any active country/karat alert across all 66 world countries
    if (xauPrice > 0) {
      for (const al of priceAlertsService.getAlerts()) {
        if (!al.active || !al.countrySlug || !al.karat) continue;
        if (quotes.some((q) => q.symbol === al.symbol)) continue;
        const c = ALL_COUNTRIES.find((item) => item.slug === al.countrySlug);
        if (!c) continue;
        const kNum = Number.parseFloat(String(al.karat).replace(/[^0-9.]/g, '')) || 24;
        const fx = getExchangeRate(c.currencyCode, c.defaultExchangeRate);
        const gramPrice = (xauPrice / TROY_OUNCE_GRAMS) * fx * (kNum / 24);
        if (Number.isFinite(gramPrice) && gramPrice > 0) {
          quotes.push({
            symbol: al.symbol,
            price: gramPrice,
            dataStatus: 'live',
            currency: c.currencyCode,
            countrySlug: c.slug,
            karat: al.karat,
          });
        }
      }
    }

    if (quotes.length > 0) {
      void priceAlertsService.evaluateLivePrices(quotes).catch(() => {});
    }
  }, [assets, egyptGoldPrices, isLive, getExchangeRate]);

  const contextValue = useMemo<MarketDataContextType>(
    () => ({
      assets,
      liveMarketAssets,
      egyptGoldPrices,
      egyptGoldPackages,
      egyptGoldCards,
      egyptLocalSnapshot,
      refreshEgyptLocalSnapshot,
      marketPulseScore,
      marketPulseLabel,
      isLoading,
      isLive,
      isReconnecting: priceService.isReconnecting,
      lastUpdated,
      refreshData,
      getAsset,
      getLiveAsset,
      getLiveAssets,
      getExchangeRate,
    }),
    [
      assets,
      liveMarketAssets,
      egyptGoldPrices,
      egyptGoldPackages,
      egyptGoldCards,
      egyptLocalSnapshot,
      refreshEgyptLocalSnapshot,
      marketPulseScore,
      marketPulseLabel,
      isLoading,
      isLive,
      lastUpdated,
      refreshData,
      getAsset,
      getLiveAsset,
      getLiveAssets,
      getExchangeRate,
    ]
  );

  return (
    <MarketDataContext.Provider value={contextValue}>
      {children}
    </MarketDataContext.Provider>
  );
};

export const useMarketData = () => {
  const context = useContext(MarketDataContext);
  if (!context) {
    throw new Error('useMarketData must be used within a MarketDataProvider');
  }
  return context;
};
