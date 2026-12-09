import crypto from 'crypto';

export type KashierEnvironment = 'live' | 'test';
export type PayPalEnvironment = 'live' | 'sandbox';

export interface ResolvedKashierConfig {
  enabled: boolean;
  environment: KashierEnvironment;
  merchantId: string;
  apiKey: string;
  secretKey: string;
  webhookSecret: string;
  apiBaseUrl: string;
  checkoutBaseUrl: string;
  configured: boolean;
  issues: string[];
}

export interface ResolvedPayPalConfig {
  enabled: boolean;
  environment: PayPalEnvironment;
  clientId: string;
  clientSecret: string;
  webhookId: string;
  apiBaseUrl: string;
  sdkHost: string;
  configured: boolean;
  webhookConfigured: boolean;
  issues: string[];
}

export function sanitizeCredentialValue(raw: unknown): string {
  let s = String(raw ?? '').trim();
  if (
    (s.startsWith('[') && s.endsWith(']') && s.length >= 2) ||
    (s.startsWith('"') && s.endsWith('"') && s.length >= 2) ||
    (s.startsWith("'") && s.endsWith("'") && s.length >= 2)
  ) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

function sha256Hex(val: string): string {
  return crypto.createHash('sha256').update(val, 'utf8').digest('hex');
}

export function validateCredentialString(
  rawValue: unknown,
  opts: { kind: 'secret' | 'webhook_secret' | 'webhook_id' | 'client_id' | 'merchant_id'; liveMode: boolean }
): { ok: boolean; value: string; reason?: string } {
  const value = sanitizeCredentialValue(rawValue);
  if (!value) {
    return { ok: false, value: '', reason: 'missing_credential' };
  }
  if (/^(INSERT_|REPLACE_|YOUR_|MY_)/i.test(value) || value.includes('PLACEHOLDER') || /^[•*]+$/.test(value)) {
    return { ok: false, value: '', reason: 'placeholder_credential' };
  }
  if (opts.kind !== 'merchant_id' && /^https?:\/\//i.test(value)) {
    return {
      ok: false,
      value: '',
      reason: opts.kind === 'webhook_secret' || opts.kind === 'webhook_id' ? 'webhook_secret_cannot_be_url' : 'credential_cannot_be_url',
    };
  }
  return { ok: true, value };
}

function isAllowedLoopbackOverride(rawUrl: string | undefined): string | null {
  if (!rawUrl || process.env.NODE_ENV === 'production' || process.env.ALLOW_LOOPBACK_GATEWAY_MOCK !== 'true') {
    return null;
  }
  try {
    const parsed = new URL(rawUrl.trim());
    if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')) {
      return parsed.origin;
    }
  } catch {
    return null;
  }
  return null;
}

export function resolveKashierConfig(storeCfg?: Record<string, any>): ResolvedKashierConfig {
  const rawEnv = sanitizeCredentialValue(process.env.KASHIER_ENVIRONMENT || storeCfg?.mode || 'test').toLowerCase();
  const environment: KashierEnvironment = rawEnv === 'live' || rawEnv === 'production' ? 'live' : 'test';
  const liveMode = environment === 'live';

  const merchantCheck = validateCredentialString(process.env.KASHIER_MERCHANT_ID || storeCfg?.merchantId, {
    kind: 'merchant_id',
    liveMode,
  });
  const apiKeyCheck = validateCredentialString(process.env.KASHIER_API_KEY || storeCfg?.apiKey, {
    kind: 'secret',
    liveMode,
  });
  const secretKeyCheck = validateCredentialString(process.env.KASHIER_SECRET_KEY || storeCfg?.secretKey, {
    kind: 'secret',
    liveMode,
  });
  const webhookSecretCheck = validateCredentialString(process.env.KASHIER_WEBHOOK_SECRET || storeCfg?.webhookSecret, {
    kind: 'webhook_secret',
    liveMode,
  });

  const issues: string[] = [];
  if (!merchantCheck.ok) issues.push(`KASHIER_MERCHANT_ID:${merchantCheck.reason}`);
  if (!apiKeyCheck.ok) issues.push(`KASHIER_API_KEY:${apiKeyCheck.reason}`);
  if (!secretKeyCheck.ok) issues.push(`KASHIER_SECRET_KEY:${secretKeyCheck.reason}`);
  if (process.env.KASHIER_WEBHOOK_SECRET && !webhookSecretCheck.ok) {
    issues.push(`KASHIER_WEBHOOK_SECRET:${webhookSecretCheck.reason}`);
  }

  const defaultApiBase = environment === 'live' ? 'https://api.kashier.io' : 'https://test-api.kashier.io';
  const apiBaseUrl = isAllowedLoopbackOverride(process.env.KASHIER_API_BASE_OVERRIDE) || defaultApiBase;
  const checkoutBaseUrl = isAllowedLoopbackOverride(process.env.KASHIER_CHECKOUT_BASE_OVERRIDE) || 'https://checkout.kashier.io';

  // In live mode require both Merchant ID and valid non-compromised Payment API Key (or Secret Key for API verification).
  const hasSigningKey = Boolean(apiKeyCheck.ok || (!liveMode && secretKeyCheck.ok));
  const configured = Boolean(merchantCheck.ok && hasSigningKey && (liveMode ? apiKeyCheck.ok && secretKeyCheck.ok : true));

  return {
    enabled: storeCfg?.enabled ?? true,
    environment,
    merchantId: merchantCheck.ok ? merchantCheck.value : '',
    apiKey: apiKeyCheck.ok ? apiKeyCheck.value : '',
    secretKey: secretKeyCheck.ok ? secretKeyCheck.value : '',
    webhookSecret: webhookSecretCheck.ok ? webhookSecretCheck.value : '',
    apiBaseUrl,
    checkoutBaseUrl,
    configured,
    issues,
  };
}

export function resolvePayPalConfig(storeCfg?: Record<string, any>): ResolvedPayPalConfig {
  const rawEnv = sanitizeCredentialValue(process.env.PAYPAL_ENVIRONMENT || storeCfg?.mode || 'sandbox').toLowerCase();
  const environment: PayPalEnvironment = rawEnv === 'live' || rawEnv === 'production' ? 'live' : 'sandbox';
  const liveMode = environment === 'live';

  const clientIdCheck = validateCredentialString(process.env.PAYPAL_CLIENT_ID || storeCfg?.clientId, {
    kind: 'client_id',
    liveMode,
  });
  const secretCheck = validateCredentialString(
    process.env.PAYPAL_CLIENT_SECRET || process.env.PAYPAL_SECRET_KEY || storeCfg?.secretKey,
    {
      kind: 'secret',
      liveMode,
    }
  );
  const webhookIdCheck = validateCredentialString(
    process.env.PAYPAL_WEBHOOK_ID || process.env.PAYPAL_WEBHOOK_SECRET || storeCfg?.webhookSecret,
    {
      kind: 'webhook_id',
      liveMode,
    }
  );

  const issues: string[] = [];
  if (!clientIdCheck.ok) issues.push(`PAYPAL_CLIENT_ID:${clientIdCheck.reason}`);
  if (!secretCheck.ok) issues.push(`PAYPAL_CLIENT_SECRET:${secretCheck.reason}`);
  if (!webhookIdCheck.ok) issues.push(`PAYPAL_WEBHOOK_ID:${webhookIdCheck.reason}`);

  const defaultApiBase = environment === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
  const apiBaseUrl = isAllowedLoopbackOverride(process.env.PAYPAL_API_BASE_OVERRIDE) || defaultApiBase;
  const sdkHost = environment === 'live' ? 'www.paypal.com' : 'www.sandbox.paypal.com';

  return {
    enabled: storeCfg?.enabled ?? true,
    environment,
    clientId: clientIdCheck.ok ? clientIdCheck.value : '',
    clientSecret: secretCheck.ok ? secretCheck.value : '',
    webhookId: webhookIdCheck.ok ? webhookIdCheck.value : '',
    apiBaseUrl,
    sdkHost,
    configured: Boolean(clientIdCheck.ok && secretCheck.ok),
    webhookConfigured: Boolean(clientIdCheck.ok && secretCheck.ok && webhookIdCheck.ok),
    issues,
  };
}

function collectKnownSecretsForRedaction(): string[] {
  const candidates = [
    process.env.KASHIER_API_KEY,
    process.env.KASHIER_SECRET_KEY,
    process.env.KASHIER_WEBHOOK_SECRET,
    process.env.PAYPAL_CLIENT_SECRET,
    process.env.PAYPAL_SECRET_KEY,
    process.env.PAYPAL_WEBHOOK_SECRET,
    process.env.STRIPE_SECRET_KEY,
    process.env.STRIPE_WEBHOOK_SECRET,
    process.env.JWT_SECRET,
  ];
  const out: string[] = [];
  for (const c of candidates) {
    const clean = sanitizeCredentialValue(c);
    if (clean.length >= 8 && !/^https?:\/\//i.test(clean)) {
      out.push(clean);
    }
  }
  return out;
}

const SENSITIVE_KEY_PATTERN = /(secret|api[-_]?key|client[-_]?secret|authorization|password|token|signature|transmission-sig|cvv|cvc|card[-_]?number|pan)/i;

export function redactPaymentSecrets<T = any>(input: T, depth = 0): T {
  if (depth > 8 || input === null || input === undefined) return input;
  const secrets = depth === 0 ? collectKnownSecretsForRedaction() : [];

  const scrubStr = (str: string): string => {
    let s = str;
    for (const sec of secrets) {
      if (sec && s.includes(sec)) {
        s = s.split(sec).join('[REDACTED_SECRET]');
      }
    }
    s = s.replace(/(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, '$1 [REDACTED]');
    // Mask potential 13-19 digit PANs while avoiding UUIDs/timestamps
    s = s.replace(/\b(?:\d{4}[ -]?){3}\d{1,7}\b/g, (match) => {
      const digits = match.replace(/\D/g, '');
      if (digits.length >= 13 && digits.length <= 19) {
        return `****-****-****-${digits.slice(-4)}`;
      }
      return match;
    });
    return s;
  };

  if (typeof input === 'string') {
    return scrubStr(input) as unknown as T;
  }
  if (Array.isArray(input)) {
    return input.map((item) => redactPaymentSecrets(item, depth + 1)) as unknown as T;
  }
  if (typeof input === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(input as Record<string, any>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = v ? '[REDACTED]' : '';
      } else {
        out[k] = redactPaymentSecrets(v, depth + 1);
      }
    }
    return out as T;
  }
  return input;
}

// ==========================================
// EXCHANGE RATE CACHE (USD -> EGP for Kashier)
// ==========================================
let cachedEgpRate: { rate: number; fetchedAt: number; source: string } | null = null;

export async function getUsdToEgpRate(): Promise<{ rate: number; source: string }> {
  const envRate = Number(process.env.KASHIER_EGP_RATE || 0);
  const now = Date.now();
  if (cachedEgpRate && now - cachedEgpRate.fetchedAt < 5 * 60_000) {
    return { rate: cachedEgpRate.rate, source: cachedEgpRate.source };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch('https://open.er-api.com/v6/latest/USD', { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data: any = await res.json();
      const egp = Number(data?.rates?.EGP || 0);
      if (Number.isFinite(egp) && egp >= 10 && egp <= 200) {
        cachedEgpRate = { rate: Number(egp.toFixed(2)), fetchedAt: now, source: 'open.er-api.com' };
        return { rate: cachedEgpRate.rate, source: cachedEgpRate.source };
      }
    }
  } catch {
    // Fall back safely to configured KASHIER_EGP_RATE or conservative baseline
  }

  const fallback = Number.isFinite(envRate) && envRate >= 10 ? Number(envRate.toFixed(2)) : 50;
  cachedEgpRate = { rate: fallback, fetchedAt: now, source: envRate >= 10 ? 'env:KASHIER_EGP_RATE' : 'fallback' };
  return { rate: fallback, source: cachedEgpRate.source };
}

export function safeTimingEqualHexOrUtf8(expected: string, received: string): boolean {
  const bufA = Buffer.from(expected, 'utf8');
  const bufB = Buffer.from(received, 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// ==========================================
// KASHIER OFFICIAL ORDER HASH, WEBHOOK VERIFY & UPSTREAM REST
// ==========================================
export function generateKashierOrderHash(params: {
  merchantId: string;
  orderId: string;
  amount: string;
  currency: string;
  signingKey: string;
}): string {
  const kashierPath = `/?payment=${params.merchantId}.${params.orderId}.${params.amount}.${params.currency}`;
  return crypto.createHmac('sha256', params.signingKey).update(kashierPath).digest('hex');
}

export function verifyKashierWebhook(params: {
  cfg: ResolvedKashierConfig;
  headers: Record<string, any>;
  query: Record<string, any>;
  body: Record<string, any>;
  rawBody?: string;
  method?: string;
}): {
  verified: boolean;
  status: 'verified' | 'failed' | 'missing_secret_or_signature' | 'replay_rejected';
  reason?: string;
  methodUsed?: string;
} {
  const { cfg, headers, query, body, rawBody, method } = params;
  const httpMethod = String(method || 'POST').trim().toUpperCase();
  const isPostWebhook = httpMethod === 'POST';
  const signingKeys = [cfg.apiKey, cfg.webhookSecret, cfg.environment === 'test' ? cfg.secretKey : ''].filter(
    (k): k is string => Boolean(k && k.trim().length > 0)
  );

  if (signingKeys.length === 0) {
    return {
      verified: false,
      status: 'missing_secret_or_signature',
      reason: cfg.issues.find((i) => i.includes('webhook_secret_cannot_be_url')) || 'Missing Kashier signing secret on server configuration',
    };
  }

  // On POST webhooks, strictly require x-kashier-signature / kashier-signature header (never trust GET redirect query.signature on POST!)
  const sigHeader = String(
    headers['x-kashier-signature'] ||
      headers['kashier-signature'] ||
      (!isPostWebhook ? query?.signature : '') ||
      ''
  ).trim();

  if (!sigHeader) {
    return {
      verified: false,
      status: 'missing_secret_or_signature',
      reason: isPostWebhook
        ? 'Missing x-kashier-signature header on POST webhook'
        : 'Missing x-kashier-signature header or callback signature',
    };
  }

  // Optional replay timestamp guard (rejects stale payloads > 5 minutes old when timestamp is present)
  const rawTs = headers['x-kashier-timestamp'] || body?.timestamp || body?.data?.creationDate;
  if (rawTs) {
    const parsedMs = /^\d{10,13}$/.test(String(rawTs).trim())
      ? Number(String(rawTs).trim().length === 10 ? Number(rawTs) * 1000 : Number(rawTs))
      : Date.parse(String(rawTs));
    if (!Number.isFinite(parsedMs)) {
      return { verified: false, status: 'replay_rejected', reason: 'Invalid Kashier timestamp' };
    }
    const ageMs = Date.now() - parsedMs;
    if (ageMs > 5 * 60_000 || ageMs < -2 * 60_000) {
      return { verified: false, status: 'replay_rejected', reason: 'Kashier webhook timestamp outside 5-minute replay window' };
    }
  }

  // 1. Official Kashier Webhook v2/v3 format: data + data.signatureKeys + x-kashier-signature
  const dataObj = body?.data && typeof body.data === 'object' ? body.data : null;
  if (dataObj && Array.isArray(dataObj.signatureKeys) && dataObj.signatureKeys.length > 0) {
    const keysInOrder = dataObj.signatureKeys.map((k: any) => String(k));
    const keySet = new Set(keysInOrder);
    const hasOrderRefKey = keySet.has('merchantOrderId') || keySet.has('orderId') || keySet.has('kashierOrderId');
    const hasCoreSignedFields = hasOrderRefKey && keySet.has('status') && keySet.has('amount') && keySet.has('currency');
    if (!hasCoreSignedFields) {
      return {
        verified: false,
        status: 'failed',
        reason: 'Kashier signatureKeys missing mandatory fields (merchantOrderId/orderId, status, amount, currency)',
      };
    }

    const keysSorted = [...keysInOrder].sort();
    for (const keyList of [keysInOrder, keysSorted]) {
      const qs = keyList
        .filter((k) => dataObj[k] !== undefined && dataObj[k] !== null)
        .map((k) => `${k}=${dataObj[k]}`)
        .join('&');
      if (!qs) continue;
      for (const secret of signingKeys) {
        const expected = crypto.createHmac('sha256', secret).update(qs).digest('hex');
        if (safeTimingEqualHexOrUtf8(expected.toLowerCase(), sigHeader.toLowerCase())) {
          return { verified: true, status: 'verified', methodUsed: 'kashier_signatureKeys_hmac' };
        }
      }
    }
  }

  // 2. Official Kashier Merchant Redirect Callback format (GET query params ONLY — never allowed on POST JSON webhooks)
  if (!isPostWebhook && query && typeof query.signature === 'string' && Object.keys(query).length > 1) {
    let qs = '';
    for (const key of Object.keys(query)) {
      if (key === 'signature' || key === 'mode') continue;
      qs += `&${key}=${query[key]}`;
    }
    const finalQuery = qs.replace(/^&/, '');
    if (finalQuery) {
      for (const secret of signingKeys) {
        const expected = crypto.createHmac('sha256', secret).update(finalQuery).digest('hex');
        if (safeTimingEqualHexOrUtf8(expected.toLowerCase(), sigHeader.toLowerCase())) {
          return { verified: true, status: 'verified', methodUsed: 'kashier_redirect_query_hmac' };
        }
      }
    }
  }

  // 3. Explicit custom KASHIER_WEBHOOK_SECRET HMAC over rawBody (only when a dedicated non-URL webhookSecret is configured)
  if (cfg.webhookSecret && rawBody) {
    const expected = crypto.createHmac('sha256', cfg.webhookSecret).update(rawBody).digest('hex');
    if (safeTimingEqualHexOrUtf8(expected.toLowerCase(), sigHeader.toLowerCase())) {
      return { verified: true, status: 'verified', methodUsed: 'kashier_webhook_secret_raw_hmac' };
    }
  }

  return { verified: false, status: 'failed', reason: 'Kashier HMAC signature mismatch' };
}

function mapKashierStatus(
  rawStatus: string,
  rawOperation?: string
): 'SUCCESS' | 'REFUNDED' | 'FAILED' | 'CANCELLED' | 'PENDING' | 'EXPIRED' {
  const s = String(rawStatus || '').trim().toUpperCase();
  const op = String(rawOperation || '').trim().toUpperCase();
  if (['REFUNDED', 'PARTIALLY_REFUNDED', 'REVERSED'].includes(s)) return 'REFUNDED';
  if ((op === 'REFUND' || op === 'REVERSAL') && ['SUCCESS', 'CAPTURED', 'APPROVED'].includes(s)) {
    return 'REFUNDED';
  }
  if (['SUCCESS', 'CAPTURED', 'PAID', 'APPROVED'].includes(s)) return 'SUCCESS';
  if (['CANCELLED', 'CANCELED', 'VOIDED'].includes(s)) return 'CANCELLED';
  if (['EXPIRED', 'TIMEOUT'].includes(s)) return 'EXPIRED';
  if (['FAILED', 'DECLINED', 'REJECTED'].includes(s)) return 'FAILED';
  return 'PENDING';
}

export async function verifyKashierOrderUpstream(params: {
  cfg: ResolvedKashierConfig;
  orderId: string;
  sessionId?: string;
}): Promise<{
  ok: boolean;
  paid: boolean;
  status: 'SUCCESS' | 'REFUNDED' | 'FAILED' | 'CANCELLED' | 'PENDING' | 'EXPIRED' | 'UNKNOWN';
  amount?: number;
  refundedAmount?: number;
  currency?: string;
  transactionId?: string;
  reason?: string;
}> {
  const { cfg, orderId, sessionId } = params;
  const authKey = cfg.secretKey || cfg.apiKey;
  if (!authKey || !cfg.merchantId) {
    return { ok: false, paid: false, status: 'UNKNOWN', reason: 'Missing Kashier credentials' };
  }

  const headers: Record<string, string> = {
    Authorization: authKey,
    Accept: 'application/json',
  };
  if (cfg.apiKey) headers['api-key'] = cfg.apiKey;

  const urlsToTry = [`${cfg.apiBaseUrl}/payments/orders/${encodeURIComponent(orderId)}`];
  if (sessionId) {
    urlsToTry.push(
      `${cfg.apiBaseUrl}/v3/payment/sessions/${encodeURIComponent(sessionId)}/payment`,
      `${cfg.apiBaseUrl}/v3/payment/sessions/${encodeURIComponent(sessionId)}`
    );
  }

  let lastHttp = 0;
  try {
    for (const url of urlsToTry) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(url, { method: 'GET', headers, signal: controller.signal });
      clearTimeout(timer);
      lastHttp = res.status;

      if (!res.ok) continue;
      const payload: any = await res.json().catch(() => null);
      if (!payload || typeof payload !== 'object') continue;

      const body =
        payload?.response?.data?.[0] ||
        payload?.response ||
        payload?.data ||
        payload;
      const rawStatus = String(
        body?.status ||
          body?.paymentStatus ||
          payload?.status ||
          ''
      )
        .trim()
        .toUpperCase();
      if (!rawStatus) continue;

      const rawOp = String(body?.operation || body?.apiOperation || payload?.operation || '');
      const mapped = mapKashierStatus(rawStatus, rawOp);
      const amount = Number(
        body?.totalAuthorizedAmount ??
          body?.amount ??
          payload?.amount ??
          0
      );
      const refundedAmount = Number(
        body?.totalRefundedAmount ??
          body?.refundedAmount ??
          (mapped === 'REFUNDED' ? amount : 0)
      );
      const currency = String(body?.currency || payload?.currency || '').toUpperCase();
      const txId = String(body?.transactionId || body?._id || body?.kashierOrderId || sessionId || '');

      return {
        ok: true,
        paid: mapped === 'SUCCESS',
        status: mapped,
        amount,
        refundedAmount,
        currency,
        transactionId: txId,
      };
    }

    return {
      ok: false,
      paid: false,
      status: 'UNKNOWN',
      reason: `Kashier API returned HTTP ${lastHttp || 404}`,
    };
  } catch (err: any) {
    return {
      ok: false,
      paid: false,
      status: 'UNKNOWN',
      reason: redactPaymentSecrets(err?.message || 'Kashier network error'),
    };
  }
}

/**
 * Read-only authentication probe for Kashier Secret Key against GET /payments/orders/{probeId}.
 * Authenticated keys yield HTTP 404 ("Order is not exist"), whereas invalid/unauthorized keys yield HTTP 401/403.
 */
export async function verifyKashierSecretKeyLiveAuth(cfg: ResolvedKashierConfig): Promise<{
  authenticated: boolean;
  httpStatus: number;
  message: string;
}> {
  if (!cfg.secretKey || !cfg.merchantId) {
    return {
      authenticated: false,
      httpStatus: 0,
      message: 'Missing KASHIER_SECRET_KEY or KASHIER_MERCHANT_ID',
    };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${cfg.apiBaseUrl}/payments/orders/gp_auth_probe_readonly`, {
      method: 'GET',
      headers: {
        Authorization: cfg.secretKey,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    const payload: any = await res.json().catch(() => ({}));
    const msg = redactPaymentSecrets(
      String(payload?.messages?.en || payload?.message || payload?.status || `HTTP ${res.status}`)
    );
    const authenticated = res.status !== 401 && res.status !== 403 && (res.status === 200 || res.status === 404);
    return { authenticated, httpStatus: res.status, message: msg };
  } catch (err: any) {
    return {
      authenticated: false,
      httpStatus: 0,
      message: redactPaymentSecrets(err?.message || 'Kashier auth network error'),
    };
  }
}

/**
 * Official Kashier v3 Payment Session creation (requires BOTH Secret Key Authorization and Payment API Key `api-key` header).
 */
export async function createKashierSessionV3(
  cfg: ResolvedKashierConfig,
  params: {
    orderId: string;
    amount: string;
    currency: string;
    merchantRedirect: string;
    serverWebhook: string;
    customerEmail?: string;
    customerRef?: string;
  }
): Promise<{
  ok: boolean;
  httpStatus: number;
  sessionUrl?: string;
  sessionId?: string;
  reason?: string;
}> {
  if (!cfg.secretKey || !cfg.merchantId) {
    return {
      ok: false,
      httpStatus: 400,
      reason: 'Missing KASHIER_SECRET_KEY or KASHIER_MERCHANT_ID',
    };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const headers: Record<string, string> = {
      Authorization: cfg.secretKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (cfg.apiKey) {
      headers['api-key'] = cfg.apiKey;
    }
    const res = await fetch(`${cfg.apiBaseUrl}/v3/payment/sessions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        expireAt: new Date(Date.now() + 30 * 60_000).toISOString(),
        maxFailureAttempts: 3,
        amount: params.amount,
        currency: params.currency,
        order: params.orderId,
        merchantId: cfg.merchantId,
        merchantRedirect: params.merchantRedirect,
        type: 'one-time',
        allowedMethods: 'card,wallet',
        serverWebhook: params.serverWebhook,
        display: 'ar',
        customer: {
          email: params.customerEmail || 'customer@goldpulselive.com',
          reference: params.customerRef || params.orderId,
        },
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    const data: any = await res.json().catch(() => ({}));
    const sessionUrl = data?.sessionUrl || data?.response?.sessionUrl;
    const sessionId = data?._id || data?.response?._id || data?.sessionId;
    if (res.ok && sessionUrl) {
      return {
        ok: true,
        httpStatus: res.status,
        sessionUrl: String(sessionUrl),
        sessionId: sessionId ? String(sessionId) : undefined,
      };
    }
    return {
      ok: false,
      httpStatus: res.status,
      reason: redactPaymentSecrets(
        String(data?.message || data?.messages?.en || data?.error || `Kashier v3 HTTP ${res.status}`)
      ),
    };
  } catch (err: any) {
    return {
      ok: false,
      httpStatus: 0,
      reason: redactPaymentSecrets(err?.message || 'Kashier v3 session network error'),
    };
  }
}

// ==========================================
// PAYPAL OFFICIAL OAUTH2, ORDERS V2 & WEBHOOK VERIFY
// ==========================================
const paypalTokenCache = new Map<string, { accessToken: string; expiresAtMs: number }>();

export function clearPayPalTokenCacheForTesting() {
  paypalTokenCache.clear();
}

export async function getPayPalAccessToken(cfg: ResolvedPayPalConfig): Promise<{
  ok: boolean;
  accessToken?: string;
  cached?: boolean;
  reason?: string;
  httpStatus?: number;
}> {
  if (!cfg.configured) {
    return { ok: false, reason: cfg.issues.join(', ') || 'Missing PayPal credentials' };
  }

  const cacheKey = `${cfg.apiBaseUrl}:${sha256Hex(cfg.clientId).slice(0, 16)}:${sha256Hex(cfg.clientSecret).slice(0, 16)}`;
  const existing = paypalTokenCache.get(cacheKey);
  if (existing && existing.expiresAtMs - 60_000 > Date.now()) {
    return { ok: true, accessToken: existing.accessToken, cached: true };
  }

  try {
    const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`, 'utf8').toString('base64');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${cfg.apiBaseUrl}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: 'grant_type=client_credentials',
      signal: controller.signal,
    });
    clearTimeout(timer);

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || !data?.access_token) {
      return {
        ok: false,
        httpStatus: res.status,
        reason: `PayPal OAuth failed (HTTP ${res.status}): ${data?.error_description || data?.error || 'unauthorized'}`,
      };
    }

    const expiresSec = Math.max(120, Number(data.expires_in || 32400));
    paypalTokenCache.set(cacheKey, {
      accessToken: String(data.access_token),
      expiresAtMs: Date.now() + expiresSec * 1000,
    });
    return { ok: true, accessToken: String(data.access_token), cached: false };
  } catch (err: any) {
    return { ok: false, reason: redactPaymentSecrets(err?.message || 'PayPal OAuth network failure') };
  }
}

export async function createPayPalOrderUpstream(
  cfg: ResolvedPayPalConfig,
  params: {
    orderId: string;
    amountUsd: number;
    currency: string;
    description: string;
    returnUrl: string;
    cancelUrl: string;
  }
): Promise<{
  ok: boolean;
  paypalOrderId?: string;
  status?: string;
  approvalUrl?: string;
  reason?: string;
}> {
  const normCurrency = String(params.currency || 'USD').toUpperCase();
  if (normCurrency !== 'USD') {
    return { ok: false, reason: 'PayPal supports USD checkout only for GoldPulse Live packages' };
  }
  if (!Number.isFinite(params.amountUsd) || params.amountUsd <= 0) {
    return { ok: false, reason: 'Invalid PayPal order amount' };
  }

  const tokenRes = await getPayPalAccessToken(cfg);
  if (!tokenRes.ok || !tokenRes.accessToken) {
    return { ok: false, reason: tokenRes.reason || 'PayPal authentication failed' };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${cfg.apiBaseUrl}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenRes.accessToken}`,
        'Content-Type': 'application/json',
        'PayPal-Request-Id': `gp_create_${params.orderId}`,
        Prefer: 'return=representation',
      },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [
          {
            reference_id: params.orderId,
            custom_id: params.orderId,
            invoice_id: params.orderId,
            description: params.description.slice(0, 120),
            amount: {
              currency_code: 'USD',
              value: params.amountUsd.toFixed(2),
            },
          },
        ],
        application_context: {
          brand_name: 'GoldPulse Live',
          locale: 'ar-EG',
          landing_page: 'NO_PREFERENCE',
          user_action: 'PAY_NOW',
          return_url: params.returnUrl,
          cancel_url: params.cancelUrl,
        },
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || !data?.id) {
      return {
        ok: false,
        reason: `PayPal order creation failed (HTTP ${res.status}): ${data?.message || data?.name || 'error'}`,
      };
    }

    const approveLink = Array.isArray(data.links)
      ? data.links.find((l: any) => l?.rel === 'approve' || l?.rel === 'payer-action')?.href
      : undefined;

    return {
      ok: true,
      paypalOrderId: String(data.id),
      status: String(data.status || 'CREATED'),
      approvalUrl: approveLink || `https://${cfg.sdkHost}/checkoutnow?token=${encodeURIComponent(String(data.id))}`,
    };
  } catch (err: any) {
    return { ok: false, reason: redactPaymentSecrets(err?.message || 'PayPal create order error') };
  }
}

function extractPayPalCaptureDetails(data: any) {
  const pu = Array.isArray(data?.purchase_units) ? data.purchase_units[0] : undefined;
  const capture = Array.isArray(pu?.payments?.captures) ? pu.payments.captures[0] : undefined;
  return {
    orderStatus: String(data?.status || '').toUpperCase(),
    captureStatus: String(capture?.status || '').toUpperCase(),
    captureId: capture?.id ? String(capture.id) : undefined,
    amountValue: Number(capture?.amount?.value ?? pu?.amount?.value ?? 0),
    currencyCode: String(capture?.amount?.currency_code ?? pu?.amount?.currency_code ?? '').toUpperCase(),
    customId: String(pu?.custom_id || pu?.reference_id || ''),
  };
}

export async function capturePayPalOrderUpstream(
  cfg: ResolvedPayPalConfig,
  params: { paypalOrderId: string; orderId: string }
): Promise<{
  ok: boolean;
  completed: boolean;
  status: string;
  captureId?: string;
  amountValue?: number;
  currencyCode?: string;
  customId?: string;
  reason?: string;
}> {
  const tokenRes = await getPayPalAccessToken(cfg);
  if (!tokenRes.ok || !tokenRes.accessToken) {
    return { ok: false, completed: false, status: 'AUTH_ERROR', reason: tokenRes.reason };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${cfg.apiBaseUrl}/v2/checkout/orders/${encodeURIComponent(params.paypalOrderId)}/capture`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenRes.accessToken}`,
        'Content-Type': 'application/json',
        'PayPal-Request-Id': `gp_capture_${params.orderId}`,
        Prefer: 'return=representation',
      },
      body: '{}',
      signal: controller.signal,
    });
    clearTimeout(timer);

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        completed: false,
        status: String(data?.name || 'CAPTURE_FAILED'),
        reason: `PayPal capture HTTP ${res.status}: ${data?.message || 'failed'}`,
      };
    }

    const details = extractPayPalCaptureDetails(data);
    const completed = details.orderStatus === 'COMPLETED' && (!details.captureStatus || details.captureStatus === 'COMPLETED');
    return {
      ok: true,
      completed,
      status: details.orderStatus || 'UNKNOWN',
      captureId: details.captureId,
      amountValue: details.amountValue,
      currencyCode: details.currencyCode,
      customId: details.customId,
    };
  } catch (err: any) {
    return {
      ok: false,
      completed: false,
      status: 'NETWORK_ERROR',
      reason: redactPaymentSecrets(err?.message || 'PayPal capture network error'),
    };
  }
}

export async function getPayPalOrderUpstream(
  cfg: ResolvedPayPalConfig,
  paypalOrderId: string
): Promise<{
  ok: boolean;
  completed: boolean;
  status: string;
  captureId?: string;
  amountValue?: number;
  currencyCode?: string;
  customId?: string;
  reason?: string;
}> {
  const tokenRes = await getPayPalAccessToken(cfg);
  if (!tokenRes.ok || !tokenRes.accessToken) {
    return { ok: false, completed: false, status: 'AUTH_ERROR', reason: tokenRes.reason };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${cfg.apiBaseUrl}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${tokenRes.accessToken}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        completed: false,
        status: 'LOOKUP_FAILED',
        reason: `PayPal order lookup HTTP ${res.status}`,
      };
    }

    const details = extractPayPalCaptureDetails(data);
    const completed = details.orderStatus === 'COMPLETED' && (!details.captureStatus || details.captureStatus === 'COMPLETED');
    return {
      ok: true,
      completed,
      status: details.orderStatus || 'UNKNOWN',
      captureId: details.captureId,
      amountValue: details.amountValue,
      currencyCode: details.currencyCode,
      customId: details.customId,
    };
  } catch (err: any) {
    return {
      ok: false,
      completed: false,
      status: 'NETWORK_ERROR',
      reason: redactPaymentSecrets(err?.message || 'PayPal lookup error'),
    };
  }
}

function isValidPayPalCertUrl(rawCertUrl: string): boolean {
  try {
    const u = new URL(rawCertUrl);
    if (
      process.env.NODE_ENV !== 'production' &&
      process.env.ALLOW_LOOPBACK_GATEWAY_MOCK === 'true' &&
      (u.hostname === '127.0.0.1' || u.hostname === 'localhost')
    ) {
      return u.protocol === 'http:' || u.protocol === 'https:';
    }
    if (u.protocol !== 'https:') return false;
    return /^api(?:-m)?(?:\.sandbox)?\.paypal\.com$/i.test(u.hostname);
  } catch {
    return false;
  }
}

export async function verifyPayPalWebhookUpstream(params: {
  cfg: ResolvedPayPalConfig;
  headers: Record<string, any>;
  webhookEvent: any;
}): Promise<{
  verified: boolean;
  status: 'verified' | 'failed' | 'missing_secret_or_signature' | 'replay_rejected';
  reason?: string;
}> {
  const { cfg, headers, webhookEvent } = params;

  if (!cfg.configured || !cfg.webhookId) {
    return {
      verified: false,
      status: 'missing_secret_or_signature',
      reason: cfg.issues.join(', ') || 'Missing PayPal Client credentials or PAYPAL_WEBHOOK_ID',
    };
  }

  const authAlgo = String(headers['paypal-auth-algo'] || '').trim();
  const certUrl = String(headers['paypal-cert-url'] || '').trim();
  const transmissionId = String(headers['paypal-transmission-id'] || '').trim();
  const transmissionSig = String(headers['paypal-transmission-sig'] || '').trim();
  const transmissionTime = String(headers['paypal-transmission-time'] || '').trim();

  if (!authAlgo || !certUrl || !transmissionId || !transmissionSig || !transmissionTime) {
    return {
      verified: false,
      status: 'missing_secret_or_signature',
      reason: 'Missing required PayPal webhook signature headers (auth-algo, cert-url, transmission-id, transmission-sig, transmission-time)',
    };
  }

  if (!isValidPayPalCertUrl(certUrl)) {
    return {
      verified: false,
      status: 'failed',
      reason: 'Untrusted paypal-cert-url origin',
    };
  }

  // Enforce 5-minute replay protection window on paypal-transmission-time
  const txTimeMs = Date.parse(transmissionTime);
  if (!Number.isFinite(txTimeMs)) {
    return { verified: false, status: 'replay_rejected', reason: 'Malformed paypal-transmission-time' };
  }
  const ageMs = Date.now() - txTimeMs;
  if (ageMs > 5 * 60_000 || ageMs < -2 * 60_000) {
    return { verified: false, status: 'replay_rejected', reason: 'PayPal webhook transmission_time outside 5-minute replay window' };
  }

  const tokenRes = await getPayPalAccessToken(cfg);
  if (!tokenRes.ok || !tokenRes.accessToken) {
    return {
      verified: false,
      status: 'failed',
      reason: tokenRes.reason || 'PayPal OAuth failed during webhook signature verification',
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${cfg.apiBaseUrl}/v1/notifications/verify-webhook-signature`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenRes.accessToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        auth_algo: authAlgo,
        cert_url: certUrl,
        transmission_id: transmissionId,
        transmission_sig: transmissionSig,
        transmission_time: transmissionTime,
        webhook_id: cfg.webhookId,
        webhook_event: webhookEvent,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    const data: any = await res.json().catch(() => ({}));
    if (res.ok && String(data?.verification_status || '').toUpperCase() === 'SUCCESS') {
      return { verified: true, status: 'verified' };
    }

    return {
      verified: false,
      status: 'failed',
      reason: `PayPal verify-webhook-signature returned ${data?.verification_status || res.status}`,
    };
  } catch (err: any) {
    return {
      verified: false,
      status: 'failed',
      reason: redactPaymentSecrets(err?.message || 'PayPal webhook verification request failed'),
    };
  }
}

export function extractPayPalRelatedCaptureId(resource: any, eventType: string): string {
  if (!resource || typeof resource !== 'object') return '';
  if (Array.isArray(resource.links)) {
    const upLink = resource.links.find(
      (l: any) => l?.rel === 'up' && typeof l?.href === 'string' && l.href.includes('/v2/payments/captures/')
    );
    if (upLink?.href) {
      const m = String(upLink.href).match(/\/v2\/payments\/captures\/([^/?#]+)/);
      if (m?.[1]) return decodeURIComponent(m[1]);
    }
  }
  if (resource.capture_id) return String(resource.capture_id).trim();
  if (Array.isArray(resource.disputed_transactions) && resource.disputed_transactions[0]?.seller_transaction_id) {
    return String(resource.disputed_transactions[0].seller_transaction_id).trim();
  }
  if (String(eventType || '').toUpperCase() === 'PAYMENT.CAPTURE.REVERSED' && resource.id) {
    return String(resource.id).trim();
  }
  return '';
}

export async function verifyPayPalRefundOrDisputeUpstream(params: {
  cfg: ResolvedPayPalConfig;
  eventType: string;
  resource: any;
  expectedOrderId: string;
  expectedCaptureId?: string;
}): Promise<{
  ok: boolean;
  verified: boolean;
  outcome?: 'refunded' | 'disputed';
  isReversal?: boolean;
  upstreamStatus?: string;
  captureId?: string;
  disputeId?: string;
  amountUsd?: number;
  currencyCode?: string;
  reason?: string;
}> {
  const { cfg, eventType, resource, expectedOrderId, expectedCaptureId } = params;
  const upperEvent = String(eventType || '').trim().toUpperCase();

  const tokenRes = await getPayPalAccessToken(cfg);
  if (!tokenRes.ok || !tokenRes.accessToken) {
    return { ok: false, verified: false, reason: tokenRes.reason || 'PayPal OAuth failed' };
  }

  try {
    if (upperEvent === 'PAYMENT.CAPTURE.REFUNDED' || upperEvent === 'PAYMENT.CAPTURE.REVERSED') {
      const candidateCaptureId = extractPayPalRelatedCaptureId(resource, upperEvent) || String(expectedCaptureId || '').trim();
      if (!candidateCaptureId) {
        return { ok: false, verified: false, reason: 'Missing PayPal capture_id for upstream refund verification' };
      }
      if (
        expectedCaptureId &&
        expectedCaptureId.startsWith('CAP-') &&
        candidateCaptureId !== expectedCaptureId
      ) {
        return { ok: false, verified: false, reason: 'PayPal webhook capture_id does not match stored order capture_id' };
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`${cfg.apiBaseUrl}/v2/payments/captures/${encodeURIComponent(candidateCaptureId)}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${tokenRes.accessToken}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);

      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          verified: false,
          reason: `PayPal capture lookup failed (HTTP ${res.status})`,
        };
      }

      const capStatus = String(data?.status || '').trim().toUpperCase();
      if (!['REFUNDED', 'PARTIALLY_REFUNDED', 'REVERSED'].includes(capStatus)) {
        return {
          ok: true,
          verified: false,
          upstreamStatus: capStatus,
          reason: `PayPal upstream capture status is ${capStatus}, not REFUNDED/REVERSED`,
        };
      }

      const upstreamCustomId = String(data?.custom_id || data?.invoice_id || '').trim();
      if (upstreamCustomId && expectedOrderId && upstreamCustomId !== expectedOrderId) {
        return {
          ok: true,
          verified: false,
          upstreamStatus: capStatus,
          reason: 'PayPal capture custom_id does not match stored orderId',
        };
      }

      const refundAmt = Number(
        resource?.amount?.value ??
          data?.seller_receivable_breakdown?.total_refunded_amount?.value ??
          data?.amount?.value ??
          0
      );
      const currencyCode = String(
        resource?.amount?.currency_code ??
          data?.amount?.currency_code ??
          'USD'
      ).toUpperCase();

      return {
        ok: true,
        verified: true,
        outcome: 'refunded',
        isReversal: upperEvent === 'PAYMENT.CAPTURE.REVERSED' || capStatus === 'REVERSED',
        upstreamStatus: capStatus,
        captureId: candidateCaptureId,
        amountUsd: Number.isFinite(refundAmt) ? refundAmt : 0,
        currencyCode,
      };
    }

    if (upperEvent === 'CUSTOMER.DISPUTE.CREATED') {
      const disputeId = String(resource?.dispute_id || resource?.id || '').trim();
      if (!disputeId) {
        return { ok: false, verified: false, reason: 'Missing PayPal dispute_id for upstream dispute verification' };
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`${cfg.apiBaseUrl}/v1/customer/disputes/${encodeURIComponent(disputeId)}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${tokenRes.accessToken}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);

      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          verified: false,
          reason: `PayPal dispute lookup failed (HTTP ${res.status})`,
        };
      }

      const dispStatus = String(data?.status || '').trim().toUpperCase();
      const validActiveStatuses = [
        'OPEN',
        'WAITING_FOR_SELLER_RESPONSE',
        'WAITING_FOR_BUYER_RESPONSE',
        'UNDER_REVIEW',
        'APPEALABLE',
      ];
      if (String(data?.dispute_id || '') !== disputeId || !validActiveStatuses.includes(dispStatus)) {
        return {
          ok: true,
          verified: false,
          upstreamStatus: dispStatus,
          reason: `PayPal upstream dispute ${disputeId} is not in an active open state (${dispStatus})`,
        };
      }

      const txs = Array.isArray(data?.disputed_transactions) ? data.disputed_transactions : [];
      const linked = txs.some((t: any) => {
        const sellerTx = String(t?.seller_transaction_id || '').trim();
        const custom = String(t?.custom || t?.invoice_number || '').trim();
        return (
          (expectedCaptureId && sellerTx && sellerTx === expectedCaptureId) ||
          (expectedOrderId && custom && custom === expectedOrderId)
        );
      });
      if (!linked) {
        return {
          ok: true,
          verified: false,
          upstreamStatus: dispStatus,
          reason: 'PayPal upstream dispute transactions do not reference the stored order/capture',
        };
      }

      const dispAmt = Number(data?.dispute_amount?.value ?? resource?.dispute_amount?.value ?? 0);
      const dispCur = String(data?.dispute_amount?.currency_code ?? resource?.dispute_amount?.currency_code ?? 'USD').toUpperCase();

      return {
        ok: true,
        verified: true,
        outcome: 'disputed',
        upstreamStatus: dispStatus,
        disputeId,
        amountUsd: Number.isFinite(dispAmt) ? dispAmt : 0,
        currencyCode: dispCur,
      };
    }

    return { ok: false, verified: false, reason: `Unsupported PayPal reversal/dispute event: ${upperEvent}` };
  } catch (err: any) {
    return {
      ok: false,
      verified: false,
      reason: redactPaymentSecrets(err?.message || 'PayPal refund/dispute verification error'),
    };
  }
}
