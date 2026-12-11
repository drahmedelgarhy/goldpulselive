import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { Network } from '@capacitor/network';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import {
  openExternalUrlInCustomTab,
  parseGoldPriceDeepLink,
} from './capacitorRuntimeBridge';

export interface NativeSharePayload {
  title: string;
  text?: string;
  url: string;
}

export interface NativeGoogleAuthResult {
  success: boolean;
  idToken?: string;
  email?: string;
  displayName?: string;
  errorCode?: string;
  message?: string;
}

interface GoldPriceGoogleAuthPluginInterface {
  signIn(options: { serverClientId?: string }): Promise<{
    idToken: string;
    email?: string;
    displayName?: string;
  }>;
}

const GoldPriceGoogleAuth =
  registerPlugin<GoldPriceGoogleAuthPluginInterface>('GoldPriceGoogleAuth');

let launchUrlConsumed = false;
let splashHiddenOnce = false;

class NativeMobileService {
  isNativeCapacitor(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      return Capacitor.isNativePlatform();
    } catch {
      const cap = (window as any).Capacitor;
      return Boolean(cap && (typeof cap.isNativePlatform === 'function' ? cap.isNativePlatform() : true));
    }
  }

  getPlatform(): 'ios' | 'android' | 'web' {
    if (typeof window === 'undefined') return 'web';
    try {
      const p = String(Capacitor.getPlatform() || '').toLowerCase();
      if (p === 'ios' || p === 'android') return p;
    } catch {
      // Fallback below
    }
    return 'web';
  }

  isStandalonePwa(): boolean {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
      (window.navigator as any)?.standalone === true
    );
  }

  parseDeepLinkPath(rawUrl: string): string {
    return parseGoldPriceDeepLink(rawUrl) || (rawUrl.startsWith('/') ? rawUrl : '/');
  }

  initNativeShell(handlers: {
    onDeepLink: (path: string) => void;
    onBackRequest: (canGoBack: boolean) => boolean;
  }): () => void {
    if (typeof window === 'undefined') return () => {};

    let disposed = false;
    const pluginHandles: PluginListenerHandle[] = [];

    const handleCustomDeepLink = (ev: Event) => {
      const customEv = ev as CustomEvent<{ path?: string }>;
      if (customEv?.detail?.path) {
        handlers.onDeepLink(customEv.detail.path);
      }
    };
    window.addEventListener('goldprice:native-deeplink', handleCustomDeepLink);

    if (this.isNativeCapacitor()) {
      // Configure native status bar cleanly on Android/iOS without fighting Android 15/16 Edge-to-Edge SystemBars CSS insets
      const initialTheme =
        typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light'
          ? 'light'
          : 'dark';
      this.syncSystemBarsForTheme(initialTheme);

      if (!splashHiddenOnce) {
        splashHiddenOnce = true;
        const hideSplash = () => {
          void SplashScreen.hide({ fadeOutDuration: 180 }).catch(() => undefined);
        };
        if (typeof window.requestAnimationFrame === 'function') {
          window.requestAnimationFrame(() => window.requestAnimationFrame(hideSplash));
        } else {
          window.setTimeout(hideSplash, 80);
        }
      }

      if (!launchUrlConsumed) {
        void CapacitorApp.getLaunchUrl()
          .then((res) => {
            if (!disposed) {
              launchUrlConsumed = true;
              if (res?.url) {
                const path = parseGoldPriceDeepLink(res.url);
                if (path) handlers.onDeepLink(path);
              }
            }
          })
          .catch(() => undefined);
      }

      void CapacitorApp.addListener('appUrlOpen', (event) => {
        if (disposed || !event?.url) return;
        const path = parseGoldPriceDeepLink(event.url);
        if (path) handlers.onDeepLink(path);
      })
        .then((h) => {
          if (disposed) void h.remove().catch(() => undefined);
          else pluginHandles.push(h);
        })
        .catch(() => undefined);

      void CapacitorApp.addListener('backButton', ({ canGoBack }) => {
        if (disposed) return;
        const handled = handlers.onBackRequest(canGoBack);
        if (!handled) {
          void CapacitorApp.exitApp().catch(() => undefined);
        }
      })
        .then((h) => {
          if (disposed) void h.remove().catch(() => undefined);
          else pluginHandles.push(h);
        })
        .catch(() => undefined);
    }

    return () => {
      disposed = true;
      window.removeEventListener('goldprice:native-deeplink', handleCustomDeepLink);
      pluginHandles.forEach((h) => {
        void h.remove().catch(() => undefined);
      });
    };
  }

  subscribeNetworkStatus(callback: (online: boolean) => void): () => void {
    if (typeof window === 'undefined') return () => {};
    let disposed = false;
    let netHandle: PluginListenerHandle | null = null;

    const emit = (online: boolean) => {
      if (!disposed) callback(Boolean(online));
    };

    const handleOnline = () => emit(true);
    const handleOffline = () => emit(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (this.isNativeCapacitor()) {
      void Network.getStatus()
        .then((status) => emit(status.connected))
        .catch(() => emit(typeof navigator !== 'undefined' ? navigator.onLine : true));

      void Network.addListener('networkStatusChange', (status) => {
        emit(status.connected);
      })
        .then((h) => {
          if (disposed) void h.remove().catch(() => undefined);
          else netHandle = h;
        })
        .catch(() => undefined);
    } else if (typeof navigator !== 'undefined') {
      emit(navigator.onLine);
    }

    return () => {
      disposed = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (netHandle) {
        void netHandle.remove().catch(() => undefined);
      }
    };
  }

  async checkOnlineNow(): Promise<boolean> {
    if (typeof window === 'undefined') return true;
    if (this.isNativeCapacitor()) {
      try {
        const status = await Network.getStatus();
        return Boolean(status.connected);
      } catch {
        // Fallback to navigator
      }
    }
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  }

  async signInWithGoogleNative(): Promise<NativeGoogleAuthResult> {
    if (!this.isNativeCapacitor()) {
      return {
        success: false,
        errorCode: 'NOT_NATIVE',
        message: 'Native Google Sign-In is only available on native mobile platforms.',
      };
    }

    const webClientId =
      typeof import.meta !== 'undefined' && (import.meta as any).env
        ? String((import.meta as any).env.VITE_GOOGLE_WEB_CLIENT_ID || '').trim()
        : '';

    try {
      // Java GoldPriceGoogleAuthPlugin falls back to @string/default_web_client_id from google-services.json when serverClientId is empty
      const res = await GoldPriceGoogleAuth.signIn({ serverClientId: webClientId });
      if (!res?.idToken) {
        return {
          success: false,
          errorCode: 'MISSING_ID_TOKEN',
          message: 'لم يرجع مزود Google رمز تحقق صالحاً (ID Token).',
        };
      }
      return {
        success: true,
        idToken: res.idToken,
        email: res.email,
        displayName: res.displayName,
      };
    } catch (err: any) {
      const code = String(err?.code || err?.message || 'NATIVE_GOOGLE_ERROR');
      if (/cancel/i.test(code)) {
        return {
          success: false,
          errorCode: 'USER_CANCELLED',
          message: 'تم إلغاء تسجيل الدخول عبر Google.',
        };
      }
      if (/NO_GOOGLE_ACCOUNT_ON_DEVICE/i.test(code)) {
        return {
          success: false,
          errorCode: 'NO_GOOGLE_ACCOUNT_ON_DEVICE',
          message:
            'لا يوجد حساب Google مسجّل حاليًا على هذا الجهاز. يرجى إضافة حساب Google من إعدادات جهاز Android أو تسجيل الدخول بالبريد وكلمة المرور.',
        };
      }
      if (/NO_CREDENTIAL|DEVELOPER_ERROR|CONFIG|SHA/i.test(code)) {
        return {
          success: false,
          errorCode: 'NATIVE_GOOGLE_CONFIG_REQUIRED',
          message:
            'تعذر إتمام تسجيل الدخول عبر Google داخل التطبيق. يرجى المحاولة مرة أخرى أو تسجيل الدخول بالبريد الإلكتروني وكلمة المرور.',
        };
      }
      return {
        success: false,
        errorCode: code,
        message: err?.message || 'تعذر إتمام تسجيل الدخول عبر Google داخل التطبيق.',
      };
    }
  }

  isGoogleSignInAvailableOnCurrentShell(): boolean {
    if (import.meta.env.VITE_STORE_CHANNEL === 'appstore') {
      return false;
    }
    const env = (typeof import.meta !== 'undefined' && (import.meta as any).env) || {};
    if (
      String(env.VITE_DISABLE_GMS_AUTH || '').trim().toLowerCase() === 'true' ||
      String(env.VITE_STORE_CHANNEL || '').trim().toLowerCase() === 'appgallery'
    ) {
      return false;
    }
    if (!this.isNativeCapacitor()) return true;
    try {
      return Capacitor.isPluginAvailable('GoldPriceGoogleAuth');
    } catch {
      return false;
    }
  }

  async shareContent(payload: NativeSharePayload): Promise<boolean> {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share(payload);
        return true;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(payload.url);
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }

  syncSystemBarsForTheme(theme: 'dark' | 'light'): void {
    if (!this.isNativeCapacitor()) return;
    const isLight = theme === 'light';
    void StatusBar.setStyle({ style: isLight ? Style.Light : Style.Dark }).catch(() => undefined);
    if (this.getPlatform() === 'android') {
      void StatusBar.setBackgroundColor({ color: isLight ? '#F8F5EE' : '#050506' }).catch(
        () => undefined
      );
    }
  }

  openExternalSafe(url: string): void {
    void openExternalUrlInCustomTab(url);
  }
}

export const nativeMobileService = new NativeMobileService();
