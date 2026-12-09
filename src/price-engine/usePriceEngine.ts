import { useState, useEffect } from 'react';
import { MarketAsset, EgyptGoldKarat, EgyptianGoldPackage } from '../types';
import { priceService } from './PriceService';
import { PriceTickEvent } from './types';

export function usePriceEngine() {
  const [assets, setAssets] = useState<Record<string, MarketAsset>>(() => priceService.getAllPrices());
  const [egyptGold, setEgyptGold] = useState<EgyptGoldKarat[]>(() => priceService.getEgyptGoldPrices());
  const [egyptPackages, setEgyptPackages] = useState<EgyptianGoldPackage[]>(() => priceService.getEgyptGoldPackages());

  useEffect(() => {
    // Start real-time engine if not already started
    priceService.startRealTimeEngine();

    const unsubscribe = priceService.subscribe((updatedAssets) => {
      setAssets(updatedAssets);
      setEgyptGold(priceService.getEgyptGoldPrices());
      setEgyptPackages(priceService.getEgyptGoldPackages());
    });

    return () => {
      unsubscribe();
    };
  }, []);

  return {
    assets,
    egyptGold,
    egyptPackages,
    getAsset: (symbol: string) => assets[symbol],
    refresh: () => priceService.refreshAllMarketFeeds(),
  };
}

export function useSymbolTick(symbol: string) {
  const [asset, setAsset] = useState<MarketAsset | undefined>(() => priceService.getAsset(symbol));
  const [lastTick, setLastTick] = useState<PriceTickEvent | null>(null);
  const [flashColor, setFlashColor] = useState<'green' | 'red' | 'none'>('none');

  useEffect(() => {
    priceService.startRealTimeEngine();

    const unsubscribe = priceService.subscribeSymbol(symbol, (updatedAsset, tick) => {
      setAsset(updatedAsset);
      if (tick) {
        setLastTick(tick);
        if (tick.direction === 'up') {
          setFlashColor('green');
          setTimeout(() => setFlashColor('none'), 800);
        } else if (tick.direction === 'down') {
          setFlashColor('red');
          setTimeout(() => setFlashColor('none'), 800);
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, [symbol]);

  return {
    asset,
    lastTick,
    flashColor,
  };
}
