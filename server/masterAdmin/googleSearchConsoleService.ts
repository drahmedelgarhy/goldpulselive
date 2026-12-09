import crypto from 'crypto';

export type GoogleConnectionStatus =
  | 'Connected'
  | 'Awaiting ID'
  | 'Awaiting Ownership'
  | 'Awaiting Permissions';

export interface ParsedServiceAccountSummary {
  valid: boolean;
  clientEmail: string | null;
  projectId: string | null;
  error?: string;
}

interface InternalServiceAccountCredentials extends ParsedServiceAccountSummary {
  privateKey?: string;
}

export interface SearchConsoleTotals {
  startDate: string;
  endDate: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface SearchConsoleRowItem {
  key: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface SearchConsoleSitemapItem {
  path: string;
  lastSubmitted: string | null;
  isPending: boolean;
  isSitemapsIndex: boolean;
  lastDownloaded: string | null;
  warnings: number;
  errors: number;
}

export interface SearchConsoleReport {
  status: GoogleConnectionStatus;
  siteUrlConfigured: boolean;
  serviceAccountConfigured: boolean;
  metaVerificationConfigured: boolean;
  permissionLevel: string | null;
  diagnosticCode: string;
  diagnosticMessage: string;
  checkedAt: string;
  cached: boolean;
  // Admin-only non-secret identifiers (private_key & tokens never included anywhere)
  siteUrl?: string | null;
  serviceAccountEmail?: string | null;
  serviceAccountProjectId?: string | null;
  metrics: {
    summary7d: SearchConsoleTotals | null;
    summary28d: SearchConsoleTotals | null;
    topQueries: SearchConsoleRowItem[];
    topPages: SearchConsoleRowItem[];
    topCountries: SearchConsoleRowItem[];
    devices: SearchConsoleRowItem[];
    sitemaps: SearchConsoleSitemapItem[];
  } | null;
}

export interface Ga4IntegrationStatus {
  status: 'Connected' | 'Awaiting ID';
  measurementId: string | null;
  measurementIdConfigured: boolean;
  measurementIdSource:
    | 'VITE_GA_MEASUREMENT_ID'
    | 'GA4_MEASUREMENT_ID'
    | 'VITE_FIREBASE_MEASUREMENT_ID'
    | 'none';
  firebaseProjectId: string;
  dataApiStatus: 'Connected' | 'Awaiting ID';
  dataApiConfigured: boolean;
  pageviews24h: null;
  activeUsersNow: null;
  noteAr: string;
  noteEn: string;
}

const GSC_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
export const GSC_WRITE_SCOPE = 'https://www.googleapis.com/auth/webmasters';
const OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GSC_API_BASE = 'https://www.googleapis.com/webmasters/v3';
const REPORT_CACHE_TTL_MS = 10 * 60_000;

export const URL_INSPECTION_PRIORITY_LIST: Array<{ url: string; labelAr: string; labelEn: string }> = [
  { url: 'https://goldpulselive.com/', labelAr: 'الصفحة الرئيسية', labelEn: 'Homepage (AR Default)' },
  { url: 'https://goldpulselive.com/en', labelAr: 'الصفحة الرئيسية (EN)', labelEn: 'Homepage (EN)' },
  { url: 'https://goldpulselive.com/gold-prices/egypt', labelAr: 'سعر الذهب في مصر', labelEn: 'Gold Price in Egypt' },
  { url: 'https://goldpulselive.com/gold-prices/saudi-arabia', labelAr: 'سعر الذهب في السعودية', labelEn: 'Gold Price in Saudi Arabia' },
  { url: 'https://goldpulselive.com/gold-prices/uae', labelAr: 'سعر الذهب في الإمارات', labelEn: 'Gold Price in UAE' },
  { url: 'https://goldpulselive.com/silver-prices/egypt', labelAr: 'سعر الفضة في مصر', labelEn: 'Silver Price in Egypt' },
  { url: 'https://goldpulselive.com/cryptocurrencies', labelAr: 'العملات الرقمية', labelEn: 'Cryptocurrencies Hub' },
  { url: 'https://goldpulselive.com/bullion', labelAr: 'السبائك والجنيهات الذهبية', labelEn: 'Gold Bullion & Coins' },
  { url: 'https://goldpulselive.com/tools', labelAr: 'مركز الأدوات والحاسبات', labelEn: 'Financial Calculators Hub' },
  { url: 'https://goldpulselive.com/tools/gold-making-fee', labelAr: 'حاسبة الذهب والمصنعية', labelEn: 'Making-Fee Calculator' },
  { url: 'https://goldpulselive.com/signals', labelAr: 'إشارات التداول', labelEn: 'Trading Signals' },
  { url: 'https://goldpulselive.com/chart-analyst', labelAr: 'محلل الشارت الكمي', labelEn: 'Chart Analyst' },
  { url: 'https://goldpulselive.com/news', labelAr: 'الأخبار والتقارير', labelEn: 'News & Reports Hub' },
  { url: 'https://goldpulselive.com/editorial-policy', labelAr: 'السياسة التحريرية ومنهجية التسعير', labelEn: 'Editorial Policy & Methodology' },
  { url: 'https://goldpulselive.com/privacy', labelAr: 'سياسة الخصوصية والإعلانات', labelEn: 'Privacy Policy' },
];

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
}

const tokenCache = new Map<string, CachedToken>();
let reportCache: { data: SearchConsoleReport; expiresAtMs: number; includeAdmin: boolean } | null = null;

/**
 * Scrub any Google private keys, PEM blocks, private_key_id, or OAuth2 bearer tokens from strings/errors.
 */
export function redactGoogleSecrets(input: unknown): string {
  const raw =
    typeof input === 'string'
      ? input
      : input instanceof Error
      ? input.message
      : (() => {
          try {
            return JSON.stringify(input ?? '');
          } catch {
            return String(input ?? '');
          }
        })();

  return raw
    .replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/gi, '[REDACTED_PRIVATE_KEY]')
    .replace(/"private_key"\s*:\s*"[^"]*"/gi, '"private_key":"[REDACTED]"')
    .replace(/"private_key_id"\s*:\s*"[^"]*"/gi, '"private_key_id":"[REDACTED]"')
    .replace(/"access_token"\s*:\s*"[^"]*"/gi, '"access_token":"[REDACTED]"')
    .replace(/\bya29\.[A-Za-z0-9._-]+\b/g, '[REDACTED_GOOGLE_TOKEN]')
    .replace(/Bearer\s+[A-Za-z0-9._-]{16,}/gi, 'Bearer [REDACTED_TOKEN]')
    .trim();
}

export function isValidGa4MeasurementId(id?: string | null): boolean {
  if (!id) return false;
  const trimmed = String(id).trim();
  return (
    /^G-[A-Z0-9]{6,14}$/i.test(trimmed) &&
    !trimmed.includes('000000') &&
    !/XXXX|GPULSE|EXAMPLE|PLACEHOLDER/i.test(trimmed)
  );
}

export function resolveGa4IntegrationStatus(
  envOverride?: Record<string, string | undefined>
): Ga4IntegrationStatus {
  const env = envOverride || process.env;
  const viteGa = String(env.VITE_GA_MEASUREMENT_ID || '').trim();
  const serverGa = String(env.GA4_MEASUREMENT_ID || '').trim();
  const firebaseGa = String(env.VITE_FIREBASE_MEASUREMENT_ID || '').trim();
  const firebaseProjectId = String(env.VITE_FIREBASE_PROJECT_ID || env.FIREBASE_PROJECT_ID || 'goldprice-55a8f').trim();

  let measurementId: string | null = null;
  let measurementIdSource: Ga4IntegrationStatus['measurementIdSource'] = 'none';

  if (isValidGa4MeasurementId(viteGa)) {
    measurementId = viteGa;
    measurementIdSource = 'VITE_GA_MEASUREMENT_ID';
  } else if (isValidGa4MeasurementId(serverGa)) {
    measurementId = serverGa;
    measurementIdSource = 'GA4_MEASUREMENT_ID';
  } else if (isValidGa4MeasurementId(firebaseGa)) {
    measurementId = firebaseGa;
    measurementIdSource = 'VITE_FIREBASE_MEASUREMENT_ID';
  }

  const dataApiConfigured = Boolean(
    String(env.GA4_PROPERTY_ID || '').trim() && String(env.GA4_SERVICE_ACCOUNT_JSON || '').trim()
  );

  const isConnected = Boolean(measurementId);
  return {
    status: isConnected ? 'Connected' : 'Awaiting ID',
    measurementId,
    measurementIdConfigured: isConnected,
    measurementIdSource,
    firebaseProjectId,
    dataApiStatus: dataApiConfigured ? 'Connected' : 'Awaiting ID',
    dataApiConfigured,
    pageviews24h: null,
    activeUsersNow: null,
    noteAr: isConnected
      ? `تم ربط تتبع GA4 Client-Side بنجاح عبر ${measurementId} على مشروع Firebase (${firebaseProjectId}). قراءة زيارات GA4 Data API داخل لوحة التحكم غير متصلة لعدم تهيئة GA4_PROPERTY_ID / GA4_SERVICE_ACCOUNT_JSON (لا يتم عرض أي أرقام تقديرية).`
      : 'بانتظار ضبط Measurement ID حقيقي بصيغة G-XXXXXXXXXX في VITE_GA_MEASUREMENT_ID أو VITE_FIREBASE_MEASUREMENT_ID.',
    noteEn: isConnected
      ? `GA4 client tracking is active with ${measurementId} on Firebase project ${firebaseProjectId}. Server-side GA4 Data API reporting awaits GA4_PROPERTY_ID and GA4_SERVICE_ACCOUNT_JSON (zero synthetic metrics displayed).`
      : 'Awaiting valid GA4 Measurement ID (G-XXXXXXXXXX) in VITE_GA_MEASUREMENT_ID or VITE_FIREBASE_MEASUREMENT_ID.',
  };
}

function decodeGscServiceAccountInternal(rawInput?: string): InternalServiceAccountCredentials {
  const raw = String(rawInput || '').trim();
  if (!raw) {
    return { valid: false, clientEmail: null, projectId: null, error: 'GSC_SERVICE_ACCOUNT_JSON is not set.' };
  }

  let jsonText = raw;
  if (!jsonText.startsWith('{')) {
    try {
      const decoded = Buffer.from(raw, 'base64').toString('utf-8').trim();
      if (decoded.startsWith('{')) {
        jsonText = decoded;
      }
    } catch {
      // Keep original text so JSON.parse catches syntax error cleanly
    }
  }

  let parsed: any = null;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      valid: false,
      clientEmail: null,
      projectId: null,
      error: 'GSC_SERVICE_ACCOUNT_JSON is not valid JSON or Base64 JSON.',
    };
  }

  const clientEmail = typeof parsed?.client_email === 'string' ? parsed.client_email.trim() : '';
  const projectId = typeof parsed?.project_id === 'string' ? parsed.project_id.trim() : null;
  const rawKey = typeof parsed?.private_key === 'string' ? parsed.private_key : '';
  const privateKey = rawKey.replace(/\\n/g, '\n').trim();

  if (!clientEmail || !/^[^@\s]+@[^@\s]+\.iam\.gserviceaccount\.com$/i.test(clientEmail)) {
    return {
      valid: false,
      clientEmail: null,
      projectId,
      error: 'Service account JSON is missing a valid iam.gserviceaccount.com client_email.',
    };
  }

  if (!privateKey || !privateKey.includes('BEGIN PRIVATE KEY') || !privateKey.includes('END PRIVATE KEY')) {
    return {
      valid: false,
      clientEmail,
      projectId,
      error: 'Service account JSON is missing a valid PEM private_key.',
    };
  }

  return {
    valid: true,
    clientEmail,
    projectId,
    privateKey,
  };
}

/**
 * Public safe credential parser — never exposes private_key or signing material in return object.
 */
export function parseGscServiceAccount(rawInput?: string): ParsedServiceAccountSummary {
  const internal = decodeGscServiceAccountInternal(rawInput);
  return {
    valid: internal.valid,
    clientEmail: internal.clientEmail,
    projectId: internal.projectId,
    error: internal.error,
  };
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function buildSignedServiceAccountJwt(params: {
  clientEmail: string;
  privateKey: string;
  scope?: string;
  nowEpochSec?: number;
}): string {
  const iat = params.nowEpochSec ?? Math.floor(Date.now() / 1000);
  const exp = iat + 3600;
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: params.clientEmail,
      scope: params.scope || GSC_SCOPE,
      aud: OAUTH_TOKEN_URL,
      iat,
      exp,
    })
  );
  const signingInput = `${header}.${claimSet}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(params.privateKey));
  return `${signingInput}.${signature}`;
}

async function obtainGoogleAccessToken(params: {
  clientEmail: string;
  privateKey: string;
  fetcher: typeof fetch;
  useCache: boolean;
  scope?: string;
}): Promise<{ ok: true; accessToken: string } | { ok: false; code: string; message: string }> {
  const effectiveScope = params.scope || GSC_SCOPE;
  const cacheKey = `${params.clientEmail}::${effectiveScope}`;
  if (params.useCache) {
    const cached = tokenCache.get(cacheKey);
    if (cached && cached.expiresAtMs > Date.now() + 60_000) {
      return { ok: true, accessToken: cached.accessToken };
    }
  }

  let assertion = '';
  try {
    assertion = buildSignedServiceAccountJwt({
      clientEmail: params.clientEmail,
      privateKey: params.privateKey,
      scope: effectiveScope,
    });
  } catch (err: any) {
    return {
      ok: false,
      code: 'jwt_sign_failed',
      message: `Failed to sign service account JWT: ${redactGoogleSecrets(err?.message || err)}`,
    };
  }

  try {
    const res = await params.fetcher(OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${encodeURIComponent(assertion)}`,
    });
    const text = await res.text();
    let parsed: any = null;
    try {
      parsed = JSON.parse(text);
    } catch {}

    if (!res.ok || !parsed?.access_token) {
      const errCode = String(parsed?.error || `oauth_http_${res.status}`);
      const errDesc = redactGoogleSecrets(parsed?.error_description || text || res.statusText);
      return {
        ok: false,
        code: errCode,
        message: `Google OAuth token exchange failed (${res.status} ${errCode}): ${errDesc}`,
      };
    }

    const expiresInSec = Math.max(120, Number(parsed.expires_in || 3600));
    if (params.useCache) {
      tokenCache.set(cacheKey, {
        accessToken: String(parsed.access_token),
        expiresAtMs: Date.now() + expiresInSec * 1000,
      });
    }
    return { ok: true, accessToken: String(parsed.access_token) };
  } catch (err: any) {
    return {
      ok: false,
      code: 'oauth_network_error',
      message: `Unable to reach Google OAuth2 endpoint: ${redactGoogleSecrets(err?.message || err)}`,
    };
  }
}

function formatUtcYmdDaysAgo(daysAgo: number): string {
  const dt = new Date(Date.now() - daysAgo * 86_400_000);
  return dt.toISOString().slice(0, 10);
}

async function querySearchAnalytics(params: {
  siteUrl: string;
  accessToken: string;
  fetcher: typeof fetch;
  startDate: string;
  endDate: string;
  dimensions?: string[];
  rowLimit?: number;
}): Promise<any[]> {
  const encodedSite = encodeURIComponent(params.siteUrl);
  const url = `${GSC_API_BASE}/sites/${encodedSite}/searchAnalytics/query`;
  const body: Record<string, any> = {
    startDate: params.startDate,
    endDate: params.endDate,
    rowLimit: params.rowLimit ?? 15,
  };
  if (params.dimensions && params.dimensions.length > 0) {
    body.dimensions = params.dimensions;
  }
  const res = await params.fetcher(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Search Analytics query failed (${res.status}): ${redactGoogleSecrets(errText)}`);
  }
  const json: any = await res.json();
  return Array.isArray(json?.rows) ? json.rows : [];
}

function mapRows(rows: any[]): SearchConsoleRowItem[] {
  return rows.map((r) => ({
    key: Array.isArray(r.keys) && r.keys.length > 0 ? String(r.keys[0]) : '—',
    clicks: Number(r.clicks || 0),
    impressions: Number(r.impressions || 0),
    ctr: Number(((Number(r.ctr || 0)) * 100).toFixed(2)),
    position: Number(Number(r.position || 0).toFixed(2)),
  }));
}

function sumRowsTotals(rows: any[], startDate: string, endDate: string): SearchConsoleTotals {
  let clicks = 0;
  let impressions = 0;
  let weightedPos = 0;
  for (const r of rows) {
    const c = Number(r.clicks || 0);
    const imp = Number(r.impressions || 0);
    const pos = Number(r.position || 0);
    clicks += c;
    impressions += imp;
    weightedPos += pos * Math.max(1, imp);
  }
  const denom = rows.reduce((acc, r) => acc + Math.max(1, Number(r.impressions || 0)), 0);
  const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;
  const position = rows.length > 0 && denom > 0 ? Number((weightedPos / denom).toFixed(2)) : 0;
  return { startDate, endDate, clicks, impressions, ctr, position };
}

export async function getSearchConsoleIntegrationReport(opts?: {
  forceRefresh?: boolean;
  env?: Record<string, string | undefined>;
  fetcher?: typeof fetch;
  includeAdminDetails?: boolean;
}): Promise<SearchConsoleReport> {
  const isCustomRun = Boolean(opts?.env || opts?.fetcher);
  const includeAdminDetails = Boolean(opts?.includeAdminDetails);

  if (
    !isCustomRun &&
    !opts?.forceRefresh &&
    reportCache &&
    reportCache.expiresAtMs > Date.now() &&
    reportCache.includeAdmin === includeAdminDetails
  ) {
    return { ...reportCache.data, cached: true };
  }

  const env = opts?.env || process.env;
  const fetcher: typeof fetch = opts?.fetcher || fetch;
  const checkedAt = new Date().toISOString();

  const rawSiteUrl = String(env.GSC_SITE_URL || '').trim();
  const rawGscVerify = String(env.GOOGLE_SITE_VERIFICATION || '').trim();
  const metaVerificationConfigured = Boolean(
    rawGscVerify && !rawGscVerify.includes('goldpulse-2026-live-token') && !/placeholder|your_/i.test(rawGscVerify)
  );
  const creds = decodeGscServiceAccountInternal(env.GSC_SERVICE_ACCOUNT_JSON);

  const attachAdminFields = (base: SearchConsoleReport): SearchConsoleReport => {
    if (!includeAdminDetails) return base;
    return {
      ...base,
      siteUrl: rawSiteUrl || null,
      serviceAccountEmail: creds.clientEmail || null,
      serviceAccountProjectId: creds.projectId || null,
    };
  };

  if (!rawSiteUrl || !creds.valid || !creds.clientEmail || !creds.privateKey) {
    const missingParts: string[] = [];
    if (!rawSiteUrl) missingParts.push('GSC_SITE_URL');
    if (!creds.valid) missingParts.push(creds.error ? `GSC_SERVICE_ACCOUNT_JSON (${creds.error})` : 'GSC_SERVICE_ACCOUNT_JSON');
    return attachAdminFields({
      status: 'Awaiting ID',
      siteUrlConfigured: Boolean(rawSiteUrl),
      serviceAccountConfigured: creds.valid,
      metaVerificationConfigured,
      permissionLevel: null,
      diagnosticCode: !creds.valid && String(env.GSC_SERVICE_ACCOUNT_JSON || '').trim() ? 'invalid_credentials' : 'missing_config',
      diagnosticMessage: `بانتظار ضبط متغيرات البيئة التالية: ${missingParts.join('، ')}.`,
      checkedAt,
      cached: false,
      metrics: null,
    });
  }

  // Exchange RS256 JWT for OAuth2 access token
  const tokenRes = await obtainGoogleAccessToken({
    clientEmail: creds.clientEmail,
    privateKey: creds.privateKey,
    fetcher,
    useCache: !isCustomRun,
  });

  if (!tokenRes.ok && 'code' in tokenRes) {
    const isPermissionOrAuthErr =
      tokenRes.code.includes('unauthorized') ||
      tokenRes.code.includes('invalid_grant') ||
      tokenRes.code.includes('401') ||
      tokenRes.code.includes('403') ||
      tokenRes.code === 'jwt_sign_failed';

    return attachAdminFields({
      status: isPermissionOrAuthErr ? 'Awaiting Permissions' : 'Awaiting ID',
      siteUrlConfigured: true,
      serviceAccountConfigured: true,
      metaVerificationConfigured,
      permissionLevel: null,
      diagnosticCode: tokenRes.code,
      diagnosticMessage: redactGoogleSecrets(tokenRes.message),
      checkedAt,
      cached: false,
      metrics: null,
    });
  }
  const accessToken = (tokenRes as { ok: true; accessToken: string }).accessToken;

  // Probe property verification & permission level
  const encodedSite = encodeURIComponent(rawSiteUrl);
  let siteInfoStatus = 0;
  let siteInfoBody: any = null;
  let siteInfoRaw = '';
  try {
    const probeRes = await fetcher(`${GSC_API_BASE}/sites/${encodedSite}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    siteInfoStatus = probeRes.status;
    siteInfoRaw = await probeRes.text();
    try {
      siteInfoBody = JSON.parse(siteInfoRaw);
    } catch {}
  } catch (err: any) {
    return attachAdminFields({
      status: 'Awaiting Permissions',
      siteUrlConfigured: true,
      serviceAccountConfigured: true,
      metaVerificationConfigured,
      permissionLevel: null,
      diagnosticCode: 'gsc_probe_network_error',
      diagnosticMessage: `تعذر الاتصال بواجهة Google Search Console API: ${redactGoogleSecrets(err?.message || err)}`,
      checkedAt,
      cached: false,
      metrics: null,
    });
  }

  if (siteInfoStatus === 403 || siteInfoStatus === 401) {
    return attachAdminFields({
      status: 'Awaiting Permissions',
      siteUrlConfigured: true,
      serviceAccountConfigured: true,
      metaVerificationConfigured,
      permissionLevel: null,
      diagnosticCode: `gsc_http_${siteInfoStatus}`,
      diagnosticMessage: `تم التحقق من حساب الخدمة، لكن بانتظار منحه صلاحية القراءة على الخاصية في Google Search Console أو تفعيل Search Console API. (${redactGoogleSecrets(siteInfoBody?.error?.message || siteInfoRaw)})`,
      checkedAt,
      cached: false,
      metrics: null,
    });
  }

  if (siteInfoStatus === 404) {
    return attachAdminFields({
      status: 'Awaiting Ownership',
      siteUrlConfigured: true,
      serviceAccountConfigured: true,
      metaVerificationConfigured,
      permissionLevel: null,
      diagnosticCode: 'property_not_found_or_unverified',
      diagnosticMessage: 'الخاصية غير موجودة أو لم يتم إثبات ملكيتها بعد في Google Search Console.',
      checkedAt,
      cached: false,
      metrics: null,
    });
  }

  if (siteInfoStatus < 200 || siteInfoStatus >= 300) {
    return attachAdminFields({
      status: 'Awaiting Permissions',
      siteUrlConfigured: true,
      serviceAccountConfigured: true,
      metaVerificationConfigured,
      permissionLevel: null,
      diagnosticCode: `gsc_http_${siteInfoStatus}`,
      diagnosticMessage: redactGoogleSecrets(siteInfoBody?.error?.message || siteInfoRaw || `Unexpected GSC HTTP ${siteInfoStatus}`),
      checkedAt,
      cached: false,
      metrics: null,
    });
  }

  const permissionLevel = String(siteInfoBody?.permissionLevel || '').trim() || null;
  if (!permissionLevel || permissionLevel === 'siteUnverifiedUser') {
    return attachAdminFields({
      status: 'Awaiting Ownership',
      siteUrlConfigured: true,
      serviceAccountConfigured: true,
      metaVerificationConfigured,
      permissionLevel,
      diagnosticCode: 'site_unverified_user',
      diagnosticMessage: 'تمت إضافة الخاصية لكن ملكية النطاق لم تُثبت بعد داخل Google Search Console.',
      checkedAt,
      cached: false,
      metrics: null,
    });
  }

  // Verified + Permitted -> Query real Search Analytics + Sitemaps
  const endDate = formatUtcYmdDaysAgo(2);
  const start7d = formatUtcYmdDaysAgo(9);
  const start28d = formatUtcYmdDaysAgo(30);

  try {
    const [rows7d, rows28d, queryRows, pageRows, countryRows, deviceRows, sitemapsRes] = await Promise.all([
      querySearchAnalytics({ siteUrl: rawSiteUrl, accessToken: tokenRes.accessToken, fetcher, startDate: start7d, endDate, rowLimit: 1 }),
      querySearchAnalytics({ siteUrl: rawSiteUrl, accessToken: tokenRes.accessToken, fetcher, startDate: start28d, endDate, rowLimit: 1 }),
      querySearchAnalytics({ siteUrl: rawSiteUrl, accessToken: tokenRes.accessToken, fetcher, startDate: start28d, endDate, dimensions: ['query'], rowLimit: 15 }),
      querySearchAnalytics({ siteUrl: rawSiteUrl, accessToken: tokenRes.accessToken, fetcher, startDate: start28d, endDate, dimensions: ['page'], rowLimit: 15 }),
      querySearchAnalytics({ siteUrl: rawSiteUrl, accessToken: tokenRes.accessToken, fetcher, startDate: start28d, endDate, dimensions: ['country'], rowLimit: 10 }),
      querySearchAnalytics({ siteUrl: rawSiteUrl, accessToken: tokenRes.accessToken, fetcher, startDate: start28d, endDate, dimensions: ['device'], rowLimit: 5 }),
      fetcher(`${GSC_API_BASE}/sites/${encodedSite}/sitemaps`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${tokenRes.accessToken}` },
      }).then(async (r) => (r.ok ? r.json() : { sitemap: [] })).catch(() => ({ sitemap: [] })),
    ]);

    const sitemapsRaw = Array.isArray((sitemapsRes as any)?.sitemap) ? (sitemapsRes as any).sitemap : [];
    const sitemaps: SearchConsoleSitemapItem[] = sitemapsRaw.map((sm: any) => ({
      path: String(sm.path || ''),
      lastSubmitted: sm.lastSubmitted ? String(sm.lastSubmitted) : null,
      isPending: Boolean(sm.isPending),
      isSitemapsIndex: Boolean(sm.isSitemapsIndex),
      lastDownloaded: sm.lastDownloaded ? String(sm.lastDownloaded) : null,
      warnings: Number(sm.warnings || 0),
      errors: Number(sm.errors || 0),
    }));

    const finalReport = attachAdminFields({
      status: 'Connected',
      siteUrlConfigured: true,
      serviceAccountConfigured: true,
      metaVerificationConfigured,
      permissionLevel,
      diagnosticCode: 'connected',
      diagnosticMessage: `متصل بـ Google Search Console API بنجاح (الصلاحية: ${permissionLevel}).`,
      checkedAt,
      cached: false,
      metrics: {
        summary7d: sumRowsTotals(rows7d, start7d, endDate),
        summary28d: sumRowsTotals(rows28d, start28d, endDate),
        topQueries: mapRows(queryRows),
        topPages: mapRows(pageRows),
        topCountries: mapRows(countryRows),
        devices: mapRows(deviceRows),
        sitemaps,
      },
    });

    if (!isCustomRun) {
      reportCache = {
        data: finalReport,
        expiresAtMs: Date.now() + REPORT_CACHE_TTL_MS,
        includeAdmin: includeAdminDetails,
      };
    }

    return finalReport;
  } catch (err: any) {
    return attachAdminFields({
      status: 'Awaiting Permissions',
      siteUrlConfigured: true,
      serviceAccountConfigured: true,
      metaVerificationConfigured,
      permissionLevel,
      diagnosticCode: 'search_analytics_query_error',
      diagnosticMessage: redactGoogleSecrets(err?.message || err),
      checkedAt,
      cached: false,
      metrics: null,
    });
  }
}

export interface GscSitemapSubmissionResult {
  ok: boolean;
  status: 'submitted' | 'not_configured' | 'insufficient_permissions' | 'error';
  httpStatus?: number;
  submittedUrl: string;
  message: string;
  checkedAt: string;
}

/**
 * Submit a real sitemap feed URL to Google Search Console via the official Webmasters v3 Sitemaps API.
 * Strictly never fabricates success when GSC_SITE_URL or GSC_SERVICE_ACCOUNT_JSON are missing or rejected.
 */
export async function submitSitemapToGsc(
  sitemapUrl: string,
  env: NodeJS.ProcessEnv = process.env,
  fetcher: typeof fetch = fetch
): Promise<GscSitemapSubmissionResult> {
  const checkedAt = new Date().toISOString();
  const targetSitemap = String(sitemapUrl || 'https://goldpulselive.com/sitemap.xml').trim();
  const rawSiteUrl = String(env.GSC_SITE_URL || '').trim();
  const creds = decodeGscServiceAccountInternal(env.GSC_SERVICE_ACCOUNT_JSON);

  if (!rawSiteUrl || !creds.valid || !creds.clientEmail || !creds.privateKey) {
    const missing: string[] = [];
    if (!rawSiteUrl) missing.push('GSC_SITE_URL');
    if (!creds.valid) missing.push('GSC_SERVICE_ACCOUNT_JSON');
    return {
      ok: false,
      status: 'not_configured',
      submittedUrl: targetSitemap,
      checkedAt,
      message: `لم يتم التقديم الفعلي: متغيرات Search Console (${missing.join(' و ')}) غير مهيأة في بيئة الخادم. أرسل الخريطة يدوياً من لوحة Google Search Console أو أضف حساب الخدمة بصلاحية Full User.`,
    };
  }

  const tokenRes = await obtainGoogleAccessToken({
    clientEmail: creds.clientEmail,
    privateKey: creds.privateKey,
    fetcher,
    useCache: true,
    scope: GSC_WRITE_SCOPE,
  });

  if (!tokenRes.ok && 'message' in tokenRes) {
    return {
      ok: false,
      status: 'error',
      submittedUrl: targetSitemap,
      checkedAt,
      message: redactGoogleSecrets(tokenRes.message),
    };
  }
  const writeToken = (tokenRes as { ok: true; accessToken: string }).accessToken;

  const encodedSite = encodeURIComponent(rawSiteUrl);
  const encodedFeedpath = encodeURIComponent(targetSitemap);
  const apiUrl = `${GSC_API_BASE}/sites/${encodedSite}/sitemaps/${encodedFeedpath}`;

  try {
    const resp = await fetcher(apiUrl, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${writeToken}`,
        Accept: 'application/json',
      },
    });
    const text = await resp.text().catch(() => '');
    if (resp.ok) {
      reportCache = null;
      return {
        ok: true,
        status: 'submitted',
        httpStatus: resp.status,
        submittedUrl: targetSitemap,
        checkedAt,
        message: `تم تقديم خريطة الموقع (${targetSitemap}) فعلياً إلى Google Search Console API بنجاح.`,
      };
    }

    const cleanErr = redactGoogleSecrets(text || resp.statusText);
    const isPerm = resp.status === 401 || resp.status === 403;
    return {
      ok: false,
      status: isPerm ? 'insufficient_permissions' : 'error',
      httpStatus: resp.status,
      submittedUrl: targetSitemap,
      checkedAt,
      message: isPerm
        ? `رفض Google Search Console التقديم (${resp.status}): حساب الخدمة يفتقر إلى صلاحية Full/Owner لإرسال الخرائط. (${cleanErr})`
        : `تعذر إرسال الخريطة إلى GSC (${resp.status}): ${cleanErr}`,
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 'error',
      submittedUrl: targetSitemap,
      checkedAt,
      message: redactGoogleSecrets(err?.message || 'Network failure contacting Google Search Console API'),
    };
  }
}
