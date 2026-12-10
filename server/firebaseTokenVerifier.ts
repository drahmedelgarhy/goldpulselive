import crypto from 'crypto';
import { verifyFirebaseIdTokenViaAdmin } from './firebaseAdminDeletionService';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

export function getFirebaseProjectId(): string {
  return String(
    process.env.FIREBASE_PROJECT_ID ||
      process.env.VITE_FIREBASE_PROJECT_ID ||
      'goldpulselive-76a8a'
  ).trim();
}

export const FIREBASE_PROJECT_ID = getFirebaseProjectId();

export interface VerifiedFirebaseCustomClaims {
  role?: string;
  admin?: boolean;
  superAdmin?: boolean;
}

export interface VerifiedFirebaseToken {
  uid: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
  phoneNumber?: string;
  signInProvider?: string;
  authTime?: number;
  customClaims?: VerifiedFirebaseCustomClaims;
}

interface CertCacheState {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CertCacheState = {
  certs: {},
  expiresAt: 0,
};

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  return match ? Math.max(60, parseInt(match[1], 10)) : 3600;
}

async function getGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && Object.keys(certCache.certs).length > 0 && now < certCache.expiresAt) {
    return certCache.certs;
  }

  const res = await fetch(GOOGLE_CERTS_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    if (Object.keys(certCache.certs).length > 0) {
      return certCache.certs;
    }
    throw new Error(`Failed to fetch Google X.509 certificates (${res.status})`);
  }

  const certs = (await res.json()) as Record<string, string>;
  const maxAge = parseMaxAgeSeconds(res.headers.get('cache-control'));
  certCache = {
    certs,
    expiresAt: now + maxAge * 1000,
  };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    return JSON.parse(Buffer.from(segment, 'base64url').toString('utf-8')) as T;
  } catch {
    return null;
  }
}

/**
 * Verifies a Firebase Authentication ID token on the server.
 *
 * Strategy (defense-in-depth):
 * 1. Whenever Firebase Admin SDK is configured (Service Account / ADC, or Auth Emulator in non-production),
 *    verifies via official `firebase-admin/auth` `verifyIdToken(token, true)` WITH revocation checking.
 *    If Admin SDK is configured and rejects the token, NEVER falls back to local verification.
 * 2. When Firebase Admin Service Account credentials are not mounted on the host, cryptographically
 *    verifies the RS256 signature against Google's official X.509 certificates for `goldprice-55a8f`
 *    and enforces strict `alg`, `aud`, `iss`, `sub`, `exp`, `iat`, and `auth_time` checks.
 */
export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseToken | null> {
  if (!idToken || typeof idToken !== 'string') return null;
  const cleanToken = idToken.trim();
  if (!cleanToken) return null;

  // 1. Primary path: Official Firebase Admin SDK (with checkRevoked = true)
  const adminRes = await verifyFirebaseIdTokenViaAdmin(cleanToken);
  if (adminRes.configured) {
    if (!adminRes.verified) return null;
    return {
      uid: adminRes.verified.uid,
      email: adminRes.verified.email,
      emailVerified: adminRes.verified.emailVerified,
      name: adminRes.verified.name,
      picture: adminRes.verified.picture,
      phoneNumber: adminRes.verified.phoneNumber,
      signInProvider: adminRes.verified.signInProvider,
      authTime: adminRes.verified.authTime,
      customClaims: adminRes.verified.customClaims,
    };
  }

  // 2. Cryptographic fallback when Service Account JSON is not configured: Google official X.509 RS256 verification
  const parts = cleanToken.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, signatureB64] = parts;
  if (!headerB64 || !payloadB64 || !signatureB64) return null;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  const payload = decodeBase64UrlJson<Record<string, any>>(payloadB64);

  if (!header || !payload || header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid.trim()) {
    return null;
  }

  let certs = await getGooglePublicCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await getGooglePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    return null;
  }

  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const isValidSig = verifier.verify(certPem, signatureB64, 'base64url');
    if (!isValidSig) {
      return null;
    }
  } catch {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const activeProjectId = getFirebaseProjectId();
  const expectedIssuer = `https://securetoken.google.com/${activeProjectId}`;

  if (payload.aud !== activeProjectId) return null;
  if (payload.iss !== expectedIssuer) return null;
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) return null;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;
  if (typeof payload.auth_time !== 'number' || payload.auth_time > nowSec + 300) return null;

  const customClaims: VerifiedFirebaseCustomClaims = {
    role: typeof payload.role === 'string' && payload.role.trim() ? payload.role.trim() : undefined,
    admin: payload.admin === true,
    superAdmin: payload.superAdmin === true,
  };

  const resolvedEmail =
    typeof payload.email === 'string' && payload.email.trim()
      ? payload.email.toLowerCase().trim()
      : Array.isArray(payload.firebase?.identities?.email) &&
          typeof payload.firebase.identities.email[0] === 'string'
        ? payload.firebase.identities.email[0].toLowerCase().trim()
        : undefined;

  return {
    uid: payload.sub,
    email: resolvedEmail,
    emailVerified: Boolean(payload.email_verified || payload.firebase?.sign_in_provider === 'google.com'),
    name: typeof payload.name === 'string' ? payload.name.trim() : undefined,
    picture: typeof payload.picture === 'string' ? payload.picture : undefined,
    phoneNumber: typeof payload.phone_number === 'string' ? payload.phone_number : undefined,
    signInProvider:
      typeof payload.firebase?.sign_in_provider === 'string'
        ? payload.firebase.sign_in_provider
        : 'firebase',
    authTime: typeof payload.auth_time === 'number' ? payload.auth_time : undefined,
    customClaims,
  };
}
