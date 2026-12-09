import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  getFirestore,
  type Firestore,
  Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseApp, getFirebaseAuth } from './firebaseClient';

let cachedFirestoreDb: Firestore | null = null;
function getFirebaseFirestore(): Firestore | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!cachedFirestoreDb) {
    cachedFirestoreDb = getFirestore(app);
  }
  return cachedFirestoreDb;
}

export type FirestoreCollectionName =
  | 'users'
  | 'userProfiles'
  | 'userPreferences'
  | 'watchlists'
  | 'priceAlerts'
  | 'portfolios'
  | 'academyProgress'
  | 'bookmarks'
  | 'notifications';

export interface WatchlistDoc {
  id: string;
  uid: string;
  symbol: string;
  name: string;
  nameAr?: string;
  category?: string;
  countrySlug?: string;
  notes?: string;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface FirestorePriceAlertDoc {
  id: string;
  uid: string;
  symbol: string;
  assetName?: string;
  countrySlug?: string;
  karat?: string;
  condition: 'above' | 'below';
  targetPrice: number;
  currency?: string;
  channels: string[];
  active: boolean;
  triggered: boolean;
  triggeredAt?: number | null;
  lastNotifiedAt?: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface PortfolioDoc {
  id: string;
  uid: string;
  title: string;
  type?: string;
  metal?: string;
  karat?: string;
  weightGrams: number;
  buyPrice: number;
  currency?: string;
  countrySlug?: string;
  acquiredAt?: number | string | null;
  notes?: string;
  isVirtual: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AcademyProgressDoc {
  id: string;
  uid: string;
  articleSlug: string;
  category?: string;
  trackId?: string;
  completed: boolean;
  quizScore: number;
  quizTotal: number;
  lastVisitedAt?: number;
  completedAt?: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface BookmarkDoc {
  id: string;
  uid: string;
  itemType: 'article' | 'news' | 'country' | 'tool' | 'asset';
  itemId: string;
  title: string;
  titleAr?: string;
  url?: string;
  category?: string;
  createdAt: number;
  updatedAt: number;
}

export interface NotificationDoc {
  id: string;
  uid: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  symbol?: string;
  countrySlug?: string;
  actionUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export interface UserPreferencesDoc {
  uid: string;
  language?: string;
  currency?: string;
  defaultCountry?: string;
  theme?: string;
  notificationsEnabled?: boolean;
  emailAlertsEnabled?: boolean;
  pushAlertsEnabled?: boolean;
  updatedAt: number;
}

const CACHE_TTL_MS = 30_000;
const queryCache = new Map<string, { data: any; expiresAt: number }>();
const inflightQueries = new Map<string, Promise<any>>();
let firestoreBackoffUntil = 0;

function clipStr(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function toSafeUrl(value: unknown, maxLen: number): string {
  const s = clipStr(value, maxLen);
  if (!s) return '';
  if (s.startsWith('https://') || s.startsWith('http://') || (s.startsWith('/') && !s.startsWith('//'))) {
    return s;
  }
  return '';
}

function canUseFirestore(): boolean {
  if (Date.now() < firestoreBackoffUntil) return false;
  const db = getFirebaseFirestore();
  const auth = getFirebaseAuth();
  return Boolean(db && auth?.currentUser?.uid);
}

function getActiveUid(): string | null {
  return getFirebaseAuth()?.currentUser?.uid || null;
}

function markFirestoreIssue(err: any) {
  const code = String(err?.code || err?.message || '');
  if (
    code.includes('permission-denied') ||
    code.includes('unavailable') ||
    code.includes('not-found') ||
    code.includes('403')
  ) {
    firestoreBackoffUntil = Date.now() + 60_000;
  }
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal(key: string, value: any): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function invalidateCache(colName: FirestoreCollectionName, uid: string): void {
  queryCache.delete(`${colName}:${uid}`);
}

export const firestoreDataService = {
  getCurrentUid(): string | null {
    return getActiveUid();
  },

  async syncCoreUser(payload: {
    email?: string;
    displayName?: string;
    username?: string;
    phoneNumber?: string;
    photoURL?: string;
    authProvider?: string;
    preferredLanguage?: string;
    preferredCurrency?: string;
    defaultCountry?: string;
  }): Promise<void> {
    const uid = getActiveUid();
    const db = getFirebaseFirestore();
    if (!uid || !db || !canUseFirestore()) return;

    const now = Date.now();
    const ref = doc(db, 'users', uid);
    try {
      const existing = await getDoc(ref);
      const createdAt = existing.exists() && existing.data()?.createdAt ? existing.data().createdAt : now;
      const tokenEmail = getFirebaseAuth()?.currentUser?.email || payload.email || '';
      const docPayload = {
        uid,
        email: clipStr(tokenEmail, 150) || null,
        displayName: clipStr(payload.displayName, 200) || null,
        username: clipStr(payload.username, 200) || null,
        phoneNumber: clipStr(payload.phoneNumber, 200) || null,
        photoURL: toSafeUrl(payload.photoURL, 200),
        authProvider: clipStr(payload.authProvider || 'firebase', 200),
        preferredLanguage: clipStr(payload.preferredLanguage || 'ar', 200),
        preferredCurrency: clipStr(payload.preferredCurrency || 'USD', 200),
        defaultCountry: clipStr(payload.defaultCountry || 'egypt', 200),
        createdAt,
        updatedAt: now,
      };
      await setDoc(ref, docPayload, { merge: false });
      invalidateCache('users', uid);
    } catch (err) {
      markFirestoreIssue(err);
    }
  },

  async saveUserProfile(payload: {
    fullName?: string;
    username?: string;
    email?: string;
    phone?: string;
    country?: string;
    currency?: string;
    language?: string;
    avatarUrl?: string;
    bio?: string;
  }): Promise<void> {
    const uid = getActiveUid();
    const localKey = `goldprice_profile_cache_${uid || 'anon'}`;
    const now = Date.now();
    const existingLocal = readLocal<any>(localKey, null);
    const localDoc = {
      uid: uid || 'anon',
      fullName: clipStr(payload.fullName, 150),
      username: clipStr(payload.username, 150),
      email: clipStr(payload.email, 150),
      phone: clipStr(payload.phone, 150),
      country: clipStr(payload.country, 150),
      currency: clipStr(payload.currency, 150),
      language: clipStr(payload.language || 'ar', 150),
      avatarUrl: toSafeUrl(payload.avatarUrl, 500),
      bio: clipStr(payload.bio, 500),
      createdAt: existingLocal?.createdAt || now,
      updatedAt: now,
    };
    writeLocal(localKey, localDoc);

    const db = getFirebaseFirestore();
    if (!uid || !db || !canUseFirestore()) return;

    try {
      const ref = doc(db, 'userProfiles', uid);
      const snap = await getDoc(ref);
      const createdAt = snap.exists() && snap.data()?.createdAt ? snap.data().createdAt : now;
      await setDoc(ref, { ...localDoc, uid, createdAt }, { merge: false });
      invalidateCache('userProfiles', uid);
    } catch (err) {
      markFirestoreIssue(err);
    }
  },

  async saveUserPreferences(prefs: Omit<UserPreferencesDoc, 'uid' | 'updatedAt'>): Promise<UserPreferencesDoc> {
    const uid = getActiveUid();
    const now = Date.now();
    const localKey = `goldprice_prefs_${uid || 'guest'}`;
    const normalized: UserPreferencesDoc = {
      uid: uid || 'guest',
      language: clipStr(prefs.language || 'ar', 32),
      currency: clipStr(prefs.currency || 'USD', 32),
      defaultCountry: clipStr(prefs.defaultCountry || 'egypt', 32),
      theme: clipStr(prefs.theme || 'navy-gold', 32),
      notificationsEnabled: prefs.notificationsEnabled ?? true,
      emailAlertsEnabled: prefs.emailAlertsEnabled ?? true,
      pushAlertsEnabled: prefs.pushAlertsEnabled ?? false,
      updatedAt: now,
    };
    writeLocal(localKey, normalized);

    const db = getFirebaseFirestore();
    if (uid && db && canUseFirestore()) {
      try {
        await setDoc(doc(db, 'userPreferences', uid), normalized, { merge: false });
        invalidateCache('userPreferences', uid);
      } catch (err) {
        markFirestoreIssue(err);
      }
    }
    return normalized;
  },

  async listOwnedCollection<T extends { id: string }>(
    colName: Exclude<FirestoreCollectionName, 'users' | 'userProfiles' | 'userPreferences'>,
    localStorageKey: string,
    maxItems = 100
  ): Promise<T[]> {
    const uid = getActiveUid();
    const localItems = readLocal<T[]>(localStorageKey, []);
    if (!uid || !canUseFirestore()) {
      return localItems;
    }

    const cacheKey = `${colName}:${uid}`;
    const cached = queryCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T[];
    }

    const inflight = inflightQueries.get(cacheKey);
    if (inflight) {
      return inflight as Promise<T[]>;
    }

    const db = getFirebaseFirestore()!;
    const reqPromise = (async (): Promise<T[]> => {
      try {
        let snap;
        try {
          const orderField = colName === 'academyProgress' ? 'updatedAt' : 'createdAt';
          const q = query(
            collection(db, colName),
            where('uid', '==', uid),
            orderBy(orderField, 'desc'),
            limit(maxItems)
          );
          snap = await getDocs(q);
        } catch {
          // Fallback query without composite index while indexes build
          const qFallback = query(collection(db, colName), where('uid', '==', uid), limit(maxItems));
          snap = await getDocs(qFallback);
        }
        const docs = snap.docs.map((d) => ({ ...d.data(), id: d.id }) as T);
        queryCache.set(cacheKey, { data: docs, expiresAt: Date.now() + CACHE_TTL_MS });
        writeLocal(localStorageKey, docs);
        return docs;
      } catch (err) {
        markFirestoreIssue(err);
        return localItems;
      } finally {
        inflightQueries.delete(cacheKey);
      }
    })();

    inflightQueries.set(cacheKey, reqPromise);
    return reqPromise;
  },

  async upsertWatchlistItem(
    item: Omit<WatchlistDoc, 'uid' | 'createdAt' | 'updatedAt'> & { createdAt?: number }
  ): Promise<WatchlistDoc> {
    const uid = getActiveUid();
    const now = Date.now();
    const docId = item.id || `wl_${now}_${Math.random().toString(36).slice(2, 7)}`;
    const normalized: WatchlistDoc = {
      id: docId,
      uid: uid || 'guest',
      symbol: clipStr(item.symbol, 100),
      name: clipStr(item.name || item.symbol, 100),
      nameAr: clipStr(item.nameAr || item.name || item.symbol, 100),
      category: clipStr(item.category || 'metals', 100),
      countrySlug: clipStr(item.countrySlug || '', 100),
      notes: clipStr(item.notes || '', 300),
      pinned: Boolean(item.pinned),
      createdAt: item.createdAt || now,
      updatedAt: now,
    };

    const localKey = 'goldprice_watchlist_v1';
    const current = readLocal<WatchlistDoc[]>(localKey, []);
    const next = [normalized, ...current.filter((x) => x.id !== normalized.id)];
    writeLocal(localKey, next);

    const db = getFirebaseFirestore();
    if (uid && db && canUseFirestore()) {
      try {
        const { id: _id, ...ruleSafePayload } = normalized;
        await setDoc(doc(db, 'watchlists', docId), { ...ruleSafePayload, uid }, { merge: false });
        invalidateCache('watchlists', uid);
      } catch (err) {
        markFirestoreIssue(err);
      }
    }
    return normalized;
  },

  async deleteOwnedDoc(
    colName: Exclude<FirestoreCollectionName, 'users' | 'userProfiles' | 'userPreferences'>,
    docId: string,
    localStorageKey: string
  ): Promise<void> {
    const current = readLocal<Array<{ id: string }>>(localStorageKey, []);
    writeLocal(
      localStorageKey,
      current.filter((x) => x.id !== docId)
    );

    const uid = getActiveUid();
    const db = getFirebaseFirestore();
    if (!uid || !db || !canUseFirestore()) return;

    try {
      await deleteDoc(doc(db, colName, docId));
      invalidateCache(colName, uid);
    } catch (err) {
      markFirestoreIssue(err);
    }
  },

  async upsertPriceAlert(
    alert: Omit<FirestorePriceAlertDoc, 'uid' | 'createdAt' | 'updatedAt'> & { createdAt?: number }
  ): Promise<FirestorePriceAlertDoc> {
    const uid = getActiveUid();
    const now = Date.now();
    const docId = alert.id || `al_${now}_${Math.random().toString(36).slice(2, 7)}`;
    const normalized: FirestorePriceAlertDoc = {
      id: docId,
      uid: uid || 'guest',
      symbol: clipStr(alert.symbol, 100),
      assetName: clipStr(alert.assetName || alert.symbol, 100),
      countrySlug: clipStr(alert.countrySlug || '', 100),
      karat: clipStr(alert.karat || '', 100),
      condition: alert.condition === 'below' ? 'below' : 'above',
      targetPrice: Math.max(0.0001, Math.min(999999999, Number(alert.targetPrice) || 1)),
      currency: clipStr(alert.currency || 'USD', 100),
      channels: (alert.channels || ['in-app']).slice(0, 4).map((c) => clipStr(c, 32)).filter(Boolean),
      active: Boolean(alert.active),
      triggered: Boolean(alert.triggered),
      triggeredAt: alert.triggeredAt ?? null,
      lastNotifiedAt: alert.lastNotifiedAt ?? null,
      createdAt: alert.createdAt || now,
      updatedAt: now,
    };

    const localKey = 'goldpulse_price_alerts_v1';
    const current = readLocal<any[]>(localKey, []);
    const next = [normalized, ...current.filter((x) => x.id !== normalized.id)];
    writeLocal(localKey, next);

    const db = getFirebaseFirestore();
    if (uid && db && canUseFirestore()) {
      try {
        const { id: _id, ...ruleSafePayload } = normalized;
        await setDoc(doc(db, 'priceAlerts', docId), { ...ruleSafePayload, uid }, { merge: false });
        invalidateCache('priceAlerts', uid);
      } catch (err) {
        markFirestoreIssue(err);
      }
    }
    return normalized;
  },

  async upsertPortfolioItem(
    item: Omit<PortfolioDoc, 'uid' | 'createdAt' | 'updatedAt'> & { createdAt?: number }
  ): Promise<PortfolioDoc> {
    const uid = getActiveUid();
    const now = Date.now();
    const docId = item.id || `pf_${now}_${Math.random().toString(36).slice(2, 7)}`;
    const normalized: PortfolioDoc = {
      id: docId,
      uid: uid || 'guest',
      title: clipStr(item.title, 100),
      type: clipStr(item.type || 'bullion', 100),
      metal: clipStr(item.metal || 'XAU', 100),
      karat: clipStr(item.karat || '24K', 100),
      weightGrams: Math.max(0.001, Math.min(10000000, Number(item.weightGrams) || 1)),
      buyPrice: Math.max(0, Math.min(1000000000, Number(item.buyPrice) || 0)),
      currency: clipStr(item.currency || 'USD', 100),
      countrySlug: clipStr(item.countrySlug || 'egypt', 100),
      acquiredAt: item.acquiredAt ?? now,
      notes: clipStr(item.notes || '', 500),
      isVirtual: true,
      createdAt: item.createdAt || now,
      updatedAt: now,
    };

    const localKey = 'goldprice_virtual_portfolio_v1';
    const current = readLocal<PortfolioDoc[]>(localKey, []);
    const next = [normalized, ...current.filter((x) => x.id !== normalized.id)];
    writeLocal(localKey, next);

    const db = getFirebaseFirestore();
    if (uid && db && canUseFirestore()) {
      try {
        const { id: _id, ...ruleSafePayload } = normalized;
        await setDoc(doc(db, 'portfolios', docId), { ...ruleSafePayload, uid }, { merge: false });
        invalidateCache('portfolios', uid);
      } catch (err) {
        markFirestoreIssue(err);
      }
    }
    return normalized;
  },

  async saveAcademyProgress(
    progress: Omit<AcademyProgressDoc, 'uid' | 'createdAt' | 'updatedAt'> & { createdAt?: number }
  ): Promise<AcademyProgressDoc> {
    const uid = getActiveUid();
    const now = Date.now();
    const docId = progress.id || `${uid || 'guest'}_${clipStr(progress.articleSlug, 80)}`;
    const normalized: AcademyProgressDoc = {
      id: docId,
      uid: uid || 'guest',
      articleSlug: clipStr(progress.articleSlug, 120),
      category: clipStr(progress.category || 'basics', 120),
      trackId: clipStr(progress.trackId || 'general', 120),
      completed: Boolean(progress.completed),
      quizScore: Math.max(0, Math.min(1000, Number(progress.quizScore) || 0)),
      quizTotal: Math.max(0, Math.min(1000, Number(progress.quizTotal) || 0)),
      lastVisitedAt: progress.lastVisitedAt || now,
      completedAt: progress.completed ? progress.completedAt || now : null,
      createdAt: progress.createdAt || now,
      updatedAt: now,
    };

    const localKey = 'goldprice_academy_progress_v1';
    const current = readLocal<AcademyProgressDoc[]>(localKey, []);
    const next = [normalized, ...current.filter((x) => x.articleSlug !== normalized.articleSlug)];
    writeLocal(localKey, next);

    const db = getFirebaseFirestore();
    if (uid && db && canUseFirestore()) {
      try {
        const { id: _id, ...ruleSafePayload } = normalized;
        await setDoc(doc(db, 'academyProgress', docId), { ...ruleSafePayload, uid }, { merge: false });
        invalidateCache('academyProgress', uid);
      } catch (err) {
        markFirestoreIssue(err);
      }
    }
    return normalized;
  },

  async saveBookmark(
    bookmark: Omit<BookmarkDoc, 'uid' | 'createdAt' | 'updatedAt'> & { createdAt?: number }
  ): Promise<BookmarkDoc> {
    const uid = getActiveUid();
    const now = Date.now();
    const docId = bookmark.id || `bm_${bookmark.itemType}_${clipStr(bookmark.itemId, 80)}`;
    const normalized: BookmarkDoc = {
      id: docId,
      uid: uid || 'guest',
      itemType: bookmark.itemType,
      itemId: clipStr(bookmark.itemId, 250),
      title: clipStr(bookmark.title, 250),
      titleAr: clipStr(bookmark.titleAr || bookmark.title, 250),
      url: toSafeUrl(bookmark.url || '/', 250),
      category: clipStr(bookmark.category || 'general', 250),
      createdAt: bookmark.createdAt || now,
      updatedAt: now,
    };

    const localKey = 'goldprice_bookmarks_v1';
    const current = readLocal<BookmarkDoc[]>(localKey, []);
    const next = [normalized, ...current.filter((x) => x.id !== normalized.id)];
    writeLocal(localKey, next);

    const db = getFirebaseFirestore();
    if (uid && db && canUseFirestore()) {
      try {
        const { id: _id, ...ruleSafePayload } = normalized;
        await setDoc(doc(db, 'bookmarks', docId), { ...ruleSafePayload, uid }, { merge: false });
        invalidateCache('bookmarks', uid);
      } catch (err) {
        markFirestoreIssue(err);
      }
    }
    return normalized;
  },

  async createNotification(
    note: Omit<NotificationDoc, 'uid' | 'createdAt' | 'updatedAt' | 'read'> & { read?: boolean }
  ): Promise<NotificationDoc> {
    const uid = getActiveUid();
    const now = Date.now();
    const docId = note.id || `ntf_${now}_${Math.random().toString(36).slice(2, 7)}`;
    const normalized: NotificationDoc = {
      id: docId,
      uid: uid || 'guest',
      type: clipStr(note.type || 'price-alert', 250),
      title: clipStr(note.title, 160),
      message: clipStr(note.message, 1000),
      read: Boolean(note.read),
      symbol: clipStr(note.symbol || '', 250),
      countrySlug: clipStr(note.countrySlug || '', 250),
      actionUrl: toSafeUrl(note.actionUrl || '/', 250),
      createdAt: now,
      updatedAt: now,
    };

    const localKey = 'goldprice_notifications_v1';
    const current = readLocal<NotificationDoc[]>(localKey, []);
    writeLocal(localKey, [normalized, ...current.slice(0, 99)]);

    const db = getFirebaseFirestore();
    if (uid && db && canUseFirestore()) {
      try {
        const { id: _id, ...ruleSafePayload } = normalized;
        await setDoc(doc(db, 'notifications', docId), { ...ruleSafePayload, uid }, { merge: false });
        invalidateCache('notifications', uid);
      } catch (err) {
        markFirestoreIssue(err);
      }
    }
    return normalized;
  },

  async markNotificationRead(docId: string): Promise<void> {
    const localKey = 'goldprice_notifications_v1';
    const current = readLocal<NotificationDoc[]>(localKey, []);
    const now = Date.now();
    writeLocal(
      localKey,
      current.map((n) => (n.id === docId ? { ...n, read: true, updatedAt: now } : n))
    );

    const uid = getActiveUid();
    const db = getFirebaseFirestore();
    if (!uid || !db || !canUseFirestore()) return;

    try {
      await updateDoc(doc(db, 'notifications', docId), { read: true, updatedAt: now });
      invalidateCache('notifications', uid);
    } catch (err) {
      markFirestoreIssue(err);
    }
  },

  subscribeCollection<T extends { id: string }>(
    colName: Exclude<FirestoreCollectionName, 'users' | 'userProfiles' | 'userPreferences'>,
    onData: (items: T[]) => void,
    maxItems = 50
  ): () => void {
    const uid = getActiveUid();
    const db = getFirebaseFirestore();
    if (!uid || !db || !canUseFirestore()) {
      return () => {};
    }

    let unsub: Unsubscribe | null = null;
    try {
      const q = query(collection(db, colName), where('uid', '==', uid), limit(maxItems));
      unsub = onSnapshot(
        q,
        (snap) => {
          const items = snap.docs.map((d) => ({ ...d.data(), id: d.id }) as T);
          onData(items);
        },
        (err) => {
          markFirestoreIssue(err);
        }
      );
    } catch (err) {
      markFirestoreIssue(err);
    }

    return () => {
      if (unsub) unsub();
    };
  },

  async purgeAllOwnedUserData(explicitUid?: string): Promise<{ deletedDocs: number; clearedCollections: string[] }> {
    const uid = explicitUid || getActiveUid();
    const db = getFirebaseFirestore();
    const clearedCollections: string[] = [];
    let deletedDocs = 0;

    queryCache.clear();

    if (!uid || !db) {
      return { deletedDocs, clearedCollections };
    }

    const directCollections: Array<'users' | 'userProfiles' | 'userPreferences'> = [
      'users',
      'userProfiles',
      'userPreferences',
    ];
    for (const colName of directCollections) {
      try {
        await deleteDoc(doc(db, colName, uid));
        deletedDocs += 1;
        clearedCollections.push(colName);
      } catch (err) {
        markFirestoreIssue(err);
      }
    }

    const ownedCollections: Array<
      Exclude<FirestoreCollectionName, 'users' | 'userProfiles' | 'userPreferences'>
    > = ['watchlists', 'priceAlerts', 'portfolios', 'academyProgress', 'bookmarks', 'notifications'];

    for (const colName of ownedCollections) {
      try {
        const snap = await getDocs(query(collection(db, colName), where('uid', '==', uid), limit(250)));
        if (!snap.empty) {
          for (const d of snap.docs) {
            await deleteDoc(doc(db, colName, d.id));
            deletedDocs += 1;
          }
          clearedCollections.push(colName);
        }
      } catch (err) {
        markFirestoreIssue(err);
      }
    }

    return { deletedDocs, clearedCollections };
  },
};
