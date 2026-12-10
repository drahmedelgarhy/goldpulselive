import crypto from 'crypto';
import fs from 'fs';
import {
  initializeApp,
  cert,
  applicationDefault,
  getApps,
  deleteApp,
  type App,
  type ServiceAccount,
} from 'firebase-admin/app';
import { getAuth, type Auth, type DecodedIdToken, type UserRecord } from 'firebase-admin/auth';
import { initializeFirestore, type Firestore } from 'firebase-admin/firestore';
import { getOwnerAllowlist } from './authService';

export type FirebaseAdminMode = 'service_account' | 'emulator' | 'unconfigured';

export type FirebaseAdminDeletionStatus =
  | 'deleted'
  | 'not_found'
  | 'unconfigured'
  | 'forbidden_owner'
  | 'error';

export interface FirebaseAdminDeletionResult {
  configured: boolean;
  mode: FirebaseAdminMode;
  status: FirebaseAdminDeletionStatus;
  resolvedUids: string[];
  tokensRevoked: boolean;
  firestoreDeletedDocs: number;
  errorCode?: string;
  errorMessage?: string;
}

export interface VerifiedAdminFirebaseToken {
  uid: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
  phoneNumber?: string;
  authTime?: number;
  signInProvider?: string;
  customClaims?: {
    role?: string;
    admin?: boolean;
    superAdmin?: boolean;
  };
}

interface AdminSdkRuntime {
  fingerprint: string;
  mode: FirebaseAdminMode;
  projectId: string;
  app: App | null;
  adminAuth: Auth | null;
  adminDb: Firestore | null;
}

const ADMIN_APP_NAME = 'goldprice-account-deletion-admin';

const DIRECT_USER_COLLECTIONS = ['users', 'userProfiles', 'userPreferences'] as const;
const OWNED_USER_COLLECTIONS = [
  'watchlists',
  'priceAlerts',
  'portfolios',
  'academyProgress',
  'bookmarks',
  'notifications',
] as const;

let cachedRuntime: AdminSdkRuntime | null = null;

export async function resetFirebaseAdminTokenCacheForTests(): Promise<void> {
  cachedRuntime = null;
  const existing = getApps().find((a) => a.name === ADMIN_APP_NAME);
  if (existing) {
    try {
      await deleteApp(existing);
    } catch {
      // Ignore cleanup errors during test reset
    }
  }
}

export function isProtectedFirebaseTarget(params: {
  uid?: string | null;
  email?: string | null;
}): boolean {
  const owner = getOwnerAllowlist();
  const cleanUid = typeof params.uid === 'string' ? params.uid.trim() : '';
  const cleanEmail = typeof params.email === 'string' ? params.email.trim().toLowerCase() : '';
  if (owner.uid && cleanUid && cleanUid === owner.uid) return true;
  if (owner.email && cleanEmail && cleanEmail === owner.email) return true;
  return false;
}

function scrubSecretsFromMessage(message: unknown): string {
  const raw = typeof message === 'string' ? message : String(message || 'Unknown error');
  return raw
    .replace(/-----BEGIN[^-]*-----[\s\S]*?-----END[^-]*-----/g, '[redacted-key]')
    .replace(/ya29\.[A-Za-z0-9\-_]+/g, '[redacted-token]')
    .slice(0, 260);
}

function resolveServiceAccountFromEnv(): {
  serviceAccount: ServiceAccount | null;
  useApplicationDefault: boolean;
  rawTag: string;
} {
  const inline = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  const filePath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();

  let jsonStr = '';
  if (inline) {
    if (inline.startsWith('{')) {
      jsonStr = inline;
    } else if (fs.existsSync(inline)) {
      try {
        jsonStr = fs.readFileSync(inline, 'utf-8');
      } catch {
        jsonStr = '';
      }
    } else {
      try {
        const decoded = Buffer.from(inline, 'base64').toString('utf-8').trim();
        if (decoded.startsWith('{')) {
          jsonStr = decoded;
        }
      } catch {
        jsonStr = '';
      }
    }
  } else if (filePath && fs.existsSync(filePath)) {
    try {
      jsonStr = fs.readFileSync(filePath, 'utf-8');
    } catch {
      jsonStr = '';
    }
  }

  if (jsonStr) {
    try {
      const parsed = JSON.parse(jsonStr);
      if (parsed?.client_email && parsed?.private_key && parsed?.project_id) {
        const sa: ServiceAccount = {
          projectId: String(parsed.project_id).trim(),
          clientEmail: String(parsed.client_email).trim(),
          privateKey: String(parsed.private_key).replace(/\\n/g, '\n'),
        };
        const rawTag = crypto.createHash('sha256').update(jsonStr).digest('hex').slice(0, 16);
        return { serviceAccount: sa, useApplicationDefault: false, rawTag };
      }
    } catch (err) {
      console.warn('[firebaseAdminDeletion] Failed to parse service account credentials:', scrubSecretsFromMessage(err));
    }
  }

  if (filePath && fs.existsSync(filePath)) {
    return { serviceAccount: null, useApplicationDefault: true, rawTag: `adc:${filePath}` };
  }

  return { serviceAccount: null, useApplicationDefault: false, rawTag: '' };
}

async function getOrCreateAdminRuntime(): Promise<AdminSdkRuntime> {
  const isProd = process.env.NODE_ENV === 'production';
  const authEmulator = !isProd ? process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim() || '' : '';
  const fsEmulator = !isProd ? process.env.FIRESTORE_EMULATOR_HOST?.trim() || '' : '';
  const configuredProjectId =
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    'goldprice-55a8f';

  if (authEmulator) {
    const fingerprint = `emulator:${authEmulator}:${fsEmulator}:${configuredProjectId}`;
    if (cachedRuntime && cachedRuntime.fingerprint === fingerprint) {
      return cachedRuntime;
    }

    const existing = getApps().find((a) => a.name === ADMIN_APP_NAME);
    if (existing) {
      await deleteApp(existing).catch(() => {});
    }

    const app = initializeApp({ projectId: configuredProjectId }, ADMIN_APP_NAME);
    const adminAuth = getAuth(app);
    const adminDb = fsEmulator ? initializeFirestore(app, { preferRest: true }) : null;

    cachedRuntime = {
      fingerprint,
      mode: 'emulator',
      projectId: configuredProjectId,
      app,
      adminAuth,
      adminDb,
    };
    return cachedRuntime;
  }

  const { serviceAccount, useApplicationDefault, rawTag } = resolveServiceAccountFromEnv();
  if (serviceAccount || useApplicationDefault) {
    const projectId = serviceAccount?.projectId || configuredProjectId;
    const fingerprint = `sa:${projectId}:${rawTag}`;
    if (cachedRuntime && cachedRuntime.fingerprint === fingerprint) {
      return cachedRuntime;
    }

    const existing = getApps().find((a) => a.name === ADMIN_APP_NAME);
    if (existing) {
      await deleteApp(existing).catch(() => {});
    }

    const credential = serviceAccount ? cert(serviceAccount) : applicationDefault();
    const app = initializeApp({ credential, projectId }, ADMIN_APP_NAME);
    const adminAuth = getAuth(app);
    const adminDb = initializeFirestore(app, { preferRest: true });

    cachedRuntime = {
      fingerprint,
      mode: 'service_account',
      projectId,
      app,
      adminAuth,
      adminDb,
    };
    return cachedRuntime;
  }

  const unconfFingerprint = `unconfigured:${configuredProjectId}`;
  if (cachedRuntime && cachedRuntime.fingerprint === unconfFingerprint) {
    return cachedRuntime;
  }
  const existing = getApps().find((a) => a.name === ADMIN_APP_NAME);
  if (existing) {
    await deleteApp(existing).catch(() => {});
  }

  cachedRuntime = {
    fingerprint: unconfFingerprint,
    mode: 'unconfigured',
    projectId: configuredProjectId,
    app: null,
    adminAuth: null,
    adminDb: null,
  };
  return cachedRuntime;
}

/**
 * Verifies a Firebase ID Token via official `firebase-admin/auth` SDK with revocation checking (`checkRevoked = true`).
 */
export async function verifyFirebaseIdTokenViaAdmin(idToken: string): Promise<{
  configured: boolean;
  verified: VerifiedAdminFirebaseToken | null;
  errorCode?: string;
}> {
  const cleanToken = typeof idToken === 'string' ? idToken.trim() : '';
  if (!cleanToken) {
    return { configured: true, verified: null, errorCode: 'auth/invalid-id-token' };
  }

  const runtime = await getOrCreateAdminRuntime();
  if (runtime.mode === 'unconfigured' || !runtime.adminAuth) {
    return { configured: false, verified: null };
  }

  try {
    const decoded: DecodedIdToken = await runtime.adminAuth.verifyIdToken(cleanToken, true);
    const decodedAny = decoded as Record<string, any>;
    const resolvedEmail =
      typeof decoded.email === 'string' && decoded.email.trim()
        ? decoded.email.toLowerCase().trim()
        : Array.isArray(decoded.firebase?.identities?.email) &&
            typeof decoded.firebase.identities.email[0] === 'string'
          ? decoded.firebase.identities.email[0].toLowerCase().trim()
          : undefined;
    return {
      configured: true,
      verified: {
        uid: decoded.uid,
        email: resolvedEmail,
        emailVerified: Boolean(decoded.email_verified || decoded.firebase?.sign_in_provider === 'google.com'),
        name: typeof decodedAny.name === 'string' ? decodedAny.name.trim() : undefined,
        picture: typeof decoded.picture === 'string' ? decoded.picture : undefined,
        phoneNumber: typeof decoded.phone_number === 'string' ? decoded.phone_number : undefined,
        authTime: typeof decoded.auth_time === 'number' ? decoded.auth_time : undefined,
        signInProvider:
          typeof decoded.firebase?.sign_in_provider === 'string'
            ? decoded.firebase.sign_in_provider
            : 'firebase',
        customClaims: {
          role: typeof decodedAny.role === 'string' && decodedAny.role.trim() ? decodedAny.role.trim() : undefined,
          admin: decodedAny.admin === true,
          superAdmin: decodedAny.superAdmin === true,
        },
      },
    };
  } catch (err: any) {
    const errorCode =
      typeof err?.code === 'string' && err.code.trim() ? err.code.trim() : 'auth/invalid-id-token';
    return { configured: true, verified: null, errorCode };
  }
}

async function purgeUserFirestoreDocuments(adminDb: Firestore, targetUid: string): Promise<number> {
  let deletedCount = 0;

  for (const col of DIRECT_USER_COLLECTIONS) {
    try {
      const ref = adminDb.collection(col).doc(targetUid);
      const snap = await ref.get();
      if (snap.exists) {
        await ref.delete();
        deletedCount += 1;
      }
    } catch {
      // Non-fatal: continue purging remaining collections before deleting Auth user
    }
  }

  for (const col of OWNED_USER_COLLECTIONS) {
    try {
      const qSnap = await adminDb.collection(col).where('uid', '==', targetUid).limit(250).get();
      if (!qSnap.empty) {
        const batch = adminDb.batch();
        for (const d of qSnap.docs) {
          batch.delete(d.ref);
        }
        await batch.commit();
        deletedCount += qSnap.size;
      }
    } catch {
      // Non-fatal: continue purging remaining collections
    }
  }

  return deletedCount;
}

/**
 * Authoritative server-side deletion for Firebase Authentication & Cloud Firestore user data
 * powered exclusively by the official `firebase-admin` SDK (Service Account or Firebase Emulators).
 */
export async function deleteFirebaseIdentityAndFirestoreServerSide(params: {
  uid?: string | null;
  email?: string | null;
}): Promise<FirebaseAdminDeletionResult> {
  if (isProtectedFirebaseTarget(params)) {
    return {
      configured: true,
      mode: 'unconfigured',
      status: 'forbidden_owner',
      resolvedUids: [],
      tokensRevoked: false,
      firestoreDeletedDocs: 0,
      errorCode: 'forbidden_owner',
      errorMessage: 'لا يمكن حذف حساب المالك الرئيسي للنظام.',
    };
  }

  const runtime = await getOrCreateAdminRuntime();
  if (runtime.mode === 'unconfigured' || !runtime.adminAuth) {
    return {
      configured: false,
      mode: 'unconfigured',
      status: 'unconfigured',
      resolvedUids: [],
      tokensRevoked: false,
      firestoreDeletedDocs: 0,
    };
  }

  const adminAuth = runtime.adminAuth;
  const cleanUid = typeof params.uid === 'string' ? params.uid.trim() : '';
  const cleanEmail = typeof params.email === 'string' ? params.email.trim().toLowerCase() : '';

  const matchedUsers = new Map<string, UserRecord>();

  try {
    if (cleanUid) {
      try {
        const rec = await adminAuth.getUser(cleanUid);
        matchedUsers.set(rec.uid, rec);
      } catch (err: any) {
        if (err?.code !== 'auth/user-not-found') {
          throw err;
        }
      }
    }

    if (cleanEmail) {
      try {
        const recByEmail = await adminAuth.getUserByEmail(cleanEmail);
        matchedUsers.set(recByEmail.uid, recByEmail);
      } catch (err: any) {
        if (err?.code !== 'auth/user-not-found') {
          throw err;
        }
      }
    }
  } catch (err: any) {
    return {
      configured: true,
      mode: runtime.mode,
      status: 'error',
      resolvedUids: [],
      tokensRevoked: false,
      firestoreDeletedDocs: 0,
      errorCode: 'identity_lookup_failed',
      errorMessage: `فشل التحقق من حساب Firebase عبر Admin SDK (${scrubSecretsFromMessage(err?.message || err)}).`,
    };
  }

  for (const matched of matchedUsers.values()) {
    if (isProtectedFirebaseTarget({ uid: matched.uid, email: matched.email })) {
      return {
        configured: true,
        mode: runtime.mode,
        status: 'forbidden_owner',
        resolvedUids: [],
        tokensRevoked: false,
        firestoreDeletedDocs: 0,
        errorCode: 'forbidden_owner',
        errorMessage: 'لا يمكن حذف حساب المالك الرئيسي للنظام.',
      };
    }
  }

  const matchedUids = Array.from(matchedUsers.keys());
  if (matchedUids.length === 0) {
    return {
      configured: true,
      mode: runtime.mode,
      status: 'not_found',
      resolvedUids: [],
      tokensRevoked: false,
      firestoreDeletedDocs: 0,
    };
  }

  let totalFirestoreDeletedDocs = 0;

  for (const targetUid of matchedUids) {
    // 1. Revoke Firebase refresh tokens immediately
    try {
      await adminAuth.revokeRefreshTokens(targetUid);
    } catch (err: any) {
      if (err?.code !== 'auth/user-not-found') {
        return {
          configured: true,
          mode: runtime.mode,
          status: 'error',
          resolvedUids: matchedUids,
          tokensRevoked: false,
          firestoreDeletedDocs: totalFirestoreDeletedDocs,
          errorCode: 'token_revoke_failed',
          errorMessage: `تعذر إبطال جلسات Firebase للمستخدم (${scrubSecretsFromMessage(err?.message || err)}).`,
        };
      }
    }

    // 2. Purge Firestore documents owned by this UID before deleting Auth user
    if (runtime.adminDb) {
      totalFirestoreDeletedDocs += await purgeUserFirestoreDocuments(runtime.adminDb, targetUid);
    }

    // 3. Delete Firebase Authentication account
    try {
      await adminAuth.deleteUser(targetUid);
    } catch (err: any) {
      if (err?.code !== 'auth/user-not-found') {
        return {
          configured: true,
          mode: runtime.mode,
          status: 'error',
          resolvedUids: matchedUids,
          tokensRevoked: true,
          firestoreDeletedDocs: totalFirestoreDeletedDocs,
          errorCode: 'firebase_delete_failed',
          errorMessage: `تعذر حذف حساب المصادقة في Firebase (${scrubSecretsFromMessage(err?.message || err)}).`,
        };
      }
    }
  }

  return {
    configured: true,
    mode: runtime.mode,
    status: 'deleted',
    resolvedUids: matchedUids,
    tokensRevoked: true,
    firestoreDeletedDocs: totalFirestoreDeletedDocs,
  };
}
