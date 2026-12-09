import { authService } from './authService';
import { resolveApiUrl } from './capacitorRuntimeBridge';

export type HoldingType =
  | 'bar'
  | 'coin'
  | 'ring'
  | 'bracelet'
  | 'necklace'
  | 'earring'
  | 'jewelry'
  | 'spot_oz';

export type PortfolioCategory =
  | 'gold_24k_bar'
  | 'gold_21k_coin'
  | 'gold_ring'
  | 'gold_bracelet'
  | 'gold_necklace'
  | 'gold_earring'
  | 'gold_21k_jewelry'
  | 'gold_18k_jewelry'
  | 'silver_bar'
  | 'silver_925_jewelry'
  | 'platinum'
  | 'palladium'
  | 'custom';

export type PortfolioMetal = 'gold' | 'silver' | 'platinum' | 'palladium';

export interface VirtualHolding {
  id: string;
  category?: PortfolioCategory;
  type?: HoldingType;
  metal: PortfolioMetal | 'XAU' | 'XAG' | string;
  karat?: string;
  purity?: number;
  title: string;
  weightGrams: number;
  qtyCount?: number;
  buyPrice: number;
  workmanshipPaid?: number;
  currency?: string;
  countrySlug?: string;
  acquiredAt?: string;
  notes?: string;
  thumbnailDataUrl?: string;
  updatedAt?: string;
}

export interface PortfolioSnapshotPoint {
  date: string;
  totalValueUsd: number;
  totalCostUsd: number;
  updatedAt?: string;
}

export interface PortfolioZakatConfig {
  nisabStandard: 'gold_85g' | 'silver_595g';
  hawlCompleted: boolean;
  hawlStartDate?: string;
  includePersonalJewelry: boolean;
}

export interface PortfolioMutationResult {
  ok: boolean;
  item?: VirtualHolding;
  holdings?: VirtualHolding[];
  persistedToServer: boolean;
  error?: string;
  status?: number;
}

export const PORTFOLIO_CATEGORY_SPECS: Array<{
  id: PortfolioCategory;
  nameAr: string;
  nameEn: string;
  shortAr: string;
  shortEn: string;
  metal: PortfolioMetal;
  type: HoldingType;
  defaultKarat: string;
  defaultPurity: number;
  defaultWeightGrams: number;
}> = [
  { id: 'gold_24k_bar', nameAr: 'سبيكة ذهب عيار 24', nameEn: '24K Gold Bullion Bar', shortAr: 'سبيكة ذهب', shortEn: 'Gold Bar', metal: 'gold', type: 'bar', defaultKarat: '24K', defaultPurity: 1.0, defaultWeightGrams: 10 },
  { id: 'gold_21k_coin', nameAr: 'جنيه / عملة ذهب عيار 21', nameEn: '21K Gold Coin / Pound', shortAr: 'جنيه ذهب', shortEn: 'Gold Coin', metal: 'gold', type: 'coin', defaultKarat: '21K', defaultPurity: 21 / 24, defaultWeightGrams: 8 },
  { id: 'gold_ring', nameAr: 'خاتم ذهب', nameEn: 'Gold Ring', shortAr: 'خاتم ذهب', shortEn: 'Ring', metal: 'gold', type: 'ring', defaultKarat: '21K', defaultPurity: 21 / 24, defaultWeightGrams: 4 },
  { id: 'gold_bracelet', nameAr: 'سوار / غويشة ذهب', nameEn: 'Gold Bracelet / Bangle', shortAr: 'سوار / غويشة', shortEn: 'Bracelet', metal: 'gold', type: 'bracelet', defaultKarat: '21K', defaultPurity: 21 / 24, defaultWeightGrams: 12 },
  { id: 'gold_necklace', nameAr: 'سلسلة / عقد ذهب', nameEn: 'Gold Necklace / Chain', shortAr: 'سلسلة / عقد', shortEn: 'Necklace', metal: 'gold', type: 'necklace', defaultKarat: '21K', defaultPurity: 21 / 24, defaultWeightGrams: 10 },
  { id: 'gold_earring', nameAr: 'حلق / قرط ذهب', nameEn: 'Gold Earrings', shortAr: 'حلق / قرط', shortEn: 'Earrings', metal: 'gold', type: 'earring', defaultKarat: '18K', defaultPurity: 18 / 24, defaultWeightGrams: 3.5 },
  { id: 'gold_21k_jewelry', nameAr: 'مشغولات ذهب عيار 21', nameEn: '21K Gold Jewelry', shortAr: 'مشغولات 21', shortEn: '21K Jewelry', metal: 'gold', type: 'jewelry', defaultKarat: '21K', defaultPurity: 21 / 24, defaultWeightGrams: 10 },
  { id: 'gold_18k_jewelry', nameAr: 'مشغولات ذهب عيار 18', nameEn: '18K Gold Jewelry', shortAr: 'مشغولات 18', shortEn: '18K Jewelry', metal: 'gold', type: 'jewelry', defaultKarat: '18K', defaultPurity: 18 / 24, defaultWeightGrams: 8 },
  { id: 'silver_bar', nameAr: 'سبيكة فضة نقية 999', nameEn: '999 Pure Silver Bar', shortAr: 'سبيكة فضة', shortEn: 'Silver Bar', metal: 'silver', type: 'bar', defaultKarat: '999', defaultPurity: 0.999, defaultWeightGrams: 50 },
  { id: 'silver_925_jewelry', nameAr: 'فضة إسترليني 925', nameEn: '925 Sterling Silver', shortAr: 'فضة 925', shortEn: '925 Silver', metal: 'silver', type: 'jewelry', defaultKarat: '925', defaultPurity: 0.925, defaultWeightGrams: 15 },
  { id: 'platinum', nameAr: 'بلاتين نقي (Platinum)', nameEn: 'Pure Platinum (XPT)', shortAr: 'بلاتين', shortEn: 'Platinum', metal: 'platinum', type: 'bar', defaultKarat: '999', defaultPurity: 0.9995, defaultWeightGrams: 10 },
  { id: 'palladium', nameAr: 'بالاديوم نقي (Palladium)', nameEn: 'Pure Palladium (XPD)', shortAr: 'بالاديوم', shortEn: 'Palladium', metal: 'palladium', type: 'bar', defaultKarat: '999', defaultPurity: 0.9995, defaultWeightGrams: 10 },
  { id: 'custom', nameAr: 'أصل مخصص', nameEn: 'Custom Metal Asset', shortAr: 'مخصص', shortEn: 'Custom', metal: 'gold', type: 'bar', defaultKarat: '22K', defaultPurity: 22 / 24, defaultWeightGrams: 10 },
];

const LEGACY_STORAGE_KEY = 'goldprice_portfolio_v1';
const USER_STORAGE_PREFIX = 'goldprice_portfolio_v2_';
const GUEST_SCOPE_KEY = `${USER_STORAGE_PREFIX}guest`;

const DEFAULT_ZAKAT_CONFIG: PortfolioZakatConfig = {
  nisabStandard: 'gold_85g',
  hawlCompleted: false,
  includePersonalJewelry: false,
};

function getScopeKey(): string {
  const user = authService.getCurrentUser();
  const uid = user?.id && user.id !== 'usr_guest' ? user.id : 'guest';
  return `${USER_STORAGE_PREFIX}${uid}`;
}

export async function compressPortfolioThumbnail(file: File): Promise<string> {
  if (!file || typeof document === 'undefined') {
    throw new Error('Browser canvas unavailable');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image file'));
      el.src = objectUrl;
    });

    const maxDim = 160;
    const ratio = Math.min(maxDim / (img.width || maxDim), maxDim / (img.height || maxDim), 1);
    const targetW = Math.max(1, Math.round((img.width || maxDim) * ratio));
    const targetH = Math.max(1, Math.round((img.height || maxDim) * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable');
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    if (dataUrl.length > 220_000) {
      return canvas.toDataURL('image/jpeg', 0.5);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

class PortfolioService {
  private holdings: VirtualHolding[] = [];
  private snapshots: PortfolioSnapshotPoint[] = [];
  private zakatConfig: PortfolioZakatConfig = { ...DEFAULT_ZAKAT_CONFIG };
  private listeners = new Set<() => void>();
  private lastScopeKey = '';
  private lastSnapshotDateSent = '';
  private loadInFlight: Promise<void> | null = null;
  private isLoadedFromServer = false;

  constructor() {
    this.loadLocal();
    authService.subscribe(() => {
      const nextScope = getScopeKey();
      if (nextScope !== this.lastScopeKey) {
        this.isLoadedFromServer = false;
        this.lastSnapshotDateSent = '';
      }
      this.loadForCurrentUser().catch(() => undefined);
    });
  }

  private isAuthenticatedUser(): boolean {
    const user = authService.getCurrentUser();
    const token = authService.getAuthToken();
    return Boolean(user && user.id && user.id !== 'usr_guest' && token);
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = authService.getAuthToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  }

  private async fetchWithAuthRetry(pathOrUrl: string, init: RequestInit = {}): Promise<Response> {
    const url = resolveApiUrl(pathOrUrl);
    const makeHeaders = () => ({
      ...this.buildHeaders(),
      ...(init.headers as Record<string, string> | undefined),
    });

    let res = await fetch(url, {
      ...init,
      headers: makeHeaders(),
    });

    if (res.status === 401 && typeof (authService as any).trySilentSessionRefresh === 'function') {
      const refreshed = await (authService as any).trySilentSessionRefresh().catch(() => false);
      if (refreshed) {
        res = await fetch(url, {
          ...init,
          headers: makeHeaders(),
        });
      }
    }
    return res;
  }

  private inferCategory(item: Partial<VirtualHolding>): PortfolioCategory {
    if (item.category && PORTFOLIO_CATEGORY_SPECS.some((s) => s.id === item.category)) {
      return item.category;
    }
    const m = String(item.metal || 'gold').toLowerCase();
    const t = String(item.type || 'bar').toLowerCase();
    const k = String(item.karat || '').toUpperCase();
    if (m === 'platinum') return 'platinum';
    if (m === 'palladium') return 'palladium';
    if (m === 'silver' || m === 'xag') return t === 'jewelry' || k === '925' ? 'silver_925_jewelry' : 'silver_bar';
    if (t === 'coin') return 'gold_21k_coin';
    if (t === 'ring') return 'gold_ring';
    if (t === 'bracelet') return 'gold_bracelet';
    if (t === 'necklace') return 'gold_necklace';
    if (t === 'earring') return 'gold_earring';
    if (t === 'jewelry') return k === '18K' ? 'gold_18k_jewelry' : 'gold_21k_jewelry';
    if (k === '22K' || k === '14K') return 'custom';
    return 'gold_24k_bar';
  }

  private normalizeItem(raw: any): VirtualHolding {
    const metalStr = String(raw?.metal || 'gold').toLowerCase();
    const normalizedMetal: PortfolioMetal =
      metalStr === 'silver' || metalStr === 'xag'
        ? 'silver'
        : metalStr === 'platinum'
          ? 'platinum'
          : metalStr === 'palladium'
            ? 'palladium'
            : 'gold';

    const category = this.inferCategory({ ...raw, metal: normalizedMetal });
    const spec = PORTFOLIO_CATEGORY_SPECS.find((s) => s.id === category) || PORTFOLIO_CATEGORY_SPECS[0];

    return {
      ...raw,
      id: raw?.id || `hold_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      category,
      type: raw?.type || spec.type,
      metal: normalizedMetal,
      karat: raw?.karat || spec.defaultKarat,
      purity: typeof raw?.purity === 'number' && raw.purity > 0 ? raw.purity : spec.defaultPurity,
      title: String(raw?.title || spec.nameEn),
      weightGrams: Number(raw?.weightGrams) || 0,
      qtyCount: Math.max(1, Number(raw?.qtyCount) || 1),
      buyPrice: Math.max(0, Number(raw?.buyPrice) || 0),
      workmanshipPaid: Math.max(0, Number(raw?.workmanshipPaid) || 0),
      currency: String(raw?.currency || 'USD').toUpperCase(),
      acquiredAt: raw?.acquiredAt || new Date().toISOString().slice(0, 10),
      notes: raw?.notes || '',
      thumbnailDataUrl: raw?.thumbnailDataUrl,
    };
  }

  private readGuestLocalHoldings(): VirtualHolding[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(GUEST_SCOPE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.holdings) ? parsed.holdings : [];
      return arr.map((h: any) => this.normalizeItem(h)).filter((h: VirtualHolding) => h.weightGrams > 0);
    } catch {
      return [];
    }
  }

  private clearGuestLocalHoldings(): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem(GUEST_SCOPE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  private loadLocal() {
    if (typeof window === 'undefined') return;
    const scopeKey = getScopeKey();
    this.lastScopeKey = scopeKey;
    try {
      let raw = localStorage.getItem(scopeKey);
      if (!raw && scopeKey === GUEST_SCOPE_KEY) {
        raw = localStorage.getItem(LEGACY_STORAGE_KEY);
      }
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.holdings = parsed.map((h) => this.normalizeItem(h));
        } else if (parsed && typeof parsed === 'object') {
          this.holdings = Array.isArray(parsed.holdings) ? parsed.holdings.map((h: any) => this.normalizeItem(h)) : [];
          this.snapshots = Array.isArray(parsed.snapshots) ? parsed.snapshots : [];
          this.zakatConfig = parsed.zakatConfig ? { ...DEFAULT_ZAKAT_CONFIG, ...parsed.zakatConfig } : { ...DEFAULT_ZAKAT_CONFIG };
        }
      } else {
        this.holdings = [];
        this.snapshots = [];
        this.zakatConfig = { ...DEFAULT_ZAKAT_CONFIG };
      }
    } catch {
      this.holdings = [];
      this.snapshots = [];
    }
  }

  private saveLocal() {
    if (typeof window === 'undefined') return;
    const scopeKey = getScopeKey();
    this.lastScopeKey = scopeKey;
    try {
      localStorage.setItem(
        scopeKey,
        JSON.stringify({
          holdings: this.holdings,
          snapshots: this.snapshots,
          zakatConfig: this.zakatConfig,
        })
      );
    } catch {
      // ignore quota exceeded
    }
  }

  public clearAccountLocalCache(userId?: string): void {
    if (typeof window !== 'undefined') {
      try {
        if (userId && userId !== 'usr_guest') {
          localStorage.removeItem(`${USER_STORAGE_PREFIX}${userId}`);
        }
        // Clear any stale user portfolio caches except guest
        const toRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i += 1) {
          const k = localStorage.key(i);
          if (k && k.startsWith(USER_STORAGE_PREFIX) && k !== GUEST_SCOPE_KEY) {
            toRemove.push(k);
          }
        }
        toRemove.forEach((k) => localStorage.removeItem(k));
      } catch {
        // ignore
      }
    }
    this.holdings = [];
    this.snapshots = [];
    this.zakatConfig = { ...DEFAULT_ZAKAT_CONFIG };
    this.isLoadedFromServer = false;
    this.lastSnapshotDateSent = '';
    this.lastScopeKey = getScopeKey();
    this.notify();
  }

  private notify() {
    this.listeners.forEach((cb) => {
      try {
        cb();
      } catch {
        // ignore
      }
    });
  }

  subscribe(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  getHoldings(): VirtualHolding[] {
    if (getScopeKey() !== this.lastScopeKey) {
      this.loadLocal();
    }
    return [...this.holdings];
  }

  getSnapshots(): PortfolioSnapshotPoint[] {
    return [...this.snapshots];
  }

  getZakatConfig(): PortfolioZakatConfig {
    return { ...this.zakatConfig };
  }

  async loadForCurrentUser(): Promise<void> {
    if (this.loadInFlight) {
      return this.loadInFlight;
    }
    this.loadInFlight = this._loadForCurrentUserInternal().finally(() => {
      this.loadInFlight = null;
    });
    return this.loadInFlight;
  }

  private async _loadForCurrentUserInternal(): Promise<void> {
    this.loadLocal();
    if (!this.isAuthenticatedUser()) {
      this.notify();
      return;
    }

    try {
      // 1. Check if guest added items before signing in and merge safely without wiping server items
      const guestItems = this.readGuestLocalHoldings();
      if (guestItems.length > 0) {
        const mergeRes = await this.fetchWithAuthRetry('/api/portfolio/merge-guest', {
          method: 'POST',
          body: JSON.stringify({ holdings: guestItems }),
        });
        if (mergeRes.ok) {
          const mergeData = await mergeRes.json();
          this.clearGuestLocalHoldings();
          if (Array.isArray(mergeData?.holdings)) {
            this.holdings = mergeData.holdings.map((h: any) => this.normalizeItem(h));
          }
          if (mergeData?.zakatConfig) {
            this.zakatConfig = { ...DEFAULT_ZAKAT_CONFIG, ...mergeData.zakatConfig };
          }
          this.isLoadedFromServer = true;
          this.saveLocal();
          this.notify();
        }
      }

      // 2. Fetch authoritative server portfolio state
      const res = await this.fetchWithAuthRetry('/api/portfolio', {
        method: 'GET',
      });
      if (res.ok) {
        const data = await res.json();
        const serverHoldings = Array.isArray(data?.holdings)
          ? data.holdings.map((h: any) => this.normalizeItem(h))
          : [];
        this.holdings = serverHoldings;
        if (Array.isArray(data?.snapshots)) {
          this.snapshots = data.snapshots;
        }
        if (data?.zakatConfig) {
          this.zakatConfig = { ...DEFAULT_ZAKAT_CONFIG, ...data.zakatConfig };
        }
        this.isLoadedFromServer = true;
        this.saveLocal();
        this.notify();
        return;
      }
    } catch {
      // Retain local cached read-only view when offline
    }

    this.notify();
  }

  async addHolding(input: Omit<VirtualHolding, 'id'>): Promise<PortfolioMutationResult> {
    const newItem = this.normalizeItem({
      ...input,
      id: `hold_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      acquiredAt: input.acquiredAt || new Date().toISOString().split('T')[0],
      updatedAt: new Date().toISOString(),
    });

    if (this.isAuthenticatedUser()) {
      try {
        const res = await this.fetchWithAuthRetry('/api/portfolio/items', {
          method: 'POST',
          body: JSON.stringify(newItem),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.ok === false) {
          return {
            ok: false,
            persistedToServer: false,
            status: res.status,
            error:
              data?.error ||
              (res.status === 401
                ? 'Your session expired. Please sign in again to save to your wallet.'
                : `Failed to save item (HTTP ${res.status}). Please retry.`),
          };
        }
        const savedItem = data?.item ? this.normalizeItem(data.item) : newItem;
        if (Array.isArray(data?.holdings)) {
          this.holdings = data.holdings.map((h: any) => this.normalizeItem(h));
        } else {
          this.holdings = [savedItem, ...this.holdings.filter((h) => h.id !== savedItem.id)];
        }
        this.isLoadedFromServer = true;
        this.saveLocal();
        this.notify();
        return {
          ok: true,
          item: savedItem,
          holdings: [...this.holdings],
          persistedToServer: true,
          status: res.status,
        };
      } catch (err: any) {
        return {
          ok: false,
          persistedToServer: false,
          error:
            err?.message && !String(err.message).toLowerCase().includes('failed to fetch')
              ? String(err.message)
              : 'Network error while saving to your Gold Wallet. Please check your connection and try again.',
        };
      }
    }

    // Guest mode (not signed in): store locally under guest scope and auto-merge on sign-in
    this.holdings = [newItem, ...this.holdings];
    this.saveLocal();
    this.notify();
    return {
      ok: true,
      item: newItem,
      holdings: [...this.holdings],
      persistedToServer: false,
    };
  }

  async updateHolding(id: string, patch: Partial<VirtualHolding>): Promise<PortfolioMutationResult> {
    const idx = this.holdings.findIndex((h) => h.id === id);
    if (idx === -1) {
      return { ok: false, persistedToServer: false, error: 'Item not found in wallet.' };
    }
    const updated = this.normalizeItem({
      ...this.holdings[idx],
      ...patch,
      id,
      updatedAt: new Date().toISOString(),
    });

    if (this.isAuthenticatedUser()) {
      try {
        const res = await this.fetchWithAuthRetry(`/api/portfolio/items/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(updated),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.ok === false) {
          return {
            ok: false,
            persistedToServer: false,
            status: res.status,
            error: data?.error || `Failed to update item (HTTP ${res.status}).`,
          };
        }
        const savedItem = data?.item ? this.normalizeItem(data.item) : updated;
        if (Array.isArray(data?.holdings)) {
          this.holdings = data.holdings.map((h: any) => this.normalizeItem(h));
        } else {
          this.holdings[idx] = savedItem;
        }
        this.saveLocal();
        this.notify();
        return {
          ok: true,
          item: savedItem,
          holdings: [...this.holdings],
          persistedToServer: true,
          status: res.status,
        };
      } catch {
        return {
          ok: false,
          persistedToServer: false,
          error: 'Network error while updating item. Please try again.',
        };
      }
    }

    this.holdings[idx] = updated;
    this.saveLocal();
    this.notify();
    return { ok: true, item: updated, holdings: [...this.holdings], persistedToServer: false };
  }

  async removeHolding(id: string): Promise<PortfolioMutationResult> {
    if (this.isAuthenticatedUser()) {
      try {
        const res = await this.fetchWithAuthRetry(`/api/portfolio/items/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.ok === false) {
          return {
            ok: false,
            persistedToServer: false,
            status: res.status,
            error: data?.error || `Failed to delete item (HTTP ${res.status}).`,
          };
        }
        if (Array.isArray(data?.holdings)) {
          this.holdings = data.holdings.map((h: any) => this.normalizeItem(h));
        } else {
          this.holdings = this.holdings.filter((h) => h.id !== id);
        }
        this.saveLocal();
        this.notify();
        return { ok: true, holdings: [...this.holdings], persistedToServer: true, status: res.status };
      } catch {
        return {
          ok: false,
          persistedToServer: false,
          error: 'Network error while deleting item. Please try again.',
        };
      }
    }

    this.holdings = this.holdings.filter((h) => h.id !== id);
    this.saveLocal();
    this.notify();
    return { ok: true, holdings: [...this.holdings], persistedToServer: false };
  }

  async updateZakatConfig(patch: Partial<PortfolioZakatConfig>): Promise<{ ok: boolean; error?: string }> {
    const nextConfig = { ...this.zakatConfig, ...patch };
    this.zakatConfig = nextConfig;
    this.saveLocal();
    this.notify();

    if (this.isAuthenticatedUser()) {
      try {
        // Dedicated PATCH /api/portfolio/zakat — NEVER touches or overwrites holdings!
        const res = await this.fetchWithAuthRetry('/api/portfolio/zakat', {
          method: 'PATCH',
          body: JSON.stringify({ zakatConfig: nextConfig }),
        });
        if (!res.ok) {
          return { ok: false, error: `HTTP ${res.status}` };
        }
        const data = await res.json().catch(() => ({}));
        if (data?.zakatConfig) {
          this.zakatConfig = { ...DEFAULT_ZAKAT_CONFIG, ...data.zakatConfig };
          this.saveLocal();
          this.notify();
        }
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error' };
      }
    }
    return { ok: true };
  }

  async recordDailySnapshot(totalValueUsd: number, totalCostUsd: number) {
    if (!Number.isFinite(totalValueUsd) || totalValueUsd < 0) return;
    if (this.isAuthenticatedUser() && !this.isLoadedFromServer) return;
    const today = new Date().toISOString().slice(0, 10);
    if (this.lastSnapshotDateSent === `${today}:${totalValueUsd.toFixed(2)}`) return;
    this.lastSnapshotDateSent = `${today}:${totalValueUsd.toFixed(2)}`;

    const point: PortfolioSnapshotPoint = {
      date: today,
      totalValueUsd: Number(totalValueUsd.toFixed(2)),
      totalCostUsd: Number(totalCostUsd.toFixed(2)),
      updatedAt: new Date().toISOString(),
    };
    const idx = this.snapshots.findIndex((s) => s.date === today);
    if (idx >= 0) {
      this.snapshots[idx] = point;
    } else {
      this.snapshots.push(point);
    }
    this.snapshots.sort((a, b) => a.date.localeCompare(b.date));
    this.saveLocal();

    if (this.isAuthenticatedUser()) {
      try {
        await this.fetchWithAuthRetry('/api/portfolio/snapshot', {
          method: 'POST',
          body: JSON.stringify(point),
        });
      } catch {
        // tolerate offline for snapshots
      }
    }
  }

  exportPortfolioToCsv(currency = 'USD', items?: VirtualHolding[]): void {
    const rows = items && items.length > 0 ? items : this.getHoldings();
    if (!rows.length || typeof window === 'undefined') return;

    const headers = [
      'ID',
      'Asset Name / اسم الأصل',
      'Category / الفئة',
      'Metal / المعدن',
      'Karat / العيار',
      'Weight Grams / الوزن (جم)',
      'Qty / الكمية',
      'Buy Price / سعر الشراء',
      'Workmanship / المصنعية',
      'Currency / العملة',
      'Purchase Date / تاريخ الشراء',
      'Notes / ملاحظات',
    ];

    const escapeCsv = (val: unknown) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const csvLines = [
      headers.map(escapeCsv).join(','),
      ...rows.map((row) =>
        [
          escapeCsv(row.id),
          escapeCsv(row.title),
          escapeCsv(row.category || row.type || 'gold_24k_bar'),
          escapeCsv(row.metal || 'gold'),
          escapeCsv(row.karat || '24K'),
          escapeCsv(row.weightGrams),
          escapeCsv(row.qtyCount ?? 1),
          escapeCsv(row.buyPrice),
          escapeCsv(row.workmanshipPaid ?? 0),
          escapeCsv(row.currency || currency),
          escapeCsv(row.acquiredAt ? String(row.acquiredAt).slice(0, 10) : ''),
          escapeCsv(row.notes || ''),
        ].join(',')
      ),
    ];

    const csvContent = '\uFEFF' + csvLines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const dateStr = new Date().toISOString().split('T')[0];
    link.setAttribute('download', `goldprice_portfolio_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}

export const portfolioService = new PortfolioService();
