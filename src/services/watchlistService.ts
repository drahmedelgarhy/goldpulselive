import { firebaseAuthService } from './firebaseAuthService';
import { firestoreDataService, WatchlistDoc } from './firestoreDataService';
import { getFirebaseAuth } from './firebaseClient';
import { authService } from './authService';
import { resolveApiUrl } from './capacitorRuntimeBridge';

export interface WatchlistItem extends WatchlistDoc {
  karat?: string;
}

const STORAGE_KEY = 'goldprice_watchlist_v1';

const DEFAULT_STARTER_ITEMS: WatchlistItem[] = [
  {
    id: 'wl_default_xauusd',
    uid: 'guest',
    symbol: 'XAU/USD',
    name: 'Gold Spot',
    nameAr: 'الذهب العالمي (Gold Spot)',
    category: 'metals',
    countrySlug: '',
    notes: '',
    pinned: true,
    createdAt: 1731600000000,
    updatedAt: 1731600000000,
  },
  {
    id: 'wl_default_xagusd',
    uid: 'guest',
    symbol: 'XAG/USD',
    name: 'Silver Spot',
    nameAr: 'الفضة الفورية (Silver Spot)',
    category: 'metals',
    countrySlug: '',
    notes: '',
    pinned: false,
    createdAt: 1731600001000,
    updatedAt: 1731600001000,
  },
  {
    id: 'wl_default_egypt_21k',
    uid: 'guest',
    symbol: 'GOLD-EGYPT-21K',
    name: 'Egypt Gold 21K',
    nameAr: 'ذهب مصر عيار 21',
    category: 'local-gold',
    countrySlug: 'egypt',
    karat: '21K',
    notes: '',
    pinned: true,
    createdAt: 1731600002000,
    updatedAt: 1731600002000,
  },
  {
    id: 'wl_default_btcusd',
    uid: 'guest',
    symbol: 'BTC/USD',
    name: 'Bitcoin',
    nameAr: 'البيتكوين (Bitcoin)',
    category: 'crypto',
    countrySlug: '',
    notes: '',
    pinned: false,
    createdAt: 1731600003000,
    updatedAt: 1731600003000,
  },
];

function getDedupeKey(item: { id?: string; symbol: string; countrySlug?: string; karat?: string }): string {
  const normSym = (item.symbol || '').trim().toUpperCase();
  const normCountry = (item.countrySlug || '').trim().toLowerCase();
  const normKarat = (item.karat || '').trim().toUpperCase();
  return `${normSym}::${normCountry}::${normKarat}`;
}

function extractKaratFromDoc(doc: WatchlistDoc): string | undefined {
  if ((doc as any).karat) {
    return (doc as any).karat;
  }
  const match = doc.symbol.match(/(?:GOLD-[A-Z]+-)?(\d+K)/i);
  if (match) {
    return match[1].toUpperCase();
  }
  const matchAr = (doc.nameAr || '').match(/عيار\s*(\d+)/);
  if (matchAr) {
    return `${matchAr[1]}K`;
  }
  return undefined;
}

export class WatchlistService {
  private listeners = new Set<(items: WatchlistItem[]) => void>();
  private memoryCache: WatchlistItem[] | null = null;
  private isSyncing = false;
  private authListenerInitialized = false;

  constructor() {
    this.initAuthListener();
  }

  private initAuthListener() {
    if (typeof window === 'undefined' || this.authListenerInitialized) return;
    try {
      if (!firebaseAuthService.isAvailable()) return;
      this.authListenerInitialized = true;
      firebaseAuthService.subscribeAuthState(async (user) => {
        if (user?.uid) {
          await this.forceGuestMerge();
        }
      });
    } catch {
      // Gracefully ignore Firebase Auth listener init failures
    }
  }

  public subscribe(listener: (items: WatchlistItem[]) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    const current = this.getItems();
    this.listeners.forEach((listener) => {
      try {
        listener(current);
      } catch {
        // Ignore listener exceptions
      }
    });
  }

  private readFromStorage(): WatchlistItem[] {
    if (typeof window === 'undefined') {
      return [...DEFAULT_STARTER_ITEMS];
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === null) {
        // First-time guest initialization
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_STARTER_ITEMS));
        return [...DEFAULT_STARTER_ITEMS];
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => ({
          ...item,
          karat: item.karat || extractKaratFromDoc(item),
        }));
      }
      return [];
    } catch {
      return [...DEFAULT_STARTER_ITEMS];
    }
  }

  private saveToStorage(items: WatchlistItem[], skipServerSync = false) {
    this.memoryCache = items;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      } catch {
        // Storage quota protection
      }
    }
    if (!skipServerSync && authService.isLoggedIn() && authService.getAuthToken()) {
      void fetch(resolveApiUrl('/api/user/watchlist'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify({ items }),
      }).catch(() => undefined);
    }
    this.notify();
  }

  public clearAccountLocalCacheOnLogout(): void {
    this.memoryCache = null;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    this.notify();
  }

  private sortItems(items: WatchlistItem[]): WatchlistItem[] {
    return [...items].sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }

  /**
   * Synchronously reads cached watchlist items.
   * If an authenticated Firebase user exists, triggers background async sync with Firestore.
   */
  public getItems(): WatchlistItem[] {
    if (this.memoryCache === null) {
      this.memoryCache = this.readFromStorage();
    }

    if (!this.authListenerInitialized) {
      this.initAuthListener();
    }

    const uid = getFirebaseAuth()?.currentUser?.uid;
    if (uid && !this.isSyncing) {
      this.loadForCurrentUser().catch(() => {});
    }

    return this.sortItems(this.memoryCache);
  }

  /**
   * Asynchronously loads and reconciles the current authenticated user's watchlist from Firestore.
   */
  public async loadForCurrentUser(): Promise<WatchlistItem[]> {
    const uid = getFirebaseAuth()?.currentUser?.uid;
    const isBackendAuthed = authService.isLoggedIn() && Boolean(authService.getAuthToken());
    if (!uid && !isBackendAuthed) {
      return this.getItems();
    }

    this.isSyncing = true;
    try {
      let serverItems: WatchlistItem[] = [];
      if (isBackendAuthed) {
        try {
          const res = await fetch(resolveApiUrl('/api/user/watchlist'), {
            headers: { ...authService.getAuthHeaders() },
          });
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data?.items)) {
              serverItems = data.items;
            }
          }
        } catch {
          // tolerate offline
        }
      }

      const firestoreDocs = uid
        ? await firestoreDataService
            .listOwnedCollection<WatchlistDoc>('watchlists', STORAGE_KEY, 100)
            .catch(() => [] as WatchlistDoc[])
        : [];

      const localItems = this.readFromStorage();
      const localMapByDedupe = new Map<string, WatchlistItem>();
      const localMapById = new Map<string, WatchlistItem>();
      for (const item of localItems) {
        localMapByDedupe.set(getDedupeKey(item), item);
        localMapById.set(item.id, item);
      }

      const merged: WatchlistItem[] = [];
      const seenKeys = new Set<string>();

      for (const sItem of serverItems) {
        const dKey = getDedupeKey(sItem);
        if (seenKeys.has(dKey)) continue;
        seenKeys.add(dKey);
        merged.push({
          ...sItem,
          karat: (sItem as any).karat || extractKaratFromDoc(sItem),
        });
      }

      for (const fDoc of firestoreDocs) {
        const dKey = getDedupeKey(fDoc);
        if (seenKeys.has(dKey)) continue;
        seenKeys.add(dKey);
        const matchingLocal = localMapById.get(fDoc.id) || localMapByDedupe.get(dKey);
        const item: WatchlistItem = {
          ...fDoc,
          karat: (fDoc as any).karat || matchingLocal?.karat || extractKaratFromDoc(fDoc),
          notes: fDoc.notes || matchingLocal?.notes || '',
          pinned: fDoc.pinned ?? matchingLocal?.pinned ?? false,
        };
        merged.push(item);
      }

      // Preserve local-only items if server was empty
      if (merged.length === 0) {
        for (const lItem of localItems) {
          const lKey = getDedupeKey(lItem);
          if (!seenKeys.has(lKey) && !merged.some((m) => m.id === lItem.id)) {
            merged.push(lItem);
            seenKeys.add(lKey);
          }
        }
      }

      this.saveToStorage(merged, true);
      return this.sortItems(merged);
    } catch {
      return this.getItems();
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * On Firebase sign-in, merges guest local items into Firestore and refreshes local cache.
   * Deduplicates by id or symbol + countrySlug + karat.
   */
  public async forceGuestMerge(): Promise<WatchlistItem[]> {
    const uid = getFirebaseAuth()?.currentUser?.uid;
    if (!uid) {
      return this.getItems();
    }

    this.isSyncing = true;
    try {
      const guestItems = this.readFromStorage();

      let remoteDocs: WatchlistDoc[] = [];
      try {
        remoteDocs = await firestoreDataService.listOwnedCollection<WatchlistDoc>(
          'watchlists',
          STORAGE_KEY,
          100
        );
      } catch {
        remoteDocs = [];
      }

      const remoteKeys = new Set<string>();
      const remoteIds = new Set<string>();
      remoteDocs.forEach((d) => {
        remoteIds.add(d.id);
        remoteKeys.add(getDedupeKey(d));
      });

      // Upsert guest items not present in Firestore
      for (const item of guestItems) {
        const itemKey = getDedupeKey(item);
        if (!remoteIds.has(item.id) && !remoteKeys.has(itemKey)) {
          try {
            await firestoreDataService.upsertWatchlistItem({
              id: item.id,
              symbol: item.symbol,
              name: item.name,
              nameAr: item.nameAr,
              category: item.category,
              countrySlug: item.countrySlug,
              notes: item.notes,
              pinned: item.pinned,
              createdAt: item.createdAt,
            });
            remoteIds.add(item.id);
            remoteKeys.add(itemKey);
          } catch {
            // Keep local persistence if Firestore rejects or permissions deny
          }
        }
      }

      return await this.loadForCurrentUser();
    } catch {
      return this.getItems();
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Adds an item to the personal watchlist.
   * Transparently persists locally and syncs to Firestore if signed in.
   */
  public async addItem(input: {
    symbol: string;
    name: string;
    nameAr?: string;
    category?: string;
    countrySlug?: string;
    karat?: string;
    notes?: string;
    pinned?: boolean;
  }): Promise<{ item: WatchlistItem; syncedFirestore: boolean }> {
    const current = this.readFromStorage();
    const targetKey = getDedupeKey(input);

    const existing = current.find(
      (x) =>
        getDedupeKey(x) === targetKey ||
        (x.symbol.toUpperCase() === input.symbol.trim().toUpperCase() &&
          (x.countrySlug || '').toLowerCase() === (input.countrySlug || '').trim().toLowerCase() &&
          (x.karat || '').toUpperCase() === (input.karat || '').trim().toUpperCase())
    );

    if (existing) {
      if (input.pinned && !existing.pinned) {
        await this.togglePin(existing.id);
      }
      return { item: existing, syncedFirestore: false };
    }

    const now = Date.now();
    const uid = getFirebaseAuth()?.currentUser?.uid || 'guest';
    const newItem: WatchlistItem = {
      id: `wl_${now}_${Math.random().toString(36).slice(2, 7)}`,
      uid,
      symbol: input.symbol.trim(),
      name: input.name.trim(),
      nameAr: input.nameAr?.trim() || input.name.trim(),
      category: input.category || 'metals',
      countrySlug: input.countrySlug || '',
      karat: input.karat,
      notes: input.notes?.trim() || '',
      pinned: Boolean(input.pinned),
      createdAt: now,
      updatedAt: now,
    };

    const next = [newItem, ...current];
    this.saveToStorage(next);

    let syncedFirestore = false;
    if (uid && uid !== 'guest') {
      try {
        await firestoreDataService.upsertWatchlistItem({
          id: newItem.id,
          symbol: newItem.symbol,
          name: newItem.name,
          nameAr: newItem.nameAr,
          category: newItem.category,
          countrySlug: newItem.countrySlug,
          notes: newItem.notes,
          pinned: newItem.pinned,
          createdAt: newItem.createdAt,
        });
        syncedFirestore = true;
      } catch {
        syncedFirestore = false;
      }
    }

    return { item: newItem, syncedFirestore };
  }

  /**
   * Updates personal notes on a watchlist item.
   */
  public async updateNotes(
    id: string,
    notes: string
  ): Promise<{ item?: WatchlistItem; syncedFirestore: boolean }> {
    const current = this.readFromStorage();
    const index = current.findIndex((x) => x.id === id);
    if (index === -1) {
      return { syncedFirestore: false };
    }

    const updated: WatchlistItem = {
      ...current[index],
      notes: notes.trim(),
      updatedAt: Date.now(),
    };
    current[index] = updated;
    this.saveToStorage(current);

    let syncedFirestore = false;
    const uid = getFirebaseAuth()?.currentUser?.uid;
    if (uid && uid !== 'guest') {
      try {
        await firestoreDataService.upsertWatchlistItem({
          id: updated.id,
          symbol: updated.symbol,
          name: updated.name,
          nameAr: updated.nameAr,
          category: updated.category,
          countrySlug: updated.countrySlug,
          notes: updated.notes,
          pinned: updated.pinned,
          createdAt: updated.createdAt,
        });
        syncedFirestore = true;
      } catch {
        syncedFirestore = false;
      }
    }

    return { item: updated, syncedFirestore };
  }

  /**
   * Toggles the pinned priority of a watchlist item.
   */
  public async togglePin(id: string): Promise<{ item?: WatchlistItem; syncedFirestore: boolean }> {
    const current = this.readFromStorage();
    const index = current.findIndex((x) => x.id === id);
    if (index === -1) {
      return { syncedFirestore: false };
    }

    const updated: WatchlistItem = {
      ...current[index],
      pinned: !current[index].pinned,
      updatedAt: Date.now(),
    };
    current[index] = updated;
    this.saveToStorage(current);

    let syncedFirestore = false;
    const uid = getFirebaseAuth()?.currentUser?.uid;
    if (uid && uid !== 'guest') {
      try {
        await firestoreDataService.upsertWatchlistItem({
          id: updated.id,
          symbol: updated.symbol,
          name: updated.name,
          nameAr: updated.nameAr,
          category: updated.category,
          countrySlug: updated.countrySlug,
          notes: updated.notes,
          pinned: updated.pinned,
          createdAt: updated.createdAt,
        });
        syncedFirestore = true;
      } catch {
        syncedFirestore = false;
      }
    }

    return { item: updated, syncedFirestore };
  }

  /**
   * Removes an item from the watchlist.
   */
  public async removeItem(id: string): Promise<{ success: boolean; syncedFirestore: boolean }> {
    const current = this.readFromStorage();
    const next = current.filter((x) => x.id !== id);
    this.saveToStorage(next);

    let syncedFirestore = false;
    const uid = getFirebaseAuth()?.currentUser?.uid;
    if (uid && uid !== 'guest') {
      try {
        await firestoreDataService.deleteOwnedDoc('watchlists', id, STORAGE_KEY);
        syncedFirestore = true;
      } catch {
        syncedFirestore = false;
      }
    }

    return { success: true, syncedFirestore };
  }
}

export const watchlistService = new WatchlistService();
