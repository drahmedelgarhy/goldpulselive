import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ShieldAlert, ArrowRight, LayoutDashboard, Home, RefreshCw, Clock } from 'lucide-react';
import { authService } from '../../services/authService';
import {
  firebaseAuthService,
  recordClientAuthDiagnostic,
} from '../../services/firebaseAuthService';
import { GoldPriceLogo } from '../brand/GoldPriceLogo';
import { AdminLoginPage } from './AdminLoginPage';
import { AdminPanelLayout } from './AdminPanelLayout';
import type { AdminModuleId, AdminRoleName } from './master/masterApiClient';
import { stripBasePath } from '../../utils/localeUrl';

interface AdminContainerProps {
  onNavigateHome?: () => void;
}

interface VerifiedAdminPermissions {
  actor?: { email?: string; role?: AdminRoleName };
  role?: AdminRoleName;
  accessibleModules?: AdminModuleId[];
}

export const AdminContainer: React.FC<AdminContainerProps> = ({ onNavigateHome }) => {
  const [authState, setAuthState] = useState<
    'verifying' | 'authorized' | 'forbidden' | 'unauthenticated' | 'throttled'
  >('verifying');
  const [throttleMessage, setThrottleMessage] = useState<string>('');
  const [initialPermissions, setInitialPermissions] = useState<VerifiedAdminPermissions | null>(null);

  const inFlightVerifyRef = useRef<Promise<void> | null>(null);
  const verifiedSessionKeyRef = useRef<string>('');
  const authStateRef = useRef(authState);
  authStateRef.current = authState;

  const verifyUnifiedAdminSession = useCallback(async (opts?: { force?: boolean }) => {
    if (inFlightVerifyRef.current) {
      return inFlightVerifyRef.current;
    }

    const runVerification = (async () => {
      let hashToken = '';
      try {
        const hash = window.location.hash || '';
        const match = hash.match(/admin_session_token=([^&]+)/);
        if (match && match[1]) {
          hashToken = decodeURIComponent(match[1]);
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }
      } catch {}

      let token = hashToken || authService.getAuthToken() || '';
      let usedFirebaseIdToken = false;

      if (!token && firebaseAuthService.isAvailable()) {
        const fbUser = await firebaseAuthService.waitForInitialAuthReady(3500);
        if (fbUser) {
          try {
            token = await fbUser.getIdToken(false);
            usedFirebaseIdToken = true;
          } catch {
            token = '';
          }
        }
      }

      if (!token) {
        verifiedSessionKeyRef.current = '';
        setInitialPermissions(null);
        setAuthState('unauthenticated');
        return;
      }

      const currentUser = authService.getCurrentUser();
      const candidateKey = `${currentUser?.id || 'fb'}:${token}`;
      if (
        !opts?.force &&
        authStateRef.current === 'authorized' &&
        verifiedSessionKeyRef.current === candidateKey
      ) {
        return;
      }

      if (authStateRef.current !== 'authorized') {
        setAuthState('verifying');
      }

      const fetchSession = async (bearerToken: string) => {
        recordClientAuthDiagnostic('sessionVerifyCalls');
        return fetch('/api/auth/session', {
          method: 'GET',
          cache: 'no-store',
          headers: { Authorization: `Bearer ${bearerToken}` },
        });
      };

      try {
        let res = await fetchSession(token);
        let activeToken = token;

        // If a stale local HMAC token expired, transparently bridge once from active Firebase session (cached ID token, zero sign-in calls)
        if (res.status === 401 && !usedFirebaseIdToken && firebaseAuthService.isAvailable()) {
          const fbUser =
            firebaseAuthService.getCurrentFirebaseUser() ||
            (await firebaseAuthService.waitForInitialAuthReady(2500));
          if (fbUser) {
            try {
              const freshFbToken = await fbUser.getIdToken(false);
              if (freshFbToken && freshFbToken !== token) {
                activeToken = freshFbToken;
                res = await fetchSession(freshFbToken);
              }
            } catch {
              // ignore and fall through to 401 handler
            }
          }
        }

        if (res.status === 429 || res.status >= 500) {
          const errPayload = await res.json().catch(() => ({}));
          const retrySec = Number(errPayload?.retryAfterSec || 30);
          recordClientAuthDiagnostic('throttledEvents', res.status === 429 ? 'server_429' : 'server_5xx');
          setThrottleMessage(
            res.status === 429
              ? `تم تجاوز الحد المؤقت لطلبات التحقق من الخادم. يرجى الانتظار ${retrySec} ثانية دون تكرار المحاولة ثم الضغط على إعادة التحقق.`
              : 'تعذر الوصول المؤقت إلى خادم التحقق. يمكنك إعادة المحاولة يدوياً دون فقدان جلستك.'
          );
          setAuthState('throttled');
          return;
        }

        if (res.status === 401) {
          verifiedSessionKeyRef.current = '';
          setInitialPermissions(null);
          try {
            localStorage.removeItem('goldpulse_auth_token');
            localStorage.removeItem('goldpulse_user_session');
            localStorage.removeItem('goldpulse_admin_session');
            localStorage.removeItem('goldpulse_admin_token');
          } catch {}
          setAuthState('unauthenticated');
          return;
        }

        const data = await res.json().catch(() => null);
        const user = data?.user;

        if (!res.ok || !data?.success || !user) {
          verifiedSessionKeyRef.current = '';
          setInitialPermissions(null);
          setAuthState(res.status === 403 ? 'forbidden' : 'unauthenticated');
          return;
        }

        const resolvedToken = data.token || activeToken;
        authService.applyExternalSession(user, resolvedToken, { silent: true });

        if (data.adminAccess?.authorized === true) {
          verifiedSessionKeyRef.current = `${user.id}:${resolvedToken}`;
          setInitialPermissions({
            actor: { email: user.email, role: data.adminAccess.role },
            role: data.adminAccess.role,
            accessibleModules: Array.isArray(data.adminAccess.accessibleModules)
              ? data.adminAccess.accessibleModules
              : [],
          });
          setAuthState('authorized');
        } else {
          verifiedSessionKeyRef.current = '';
          setInitialPermissions(null);
          setAuthState('forbidden');
        }
      } catch {
        recordClientAuthDiagnostic('throttledEvents', 'network_error');
        setThrottleMessage('تعذر الاتصال بالخادم للتحقق من الجلسة. تحقق من الشبكة ثم اضغط إعادة التحقق.');
        setAuthState('throttled');
      }
    })();

    inFlightVerifyRef.current = runVerification;
    try {
      await runVerification;
    } finally {
      inFlightVerifyRef.current = null;
    }
  }, []);

  useEffect(() => {
    void verifyUnifiedAdminSession();

    const handleSessionChange = () => {
      const currentToken = authService.getAuthToken();
      const currentUser = authService.getCurrentUser();
      const fbUser = firebaseAuthService.getCurrentFirebaseUser();

      if (!currentToken && !fbUser) {
        verifiedSessionKeyRef.current = '';
        setInitialPermissions(null);
        setAuthState('unauthenticated');
        return;
      }

      const candidateKey = `${currentUser?.id || 'fb'}:${currentToken || ''}`;
      if (authStateRef.current === 'authorized' && verifiedSessionKeyRef.current === candidateKey) {
        return;
      }

      void verifyUnifiedAdminSession();
    };

    const unsubAuth = authService.subscribe(handleSessionChange);
    const unsubFb = firebaseAuthService.subscribeAuthState((fbUser) => {
      if (!fbUser && !authService.getAuthToken()) {
        verifiedSessionKeyRef.current = '';
        setInitialPermissions(null);
        setAuthState('unauthenticated');
        return;
      }
      if (fbUser && authStateRef.current !== 'authorized') {
        void verifyUnifiedAdminSession();
      }
    });

    return () => {
      unsubAuth();
      unsubFb();
    };
  }, [verifyUnifiedAdminSession]);

  useEffect(() => {
    const currentPath = stripBasePath(window.location.pathname).toLowerCase();
    if (authState === 'authorized') {
      if (currentPath === '/admin/login' || currentPath === '/admin/login/') {
        window.history.replaceState(null, '', '/admin');
      }
    }
  }, [authState]);

  const handleLoginSuccess = () => {
    if (stripBasePath(window.location.pathname).toLowerCase().startsWith('/admin/login')) {
      window.history.replaceState(null, '', '/admin');
    }
    void verifyUnifiedAdminSession({ force: true });
  };

  const handleLogout = () => {
    verifiedSessionKeyRef.current = '';
    setInitialPermissions(null);
    authService.logout();
    setAuthState('unauthenticated');
    window.history.pushState(null, '', '/admin/login');
  };

  let content: React.ReactNode;

  if (authState === 'verifying') {
    content = (
      <div className="min-h-screen bg-[#050506] text-[#F5F6F8] flex flex-col items-center justify-center gap-4 p-6 dir-rtl font-['Cairo',sans-serif]">
        <GoldPriceLogo variant="full" className="h-12 w-auto" />
        <div className="w-8 h-8 border-2 border-[#D4D7DE]/30 border-t-[#C9A24B] rounded-full animate-spin" />
        <p className="text-xs font-bold text-[#D4D7DE]">
          جارٍ التحقق من الجلسة الموحدة وصلاحيات الإدارة على الخادم...
        </p>
      </div>
    );
  } else if (authState === 'throttled') {
    content = (
      <div className="min-h-screen bg-[#050506] text-[#F5F6F8] flex items-center justify-center p-4 dir-rtl font-['Cairo',sans-serif]">
        <div className="max-w-md w-full bg-[#0A0A0D] border border-[#C9A24B]/35 rounded-3xl p-7 text-center space-y-5 shadow-2xl">
          <div className="flex justify-center">
            <GoldPriceLogo variant="full" className="h-10 w-auto" />
          </div>
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-center">
            <Clock className="w-7 h-7 text-[#C9A24B]" />
          </div>
          <div className="space-y-2">
            <h1 className="text-lg font-black text-[#F5F6F8]">تمهل لحظة لحماية جلستك</h1>
            <p className="text-xs text-[#B0B5BF] leading-relaxed">{throttleMessage}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => void verifyUnifiedAdminSession({ force: true })}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#C9A24B] hover:brightness-110 text-[#050506] font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>إعادة التحقق الآن</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateHome?.()}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-[#F5F6F8] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Home className="w-4 h-4 text-[#D4D7DE]" />
              <span>الموقع الرئيسي</span>
            </button>
          </div>
        </div>
      </div>
    );
  } else if (authState === 'forbidden') {
    content = (
      <div className="min-h-screen bg-[#050506] text-[#F5F6F8] flex items-center justify-center p-4 dir-rtl font-['Cairo',sans-serif]">
        <div className="max-w-md w-full bg-[#0A0A0D] border border-[#C9A24B]/35 rounded-3xl p-7 text-center space-y-5 shadow-2xl">
          <div className="flex justify-center">
            <GoldPriceLogo variant="full" className="h-10 w-auto" />
          </div>
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7 text-[#D4D7DE]" />
          </div>
          <div className="space-y-2">
            <h1 className="text-lg font-black text-[#F5F6F8]">غير مصرح بالوصول إلى لوحة الإدارة</h1>
            <p className="text-xs text-[#B0B5BF] leading-relaxed">
              الحساب المسجل حالياً لا يمتلك أياً من أدوار الإدارة المعتمدة على الخادم (11 دوراً). يمكنك متابعة استخدام لوحة العضو أو تسجيل الخروج والدخول بحساب إداري معتمد.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                window.history.pushState(null, '', '/dashboard');
                window.dispatchEvent(new PopStateEvent('popstate'));
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#C9A24B] hover:brightness-110 text-[#050506] font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>لوحة العضو</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigateHome?.();
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-[#F5F6F8] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Home className="w-4 h-4 text-[#D4D7DE]" />
              <span>الموقع الرئيسي</span>
            </button>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="text-xs font-bold text-[#D4D7DE] hover:text-[#F5F6F8] hover:underline flex items-center justify-center gap-1 mx-auto cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>تسجيل الخروج والدخول بحساب إداري</span>
          </button>
        </div>
      </div>
    );
  } else if (authState !== 'authorized') {
    content = <AdminLoginPage onLoginSuccess={handleLoginSuccess} onNavigateHome={onNavigateHome} />;
  } else {
    content = (
      <AdminPanelLayout
        onLogout={handleLogout}
        onNavigateHome={onNavigateHome}
        initialPermissions={initialPermissions}
      />
    );
  }

  return (
    <div data-preserve-dark="true" className="min-h-screen bg-[#050506] text-[#F5F6F8]">
      {content}
    </div>
  );
};
