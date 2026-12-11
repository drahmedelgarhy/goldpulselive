import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  Auth,
} from 'firebase/auth';
import {
  firebaseConfig,
  isRealGa4MeasurementId,
  getResolvedGa4ClientConfig,
  isFirebaseConfigured,
  type FirebaseClientConfig,
} from './firebaseConfigHelper';

export {
  isRealGa4MeasurementId,
  getResolvedGa4ClientConfig,
  isFirebaseConfigured,
  type FirebaseClientConfig,
};

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let analyticsInitialized = false;
let analyticsInitPromise: Promise<boolean> | null = null;

export function isPhoneAuthEnabled(): boolean {
  // STRICT REQUIREMENT: Phone authentication & SMS OTP are strictly disabled
  return false;
}

export function getFirebaseProjectInfo() {
  return {
    configured: isFirebaseConfigured(),
    projectId: firebaseConfig.projectId || 'goldpulselive-76a8a',
    authDomain: firebaseConfig.authDomain || 'goldpulselive-76a8a.firebaseapp.com',
    appId: firebaseConfig.appId || '',
    phoneAuthEnabled: isPhoneAuthEnabled(),
  };
}

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) return null;
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  return cachedApp;
}

export function getFirebaseAuth(): Auth | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!cachedAuth) {
    try {
      cachedAuth = initializeAuth(app, {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence],
        popupRedirectResolver: browserPopupRedirectResolver,
      });
    } catch {
      cachedAuth = getAuth(app);
    }
  }
  return cachedAuth;
}

/**
 * Safely attach Firebase Analytics Web SDK to the active goldpulselive-76a8a app
 * without affecting Firebase Authentication in any way.
 */
export async function initFirebaseAnalyticsSafe(): Promise<boolean> {
  if (import.meta.env.VITE_STORE_CHANNEL === 'appstore') return false;
  if (analyticsInitialized) return true;
  if (typeof window === 'undefined' || !firebaseConfig.measurementId || !isRealGa4MeasurementId(firebaseConfig.measurementId)) {
    return false;
  }
  const app = getFirebaseApp();
  if (!app) return false;

  if (analyticsInitPromise) {
    return analyticsInitPromise;
  }

  analyticsInitPromise = (async () => {
    try {
      const { isSupported, initializeAnalytics } = await import('firebase/analytics');
      const supported = await isSupported();
      if (!supported) return false;
      initializeAnalytics(app, { config: { send_page_view: false } });
      analyticsInitialized = true;
      return true;
    } catch {
      return false;
    } finally {
      analyticsInitPromise = null;
    }
  })();

  return analyticsInitPromise;
}
