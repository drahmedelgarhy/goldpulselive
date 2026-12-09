import { MarketAsset, EgyptGoldKarat } from '../types';
import { safeSetLocalStorage, safeGetLocalStorage, safeRemoveLocalStorage } from '../utils/safeStorage';

const STORAGE_KEY_ASSETS = 'goldpulse_price_assets_v2';
const STORAGE_KEY_EGYPT = 'goldpulse_egypt_gold_v2';

const ASSET_PRICE_BOUNDS: Record<string, [number, number]> = {
  'XAU/USD': [500, 50000],
  'XAG/USD': [5, 500],
  'XPT/USD': [100, 20000],
  'XPD/USD': [100, 20000],
  'USD/EGP': [5, 500],
  'BTC/USD': [1000, 2000000],
  'ETH/USD': [50, 200000],
  'DXY': [60, 160],
};

export function isPlausibleAssetPrice(symbol: string, price: unknown): boolean {
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
    return false;
  }
  const bounds = ASSET_PRICE_BOUNDS[symbol];
  if (bounds) {
    return price >= bounds[0] && price <= bounds[1];
  }
  return true;
}

export class CacheManager {
  private memoryCache: Map<string, { data: any; timestamp: number }> = new Map();
  private inflightRequests: Map<string, Promise<any>> = new Map();

  private sanitizeAssets(assets: Record<string, MarketAsset>): Record<string, MarketAsset> {
    const clean: Record<string, MarketAsset> = {};
    for (const [k, v] of Object.entries(assets || {})) {
      if (!v || !isPlausibleAssetPrice(k, v.price)) continue;
      clean[k] = v;
    }
    return clean;
  }

  // Save assets to both memory and localStorage (rejecting invalid/zero prices)
  public saveAssets(assets: Record<string, MarketAsset>): void {
    const sanitized = this.sanitizeAssets(assets);
    if (Object.keys(sanitized).length === 0) return;
    const ts = Date.now();
    this.memoryCache.set('assets', { data: sanitized, timestamp: ts });
    safeSetLocalStorage(STORAGE_KEY_ASSETS, JSON.stringify({ data: sanitized, timestamp: ts }));
  }

  // Save Egypt Gold Karats (rejecting zero/corrupted rows)
  public saveEgyptGold(karats: EgyptGoldKarat[]): void {
    const valid = (karats || []).filter(
      (k) =>
        k &&
        typeof k.sellPrice === 'number' &&
        Number.isFinite(k.sellPrice) &&
        k.sellPrice > 50 &&
        typeof k.buyPrice === 'number' &&
        Number.isFinite(k.buyPrice) &&
        k.buyPrice > 50
    );
    if (valid.length === 0) return;
    const ts = Date.now();
    this.memoryCache.set('egypt_gold', { data: valid, timestamp: ts });
    safeSetLocalStorage(STORAGE_KEY_EGYPT, JSON.stringify({ data: valid, timestamp: ts }));
  }

  private markRestoredAsCached(assets: Record<string, MarketAsset>): Record<string, MarketAsset> {
    const out: Record<string, MarketAsset> = {};
    for (const [k, v] of Object.entries(this.sanitizeAssets(assets))) {
      out[k] = {
        ...v,
        isLive: false,
        dataStatus: 'cached',
        lastUpdated: v.lastUpdated && v.lastUpdated !== 'منذ ثوانٍ' ? v.lastUpdated : 'بيانات مخزنة مؤقتاً',
      };
    }
    return out;
  }

  // Load assets from memory or localStorage for instant start (<1ms load time)
  public loadAssets(): Record<string, MarketAsset> | null {
    const mem = this.memoryCache.get('assets');
    if (mem && mem.data) {
      const cleaned = this.markRestoredAsCached(mem.data);
      return Object.keys(cleaned).length > 0 ? cleaned : null;
    }

    try {
      const stored = safeGetLocalStorage(STORAGE_KEY_ASSETS);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.data) {
          const cleaned = this.markRestoredAsCached(parsed.data);
          if (Object.keys(cleaned).length > 0) {
            this.memoryCache.set('assets', { data: cleaned, timestamp: parsed.timestamp || Date.now() });
            return cleaned;
          }
          safeRemoveLocalStorage(STORAGE_KEY_ASSETS);
        }
      }
    } catch (e) {}

    return null;
  }

  // Load Egypt Gold Karats from memory or localStorage
  public loadEgyptGold(): EgyptGoldKarat[] | null {
    const mem = this.memoryCache.get('egypt_gold');
    if (mem && Array.isArray(mem.data) && mem.data.length > 0) return mem.data;

    try {
      const stored = safeGetLocalStorage(STORAGE_KEY_EGYPT);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && Array.isArray(parsed.data)) {
          const valid = parsed.data.filter(
            (k: any) =>
              k &&
              typeof k.sellPrice === 'number' &&
              Number.isFinite(k.sellPrice) &&
              k.sellPrice > 50 &&
              typeof k.buyPrice === 'number' &&
              Number.isFinite(k.buyPrice) &&
              k.buyPrice > 50
          );
          if (valid.length > 0) {
            this.memoryCache.set('egypt_gold', { data: valid, timestamp: parsed.timestamp || Date.now() });
            return valid;
          }
          safeRemoveLocalStorage(STORAGE_KEY_EGYPT);
        }
      }
    } catch (e) {}

    return null;
  }

  // Request Deduplication / Coalescing
  public async deduplicateRequest<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
    if (this.inflightRequests.has(key)) {
      return this.inflightRequests.get(key) as Promise<T>;
    }

    const promise = fetcher()
      .finally(() => {
        this.inflightRequests.delete(key);
      });

    this.inflightRequests.set(key, promise);
    return promise;
  }

  public clear(): void {
    this.memoryCache.clear();
    this.inflightRequests.clear();
    try {
      localStorage.removeItem(STORAGE_KEY_ASSETS);
      localStorage.removeItem(STORAGE_KEY_EGYPT);
    } catch (e) {}
  }
}

export const cacheManager = new CacheManager();
