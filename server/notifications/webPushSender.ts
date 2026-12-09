/**
 * GoldPulse Live Web Push & Mobile Push Pure-Node Sender
 * ---------------------------------------------------------------------------
 * - Zero external npm dependencies: uses pure `node:crypto` and native `fetch`.
 * - RFC 8291 Web Push Encryption (`aes128gcm`) with RFC 8188 HTTP framing.
 * - RFC 8292 ES256 VAPID Authorization header generation.
 * - Google Cloud / FCM HTTP v1 (OAuth2 service account JWT assertion) & Legacy FCM fallback.
 * - Honest credential detection: never fabricates delivery.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export interface VapidKeys {
  publicKeyB64Url: string; // 65-byte uncompressed EC point (04 || x || y) in base64url
  privateKey: crypto.KeyObject;
  privateKeyPem?: string;
  privateKeyJwk?: Record<string, any>;
  subject: string;
  source: 'env' | 'server_generated_vapid';
}

export interface WebPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string; // base64 or base64url of 65-byte uncompressed EC point
    auth: string;   // base64 or base64url of 16-byte secret
  };
}

export interface FcmDeviceTokenRecord {
  id?: string;
  uid?: string;
  token: string;
  platform?: 'android' | 'ios' | 'web';
  status?: string;
  updatedAt?: string;
}

// In-memory cache of loaded VAPID keys
let cachedVapidKeys: VapidKeys | null = null;

// In-memory OAuth2 token cache for FCM HTTP v1
let cachedOAuth2Token: { accessToken: string; expiresAtSec: number } | null = null;

/**
 * Normalizes a base64 or base64url string to a Buffer
 */
function base64ToBuffer(str: string): Buffer {
  const clean = str.trim();
  const isBase64Standard = clean.includes('+') || clean.includes('/');
  return Buffer.from(clean, isBase64Standard ? 'base64' : 'base64url');
}

/**
 * Extracts raw 65-byte uncompressed EC point from a public KeyObject
 */
function rawUncompressedFromPublicKey(pubKey: crypto.KeyObject): Buffer {
  const jwk = pubKey.export({ format: 'jwk' });
  if (!jwk.x || !jwk.y) throw new Error('Invalid EC public key JWK: missing coordinates');
  const x = Buffer.from(jwk.x, 'base64url');
  const y = Buffer.from(jwk.y, 'base64url');
  return Buffer.concat([Buffer.from([0x04]), x, y]);
}

/**
 * Creates a public KeyObject from a raw 65-byte uncompressed EC point
 */
function publicKeyFromRawUncompressed(raw: Buffer): crypto.KeyObject {
  if (raw.length !== 65 || raw[0] !== 0x04) {
    throw new Error(`Invalid EC uncompressed public key: expected 65 bytes starting with 0x04, got ${raw.length} bytes`);
  }
  return crypto.createPublicKey({
    key: {
      kty: 'EC',
      crv: 'P-256',
      x: raw.subarray(1, 33).toString('base64url'),
      y: raw.subarray(33, 65).toString('base64url'),
    },
    format: 'jwk',
  });
}

/**
 * Parses VAPID keys from environment variables or throws if invalid
 */
function parseVapidFromEnv(): VapidKeys | null {
  const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!envPub || !envPriv) return null;

  try {
    let pubKeyObj: crypto.KeyObject;
    let pubRaw: Buffer;

    if (envPub.includes('-----BEGIN')) {
      pubKeyObj = crypto.createPublicKey(envPub);
      pubRaw = rawUncompressedFromPublicKey(pubKeyObj);
    } else {
      pubRaw = base64ToBuffer(envPub);
      pubKeyObj = publicKeyFromRawUncompressed(pubRaw);
    }

    let privKeyObj: crypto.KeyObject;
    if (envPriv.includes('-----BEGIN')) {
      privKeyObj = crypto.createPrivateKey(envPriv);
    } else if (envPriv.startsWith('{')) {
      privKeyObj = crypto.createPrivateKey({ key: JSON.parse(envPriv), format: 'jwk' });
    } else {
      const rawPriv = base64ToBuffer(envPriv);
      if (rawPriv.length === 32) {
        privKeyObj = crypto.createPrivateKey({
          key: {
            kty: 'EC',
            crv: 'P-256',
            d: rawPriv.toString('base64url'),
            x: pubRaw.subarray(1, 33).toString('base64url'),
            y: pubRaw.subarray(33, 65).toString('base64url'),
          },
          format: 'jwk',
        });
      } else {
        throw new Error('Unsupported private key length');
      }
    }

    const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:notifications@goldpulselive.com';
    return {
      publicKeyB64Url: pubRaw.toString('base64url'),
      privateKey: privKeyObj,
      subject,
      source: 'env',
    };
  } catch (err) {
    console.warn('[webPushSender] Failed to parse VAPID keys from environment:', err);
    return null;
  }
}

/**
 * Loads or generates persistent VAPID keys (atomic disk write).
 */
export function getOrCreateVapidKeys(dataDir: string): VapidKeys {
  if (cachedVapidKeys) {
    return cachedVapidKeys;
  }

  // 1. Check environment variables first
  const envKeys = parseVapidFromEnv();
  if (envKeys) {
    cachedVapidKeys = envKeys;
    return envKeys;
  }

  // 2. Check disk store
  const filePath = path.join(dataDir, '.vapid_keys.json');
  if (fs.existsSync(filePath)) {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(content);
      if (parsed.publicKeyB64Url && (parsed.privateKeyPem || parsed.privateKeyJwk)) {
        const privKeyObj = parsed.privateKeyPem
          ? crypto.createPrivateKey(parsed.privateKeyPem)
          : crypto.createPrivateKey({ key: parsed.privateKeyJwk, format: 'jwk' });
        const subject = process.env.VAPID_SUBJECT?.trim() || parsed.subject || 'mailto:notifications@goldpulselive.com';
        cachedVapidKeys = {
          publicKeyB64Url: parsed.publicKeyB64Url,
          privateKey: privKeyObj,
          privateKeyPem: parsed.privateKeyPem,
          privateKeyJwk: parsed.privateKeyJwk,
          subject,
          source: 'server_generated_vapid',
        };
        return cachedVapidKeys;
      }
    } catch (err) {
      console.warn('[webPushSender] Failed to load .vapid_keys.json, generating new:', err);
    }
  }

  // 3. Generate new ECDSA P-256 keypair
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const pubRaw = rawUncompressedFromPublicKey(publicKey);
  const publicKeyB64Url = pubRaw.toString('base64url');
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }) as string;
  const privateKeyJwk = privateKey.export({ format: 'jwk' }) as Record<string, any>;
  const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:notifications@goldpulselive.com';

  const record = {
    publicKeyB64Url,
    privateKeyPem,
    privateKeyJwk,
    subject,
    source: 'server_generated_vapid',
    createdAt: new Date().toISOString(),
  };

  try {
    fs.mkdirSync(dataDir, { recursive: true });
    const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(record, null, 2), 'utf-8');
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    console.error('[webPushSender] Failed to save .vapid_keys.json atomically:', err);
  }

  cachedVapidKeys = {
    publicKeyB64Url,
    privateKey,
    privateKeyPem,
    privateKeyJwk,
    subject,
    source: 'server_generated_vapid',
  };

  return cachedVapidKeys;
}

/**
 * Builds RFC 8292 ES256 VAPID Authorization Header
 */
export function buildVapidAuthorizationHeader(endpointUrl: string, vapidKeys: VapidKeys): string {
  const origin = new URL(endpointUrl).origin;
  const nowSec = Math.floor(Date.now() / 1000);

  const header = {
    typ: 'JWT',
    alg: 'ES256',
  };

  const payload = {
    aud: origin,
    exp: nowSec + 12 * 3600, // 12 hours expiry
    sub: vapidKeys.subject,
  };

  const headerB64Url = Buffer.from(JSON.stringify(header), 'utf-8').toString('base64url');
  const payloadB64Url = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const signingInput = `${headerB64Url}.${payloadB64Url}`;

  // IEEE P1363 (raw 64-byte r || s) signature required by JWS ES256
  const sig = crypto.sign('sha256', Buffer.from(signingInput), {
    key: vapidKeys.privateKey,
    dsaEncoding: 'ieee-p1363',
  });

  const jwt = `${signingInput}.${sig.toString('base64url')}`;
  return `vapid t=${jwt}, k=${vapidKeys.publicKeyB64Url}`;
}

/**
 * Encrypts payload buffer using RFC 8291 (aes128gcm) & RFC 8188 framing
 */
export function encryptWebPushAes128Gcm(subscription: WebPushSubscription, payloadBuffer: Buffer): Buffer {
  if (!subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    throw new Error('Subscription keys p256dh and auth are required for Web Push encryption');
  }

  const uaPublic = base64ToBuffer(subscription.keys.p256dh);
  const authSecret = base64ToBuffer(subscription.keys.auth);

  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error(`Invalid user-agent p256dh key length ${uaPublic.length}; expected 65 uncompressed bytes`);
  }
  if (authSecret.length !== 16) {
    throw new Error(`Invalid user-agent auth secret length ${authSecret.length}; expected 16 bytes`);
  }

  const uaPublicKey = publicKeyFromRawUncompressed(uaPublic);

  // Generate ephemeral ECDH keypair for the Application Server
  const { privateKey: asPrivateKey, publicKey: asPublicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const asPublic = rawUncompressedFromPublicKey(asPublicKey);

  // Compute shared ECDH secret (32 bytes)
  const sharedSecret = crypto.diffieHellman({ privateKey: asPrivateKey, publicKey: uaPublicKey });

  // RFC 8291 Section 3.4 Key Derivation
  // info = "WebPush: info\0" || ua_public || as_public
  const ikmInfo = Buffer.concat([Buffer.from('WebPush: info\0', 'utf-8'), uaPublic, asPublic]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', sharedSecret, authSecret, ikmInfo, 32));

  // Generate 16-byte random salt for the message
  const salt = crypto.randomBytes(16);

  // Derive Content Encryption Key (CEK: 16 bytes) and Nonce (12 bytes)
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0', 'utf-8'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0', 'utf-8'), 12));

  // Record plaintext: payload + delimiter 0x02 (indicates final record, no extra zero-padding)
  const recordPlaintext = Buffer.concat([payloadBuffer, Buffer.from([0x02])]);

  // AES-128-GCM encryption
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ciphertext = Buffer.concat([cipher.update(recordPlaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  // RFC 8188 Header:
  // salt (16 bytes) || rs (4 bytes big-endian: 4096) || idlen (1 byte: 65) || asPublic (65 bytes)
  const rsBuf = Buffer.alloc(4);
  rsBuf.writeUInt32BE(4096, 0);
  const header = Buffer.concat([salt, rsBuf, Buffer.from([65]), asPublic]);

  return Buffer.concat([header, ciphertext, tag]);
}

/**
 * Decrypts RFC 8291 (aes128gcm) payload (Used for round-trip automated test suite)
 */
export function decryptWebPushAes128Gcm(
  encoded: Buffer,
  uaPrivateKeyPemOrKeyObject: any,
  authSecret: Buffer
): Buffer {
  let privKey: crypto.KeyObject;
  if (typeof uaPrivateKeyPemOrKeyObject === 'string') {
    const s = uaPrivateKeyPemOrKeyObject.trim();
    privKey = s.startsWith('{')
      ? crypto.createPrivateKey({ key: JSON.parse(s), format: 'jwk' })
      : crypto.createPrivateKey(s);
  } else {
    privKey = uaPrivateKeyPemOrKeyObject;
  }

  const uaPublicKey = crypto.createPublicKey(privKey);
  const uaPublic = rawUncompressedFromPublicKey(uaPublicKey);

  // Minimum size: 16 (salt) + 4 (rs) + 1 (idlen) + 65 (asPublic) + 1 (delimiter) + 16 (tag) = 103 bytes
  if (encoded.length < 86 + 17) {
    throw new Error('Encrypted Web Push buffer is too short to contain RFC 8188 header and tag');
  }

  const salt = encoded.subarray(0, 16);
  const _rs = encoded.readUInt32BE(16);
  const idlen = encoded[20];
  if (idlen !== 65) {
    throw new Error(`Unexpected key id length: ${idlen}; expected 65`);
  }

  const asPublic = encoded.subarray(21, 21 + idlen);
  const record = encoded.subarray(21 + idlen);
  if (record.length < 16) {
    throw new Error('Missing AES-GCM 16-byte authentication tag');
  }

  const ciphertext = record.subarray(0, record.length - 16);
  const tag = record.subarray(record.length - 16);

  const asPublicKey = publicKeyFromRawUncompressed(asPublic);
  const sharedSecret = crypto.diffieHellman({ privateKey: privKey, publicKey: asPublicKey });

  const ikmInfo = Buffer.concat([Buffer.from('WebPush: info\0', 'utf-8'), uaPublic, asPublic]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', sharedSecret, authSecret, ikmInfo, 32));

  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0', 'utf-8'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0', 'utf-8'), 12));

  const decipher = crypto.createDecipheriv('aes-128-gcm', cek, nonce);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

  // Strip trailing delimiter (0x02) and any padding (0x00)
  let end = plaintext.length;
  while (end > 0 && plaintext[end - 1] === 0x00) end--;
  if (end > 0 && plaintext[end - 1] === 0x02) end--;

  return plaintext.subarray(0, end);
}

/**
 * Validates that a Web Push subscription endpoint is a safe HTTPS push-service URL
 * and never targets loopback, RFC1918 private networks, or link-local metadata endpoints (SSRF guard).
 */
export function isSafeWebPushEndpoint(rawUrl: string): boolean {
  if (typeof rawUrl !== 'string' || rawUrl.length < 12 || rawUrl.length > 1024) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      !host ||
      host === 'localhost' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^0\./.test(host) ||
      (host.includes(':') && /^(fc[0-9a-f]{2}:|fd[0-9a-f]{2}:|fe80:)/i.test(host))
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Sends encrypted RFC 8291 Web Push message to browser push service
 */
export async function sendEncryptedWebPush(
  subscription: WebPushSubscription,
  payloadObj: any,
  vapidKeys: VapidKeys
): Promise<{ ok: boolean; permanent?: boolean; reason?: string }> {
  try {
    if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
      return { ok: false, permanent: true, reason: 'invalid_subscription' };
    }
    if (!isSafeWebPushEndpoint(subscription.endpoint)) {
      return { ok: false, permanent: true, reason: 'unsafe_push_endpoint_blocked' };
    }

    const payloadBuffer = Buffer.from(
      typeof payloadObj === 'string' ? payloadObj : JSON.stringify(payloadObj),
      'utf-8'
    );
    const encryptedBody = encryptWebPushAes128Gcm(subscription, payloadBuffer);
    const authHeader = buildVapidAuthorizationHeader(subscription.endpoint, vapidKeys);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    let res: Response;
    try {
      res = await fetch(subscription.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Encoding': 'aes128gcm',
          'TTL': '300',
          'Urgency': 'high',
          'Authorization': authHeader,
        },
        body: encryptedBody,
        redirect: 'manual',
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }

    if (res.status >= 200 && res.status < 300) {
      return { ok: true };
    }
    if (res.status === 404 || res.status === 410) {
      return { ok: false, permanent: true, reason: 'subscription_expired' };
    }
    return { ok: false, reason: `http_${res.status}` };
  } catch (err: any) {
    return { ok: false, reason: err?.message || 'push_network_error' };
  }
}

/**
 * Resolves Firebase service account credentials if configured in environment
 */
function resolveFirebaseServiceAccount(): { clientEmail: string; privateKey: string; projectId: string; tokenUri: string } | null {
  const inline = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  const filePath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();

  let jsonStr = '';
  if (inline) {
    if (inline.startsWith('{')) {
      jsonStr = inline;
    } else if (fs.existsSync(inline)) {
      try { jsonStr = fs.readFileSync(inline, 'utf-8'); } catch {}
    } else {
      try {
        const decoded = Buffer.from(inline, 'base64').toString('utf-8').trim();
        if (decoded.startsWith('{')) jsonStr = decoded;
      } catch {}
    }
  } else if (filePath && fs.existsSync(filePath)) {
    try { jsonStr = fs.readFileSync(filePath, 'utf-8'); } catch {}
  }

  if (!jsonStr) return null;

  try {
    const parsed = JSON.parse(jsonStr);
    if (parsed.client_email && parsed.private_key && parsed.project_id) {
      return {
        clientEmail: String(parsed.client_email).trim(),
        privateKey: String(parsed.private_key).replace(/\\n/g, '\n'),
        projectId: String(parsed.project_id).trim(),
        tokenUri: String(parsed.token_uri || 'https://oauth2.googleapis.com/token').trim(),
      };
    }
  } catch (err) {
    console.warn('[webPushSender] Failed to parse Firebase service account JSON:', (err as any)?.message || err);
  }
  return null;
}

export interface FcmSendResult {
  ok: boolean;
  permanent?: boolean;
  invalidToken?: boolean;
  permissionDenied?: boolean;
  missingPermission?: string;
  reason?: string;
  httpStatus?: number;
  providerMessageId?: string;
  errorCode?: string;
  errorStatus?: string;
  errorMessage?: string;
  rawErrorJson?: string;
}

export interface FcmValidationReport {
  ok: boolean;
  checkedAtUtc: string;
  configured: boolean;
  projectId: string | null;
  clientEmail: string | null;
  oauth2Ok: boolean;
  httpStatus: number | null;
  permissionDenied: boolean;
  missingPermission?: string | null;
  remediationHint?: string | null;
  errorCode: string | null;
  errorStatus: string | null;
  errorMessage: string | null;
  validateOnlyName: string | null;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 10_000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function parseGoogleFcmV1Error(rawText: string, httpStatus: number): {
  errorStatus: string;
  errorCode: string;
  errorMessage: string;
  rawErrorJson: string;
} {
  const trimmed = String(rawText || '').trim();
  try {
    const parsed: any = JSON.parse(trimmed);
    const err = parsed?.error || {};
    const details: any[] = Array.isArray(err.details) ? err.details : [];
    const fcmErrDetail = details.find(
      (d) => typeof d?.errorCode === 'string' || String(d?.['@type'] || '').includes('FcmError')
    );
    const iamDetail = details.find((d) => typeof d?.reason === 'string');
    const errorStatus = String(err.status || '').trim();
    const errorCode = String(fcmErrDetail?.errorCode || iamDetail?.reason || errorStatus || `HTTP_${httpStatus}`).trim();
    const errorMessage = String(err.message || `FCM HTTP ${httpStatus}`).trim();
    return {
      errorStatus,
      errorCode,
      errorMessage,
      rawErrorJson: trimmed.slice(0, 1500),
    };
  } catch {
    return {
      errorStatus: `HTTP_${httpStatus}`,
      errorCode: `HTTP_${httpStatus}`,
      errorMessage: trimmed.slice(0, 400) || `FCM HTTP ${httpStatus}`,
      rawErrorJson: trimmed.slice(0, 1500),
    };
  }
}

/**
 * Mints Google OAuth2 access token for Firebase Cloud Messaging via RSA-SHA256 assertion
 */
async function getGoogleOAuth2AccessToken(
  sa: { clientEmail: string; privateKey: string; tokenUri: string },
  forceFresh = false
): Promise<{ accessToken: string | null; error?: string }> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (!forceFresh && cachedOAuth2Token && cachedOAuth2Token.expiresAtSec > nowSec + 60) {
    return { accessToken: cachedOAuth2Token.accessToken };
  }

  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iss: sa.clientEmail,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: sa.tokenUri,
    exp: nowSec + 3600,
    iat: nowSec,
  };

  const headerB64Url = Buffer.from(JSON.stringify(header), 'utf-8').toString('base64url');
  const payloadB64Url = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const signingInput = `${headerB64Url}.${payloadB64Url}`;

  const sig = crypto.sign('sha256', Buffer.from(signingInput), sa.privateKey);
  const assertion = `${signingInput}.${sig.toString('base64url')}`;

  try {
    const res = await fetchWithTimeout(
      sa.tokenUri,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion,
        }),
      },
      10_000
    );

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      console.warn('[webPushSender] OAuth2 token request failed:', res.status, errBody.slice(0, 300));
      return { accessToken: null, error: `oauth2_http_${res.status}: ${errBody.slice(0, 200)}` };
    }

    const data: any = await res.json();
    if (data?.access_token) {
      const expiresIn = typeof data.expires_in === 'number' ? data.expires_in : 3600;
      cachedOAuth2Token = {
        accessToken: data.access_token,
        expiresAtSec: nowSec + expiresIn,
      };
      return { accessToken: data.access_token };
    }
    return { accessToken: null, error: 'oauth2_missing_access_token' };
  } catch (err: any) {
    console.warn('[webPushSender] OAuth2 token fetch error:', err?.message || err);
    return { accessToken: null, error: err?.message || 'oauth2_network_error' };
  }
}

/**
 * Safe read-only FCM HTTP v1 connectivity & IAM permission verification using `validate_only: true`.
 * Sends ZERO real push notifications to any device or topic.
 */
export async function validateFcmConnection(opts?: {
  sampleToken?: string;
  topic?: string;
}): Promise<FcmValidationReport> {
  const checkedAtUtc = new Date().toISOString();
  const sa = resolveFirebaseServiceAccount();
  if (!sa) {
    return {
      ok: false,
      checkedAtUtc,
      configured: false,
      projectId: null,
      clientEmail: null,
      oauth2Ok: false,
      httpStatus: null,
      permissionDenied: false,
      errorCode: 'fcm_credentials_not_configured',
      errorStatus: 'NOT_CONFIGURED',
      errorMessage: 'لم يتم تهيئة بيانات حساب خدمة Firebase (FIREBASE_SERVICE_ACCOUNT_JSON) في هذه البيئة.',
      validateOnlyName: null,
    };
  }

  const tokRes = await getGoogleOAuth2AccessToken(sa, true);
  if (!tokRes.accessToken) {
    return {
      ok: false,
      checkedAtUtc,
      configured: true,
      projectId: sa.projectId,
      clientEmail: sa.clientEmail,
      oauth2Ok: false,
      httpStatus: null,
      permissionDenied: false,
      errorCode: 'fcm_oauth2_token_failed',
      errorStatus: 'OAUTH2_FAILED',
      errorMessage: tokRes.error || 'تعذر إصدار رمز OAuth2 من Google لحساب الخدمة.',
      validateOnlyName: null,
    };
  }

  const overrideUrl =
    process.env.NODE_ENV !== 'production' ? process.env.GOLDPRICE_FCM_V1_ENDPOINT_OVERRIDE?.trim() || '' : '';
  const isLoopbackOverride =
    process.env.NODE_ENV !== 'production' && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//i.test(overrideUrl);
  const fcmV1Url = isLoopbackOverride
    ? overrideUrl
    : `https://fcm.googleapis.com/v1/projects/${sa.projectId}/messages:send`;

  const messageTarget = opts?.sampleToken
    ? { token: opts.sampleToken.trim() }
    : { topic: opts?.topic || 'fcm_health_validate_only_noop' };

  try {
    const res = await fetchWithTimeout(
      fcmV1Url,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokRes.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          validate_only: true,
          message: {
            ...messageTarget,
            notification: { title: 'GoldPulse Live FCM Check', body: 'validate_only' },
          },
        }),
      },
      10_000
    );

    const rawText = await res.text().catch(() => '');
    if (res.status >= 200 && res.status < 300) {
      const parsed: any = (() => { try { return JSON.parse(rawText); } catch { return {}; } })();
      return {
        ok: true,
        checkedAtUtc,
        configured: true,
        projectId: sa.projectId,
        clientEmail: sa.clientEmail,
        oauth2Ok: true,
        httpStatus: res.status,
        permissionDenied: false,
        errorCode: null,
        errorStatus: null,
        errorMessage: null,
        validateOnlyName: typeof parsed?.name === 'string' ? parsed.name : null,
      };
    }

    const parsedErr = parseGoogleFcmV1Error(rawText, res.status);
    const isPermDenied = res.status === 403 || parsedErr.errorStatus === 'PERMISSION_DENIED';
    const missingPermission = /cloudmessaging\.messages\.create/i.test(parsedErr.rawErrorJson)
      ? 'cloudmessaging.messages.create'
      : isPermDenied
      ? 'cloudmessaging.messages.create'
      : null;
    return {
      ok: false,
      checkedAtUtc,
      configured: true,
      projectId: sa.projectId,
      clientEmail: sa.clientEmail,
      oauth2Ok: true,
      httpStatus: res.status,
      permissionDenied: isPermDenied,
      missingPermission,
      remediationHint: isPermDenied
        ? `امنح حساب الخدمة (${sa.clientEmail}) دور Firebase Cloud Messaging API Admin (roles/firebasecloudmessaging.admin) على مشروع ${sa.projectId} لتفعيل صلاحية cloudmessaging.messages.create.`
        : null,
      errorCode: parsedErr.errorCode,
      errorStatus: parsedErr.errorStatus,
      errorMessage: parsedErr.errorMessage,
      validateOnlyName: null,
    };
  } catch (err: any) {
    return {
      ok: false,
      checkedAtUtc,
      configured: true,
      projectId: sa.projectId,
      clientEmail: sa.clientEmail,
      oauth2Ok: true,
      httpStatus: null,
      permissionDenied: false,
      errorCode: 'fcm_network_error',
      errorStatus: 'NETWORK_ERROR',
      errorMessage: err?.message || 'fcm_network_error',
      validateOnlyName: null,
    };
  }
}

/**
 * Sends push to native mobile device (Android/iOS) via FCM HTTP v1 or legacy FCM endpoint.
 * Honestly returns 'fcm_credentials_not_configured' if no credentials exist, and preserves
 * Google's literal error code & message for diagnostics.
 */
export async function sendFcmMobilePush(
  deviceTokenRecord: FcmDeviceTokenRecord,
  payloadObj: any
): Promise<FcmSendResult> {
  const token = deviceTokenRecord?.token?.trim();
  if (!token) {
    return { ok: false, permanent: true, invalidToken: true, reason: 'invalid_device_token', errorCode: 'INVALID_DEVICE_TOKEN' };
  }

  const title = String(payloadObj?.title || 'تابع أسعار الذهب الآن').trim();
  const hasExplicitBody = typeof payloadObj?.body === 'string';
  const body = hasExplicitBody ? payloadObj.body.trim() : 'افتح تطبيق نبض الذهب مباشر الآن.';
  const link = String(payloadObj?.link || payloadObj?.destination || '/').trim() || '/';
  const type = String(payloadObj?.type || 'SYSTEM_ANNOUNCEMENT');
  const id = String(payloadObj?.id || payloadObj?.notificationId || '');
  const campaignId = String(payloadObj?.campaignId || '');
  const standalone = payloadObj?.standalone === true ? 'true' : undefined;
  const rawImage = typeof payloadObj?.image === 'string' ? payloadObj.image.trim() : '';
  const publicBase = (process.env.PUBLIC_SITE_URL || 'https://goldpulselive.com').replace(/\/+$/, '');
  const validImage = /^https?:\/\/.+/i.test(rawImage)
    ? rawImage
    : /^\/uploads\/[a-zA-Z0-9._\/-]+$/.test(rawImage)
      ? `${publicBase}${rawImage}`
      : undefined;

  // 1. Try FCM HTTP v1 (OAuth2 service account)
  const serviceAccount = resolveFirebaseServiceAccount();
  if (serviceAccount) {
    const tokRes = await getGoogleOAuth2AccessToken(serviceAccount);
    if (!tokRes.accessToken) {
      return {
        ok: false,
        permanent: false,
        reason: 'fcm_oauth2_token_failed',
        errorCode: 'FCM_OAUTH2_FAILED',
        errorMessage: tokRes.error || 'OAuth2 token request failed',
      };
    }

    const overrideUrl =
      process.env.NODE_ENV !== 'production' ? process.env.GOLDPRICE_FCM_V1_ENDPOINT_OVERRIDE?.trim() || '' : '';
    const isLoopbackOverride =
      process.env.NODE_ENV !== 'production' && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//i.test(overrideUrl);
    const fcmV1Url = isLoopbackOverride
      ? overrideUrl
      : `https://fcm.googleapis.com/v1/projects/${serviceAccount.projectId}/messages:send`;
    const notificationBlock: Record<string, string> = { title };
    if (body) notificationBlock.body = body;
    if (validImage) notificationBlock.image = validImage;

    const apnsAlert: Record<string, string> = { title };
    if (body) apnsAlert.body = body;

    const message = {
      message: {
        token,
        notification: notificationBlock,
        data: {
          link,
          destination: link,
          route: link,
          type,
          id,
          notificationId: id,
          ...(campaignId ? { campaignId } : {}),
          ...(standalone ? { standalone } : {}),
        },
        android: {
          priority: 'HIGH',
          notification: {
            sound: 'default',
            channelId: 'goldpulse_signals',
            ...(validImage ? { image: validImage } : {}),
          },
        },
        apns: {
          headers: {
            'apns-priority': '10',
          },
          payload: {
            aps: {
              sound: 'default',
              alert: apnsAlert,
            },
          },
        },
      },
    };

    try {
      const res = await fetchWithTimeout(
        fcmV1Url,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${tokRes.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(message),
        },
        10_000
      );

      const rawText = await res.text().catch(() => '');
      if (res.status >= 200 && res.status < 300) {
        const parsed: any = (() => { try { return JSON.parse(rawText); } catch { return {}; } })();
        return {
          ok: true,
          httpStatus: res.status,
          providerMessageId: typeof parsed?.name === 'string' ? parsed.name : undefined,
        };
      }

      if (res.status === 401) {
        cachedOAuth2Token = null;
      }

      const parsedErr = parseGoogleFcmV1Error(rawText, res.status);
      const isUnregistered =
        parsedErr.errorCode === 'UNREGISTERED' ||
        parsedErr.errorStatus === 'NOT_FOUND' ||
        /UNREGISTERED/i.test(parsedErr.rawErrorJson);
      const isSenderMismatch =
        parsedErr.errorCode === 'SENDER_ID_MISMATCH' ||
        /SENDER_ID_MISMATCH/i.test(parsedErr.rawErrorJson);
      const isInvalidToken =
        parsedErr.errorStatus === 'INVALID_ARGUMENT' &&
        /registration token|fcm token|not a valid/i.test(parsedErr.errorMessage);
      const isPermissionDenied =
        res.status === 403 && !isSenderMismatch;

      if (isUnregistered) {
        return {
          ok: false,
          permanent: true,
          invalidToken: true,
          reason: 'device_unregistered',
          httpStatus: res.status,
          ...parsedErr,
        };
      }
      if (isSenderMismatch) {
        return {
          ok: false,
          permanent: true,
          invalidToken: true,
          reason: 'sender_id_mismatch',
          httpStatus: res.status,
          ...parsedErr,
        };
      }
      if (isInvalidToken) {
        return {
          ok: false,
          permanent: true,
          invalidToken: true,
          reason: 'invalid_device_token',
          httpStatus: res.status,
          ...parsedErr,
        };
      }
      if (isPermissionDenied) {
        // IAM permission or API disabled — non-retryable config failure, MUST NOT unregister valid user tokens!
        const missingPerm = /cloudmessaging\.messages\.create/i.test(parsedErr.rawErrorJson)
          ? 'cloudmessaging.messages.create'
          : 'cloudmessaging.messages.create';
        return {
          ok: false,
          permanent: true,
          invalidToken: false,
          permissionDenied: true,
          missingPermission: missingPerm,
          reason: `fcm_http_403:${parsedErr.errorCode}`,
          httpStatus: res.status,
          ...parsedErr,
        };
      }

      const isTransient = res.status === 429 || res.status >= 500 || res.status === 401;
      return {
        ok: false,
        permanent: !isTransient,
        invalidToken: false,
        reason: `fcm_http_${res.status}:${parsedErr.errorCode}`,
        httpStatus: res.status,
        ...parsedErr,
      };
    } catch (err: any) {
      const msg = err?.name === 'AbortError' ? 'fcm_v1_timeout_10s' : (err?.message || 'fcm_v1_network_error');
      return { ok: false, permanent: false, reason: msg, errorCode: 'NETWORK_ERROR', errorMessage: msg };
    }
  }

  // 2. Try Legacy FCM Server Key
  const legacyServerKey = process.env.FCM_SERVER_KEY?.trim();
  if (legacyServerKey) {
    try {
      const res = await fetchWithTimeout(
        'https://fcm.googleapis.com/fcm/send',
        {
          method: 'POST',
          headers: {
            'Authorization': `key=${legacyServerKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            to: token,
            notification: { title, body, sound: 'default' },
            data: { link, type, id },
            priority: 'high',
          }),
        },
        10_000
      );

      if (res.status >= 200 && res.status < 300) {
        const data: any = await res.json().catch(() => ({}));
        if (data?.failure > 0 && Array.isArray(data?.results)) {
          const err = String(data.results[0]?.error || 'legacy_fcm_failure');
          if (err === 'NotRegistered' || err === 'InvalidRegistration' || err === 'MismatchSenderId') {
            return { ok: false, permanent: true, invalidToken: true, reason: 'device_unregistered', httpStatus: res.status, errorCode: err, errorMessage: err };
          }
          return { ok: false, permanent: false, reason: `legacy_fcm:${err}`, httpStatus: res.status, errorCode: err, errorMessage: err };
        }
        return { ok: true, httpStatus: res.status };
      }
      return { ok: false, reason: `legacy_fcm_${res.status}`, httpStatus: res.status };
    } catch (err: any) {
      return { ok: false, reason: err?.message || 'legacy_fcm_network_error' };
    }
  }

  // 3. Neither configured: honestly declare not configured
  return {
    ok: false,
    permanent: true,
    invalidToken: false,
    reason: 'fcm_credentials_not_configured',
    errorCode: 'NOT_CONFIGURED',
    errorMessage: 'بيانات اتصال Firebase FCM غير مهيأة في ملف البيئة (.env).',
  };
}
