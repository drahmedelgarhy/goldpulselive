export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

const metaEnv: Record<string, any> =
  typeof import.meta !== 'undefined' && (import.meta as any).env ? (import.meta as any).env : {};

export function isRealGa4MeasurementId(id?: string | null): boolean {
  if (!id) return false;
  const trimmed = String(id).trim();
  return (
    /^G-[A-Z0-9]{6,14}$/i.test(trimmed) &&
    !trimmed.includes('000000') &&
    !/XXXX|GPULSE|EXAMPLE|PLACEHOLDER/i.test(trimmed)
  );
}

const rawViteGaId = String(metaEnv.VITE_GA_MEASUREMENT_ID || '').trim();
const rawFirebaseGaId = String(metaEnv.VITE_FIREBASE_MEASUREMENT_ID || '').trim();
const resolvedMeasurementId =
  (isRealGa4MeasurementId(rawViteGaId) ? rawViteGaId : isRealGa4MeasurementId(rawFirebaseGaId) ? rawFirebaseGaId : '') ||
  undefined;

function resolveEffectiveAuthDomain(): string {
  const defaultAuthDomain = String(metaEnv.VITE_FIREBASE_AUTH_DOMAIN || '').trim();
  const customEnabled = String(metaEnv.VITE_FIREBASE_CUSTOM_AUTH_DOMAIN_ENABLED || '').trim().toLowerCase() === 'true';
  const customDomain = String(metaEnv.VITE_FIREBASE_CUSTOM_AUTH_DOMAIN || 'goldpulselive.com')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');

  if (customEnabled && customDomain && typeof window !== 'undefined') {
    const host = String(window.location?.hostname || '').toLowerCase();
    if (host && host !== 'localhost' && host !== '127.0.0.1' && (host === customDomain || host.endsWith(`.${customDomain}`))) {
      return customDomain;
    }
  }
  return defaultAuthDomain;
}

export const firebaseConfig: FirebaseClientConfig = {
  apiKey: String(metaEnv.VITE_FIREBASE_API_KEY || '').trim(),
  authDomain: resolveEffectiveAuthDomain(),
  projectId: String(metaEnv.VITE_FIREBASE_PROJECT_ID || '').trim(),
  storageBucket: String(metaEnv.VITE_FIREBASE_STORAGE_BUCKET || '').trim(),
  messagingSenderId: String(metaEnv.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim(),
  appId: String(metaEnv.VITE_FIREBASE_APP_ID || '').trim(),
  measurementId: resolvedMeasurementId,
};

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );
}

export function getResolvedGa4ClientConfig(envOverride?: Record<string, string | undefined>): {
  measurementId: string | null;
  source: 'VITE_GA_MEASUREMENT_ID' | 'VITE_FIREBASE_MEASUREMENT_ID' | 'none';
  projectId: string;
  status: 'Connected' | 'Awaiting ID';
} {
  const sourceEnv = envOverride || metaEnv;
  const gaDirect = String(sourceEnv.VITE_GA_MEASUREMENT_ID || '').trim();
  const gaFirebase = String(sourceEnv.VITE_FIREBASE_MEASUREMENT_ID || '').trim();
  const projectId = String(sourceEnv.VITE_FIREBASE_PROJECT_ID || firebaseConfig.projectId || 'goldpulselive-76a8a').trim();

  if (isRealGa4MeasurementId(gaDirect)) {
    return {
      measurementId: gaDirect,
      source: 'VITE_GA_MEASUREMENT_ID',
      projectId,
      status: 'Connected',
    };
  }
  if (isRealGa4MeasurementId(gaFirebase)) {
    return {
      measurementId: gaFirebase,
      source: 'VITE_FIREBASE_MEASUREMENT_ID',
      projectId,
      status: 'Connected',
    };
  }
  return {
    measurementId: null,
    source: 'none',
    projectId,
    status: 'Awaiting ID',
  };
}
