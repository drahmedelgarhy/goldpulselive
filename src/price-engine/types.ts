import { MarketAsset, EgyptGoldKarat, EgyptianGoldPackage } from '../types';

export type AssetCategory = 'metals' | 'forex' | 'crypto' | 'indices' | 'commodities' | 'egypt_gold';

export interface PriceTickEvent {
  symbol: string;
  price: number;
  prevPrice: number;
  change: number;
  changePercent: number;
  direction: 'up' | 'down' | 'neutral';
  timestamp: string;
}

export interface ProviderHealth {
  id: string;
  name: string;
  channel: string;
  status: 'healthy' | 'degraded' | 'failing';
  latencyMs: number;
  successCount: number;
  errorCount: number;
  lastSuccessTime?: string;
  lastErrorTime?: string;
  lastError?: string;
}

export interface PriceEngineState {
  assets: Record<string, MarketAsset>;
  egyptGoldKarats: EgyptGoldKarat[];
  egyptGoldPackages: EgyptianGoldPackage[];
  isLive: boolean;
  connectionMode: 'websocket' | 'polling' | 'fallback_cache';
  lastGlobalUpdate: string;
  healthMap: Record<string, ProviderHealth>;
}

export type PriceObserver = (assets: Record<string, MarketAsset>) => void;
export type SymbolObserver = (asset: MarketAsset, tick?: PriceTickEvent) => void;
