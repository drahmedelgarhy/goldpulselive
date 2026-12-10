import {
  User,
  GoogleAuthProvider,
  EmailAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signInWithCredential,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  updateProfile,
  updatePassword,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  deleteUser,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { getFirebaseAuth, isFirebaseConfigured } from './firebaseClient';
import { nativeMobileService } from './nativeMobileService';
import { UserProfile } from '../types/dashboard';

export const PENDING_DELETE_EMAIL_STORAGE_KEY = 'goldprice_pending_delete_email';

export interface FirebaseAuthResult {
  success: boolean;
  user?: UserProfile;
  token?: string;
  firebaseUser?: User;
  requiresRedirect?: boolean;
  requiresEmailVerification?: boolean;
  message?: string;
  errorCode?: string;
}

export interface ClientAuthDiagnosticsSnapshot {
  singletonListenerAttached: boolean;
  initialAuthResolved: boolean;
  authStateEvents: number;
  firebaseSyncCalls: number;
  sessionVerifyCalls: number;
  loginCalls: number;
  throttledEvents: number;
  throttledUntilMs: number;
  lastErrorCode: string | null;
}

const clientDiagnostics: ClientAuthDiagnosticsSnapshot = {
  singletonListenerAttached: false,
  initialAuthResolved: false,
  authStateEvents: 0,
  firebaseSyncCalls: 0,
  sessionVerifyCalls: 0,
  loginCalls: 0,
  throttledEvents: 0,
  throttledUntilMs: 0,
  lastErrorCode: null,
};

export function recordClientAuthDiagnostic(
  metric: 'sessionVerifyCalls' | 'firebaseSyncCalls' | 'loginCalls' | 'throttledEvents',
  errorCode?: string | null
): void {
  clientDiagnostics[metric] += 1;
  if (errorCode) {
    clientDiagnostics.lastErrorCode = errorCode;
  }
}

export function getClientAuthDiagnostics(): ClientAuthDiagnosticsSnapshot {
  return { ...clientDiagnostics };
}

// Singleton Firebase onAuthStateChanged coordinator (prevents duplicate listeners across services & React StrictMode)
let singletonAttached = false;
let initialAuthResolved = false;
let currentFirebaseUser: User | null = null;
const authSubscribers = new Set<(user: User | null) => void>();
const initialWaiters: Array<(user: User | null) => void> = [];

function ensureSingletonAuthListener(): void {
  if (singletonAttached || typeof window === 'undefined') return;
  const auth = getFirebaseAuth();
  if (!auth) {
    initialAuthResolved = true;
    clientDiagnostics.initialAuthResolved = true;
    return;
  }

  singletonAttached = true;
  clientDiagnostics.singletonListenerAttached = true;

  onAuthStateChanged(auth, (user) => {
    currentFirebaseUser = user;
    clientDiagnostics.authStateEvents += 1;

    if (!initialAuthResolved) {
      initialAuthResolved = true;
      clientDiagnostics.initialAuthResolved = true;
      while (initialWaiters.length > 0) {
        const resolve = initialWaiters.shift();
        try {
          resolve?.(user);
        } catch {
          // ignore
        }
      }
    }

    authSubscribers.forEach((cb) => {
      try {
        cb(user);
      } catch (err) {
        console.warn('[FirebaseAuth] Subscriber error:', err);
      }
    });
  });
}

// Deduplication state for /api/auth/firebase-sync & throttling protection
const inFlightSyncByUid = new Map<
  string,
  Promise<{ success: boolean; user?: UserProfile; token?: string; message?: string; errorCode?: string }>
>();
let throttledUntilMs = 0;

export function mapFirebaseAuthError(error: any): { code: string; message: string } {
  const code = String(error?.code || error?.message || 'auth/unknown');
  switch (code) {
    case 'auth/popup-closed-by-user':
      return { code, message: 'تم إغلاق نافذة تسجيل الدخول عبر Google قبل إتمام العملية.' };
    case 'auth/cancelled-popup-request':
      return { code, message: 'تم إلغاء الطلب السابق، يرجى المحاولة مرة أخرى.' };
    case 'auth/popup-blocked':
      return { code, message: 'تم حظر النافذة المنبثقة من المتصفح، جاري التحويل لطريقة إعادة التوجيه...' };
    case 'auth/account-exists-with-different-credential':
      return {
        code,
        message: 'هذا البريد الإلكتروني مسجل مسبقاً بطريقة دخول أخرى. سجل الدخول بالبريد وكلمة المرور أولاً.',
      };
    case 'auth/email-already-in-use':
      return { code, message: 'هذا البريد الإلكتروني مسجل بالفعل في النظام.' };
    case 'auth/invalid-email':
      return { code, message: 'صيغة البريد الإلكتروني غير صالحة.' };
    case 'auth/weak-password':
      return { code, message: 'كلمة المرور ضعيفة جداً؛ يجب أن لا تقل عن 8 أحرف وتتضمن أرقاماً.' };
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
      return { code, message: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' };
    case 'auth/too-many-requests':
    case 'rate_limited':
      return {
        code,
        message: 'تم تجاوز الحد المسموح من طلبات المصادقة مؤقتاً. يرجى الانتظار قليلاً دون تكرار المحاولة ثم المحاولة مجدداً.',
      };
    case 'auth/operation-not-allowed':
      return { code, message: 'طريقة المصادقة هذه غير مفعلة حالياً في إعدادات Firebase Auth.' };
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      return {
        code,
        message: host
          ? `النطاق (${host}) غير مضاف بعد في Firebase Authorized Domains لمصادقة Google المنبثقة. يمكنك تسجيل الدخول بالبريد وكلمة المرور فوراً، أو إضافة ${host} من إعدادات Firebase Authentication.`
          : 'النطاق الحالي غير مصرح به في Firebase Authorized Domains.',
      };
    }
    case 'auth/requires-recent-login':
      return { code, message: 'لأسباب أمنية، يرجى إعادة تسجيل الدخول أولاً ثم تغيير كلمة المرور.' };
    case 'auth/invalid-verification-code':
      return { code, message: 'رمز التحقق غير صحيح. يرجى مراجعة الرسالة والمحاولة مجدداً.' };
    case 'auth/network-request-failed':
      return { code, message: 'تعذر الاتصال بخدمة المصادقة؛ تحقق من اتصال الإنترنت.' };
    default:
      return { code, message: error?.message || 'حدث خطأ أثناء المصادقة عبر Firebase.' };
  }
}

export async function syncFirebaseUserWithBackend(
  firebaseUser: User,
  extraMeta?: { username?: string; fullName?: string }
): Promise<{ success: boolean; user?: UserProfile; token?: string; message?: string; errorCode?: string }> {
  const now = Date.now();
  if (now < throttledUntilMs) {
    const secs = Math.max(1, Math.ceil((throttledUntilMs - now) / 1000));
    recordClientAuthDiagnostic('throttledEvents', 'rate_limited');
    return {
      success: false,
      errorCode: 'rate_limited',
      message: `تم تقييد طلبات المزامنة مؤقتاً لتفادي التكرار. يرجى الانتظار ${secs} ثانية ثم إعادة المحاولة.`,
    };
  }

  const existingPromise = inFlightSyncByUid.get(firebaseUser.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const runSync = (async () => {
    try {
      recordClientAuthDiagnostic('firebaseSyncCalls');
      const idToken = await firebaseUser.getIdToken(false);
      const primaryEmail =
        firebaseUser.email ||
        firebaseUser.providerData?.find((p) => Boolean(p?.email))?.email ||
        undefined;
      const primaryPhoto =
        firebaseUser.photoURL ||
        firebaseUser.providerData?.find((p) => Boolean(p?.photoURL))?.photoURL ||
        undefined;
      const res = await fetch('/api/auth/firebase-sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          email: primaryEmail,
          avatarUrl: primaryPhoto,
          username: extraMeta?.username,
          fullName: extraMeta?.fullName || firebaseUser.displayName || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 429) {
        const retrySec = Math.max(15, Number(data?.retryAfterSec || 30));
        throttledUntilMs = Date.now() + retrySec * 1000;
        clientDiagnostics.throttledUntilMs = throttledUntilMs;
        recordClientAuthDiagnostic('throttledEvents', 'rate_limited');
        return {
          success: false,
          errorCode: 'rate_limited',
          message: `تم الوصول للحد المؤقت لطلبات المصادقة. يرجى الانتظار ${retrySec} ثانية دون إعادة إرسال تلقائية.`,
        };
      }

      if (!res.ok || !data?.success) {
        return {
          success: false,
          errorCode: String(res.status),
          message: data?.error || 'تعذر مزامنة جلسة Firebase مع خادم GoldPulse Live.',
        };
      }

      return {
        success: true,
        user: data.user,
        token: data.token,
        message: data.message,
      };
    } catch (err: any) {
      return {
        success: false,
        errorCode: 'network_error',
        message: err?.message || 'فشل الاتصال بخادم المزامنة.',
      };
    } finally {
      inFlightSyncByUid.delete(firebaseUser.uid);
    }
  })();

  inFlightSyncByUid.set(firebaseUser.uid, runSync);
  return runSync;
}

export const firebaseAuthService = {
  isAvailable(): boolean {
    return isFirebaseConfigured() && Boolean(getFirebaseAuth());
  },

  getCurrentFirebaseUser(): User | null {
    const auth = getFirebaseAuth();
    return auth?.currentUser || currentFirebaseUser || null;
  },

  async waitForInitialAuthReady(timeoutMs = 3500): Promise<User | null> {
    if (!this.isAvailable()) return null;
    ensureSingletonAuthListener();
    if (initialAuthResolved) {
      return this.getCurrentFirebaseUser();
    }
    return new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        resolve(this.getCurrentFirebaseUser());
      }, timeoutMs);

      initialWaiters.push((user) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(user);
      });
    });
  },

  subscribeAuthState(callback: (user: User | null) => void): () => void {
    if (!this.isAvailable()) return () => {};
    ensureSingletonAuthListener();
    authSubscribers.add(callback);
    if (initialAuthResolved) {
      queueMicrotask(() => {
        if (authSubscribers.has(callback)) {
          try {
            callback(currentFirebaseUser);
          } catch {
            // ignore
          }
        }
      });
    }
    return () => {
      authSubscribers.delete(callback);
    };
  },

  async consumeRedirectLogin(): Promise<FirebaseAuthResult | null> {
    const auth = getFirebaseAuth();
    if (!auth) return null;
    try {
      const cred = await getRedirectResult(auth);
      if (!cred?.user) return null;
      const synced = await syncFirebaseUserWithBackend(cred.user);
      return {
        ...synced,
        firebaseUser: cred.user,
      };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { success: false, message: mapped.message, errorCode: mapped.code };
    }
  },

  async signInWithGoogle(): Promise<FirebaseAuthResult> {
    const auth = getFirebaseAuth();
    if (!auth) {
      return {
        success: false,
        message: 'إعدادات Firebase غير مكتملة لتسجيل الدخول عبر Google.',
      };
    }

    if (Date.now() < throttledUntilMs) {
      const secs = Math.max(1, Math.ceil((throttledUntilMs - Date.now()) / 1000));
      recordClientAuthDiagnostic('throttledEvents', 'rate_limited');
      return {
        success: false,
        errorCode: 'rate_limited',
        message: `تم تجاوز حد الطلبات مؤقتاً. يرجى الانتظار ${secs} ثانية قبل المحاولة مجدداً.`,
      };
    }

    // Native Android / Capacitor path: never fall back to embedded WebView OAuth (blocked by Google 403 disallowed_useragent)
    if (nativeMobileService.isNativeCapacitor()) {
      recordClientAuthDiagnostic('loginCalls');
      const nativeRes = await nativeMobileService.signInWithGoogleNative();
      if (!nativeRes.success || !nativeRes.idToken) {
        return {
          success: false,
          errorCode: nativeRes.errorCode || 'NATIVE_GOOGLE_CONFIG_REQUIRED',
          message: nativeRes.message || 'تعذر تسجيل الدخول عبر Google داخل تطبيق Android.',
        };
      }
      try {
        const credential = GoogleAuthProvider.credential(nativeRes.idToken);
        const cred = await signInWithCredential(auth, credential);
        const synced = await syncFirebaseUserWithBackend(cred.user);
        return {
          ...synced,
          firebaseUser: cred.user,
          message: synced.success
            ? synced.message || 'تم تسجيل الدخول بنجاح بواسطة Google!'
            : synced.message,
        };
      } catch (err: any) {
        const mapped = mapFirebaseAuthError(err);
        return { success: false, message: mapped.message, errorCode: mapped.code };
      }
    }

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      recordClientAuthDiagnostic('loginCalls');
      const cred = await signInWithPopup(auth, provider);
      const synced = await syncFirebaseUserWithBackend(cred.user);
      return {
        ...synced,
        firebaseUser: cred.user,
        message: synced.success
          ? synced.message || 'تم تسجيل الدخول بنجاح بواسطة Google!'
          : synced.message,
      };
    } catch (err: any) {
      if (err?.code === 'auth/too-many-requests') {
        throttledUntilMs = Date.now() + 30_000;
        clientDiagnostics.throttledUntilMs = throttledUntilMs;
        recordClientAuthDiagnostic('throttledEvents', 'auth/too-many-requests');
      }
      if (err?.code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, provider);
          return {
            success: false,
            requiresRedirect: true,
            message: 'جاري التحويل إلى صفحة Google للمصادقة...',
            errorCode: 'auth/popup-blocked',
          };
        } catch (redirectErr) {
          const mappedRedirect = mapFirebaseAuthError(redirectErr);
          return { success: false, message: mappedRedirect.message, errorCode: mappedRedirect.code };
        }
      }
      const mapped = mapFirebaseAuthError(err);
      return { success: false, message: mapped.message, errorCode: mapped.code };
    }
  },

  async registerWithEmail(params: {
    email: string;
    password: string;
    fullName: string;
    username: string;
  }): Promise<FirebaseAuthResult> {
    const auth = getFirebaseAuth();
    if (!auth) {
      return { success: false, message: 'خدمة Firebase Auth غير مهيأة.' };
    }

    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        params.email.trim().toLowerCase(),
        params.password
      );
      if (params.fullName.trim()) {
        await updateProfile(cred.user, { displayName: params.fullName.trim() }).catch(() => {});
      }
      try {
        await sendEmailVerification(cred.user, { url: 'https://goldpulselive.com/' });
      } catch {
        // Non-fatal: user can resend verification later
      }
      const synced = await syncFirebaseUserWithBackend(cred.user, {
        username: params.username,
        fullName: params.fullName,
      });
      return {
        ...synced,
        firebaseUser: cred.user,
        requiresEmailVerification: !cred.user.emailVerified,
        message:
          synced.message ||
          'تم إنشاء حسابك وإرسال رسالة تفعيل البريد الإلكتروني بنجاح!',
      };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { success: false, message: mapped.message, errorCode: mapped.code };
    }
  },

  async signInWithEmail(email: string, password: string): Promise<FirebaseAuthResult> {
    const auth = getFirebaseAuth();
    if (!auth) {
      return { success: false, message: 'خدمة Firebase Auth غير مهيأة.' };
    }

    if (Date.now() < throttledUntilMs) {
      const secs = Math.max(1, Math.ceil((throttledUntilMs - Date.now()) / 1000));
      recordClientAuthDiagnostic('throttledEvents', 'rate_limited');
      return {
        success: false,
        errorCode: 'rate_limited',
        message: `تم تجاوز حد الطلبات مؤقتاً. يرجى الانتظار ${secs} ثانية ثم إعادة المحاولة.`,
      };
    }

    try {
      recordClientAuthDiagnostic('loginCalls');
      const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      const synced = await syncFirebaseUserWithBackend(cred.user);
      return {
        ...synced,
        firebaseUser: cred.user,
        requiresEmailVerification: !cred.user.emailVerified,
      };
    } catch (err: any) {
      if (err?.code === 'auth/too-many-requests') {
        throttledUntilMs = Date.now() + 30_000;
        clientDiagnostics.throttledUntilMs = throttledUntilMs;
        recordClientAuthDiagnostic('throttledEvents', 'auth/too-many-requests');
      }
      const mapped = mapFirebaseAuthError(err);
      return { success: false, message: mapped.message, errorCode: mapped.code };
    }
  },

  async resendVerificationEmail(): Promise<{ success: boolean; message: string }> {
    const auth = getFirebaseAuth();
    const user = auth?.currentUser;
    if (!user) {
      return { success: false, message: 'سجل الدخول أولاً لإعادة إرسال رابط التفعيل.' };
    }
    try {
      await sendEmailVerification(user, { url: 'https://goldpulselive.com/' });
      return { success: true, message: 'تم إعادة إرسال رابط تأكيد البريد الإلكتروني بنجاح.' };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { success: false, message: mapped.message };
    }
  },

  async sendPasswordReset(email: string): Promise<{ success: boolean; message: string }> {
    const auth = getFirebaseAuth();
    if (!auth) {
      return { success: false, message: 'خدمة Firebase Auth غير متوفرة حالياً.' };
    }
    try {
      await sendPasswordResetEmail(auth, email.trim().toLowerCase(), { url: 'https://goldpulselive.com/' });
      return {
        success: true,
        message: 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني بنجاح.',
      };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { success: false, message: mapped.message };
    }
  },

  async changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string; idToken?: string }> {
    const auth = getFirebaseAuth();
    const user = auth?.currentUser;
    if (!user || !user.email) {
      return { success: false, message: 'لا توجد جلسة Firebase نشطة لتغيير كلمة المرور.' };
    }
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);
      const freshIdToken = await user.getIdToken(true);
      return {
        success: true,
        idToken: freshIdToken,
        message: 'تم تحديث كلمة المرور بنجاح.',
      };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { success: false, message: mapped.message };
    }
  },

  async signOutFirebase(): Promise<void> {
    const auth = getFirebaseAuth();
    if (!auth) return;
    try {
      await signOut(auth);
    } catch {
      // Ignore signOut errors on teardown
    }
  },

  getCurrentAuthProviders(): string[] {
    const auth = getFirebaseAuth();
    const user = auth?.currentUser;
    if (!user) return [];
    return (user.providerData || []).map((p) => p?.providerId).filter((v): v is string => Boolean(v));
  },

  async reauthenticateCurrentUser(options?: {
    password?: string;
    method?: 'password' | 'google';
  }): Promise<{ success: boolean; idToken?: string; message?: string; errorCode?: string }> {
    const auth = getFirebaseAuth();
    const user = auth?.currentUser;
    if (!user) {
      return { success: false, errorCode: 'no_firebase_user', message: 'لا توجد جلسة Firebase نشطة لإعادة التحقق.' };
    }

    const providers = (user.providerData || []).map((p) => p?.providerId);
    const useGoogle =
      options?.method === 'google' ||
      (!options?.password && providers.includes('google.com') && !providers.includes('password'));

    try {
      if (useGoogle) {
        if (nativeMobileService.isNativeCapacitor()) {
          const nativeRes = await nativeMobileService.signInWithGoogleNative();
          if (!nativeRes.success || !nativeRes.idToken) {
            return {
              success: false,
              errorCode: nativeRes.errorCode || 'native_google_reauth_failed',
              message: nativeRes.message || 'تعذر إعادة التحقق عبر Google على جهاز Android.',
            };
          }
          const cred = GoogleAuthProvider.credential(nativeRes.idToken);
          await reauthenticateWithCredential(user, cred);
        } else {
          const provider = new GoogleAuthProvider();
          provider.setCustomParameters({ prompt: 'select_account' });
          await reauthenticateWithPopup(user, provider);
        }
      } else {
        if (!user.email || !options?.password) {
          return {
            success: false,
            errorCode: 'password_required',
            message: 'يرجى إدخال كلمة المرور الحالية لتأكيد هويتك قبل حذف الحساب.',
          };
        }
        const credential = EmailAuthProvider.credential(user.email, options.password);
        await reauthenticateWithCredential(user, credential);
      }

      const freshIdToken = await user.getIdToken(true);
      return { success: true, idToken: freshIdToken };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { success: false, errorCode: mapped.code, message: mapped.message };
    }
  },

  async deleteCurrentFirebaseUser(): Promise<{ success: boolean; message?: string; errorCode?: string }> {
    const auth = getFirebaseAuth();
    const user = auth?.currentUser;
    if (!user) {
      return { success: true };
    }
    try {
      await deleteUser(user);
      return { success: true };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { success: false, errorCode: mapped.code, message: mapped.message };
    }
  },

  async sendDeletionEmailLink(
    email: string,
    continueUrl?: string
  ): Promise<{ success: boolean; message: string; errorCode?: string }> {
    const auth = getFirebaseAuth();
    if (!auth) {
      return { success: false, message: 'خدمة Firebase Auth غير مهيأة حالياً.' };
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      return { success: false, message: 'يرجى إدخال عنوان بريد إلكتروني صحيح.' };
    }
    const isNative = nativeMobileService.isNativeCapacitor();
    const targetUrl =
      continueUrl ||
      (isNative
        ? 'https://goldpulselive.com/delete-account?firebaseDeleteLink=1'
        : typeof window !== 'undefined' && window.location.origin.startsWith('http')
        ? `${window.location.origin}/delete-account?firebaseDeleteLink=1`
        : 'https://goldpulselive.com/delete-account?firebaseDeleteLink=1');

    try {
      await sendSignInLinkToEmail(auth, cleanEmail, {
        url: targetUrl,
        handleCodeInApp: true,
      });
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(PENDING_DELETE_EMAIL_STORAGE_KEY, cleanEmail);
        }
      } catch {}
      return {
        success: true,
        message: 'تم إرسال رابط التحقق المؤقت لحذف الحساب عبر Firebase Authentication إلى بريدك الإلكتروني.',
      };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      if (mapped.code === 'auth/operation-not-allowed') {
        return {
          success: false,
          errorCode: mapped.code,
          message:
            'التسجيل عبر رابط البريد غير مفعّل في إعدادات Firebase Authentication؛ يمكنك تأكيد الهوية مباشرة عبر كلمة المرور أو Google أدناه.',
        };
      }
      return { success: false, errorCode: mapped.code, message: mapped.message };
    }
  },

  isDeletionEmailLink(href?: string): boolean {
    const auth = getFirebaseAuth();
    const targetHref = href || (typeof window !== 'undefined' ? window.location.href : '');
    if (!auth || !targetHref) return false;
    try {
      return isSignInWithEmailLink(auth, targetHref);
    } catch {
      return false;
    }
  },

  getSavedDeletionEmail(): string {
    try {
      if (typeof window === 'undefined') return '';
      return (window.localStorage.getItem(PENDING_DELETE_EMAIL_STORAGE_KEY) || '').trim().toLowerCase();
    } catch {
      return '';
    }
  },

  async completeDeletionEmailLink(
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
    const auth = getFirebaseAuth();
    const targetHref = href || (typeof window !== 'undefined' ? window.location.href : '');
    if (!auth || !targetHref) {
      return { success: false, message: 'خدمة Firebase Auth غير متوفرة حالياً.' };
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { success: false, message: 'يرجى إدخال البريد الإلكتروني لتأكيد رابط Firebase.' };
    }
    try {
      const cred = await signInWithEmailLink(auth, cleanEmail, targetHref);
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(PENDING_DELETE_EMAIL_STORAGE_KEY);
        }
      } catch {}
      const idToken = await cred.user.getIdToken(true);
      return {
        success: true,
        idToken,
        email: cred.user.email || cleanEmail,
        uid: cred.user.uid,
        message: 'تم التحقق من ملكية البريد الإلكتروني عبر رابط Firebase بنجاح.',
      };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { success: false, errorCode: mapped.code, message: mapped.message };
    }
  },

  async verifyForDeletionWithEmailPassword(
    email: string,
    password: string
  ): Promise<{
    success: boolean;
    idToken?: string;
    email?: string;
    uid?: string;
    requiresEmailVerification?: boolean;
    message?: string;
    errorCode?: string;
  }> {
    const auth = getFirebaseAuth();
    if (!auth) {
      return { success: false, message: 'خدمة Firebase Auth غير مهيأة.' };
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { success: false, message: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.' };
    }
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      if (!cred.user.emailVerified) {
        await sendEmailVerification(cred.user, { url: 'https://goldpulselive.com/delete-account' }).catch(() => {});
        return {
          success: false,
          requiresEmailVerification: true,
          errorCode: 'email_verification_required',
          message:
            'يرجى تأكيد ملكية بريدك الإلكتروني أولاً عبر رابط التفعيل المرسل من Firebase Authentication ثم إعادة المحاولة.',
        };
      }
      const idToken = await cred.user.getIdToken(true);
      return {
        success: true,
        idToken,
        email: cred.user.email || cleanEmail,
        uid: cred.user.uid,
      };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { success: false, errorCode: mapped.code, message: mapped.message };
    }
  },

  async verifyForDeletionWithGoogle(): Promise<{
    success: boolean;
    idToken?: string;
    email?: string;
    uid?: string;
    message?: string;
    errorCode?: string;
  }> {
    const auth = getFirebaseAuth();
    if (!auth) {
      return { success: false, message: 'خدمة Firebase Auth غير مهيأة.' };
    }
    try {
      let cred;
      if (nativeMobileService.isNativeCapacitor()) {
        const nativeRes = await nativeMobileService.signInWithGoogleNative();
        if (!nativeRes.success || !nativeRes.idToken) {
          return {
            success: false,
            errorCode: nativeRes.errorCode || 'NATIVE_GOOGLE_CONFIG_REQUIRED',
            message: nativeRes.message || 'تعذر التحقق عبر Google داخل تطبيق Android.',
          };
        }
        const credential = GoogleAuthProvider.credential(nativeRes.idToken);
        cred = await signInWithCredential(auth, credential);
      } else {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        cred = await signInWithPopup(auth, provider);
      }
      const idToken = await cred.user.getIdToken(true);
      return {
        success: true,
        idToken,
        email: cred.user.email || undefined,
        uid: cred.user.uid,
      };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { success: false, errorCode: mapped.code, message: mapped.message };
    }
  },

  async reloadAndCheckEmailVerified(): Promise<{ success: boolean; verified: boolean; message: string }> {
    const auth = getFirebaseAuth();
    const user = auth?.currentUser;
    if (!user) {
      return {
        success: false,
        verified: false,
        message: 'لا توجد جلسة Firebase نشطة للتحقق من حالة البريد.',
      };
    }
    try {
      await user.reload();
      await user.getIdToken(true);
      const freshUser = getFirebaseAuth()?.currentUser || user;
      if (freshUser.emailVerified) {
        return {
          success: true,
          verified: true,
          message: 'تم تأكيد بريدك الإلكتروني عبر Firebase Authentication بنجاح!',
        };
      }
      return {
        success: false,
        verified: false,
        message: 'لم يتم تأكيد البريد الإلكتروني بعد؛ يرجى الضغط على رابط التفعيل المرسل من Firebase في بريدك ثم المحاولة مجدداً.',
      };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { success: false, verified: false, message: mapped.message };
    }
  },
};
