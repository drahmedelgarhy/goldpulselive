import { UserProfile, UserRole, Permission } from '../types/dashboard';
import { safeGetLocalStorage, safeSetLocalStorage, safeRemoveLocalStorage } from '../utils/safeStorage';
import {
  firebaseAuthService,
  syncFirebaseUserWithBackend,
  PENDING_DELETE_EMAIL_STORAGE_KEY,
} from './firebaseAuthService';

function lazySyncFirestore(fn: (svc: typeof import('./firestoreDataService')['firestoreDataService']) => Promise<any>): void {
  void import('./firestoreDataService')
    .then(({ firestoreDataService }) => fn(firestoreDataService))
    .catch(() => {});
}

interface LoginAttempt {
  count: number;
  lastAttempt: number;
  blockedUntil?: number;
}

const loginAttemptsStore: Record<string, LoginAttempt> = {};

function loadAllUsersStore(): UserProfile[] {
  const saved = safeGetLocalStorage('goldpulse_all_users_store');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    } catch (e) {}
  }
  return [];
}

function saveUsersStore(users: UserProfile[]) {
  safeSetLocalStorage('goldpulse_all_users_store', JSON.stringify(users));
}

const authListeners: Set<() => void> = new Set();
let lastPersistedFingerprint = '';

function notifyAuthListeners() {
  authListeners.forEach((cb) => {
    try { cb(); } catch (e) { console.error('Auth listener error:', e); }
  });
}

function buildSessionFingerprint(user: Partial<UserProfile> & { isAdmin?: boolean; hasAdminAccess?: boolean }, token?: string | null): string {
  return JSON.stringify({
    id: user.id || '',
    uid: user.firebaseUid || '',
    email: (user.email || '').toLowerCase(),
    fullName: user.fullName || '',
    username: user.username || '',
    avatarUrl: user.avatarUrl || (user as any).avatar_url || '',
    coverUrl: user.coverUrl || (user as any).cover_url || '',
    bio: user.bio || '',
    phone: user.phone || '',
    country: user.country || '',
    city: user.city || '',
    timezone: user.timezone || '',
    tradingExperience: user.tradingExperience || '',
    language: user.language || '',
    updatedAt: (user as any).updatedAt || '',
    role: user.role || '',
    status: user.status || '',
    plan: user.membershipPlan || '',
    isAdmin: Boolean(user.isAdmin),
    hasAdminAccess: Boolean(user.hasAdminAccess),
    token: token || '',
  });
}

function isLocalSessionTokenValidForUid(firebaseUid: string, currentUser: UserProfile | null, token: string | null): boolean {
  if (!firebaseUid || !currentUser || !token) return false;
  if (currentUser.firebaseUid !== firebaseUid) return false;
  try {
    const parts = token.trim().split('.');
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
    const jsonStr = atob(base64 + pad);
    const payload = JSON.parse(jsonStr);
    if (!payload?.userId || payload.userId !== currentUser.id) return false;
    // Accept both ms-epoch (local HMAC) and sec-epoch defensively
    const expMs = Number(payload.exp || 0) < 1e12 ? Number(payload.exp || 0) * 1000 : Number(payload.exp || 0);
    return Number.isFinite(expMs) && expMs > Date.now() + 5 * 60_000;
  } catch {
    return false;
  }
}

const DEFAULT_OWNER_ADMIN_EMAILS = ['ahmed.elgarhy10@gmail.com', 'drahmedelgarhy@gmail.com'];

export function isVerifiedOwnerAdminEmail(email?: string | null): boolean {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return false;
  if (DEFAULT_OWNER_ADMIN_EMAILS.includes(clean)) return true;
  const rawEnv = String((import.meta as any).env?.VITE_OWNER_ADMIN_EMAIL || '').trim().toLowerCase();
  if (!rawEnv) return false;
  return rawEnv
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(clean);
}

function ensureOwnerAdminElevation<T extends UserProfile & { isAdmin?: boolean; hasAdminAccess?: boolean; isOwner?: boolean }>(
  user: T | null
): T | null {
  if (!user || typeof user !== 'object') return user;
  if (user.status === 'suspended' || user.status === 'banned') return user;
  if (!isVerifiedOwnerAdminEmail(user.email)) return user;
  return {
    ...user,
    role: 'Super Admin',
    isEmailVerified: true,
    isAdmin: true,
    hasAdminAccess: true,
    isOwner: true,
  };
}

function persistSessionFromBackend(rawUser: UserProfile, token?: string, opts?: { silent?: boolean }) {
  const user = ensureOwnerAdminElevation(rawUser as any) || rawUser;
  const effectiveToken =
    token ||
    safeGetLocalStorage('goldpulse_auth_token') ||
    safeGetLocalStorage('goldpulse_admin_token') ||
    '';

  const nextFingerprint = buildSessionFingerprint(user as any, effectiveToken);
  const unchanged = nextFingerprint === lastPersistedFingerprint && Boolean(lastPersistedFingerprint);

  if (token) {
    safeSetLocalStorage('goldpulse_auth_token', token);
  }
  safeSetLocalStorage('goldpulse_user_session', JSON.stringify(user));

  if (unchanged) {
    return;
  }
  lastPersistedFingerprint = nextFingerprint;

  const allUsers = loadAllUsersStore();
  const idx = allUsers.findIndex(
    (u) => u.id === user.id || u.email.toLowerCase() === user.email.toLowerCase()
  );
  if (idx >= 0) {
    allUsers[idx] = { ...allUsers[idx], ...user };
  } else {
    allUsers.push(user);
  }
  saveUsersStore(allUsers);

  if (!opts?.silent) {
    notifyAuthListeners();
  }

  lazySyncFirestore((fs) =>
    fs.syncCoreUser({
      email: user.email,
      displayName: user.fullName,
      username: user.username,
      phoneNumber: user.phone,
      photoURL: user.avatarUrl || user.avatar_url,
      authProvider: user.authProvider || 'password',
      preferredLanguage: user.language,
      defaultCountry: user.country,
    })
  );
}

if (typeof window !== 'undefined') {
  try {
    const existingRawUser = safeGetLocalStorage('goldpulse_user_session');
    const existingTok = safeGetLocalStorage('goldpulse_auth_token') || safeGetLocalStorage('goldpulse_admin_token') || '';
    if (existingRawUser) {
      const parsedUser = JSON.parse(existingRawUser);
      if (parsedUser?.id) {
        lastPersistedFingerprint = buildSessionFingerprint(parsedUser, existingTok);
      }
    }
  } catch {}

  firebaseAuthService
    .consumeRedirectLogin()
    .then((res) => {
      if (res?.success && res.user) {
        persistSessionFromBackend(res.user, res.token);
      }
    })
    .catch(() => {});

  // Singleton session restoration on reload / refresh — skips redundant /firebase-sync when valid unified token exists
  firebaseAuthService.subscribeAuthState(async (fbUser) => {
    if (fbUser) {
      try {
        const current = authService.getCurrentUser();
        const existingToken = authService.getAuthToken();
        if (isLocalSessionTokenValidForUid(fbUser.uid, current, existingToken)) {
          return;
        }
        if (
          !current ||
          current.firebaseUid === fbUser.uid ||
          (fbUser.email && current.email?.toLowerCase() === fbUser.email.toLowerCase())
        ) {
          const synced = await syncFirebaseUserWithBackend(fbUser);
          if (synced.success && synced.user) {
            persistSessionFromBackend(synced.user, synced.token);
          }
        }
      } catch (e) {
        console.warn('Firebase auth state sync error:', e);
      }
    }
  });

  // Cross-tab unified session synchronization (zero extra HTTP calls)
  window.addEventListener('storage', (e: StorageEvent) => {
    if (
      e.key === 'goldpulse_auth_token' ||
      e.key === 'goldpulse_user_session' ||
      e.key === null
    ) {
      try {
        const rawUser = safeGetLocalStorage('goldpulse_user_session');
        const tok = safeGetLocalStorage('goldpulse_auth_token') || '';
        if (rawUser && tok) {
          const parsed = JSON.parse(rawUser);
          lastPersistedFingerprint = buildSessionFingerprint(parsed, tok);
        } else {
          lastPersistedFingerprint = '';
        }
      } catch {
        lastPersistedFingerprint = '';
      }
      notifyAuthListeners();
    }
  });
}

const NON_ADMIN_COMMUNITY_ROLES = new Set([
  'user',
  'member',
  'visitor',
  'gold member',
  'royal member',
  'affiliate',
  'chat moderator',
]);

const CONTROL_CENTER_ROLE_ALIASES = new Set([
  'super admin',
  'super_admin',
  'superadmin',
  'admin',
  'editor-in-chief',
  'editor_in_chief',
  'editor in chief',
  'chief editor',
  'editor',
  'content editor',
  'publisher',
  'moderator',
  'journalist',
  'writer',
  'reporter',
  'seo manager',
  'seo_manager',
  'seo',
  'marketing manager',
  'marketing_manager',
  'marketing',
  'affiliate manager',
  'affiliate_manager',
  'customer support',
  'customer_support',
  'support agent',
  'support',
  'analyst',
  'read-only auditor',
  'read_only_auditor',
  'readonly auditor',
  'auditor',
]);

export function isFullAdminRole(role?: UserRole | string | null): boolean {
  if (!role) return false;
  const norm = String(role).toLowerCase().trim().replace(/\s+/g, ' ');
  return (
    norm === 'admin' ||
    norm === 'super admin' ||
    norm === 'super_admin' ||
    norm === 'superadmin'
  );
}

export function isAdminRole(role?: UserRole | string | null): boolean {
  if (!role) return false;
  const norm = String(role).toLowerCase().trim().replace(/\s+/g, ' ');
  if (!norm || NON_ADMIN_COMMUNITY_ROLES.has(norm)) return false;
  if (CONTROL_CENTER_ROLE_ALIASES.has(norm)) return true;
  return norm.includes('مدير') || norm.includes('مشرف');
}

export const authService = {
  subscribe(cb: () => void): () => void {
    authListeners.add(cb);
    return () => authListeners.delete(cb);
  },

  notify() {
    notifyAuthListeners();
  },

  // Check if session is active
  isLoggedIn(): boolean {
    return !!safeGetLocalStorage('goldpulse_user_session');
  },

  // Get auth token (HMAC-SHA256 session token)
  getAuthToken(): string | null {
    return safeGetLocalStorage('goldpulse_auth_token') || safeGetLocalStorage('goldpulse_admin_token');
  },

  // Get authorization headers
  getAuthHeaders(): Record<string, string> {
    const token = this.getAuthToken();
    return token ? { 'Authorization': `Bearer ${token}` } : {};
  },

  // Get current authenticated user
  getCurrentUser(): UserProfile | null {
    const saved = safeGetLocalStorage('goldpulse_user_session');
    if (saved) {
      try {
        return ensureOwnerAdminElevation(JSON.parse(saved));
      } catch (e) {}
    }
    return null;
  },

  // Get all users for admin management
  getAllUsers(): UserProfile[] {
    if (this.isLoggedIn() && this.isAdminUser(this.getCurrentUser())) {
      this.syncUsersFromServer().catch(() => {});
    }
    return loadAllUsersStore();
  },

  async syncUsersFromServer(): Promise<UserProfile[]> {
    try {
      if (!this.isLoggedIn() || !this.isAdminUser(this.getCurrentUser())) {
        return loadAllUsersStore();
      }
      const headers = this.getAuthHeaders();
      if (!headers.Authorization) return loadAllUsersStore();
      const res = await fetch('/api/users', { headers });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.users)) {
          const map = new Map<string, UserProfile>();
          for (const u of loadAllUsersStore()) map.set(u.id, u);
          for (const u of data.users) map.set(u.id, { ...(map.get(u.id) || {}), ...u });
          const merged = Array.from(map.values());
          saveUsersStore(merged);
          return merged;
        }
      }
    } catch (e) {}
    return loadAllUsersStore();
  },

  // Update profile
  updateProfile(updatedData: Partial<UserProfile>): UserProfile {
    const current = this.getCurrentUser();
    if (!current) {
      throw new Error('لا يوجد مستخدم مسجل دخول لتحديث الملف الشخصي.');
    }

    const nowIso = new Date().toISOString();
    const avatarUrl = updatedData.avatarUrl !== undefined ? updatedData.avatarUrl : (updatedData.avatar_url !== undefined ? updatedData.avatar_url : current.avatarUrl);
    const coverUrl = updatedData.coverUrl !== undefined ? updatedData.coverUrl : (updatedData.cover_url !== undefined ? updatedData.cover_url : current.coverUrl);

    const newProfile: UserProfile = {
      ...current,
      ...updatedData,
      avatarUrl: avatarUrl || '',
      avatar_url: avatarUrl || '',
      coverUrl: coverUrl || '',
      cover_url: coverUrl || '',
      updatedAt: nowIso,
      updated_at: nowIso,
    };
    
    // Save active session
    safeSetLocalStorage('goldpulse_user_session', JSON.stringify(newProfile));
    
    // Save in user store
    const allUsers = loadAllUsersStore();
    const idx = allUsers.findIndex((u) => u.id === current.id);
    if (idx >= 0) {
      allUsers[idx] = newProfile;
      saveUsersStore(allUsers);
    }

    // Sync profile to server
    fetch('/api/users/profile/me', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
      body: JSON.stringify(newProfile),
    }).catch((e) => console.warn('Failed to sync profile to server', e));

    lazySyncFirestore((fs) =>
      fs.saveUserProfile({
        fullName: newProfile.fullName,
        username: newProfile.username,
        email: newProfile.email,
        phone: newProfile.phone,
        country: newProfile.country,
        language: newProfile.language,
        avatarUrl: newProfile.avatarUrl,
        bio: newProfile.bio,
      })
    );

    // Broadcast change to all UI listeners (Header, Navbar, Dashboard, Profile, etc.)
    this.notify();

    return newProfile;
  },

  async trySilentSessionRefresh(): Promise<boolean> {
    try {
      const { getFirebaseAuth } = await import('./firebaseClient');
      const fbUser = getFirebaseAuth()?.currentUser;
      if (!fbUser) return false;
      const synced = await syncFirebaseUserWithBackend(fbUser);
      if (synced?.success && synced.user) {
        persistSessionFromBackend(synced.user, synced.token);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  },

  async refreshCurrentUserFromServer(force = false): Promise<UserProfile | null> {
    const current = this.getCurrentUser();
    const token = this.getAuthToken();
    if (!current && !token) return null;
    const now = Date.now();
    const lastRefresh = (this as any)._lastServerProfileRefreshMs || 0;
    if (!force && now - lastRefresh < 15_000) {
      return current;
    }
    (this as any)._lastServerProfileRefreshMs = now;
    try {
      let res = await fetch('/api/auth/me', {
        method: 'GET',
        headers: { Accept: 'application/json', ...this.getAuthHeaders() },
      });
      if (res.status === 401) {
        const refreshed = await this.trySilentSessionRefresh();
        if (refreshed) {
          res = await fetch('/api/auth/me', {
            method: 'GET',
            headers: { Accept: 'application/json', ...this.getAuthHeaders() },
          });
        }
      }
      if (!res.ok) return current;
      const data = await res.json().catch(() => ({}));
      const serverUser = data?.user as UserProfile | undefined;
      if (serverUser && serverUser.id) {
        persistSessionFromBackend(serverUser);
        return serverUser;
      }
      return current;
    } catch {
      return current;
    }
  },

  applyCommunityProfileSync(patch: {
    displayName?: string;
    username?: string;
    avatarUrl?: string | null;
    coverUrl?: string | null;
    country?: string | null;
    city?: string | null;
    bio?: string | null;
  }): void {
    const current = this.getCurrentUser();
    if (!current) return;
    const next: UserProfile = {
      ...current,
      ...(patch.displayName !== undefined ? { fullName: patch.displayName } : {}),
      ...(patch.username !== undefined ? { username: patch.username } : {}),
      ...(patch.avatarUrl !== undefined
        ? { avatarUrl: patch.avatarUrl || '', avatar_url: patch.avatarUrl || '' }
        : {}),
      ...(patch.coverUrl !== undefined
        ? { coverUrl: patch.coverUrl || '', cover_url: patch.coverUrl || '' }
        : {}),
      ...(patch.country !== undefined ? { country: patch.country || '' } : {}),
      ...(patch.city !== undefined ? { city: patch.city || '' } : {}),
      ...(patch.bio !== undefined ? { bio: patch.bio || '' } : {}),
      updatedAt: new Date().toISOString(),
    } as UserProfile;
    persistSessionFromBackend(next);
  },

  async updateProfileAsync(
    updatedData: Partial<UserProfile>
  ): Promise<{ success: boolean; user?: UserProfile; error?: string }> {
    const current = this.getCurrentUser();
    if (!current) {
      return { success: false, error: 'لا يوجد مستخدم مسجل دخول.' };
    }

    const doPut = () =>
      fetch('/api/users/profile/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
        body: JSON.stringify(updatedData),
      });

    try {
      let res = await doPut();
      if (res.status === 401) {
        const refreshed = await this.trySilentSessionRefresh();
        if (refreshed) {
          res = await doPut();
        }
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.user) {
        if (res.status === 401) {
          return {
            success: false,
            error: data?.error || 'انتهت صلاحية الجلسة. يرجى إعادة تسجيل الدخول ثم المحاولة مجددًا.',
          };
        }
        if (res.status === 413) {
          return {
            success: false,
            error: data?.error || 'حجم البيانات المرسلة كبير جدًا. يرجى اختيار صورة أصغر حجمًا.',
          };
        }
        return { success: false, error: data?.error || 'تعذر حفظ تعديلات الملف الشخصي على الخادم.' };
      }

      const confirmed: UserProfile = {
        ...data.user,
      };
      persistSessionFromBackend(confirmed);

      lazySyncFirestore((fs) =>
        fs.saveUserProfile({
          fullName: confirmed.fullName,
          username: confirmed.username,
          email: confirmed.email,
          phone: confirmed.phone,
          country: confirmed.country,
          language: confirmed.language,
          avatarUrl: confirmed.avatarUrl,
          bio: confirmed.bio,
        })
      );

      return { success: true, user: confirmed };
    } catch {
      return { success: false, error: 'تعذر الاتصال بالخادم لحفظ الملف الشخصي. تم الاحتفاظ بمسودة تعديلاتك محليًا.' };
    }
  },

  // Check if a user or role is authorized to enter the Admin Control Center shell (11 RBAC roles + Moderator)
  isAdminUser(
    userOrRole?: (UserProfile & { isAdmin?: boolean; hasAdminAccess?: boolean; isOwner?: boolean }) | UserRole | string | null
  ): boolean {
    if (userOrRole === undefined) {
      const current = this.getCurrentUser() as (UserProfile & { isAdmin?: boolean; hasAdminAccess?: boolean; isOwner?: boolean }) | null;
      if (!current) return false;
      if (current.status === 'suspended' || current.status === 'banned') return false;
      if (isVerifiedOwnerAdminEmail(current.email)) return true;
      if (current.isAdmin === true || current.hasAdminAccess === true || current.isOwner === true) return true;
      return isAdminRole(current.role);
    }

    if (userOrRole === null || userOrRole === '') {
      return false;
    }

    if (typeof userOrRole === 'object') {
      if (userOrRole.status === 'suspended' || userOrRole.status === 'banned') return false;
      if (isVerifiedOwnerAdminEmail(userOrRole.email)) return true;
      const flags = userOrRole as UserProfile & { isAdmin?: boolean; hasAdminAccess?: boolean; isOwner?: boolean };
      if (flags.isAdmin === true || flags.hasAdminAccess === true || flags.isOwner === true) return true;
      return isAdminRole(userOrRole.role);
    }

    return isAdminRole(String(userOrRole));
  },

  // Strict check for full platform administration (Super Admin / Admin / verified Owner)
  isFullAdminUser(
    userOrRole?: (UserProfile & { isAdmin?: boolean; isOwner?: boolean }) | UserRole | string | null
  ): boolean {
    if (userOrRole === undefined) {
      const current = this.getCurrentUser() as (UserProfile & { isAdmin?: boolean; isOwner?: boolean }) | null;
      if (!current) return false;
      if (current.status === 'suspended' || current.status === 'banned') return false;
      if (isVerifiedOwnerAdminEmail(current.email)) return true;
      if (current.isAdmin === true || current.isOwner === true) return true;
      return isFullAdminRole(current.role);
    }
    if (userOrRole === null || userOrRole === '') return false;
    if (typeof userOrRole === 'object') {
      if (userOrRole.status === 'suspended' || userOrRole.status === 'banned') return false;
      if (isVerifiedOwnerAdminEmail(userOrRole.email)) return true;
      const flags = userOrRole as UserProfile & { isAdmin?: boolean; isOwner?: boolean };
      if (flags.isAdmin === true || flags.isOwner === true) return true;
      return isFullAdminRole(userOrRole.role);
    }
    return isFullAdminRole(String(userOrRole));
  },

  // Check role & permissions
  hasPermission(role: UserRole | string, permission: Permission): boolean {
    if (isFullAdminRole(role)) return true;

    switch (permission) {
      case 'view_signals':
        return role === 'Member' || role === 'Gold Member' || role === 'Royal Member';
      case 'view_vip_signals':
        return role === 'Gold Member' || role === 'Royal Member';
      case 'view-[#A855F7]_signals':
        return role === 'Royal Member';
      case 'manage_users':
      case 'manage_subscriptions':
        return false;
      case 'manage_affiliates':
        return role === 'Affiliate Manager';
      case 'manage_tickets':
        return role === 'Support Agent' || role === 'Customer Support';
      case 'access_tools':
      case 'access_academy':
        return true;
      default:
        return false;
    }
  },

  // Login implementation - Unified Firebase-First Authentication with Safe Legacy Fallback
  async login(emailOrUsername: string, password: string): Promise<{ success: boolean; user?: UserProfile; message?: string; errorCode?: string }> {
    const key = emailOrUsername.toLowerCase().trim();
    const now = Date.now();

    // Check local brute-force lock
    const attempt = loginAttemptsStore[key];
    if (attempt && attempt.blockedUntil && attempt.blockedUntil > now) {
      const secondsLeft = Math.ceil((attempt.blockedUntil - now) / 1000);
      return {
        success: false,
        errorCode: 'rate_limited',
        message: `تم حظر المحاولات مؤقتاً بسبب تكرار كلمة المرور الخاطئة. يرجى المحاولة بعد ${secondsLeft} ثانية.`,
      };
    }

    try {
      // Primary path for email accounts when Firebase is configured: authenticate with Firebase first
      if (key.includes('@') && firebaseAuthService.isAvailable()) {
        const fbRes = await firebaseAuthService.signInWithEmail(key, password);
        if (fbRes.success && fbRes.user) {
          delete loginAttemptsStore[key];
          persistSessionFromBackend(fbRes.user, fbRes.token);
          return {
            success: true,
            user: fbRes.user,
            message: fbRes.requiresEmailVerification
              ? 'تم تسجيل الدخول. يوصى بتأكيد بريدك الإلكتروني عبر الرابط المرسل إليك.'
              : 'تم تسجيل الدخول بنجاح!',
          };
        }

        // Never fall back or retry on throttling / network errors
        if (
          fbRes.errorCode === 'auth/too-many-requests' ||
          fbRes.errorCode === 'rate_limited' ||
          fbRes.errorCode === 'auth/network-request-failed'
        ) {
          return {
            success: false,
            errorCode: fbRes.errorCode,
            message: fbRes.message || 'تم تجاوز الحد المسموح من طلبات المصادقة مؤقتاً.',
          };
        }

        // Fallback to local backend credentials ONLY when Firebase says user/credential does not exist locally
        if (
          fbRes.errorCode !== 'auth/user-not-found' &&
          fbRes.errorCode !== 'auth/invalid-credential'
        ) {
          this.recordFailedAttempt(key);
          return {
            success: false,
            errorCode: fbRes.errorCode,
            message: fbRes.message || 'بيانات الدخول غير صحيحة.',
          };
        }
      }

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailOrUsername: key, password }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 429) {
        return {
          success: false,
          errorCode: 'rate_limited',
          message: 'تم تجاوز الحد المسموح من المحاولات مؤقتاً. يرجى الانتظار قليلاً دون تكرار المحاولة.',
        };
      }
      if (res.ok && data.success) {
        delete loginAttemptsStore[key];
        const user: UserProfile = data.user;
        persistSessionFromBackend(user, data.token);
        return { success: true, user };
      }

      this.recordFailedAttempt(key);
      return {
        success: false,
        errorCode: String(res.status),
        message: data.error || data.message || 'بيانات الدخول غير صحيحة. يرجى التأكد من البريد وكلمة المرور.',
      };
    } catch (e: any) {
      console.error('Server login failed:', e);
      return {
        success: false,
        errorCode: 'network_error',
        message: 'فشل الاتصال بخادم المصادقة. يرجى المحاولة مرة أخرى.',
      };
    }
  },

  // Register implementation - Secure Server Registration with Token
  async register(params: {
    username: string;
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
  }): Promise<{ success: boolean; user?: UserProfile; message?: string }> {
    const { username, fullName, email, password, confirmPassword } = params;

    if (!username || username.length < 3) {
      return { success: false, message: 'اسم المستخدم يجب أن يتكون من 3 أحرف على الأقل.' };
    }

    if (!fullName || fullName.length < 2) {
      return { success: false, message: 'الرجاء إدخال الاسم بالكامل بشكل صحيح.' };
    }

    if (!email || !email.includes('@')) {
      return { success: false, message: 'البريد الإلكتروني غير صالح.' };
    }

    if (password.length < 8) {
      return { success: false, message: 'كلمة المرور يجب أن تتكون من 8 خانات على الأقل وتتضمن حروفاً وأرقاماً.' };
    }

    if (password !== confirmPassword) {
      return { success: false, message: 'كلمات المرور غير متطابقة.' };
    }

    try {
      if (firebaseAuthService.isAvailable()) {
        const fbRes = await firebaseAuthService.registerWithEmail({
          email: email.toLowerCase().trim(),
          password,
          fullName: fullName.trim(),
          username: username.toLowerCase().trim(),
        });
        if (fbRes.success && fbRes.user) {
          persistSessionFromBackend(fbRes.user, fbRes.token);
          return {
            success: true,
            user: fbRes.user,
            message:
              fbRes.message ||
              'تم إنشاء حسابك عبر Firebase بنجاح وإرسال رابط التحقق إلى بريدك الإلكتروني! 🎉',
          };
        }
        if (
          fbRes.errorCode === 'auth/email-already-in-use' ||
          fbRes.errorCode === 'auth/weak-password' ||
          fbRes.errorCode === 'auth/invalid-email'
        ) {
          return { success: false, message: fbRes.message || 'تعذر إتمام التسجيل.' };
        }
      }

      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.toLowerCase().trim(),
          fullName: fullName.trim(),
          email: email.toLowerCase().trim(),
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        return {
          success: false,
          message: data.error || data.message || 'فشل إنشاء الحساب.',
        };
      }

      const newUser: UserProfile = data.user;
      persistSessionFromBackend(newUser, data.token);

      return {
        success: true,
        user: newUser,
        message: data.message || 'تم إنشاء حسابك بنجاح! 🎉',
      };
    } catch (e: any) {
      console.error('Registration failed:', e);
      return {
        success: false,
        message: 'فشل الاتصال بالخادم لإتمام عملية التسجيل.',
      };
    }
  },

  // Verify Email via Firebase Authentication (no external OTP/email service)
  async verifyEmailOTP(email: string, _otp?: string): Promise<{ success: boolean; user?: UserProfile; message?: string }> {
    if (!firebaseAuthService.isAvailable()) {
      return {
        success: false,
        message: 'التحقق من البريد الإلكتروني متاح حصرياً عبر Firebase Authentication.',
      };
    }

    const fbCheck = await firebaseAuthService.reloadAndCheckEmailVerified();
    const fbUser = firebaseAuthService.getCurrentFirebaseUser();
    if (!fbCheck.verified || !fbUser) {
      return {
        success: false,
        message: fbCheck.message,
      };
    }

    const synced = await syncFirebaseUserWithBackend(fbUser);
    if (synced.success && synced.user) {
      persistSessionFromBackend(synced.user, synced.token);
      return {
        success: true,
        user: synced.user,
        message: 'تم التحقق من بريدك الإلكتروني عبر Firebase وتفعيل الحساب بنجاح!',
      };
    }

    const cleanEmail = email.toLowerCase().trim();
    const allUsers = loadAllUsersStore();
    const localUser = allUsers.find((u) => u.email.toLowerCase() === cleanEmail) || this.getCurrentUser();
    if (localUser) {
      localUser.isEmailVerified = true;
      localUser.status = 'active';
      saveUsersStore(allUsers);
      return {
        success: true,
        user: localUser,
        message: 'تم التحقق من بريدك الإلكتروني عبر Firebase بنجاح!',
      };
    }

    return {
      success: false,
      message: synced.message || 'تعذر مزامنة الحساب بعد التحقق.',
    };
  },

  // Continue with Real Google Login (Firebase OAuth -> Express Backend Sync)
  async loginWithGoogle(): Promise<{ success: boolean; user?: UserProfile; message?: string }> {
    const fbRes = await firebaseAuthService.signInWithGoogle();
    if (fbRes.success && fbRes.user) {
      persistSessionFromBackend(fbRes.user, fbRes.token);
      return {
        success: true,
        user: fbRes.user,
        message: fbRes.message || 'تم تسجيل الدخول بنجاح بواسطة حساب Google! 🚀',
      };
    }

    return {
      success: false,
      message:
        fbRes.message ||
        'تعذر إتمام تسجيل الدخول عبر Google. يرجى التأكد من تفعيل المزود في Firebase.',
    };
  },

  // Social Provider Login implementation (Real OAuth only — no synthetic accounts)
  async loginWithSocialProvider(
    providerId: string,
    providerName: string
  ): Promise<{ success: boolean; user?: UserProfile; message?: string }> {
    if (providerId === 'google') {
      return this.loginWithGoogle();
    }

    return {
      success: false,
      message: `مزود الدخول (${providerName}) يتطلب ربط بيانات OAuth الرسمية في لوحة Firebase Console قبل التفعيل.`,
    };
  },

  // Admin capabilities
  async createUserByAdmin(data: {
    fullName: string;
    email: string;
    username: string;
    password: string;
    role: UserRole;
    membershipPlan: string;
    daysRemainingInSubscription?: number;
    status?: 'active' | 'pending_verification' | 'suspended' | 'banned';
  }): Promise<{ success: boolean; user?: UserProfile; error?: string }> {
    if (typeof data.password !== 'string' || data.password.trim().length < 8) {
      return { success: false, error: 'كلمة المرور مطلوبة ويجب ألا تقل عن 8 خانات.' };
    }

    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
        body: JSON.stringify(data),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json?.user) {
        return {
          success: false,
          error: json?.error || 'تعذر إنشاء الحساب على الخادم.',
        };
      }

      const createdUser = json.user as UserProfile;
      const allUsers = loadAllUsersStore();
      if (!allUsers.some((u) => u.id === createdUser.id)) {
        allUsers.push(createdUser);
        saveUsersStore(allUsers);
      }
      return { success: true, user: createdUser };
    } catch {
      return { success: false, error: 'تعذر الاتصال بالخادم أثناء إنشاء الحساب.' };
    }
  },

  updateUserFullData(userId: string, updates: Partial<UserProfile>): boolean {
    const allUsers = loadAllUsersStore();
    const idx = allUsers.findIndex((u) => u.id === userId);
    if (idx >= 0) {
      allUsers[idx] = { ...allUsers[idx], ...updates };
      saveUsersStore(allUsers);

      const savedSession = localStorage.getItem('goldpulse_user_session');
      if (savedSession) {
        try {
          const sess = JSON.parse(savedSession);
          if (sess.id === userId) {
            localStorage.setItem('goldpulse_user_session', JSON.stringify({ ...sess, ...updates }));
          }
        } catch (e) {}
      }
    }

    // Sync update to server users_store.json
    fetch(`/api/users/${userId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
      body: JSON.stringify(updates),
    }).catch((err) => console.warn('Server user sync error:', err));

    return true;
  },

  extendUserSubscription(userId: string, extraDays: number): boolean {
    const allUsers = loadAllUsersStore();
    const user = allUsers.find((u) => u.id === userId);
    const currentDays = user?.daysRemainingInSubscription || 0;
    const updatedDays = currentDays + extraDays;
    if (user) {
      user.daysRemainingInSubscription = updatedDays;
      saveUsersStore(allUsers);
    }
    if (this.isAdminUser(this.getCurrentUser()) && this.getAuthToken()) {
      fetch(`/api/users/${encodeURIComponent(userId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
        body: JSON.stringify({ daysRemainingInSubscription: updatedDays }),
      }).catch((err) => console.warn('Server extend subscription error:', err));
    }
    return Boolean(user || this.isAdminUser(this.getCurrentUser()));
  },

  unsuspendUser(userId: string): boolean {
    return this.activateUserManually(userId);
  },

  activateUserManually(userId: string): boolean {
    const allUsers = loadAllUsersStore();
    const user = allUsers.find((u) => u.id === userId);
    if (user) {
      user.status = 'active';
      user.isEmailVerified = true;
      saveUsersStore(allUsers);
    }
    if (this.isAdminUser(this.getCurrentUser()) && this.getAuthToken()) {
      fetch(`/api/users/${encodeURIComponent(userId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
        body: JSON.stringify({ status: 'active', isEmailVerified: true }),
      }).catch((err) => console.warn('Server activate user error:', err));
    }
    return Boolean(user || this.isAdminUser(this.getCurrentUser()));
  },

  bypassEmailVerification(userId: string): boolean {
    return this.activateUserManually(userId);
  },

  resendVerificationOTP(userId?: string): { success: boolean; message: string } {
    const currentFb = firebaseAuthService.getCurrentFirebaseUser();
    const allUsers = loadAllUsersStore();
    const target = userId ? allUsers.find((u) => u.id === userId) : this.getCurrentUser();
    if (currentFb && (!target || !target.email || currentFb.email?.toLowerCase() === target.email.toLowerCase())) {
      firebaseAuthService.resendVerificationEmail().catch(() => {});
      return {
        success: true,
        message: `تم طلب إعادة إرسال رابط التفعيل عبر Firebase Authentication (${currentFb.email || ''}).`,
      };
    }
    return {
      success: false,
      message: 'يتم إرسال رابط التفعيل عبر Firebase Authentication مباشرةً عند تسجيل دخول المستخدم لحسابه.',
    };
  },

  async resetPassword(userId: string, newPass: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
        body: JSON.stringify({ userId, newPassword: newPass }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.success) {
          return { success: true, message: data.message || 'تم تحديث كلمة المرور بنجاح.' };
        }
        return { success: false, message: data?.error || data?.message || 'تعذر إعادة تعيين كلمة المرور.' };
      }
    } catch {}
    return {
      success: false,
      message: 'إعادة تعيين كلمة المرور المباشرة غير مفعلة؛ يرجى استخدام رابط إعادة التعيين عبر البريد الإلكتروني (Firebase Email Reset).',
    };
  },

  suspendUser(userId: string): boolean {
    const allUsers = loadAllUsersStore();
    const user = allUsers.find((u) => u.id === userId);
    if (user) {
      user.status = 'suspended';
      saveUsersStore(allUsers);
    }
    if (this.isAdminUser(this.getCurrentUser()) && this.getAuthToken()) {
      fetch(`/api/users/${encodeURIComponent(userId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
        body: JSON.stringify({ status: 'suspended' }),
      }).catch((err) => console.warn('Server suspend user error:', err));
    }
    return Boolean(user || this.isAdminUser(this.getCurrentUser()));
  },

  banUser(userId: string): boolean {
    const allUsers = loadAllUsersStore();
    const user = allUsers.find((u) => u.id === userId);
    if (user) {
      user.status = 'banned';
      saveUsersStore(allUsers);
    }
    if (this.isAdminUser(this.getCurrentUser()) && this.getAuthToken()) {
      fetch(`/api/users/${encodeURIComponent(userId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
        body: JSON.stringify({ status: 'banned' }),
      }).catch((err) => console.warn('Server ban user error:', err));
    }
    return Boolean(user || this.isAdminUser(this.getCurrentUser()));
  },

  deleteUser(userId: string): boolean {
    let allUsers = loadAllUsersStore();
    allUsers = allUsers.filter((u) => u.id !== userId);
    saveUsersStore(allUsers);

    // Sync delete to server users_store.json
    fetch(`/api/users/${userId}`, {
      method: 'DELETE',
      headers: { ...this.getAuthHeaders() },
    }).catch((err) => console.warn('Server user delete error:', err));

    return true;
  },

  updateUserRoleAndPlan(identifier: string, role: UserRole, membershipPlan: string): boolean {
    const allUsers = loadAllUsersStore();
    const user = allUsers.find(
      (u) =>
        u.id === identifier ||
        u.email.toLowerCase() === identifier.toLowerCase().trim() ||
        u.username.toLowerCase() === identifier.toLowerCase().trim()
    );
    const targetId = user?.id || identifier;
    if (user) {
      user.role = role;
      user.membershipPlan = membershipPlan;
      user.isEmailVerified = true;
      user.status = 'active';
      saveUsersStore(allUsers);

      // Update session if current user
      const savedSession = localStorage.getItem('goldpulse_user_session');
      if (savedSession) {
        try {
          const sess = JSON.parse(savedSession);
          if (sess.id === user.id || sess.email === user.email) {
            sess.role = role;
            sess.membershipPlan = membershipPlan;
            sess.isEmailVerified = true;
            sess.status = 'active';
            localStorage.setItem('goldpulse_user_session', JSON.stringify(sess));
          }
        } catch (e) {}
      }
    }
    if (this.isAdminUser(this.getCurrentUser()) && this.getAuthToken() && targetId) {
      fetch(`/api/users/${encodeURIComponent(targetId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
        body: JSON.stringify({
          role,
          membershipPlan,
          isEmailVerified: true,
          status: 'active',
        }),
      }).catch((err) => console.warn('Server role/plan sync error:', err));
    }
    return Boolean(user || this.isAdminUser(this.getCurrentUser()));
  },

  // Record failed login attempt for brute force prevention
  recordFailedAttempt(key: string) {
    const now = Date.now();
    if (!loginAttemptsStore[key]) {
      loginAttemptsStore[key] = { count: 1, lastAttempt: now };
    } else {
      loginAttemptsStore[key].count += 1;
      loginAttemptsStore[key].lastAttempt = now;

      if (loginAttemptsStore[key].count >= 5) {
        loginAttemptsStore[key].blockedUntil = now + 2 * 60 * 1000;
      }
    }
  },

  // Password Reset request (Firebase Auth exclusively)
  async requestPasswordReset(email: string): Promise<{ success: boolean; message: string }> {
    if (!email || !email.includes('@')) {
      return { success: false, message: 'يرجى إدخال بريد إلكتروني صحيح.' };
    }

    if (!firebaseAuthService.isAvailable()) {
      return {
        success: false,
        message: 'خدمة Firebase Authentication غير مهيأة لإعادة تعيين كلمة المرور حالياً.',
      };
    }

    return firebaseAuthService.sendPasswordReset(email);
  },

  async changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }> {
    if (!newPassword || newPassword.length < 8) {
      return { success: false, message: 'كلمة المرور الجديدة يجب ألا تقل عن 8 أحرف.' };
    }

    let firebaseIdToken: string | undefined;
    let updatedInFirebase = false;
    if (firebaseAuthService.isAvailable()) {
      const currentFb = await firebaseAuthService.changePassword(currentPassword, newPassword);
      if (currentFb.success) {
        updatedInFirebase = true;
        firebaseIdToken = currentFb.idToken;
      } else if (
        currentFb.message &&
        !currentFb.message.includes('لا توجد جلسة Firebase')
      ) {
        return currentFb;
      }
    }

    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...this.getAuthHeaders() },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          ...(firebaseIdToken ? { firebaseIdToken } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return {
          success: updatedInFirebase,
          message: updatedInFirebase
            ? 'تم تغيير كلمة المرور على Firebase بنجاح.'
            : data.error || 'تعذر تغيير كلمة المرور على الخادم.',
        };
      }
      return { success: true, message: data.message || 'تم تغيير كلمة المرور بنجاح.' };
    } catch {
      return {
        success: updatedInFirebase,
        message: updatedInFirebase
          ? 'تم تغيير كلمة المرور عبر Firebase Auth بنجاح.'
          : 'فشل الاتصال بالخادم لتحديث كلمة المرور.',
      };
    }
  },

  async resendVerificationEmail(): Promise<{ success: boolean; message: string }> {
    return firebaseAuthService.resendVerificationEmail();
  },

  getActiveAuthProviders(): string[] {
    return firebaseAuthService.getCurrentAuthProviders();
  },

  async deleteOwnAccount(params: {
    password?: string;
    confirmationText: string;
    reason?: string;
    source: 'in_app' | 'web';
    reauthMethod?: 'password' | 'google';
  }): Promise<{
    success: boolean;
    requestId?: string;
    message: string;
    summary?: {
      purgedStores?: string[];
      anonymizedFinancialRecords?: number;
      firestoreDeletedDocs?: number;
      completedAt?: string;
    };
  }> {
    const confirmTrimmed = (params.confirmationText || '').trim();
    if (confirmTrimmed.toLowerCase() !== 'delete' && confirmTrimmed !== 'حذف') {
      return {
        success: false,
        message: 'يرجى كتابة كلمة "حذف" أو "DELETE" لتأكيد عملية الحذف النهائي.',
      };
    }

    let firebaseIdToken: string | undefined;
    let firebaseUid: string | undefined;

    // 1. Re-authenticate with Firebase if active Firebase session exists
    if (firebaseAuthService.isAvailable()) {
      const fbUser = firebaseAuthService.getCurrentFirebaseUser();
      if (fbUser) {
        firebaseUid = fbUser.uid;
        const reauth = await firebaseAuthService.reauthenticateCurrentUser({
          password: params.password,
          method: params.reauthMethod,
        });
        if (!reauth.success) {
          return {
            success: false,
            message: reauth.message || 'تعذر التحقق من هويتك قبل حذف الحساب.',
          };
        }
        firebaseIdToken = reauth.idToken;
      }
    }

    // 2. Ask backend to execute permanent deletion (including server-side Firebase Admin Auth + Firestore when configured)
    const authHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...this.getAuthHeaders(),
    };
    if (!authHeaders.Authorization && firebaseIdToken) {
      authHeaders.Authorization = `Bearer ${firebaseIdToken}`;
    }

    const sendBackendDelete = async (extraPayload?: {
      clientDeletedFirebaseAuth?: boolean;
      clientFirestoreDeletedDocs?: number;
    }): Promise<{ res: Response; data: any }> => {
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          confirmationText: confirmTrimmed,
          password: params.password || undefined,
          firebaseIdToken: firebaseIdToken || undefined,
          reason: params.reason || undefined,
          source: params.source,
          ...(extraPayload || {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      return { res, data };
    };

    let backendRes: Response;
    let backendData: any = {};
    try {
      const initial = await sendBackendDelete();
      backendRes = initial.res;
      backendData = initial.data;
    } catch {
      return {
        success: false,
        message: 'تعذر الاتصال بخادم GoldPulse Live لتنفيذ حذف الحساب. يرجى المحاولة مجدداً.',
      };
    }

    let firestoreDeletedDocs = Number(backendData?.summary?.firestoreDeletedDocs || 0);

    if (backendRes.ok && backendData?.success) {
      const serverFbStatus = backendData?.firebaseAuth?.status;
      if (firebaseUid && serverFbStatus !== 'deleted' && serverFbStatus !== 'not_found') {
        try {
          const { firestoreDataService } = await import('./firestoreDataService');
          const fsRes = await firestoreDataService.purgeAllOwnedUserData(firebaseUid);
          firestoreDeletedDocs = Math.max(firestoreDeletedDocs, fsRes.deletedDocs);
        } catch {
          // Non-fatal if Firestore API is disabled; proceed with Firebase Auth user delete
        }
        const fbDel = await firebaseAuthService.deleteCurrentFirebaseUser();
        if (!fbDel.success && fbDel.errorCode !== 'auth/user-not-found') {
          return {
            success: false,
            message:
              fbDel.message ||
              'تم حذف بيانات الخادم، لكن تعذر حذف حساب المصادقة في Firebase. يرجى إعادة تسجيل الدخول ثم تكرار الحذف.',
          };
        }
      }
    } else if (
      backendData?.code === 'firebase_admin_credentials_required' &&
      backendData?.requiresClientFirebaseDelete &&
      firebaseUid &&
      firebaseIdToken
    ) {
      // Server verified non-owner & fresh re-auth; delete Firestore + Firebase Auth client-first atomically, then retry server purge
      let clientFsDeleted = 0;
      try {
        const { firestoreDataService } = await import('./firestoreDataService');
        const fsRes = await firestoreDataService.purgeAllOwnedUserData(firebaseUid);
        clientFsDeleted = fsRes.deletedDocs;
      } catch {
        // Non-fatal if Firestore API is disabled
      }

      const fbDel = await firebaseAuthService.deleteCurrentFirebaseUser();
      if (!fbDel.success && fbDel.errorCode !== 'auth/user-not-found') {
        return {
          success: false,
          message:
            fbDel.message ||
            'تعذر حذف حساب المصادقة في Firebase؛ لم يتم حذف بياناتك المحلية للحفاظ على اتساق الحساب.',
        };
      }

      try {
        const retry = await sendBackendDelete({
          clientDeletedFirebaseAuth: true,
          clientFirestoreDeletedDocs: clientFsDeleted,
        });
        backendRes = retry.res;
        backendData = retry.data;
        firestoreDeletedDocs = Math.max(
          clientFsDeleted,
          Number(backendData?.summary?.firestoreDeletedDocs || 0)
        );
      } catch {
        return {
          success: false,
          message: 'تم حذف حساب Firebase لكن تعذر إكمال تنظيف بيانات الخادم المحلية. يرجى المحاولة لاحقاً.',
        };
      }

      if (!backendRes.ok || !backendData?.success) {
        return {
          success: false,
          message: backendData?.error || 'تعذر تنفيذ حذف الحساب على الخادم. يرجى التحقق من بيانات التأكيد.',
        };
      }
    } else {
      return {
        success: false,
        message: backendData?.error || 'تعذر تنفيذ حذف الحساب على الخادم. يرجى التحقق من بيانات التأكيد.',
      };
    }

    // 3. Scrub all local session & user-specific storage and sign out
    try {
      if (typeof window !== 'undefined') {
        const keysToPurge: string[] = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (
            k &&
            (k.startsWith('goldpulse_user') ||
              k.startsWith('goldpulse_auth') ||
              k.startsWith('goldpulse_portfolio') ||
              k.startsWith('goldpulse_alerts') ||
              k.startsWith('goldpulse_watchlist') ||
              k.startsWith('goldprice_profile_cache_') ||
              k.startsWith('goldprice_prefs_') ||
              k.startsWith('goldprice_watchlist_') ||
              k.startsWith('goldprice_alerts_') ||
              k.startsWith('goldprice_portfolio_') ||
              k.startsWith('goldprice_academy_') ||
              k.startsWith('goldprice_bookmarks_') ||
              k.startsWith('goldprice_notifications_') ||
              k.startsWith('gp_fs_'))
          ) {
            keysToPurge.push(k);
          }
        }
        keysToPurge.forEach((k) => safeRemoveLocalStorage(k));
        safeRemoveLocalStorage(PENDING_DELETE_EMAIL_STORAGE_KEY);
        window.sessionStorage.clear();
      }
    } catch {
      // Ignore storage cleanup errors
    }

    this.logout();

    return {
      success: true,
      requestId: backendData.requestId,
      message: backendData.message || 'تم حذف حسابك وجميع بياناتك الشخصية نهائياً بنجاح.',
      summary: {
        ...(backendData.summary || {}),
        firestoreDeletedDocs,
      },
    };
  },

  async sendFirebaseDeletionEmailLink(
    email: string,
    continueUrl?: string
  ): Promise<{ success: boolean; message: string; errorCode?: string }> {
    return firebaseAuthService.sendDeletionEmailLink(email, continueUrl);
  },

  async completeFirebaseDeletionEmailLink(
    email: string,
    href?: string
  ): Promise<{
    success: boolean;
    idToken?: string;
    email?: string;
    uid?: string;
    message?: string;
    errorCode?: string;
  }> {
    return firebaseAuthService.completeDeletionEmailLink(email, href);
  },

  async deleteAccountWithFirebaseToken(params: {
    firebaseIdToken: string;
    confirmationText: string;
    reason?: string;
    source: 'in_app' | 'web';
  }): Promise<{
    success: boolean;
    deleted?: boolean;
    requestId?: string;
    status?: string;
    estimatedCompletion?: string;
    message: string;
    summary?: {
      purgedStores?: string[];
      anonymizedFinancialRecords?: number;
      firestoreDeletedDocs?: number;
      completedAt?: string;
    };
  }> {
    const confirmTrimmed = (params.confirmationText || '').trim();
    if (confirmTrimmed.toLowerCase() !== 'delete' && confirmTrimmed !== 'حذف') {
      return {
        success: false,
        message: 'يرجى كتابة كلمة "حذف" أو "DELETE" لتأكيد عملية الحذف النهائي.',
      };
    }

    const sendDelete = async (extra?: {
      clientDeletedFirebaseAuth?: boolean;
      clientFirestoreDeletedDocs?: number;
    }): Promise<{ res: Response; data: any }> => {
      const res = await fetch('/api/account/delete-with-firebase', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${params.firebaseIdToken}`,
        },
        body: JSON.stringify({
          firebaseIdToken: params.firebaseIdToken,
          confirmationText: confirmTrimmed,
          reason: params.reason || undefined,
          source: params.source,
          ...(extra || {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      return { res, data };
    };

    try {
      let { res, data } = await sendDelete();

      if (
        !res.ok &&
        data?.code === 'firebase_admin_credentials_required' &&
        data?.requiresClientFirebaseDelete
      ) {
        const fbUser = firebaseAuthService.getCurrentFirebaseUser();
        if (fbUser) {
          let clientFsDeleted = 0;
          try {
            const { firestoreDataService } = await import('./firestoreDataService');
            const fsRes = await firestoreDataService.purgeAllOwnedUserData(fbUser.uid);
            clientFsDeleted = fsRes.deletedDocs;
          } catch {
            // Non-fatal if Firestore rules/API unavailable
          }

          const fbDel = await firebaseAuthService.deleteCurrentFirebaseUser();
          if (!fbDel.success && fbDel.errorCode !== 'auth/user-not-found') {
            return {
              success: false,
              message:
                fbDel.message ||
                'تعذر حذف حساب المصادقة في Firebase؛ لم يتم حذف البيانات المحلية للحفاظ على اتساق الحساب.',
            };
          }

          const retry = await sendDelete({
            clientDeletedFirebaseAuth: true,
            clientFirestoreDeletedDocs: clientFsDeleted,
          });
          res = retry.res;
          data = retry.data;
        }
      }

      if (!res.ok || !data?.success) {
        return {
          success: false,
          message: data?.error || 'تعذر تنفيذ حذف الحساب عبر Firebase.',
        };
      }

      try {
        if (typeof window !== 'undefined') {
          const keysToPurge: string[] = [];
          for (let i = 0; i < window.localStorage.length; i++) {
            const k = window.localStorage.key(i);
            if (
              k &&
              (k.startsWith('goldpulse_user') ||
                k.startsWith('goldpulse_auth') ||
                k.startsWith('goldpulse_portfolio') ||
                k.startsWith('goldpulse_alerts') ||
                k.startsWith('goldpulse_watchlist') ||
                k.startsWith('goldprice_profile_cache_') ||
                k.startsWith('goldprice_prefs_') ||
                k.startsWith('goldprice_watchlist_') ||
                k.startsWith('goldprice_alerts_') ||
                k.startsWith('goldprice_portfolio_') ||
                k.startsWith('goldprice_academy_') ||
                k.startsWith('goldprice_bookmarks_') ||
                k.startsWith('goldprice_notifications_') ||
                k.startsWith('gp_fs_'))
            ) {
              keysToPurge.push(k);
            }
          }
          keysToPurge.forEach((k) => safeRemoveLocalStorage(k));
          safeRemoveLocalStorage(PENDING_DELETE_EMAIL_STORAGE_KEY);
          window.sessionStorage.clear();
        }
      } catch {
        // Ignore storage cleanup errors
      }

      this.logout();

      return {
        success: true,
        deleted: data.deleted,
        requestId: data.requestId,
        status: data.status,
        estimatedCompletion: data.estimatedCompletion,
        message: data.message,
        summary: data.summary,
      };
    } catch {
      return {
        success: false,
        message: 'فشل الاتصال بالخادم لتنفيذ حذف الحساب عبر Firebase.',
      };
    }
  },

  applyExternalSession(user: UserProfile, token?: string, opts?: { silent?: boolean }) {
    persistSessionFromBackend(user, token, opts);
  },

  // Logout (strict zero-leak cleanup across all account-scoped local caches + push detachment)
  logout() {
    const prevUserId = this.getCurrentUser()?.id;
    lastPersistedFingerprint = '';

    // Detach native FCM & browser Web Push before clearing auth tokens
    void import('./pushNotificationService')
      .then((m) => {
        void m.pushNotificationService?.unregisterNativePushOnLogout?.();
        void m.pushNotificationService?.unsubscribeBrowserWebPush?.();
      })
      .catch(() => {});

    // Clear all auth & account-scoped storage keys so next account on same device sees ZERO previous data
    const accountScopedKeys = [
      'goldpulse_user_session',
      'goldpulse_user_tokens',
      'goldpulse_user_cache',
      'goldpulse_auth_token',
      'goldpulse_admin_session',
      'goldpulse_admin_token',
      'goldpulse_all_users_store',
      'goldpulse_user_subscriptions',
      'goldprice_watchlist_v1',
      'goldpulse_price_alerts',
      'goldprice_cms_alerts',
      'goldprice_smart_alert_meta_v1',
      'goldprice_alert_trigger_history_v1',
      'goldpulse_read_notifications',
      'goldpulse_notification_prefs',
      'goldpulse_profile_draft',
      'goldpulse_transactions_store',
      'goldpulse_invoices_store',
      'goldpulse_token_logs_store',
      'goldpulse_support_tickets',
    ];
    for (const key of accountScopedKeys) {
      safeRemoveLocalStorage(key);
    }

    // Clear per-user portfolio cache (preserving guest bucket)
    void import('./portfolioService')
      .then((m) => m.portfolioService?.clearAccountLocalCache?.(prevUserId))
      .catch(() => {});
    if (import.meta.env.VITE_STORE_CHANNEL !== 'appstore') {
      void import('./googlePlayBillingService')
        .then((m) => m.googlePlayBillingService?.clearCachedEntitlementsOnLogout?.())
        .catch(() => {});
    }
    void import('./watchlistService')
      .then((m) => m.watchlistService?.clearAccountLocalCacheOnLogout?.())
      .catch(() => {});
    void import('./priceAlertsService')
      .then((m) => m.priceAlertsService?.clearLocalCacheOnLogout?.())
      .catch(() => {});
    if (import.meta.env.VITE_STORE_CHANNEL !== 'appstore') {
      void import('./chartAnalystService')
        .then((m) => m.chartAnalystService?.clearLocalAccountCache?.())
        .catch(() => {});
    }

    firebaseAuthService.signOutFirebase().catch(() => {});
    try {
      document.cookie.split(';').forEach((c) => {
        document.cookie = c.replace(/^ +/, '').replace(/=.*/, '=;expires=' + new Date().toUTCString() + ';path=/');
      });
    } catch (e) {}
    notifyAuthListeners();
  },
};

