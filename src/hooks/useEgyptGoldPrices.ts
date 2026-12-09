import { useMarketData } from '../providers/MarketDataProvider';

export const useEgyptGoldPrices = () => {
  const { egyptGoldPrices, isLive, lastUpdated, refreshData } = useMarketData();
  return {
    egyptGoldPrices,
    isLive,
    lastUpdated,
    refreshData,
  };
};
