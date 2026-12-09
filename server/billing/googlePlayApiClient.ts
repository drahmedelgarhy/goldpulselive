import crypto from 'crypto';
import fs from 'fs';
import { resolveGooglePlayPackageName } from './googlePlayCatalog';
import { redactPurchaseTokensInText } from './googlePlayCrypto';

export const ANDROID_PUBLISHER_SCOPE = 'https://www.googleapis.com/auth/androidpublisher';
export const ANDROID_PUBLISHER_BASE_URL = 'https://androidpublisher.googleapis.com/androidpublisher/v3';
export const GOOGLE_OAUTH_CERTS_URL = 'https://www.googleapis.com/oauth2/v1/certs';
export const DEFAULT_GOOGLE_API_TIMEOUT_MS = 15_000;
export const DEFAULT_OIDC_CERT_TIMEOUT_MS = 10_000;
export const MIN_OIDC_FORCE_REFRESH_COOLDOWN_MS = 60_000;

export interface GoogleProductPurchaseV2 {
  kind?: string;
  orderId?: string;
  purchaseCompletionTime?: string;
  purchaseStateContext?: {
    purchaseState?: 'PURCHASE_STATE_UNSPECIFIED' | 'PURCHASED' | 'PENDING' | 'CANCELLED' | string;
  };
  acknowledgementState?:
    | 'ACKNOWLEDGEMENT_STATE_UNSPECIFIED'
    | 'ACKNOWLEDGEMENT_STATE_PENDING'
    | 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED'
    | string;
  obfuscatedExternalAccountId?: string;
  obfuscatedExternalProfileId?: string;
  regionCode?: string;
  testPurchaseContext?: Record<string, unknown>;
  productLineItem?: Array<{
    productId: string;
    quantity?: number;
    consumptionState?:
      | 'CONSUMPTION_STATE_UNSPECIFIED'
      | 'CONSUMPTION_STATE_YET_TO_BE_CONSUMED'
      | 'CONSUMPTION_STATE_CONSUMED'
      | string;
    productOfferDetails?: {
      consumptionState?: string;
      quantity?: number;
      refundableQuantity?: number;
      offerId?: string;
      offerTags?: string[];
    };
  }>;
}

export interface GoogleSubscriptionPurchaseV2 {
  kind?: string;
  regionCode?: string;
  startTime?: string;
  subscriptionState?:
    | 'SUBSCRIPTION_STATE_UNSPECIFIED'
    | 'SUBSCRIPTION_STATE_PENDING'
    | 'SUBSCRIPTION_STATE_ACTIVE'
    | 'SUBSCRIPTION_STATE_PAUSED'
    | 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD'
    | 'SUBSCRIPTION_STATE_ON_HOLD'
    | 'SUBSCRIPTION_STATE_CANCELED'
    | 'SUBSCRIPTION_STATE_EXPIRED'
    | 'SUBSCRIPTION_STATE_PENDING_PURCHASE_CANCELED'
    | string;
  latestOrderId?: string;
  linkedPurchaseToken?: string;
  acknowledgementState?:
    | 'ACKNOWLEDGEMENT_STATE_UNSPECIFIED'
    | 'ACKNOWLEDGEMENT_STATE_PENDING'
    | 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED'
    | string;
  testPurchase?: Record<string, unknown>;
  externalAccountIdentifiers?: {
    externalAccountId?: string;
    obfuscatedExternalAccountId?: string;
    obfuscatedExternalProfileId?: string;
  };
  canceledStateContext?: {
    userInitiatedCancellation?: Record<string, unknown>;
    systemInitiatedCancellation?: Record<string, unknown>;
    developerInitiatedCancellation?: Record<string, unknown>;
    replacementCancellation?: Record<string, unknown>;
  };
  pausedStateContext?: {
    autoResumeTime?: string;
  };
  lineItems?: Array<{
    productId: string;
    expiryTime?: string;
    latestSuccessfulOrderId?: string;
    autoRenewingPlan?: {
      autoRenewEnabled?: boolean;
      recurringPrice?: {
        currencyCode?: string;
        units?: string;
        nanos?: number;
      };
    };
    prepaidPlan?: {
      allowExtendAfterTime?: string;
    };
    offerDetails?: {
      basePlanId?: string;
      offerId?: string;
      offerTags?: string[];
    };
  }>;
}

export interface GoogleVoidedPurchaseRecord {
  kind?: string;
  purchaseToken: string;
  purchaseTimeMillis?: string;
  voidedTimeMillis?: string;
  orderId?: string;
  voidedSource?: number;
  voidedReason?: number;
  voidedQuantity?: number;
}

export interface GoogleVoidedPurchasesResponse {
  voidedPurchases?: GoogleVoidedPurchaseRecord[];
  tokenPagination?: {
    nextPageToken?: string;
  };
}

export function isRetryableHttpStatus(statusCode: number, code?: string): boolean {
  if (
    code === 'GOOGLE_PLAY_UPSTREAM_TIMEOUT' ||
    code === 'GOOGLE_PLAY_UPSTREAM_ERROR' ||
    code === 'GOOGLE_PLAY_OAUTH_ERROR'
  ) {
    return statusCode >= 500 || statusCode === 429 || statusCode === 408;
  }
  return statusCode === 408 || statusCode === 429 || (statusCode >= 500 && statusCode !== 501);
}

export class GooglePlayApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isRetryable: boolean;
  public readonly upstreamBody?: string;

  constructor(
    message: string,
    statusCode: number,
    code: string,
    upstreamBody?: string,
    isRetryable?: boolean
  ) {
    super(redactPurchaseTokensInText(message));
    this.name = 'GooglePlayApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.isRetryable = isRetryable ?? isRetryableHttpStatus(statusCode, code);
    this.upstreamBody = upstreamBody ? redactPurchaseTokensInText(upstreamBody, 500) : undefined;
  }
}

export interface GooglePlayDiagnosticsConfigStatus {
  serviceAccountConfigured: boolean;
  serviceAccountEmailMasked: string | null;
  packageName: string;
  rtdnAudienceConfigured: boolean;
  rtdnServiceAccountConfigured: boolean;
}

export interface ListVoidedPurchasesOptions {
  startTimeMillis?: number;
  endTimeMillis?: number;
  maxResults?: number;
  pageToken?: string;
  type?: 0 | 1;
  includeQuantityBasedPartialRefund?: boolean;
}

export interface GooglePlayApiTransport {
  isConfigured(): boolean;
  getDiagnosticsConfigStatus(): GooglePlayDiagnosticsConfigStatus;
  getProductPurchaseV2(packageName: string, purchaseToken: string): Promise<GoogleProductPurchaseV2>;
  consumeProductPurchase(packageName: string, productId: string, purchaseToken: string): Promise<void>;
  acknowledgeProductPurchase(
    packageName: string,
    productId: string,
    purchaseToken: string,
    developerPayload?: string
  ): Promise<void>;
  getSubscriptionPurchaseV2(packageName: string, purchaseToken: string): Promise<GoogleSubscriptionPurchaseV2>;
  acknowledgeSubscriptionPurchase(
    packageName: string,
    subscriptionId: string,
    purchaseToken: string,
    developerPayload?: string
  ): Promise<void>;
  listVoidedPurchases(
    packageName: string,
    options?: ListVoidedPurchasesOptions
  ): Promise<GoogleVoidedPurchasesResponse>;
}

interface GoogleServiceAccountCredentials {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

function maskEmail(email: string | undefined | null): string | null {
  const clean = String(email || '').trim();
  const at = clean.indexOf('@');
  if (at <= 1) return clean ? '***' : null;
  return `${clean.slice(0, 2)}***${clean.slice(at)}`;
}

function loadGooglePlayServiceAccountCredentials(): GoogleServiceAccountCredentials | null {
  try {
    const rawJsonEnv = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON?.trim();
    if (rawJsonEnv) {
      let jsonStr = rawJsonEnv;
      if (!jsonStr.startsWith('{')) {
        jsonStr = Buffer.from(rawJsonEnv, 'base64').toString('utf8');
      }
      const parsed = JSON.parse(jsonStr);
      if (parsed?.client_email && parsed?.private_key) {
        return {
          client_email: String(parsed.client_email).trim(),
          private_key: String(parsed.private_key).replace(/\\n/g, '\n'),
          token_uri: parsed.token_uri ? String(parsed.token_uri).trim() : undefined,
        };
      }
    }

    const filePathEnv = (
      process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_FILE ||
      process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_KEY_PATH
    )?.trim();
    if (filePathEnv && fs.existsSync(filePathEnv)) {
      const parsed = JSON.parse(fs.readFileSync(filePathEnv, 'utf8'));
      if (parsed?.client_email && parsed?.private_key) {
        return {
          client_email: String(parsed.client_email).trim(),
          private_key: String(parsed.private_key).replace(/\\n/g, '\n'),
          token_uri: parsed.token_uri ? String(parsed.token_uri).trim() : undefined,
        };
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function createLiveGooglePlayApiTransport(options?: {
  requestTimeoutMs?: number;
}): GooglePlayApiTransport {
  const requestTimeoutMs = Math.max(1_000, Number(options?.requestTimeoutMs ?? DEFAULT_GOOGLE_API_TIMEOUT_MS));
  let cachedToken: { accessToken: string; expiresAtMs: number; clientEmail: string } | null = null;

  async function getAccessToken(): Promise<string> {
    const creds = loadGooglePlayServiceAccountCredentials();
    if (!creds) {
      throw new GooglePlayApiError(
        'Google Play Developer API credentials are not configured on the server.',
        503,
        'GOOGLE_PLAY_CREDENTIALS_NOT_CONFIGURED',
        undefined,
        false
      );
    }

    const nowMs = Date.now();
    if (cachedToken && cachedToken.clientEmail === creds.client_email && cachedToken.expiresAtMs - 60_000 > nowMs) {
      return cachedToken.accessToken;
    }

    const tokenUri = creds.token_uri || 'https://oauth2.googleapis.com/token';
    const nowSec = Math.floor(nowMs / 1000);
    const headerB64 = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
    const claimB64 = Buffer.from(
      JSON.stringify({
        iss: creds.client_email,
        scope: ANDROID_PUBLISHER_SCOPE,
        aud: tokenUri,
        iat: nowSec,
        exp: nowSec + 3600,
      })
    ).toString('base64url');

    const signingInput = `${headerB64}.${claimB64}`;
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(signingInput);
    signer.end();
    const signatureB64 = signer.sign(creds.private_key, 'base64url');
    const assertion = `${signingInput}.${signatureB64}`;

    let resp: globalThis.Response;
    try {
      resp = await fetch(tokenUri, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion,
        }).toString(),
        signal: AbortSignal.timeout(requestTimeoutMs),
      });
    } catch (err: any) {
      throw new GooglePlayApiError(
        `Google OAuth2 request timed out or failed: ${err?.name || 'network_error'}`,
        504,
        'GOOGLE_PLAY_UPSTREAM_TIMEOUT',
        undefined,
        true
      );
    }

    const text = await resp.text();
    if (!resp.ok) {
      throw new GooglePlayApiError(
        `Failed to obtain Google OAuth2 access token (${resp.status})`,
        502,
        'GOOGLE_PLAY_OAUTH_ERROR',
        text,
        true
      );
    }

    const json = JSON.parse(text);
    const accessToken = String(json?.access_token || '').trim();
    const expiresInSec = Math.max(60, Number(json?.expires_in || 3600));
    if (!accessToken) {
      throw new GooglePlayApiError(
        'OAuth2 token response missing access_token',
        502,
        'GOOGLE_PLAY_OAUTH_ERROR',
        text,
        true
      );
    }

    cachedToken = {
      accessToken,
      expiresAtMs: Date.now() + expiresInSec * 1000,
      clientEmail: creds.client_email,
    };
    return accessToken;
  }

  async function requestGooglePlay<T>(method: 'GET' | 'POST', apiPath: string, body?: unknown): Promise<T> {
    const accessToken = await getAccessToken();
    const url = `${ANDROID_PUBLISHER_BASE_URL}${apiPath}`;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    };
    const init: RequestInit = {
      method,
      headers,
      signal: AbortSignal.timeout(requestTimeoutMs),
    };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }

    let resp: globalThis.Response;
    try {
      resp = await fetch(url, init);
    } catch (err: any) {
      const redactedPath = redactPurchaseTokensInText(apiPath);
      throw new GooglePlayApiError(
        `Google Play API ${method} ${redactedPath} timed out or failed`,
        504,
        'GOOGLE_PLAY_UPSTREAM_TIMEOUT',
        err?.message,
        true
      );
    }

    const rawText = await resp.text();
    if (!resp.ok) {
      const code =
        resp.status === 400 || resp.status === 404 || resp.status === 410
          ? 'INVALID_PURCHASE_TOKEN'
          : resp.status === 401 || resp.status === 403
          ? 'GOOGLE_PLAY_AUTH_REJECTED'
          : 'GOOGLE_PLAY_UPSTREAM_ERROR';
      const redactedPath = redactPurchaseTokensInText(apiPath);
      throw new GooglePlayApiError(
        `Google Play API ${method} ${redactedPath} failed with status ${resp.status}`,
        resp.status,
        code,
        rawText,
        isRetryableHttpStatus(resp.status, code)
      );
    }

    if (!rawText || rawText.trim().length === 0) {
      return {} as T;
    }
    return JSON.parse(rawText) as T;
  }

  return {
    isConfigured(): boolean {
      return Boolean(loadGooglePlayServiceAccountCredentials());
    },

    getDiagnosticsConfigStatus(): GooglePlayDiagnosticsConfigStatus {
      const creds = loadGooglePlayServiceAccountCredentials();
      return {
        serviceAccountConfigured: Boolean(creds),
        serviceAccountEmailMasked: maskEmail(creds?.client_email),
        packageName: resolveGooglePlayPackageName(),
        rtdnAudienceConfigured: Boolean(process.env.GOOGLE_PLAY_RTDN_AUDIENCE?.trim()),
        rtdnServiceAccountConfigured: Boolean(process.env.GOOGLE_PLAY_RTDN_SERVICE_ACCOUNT_EMAIL?.trim()),
      };
    },

    // Strictly uses purchases.productsv2.getproductpurchasev2
    async getProductPurchaseV2(packageName: string, purchaseToken: string): Promise<GoogleProductPurchaseV2> {
      const apiPath = `/applications/${encodeURIComponent(packageName)}/purchases/productsv2/tokens/${encodeURIComponent(purchaseToken)}`;
      return await requestGooglePlay<GoogleProductPurchaseV2>('GET', apiPath);
    },

    async consumeProductPurchase(packageName: string, productId: string, purchaseToken: string): Promise<void> {
      const apiPath = `/applications/${encodeURIComponent(packageName)}/purchases/products/${encodeURIComponent(
        productId
      )}/tokens/${encodeURIComponent(purchaseToken)}:consume`;
      await requestGooglePlay<Record<string, unknown>>('POST', apiPath, {});
    },

    async acknowledgeProductPurchase(
      packageName: string,
      productId: string,
      purchaseToken: string,
      developerPayload?: string
    ): Promise<void> {
      const apiPath = `/applications/${encodeURIComponent(packageName)}/purchases/products/${encodeURIComponent(
        productId
      )}/tokens/${encodeURIComponent(purchaseToken)}:acknowledge`;
      await requestGooglePlay<Record<string, unknown>>('POST', apiPath, developerPayload ? { developerPayload } : {});
    },

    async getSubscriptionPurchaseV2(packageName: string, purchaseToken: string): Promise<GoogleSubscriptionPurchaseV2> {
      const apiPath = `/applications/${encodeURIComponent(packageName)}/purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`;
      return await requestGooglePlay<GoogleSubscriptionPurchaseV2>('GET', apiPath);
    },

    async acknowledgeSubscriptionPurchase(
      packageName: string,
      subscriptionId: string,
      purchaseToken: string,
      developerPayload?: string
    ): Promise<void> {
      const apiPath = `/applications/${encodeURIComponent(packageName)}/purchases/subscriptions/${encodeURIComponent(
        subscriptionId
      )}/tokens/${encodeURIComponent(purchaseToken)}:acknowledge`;
      await requestGooglePlay<Record<string, unknown>>('POST', apiPath, developerPayload ? { developerPayload } : {});
    },

    async listVoidedPurchases(
      packageName: string,
      options?: ListVoidedPurchasesOptions
    ): Promise<GoogleVoidedPurchasesResponse> {
      const params = new URLSearchParams();
      if (options?.startTimeMillis && Number.isFinite(options.startTimeMillis)) {
        params.set('startTime', String(Math.floor(options.startTimeMillis)));
      }
      if (options?.endTimeMillis && Number.isFinite(options.endTimeMillis)) {
        params.set('endTime', String(Math.floor(options.endTimeMillis)));
      }
      if (options?.maxResults && Number.isFinite(options.maxResults)) {
        params.set('maxResults', String(Math.floor(options.maxResults)));
      }
      if (options?.pageToken) {
        params.set('token', String(options.pageToken));
      }
      params.set('type', String(options?.type ?? 1));
      params.set(
        'includeQuantityBasedPartialRefund',
        String(options?.includeQuantityBasedPartialRefund ?? true)
      );

      const query = params.toString();
      const apiPath = `/applications/${encodeURIComponent(packageName)}/purchases/voidedpurchases${query ? `?${query}` : ''}`;
      return await requestGooglePlay<GoogleVoidedPurchasesResponse>('GET', apiPath);
    },
  };
}

export type OidcCertsProvider = () => Promise<Record<string, string>>;

export interface PubSubOidcVerifyOptions {
  expectedAudience?: string;
  expectedServiceAccountEmail?: string;
  oidcCertsProvider?: OidcCertsProvider;
  forceRefreshCooldownMs?: number;
  certFetchTimeoutMs?: number;
  nowMs?: number;
}

export interface PubSubOidcVerifyResult {
  valid: boolean;
  httpStatus: 200 | 401 | 403;
  reason?: string;
  email?: string;
  audience?: string;
}

interface OidcCertCacheBucket {
  certs: Record<string, string>;
  expiresAtMs: number;
  lastForceRefreshAtMs: number;
}

let cachedGoogleOidcCerts: OidcCertCacheBucket | null = null;
let providerOidcCertsCache = new WeakMap<OidcCertsProvider, OidcCertCacheBucket>();

export function resetOidcCertsCacheForTests(): void {
  cachedGoogleOidcCerts = null;
  providerOidcCertsCache = new WeakMap<OidcCertsProvider, OidcCertCacheBucket>();
}

async function fetchGoogleOidcCertsLive(timeoutMs: number): Promise<{ certs: Record<string, string>; ttlMs: number }> {
  const resp = await fetch(GOOGLE_OAUTH_CERTS_URL, {
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!resp.ok) {
    throw new Error(`Failed to fetch Google OAuth2 certs: ${resp.status}`);
  }
  const certs = (await resp.json()) as Record<string, string>;
  let maxAgeSec = 3600;
  const cc = resp.headers.get('cache-control') || '';
  const match = cc.match(/max-age=(\d+)/i);
  if (match && Number(match[1]) > 0) {
    maxAgeSec = Number(match[1]);
  }
  return { certs, ttlMs: maxAgeSec * 1000 };
}

async function getOidcCertForKid(
  kid: string,
  nowMs: number,
  options?: PubSubOidcVerifyOptions
): Promise<string | undefined> {
  const cooldownMs = Math.max(0, Number(options?.forceRefreshCooldownMs ?? MIN_OIDC_FORCE_REFRESH_COOLDOWN_MS));
  const timeoutMs = Math.max(1_000, Number(options?.certFetchTimeoutMs ?? DEFAULT_OIDC_CERT_TIMEOUT_MS));
  const customProvider = options?.oidcCertsProvider;

  let bucket = customProvider ? providerOidcCertsCache.get(customProvider) || null : cachedGoogleOidcCerts;

  if (!bucket || bucket.expiresAtMs <= nowMs) {
    const fresh = customProvider
      ? { certs: await customProvider(), ttlMs: 3_600_000 }
      : await fetchGoogleOidcCertsLive(timeoutMs);
    bucket = {
      certs: fresh.certs || {},
      expiresAtMs: nowMs + fresh.ttlMs,
      lastForceRefreshAtMs: bucket?.lastForceRefreshAtMs || 0,
    };
    if (customProvider) {
      providerOidcCertsCache.set(customProvider, bucket);
    } else {
      cachedGoogleOidcCerts = bucket;
    }
  }

  let certPem = bucket.certs?.[kid];
  if (!certPem && nowMs - bucket.lastForceRefreshAtMs >= cooldownMs) {
    bucket.lastForceRefreshAtMs = nowMs;
    const fresh = customProvider
      ? { certs: await customProvider(), ttlMs: 3_600_000 }
      : await fetchGoogleOidcCertsLive(timeoutMs);
    bucket.certs = fresh.certs || {};
    bucket.expiresAtMs = nowMs + fresh.ttlMs;
    if (customProvider) {
      providerOidcCertsCache.set(customProvider, bucket);
    } else {
      cachedGoogleOidcCerts = bucket;
    }
    certPem = bucket.certs?.[kid];
  }

  return certPem;
}

function decodeBase64UrlJson<T = any>(segment: string): T | null {
  try {
    return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

export async function verifyPubSubOidcJwt(
  authHeader: string | undefined | null,
  options?: PubSubOidcVerifyOptions
): Promise<PubSubOidcVerifyResult> {
  const expectedAudience = (options?.expectedAudience ?? process.env.GOOGLE_PLAY_RTDN_AUDIENCE ?? '').trim();
  const expectedEmail = (options?.expectedServiceAccountEmail ?? process.env.GOOGLE_PLAY_RTDN_SERVICE_ACCOUNT_EMAIL ?? '').trim();

  if (!expectedAudience || !expectedEmail) {
    return {
      valid: false,
      httpStatus: 403,
      reason: 'rtdn_oidc_not_configured',
    };
  }

  const headerVal = String(authHeader || '').trim();
  if (!headerVal.toLowerCase().startsWith('bearer ')) {
    return {
      valid: false,
      httpStatus: 401,
      reason: 'missing_bearer_token',
    };
  }

  const token = headerVal.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) {
    return {
      valid: false,
      httpStatus: 401,
      reason: 'malformed_jwt',
    };
  }

  const [headerSeg, payloadSeg, sigSeg] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string; typ?: string }>(headerSeg);
  const payload = decodeBase64UrlJson<{
    iss?: string;
    aud?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  }>(payloadSeg);

  if (!header || !payload || header.alg !== 'RS256' || !header.kid) {
    return {
      valid: false,
      httpStatus: 403,
      reason: 'unsupported_jwt_header_or_payload',
    };
  }

  const nowMs = options?.nowMs ?? Date.now();
  let certPem: string | undefined;
  try {
    certPem = await getOidcCertForKid(header.kid, nowMs, options);
  } catch {
    return {
      valid: false,
      httpStatus: 403,
      reason: 'oidc_certs_unavailable',
    };
  }

  if (!certPem) {
    return {
      valid: false,
      httpStatus: 403,
      reason: 'unknown_oidc_key_id',
    };
  }

  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerSeg}.${payloadSeg}`);
    verifier.end();
    const signatureValid = verifier.verify(certPem, Buffer.from(sigSeg, 'base64url'));
    if (!signatureValid) {
      return {
        valid: false,
        httpStatus: 403,
        reason: 'invalid_oidc_signature',
      };
    }
  } catch {
    return {
      valid: false,
      httpStatus: 403,
      reason: 'oidc_signature_verification_error',
    };
  }

  const iss = String(payload.iss || '').trim();
  if (iss !== 'https://accounts.google.com' && iss !== 'accounts.google.com') {
    return { valid: false, httpStatus: 403, reason: 'invalid_issuer' };
  }

  if (typeof payload.exp !== 'number' || payload.exp * 1000 <= nowMs - 30_000) {
    return { valid: false, httpStatus: 403, reason: 'expired_oidc_token' };
  }

  if (typeof payload.iat === 'number' && payload.iat * 1000 > nowMs + 60_000) {
    return { valid: false, httpStatus: 403, reason: 'future_issued_oidc_token' };
  }

  if (String(payload.aud || '').trim() !== expectedAudience) {
    return { valid: false, httpStatus: 403, reason: 'audience_mismatch' };
  }

  if (payload.email_verified !== true || String(payload.email || '').trim().toLowerCase() !== expectedEmail.toLowerCase()) {
    return { valid: false, httpStatus: 403, reason: 'service_account_email_mismatch' };
  }

  return {
    valid: true,
    httpStatus: 200,
    email: String(payload.email),
    audience: String(payload.aud),
  };
}
