import { DetailedMarketAsset, INITIAL_MARKET_ASSETS } from '../data/marketsData';
import { safeSetLocalStorage, safeGetLocalStorage, safeRemoveLocalStorage } from '../utils/safeStorage';

const CMS_STORAGE_KEY = 'goldpulse_markets_cms_v2';
const FAVORITES_KEY = 'goldpulse_favorites';
const RECENTLY_VISITED_KEY = 'goldpulse_recently_visited';
const PRICE_ALERTS_KEY = 'goldpulse_price_alerts';

export interface PriceAlert {
  id: string;
  assetId: string;
  symbol: string;
  targetPrice: number;
  condition: 'above' | 'below';
  createdAt: string;
  note?: string;
  active: boolean;
}

export class MarketsCmsService {
  // Load assets list from localStorage or fallback to default dataset
  static getAssets(): DetailedMarketAsset[] {
    if (typeof window === 'undefined') return INITIAL_MARKET_ASSETS;
    try {
      const saved = safeGetLocalStorage(CMS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Error reading CMS assets from localStorage:', e);
    }
    return INITIAL_MARKET_ASSETS;
  }

  // Save updated assets list to localStorage
  static saveAssets(assets: DetailedMarketAsset[]): void {
    if (typeof window === 'undefined') return;
    try {
      safeSetLocalStorage(CMS_STORAGE_KEY, JSON.stringify(assets));
    } catch (e) {
      console.error('Error saving CMS assets to localStorage:', e);
    }
  }

  // Add a new asset
  static addAsset(newAsset: DetailedMarketAsset): DetailedMarketAsset[] {
    const current = this.getAssets();
    const updated = [newAsset, ...current];
    this.saveAssets(updated);
    return updated;
  }

  // Edit existing asset
  static updateAsset(id: string, patch: Partial<DetailedMarketAsset>): DetailedMarketAsset[] {
    const current = this.getAssets();
    const updated = current.map((item) => (item.id === id ? { ...item, ...patch } : item));
    this.saveAssets(updated);
    return updated;
  }

  // Delete asset
  static deleteAsset(id: string): DetailedMarketAsset[] {
    const current = this.getAssets();
    const updated = current.filter((item) => item.id !== id);
    this.saveAssets(updated);
    return updated;
  }

  // Toggle Featured status
  static toggleFeatured(id: string): DetailedMarketAsset[] {
    const current = this.getAssets();
    const updated = current.map((item) => (item.id === id ? { ...item, isFeatured: !item.isFeatured } : item));
    this.saveAssets(updated);
    return updated;
  }

  // Toggle Trending status
  static toggleTrending(id: string): DetailedMarketAsset[] {
    const current = this.getAssets();
    const updated = current.map((item) => (item.id === id ? { ...item, isTrending: !item.isTrending } : item));
    this.saveAssets(updated);
    return updated;
  }

  // Reset to initial default dataset
  static resetToDefaults(): DetailedMarketAsset[] {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(CMS_STORAGE_KEY);
    }
    return INITIAL_MARKET_ASSETS;
  }

  // --- FAVORITES MANAGEMENT ---
  static getFavorites(): string[] {
    if (typeof window === 'undefined') return ['xauusd', 'gold-egypt', 'btcusd'];
    try {
      const saved = localStorage.getItem(FAVORITES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      // fallback
    }
    return ['xauusd', 'gold-egypt', 'btcusd'];
  }

  static toggleFavorite(id: string): string[] {
    const favorites = this.getFavorites();
    const exists = favorites.includes(id);
    const updated = exists ? favorites.filter((f) => f !== id) : [...favorites, id];
    if (typeof window !== 'undefined') {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(updated));
    }
    return updated;
  }

  // --- RECENTLY VISITED ASSETS ---
  static getRecentlyVisited(): string[] {
    if (typeof window === 'undefined') return ['xauusd', 'gold-egypt', 'eurusd', 'btcusd'];
    try {
      const saved = localStorage.getItem(RECENTLY_VISITED_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      // fallback
    }
    return ['xauusd', 'gold-egypt', 'eurusd', 'btcusd'];
  }

  static addRecentlyVisited(id: string): string[] {
    const current = this.getRecentlyVisited().filter((item) => item !== id);
    const updated = [id, ...current].slice(0, 8); // keep last 8
    if (typeof window !== 'undefined') {
      localStorage.setItem(RECENTLY_VISITED_KEY, JSON.stringify(updated));
    }
    return updated;
  }

  // --- PRICE ALERTS MANAGEMENT ---
  static getPriceAlerts(): PriceAlert[] {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem(PRICE_ALERTS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      // fallback
    }
    return [];
  }

  static addPriceAlert(alert: Omit<PriceAlert, 'id' | 'createdAt' | 'active'>): PriceAlert[] {
    const current = this.getPriceAlerts();
    const newAlert: PriceAlert = {
      ...alert,
      id: 'alert_' + Date.now(),
      createdAt: new Date().toISOString(),
      active: true,
    };
    const updated = [newAlert, ...current];
    if (typeof window !== 'undefined') {
      localStorage.setItem(PRICE_ALERTS_KEY, JSON.stringify(updated));
    }
    return updated;
  }

  static deletePriceAlert(id: string): PriceAlert[] {
    const current = this.getPriceAlerts();
    const updated = current.filter((a) => a.id !== id);
    if (typeof window !== 'undefined') {
      localStorage.setItem(PRICE_ALERTS_KEY, JSON.stringify(updated));
    }
    return updated;
  }
}
