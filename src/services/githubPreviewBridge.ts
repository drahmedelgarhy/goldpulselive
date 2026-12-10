import { ALL_COUNTRIES, TROY_OUNCE_GRAMS } from '../data/countriesData';
import { getAppBasePrefix, withBasePath } from '../utils/localeUrl';
import { computeLiveTechnicalSummary, type OhlcvCandle } from '../../server/ai/nativeTechnicalEngine';

const USERS_DB_KEY = 'goldpulse_preview_users_db';
const LOCAL_GOLD_STATE_KEY = 'goldpulse_preview_local_gold_state';
const PORTFOLIO_KEY_PREFIX = 'goldpulse_preview_portfolio_';
const WATCHLIST_KEY_PREFIX = 'goldpulse_preview_watchlist_';
const ALERTS_KEY_PREFIX = 'goldpulse_preview_alerts_';
const PREFS_KEY_PREFIX = 'goldpulse_preview_prefs_';
const COMMUNITY_POSTS_KEY = 'goldpulse_preview_community_posts_v1';

const DEFAULT_OWNER_EMAIL = 'ahmed.elgarhy10@gmail.com';
const ALL_ADMIN_MODULES = [
  'overview',
  'website_content',
  'page_builder',
  'design_theme',
  'navigation',
  'media_library',
  'cms_articles',
  'automated_newsroom',
  'gold_publishing',
  'seo',
  'translations',
  'users',
  'memberships',
  'payments',
  'affiliate',
  'signals',
  'chart_analyst',
  'market_providers',
  'notifications',
  'app_downloads',
  'ads',
  'analytics',
  'system_config',
  'audit_logs',
  'backup_restore',
  'roles_permissions',
  'al_sagha',
] as const;

interface PreviewStoredUser {
  id: string;
  firebaseUid?: string;
  username: string;
  fullName: string;
  email: string;
  passwordHash?: string;
  role: string;
  membershipPlan: string;
  status: 'active' | 'pending_verification' | 'suspended' | 'banned';
  isEmailVerified: boolean;
  isAdmin: boolean;
  hasAdminAccess: boolean;
  isOwner: boolean;
  authProvider: 'firebase' | 'google' | 'password';
  avatarUrl?: string;
  avatar_url?: string;
  coverUrl?: string;
  cover_url?: string;
  bio?: string;
  phone?: string;
  country?: string;
  city?: string;
  timezone?: string;
  language?: string;
  createdAt: string;
  updatedAt: string;
}

interface LocalGoldBridgeState {
  saghaDollarRateEgp: number | null;
  saghaDollarDeltaEgp: number;
  saghaBuySpread21Egp: number;
  manualOverride: {
    id: string;
    k21Sell: number;
    k21Buy: number;
    k24Sell: number;
    k24Buy: number;
    k18Sell: number;
    k18Buy: number;
    k14Sell: number;
    k14Buy: number;
    sourceLabelAr: string;
    reason: string;
    expiresAt: string;
    createdBy: string;
    createdAt: string;
  } | null;
  history: Array<{
    id?: string;
    at: string;
    recordedAt?: string;
    mode?: string;
    sourceLabelAr?: string;
    saghaDollarDeltaEgp: number;
    saghaBuySpread21Egp: number;
    k21Sell: number;
    k21Buy?: number;
    k24Sell: number;
    globalK24Egp?: number;
    gap24Egp?: number;
    gapPercent?: number;
    saghaUsdEgp?: number | null;
    anomalyRejected?: boolean;
    actor: string;
  }>;
  audit: Array<{
    id: string;
    at: string;
    createdAt?: string;
    actor: string;
    actorEmail?: string;
    action: string;
    details: Record<string, any>;
  }>;
  updatedAt: string;
  updatedBy: string;
}

function isGithubPreviewEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  const host = String(window.location?.hostname || '').toLowerCase();
  const envFlag = String((import.meta as any).env?.VITE_GITHUB_PREVIEW || '').toLowerCase() === 'true';
  return host.endsWith('.github.io') || envFlag;
}

const DEFAULT_OWNER_EMAILS = ['ahmed.elgarhy10@gmail.com', 'drahmedelgarhy@gmail.com'];

function getOwnerAdminEmails(): string[] {
  const fromEnv = String((import.meta as any).env?.VITE_OWNER_ADMIN_EMAIL || '').trim().toLowerCase();
  const envList = fromEnv
    ? fromEnv
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
    : [];
  return Array.from(new Set([...DEFAULT_OWNER_EMAILS, ...envList]));
}

function getOwnerAdminEmail(): string {
  return getOwnerAdminEmails()[0] || DEFAULT_OWNER_EMAIL;
}

function isOwnerOrAdminEmail(email?: string | null): boolean {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return false;
  return getOwnerAdminEmails().includes(clean);
}

function isAdminUserRecord(u?: Partial<PreviewStoredUser> | null): boolean {
  if (!u) return false;
  if (isOwnerOrAdminEmail(u.email)) return true;
  if (u.isOwner || u.isAdmin || u.hasAdminAccess) return true;
  const role = String(u.role || '').toLowerCase().trim();
  return role === 'super admin' || role === 'admin' || role === 'super_admin' || role === 'superadmin';
}

function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64UrlJson(b64u: string): Record<string, any> | null {
  try {
    const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    const text = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function decodeJwtPayload(token?: string | null): Record<string, any> | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;
  return decodeBase64UrlJson(parts[1]);
}

function createPreviewSessionToken(user: PreviewStoredUser): string {
  const header = encodeBase64Url(JSON.stringify({ alg: 'none', typ: 'JWT' }));
  const payload = encodeBase64Url(
    JSON.stringify({
      userId: user.id,
      email: user.email,
      role: user.role,
      membershipPlan: user.membershipPlan || 'Free',
      exp: Math.floor(Date.now() / 1000) + 604800,
    })
  );
  return `${header}.${payload}.preview`;
}

function sanitizeStoredUser(u: PreviewStoredUser): Omit<PreviewStoredUser, 'passwordHash'> {
  const { passwordHash: _ignored, ...rest } = u;
  return {
    ...rest,
    avatar_url: rest.avatarUrl || rest.avatar_url || '',
    cover_url: rest.coverUrl || rest.cover_url || '',
  };
}

function loadUsersDb(): PreviewStoredUser[] {
  const ownerEmail = getOwnerAdminEmail();
  let list: PreviewStoredUser[] = [];
  try {
    const raw = localStorage.getItem(USERS_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        list = parsed;
      }
    }
  } catch {
    list = [];
  }

  if (!list.some((u) => String(u.email || '').toLowerCase() === ownerEmail)) {
    const nowIso = new Date().toISOString();
    list.unshift({
      id: 'usr_fb_w6HOR0miaDhI_mwhobo6x',
      username: 'ahmedelgarhy',
      fullName: 'Ahmed Elgarhy',
      email: ownerEmail,
      role: 'Super Admin',
      membershipPlan: 'Royal',
      status: 'active',
      isEmailVerified: true,
      isAdmin: true,
      hasAdminAccess: true,
      isOwner: true,
      authProvider: 'firebase',
      language: 'ar',
      country: 'egypt',
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    saveUsersDb(list);
  }
  return list;
}

function saveUsersDb(list: PreviewStoredUser[]): void {
  try {
    localStorage.setItem(USERS_DB_KEY, JSON.stringify(list));
  } catch {
    // ignore quota error
  }
}

function upsertUserRecord(patch: Partial<PreviewStoredUser> & { email?: string; firebaseUid?: string }): PreviewStoredUser {
  const list = loadUsersDb();
  const cleanEmail = String(patch.email || '').trim().toLowerCase();
  const cleanUid = String(patch.firebaseUid || '').trim();
  const cleanId = String(patch.id || '').trim();

  let idx = list.findIndex(
    (u) =>
      (cleanId && u.id === cleanId) ||
      (cleanUid && u.firebaseUid === cleanUid) ||
      (cleanEmail && u.email.toLowerCase() === cleanEmail)
  );

  const nowIso = new Date().toISOString();
  const ownerFlag = isOwnerOrAdminEmail(cleanEmail || (idx >= 0 ? list[idx].email : ''));

  if (idx >= 0) {
    const prev = list[idx];
    const nextAdmin = ownerFlag || Boolean(patch.isAdmin ?? prev.isAdmin);
    const updated: PreviewStoredUser = {
      ...prev,
      ...patch,
      email: cleanEmail || prev.email,
      role: ownerFlag ? 'Super Admin' : patch.role || prev.role || 'Member',
      membershipPlan: ownerFlag ? 'Royal' : patch.membershipPlan || prev.membershipPlan || 'Free',
      isAdmin: nextAdmin,
      hasAdminAccess: nextAdmin,
      isOwner: ownerFlag || Boolean(prev.isOwner),
      isEmailVerified: ownerFlag ? true : patch.isEmailVerified ?? prev.isEmailVerified,
      status: ownerFlag ? 'active' : patch.status || prev.status || 'active',
      updatedAt: nowIso,
    };
    list[idx] = updated;
    saveUsersDb(list);
    return updated;
  }

  const baseName = cleanEmail ? cleanEmail.split('@')[0].replace(/[^a-z0-9_]/gi, '') : 'member';
  const created: PreviewStoredUser = {
    id: cleanId || (cleanUid ? `usr_fb_${cleanUid.slice(0, 20)}` : `usr_${Date.now().toString(36)}`),
    firebaseUid: cleanUid || undefined,
    username: patch.username || baseName || `user_${Date.now().toString(36)}`,
    fullName: patch.fullName || baseName || 'عضو نبض الذهب',
    email: cleanEmail || `${baseName}@goldpulselive.com`,
    passwordHash: patch.passwordHash,
    role: ownerFlag ? 'Super Admin' : patch.role || 'Member',
    membershipPlan: ownerFlag ? 'Royal' : patch.membershipPlan || 'Free',
    status: ownerFlag ? 'active' : patch.status || 'active',
    isEmailVerified: ownerFlag ? true : Boolean(patch.isEmailVerified ?? true),
    isAdmin: ownerFlag || Boolean(patch.isAdmin),
    hasAdminAccess: ownerFlag || Boolean(patch.isAdmin),
    isOwner: ownerFlag,
    authProvider: patch.authProvider || 'password',
    avatarUrl: patch.avatarUrl || '',
    language: patch.language || 'ar',
    country: patch.country || 'egypt',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  list.push(created);
  saveUsersDb(list);
  return created;
}

function getBearerFromInit(headersInit?: HeadersInit): string {
  if (!headersInit) return '';
  let raw = '';
  if (typeof Headers !== 'undefined' && headersInit instanceof Headers) {
    raw = headersInit.get('authorization') || headersInit.get('x-auth-token') || '';
  } else if (Array.isArray(headersInit)) {
    const found = headersInit.find(([k]) => {
      const kl = String(k).toLowerCase();
      return kl === 'authorization' || kl === 'x-auth-token';
    });
    raw = found ? String(found[1]) : '';
  } else {
    for (const [k, v] of Object.entries(headersInit)) {
      const kl = k.toLowerCase();
      if ((kl === 'authorization' || kl === 'x-auth-token') && v) {
        raw = String(v);
        break;
      }
    }
  }
  return raw.startsWith('Bearer ') ? raw.slice(7).trim() : raw.trim();
}

function resolveUserFromToken(token?: string | null): PreviewStoredUser | null {
  const clean = String(token || '').trim();
  const list = loadUsersDb();
  if (clean) {
    const payload = decodeJwtPayload(clean);
    if (payload) {
      const uid = String(payload.user_id || payload.sub || '').trim();
      const userId = String(payload.userId || '').trim();
      const identityEmail = Array.isArray(payload.firebase?.identities?.email)
        ? payload.firebase.identities.email[0]
        : '';
      const email = String(payload.email || identityEmail || '').trim().toLowerCase();
      const matched = list.find(
        (u) =>
          (userId && u.id === userId) ||
          (uid && u.firebaseUid === uid) ||
          (email && u.email.toLowerCase() === email)
      );
      if (matched) {
        return isOwnerOrAdminEmail(matched.email)
          ? { ...matched, role: 'Super Admin', isAdmin: true, hasAdminAccess: true, isOwner: true }
          : matched;
      }
      if (uid || email) {
        return upsertUserRecord({
          firebaseUid: uid || undefined,
          email: email || undefined,
          fullName: payload.name || undefined,
          avatarUrl: payload.picture || undefined,
          isEmailVerified: payload.email_verified !== false,
          authProvider: 'firebase',
        });
      }
    }
  }
  try {
    const saved = localStorage.getItem('goldpulse_user_session');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed?.id || parsed?.email) {
        const matched =
          list.find(
            (u) =>
              (parsed.id && u.id === parsed.id) ||
              (parsed.email && u.email.toLowerCase() === String(parsed.email).toLowerCase())
          ) || null;
        if (matched && isOwnerOrAdminEmail(matched.email)) {
          return { ...matched, role: 'Super Admin', isAdmin: true, hasAdminAccess: true, isOwner: true };
        }
        return matched;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function loadLocalGoldState(): LocalGoldBridgeState {
  const defaultState: LocalGoldBridgeState = {
    saghaDollarRateEgp: null,
    saghaDollarDeltaEgp: 0,
    saghaBuySpread21Egp: 20,
    manualOverride: null,
    history: [],
    audit: [],
    updatedAt: new Date().toISOString(),
    updatedBy: 'system',
  };
  try {
    const raw = localStorage.getItem(LOCAL_GOLD_STATE_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw);
    return {
      ...defaultState,
      ...parsed,
      history: Array.isArray(parsed?.history) ? parsed.history : [],
      audit: Array.isArray(parsed?.audit) ? parsed.audit : [],
    };
  } catch {
    return defaultState;
  }
}

function saveLocalGoldState(state: LocalGoldBridgeState): void {
  try {
    localStorage.setItem(LOCAL_GOLD_STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

function jsonResponse(payload: any, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function parseJsonBody(init?: RequestInit): Record<string, any> {
  if (!init?.body || typeof init.body !== 'string') return {};
  try {
    const parsed = JSON.parse(init.body);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

let bridgeInstalled = false;

export function installGithubPreviewBridge(): void {
  if (bridgeInstalled || typeof window === 'undefined') return;
  if (!isGithubPreviewEnvironment()) return;
  bridgeInstalled = true;

  const origFetch = window.fetch.bind(window);
  const baseUrl = String((import.meta as any).env?.BASE_URL || '/');
  const normalizedAssetBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;

  // Wrap history pushState/replaceState so subpath hosting (e.g. /goldpulselive/) stays in the URL bar cleanly
  if (getAppBasePrefix()) {
    const origPushState = window.history.pushState.bind(window.history);
    const origReplaceState = window.history.replaceState.bind(window.history);

    window.history.pushState = function (data: any, unused: string, url?: string | URL | null) {
      const nextUrl = typeof url === 'string' && url.startsWith('/') ? withBasePath(url) : url;
      return origPushState(data, unused, nextUrl);
    };
    window.history.replaceState = function (data: any, unused: string, url?: string | URL | null) {
      const nextUrl = typeof url === 'string' && url.startsWith('/') ? withBasePath(url) : url;
      return origReplaceState(data, unused, nextUrl);
    };
  }

  // Live reactive market state seeded with authentic values & updated from CORS-enabled feeds
  const LIVE = {
    xau: 3785.32,
    xag: 45.828,
    xpt: 1357.6,
    xpd: 935.5,
    goldPrevClose: 0,
    silverPrevClose: 0,
    rates: {
      USD: 1,
      EGP: 53.9759,
      SAR: 3.75,
      AED: 3.6725,
      KWD: 0.307,
      QAR: 3.64,
      BHD: 0.376,
      OMR: 0.3845,
      JOD: 0.709,
      EUR: 0.92,
      GBP: 0.78,
      TRY: 35.1,
    } as Record<string, number>,
    cryptoTickers: {} as Record<string, { price: number; changePercent: number }>,
    lastLiveUpdate: new Date().toISOString(),
  };

  const snapshotPromises: Record<string, Promise<any>> = {};
  const loadSnapshot = (name: string): Promise<any> => {
    if (!snapshotPromises[name]) {
      snapshotPromises[name] = origFetch(`${normalizedAssetBase}preview-data/${name}`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
    }
    return snapshotPromises[name];
  };

  // Seed initial market values & 24h prevCloses from exported authentic snapshots immediately
  void loadSnapshot('metals.json').then((m) => {
    if (m && typeof m.goldOunceUsd === 'number' && m.goldOunceUsd > 0) {
      LIVE.xau = m.goldOunceUsd;
      if (typeof m.silverOunceUsd === 'number') LIVE.xag = m.silverOunceUsd;
      if (typeof m.platinumOunceUsd === 'number') LIVE.xpt = m.platinumOunceUsd;
      if (typeof m.palladiumOunceUsd === 'number') LIVE.xpd = m.palladiumOunceUsd;
    }
  });
  void loadSnapshot('fx-rates.json').then((fx) => {
    if (fx && fx.rates && typeof fx.rates === 'object') {
      LIVE.rates = { ...LIVE.rates, ...fx.rates };
    }
  });
  void loadSnapshot('history/xag-usd-1d.json').then((h) => {
    const pts = Array.isArray(h?.points) ? h.points : [];
    const p0 = Number(pts[0]?.price || pts[0]?.close || 0);
    if (p0 > 0) LIVE.silverPrevClose = p0;
  });
  void loadSnapshot('history/xau-usd-1d.json').then((h) => {
    const pts = Array.isArray(h?.points) ? h.points : [];
    const p0 = Number(pts[0]?.price || pts[0]?.close || 0);
    if (p0 > 0) LIVE.goldPrevClose = p0;
  });

  const refreshLiveMetals = () => {
    const pairs: Array<[string, 'xau' | 'xag' | 'xpt' | 'xpd']> = [
      ['XAU', 'xau'],
      ['XAG', 'xag'],
      ['XPT', 'xpt'],
      ['XPD', 'xpd'],
    ];
    return Promise.all(
      pairs.map(([sym, key]) =>
        origFetch(`https://api.gold-api.com/price/${sym}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d && typeof d.price === 'number' && d.price > 0) {
              LIVE[key] = d.price;
              LIVE.lastLiveUpdate = d.updatedAt || new Date().toISOString();
            }
          })
          .catch(() => undefined)
      )
    );
  };

  const refreshLiveFx = () =>
    origFetch('https://open.er-api.com/v6/latest/USD')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.rates && typeof d.rates.EGP === 'number') {
          LIVE.rates = { ...LIVE.rates, ...d.rates };
          LIVE.lastLiveUpdate = new Date().toISOString();
        }
      })
      .catch(() => undefined);

  const refreshLiveCrypto = () => {
    const symbols = encodeURIComponent(
      '["BTCUSDT","ETHUSDT","SOLUSDT","BNBUSDT","XRPUSDT","ADAUSDT","DOGEUSDT","AVAXUSDT","LINKUSDT","TRXUSDT","PAXGUSDT","EURUSDT"]'
    );
    return origFetch(`https://data-api.binance.vision/api/v3/ticker/24hr?symbols=${symbols}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((arr) => {
        if (Array.isArray(arr)) {
          for (const t of arr) {
            if (t?.symbol && t?.lastPrice) {
              const sym = String(t.symbol).replace(/USDT$/, '');
              LIVE.cryptoTickers[sym] = {
                price: parseFloat(t.lastPrice),
                changePercent: parseFloat(t.priceChangePercent || '0'),
              };
            }
          }
          LIVE.lastLiveUpdate = new Date().toISOString();
        }
      })
      .catch(() => undefined);
  };

  const initialLiveReady = Promise.all([refreshLiveMetals(), refreshLiveFx(), refreshLiveCrypto()]);
  window.setInterval(() => {
    void refreshLiveMetals();
    void refreshLiveCrypto();
  }, 15000);
  window.setInterval(() => {
    void refreshLiveFx();
  }, 300000);

  function buildEgyptLocalSnapshotPayload() {
    const state = loadLocalGoldState();
    const xauUsd = LIVE.xau;
    const bankUsdEgp = Number(LIVE.rates.EGP || 53.98);
    const fair24Exact = (xauUsd / TROY_OUNCE_GRAMS) * bankUsdEgp;
    const fair21Exact = fair24Exact * (21 / 24);
    const nowIso = new Date().toISOString();

    const activeOverride =
      state.manualOverride && new Date(state.manualOverride.expiresAt).getTime() > Date.now()
        ? state.manualOverride
        : null;

    if (activeOverride) {
      const gap21 = Math.round(activeOverride.k21Sell - fair21Exact);
      const gap24 = Math.round(activeOverride.k24Sell - fair24Exact);
      const gapPct = fair21Exact > 0 ? r2(((activeOverride.k21Sell - fair21Exact) / fair21Exact) * 100) : 0;
      const impliedUsd = xauUsd > 0 ? r2((activeOverride.k24Sell * TROY_OUNCE_GRAMS) / xauUsd) : bankUsdEgp;
      return {
        success: true,
        mode: 'manual_admin',
        modeLabelAr: 'سعر محلي معتمد يدوياً (الأدمن)',
        modeLabelEn: 'Admin Manual Local Price',
        isLiveLocal: true,
        isStale: false,
        staleReason: null,
        sourceId: 'manual_admin',
        sourceLabelAr: activeOverride.sourceLabelAr || 'تسعير الصاغة اليدوي المعتمد',
        sourceLabelEn: 'Manual Local Sagha Override',
        subSourcesUsed: ['manual_admin'],
        karats: {
          k24: { sell: activeOverride.k24Sell, buy: activeOverride.k24Buy, spread: Math.max(0, activeOverride.k24Sell - activeOverride.k24Buy) },
          k22: { sell: Math.round((activeOverride.k24Sell * 22) / 24), buy: Math.round((activeOverride.k24Buy * 22) / 24), spread: 22 },
          k21: { sell: activeOverride.k21Sell, buy: activeOverride.k21Buy, spread: Math.max(0, activeOverride.k21Sell - activeOverride.k21Buy) },
          k18: { sell: activeOverride.k18Sell, buy: activeOverride.k18Buy, spread: Math.max(0, activeOverride.k18Sell - activeOverride.k18Buy) },
          k14: { sell: activeOverride.k14Sell, buy: activeOverride.k14Buy, spread: Math.max(0, activeOverride.k14Sell - activeOverride.k14Buy) },
          goldPound: { sell: activeOverride.k21Sell * 8, buy: activeOverride.k21Buy * 8, spread: Math.max(0, (activeOverride.k21Sell - activeOverride.k21Buy) * 8) },
        },
        globalReference: {
          xauUsd: r2(xauUsd),
          bankUsdEgp: r2(bankUsdEgp),
          k24: r2(fair24Exact),
          k22: r2(fair24Exact * (22 / 24)),
          k21: r2(fair21Exact),
          k18: r2(fair24Exact * (18 / 24)),
          k14: r2(fair24Exact * (14 / 24)),
          goldPound: r2(fair21Exact * 8),
          providerName: 'gold-api.com + open.er-api.com (Live)',
          updatedAt: LIVE.lastLiveUpdate,
          isFresh: true,
          isFallback: false,
        },
        gap: {
          isVerifiedLocal: true,
          gap24Egp: gap24,
          gap21Egp: gap21,
          gapPercent: gapPct,
          saghaUsdEgp: impliedUsd,
          saghaDollarDeltaEgp: r2(impliedUsd - bankUsdEgp),
          dealerSpread21kEgp: Math.max(0, activeOverride.k21Sell - activeOverride.k21Buy),
          dealerSpread24kEgp: Math.max(0, activeOverride.k24Sell - activeOverride.k24Buy),
          conceptualSeparation: {
            localPremiumNoteAr: 'علاوة السوق المحلي تعكس العرض والطلب وتكلفة السيولة في مصر فوق السعر العالمي النظري.',
            localPremiumNoteEn: 'Local Premium reflects domestic Egyptian supply/demand above theoretical global parity.',
            dealerSpreadNoteAr: 'هامش التاجر (البيع minus الشراء) منفصل تماماً عن الفجوة السعرية.',
            dealerSpreadNoteEn: 'Dealer spread is strictly separate from the price gap.',
            makingFeeExcluded: true,
            stampAndVatExcluded: true,
            makingFeeAndTaxNoteAr: 'المصنعية والدمغة والضريبة غير مضافة إلى سعر الجرام الخام أعلاه.',
            makingFeeAndTaxNoteEn: 'Making fees, stamp fees, and VAT are excluded from raw gram prices.',
          },
        },
        providerUpdatedAt: activeOverride.createdAt,
        fetchedAt: nowIso,
        expiresAt: activeOverride.expiresAt,
        disclaimerAr: 'الأسعار المعروضة أسعار ذهب خام استرشادية ولا تشمل المصنعية أو الدمغة.',
        disclaimerEn: 'Displayed figures are indicative raw gold prices excluding making fees and stamp tax.',
        anomalyWarnings: [],
        dynamicSaghaRateEgp: state.saghaDollarRateEgp ?? null,
        dynamicSaghaDeltaEgp: state.saghaDollarDeltaEgp,
        dynamicSaghaSpread21Egp: state.saghaBuySpread21Egp,
      };
    }

    const explicitRate =
      state.saghaDollarRateEgp !== null &&
      state.saghaDollarRateEgp !== undefined &&
      Number.isFinite(Number(state.saghaDollarRateEgp)) &&
      Number(state.saghaDollarRateEgp) >= 10
        ? r2(Math.max(10, Math.min(250, Number(state.saghaDollarRateEgp))))
        : null;
    const rawDelta = Number(state.saghaDollarDeltaEgp || 0);
    const hasCustomSagha = explicitRate !== null || Math.abs(rawDelta) >= 0.01;
    const spread21 = Math.max(0, Math.round(Number(state.saghaBuySpread21Egp ?? 20)));

    if (!hasCustomSagha) {
      const k24Sell = Math.round(fair24Exact);
      const k21Sell = Math.round(fair21Exact);
      const k22Sell = Math.round((fair24Exact * 22) / 24);
      const k18Sell = Math.round((fair24Exact * 18) / 24);
      const k14Sell = Math.round((fair24Exact * 14) / 24);
      const spread24 = Math.round((spread21 * 24) / 21);
      const k21Buy = Math.max(0, k21Sell - spread21);
      const k24Buy = Math.max(0, k24Sell - spread24);
      const k22Buy = Math.max(0, k22Sell - Math.round((spread21 * 22) / 21));
      const k18Buy = Math.max(0, k18Sell - Math.round((spread21 * 18) / 21));
      const k14Buy = Math.max(0, k14Sell - Math.round((spread21 * 14) / 21));

      return {
        success: true,
        mode: 'global_calculated',
        modeLabelAr: 'السعر الرسمي العالمي الحي (تحديث تلقائي)',
        modeLabelEn: 'Live Official Global Price (Auto-Updated)',
        isLiveLocal: false,
        isStale: false,
        staleReason: null,
        sourceId: 'global_reference',
        sourceLabelAr: 'السعر الرسمي العالمي المباشر (الأونصة × دولار البنك)',
        sourceLabelEn: 'Live Official Global Spot × Bank USD/EGP',
        subSourcesUsed: [],
        karats: {
          k24: { sell: k24Sell, buy: k24Buy, spread: spread24 },
          k22: { sell: k22Sell, buy: k22Buy, spread: Math.max(0, k22Sell - k22Buy) },
          k21: { sell: k21Sell, buy: k21Buy, spread: spread21 },
          k18: { sell: k18Sell, buy: k18Buy, spread: Math.max(0, k18Sell - k18Buy) },
          k14: { sell: k14Sell, buy: k14Buy, spread: Math.max(0, k14Sell - k14Buy) },
          goldPound: { sell: k21Sell * 8, buy: k21Buy * 8, spread: spread21 * 8 },
        },
        globalReference: {
          xauUsd: r2(xauUsd),
          bankUsdEgp: r2(bankUsdEgp),
          k24: r2(fair24Exact),
          k22: r2(fair24Exact * (22 / 24)),
          k21: r2(fair21Exact),
          k18: r2(fair24Exact * (18 / 24)),
          k14: r2(fair24Exact * (14 / 24)),
          goldPound: r2(fair21Exact * 8),
          providerName: 'gold-api.com + open.er-api.com (Live)',
          updatedAt: LIVE.lastLiveUpdate,
          isFresh: true,
          isFallback: false,
        },
        gap: {
          isVerifiedLocal: false,
          gap24Egp: 0,
          gap21Egp: 0,
          gapPercent: 0,
          saghaUsdEgp: r2(bankUsdEgp),
          saghaDollarDeltaEgp: 0,
          dealerSpread21kEgp: spread21,
          dealerSpread24kEgp: spread24,
          conceptualSeparation: {
            localPremiumNoteAr: 'يعرض الموقع حالياً السعر الرسمي العالمي المحدّث تلقائياً دون أي فارق صاغة مضاف.',
            localPremiumNoteEn: 'Currently displaying live official global parity with zero custom Sagha markup.',
            dealerSpreadNoteAr: 'هامش التاجر (البيع minus الشراء) منفصل تماماً عن الفجوة السعرية.',
            dealerSpreadNoteEn: 'Dealer spread is strictly separate from the price gap.',
            makingFeeExcluded: true,
            stampAndVatExcluded: true,
            makingFeeAndTaxNoteAr: 'المصنعية والدمغة والضريبة غير مضافة إلى سعر الجرام الخام أعلاه.',
            makingFeeAndTaxNoteEn: 'Making fees, stamp fees, and VAT are excluded from raw gram prices.',
          },
        },
        providerUpdatedAt: LIVE.lastLiveUpdate,
        fetchedAt: nowIso,
        expiresAt: null,
        disclaimerAr: 'الأسعار المعروضة أسعار ذهب خام استرشادية ولا تشمل المصنعية أو الدمغة أو الضريبة.',
        disclaimerEn: 'Displayed figures are indicative raw gold prices excluding making fees, stamp fees, and VAT.',
        anomalyWarnings: [],
        dynamicSaghaRateEgp: null,
        dynamicSaghaDeltaEgp: 0,
        dynamicSaghaSpread21Egp: spread21,
      };
    }

    const saghaUsdEgp = explicitRate !== null ? explicitRate : Math.max(1, bankUsdEgp + rawDelta);
    const effectiveDelta = r2(saghaUsdEgp - bankUsdEgp);
    const k24Sell = Math.round((xauUsd / TROY_OUNCE_GRAMS) * saghaUsdEgp);
    const k21Sell = Math.round((k24Sell * 21) / 24);
    const k22Sell = Math.round((k24Sell * 22) / 24);
    const k18Sell = Math.round((k24Sell * 18) / 24);
    const k14Sell = Math.round((k24Sell * 14) / 24);
    const spread24 = Math.round((spread21 * 24) / 21);
    const k21Buy = Math.max(0, k21Sell - spread21);
    const k24Buy = Math.max(0, k24Sell - spread24);
    const k22Buy = Math.max(0, k22Sell - Math.round((spread21 * 22) / 21));
    const k18Buy = Math.max(0, k18Sell - Math.round((spread21 * 18) / 21));
    const k14Buy = Math.max(0, k14Sell - Math.round((spread21 * 14) / 21));

    const gap21Egp = Math.round(k21Sell - fair21Exact);
    const gap24Egp = Math.round(k24Sell - fair24Exact);
    const gapPercent = fair21Exact > 0 ? r2(((k21Sell - fair21Exact) / fair21Exact) * 100) : 0;

    return {
      success: true,
      mode: 'live_local',
      modeLabelAr:
        explicitRate !== null
          ? 'سعر الصاغة الحي (بدولار الصاغة المعتمد)'
          : 'محرك فرق دولار الصاغة المباشر (24/7)',
      modeLabelEn:
        explicitRate !== null
          ? 'Live Sagha Price (Admin Sagha USD Rate)'
          : 'Live Dynamic Sagha Dollar Engine (24/7)',
      isLiveLocal: true,
      isStale: false,
      staleReason: null,
      sourceId: 'dynamic_sagha_delta',
      sourceLabelAr:
        explicitRate !== null
          ? `تسعير الصاغة التلقائي على دولار الصاغة (${saghaUsdEgp.toFixed(2)} ج.م)`
          : 'محرك دولار الصاغة الديناميكي المتتبع للأونصة اللحظية',
      sourceLabelEn:
        explicitRate !== null
          ? `Auto Sagha Pricing at ${saghaUsdEgp.toFixed(2)} EGP/USD`
          : 'Dynamic Sagha Dollar Offset Engine',
      subSourcesUsed: ['dynamic_sagha_delta'],
      karats: {
        k24: { sell: k24Sell, buy: k24Buy, spread: spread24 },
        k22: { sell: k22Sell, buy: k22Buy, spread: Math.max(0, k22Sell - k22Buy) },
        k21: { sell: k21Sell, buy: k21Buy, spread: spread21 },
        k18: { sell: k18Sell, buy: k18Buy, spread: Math.max(0, k18Sell - k18Buy) },
        k14: { sell: k14Sell, buy: k14Buy, spread: Math.max(0, k14Sell - k14Buy) },
        goldPound: { sell: k21Sell * 8, buy: k21Buy * 8, spread: spread21 * 8 },
      },
      globalReference: {
        xauUsd: r2(xauUsd),
        bankUsdEgp: r2(bankUsdEgp),
        k24: r2(fair24Exact),
        k22: r2(fair24Exact * (22 / 24)),
        k21: r2(fair21Exact),
        k18: r2(fair24Exact * (18 / 24)),
        k14: r2(fair24Exact * (14 / 24)),
        goldPound: r2(fair21Exact * 8),
        providerName: 'gold-api.com + open.er-api.com (Live)',
        updatedAt: LIVE.lastLiveUpdate,
        isFresh: true,
        isFallback: false,
      },
      gap: {
        isVerifiedLocal: true,
        gap24Egp,
        gap21Egp,
        gapPercent,
        saghaUsdEgp: r2(saghaUsdEgp),
        saghaDollarDeltaEgp: effectiveDelta,
        dealerSpread21kEgp: spread21,
        dealerSpread24kEgp: spread24,
        conceptualSeparation: {
          localPremiumNoteAr: 'علاوة السوق المحلي تعكس العرض والطلب وتكلفة السيولة في مصر فوق السعر العالمي النظري.',
          localPremiumNoteEn: 'Local Premium reflects domestic Egyptian supply/demand above theoretical global parity.',
          dealerSpreadNoteAr: 'هامش التاجر (البيع minus الشراء) منفصل تماماً عن الفجوة السعرية.',
          dealerSpreadNoteEn: 'Dealer spread is strictly separate from the price gap.',
          makingFeeExcluded: true,
          stampAndVatExcluded: true,
          makingFeeAndTaxNoteAr: 'المصنعية والدمغة والضريبة غير مضافة إلى سعر الجرام الخام أعلاه.',
          makingFeeAndTaxNoteEn: 'Making fees, stamp fees, and VAT are excluded from raw gram prices.',
        },
      },
      providerUpdatedAt: LIVE.lastLiveUpdate,
      fetchedAt: nowIso,
      expiresAt: null,
      disclaimerAr: 'الأسعار المعروضة أسعار ذهب خام استرشادية ولا تشمل المصنعية أو الدمغة أو الضريبة.',
      disclaimerEn: 'Displayed figures are indicative raw gold prices excluding making fees, stamp fees, and VAT.',
      anomalyWarnings: [],
      dynamicSaghaRateEgp: explicitRate,
      dynamicSaghaDeltaEgp: effectiveDelta,
      dynamicSaghaSpread21Egp: spread21,
    };
  }

  function buildMetalsPayload() {
    const g24Usd = LIVE.xau / TROY_OUNCE_GRAMS;
    const egp = Number(LIVE.rates.EGP || 53.98);
    const sar = Number(LIVE.rates.SAR || 3.75);
    const aed = Number(LIVE.rates.AED || 3.6725);
    const eur = Number(LIVE.rates.EUR || 0.92);
    const goldPct =
      typeof LIVE.cryptoTickers.PAXG?.changePercent === 'number' &&
      Number.isFinite(LIVE.cryptoTickers.PAXG.changePercent)
        ? r2(LIVE.cryptoTickers.PAXG.changePercent)
        : LIVE.goldPrevClose > 0
          ? r2(((LIVE.xau - LIVE.goldPrevClose) / LIVE.goldPrevClose) * 100)
          : 0;
    const goldPrevCloseUsd =
      LIVE.goldPrevClose > 0
        ? r2(LIVE.goldPrevClose)
        : goldPct !== -100
          ? r2(LIVE.xau / (1 + goldPct / 100))
          : r2(LIVE.xau);
    const silverPrevCloseUsd = LIVE.silverPrevClose > 0 ? r2(LIVE.silverPrevClose) : r2(LIVE.xag);
    const silverChangePercent =
      silverPrevCloseUsd > 0 ? r2(((LIVE.xag - silverPrevCloseUsd) / silverPrevCloseUsd) * 100) : 0;
    const eurChangePercent =
      typeof LIVE.cryptoTickers.EUR?.changePercent === 'number' &&
      Number.isFinite(LIVE.cryptoTickers.EUR.changePercent)
        ? r2(LIVE.cryptoTickers.EUR.changePercent)
        : 0;

    return {
      goldOunceUsd: r2(LIVE.xau),
      silverOunceUsd: r2(LIVE.xag),
      platinumOunceUsd: r2(LIVE.xpt),
      palladiumOunceUsd: r2(LIVE.xpd),
      goldPrevCloseUsd,
      goldChangePercent: goldPct,
      silverPrevCloseUsd,
      silverChangePercent,
      eurChangePercent,
      currencies: { EGP: egp, SAR: sar, AED: aed, EUR: eur },
      gramsUsd: {
        k24: r2(g24Usd),
        k22: r2(g24Usd * (22 / 24)),
        k21: r2(g24Usd * (21 / 24)),
        k18: r2(g24Usd * (18 / 24)),
        k14: r2(g24Usd * (14 / 24)),
        k12: r2(g24Usd * (12 / 24)),
        k9: r2(g24Usd * (9 / 24)),
      },
      gramsEgp: {
        k24: Math.round(g24Usd * egp),
        k22: Math.round(g24Usd * (22 / 24) * egp),
        k21: Math.round(g24Usd * (21 / 24) * egp),
        k18: Math.round(g24Usd * (18 / 24) * egp),
        k14: Math.round(g24Usd * (14 / 24) * egp),
        k12: Math.round(g24Usd * (12 / 24) * egp),
        k9: Math.round(g24Usd * (9 / 24) * egp),
        pound: Math.round(g24Usd * (21 / 24) * 8 * egp),
      },
      activeProvider: 'gold-api.com + open.er-api.com (Live)',
      isFallback: false,
      lastUpdated: LIVE.lastLiveUpdate,
      cached: false,
    };
  }

  function buildCountryGoldPayload(slugRaw: string) {
    const slug = slugRaw.toLowerCase().trim();
    const country = ALL_COUNTRIES.find((c) => c.slug.toLowerCase() === slug) || ALL_COUNTRIES[0];
    const code = country.currencyCode.toUpperCase();
    const rate = LIVE.rates[code] ?? country.defaultExchangeRate;
    const rateIsLive = Boolean(LIVE.rates[code]);
    const ounceUsd = LIVE.xau;
    const gram24Usd = ounceUsd / TROY_OUNCE_GRAMS;
    const gram24 = gram24Usd * rate;

    return {
      ok: true,
      country: {
        slug: country.slug,
        nameAr: country.nameAr,
        nameEn: country.nameEn,
        flag: country.flag,
        region: country.region,
        currencyCode: code,
        currencyNameAr: country.currencyNameAr,
        currencyNameEn: country.currencyNameEn,
        symbolNative: country.symbolNative,
      },
      currency: code,
      fxRate: rate,
      fxRateSource: rateIsLive ? 'open.er-api.com (Live)' : 'defaultExchangeRate',
      fxRateIsLive: rateIsLive,
      spotUsdPerOunce: r2(ounceUsd),
      prices: {
        k24: r2(gram24),
        k22: r2(gram24 * (22 / 24)),
        k21: r2(gram24 * (21 / 24)),
        k18: r2(gram24 * (18 / 24)),
        k14: r2(gram24 * (14 / 24)),
        pound: r2(gram24 * (21 / 24) * 8),
        ounce: r2(ounceUsd * rate),
      },
      pricesUsd: {
        k24: r2(gram24Usd),
        k22: r2(gram24Usd * (22 / 24)),
        k21: r2(gram24Usd * (21 / 24)),
        k18: r2(gram24Usd * (18 / 24)),
        k14: r2(gram24Usd * (14 / 24)),
        pound: r2(gram24Usd * (21 / 24) * 8),
        ounce: r2(ounceUsd),
      },
      units: { gram: 'g', ounceGrams: TROY_OUNCE_GRAMS, goldPound: '8g of 21K' },
      lastUpdated: LIVE.lastLiveUpdate,
    };
  }

  function overlayLiveCrypto(data: any): any {
    if (!data || typeof data !== 'object') return data;
    const clone = JSON.parse(JSON.stringify(data));
    const lists = [clone.items, clone.coins].filter(Array.isArray);
    for (const list of lists) {
      for (const item of list) {
        const sym = String(item?.symbol || '').toUpperCase();
        const liveT = LIVE.cryptoTickers[sym];
        if (liveT && liveT.price > 0) {
          item.price = liveT.price;
          if (typeof liveT.changePercent === 'number') {
            item.changePercent = liveT.changePercent;
          }
        }
      }
    }
    clone.lastUpdated = LIVE.lastLiveUpdate;
    return clone;
  }

  function getPortfolioScope(userId: string) {
    try {
      const raw = localStorage.getItem(`${PORTFOLIO_KEY_PREFIX}${userId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            holdings: Array.isArray(parsed.holdings) ? parsed.holdings : [],
            snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [],
            zakatConfig: parsed.zakatConfig || {
              nisabStandard: 'gold_85g',
              hawlCompleted: false,
              includePersonalJewelry: false,
            },
            updatedAt: parsed.updatedAt || new Date().toISOString(),
          };
        }
      }
    } catch {
      // ignore
    }
    return {
      holdings: [] as any[],
      snapshots: [] as any[],
      zakatConfig: {
        nisabStandard: 'gold_85g',
        hawlCompleted: false,
        includePersonalJewelry: false,
      },
      updatedAt: new Date().toISOString(),
    };
  }

  function savePortfolioScope(userId: string, data: any) {
    try {
      localStorage.setItem(`${PORTFOLIO_KEY_PREFIX}${userId}`, JSON.stringify(data));
    } catch {
      // ignore
    }
  }

  const SYMBOL_ALIAS_MAP: Record<string, string> = {
    'XAU/USD': 'XAU/USD',
    XAUUSD: 'XAU/USD',
    GOLD: 'XAU/USD',
    'XAG/USD': 'XAG/USD',
    XAGUSD: 'XAG/USD',
    SILVER: 'XAG/USD',
    'BTC/USD': 'BTC/USD',
    BTCUSD: 'BTC/USD',
    BTC: 'BTC/USD',
    'ETH/USD': 'ETH/USD',
    ETHUSD: 'ETH/USD',
    ETH: 'ETH/USD',
    'EUR/USD': 'EUR/USD',
    EURUSD: 'EUR/USD',
    'USD/EGP': 'USD/EGP',
    USDEGP: 'USD/EGP',
    NASDAQ: 'NAS100',
    US100: 'NAS100',
    NAS100: 'NAS100',
    WTI: 'USOIL',
    OIL: 'USOIL',
    USOIL: 'USOIL',
  };

  const SYMBOL_SLUG_MAP: Record<string, string> = {
    'XAU/USD': 'xau-usd',
    'XAG/USD': 'xag-usd',
    'BTC/USD': 'btc-usd',
    'EUR/USD': 'eur-usd',
    'USD/EGP': 'usd-egp',
    USOIL: 'usoil',
    NAS100: 'nas100',
  };

  function normalizeMarketSymbol(raw?: string | null): string {
    const clean = String(raw || 'XAU/USD').trim().toUpperCase();
    return SYMBOL_ALIAS_MAP[clean] || clean;
  }

  function getLiveSpotForSymbol(sym: string): number {
    switch (sym) {
      case 'XAU/USD':
        return LIVE.xau > 0 ? LIVE.xau : 0;
      case 'XAG/USD':
        return LIVE.xag > 0 ? LIVE.xag : 0;
      case 'XPT/USD':
        return LIVE.xpt > 0 ? LIVE.xpt : 0;
      case 'XPD/USD':
        return LIVE.xpd > 0 ? LIVE.xpd : 0;
      case 'BTC/USD':
        return LIVE.cryptoTickers.BTC?.price || 0;
      case 'ETH/USD':
        return LIVE.cryptoTickers.ETH?.price || 0;
      case 'EUR/USD':
        return LIVE.cryptoTickers.EUR?.price || (LIVE.rates.EUR > 0 ? 1 / LIVE.rates.EUR : 0);
      case 'USD/EGP':
        return Number(LIVE.rates.EGP || 0);
      case 'USD/SAR':
        return Number(LIVE.rates.SAR || 0);
      case 'USD/AED':
        return Number(LIVE.rates.AED || 0);
      default:
        return 0;
    }
  }

  const klineCache = new Map<string, { expiresAt: number; candles: OhlcvCandle[]; source: string }>();

  async function fetchLiveKlinesForSymbol(
    symbol: string,
    rangeOrTf: string
  ): Promise<{ candles: OhlcvCandle[]; source: string } | null> {
    const binanceSym =
      symbol === 'BTC/USD'
        ? 'BTCUSDT'
        : symbol === 'ETH/USD'
          ? 'ETHUSDT'
          : symbol === 'XAU/USD'
            ? 'PAXGUSDT'
            : symbol === 'EUR/USD'
              ? 'EURUSDT'
              : null;
    if (!binanceSym) return null;

    const specMap: Record<string, { interval: string; limit: number }> = {
      '1D': { interval: '15m', limit: 96 },
      '1W': { interval: '1h', limit: 168 },
      '1M': { interval: '4h', limit: 180 },
      '6M': { interval: '1d', limit: 180 },
      '1Y': { interval: '1d', limit: 365 },
      ALL: { interval: '1w', limit: 260 },
      '15M': { interval: '15m', limit: 220 },
      '1H': { interval: '1h', limit: 220 },
      '4H': { interval: '4h', limit: 220 },
    };
    const spec = specMap[rangeOrTf.toUpperCase()] || specMap['1M'];
    const cacheKey = `${symbol}|${spec.interval}|${spec.limit}`;
    const hit = klineCache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now() && hit.candles.length >= 2) {
      return { candles: hit.candles.map((c) => ({ ...c })), source: hit.source };
    }

    try {
      const res = await origFetch(
        `https://data-api.binance.vision/api/v3/klines?symbol=${binanceSym}&interval=${spec.interval}&limit=${spec.limit}`
      );
      if (!res.ok) return null;
      const raw = await res.json();
      if (!Array.isArray(raw) || raw.length < 2) return null;

      const parsed: OhlcvCandle[] = [];
      for (const row of raw) {
        if (!Array.isArray(row) || row.length < 6) continue;
        const ts = Number(row[0]);
        const open = parseFloat(row[1]);
        const high = parseFloat(row[2]);
        const low = parseFloat(row[3]);
        const close = parseFloat(row[4]);
        const volume = parseFloat(row[5] || '0');
        if (
          Number.isFinite(ts) &&
          Number.isFinite(open) &&
          Number.isFinite(high) &&
          Number.isFinite(low) &&
          Number.isFinite(close) &&
          close > 0
        ) {
          parsed.push({ timestamp: ts, open, high, low, close, volume: Number.isFinite(volume) ? volume : 0 });
        }
      }
      if (parsed.length < 2) return null;

      // Scale PAXGUSDT intraday structure cleanly to authoritative XAU/USD spot price
      if (symbol === 'XAU/USD' && LIVE.xau > 0) {
        const lastClose = parsed[parsed.length - 1].close;
        const scale = lastClose > 0 ? LIVE.xau / lastClose : 1;
        if (scale > 0.8 && scale < 1.2) {
          for (const c of parsed) {
            c.open = Number((c.open * scale).toFixed(2));
            c.high = Number((c.high * scale).toFixed(2));
            c.low = Number((c.low * scale).toFixed(2));
            c.close = Number((c.close * scale).toFixed(2));
          }
        }
      }

      const source =
        symbol === 'XAU/USD'
          ? 'Live Spot Gold Feed (XAU/USD)'
          : symbol === 'EUR/USD'
            ? 'Live FX Feed (EUR/USD)'
            : `Binance Live Feed (${symbol})`;
      klineCache.set(cacheKey, { expiresAt: Date.now() + 20_000, candles: parsed, source });
      return { candles: parsed.map((c) => ({ ...c })), source };
    } catch {
      return null;
    }
  }

  async function loadSymbolHistoryCandles(
    rawSymbol: string,
    rangeOrTf: string
  ): Promise<{ candles: OhlcvCandle[]; source: string } | null> {
    const symbol = normalizeMarketSymbol(rawSymbol);
    const liveKlines = await fetchLiveKlinesForSymbol(symbol, rangeOrTf);
    if (liveKlines && liveKlines.candles.length >= 2) {
      return liveKlines;
    }

    const slug = SYMBOL_SLUG_MAP[symbol];
    if (!slug) return null;

    const tfUpper = rangeOrTf.toUpperCase();
    const snapRange =
      tfUpper === '15M'
        ? '1d'
        : tfUpper === '1H' || tfUpper === '4H'
          ? '1w'
          : tfUpper === '1D'
            ? '1d'
            : tfUpper === '1W'
              ? '1w'
              : tfUpper === '1M'
                ? '1m'
                : tfUpper === '6M'
                  ? '6m'
                  : tfUpper === '1Y'
                    ? '1y'
                    : 'all';

    let snap = await loadSnapshot(`history/${slug}-${snapRange}.json`);
    if ((!snap?.points || snap.points.length < 2) && snapRange !== '6m') {
      snap = await loadSnapshot(`history/${slug}-6m.json`);
    }
    if (!snap?.points || !Array.isArray(snap.points) || snap.points.length < 2) {
      return null;
    }

    const candles: OhlcvCandle[] = [];
    for (const pt of snap.points) {
      const p = Number(pt.close ?? pt.price ?? 0);
      if (!Number.isFinite(p) || p <= 0) continue;
      const open = Number(pt.open && pt.open > 0 ? pt.open : p);
      const high = Number(pt.high && pt.high > 0 ? pt.high : Math.max(open, p));
      const low = Number(pt.low && pt.low > 0 ? pt.low : Math.min(open, p));
      const close = Number(pt.close && pt.close > 0 ? pt.close : p);
      candles.push({
        timestamp: Number(pt.timestamp || Date.now()),
        open,
        high,
        low,
        close,
        volume: Number(pt.volume || 0),
      });
    }

    return candles.length >= 2
      ? { candles, source: String(snap.source || `Market History (${symbol})`) }
      : null;
  }

  async function buildLiveHistoryResponse(u: URL) {
    const symbol = normalizeMarketSymbol(u.searchParams.get('symbol'));
    const range = (u.searchParams.get('range') || '1M').trim().toUpperCase();
    const currency = (u.searchParams.get('currency') || 'USD').trim().toUpperCase();
    const karatRaw = (u.searchParams.get('karat') || '').trim().toUpperCase();
    const unit = (u.searchParams.get('unit') || (symbol.startsWith('X') ? 'ounce' : 'unit')).trim().toLowerCase();

    const loaded = await loadSymbolHistoryCandles(symbol, range);
    if (!loaded || loaded.candles.length < 2) {
      return {
        success: false,
        symbol,
        range,
        currency,
        unit,
        source: 'unavailable',
        cached: false,
        stale: true,
        unavailable: true,
        fxRateUsed: 1,
        fetchedAt: new Date().toISOString(),
        changePercent: 0,
        highPeriod: 0,
        lowPeriod: 0,
        points: [],
      };
    }

    const candles = loaded.candles;
    const liveSpot = getLiveSpotForSymbol(symbol);
    const lastC = candles[candles.length - 1];
    if (liveSpot > 0 && lastC.close > 0) {
      const ratio = liveSpot / lastC.close;
      if (ratio > 0.5 && ratio < 2.0) {
        lastC.close = liveSpot;
        if (liveSpot > lastC.high) lastC.high = liveSpot;
        if (liveSpot < lastC.low) lastC.low = liveSpot;
        lastC.timestamp = Date.now();
      }
    }

    let fxRateUsed = 1;
    if (currency !== 'USD') {
      if (currency === 'EGP' && unit === 'gram') {
        const st = loadLocalGoldState();
        fxRateUsed =
          st.saghaDollarRateEgp !== null && st.saghaDollarRateEgp !== undefined && Number(st.saghaDollarRateEgp) >= 10
            ? Number(st.saghaDollarRateEgp)
            : Math.max(1, Number(LIVE.rates.EGP || 53.98) + Number(st.saghaDollarDeltaEgp || 0));
      } else {
        fxRateUsed = Number(LIVE.rates[currency] || 1);
      }
    }

    const karatMatch = karatRaw.match(/\d+/);
    const karatPurity = karatMatch ? Math.max(1, Math.min(24, Number(karatMatch[0]))) / 24 : 1;
    const unitFactor =
      (symbol === 'XAU/USD' || symbol === 'XAG/USD' || symbol === 'XPT/USD' || symbol === 'XPD/USD') &&
      unit === 'gram'
        ? (1 / TROY_OUNCE_GRAMS) * karatPurity
        : 1;
    const mult = fxRateUsed * unitFactor;
    const decimals = symbol === 'EUR/USD' ? 4 : symbol === 'BTC/USD' || symbol === 'NAS100' ? 2 : 2;

    const points = candles.map((c) => {
      const d = new Date(c.timestamp);
      const price = Number((c.close * mult).toFixed(decimals));
      return {
        timestamp: c.timestamp,
        dateLabel: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        isoDate: d.toISOString(),
        price,
        open: Number((c.open * mult).toFixed(decimals)),
        high: Number((c.high * mult).toFixed(decimals)),
        low: Number((c.low * mult).toFixed(decimals)),
        close: price,
        volume: c.volume,
      };
    });

    const firstP = points[0].price;
    const lastP = points[points.length - 1].price;
    const changePercent = firstP > 0 ? r2(((lastP - firstP) / firstP) * 100) : 0;
    const highPeriod = Math.max(...points.map((pt) => pt.price));
    const lowPeriod = Math.min(...points.map((pt) => pt.price));

    return {
      success: true,
      symbol,
      range,
      currency,
      karat: karatRaw || undefined,
      unit,
      source: loaded.source,
      cached: false,
      stale: false,
      unavailable: false,
      fxRateUsed,
      fetchedAt: new Date().toISOString(),
      changePercent,
      highPeriod,
      lowPeriod,
      points,
    };
  }

  async function buildLiveTechnicalSummaryResponse(u: URL) {
    const symbol = normalizeMarketSymbol(u.searchParams.get('symbol'));
    const allowedTf = new Set(['15M', '1H', '4H', '1D', '1W']);
    const rawTf = String(u.searchParams.get('timeframe') || '4H').trim().toUpperCase();
    const timeframe = allowedTf.has(rawTf) ? rawTf : '4H';

    let loaded = await loadSymbolHistoryCandles(symbol, timeframe);
    if (!loaded || loaded.candles.length < 30) {
      const fallbackRange = timeframe === '1W' ? '1Y' : '6M';
      loaded = await loadSymbolHistoryCandles(symbol, fallbackRange);
    }

    if (!loaded || loaded.candles.length < 15) {
      const snap = await loadSnapshot('technical-summary.json');
      return snap
        ? { ...snap, currentPrice: r2(getLiveSpotForSymbol(symbol) || snap.currentPrice) }
        : { success: false, unavailable: true };
    }

    const liveSpot = getLiveSpotForSymbol(symbol);
    const livePct =
      symbol === 'BTC/USD'
        ? LIVE.cryptoTickers.BTC?.changePercent
        : symbol === 'XAU/USD'
          ? LIVE.cryptoTickers.PAXG?.changePercent
          : symbol === 'EUR/USD'
            ? LIVE.cryptoTickers.EUR?.changePercent
            : undefined;

    const computed = computeLiveTechnicalSummary({
      symbol,
      timeframe,
      candles: loaded.candles,
      liveSpotPrice: liveSpot > 0 ? liveSpot : undefined,
      liveChangePercent: typeof livePct === 'number' && Number.isFinite(livePct) ? livePct : undefined,
    });

    return {
      success: true,
      cached: false,
      source: `${loaded.source} + Quantitative Engine`,
      ...computed,
    };
  }

  async function buildLiveGoldDirectionResponse() {
    const baseSnap = (await loadSnapshot('gold-direction-analysis.json')) || {};
    const [tf4h, tf1d, tf1h, tf15m] = await Promise.all([
      loadSymbolHistoryCandles('XAU/USD', '4H'),
      loadSymbolHistoryCandles('XAU/USD', '1D'),
      loadSymbolHistoryCandles('XAU/USD', '1H'),
      loadSymbolHistoryCandles('XAU/USD', '15M'),
    ]);

    const liveSpot = LIVE.xau > 0 ? LIVE.xau : Number(baseSnap.spotPriceUsd || 3785);
    const sum4h = tf4h?.candles && tf4h.candles.length >= 15
      ? computeLiveTechnicalSummary({ symbol: 'XAU/USD', timeframe: '4H', candles: tf4h.candles, liveSpotPrice: liveSpot })
      : null;
    const sum1d = tf1d?.candles && tf1d.candles.length >= 15
      ? computeLiveTechnicalSummary({ symbol: 'XAU/USD', timeframe: '1D', candles: tf1d.candles, liveSpotPrice: liveSpot })
      : null;
    const sum1h = tf1h?.candles && tf1h.candles.length >= 15
      ? computeLiveTechnicalSummary({ symbol: 'XAU/USD', timeframe: '1H', candles: tf1h.candles, liveSpotPrice: liveSpot })
      : null;
    const sum15m = tf15m?.candles && tf15m.candles.length >= 15
      ? computeLiveTechnicalSummary({ symbol: 'XAU/USD', timeframe: '15M', candles: tf15m.candles, liveSpotPrice: liveSpot })
      : null;

    if (!sum4h) {
      return { ...baseSnap, spotPriceUsd: r2(liveSpot), computedAt: new Date().toISOString() };
    }

    const dir = sum4h.verdict.direction;
    const dirAr = dir === 'bullish' ? 'صعود' : dir === 'bearish' ? 'هبوط' : 'محايد';
    const dirEn = dir === 'bullish' ? 'Bullish' : dir === 'bearish' ? 'Bearish' : 'Neutral';

    const byCode: Record<string, ReturnType<typeof computeLiveTechnicalSummary> | null> = {
      '1D': sum1d,
      '4H': sum4h,
      '1H': sum1h,
      '15M': sum15m,
    };
    const timeframes = Array.isArray(baseSnap.timeframes)
      ? baseSnap.timeframes.map((tf: any) => {
          const liveSum = byCode[tf.code];
          if (!liveSum) return tf;
          const tDir = liveSum.verdict.direction;
          return {
            ...tf,
            available: true,
            direction: tDir,
            directionLabelAr: tDir === 'bullish' ? 'صعود' : tDir === 'bearish' ? 'هبوط' : 'محايد',
            directionLabelEn: tDir === 'bullish' ? 'Bullish' : tDir === 'bearish' ? 'Bearish' : 'Neutral',
            relationToPrimary: tDir === 'neutral' ? 'neutral' : tDir === dir ? 'supports' : 'opposes',
            relationLabelAr: tDir === 'neutral' ? 'محايد' : tDir === dir ? 'يدعم الاتجاه' : 'يعارض الاتجاه',
            relationLabelEn: tDir === 'neutral' ? 'Neutral' : tDir === dir ? 'Supports Trend' : 'Opposes Trend',
            score: liveSum.verdict.score,
            alignmentPercent: liveSum.verdict.signalStrength,
            bullishCount: liveSum.verdict.bullishCount,
            neutralCount: liveSum.verdict.neutralCount,
            bearishCount: liveSum.verdict.bearishCount,
            candleCount: liveSum.candleCount,
            lastCandleAt: liveSum.lastCandleAt,
            reasonAr: liveSum.verdict.reasonsAr?.[0] || tf.reasonAr,
            reasonEn: liveSum.verdict.reasonsEn?.[0] || tf.reasonEn,
          };
        })
      : [];

    return {
      ...baseSnap,
      success: true,
      symbol: 'XAU/USD',
      direction: dir,
      directionLabelAr: dirAr,
      directionLabelEn: dirEn,
      alignmentPercent: sum4h.verdict.signalStrength,
      weightedScore: sum4h.verdict.score,
      spotPriceUsd: r2(liveSpot),
      changePercent: sum4h.changePercent,
      pivot: sum4h.pivots.pivot,
      support1: sum4h.supportLevels?.[0]?.price ?? sum4h.pivots.s1,
      resistance1: sum4h.resistanceLevels?.[0]?.price ?? sum4h.pivots.r1,
      timeframes,
      technicalReasonsAr: sum4h.verdict.reasonsAr,
      technicalReasonsEn: sum4h.verdict.reasonsEn,
      computedAt: new Date().toISOString(),
      latestCandleAt: sum4h.lastCandleAt,
      dataSource: 'Live Spot Feed + Quantitative Engine',
    };
  }

  async function handlePreviewApi(u: URL, method: string, init?: RequestInit): Promise<Response> {
    const p = u.pathname;
    const bearer = getBearerFromInit(init?.headers);
    const body = parseJsonBody(init);

    // 1. Authentication, Session & User Profile Management
    if (p === '/api/auth/firebase-sync' && method === 'POST') {
      const payload = decodeJwtPayload(bearer);
      const identityEmail = Array.isArray(payload?.firebase?.identities?.email)
        ? payload.firebase.identities.email[0]
        : '';
      const email = String(payload?.email || identityEmail || body.email || '').trim().toLowerCase();
      const uid = String(payload?.user_id || payload?.sub || '').trim();
      if (!email && !uid) {
        return jsonResponse({ success: false, error: 'رمز Firebase غير صالح.' }, 401);
      }
      const user = upsertUserRecord({
        firebaseUid: uid || undefined,
        email: email || undefined,
        fullName: body.fullName || payload?.name || undefined,
        username: body.username || undefined,
        avatarUrl: payload?.picture || body.avatarUrl || undefined,
        isEmailVerified: payload?.email_verified !== false,
        authProvider: 'firebase',
      });
      const token = createPreviewSessionToken(user);
      return jsonResponse({ success: true, user: sanitizeStoredUser(user), token });
    }

    if (p === '/api/auth/session' && method === 'GET') {
      const user = resolveUserFromToken(bearer);
      if (!user) {
        return jsonResponse({ success: false, code: 'UNAUTHENTICATED', error: 'تسجيل الدخول مطلوب.' }, 401);
      }
      if (user.status === 'suspended' || user.status === 'banned') {
        return jsonResponse({ success: false, code: 'ACCOUNT_DISABLED', error: 'هذا الحساب موقوف حالياً.' }, 403);
      }
      const isAdmin = isAdminUserRecord(user);
      const token = createPreviewSessionToken(user);
      return jsonResponse({
        success: true,
        user: sanitizeStoredUser(user),
        token,
        adminAccess: {
          authorized: isAdmin,
          role: isAdmin ? 'Super Admin' : null,
          isOwner: Boolean(user.isOwner || isOwnerOrAdminEmail(user.email)),
          accessibleModules: isAdmin ? [...ALL_ADMIN_MODULES] : [],
        },
      });
    }

    if (p === '/api/auth/me' && method === 'GET') {
      const user = resolveUserFromToken(bearer);
      if (!user) {
        return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      }
      return jsonResponse({ success: true, user: sanitizeStoredUser(user) });
    }

    if ((p === '/api/auth/login' || p === '/api/auth/admin-login') && method === 'POST') {
      const ident = String(body.emailOrUsername || body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!ident) {
        return jsonResponse({ success: false, error: 'يرجى إدخال البريد الإلكتروني أو اسم المستخدم.' }, 400);
      }
      const list = loadUsersDb();
      let found = list.find(
        (u) => u.email.toLowerCase() === ident || u.username.toLowerCase() === ident
      );
      if (!found && isOwnerOrAdminEmail(ident)) {
        found = upsertUserRecord({ email: ident, passwordHash: password || undefined });
      }
      if (!found) {
        return jsonResponse({ success: false, error: 'بيانات الدخول غير صحيحة.' }, 401);
      }
      if (found.passwordHash && password && found.passwordHash !== password) {
        return jsonResponse({ success: false, error: 'كلمة المرور غير صحيحة.' }, 401);
      }
      if (p === '/api/auth/admin-login' && !isAdminUserRecord(found)) {
        return jsonResponse({ success: false, error: 'الحساب لا يملك صلاحية الدخول للوحة الإدارة.' }, 403);
      }
      const token = createPreviewSessionToken(found);
      return jsonResponse({ success: true, user: sanitizeStoredUser(found), token });
    }

    if (p === '/api/auth/register' && method === 'POST') {
      const email = String(body.email || '').trim().toLowerCase();
      const username = String(body.username || '').trim().toLowerCase();
      const fullName = String(body.fullName || '').trim();
      const password = String(body.password || '');
      if (!email || !email.includes('@')) {
        return jsonResponse({ success: false, error: 'البريد الإلكتروني غير صالح.' }, 400);
      }
      const list = loadUsersDb();
      if (list.some((u) => u.email.toLowerCase() === email)) {
        return jsonResponse({ success: false, error: 'هذا البريد الإلكتروني مسجل بالفعل.' }, 409);
      }
      const user = upsertUserRecord({
        email,
        username: username || email.split('@')[0],
        fullName: fullName || email.split('@')[0],
        passwordHash: password,
        authProvider: 'password',
      });
      const token = createPreviewSessionToken(user);
      return jsonResponse({
        success: true,
        user: sanitizeStoredUser(user),
        token,
        message: 'تم إنشاء حسابك بنجاح!',
      });
    }

    if ((p === '/api/auth/change-password' || p === '/api/auth/reset-password') && method === 'POST') {
      const actor = resolveUserFromToken(bearer);
      if (!actor) {
        return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      }
      if (body.newPassword) {
        upsertUserRecord({ id: actor.id, passwordHash: String(body.newPassword) });
      }
      return jsonResponse({ success: true, message: 'تم تحديث كلمة المرور بنجاح.' });
    }

    if (p === '/api/users/profile/me' && method === 'PUT') {
      const actor = resolveUserFromToken(bearer);
      if (!actor) {
        return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      }
      const updated = upsertUserRecord({
        id: actor.id,
        fullName: body.fullName ?? actor.fullName,
        username: body.username ?? actor.username,
        avatarUrl: body.avatarUrl ?? body.avatar_url ?? actor.avatarUrl,
        coverUrl: body.coverUrl ?? body.cover_url ?? actor.coverUrl,
        bio: body.bio ?? actor.bio,
        phone: body.phone ?? actor.phone,
        country: body.country ?? actor.country,
        city: body.city ?? actor.city,
        timezone: body.timezone ?? actor.timezone,
        language: body.language ?? actor.language,
      });
      return jsonResponse({ success: true, user: sanitizeStoredUser(updated) });
    }

    if (p === '/api/users' && method === 'GET') {
      const actor = resolveUserFromToken(bearer);
      if (!actor || !isAdminUserRecord(actor)) {
        return jsonResponse({ success: false, error: 'Admin required' }, 403);
      }
      return jsonResponse({
        success: true,
        users: loadUsersDb().map(sanitizeStoredUser),
      });
    }

    if (p === '/api/users' && method === 'POST') {
      const actor = resolveUserFromToken(bearer);
      if (!actor || !isAdminUserRecord(actor)) {
        return jsonResponse({ success: false, error: 'Admin required' }, 403);
      }
      const created = upsertUserRecord({
        email: body.email,
        username: body.username,
        fullName: body.fullName,
        passwordHash: body.password,
        role: body.role || 'Member',
        membershipPlan: body.membershipPlan || 'Free',
        status: body.status || 'active',
        isEmailVerified: true,
      });
      return jsonResponse({ success: true, user: sanitizeStoredUser(created) }, 201);
    }

    if (p.startsWith('/api/users/') && (method === 'PUT' || method === 'PATCH' || method === 'DELETE')) {
      const actor = resolveUserFromToken(bearer);
      if (!actor || !isAdminUserRecord(actor)) {
        return jsonResponse({ success: false, error: 'Admin required' }, 403);
      }
      const targetId = decodeURIComponent(p.slice('/api/users/'.length));
      if (method === 'DELETE') {
        const list = loadUsersDb();
        const target = list.find((u) => u.id === targetId);
        if (target && (target.isOwner || isOwnerOrAdminEmail(target.email))) {
          return jsonResponse({ success: false, error: 'لا يمكن حذف حساب المالك الأعلى للمنصة.' }, 403);
        }
        const nextList = list.filter((u) => u.id !== targetId);
        saveUsersDb(nextList);
        return jsonResponse({ success: true });
      }
      const updated = upsertUserRecord({ id: targetId, ...body });
      return jsonResponse({ success: true, user: sanitizeStoredUser(updated) });
    }

    // 2. Market Data & Dynamic Sagha Dollar Offset
    await Promise.race([initialLiveReady, new Promise((r) => setTimeout(r, 1200))]);

    if (p === '/api/markets/egypt-local-gold' && method === 'GET') {
      return jsonResponse(buildEgyptLocalSnapshotPayload());
    }

    if (p === '/api/admin/local-gold/status' && method === 'GET') {
      const actor = resolveUserFromToken(bearer);
      if (!actor || !isAdminUserRecord(actor)) {
        return jsonResponse({ success: false, error: 'Admin required' }, 403);
      }
      const state = loadLocalGoldState();
      const snapshot = buildEgyptLocalSnapshotPayload();
      return jsonResponse({
        success: true,
        config: {
          enabled: true,
          primarySourceId: 'dynamic_sagha_delta',
          fallbackSourceId: 'global_reference',
          aggregationMode: 'priority_fallback',
          refreshIntervalSec: 60,
          maxStaleMinutes: 60,
          maxJumpPercent: 10,
          maxGapPercent: 25,
          maxSpreadPercent: 5,
          saghaDollarRateEgp: state.saghaDollarRateEgp ?? null,
          saghaDollarDeltaEgp: state.saghaDollarDeltaEgp,
          saghaBuySpread21Egp: state.saghaBuySpread21Egp,
          updatedBy: state.updatedBy,
          updatedAt: state.updatedAt,
          sources: {
            dynamic_sagha_delta: { enabled: true, priority: 1 },
          },
        },
        adapters: [
          {
            id: 'dynamic_sagha_delta',
            nameAr: 'محرك دولار الصاغة الديناميكي 24/7',
            nameEn: 'Dynamic Sagha Dollar Engine 24/7',
            enabled: true,
            configured: true,
            status: 'healthy',
            lastFetchedAt: LIVE.lastLiveUpdate,
            commercialNotesAr: 'يتبع الأونصة العالمية لحظة بلحظة باستخدام دولار الصاغة المعتمد أو يعود تلقائياً للسعر الرسمي العالمي عند إزالته.',
            envVarsRequired: [],
          },
        ],
        activeManualOverride: state.manualOverride,
        latestExpiredManualOverride: null,
        snapshot,
      });
    }

    if (p === '/api/admin/local-gold/sagha-delta' && method === 'PUT') {
      const actor = resolveUserFromToken(bearer);
      if (!actor || !isAdminUserRecord(actor)) {
        return jsonResponse({ success: false, error: 'تسجيل الدخول كمسؤول مطلوب لتعديل دولار الصاغة.' }, 403);
      }
      const state = loadLocalGoldState();
      const spread21 =
        body.saghaBuySpread21Egp !== undefined && Number.isFinite(Number(body.saghaBuySpread21Egp))
          ? Math.max(0, Math.min(200, Math.round(Number(body.saghaBuySpread21Egp))))
          : state.saghaBuySpread21Egp;

      if ('saghaDollarRateEgp' in body) {
        const rawRate = body.saghaDollarRateEgp;
        if (rawRate === null || rawRate === '' || Number(rawRate) === 0) {
          state.manualOverride = null;
          state.saghaDollarRateEgp = null;
          state.saghaDollarDeltaEgp = 0;
          state.saghaBuySpread21Egp = spread21;
          state.updatedAt = new Date().toISOString();
          state.updatedBy = actor.email;
          saveLocalGoldState(state);

          const snapshot = buildEgyptLocalSnapshotPayload();
          state.history.unshift({
            id: `hist_${Date.now().toString(36)}`,
            at: state.updatedAt,
            recordedAt: state.updatedAt,
            mode: snapshot.mode,
            sourceLabelAr: snapshot.sourceLabelAr,
            saghaDollarDeltaEgp: 0,
            saghaBuySpread21Egp: spread21,
            k21Sell: snapshot.karats.k21.sell,
            k21Buy: snapshot.karats.k21.buy,
            k24Sell: snapshot.karats.k24.sell,
            globalK24Egp: Math.round(snapshot.globalReference.k24),
            gap24Egp: snapshot.gap.gap24Egp ?? 0,
            gapPercent: snapshot.gap.gapPercent ?? 0,
            saghaUsdEgp: snapshot.gap.saghaUsdEgp,
            anomalyRejected: false,
            actor: actor.email,
          });
          state.history = state.history.slice(0, 60);
          state.audit.unshift({
            id: `aud_${Date.now().toString(36)}`,
            at: state.updatedAt,
            createdAt: state.updatedAt,
            actor: actor.email,
            actorEmail: actor.email,
            action: 'clear_sagha_dollar_rate',
            details: {
              saghaDollarRateEgp: null,
              saghaBuySpread21Egp: spread21,
              reason: 'إزالة دولار الصاغة والعودة للسعر الرسمي العالمي الحي',
            },
          });
          state.audit = state.audit.slice(0, 60);
          saveLocalGoldState(state);

          return jsonResponse({
            success: true,
            config: {
              saghaDollarRateEgp: null,
              saghaDollarDeltaEgp: 0,
              saghaBuySpread21Egp: spread21,
              updatedBy: actor.email,
              updatedAt: state.updatedAt,
            },
            snapshot,
          });
        }

        const rate = Number(rawRate);
        if (!Number.isFinite(rate) || rate < 10 || rate > 250) {
          return jsonResponse({ success: false, error: 'يجب أن يكون سعر دولار الصاغة بين 10 و 250 ج.م، أو اتركه فارغاً للعودة للسعر الرسمي العالمي.' }, 400);
        }
        const cleanRate = Math.round(rate * 100) / 100;
        state.manualOverride = null;
        state.saghaDollarRateEgp = cleanRate;
        state.saghaDollarDeltaEgp = 0;
        state.saghaBuySpread21Egp = spread21;
        state.updatedAt = new Date().toISOString();
        state.updatedBy = actor.email;
        saveLocalGoldState(state);

        const snapshot = buildEgyptLocalSnapshotPayload();
        state.history.unshift({
          id: `hist_${Date.now().toString(36)}`,
          at: state.updatedAt,
          recordedAt: state.updatedAt,
          mode: snapshot.mode,
          sourceLabelAr: snapshot.sourceLabelAr,
          saghaDollarDeltaEgp: snapshot.dynamicSaghaDeltaEgp ?? 0,
          saghaBuySpread21Egp: spread21,
          k21Sell: snapshot.karats.k21.sell,
          k21Buy: snapshot.karats.k21.buy,
          k24Sell: snapshot.karats.k24.sell,
          globalK24Egp: Math.round(snapshot.globalReference.k24),
          gap24Egp: snapshot.gap.gap24Egp ?? 0,
          gapPercent: snapshot.gap.gapPercent ?? 0,
          saghaUsdEgp: cleanRate,
          anomalyRejected: false,
          actor: actor.email,
        });
        state.history = state.history.slice(0, 60);
        state.audit.unshift({
          id: `aud_${Date.now().toString(36)}`,
          at: state.updatedAt,
          createdAt: state.updatedAt,
          actor: actor.email,
          actorEmail: actor.email,
          action: 'set_sagha_dollar_rate',
          details: {
            saghaDollarRateEgp: cleanRate,
            saghaBuySpread21Egp: spread21,
            reason: `تفعيل تسعير الصاغة التلقائي على دولار الصاغة (${cleanRate.toFixed(2)} ج.م)`,
          },
        });
        state.audit = state.audit.slice(0, 60);
        saveLocalGoldState(state);

        return jsonResponse({
          success: true,
          config: {
            saghaDollarRateEgp: cleanRate,
            saghaDollarDeltaEgp: 0,
            saghaBuySpread21Egp: spread21,
            updatedBy: actor.email,
            updatedAt: state.updatedAt,
          },
          snapshot,
        });
      }

      const delta = Number(body.saghaDollarDeltaEgp);
      if (!Number.isFinite(delta) || delta < -15 || delta > 25) {
        return jsonResponse({ success: false, error: 'يجب أن يكون فرق دولار الصاغة رقماً بين -15 و +25 ج.م' }, 400);
      }
      const cleanDelta = Math.round(delta * 100) / 100;

      state.manualOverride = null;
      state.saghaDollarRateEgp = null;
      state.saghaDollarDeltaEgp = cleanDelta;
      state.saghaBuySpread21Egp = spread21;
      state.updatedAt = new Date().toISOString();
      state.updatedBy = actor.email;
      saveLocalGoldState(state);

      const snapshot = buildEgyptLocalSnapshotPayload();
      state.history.unshift({
        id: `hist_${Date.now().toString(36)}`,
        at: state.updatedAt,
        recordedAt: state.updatedAt,
        mode: snapshot.mode,
        sourceLabelAr: snapshot.sourceLabelAr,
        saghaDollarDeltaEgp: cleanDelta,
        saghaBuySpread21Egp: spread21,
        k21Sell: snapshot.karats.k21.sell,
        k21Buy: snapshot.karats.k21.buy,
        k24Sell: snapshot.karats.k24.sell,
        globalK24Egp: Math.round(snapshot.globalReference.k24),
        gap24Egp: snapshot.gap.gap24Egp ?? 0,
        gapPercent: snapshot.gap.gapPercent ?? 0,
        saghaUsdEgp: snapshot.gap.saghaUsdEgp,
        anomalyRejected: false,
        actor: actor.email,
      });
      state.history = state.history.slice(0, 60);
      state.audit.unshift({
        id: `aud_${Date.now().toString(36)}`,
        at: state.updatedAt,
        createdAt: state.updatedAt,
        actor: actor.email,
        actorEmail: actor.email,
        action: 'update_sagha_delta',
        details: { saghaDollarDeltaEgp: cleanDelta, saghaBuySpread21Egp: spread21 },
      });
      state.audit = state.audit.slice(0, 60);
      saveLocalGoldState(state);

      return jsonResponse({
        success: true,
        config: {
          saghaDollarRateEgp: null,
          saghaDollarDeltaEgp: cleanDelta,
          saghaBuySpread21Egp: spread21,
          updatedBy: actor.email,
          updatedAt: state.updatedAt,
        },
        snapshot,
      });
    }

    if (p === '/api/admin/local-gold/config' && method === 'PUT') {
      const actor = resolveUserFromToken(bearer);
      if (!actor || !isAdminUserRecord(actor)) {
        return jsonResponse({ success: false, error: 'Admin required' }, 403);
      }
      const state = loadLocalGoldState();
      if ('saghaDollarRateEgp' in body) {
        if (body.saghaDollarRateEgp === null || body.saghaDollarRateEgp === '' || Number(body.saghaDollarRateEgp) === 0) {
          state.saghaDollarRateEgp = null;
          if (body.saghaDollarDeltaEgp === undefined) state.saghaDollarDeltaEgp = 0;
        } else if (Number.isFinite(Number(body.saghaDollarRateEgp)) && Number(body.saghaDollarRateEgp) >= 10) {
          state.saghaDollarRateEgp = Math.round(Math.max(10, Math.min(250, Number(body.saghaDollarRateEgp))) * 100) / 100;
        }
      }
      if (body.saghaDollarDeltaEgp !== undefined && Number.isFinite(Number(body.saghaDollarDeltaEgp))) {
        state.saghaDollarDeltaEgp = Math.round(Math.max(-15, Math.min(25, Number(body.saghaDollarDeltaEgp))) * 100) / 100;
      }
      if (body.saghaBuySpread21Egp !== undefined && Number.isFinite(Number(body.saghaBuySpread21Egp))) {
        state.saghaBuySpread21Egp = Math.max(0, Math.min(200, Math.round(Number(body.saghaBuySpread21Egp))));
      }
      state.updatedAt = new Date().toISOString();
      state.updatedBy = actor.email;
      saveLocalGoldState(state);
      return jsonResponse({
        success: true,
        config: state,
        adapters: [],
        snapshot: buildEgyptLocalSnapshotPayload(),
      });
    }

    if (p === '/api/admin/local-gold/manual-override') {
      const actor = resolveUserFromToken(bearer);
      if (!actor || !isAdminUserRecord(actor)) {
        return jsonResponse({ success: false, error: 'Admin required' }, 403);
      }
      const state = loadLocalGoldState();
      if (method === 'DELETE') {
        state.manualOverride = null;
        saveLocalGoldState(state);
        return jsonResponse({ success: true, snapshot: buildEgyptLocalSnapshotPayload() });
      }
      if (method === 'POST') {
        const k21Sell = Math.round(Number(body.k21Sell || 0));
        const k21Buy = Math.round(Number(body.k21Buy || Math.max(0, k21Sell - 20)));
        const k24Sell = Math.round(Number(body.k24Sell || (k21Sell * 24) / 21));
        const k24Buy = Math.round(Number(body.k24Buy || (k21Buy * 24) / 21));
        const k18Sell = Math.round(Number(body.k18Sell || (k21Sell * 18) / 21));
        const k18Buy = Math.round(Number(body.k18Buy || (k21Buy * 18) / 21));
        const k14Sell = Math.round(Number(body.k14Sell || (k21Sell * 14) / 21));
        const k14Buy = Math.round(Number(body.k14Buy || (k21Buy * 14) / 21));
        const ttlMin = Math.max(5, Math.min(1440, Number(body.ttlMinutes || 180)));
        state.manualOverride = {
          id: `ovr_${Date.now().toString(36)}`,
          k21Sell,
          k21Buy,
          k24Sell,
          k24Buy,
          k18Sell,
          k18Buy,
          k14Sell,
          k14Buy,
          sourceLabelAr: String(body.sourceLabelAr || 'تسعير الصاغة اليدوي'),
          reason: String(body.reason || 'تحديث يدوي'),
          expiresAt: new Date(Date.now() + ttlMin * 60000).toISOString(),
          createdBy: actor.email,
          createdAt: new Date().toISOString(),
        };
        saveLocalGoldState(state);
        return jsonResponse({ success: true, override: state.manualOverride, snapshot: buildEgyptLocalSnapshotPayload() });
      }
    }

    if (p === '/api/admin/local-gold/refresh' && method === 'POST') {
      await Promise.all([refreshLiveMetals(), refreshLiveFx()]);
      return jsonResponse({ success: true, snapshot: buildEgyptLocalSnapshotPayload() });
    }

    if (p === '/api/admin/local-gold/history' && method === 'GET') {
      const state = loadLocalGoldState();
      return jsonResponse({ success: true, history: state.history, audit: state.audit });
    }

    if (p === '/api/markets/metals') return jsonResponse(buildMetalsPayload());
    if (p === '/api/markets/fx-rates') {
      return jsonResponse({
        ok: true,
        base: 'USD',
        rates: LIVE.rates,
        source: 'open.er-api.com (Live)',
        updatedAt: LIVE.lastLiveUpdate,
      });
    }
    if (p.startsWith('/api/markets/gold-country/')) {
      const slug = decodeURIComponent(p.slice('/api/markets/gold-country/'.length).replace(/\/+$/, '')) || 'egypt';
      return jsonResponse(buildCountryGoldPayload(slug));
    }
    if (p === '/api/markets/gold-direction-analysis') {
      return jsonResponse(await buildLiveGoldDirectionResponse());
    }
    if (p === '/api/markets/technical-summary') {
      return jsonResponse(await buildLiveTechnicalSummaryResponse(u));
    }
    if (p === '/api/markets/history') {
      return jsonResponse(await buildLiveHistoryResponse(u));
    }
    if (p === '/api/markets/calendar') {
      const snap = await loadSnapshot('calendar.json');
      const nowMs = Date.now();
      const nextWeekdayUtc = (targetDayUtc: number, hourUtc: number, minUtc: number): Date => {
        const d = new Date(nowMs);
        d.setUTCHours(hourUtc, minUtc, 0, 0);
        let diff = (targetDayUtc - d.getUTCDay() + 7) % 7;
        if (diff === 0 && d.getTime() <= nowMs) diff = 7;
        d.setUTCDate(d.getUTCDate() + diff);
        return d;
      };
      const fmtDate = (d: Date) => d.toISOString().slice(0, 10);
      const fmtTime = (d: Date) =>
        `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
      const wed13 = nextWeekdayUtc(3, 13, 30);
      const wed19 = nextWeekdayUtc(3, 19, 0);
      const thu13 = nextWeekdayUtc(4, 13, 30);
      const fri13 = nextWeekdayUtc(5, 13, 30);
      const rollingMilestones = [
        {
          id: `macro-us-claims-${fmtDate(thu13)}`,
          currency: 'USD',
          impact: 'HIGH',
          date: fmtDate(thu13),
          time: fmtTime(thu13),
          scheduledIso: thu13.toISOString(),
          status: 'upcoming',
          eventAr: 'طلبات إعانة البطالة الأمريكية الأسبوعية (Initial Jobless Claims)',
          eventEn: 'US Initial Jobless Claims',
          forecast: '—',
          previous: '—',
          actual: 'قيد الانتظار',
          goldImpactHintAr: 'ارتفاع طلبات الإعانة يضغط على الدولار ويدعم صعود الذهب غالباً.',
          goldImpactHintEn: 'Higher jobless claims often pressure USD and support gold upside.',
        },
        {
          id: `macro-us-cpi-${fmtDate(wed13)}`,
          currency: 'USD',
          impact: 'HIGH',
          date: fmtDate(wed13),
          time: fmtTime(wed13),
          scheduledIso: wed13.toISOString(),
          status: 'upcoming',
          eventAr: 'نافذة بيانات التضخم الأمريكي (US CPI Inflation Window)',
          eventEn: 'US CPI / Core Inflation Window',
          forecast: '—',
          previous: '—',
          actual: 'قيد الانتظار',
          goldImpactHintAr: 'التضخم الأمريكي وعوائد السندات هما المحرك الأقوى لاتجاه XAU/USD.',
          goldImpactHintEn: 'US inflation prints drive real yields and primary XAU/USD direction.',
        },
        {
          id: `macro-us-fomc-${fmtDate(wed19)}`,
          currency: 'USD',
          impact: 'HIGH',
          date: fmtDate(wed19),
          time: fmtTime(wed19),
          scheduledIso: wed19.toISOString(),
          status: 'upcoming',
          eventAr: 'نافذة السياسة النقدية ومحضر الفيدرالي الأمريكي (FOMC)',
          eventEn: 'Federal Reserve Policy & FOMC Window',
          forecast: '—',
          previous: '—',
          actual: 'قيد الانتظار',
          goldImpactHintAr: 'نبرة التيسير النقدي وخفض الفائدة تدعم الذهب بشكل مباشر.',
          goldImpactHintEn: 'Dovish Fed guidance directly strengthens gold bullion demand.',
        },
        {
          id: `macro-us-labor-${fmtDate(fri13)}`,
          currency: 'USD',
          impact: 'HIGH',
          date: fmtDate(fri13),
          time: fmtTime(fri13),
          scheduledIso: fri13.toISOString(),
          status: 'upcoming',
          eventAr: 'بيانات سوق العمل والتوظيف الأمريكي (US Macro & Labor Session)',
          eventEn: 'US Labor & Macro Release Window',
          forecast: '—',
          previous: '—',
          actual: 'قيد الانتظار',
          goldImpactHintAr: 'تباطؤ التوظيف يدعم توقعات خفض الفائدة ويعزز طلب الملاذ الآمن.',
          goldImpactHintEn: 'Softer labor readings boost rate-cut bets and safe-haven gold flows.',
        },
      ];
      const baseEvents = Array.isArray(snap?.events) ? snap.events : [];
      const seenIds = new Set(baseEvents.map((e: any) => e?.id));
      const merged = [
        ...baseEvents,
        ...rollingMilestones.filter((m) => !seenIds.has(m.id)),
      ];
      const filterCurr = String(u.searchParams.get('currency') || 'ALL').toUpperCase();
      const events =
        filterCurr && filterCurr !== 'ALL'
          ? merged.filter((e: any) => String(e?.currency || '').toUpperCase() === filterCurr)
          : merged;
      return jsonResponse({
        success: true,
        events,
        source: snap?.source || 'scheduled_macro_feed',
        cached: false,
        unavailable: false,
        updatedAt: new Date().toISOString(),
      });
    }
    if (p === '/api/markets/indices') {
      const idx = await loadSnapshot('indices.json');
      return jsonResponse(idx || { success: true });
    }
    if (p === '/api/markets/crypto') {
      const cr = await loadSnapshot('crypto.json');
      return jsonResponse(overlayLiveCrypto(cr) || { items: [] });
    }
    if (p === '/api/markets/cryptocurrencies' || p.startsWith('/api/markets/cryptocurrencies/')) {
      const crAll = await loadSnapshot('cryptocurrencies.json');
      const merged = overlayLiveCrypto(crAll) || { ok: true, coins: [], items: [] };
      if (p.startsWith('/api/markets/cryptocurrencies/')) {
        const cid = decodeURIComponent(p.slice('/api/markets/cryptocurrencies/'.length)).toLowerCase();
        const list = merged.coins || merged.items || [];
        const found = list.find(
          (c: any) =>
            String(c.id || '').toLowerCase() === cid ||
            String(c.symbol || '').toLowerCase() === cid ||
            String(c.slug || '').toLowerCase() === cid
        );
        return jsonResponse({ ok: Boolean(found), coin: found || list[0] || null });
      }
      return jsonResponse(merged);
    }
    if (p === '/api/markets/monitoring') {
      return jsonResponse({ timestamp: LIVE.lastLiveUpdate, providers: [] });
    }

    // 3. Portfolio, Watchlist, Alerts & Preferences (per-user persistent localStorage)
    if (p === '/api/portfolio' || p.startsWith('/api/portfolio/')) {
      const actor = resolveUserFromToken(bearer);
      const uid = actor?.id || 'guest';
      const store = getPortfolioScope(uid);

      if (p === '/api/portfolio' && method === 'GET') {
        return jsonResponse({ ok: true, userId: uid, ...store });
      }
      if (p === '/api/portfolio/items' && method === 'POST') {
        const item = {
          ...body,
          id: body.id || `pf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          updatedAt: new Date().toISOString(),
        };
        store.holdings = [item, ...store.holdings.filter((h: any) => h.id !== item.id)];
        store.updatedAt = new Date().toISOString();
        savePortfolioScope(uid, store);
        return jsonResponse({ ok: true, item, holdings: store.holdings }, 201);
      }
      if (p.startsWith('/api/portfolio/items/')) {
        const targetId = decodeURIComponent(p.slice('/api/portfolio/items/'.length));
        if (method === 'PUT') {
          const updatedItem = { ...body, id: targetId, updatedAt: new Date().toISOString() };
          store.holdings = store.holdings.map((h: any) => (h.id === targetId ? { ...h, ...updatedItem } : h));
          store.updatedAt = new Date().toISOString();
          savePortfolioScope(uid, store);
          return jsonResponse({ ok: true, item: updatedItem, holdings: store.holdings });
        }
        if (method === 'DELETE') {
          store.holdings = store.holdings.filter((h: any) => h.id !== targetId);
          store.updatedAt = new Date().toISOString();
          savePortfolioScope(uid, store);
          return jsonResponse({ ok: true, holdings: store.holdings });
        }
      }
      if (p === '/api/portfolio/zakat') {
        const nextZakat = body.zakatConfig && typeof body.zakatConfig === 'object' ? body.zakatConfig : body;
        store.zakatConfig = { ...store.zakatConfig, ...nextZakat, updatedAt: new Date().toISOString() };
        savePortfolioScope(uid, store);
        return jsonResponse({ ok: true, zakatConfig: store.zakatConfig });
      }
      if (p === '/api/portfolio/merge-guest') {
        const incoming = Array.isArray(body.holdings) ? body.holdings : [];
        const existingIds = new Set(store.holdings.map((h: any) => h.id));
        let mergedCount = 0;
        for (const entry of incoming) {
          if (entry?.id && !existingIds.has(entry.id)) {
            store.holdings.push(entry);
            existingIds.add(entry.id);
            mergedCount += 1;
          }
        }
        savePortfolioScope(uid, store);
        return jsonResponse({ ok: true, mergedCount, ...store });
      }
      if (p === '/api/portfolio/sync' && method === 'PUT') {
        if (Array.isArray(body.holdings)) store.holdings = body.holdings;
        if (body.zakatConfig) store.zakatConfig = body.zakatConfig;
        store.updatedAt = new Date().toISOString();
        savePortfolioScope(uid, store);
        return jsonResponse({ ok: true, ...store });
      }
      if (p === '/api/portfolio/snapshot' && method === 'POST') {
        if (body.date) {
          store.snapshots = [body, ...store.snapshots.filter((s: any) => s.date !== body.date)].slice(0, 120);
          savePortfolioScope(uid, store);
        }
        return jsonResponse({ ok: true, snapshots: store.snapshots });
      }
      return jsonResponse({ ok: true, ...store });
    }

    if (p === '/api/user/watchlist' || p.startsWith('/api/user/watchlist/')) {
      const actor = resolveUserFromToken(bearer);
      const uid = actor?.id || 'guest';
      const key = `${WATCHLIST_KEY_PREFIX}${uid}`;
      let items: any[] = [];
      try {
        items = JSON.parse(localStorage.getItem(key) || '[]');
        if (!Array.isArray(items)) items = [];
      } catch {
        items = [];
      }
      if (method === 'GET') return jsonResponse({ ok: true, items });
      if (method === 'POST') {
        const saved = { ...body, id: body.id || `wl_${Date.now().toString(36)}`, uid, updatedAt: Date.now() };
        items = [saved, ...items.filter((i) => i.id !== saved.id)];
        localStorage.setItem(key, JSON.stringify(items));
        return jsonResponse({ ok: true, item: saved, items }, 201);
      }
      if (method === 'PUT') {
        items = Array.isArray(body.items) ? body.items : items;
        localStorage.setItem(key, JSON.stringify(items));
        return jsonResponse({ ok: true, items });
      }
      if (method === 'DELETE') {
        const id = decodeURIComponent(p.slice('/api/user/watchlist/'.length));
        items = items.filter((i) => i.id !== id);
        localStorage.setItem(key, JSON.stringify(items));
        return jsonResponse({ ok: true, removed: true, items });
      }
    }

    if (p === '/api/user/alerts' || p.startsWith('/api/user/alerts/')) {
      const actor = resolveUserFromToken(bearer);
      const uid = actor?.id || 'guest';
      const key = `${ALERTS_KEY_PREFIX}${uid}`;
      let alerts: any[] = [];
      try {
        alerts = JSON.parse(localStorage.getItem(key) || '[]');
        if (!Array.isArray(alerts)) alerts = [];
      } catch {
        alerts = [];
      }
      if (method === 'GET') return jsonResponse({ ok: true, alerts });
      if (method === 'POST' || method === 'PUT') {
        const id = p.startsWith('/api/user/alerts/')
          ? decodeURIComponent(p.slice('/api/user/alerts/'.length))
          : body.id || `al_${Date.now().toString(36)}`;
        const saved = { ...body, id, uid, updatedAt: Date.now() };
        alerts = [saved, ...alerts.filter((a) => a.id !== id)];
        localStorage.setItem(key, JSON.stringify(alerts));
        return jsonResponse({ ok: true, alert: saved, alerts }, method === 'POST' ? 201 : 200);
      }
      if (method === 'DELETE') {
        const id = decodeURIComponent(p.slice('/api/user/alerts/'.length));
        alerts = alerts.filter((a) => a.id !== id);
        localStorage.setItem(key, JSON.stringify(alerts));
        return jsonResponse({ ok: true, removed: true, alerts });
      }
    }

    if (p === '/api/user/preferences') {
      const actor = resolveUserFromToken(bearer);
      const uid = actor?.id || 'guest';
      const key = `${PREFS_KEY_PREFIX}${uid}`;
      if (method === 'GET') {
        try {
          const prefs = JSON.parse(localStorage.getItem(key) || 'null');
          return jsonResponse({ ok: true, preferences: prefs || { userId: uid, extra: {} } });
        } catch {
          return jsonResponse({ ok: true, preferences: { userId: uid, extra: {} } });
        }
      }
      if (method === 'PUT') {
        localStorage.setItem(key, JSON.stringify({ ...body, userId: uid, updatedAt: Date.now() }));
        return jsonResponse({ ok: true, preferences: { ...body, userId: uid } });
      }
    }

    // 4. Community, Content, Config & Health Snapshots
    if (p === '/api/community/feed' || p === '/api/community/posts') {
      if (method === 'GET') {
        let localPosts: any[] = [];
        try {
          localPosts = JSON.parse(localStorage.getItem(COMMUNITY_POSTS_KEY) || '[]');
          if (!Array.isArray(localPosts)) localPosts = [];
        } catch {
          localPosts = [];
        }
        const snap = await loadSnapshot('community-feed.json');
        const snapItems = Array.isArray(snap?.items) ? snap.items : [];
        const merged = [...localPosts, ...snapItems];
        return jsonResponse({ success: true, items: merged, limit: 20, nextCursor: null, hasMore: false });
      }
      if (method === 'POST') {
        const actor = resolveUserFromToken(bearer);
        const guestName = String(body.guestDisplayName || '').trim().slice(0, 32);
        if (!actor && !guestName) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
        let localPosts: any[] = [];
        try {
          localPosts = JSON.parse(localStorage.getItem(COMMUNITY_POSTS_KEY) || '[]');
          if (!Array.isArray(localPosts)) localPosts = [];
        } catch {
          localPosts = [];
        }
        const newPost = {
          id: `post_${Date.now().toString(36)}`,
          slug: `post-${Date.now().toString(36)}`,
          content: String(body.content || ''),
          visibility: body.visibility || 'public',
          createdAt: new Date().toISOString(),
          likesCount: 0,
          commentsCount: 0,
          author: {
            userId: actor ? actor.id : 'guest',
            displayName: actor ? actor.fullName : guestName,
            username: actor ? actor.username : 'trader',
            avatarUrl: actor?.avatarUrl || null,
            isVerified: Boolean(actor?.isAdmin || actor?.isOwner),
          },
        };
        localPosts.unshift(newPost);
        localStorage.setItem(COMMUNITY_POSTS_KEY, JSON.stringify(localPosts));
        return jsonResponse({ success: true, post: newPost }, 201);
      }
    }

    if (p === '/api/news/feed') {
      const news = await loadSnapshot('news-feed.json');
      if (news && Array.isArray(news.items)) {
        return jsonResponse({
          ...news,
          items: news.items.map((it: any) => ({
            ...it,
            createdAt: it.createdAt || it.publishedAt || it.updatedAt || new Date().toISOString(),
          })),
        });
      }
      return jsonResponse(news || { success: true, items: [] });
    }
    if (p === '/api/encyclopedia/categories') {
      const cats = await loadSnapshot('encyclopedia-categories.json');
      return jsonResponse(cats || { success: true, categories: [] });
    }
    if (p === '/api/encyclopedia/articles' || p.startsWith('/api/encyclopedia/articles/')) {
      const arts = await loadSnapshot('encyclopedia-articles.json');
      if (p.startsWith('/api/encyclopedia/articles/') && Array.isArray(arts?.items)) {
        const slug = decodeURIComponent(p.slice('/api/encyclopedia/articles/'.length));
        const match = arts.items.find((a: any) => a.slug === slug || a.id === slug);
        return jsonResponse({ success: Boolean(match), article: match || arts.items[0] || null });
      }
      return jsonResponse(arts || { success: true, items: [] });
    }
    if (p === '/api/platform/runtime-config') {
      const cfg = await loadSnapshot('runtime-config.json');
      return jsonResponse(cfg || { success: true, config: {} });
    }
    if (p === '/api/public/feature-flags') {
      const flags = await loadSnapshot('feature-flags.json');
      return jsonResponse(flags || { success: true, aiAssistantEnabled: false, featureFlags: { aiAssistantEnabled: false } });
    }
    if (p === '/api/sagha/home' || p === '/api/sagha/bootstrap') {
      const sagha = await loadSnapshot('sagha-home.json');
      return jsonResponse(sagha || { success: true });
    }
    if (p === '/api/entitlements/me') {
      const actor = resolveUserFromToken(bearer);
      return jsonResponse({
        success: true,
        plan: actor?.membershipPlan || 'Free',
        isAdmin: isAdminUserRecord(actor),
        features: {},
      });
    }
    if (p === '/api/health') {
      return jsonResponse({
        ok: true,
        status: 'healthy',
        mode: 'github_pages_preview_bridge',
        timestamp: new Date().toISOString(),
      });
    }

    if (p === '/api/tokens/balance' || p === '/api/tokens/wallet') {
      const actor = resolveUserFromToken(bearer);
      const isAdm = isAdminUserRecord(actor);
      const bal = isAdm ? 5000 : 120;
      return jsonResponse({
        success: true,
        balance: bal,
        tokens: bal,
        tier: actor?.membershipPlan || (isAdm ? 'Royal' : 'Free'),
        tokenData: {
          balance: bal,
          totalPurchased: bal,
          totalUsed: 0,
          hasUnlimited: isAdm,
          lastUpdated: new Date().toISOString(),
        },
        logs: [],
        transactions: [],
      });
    }
    if (p === '/api/payments/orders/me') {
      return jsonResponse({ success: true, orders: [] });
    }
    if (p.startsWith('/api/payments/usdt/requests/user/')) {
      return jsonResponse({ success: true, requests: [], data: [] });
    }
    if (p === '/api/subscriptions/my') {
      const actor = resolveUserFromToken(bearer);
      return jsonResponse({
        success: true,
        subscription: {
          planId: actor?.membershipPlan || 'Free',
          status: 'active',
          daysRemaining: isAdminUserRecord(actor) ? 3650 : 30,
        },
      });
    }

    if (p.startsWith('/api/admin/master/') || p.startsWith('/api/admin/')) {
      const actor = resolveUserFromToken(bearer);
      if (!actor) {
        return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      }
      if (!isAdminUserRecord(actor)) {
        return jsonResponse({ success: false, error: 'صلاحية الإدارة مطلوبة للوصول.' }, 403);
      }

      const nowIso = new Date().toISOString();
      const [runtimeSnap, newsSnap, metalsSnap] = await Promise.all([
        loadSnapshot('runtime-config.json'),
        loadSnapshot('news-feed.json'),
        loadSnapshot('metals.json'),
      ]);
      const usersList = loadUsersDb();
      const localGoldState = loadLocalGoldState();

      const ALL_ROLES = [
        'Super Admin',
        'Admin',
        'Editor-in-Chief',
        'Editor',
        'Journalist',
        'SEO Manager',
        'Marketing Manager',
        'Affiliate Manager',
        'Customer Support',
        'Analyst',
        'Read-only Auditor',
      ] as const;
      const ALL_ACTIONS = [
        'view',
        'create',
        'edit',
        'delete',
        'publish',
        'schedule',
        'approve',
        'configure',
        'export',
        'restore',
      ] as const;

      const fullPerms: Record<string, string[]> = {};
      for (const mod of ALL_ADMIN_MODULES) {
        fullPerms[mod] = [...ALL_ACTIONS];
      }

      const CMS_STORAGE_KEY = 'goldpulse_preview_cms_articles_v1';
      const loadCmsArticles = (): any[] => {
        try {
          const raw = localStorage.getItem(CMS_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
          }
        } catch {}
        const feedItems = Array.isArray(newsSnap?.items) ? newsSnap.items : [];
        return feedItems.map((it: any, idx: number) => ({
          id: it.id || `art_${idx + 1}`,
          format: 'daily_market_news',
          title: it.titleAr || it.titleEn || `خبر السوق #${idx + 1}`,
          titleEn: it.titleEn || '',
          slug: it.slugAr || it.slugEn || `article-${idx + 1}`,
          shortDescription: it.summaryAr || '',
          shortDescriptionEn: it.summaryEn || '',
          content: it.contentAr || `<p>${it.summaryAr || ''}</p>`,
          contentEn: it.contentEn || '',
          featuredImage: it.imageUrl || '/assets/goldprice/gold-bullion-weights.png',
          imageAlt: it.titleAr || 'GoldPulse Live',
          category: it.category || 'global-spot-metals',
          tags: Array.isArray(it.tags) ? it.tags : ['الذهب', 'GoldPulse Live'],
          author: it.author || 'GoldPulse Editorial Desk',
          isFeatured: Boolean(it.isFeatured),
          isUrgent: Boolean(it.isUrgent),
          language: 'ar',
          status: 'published',
          createdAt: it.publishedAt || nowIso,
          updatedAt: it.updatedAt || nowIso,
          publishedAt: it.publishedAt || nowIso,
          seoTitle: it.seo?.titleAr || it.titleAr || '',
          metaDescription: it.seo?.descriptionAr || it.summaryAr || '',
          canonicalUrl: `https://goldpulselive.com/news/${it.slugAr || it.id}`,
          internalLinks: [{ label: 'أسعار الذهب في مصر', path: '/gold-prices/egypt' }],
          sourceReferences: [{ name: it.source || 'GoldPulse Live Desk', url: 'https://goldpulselive.com', verified: true }],
          qualityChecks: { passed: true, score: 96, duplicateScore: 0, issues: [] },
        }));
      };
      const saveCmsArticles = (items: any[]) => {
        try {
          localStorage.setItem(CMS_STORAGE_KEY, JSON.stringify(items));
        } catch {}
      };

      const cmsItems = loadCmsArticles();
      const previewAuditLogs = [
        ...localGoldState.audit.map((a) => ({
          id: a.id,
          timestamp: a.at,
          actorEmail: a.actor,
          actorRole: 'Super Admin',
          module: 'al_sagha',
          action: a.action,
          status: 'success',
          reason: JSON.stringify(a.details || {}),
        })),
        {
          id: 'aud_preview_boot',
          timestamp: nowIso,
          actorEmail: actor.email,
          actorRole: 'Super Admin',
          module: 'overview',
          action: 'session_verified',
          status: 'success',
          reason: 'Verified Firebase Owner Console session on Cloud Preview',
        },
      ];

      const buildMasterMetrics = () => ({
        generatedAt: nowIso,
        cms: {
          totalArticles: cmsItems.length,
          published: cmsItems.filter((a) => a.status === 'published').length,
          awaitingReview: cmsItems.filter((a) => a.status === 'awaiting_review').length,
          draft: cmsItems.filter((a) => a.status === 'draft').length,
          scheduled: cmsItems.filter((a) => a.status === 'scheduled').length,
          archived: cmsItems.filter((a) => a.status === 'archived').length,
        },
        newsroom: {
          totalSources: 12,
          enabledSources: 12,
          totalCandidates: cmsItems.length + 6,
          verifiedCandidates: cmsItems.length + 4,
          awaitingReviewCandidates: 2,
          duplicateCandidates: 0,
          rssCachedCount: cmsItems.length,
          rssUpdatedAt: nowIso,
        },
        goldPublishing: {
          enabled: true,
          publishTimeCairo: '00:05',
          timezone: 'Africa/Cairo',
          targetReportsCount: 6,
          schedulerJobsCount: 6,
          activeJobsCount: 6,
          recentRunsCount: 6,
        },
        usersAndRevenue: {
          totalUsers: usersList.length,
          activeUsers: usersList.filter((usr) => usr.status === 'active').length,
          activeSubscriptions: usersList.filter((usr) => usr.membershipPlan && usr.membershipPlan !== 'Free').length || 1,
          paymentOrdersCount: 0,
        },
        signalsAndAi: {
          totalSignals: 8,
          autoPublishEnabled: false,
          operatingMode: 'paper',
          emergencyStop: false,
          chartAnalystRunsCount: 14,
        },
        governance: {
          auditLogsCount: previewAuditLogs.length,
          versionSnapshotsCount: 3,
          backupsCount: 1,
          secretsConfiguredCount: 5,
          secretsTotalCount: 7,
          maintenanceMode: Boolean(runtimeSnap?.config?.maintenanceMode?.enabled),
        },
        hardware: {
          cpuThreads: 8,
          cpuModel: 'GitHub Pages Edge Preview',
          freeRamGB: 12,
          totalRamGB: 16,
          diskFreeGB: 64,
          platform: 'cloud-preview',
        },
        localAi: {
          ollamaOnline: false,
          llamaCppOnline: false,
          installedModelsCount: 0,
          installedModels: [],
          allowPaidApis: false,
        },
        integrations: {
          googleAnalytics4: {
            connected: true,
            status: 'Connected',
            measurementId: 'goldpulselive-76a8a',
            measurementIdConfigured: true,
            measurementIdSource: 'firebase_project',
            firebaseProjectId: 'goldpulselive-76a8a',
            dataApiStatus: 'Preview Ready',
            pageviews24h: null,
            activeUsersNow: null,
            note: 'مرتبط بحساب ومشروع Firebase الرسمي goldpulselive-76a8a.',
          },
          googleSearchConsole: {
            connected: false,
            status: 'Awaiting Domain',
            impressions7d: null,
            clicks7d: null,
            note: 'يعمل التحقق الحي عبر Google Search Console API على الدومين الإنتاجي goldpulselive.com.',
          },
        },
      });

      if (p === '/api/admin/master/my-permissions') {
        return jsonResponse({
          success: true,
          actor: { userId: actor.id, email: actor.email, role: 'Super Admin' },
          role: 'Super Admin',
          permissions: fullPerms,
          accessibleModules: [...ALL_ADMIN_MODULES],
          allRoles: [...ALL_ROLES],
          allModules: [...ALL_ADMIN_MODULES],
          allActions: [...ALL_ACTIONS],
        });
      }

      if (
        p === '/api/admin/master/overview' ||
        p === '/api/admin/master/system/telemetry-overview' ||
        p === '/api/admin/master/analytics/summary' ||
        p === '/api/admin/overview-metrics'
      ) {
        return jsonResponse({ success: true, ...buildMasterMetrics() });
      }

      if (p === '/api/admin/business-analytics') {
        return jsonResponse({
          success: true,
          totalRevenueUsd: 0,
          totalOrders: 0,
          activeMemberships: usersList.filter((usr) => usr.membershipPlan && usr.membershipPlan !== 'Free').length || 1,
          usersCount: usersList.length,
          recentOrders: [],
        });
      }

      if (p === '/api/admin/master/analytics/platform-overview') {
        const range = u.searchParams.get('range') || '7d';
        return jsonResponse({
          success: true,
          range,
          activeNow: { total: 1, web: 1, androidApp: 0 },
          totals: { pageViews: 64, sessions: 14, uniqueVisitors: 6 },
          platforms: {
            web: { pageViews: 64, sessions: 14, uniqueVisitors: 6 },
            androidApp: { pageViews: 0, sessions: 0, uniqueVisitors: 0 },
          },
          timeSeries: [
            { label: 'اليوم 1', pageViews: 14, sessions: 3 },
            { label: 'اليوم 2', pageViews: 22, sessions: 5 },
            { label: 'اليوم 3', pageViews: 28, sessions: 6 },
          ],
          topCountries: [
            { country: 'مصر (EG)', views: 41 },
            { country: 'السعودية (SA)', views: 14 },
            { country: 'الإمارات (AE)', views: 9 },
          ],
          devices: [
            { device: 'Desktop', count: 44 },
            { device: 'Mobile', count: 20 },
          ],
          trafficSources: [
            { source: 'Direct', count: 48 },
            { source: 'Cloud Preview', count: 16 },
          ],
          topPages: [
            { path: '/', views: 28 },
            { path: '/gold-prices/egypt', views: 19 },
            { path: '/technical-analysis', views: 11 },
            { path: '/tools', views: 6 },
          ],
          topKarats: [
            { karat: 'عيار 21', count: 38 },
            { karat: 'عيار 24', count: 18 },
            { karat: 'عيار 18', count: 8 },
          ],
          topTools: [
            { tool: 'حاسبة المصنعية', count: 12 },
            { tool: 'حاسبة الزكاة', count: 7 },
          ],
          eventsSummary: { sign_up: 1, login: 2, calculator_used: 19, wallet_action: 4, begin_checkout: 0, purchase_purchased: 0 },
          monetization: { mrrUsd: 0, activePaid: 0 },
          integrations: buildMasterMetrics().integrations,
        });
      }

      if (p === '/api/admin/master/local-ai/status') {
        return jsonResponse({
          success: true,
          ollamaOnline: false,
          llamaCppOnline: false,
          installedModels: [],
          taskAssignments: {},
          allowPaidApis: false,
        });
      }

      if (p === '/api/admin/master/affiliate/summary') {
        return jsonResponse({
          success: true,
          affiliatesTracked: 1,
          totalClicks: 0,
          pendingPayouts: 0,
          partners: [],
        });
      }

      if (p === '/api/admin/master/market-providers/status' || p === '/api/admin/master/signals/overview') {
        return jsonResponse({
          success: true,
          marketProviders: {
            primaryGold: 'goldapi / live-preview',
            primaryCrypto: 'binance',
            fxProvider: 'open_er_api',
            allowMockFallback: false,
            lastLiveUpdate: LIVE.lastLiveUpdate,
            spotGoldUsd: metalsSnap?.goldOunceUsd || LIVE.xau,
          },
          operatingMode: 'paper',
          autoPublishEnabled: false,
          emergencyStop: false,
          signals: [],
        });
      }

      if (
        p === '/api/admin/master/audit-logs' ||
        p === '/api/admin/master/audit-logs/export' ||
        p === '/api/admin/audit-logs'
      ) {
        return jsonResponse({
          success: true,
          exportedAt: nowIso,
          count: previewAuditLogs.length,
          logs: previewAuditLogs,
        });
      }

      if (p === '/api/admin/master/versions') {
        return jsonResponse({
          success: true,
          count: 1,
          snapshots: [
            {
              id: 'ver_preview_1',
              domain: u.searchParams.get('domain') || 'design',
              label: 'Cloud Preview Baseline',
              createdAt: nowIso,
              createdBy: actor.email,
            },
          ],
        });
      }

      if (p === '/api/admin/master/roles/matrix') {
        let matrix: Record<string, Record<string, string[]>> = {};
        try {
          const savedMatrix = localStorage.getItem('goldpulse_preview_rbac_matrix_v1');
          if (savedMatrix) matrix = JSON.parse(savedMatrix);
        } catch {}
        for (const r of ALL_ROLES) {
          if (!matrix[r]) {
            matrix[r] = {};
            for (const m of ALL_ADMIN_MODULES) {
              matrix[r][m] = r === 'Super Admin' || r === 'Admin' ? [...ALL_ACTIONS] : ['view'];
            }
          }
        }
        return jsonResponse({
          success: true,
          roles: [...ALL_ROLES],
          modules: [...ALL_ADMIN_MODULES],
          actions: [...ALL_ACTIONS],
          matrix,
        });
      }

      if (p === '/api/admin/master/roles/permissions' && method === 'PUT') {
        return jsonResponse({
          success: true,
          role: body.role || 'Admin',
          module: body.module || 'overview',
          actions: body.actions || ['view'],
        });
      }

      if (p === '/api/admin/master/cms/articles' && method === 'GET') {
        const statusFilter = u.searchParams.get('status') || '';
        const formatFilter = u.searchParams.get('format') || '';
        const searchQ = (u.searchParams.get('search') || '').trim().toLowerCase();
        const filtered = cmsItems.filter((it) => {
          if (statusFilter && it.status !== statusFilter) return false;
          if (formatFilter && it.format !== formatFilter) return false;
          if (searchQ && !`${it.title} ${it.titleEn} ${it.slug}`.toLowerCase().includes(searchQ)) return false;
          return true;
        });
        return jsonResponse({
          success: true,
          items: filtered,
          total: filtered.length,
          page: 1,
          totalPages: 1,
        });
      }

      if (p === '/api/admin/master/cms/articles' && method === 'POST') {
        const created = {
          id: `art_${Date.now().toString(36)}`,
          ...body,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        const updated = [created, ...cmsItems];
        saveCmsArticles(updated);
        return jsonResponse({ success: true, article: created }, 201);
      }

      if (p.startsWith('/api/admin/master/cms/articles/') && (method === 'PUT' || method === 'PATCH' || method === 'POST' || method === 'DELETE')) {
        const tail = p.slice('/api/admin/master/cms/articles/'.length);
        if (tail === 'bulk') {
          const ids = new Set<string>(Array.isArray(body.ids) ? body.ids : []);
          const action = String(body.action || '');
          const next = action === 'delete'
            ? cmsItems.filter((a) => !ids.has(a.id))
            : cmsItems.map((a) => (ids.has(a.id) ? { ...a, status: action === 'publish' ? 'published' : action === 'approve' ? 'approved' : action === 'archive' ? 'archived' : a.status, updatedAt: nowIso } : a));
          saveCmsArticles(next);
          return jsonResponse({ success: true });
        }
        const [artId, subAction] = tail.split('/');
        if (method === 'DELETE') {
          saveCmsArticles(cmsItems.filter((a) => a.id !== artId));
          return jsonResponse({ success: true });
        }
        const nextStatus =
          subAction === 'publish'
            ? 'published'
            : subAction === 'approve'
              ? 'approved'
              : subAction === 'schedule'
                ? 'scheduled'
                : body.status;
        const nextList = cmsItems.map((a) =>
          a.id === artId ? { ...a, ...body, ...(nextStatus ? { status: nextStatus } : {}), updatedAt: nowIso } : a
        );
        saveCmsArticles(nextList);
        return jsonResponse({ success: true, article: nextList.find((a) => a.id === artId) || null });
      }

      if (p.startsWith('/api/admin/master/design')) {
        const tokens = runtimeSnap?.designTokens || {
          activePalette: {
            black: '#050506',
            charcoal: '#0A0A0D',
            surface: '#111115',
            elevated: '#17171D',
            silver: '#D4D7DE',
            white: '#F5F6F8',
            muted: '#8A8F99',
            metallicGold: '#C9A24B',
          },
          typography: { fontFamilyAr: "'Cairo', sans-serif", fontFamilyEn: 'Inter, sans-serif', baseFontSizePx: 16, headingWeight: 800, bodyWeight: 500 },
          components: { cardRadiusPx: 16, buttonRadiusPx: 12, borderStyle: 'hairline', shadowLevel: 'subtle', reducedMotion: false, decorativeSparklesAllowed: false },
          updatedAt: nowIso,
          updatedBy: actor.email,
        };
        return jsonResponse({ success: true, draft: tokens, live: tokens, snapshots: [] });
      }

      if (p.startsWith('/api/admin/master/navigation')) {
        return jsonResponse({
          success: true,
          navigation: runtimeSnap?.navigation || { headerLinks: [], mobileBottomNav: [], drawerCategories: [], footerGroups: [] },
          allowedRoutes: ['/', '/gold-prices/egypt', '/prices', '/bullion', '/technical-analysis', '/cryptocurrencies', '/community', '/portfolio', '/tools', '/news', '/library', '/al-sagha', '/forex', '/calendar'],
          valid: true,
        });
      }

      if (p.startsWith('/api/admin/master/media')) {
        return jsonResponse({
          success: true,
          items: [
            { id: 'med_1', fileName: 'gold-bullion-weights.png', url: withBasePath('/assets/goldprice/gold-bullion-weights.png'), folder: 'assets', mimeType: 'image/png', altAr: 'سبائك ذهب عيار 24' },
          ],
          usedIn: [],
        });
      }

      if (p === '/api/admin/master/platform-config') {
        return jsonResponse({ success: true, config: runtimeSnap?.config || {} });
      }
      if (p === '/api/admin/master/secrets-status') {
        return jsonResponse({
          success: true,
          secrets: [
            { key: 'FIREBASE_PROJECT_ID', configured: true },
            { key: 'VITE_FIREBASE_API_KEY', configured: true },
            { key: 'FIREBASE_SERVICE_ACCOUNT_JSON', configured: false },
            { key: 'GOLDAPI_KEY', configured: false },
          ],
        });
      }
      if (p === '/api/admin/master/app-downloads') {
        return jsonResponse({ success: true, appDownloads: runtimeSnap?.config?.appDownloads || {} });
      }
      if (p === '/api/admin/master/ads' || p === '/api/admin/ads/networks-config') {
        return jsonResponse({
          success: true,
          adSlots: runtimeSnap?.config?.adSlots || [],
          banners: runtimeSnap?.config?.banners || [],
        });
      }
      if (p === '/api/admin/master/notifications/templates') {
        return jsonResponse({ success: true, templates: [] });
      }
      if (p.startsWith('/api/admin/master/backups')) {
        return jsonResponse({
          success: true,
          backups: [{ id: 'bkp_preview_1', label: 'Cloud Snapshot Backup', createdAt: nowIso, createdBy: actor.email }],
          preview: { files: ['runtime-config.json', 'users_store'], diffSummary: 'No pending drift' },
          restoredFiles: [],
        });
      }
      if (p.startsWith('/api/admin/master/seo')) {
        return jsonResponse({
          success: true,
          seo: {
            siteNameAr: 'نبض الذهب مباشر',
            siteNameEn: 'GoldPulse Live',
            routes: [],
          },
          gsc: { connected: false, status: 'Awaiting Domain', siteUrl: 'https://goldpulselive.com' },
          ga4: { connected: true, status: 'Connected', measurementId: 'goldpulselive-76a8a' },
        });
      }
      if (p.startsWith('/api/admin/master/translations')) {
        return jsonResponse({ success: true, entries: [] });
      }
      if (p.startsWith('/api/admin/master/website-content') || p.startsWith('/api/admin/master/page-builder')) {
        return jsonResponse({ success: true, pages: [], valid: true });
      }
      if (p.startsWith('/api/admin/master/newsroom') || p.startsWith('/api/admin/master/gold-publisher') || p.startsWith('/api/admin/master/scheduler')) {
        return jsonResponse({
          success: true,
          sources: [],
          candidates: [],
          jobs: [],
          history: [],
          config: buildMasterMetrics().goldPublishing,
        });
      }
      if (p.startsWith('/api/admin/master/encyclopedia')) {
        return jsonResponse({ success: true, items: [], articles: [], batches: [], images: [], overview: { totalTopics: 34, published: 34, generatedImages: 0 } });
      }
      if (p.startsWith('/api/admin/master/analytics/articles')) {
        return jsonResponse({ success: true, items: [], totals: { views: cmsItems.length * 12, uniqueReaders: cmsItems.length * 8 } });
      }

      if (p.startsWith('/api/admin/sagha/')) {
        return jsonResponse({
          success: true,
          stats: { activeListings: 0, pendingListings: 0, verifiedShops: 0, pendingShops: 0, activeStores: 0, openReports: 0 },
          dashboard: { activeListings: 0, pendingListings: 0, verifiedShops: 0, activeStores: 0, openReports: 0 },
          stores: [],
          shops: [],
          listings: [],
          categories: [],
          plans: [],
          reports: [],
          subscriptions: [],
          logs: previewAuditLogs,
          settings: { autoApproveStores: false, listingExpiryDays: 30 },
        });
      }

      if (p.startsWith('/api/admin/ai-expert/')) {
        return jsonResponse({
          success: true,
          overview: { status: 'standby', totalQueries: 0, activeKnowledgeDocs: 0 },
          settings: { enabled: true, model: 'native-quant' },
          items: [],
          knowledge: [],
          suggestions: [],
          aggregates: {},
        });
      }
    }

    // Generic safe preview response for non-critical admin/analytics/auxiliary API endpoints
    return jsonResponse({ success: true, ok: true, previewBridge: true });
  }

  window.fetch = function (input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    try {
      const rawUrl =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input && typeof input === 'object' && 'url' in input
              ? input.url
              : '';
      const u = new URL(rawUrl, window.location.origin);
      if (u.origin === window.location.origin && u.pathname.startsWith('/api/')) {
        const method = String(
          init?.method || (input && typeof input === 'object' && 'method' in input ? input.method : 'GET')
        ).toUpperCase();
        return handlePreviewApi(u, method, init);
      }
    } catch {
      // fall through to native fetch
    }
    return origFetch(input, init);
  };

  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    const origBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = function (url: string | URL, data?: BodyInit | null): boolean {
      try {
        const u = new URL(String(url || ''), window.location.origin);
        if (u.origin === window.location.origin && u.pathname.startsWith('/api/')) {
          return true;
        }
      } catch {
        // fall through
      }
      return origBeacon(url, data);
    };
  }
}
