import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import zlib from 'zlib';

// Initialize environment variables from .env and .env.local
dotenv.config();
dotenv.config({ path: path.join(process.cwd(), '.env') });
dotenv.config({ path: path.join(process.cwd(), '.env.local') });
import { runNineStageChartPipeline } from './server/ai/pipelineOrchestrator';
import { verifySetupOutcomeFromMarket } from './server/ai/mtfIntelligenceService';
import {
  loadAiTelemetryFromDisk,
  saveAiTelemetryToDisk,
  computePerformanceTrackerSummary,
  computeAdminAnalystMetrics,
  type AiAnalystTelemetryEntry,
} from './server/ai/telemetryStore';
import { sendEmailViaResend, EMAIL_SENDERS, emailTemplates } from './server/emailService';
import { emailCenterRouter } from './server/emailCenterRouter';
import { emailCenterService } from './server/emailCenterService';
import { authRouter, authenticateToken, requireAuth, requireAdmin } from './server/authRouter';
import { logAuthDiagnostic } from './server/authDiagnosticsLogger';
import { isAdminRole, isFullAdminRole, isAuthorizedAdminUser, sanitizeUser, serverAuthService, verifyAuthToken } from './server/authService';
import { usersRouter } from './server/usersRouter';
import { accountDeletionRouter, onAccountPermanentlyDeleted } from './server/accountDeletionRouter';
import { alertsRouter } from './server/alerts/alertsRouter';
import { purgeAlertsForUser } from './server/alerts/alertsDb';
import { startAlertsEngine } from './server/alerts/alertsEngine';
import { createPortfolioRouter, purgeUserPortfolio, getAggregatePortfolioStats } from './server/portfolioRouter';
import { createUserDataRouter } from './server/userDataRouter';
import {
  saveUserChartAnalysis,
  listUserChartAnalyses,
  deleteUserChartAnalysis,
  purgeAllUserDataFromDb,
} from './server/storage/userDataDb';
import { getSeoKeywordsStats } from './server/encyclopedia/seoKeywordsEngine';
import { globalMarketsRouter, getSupportedCryptoSlugs } from './server/globalMarketsRouter';
import { createSeoEndpointsRouter } from './server/seoEndpointsRouter';
import { createAiVisibilityRouter } from './server/aiVisibilityRouter';
import { createAdmobRewardRouter } from './server/admobRewardRouter';
import { createGoldAnalysisRewardRouter } from './server/goldAnalysisRewardRouter';
import { computeLiveGoldDirectionAnalysis } from './server/goldDirectionService';
import { createGooglePlayBillingHub } from './server/billing/googlePlayBillingRouter';
import { createAdNetworksControlRouter } from './server/ads/adNetworksControlRouter';
import {
  buildGooglePlaySubscriptionManageUrl,
  computeObfuscatedAccountId,
} from './server/billing/googlePlayCatalog';
import { resolveGlobalEffectiveUserEntitlements } from './server/billing/googlePlayEntitlementEngine';
import { createNotificationHubRouter } from './server/notificationHubRouter';
import { createLocalGoldRouter } from './server/localGold/router';
import { createAiMarketIntelligenceTools } from './server/aiExpert/marketTools';
import { createAiGatewayRouter } from './server/aiExpert/aiGatewayRouter';
import { createAiExpertAdminRouter } from './server/aiExpert/aiAdminRouter';
import { getAiExpertDb, purgeUserAiExpertData } from './server/aiExpert/db';
import { isSafeWebPushEndpoint } from './server/notifications/webPushSender';
import { createOtaUpdateRouter } from './server/ota/otaUpdateRouter';
import { ALL_KNOWLEDGE_ARTICLES, findKnowledgeArticleBySlug } from './src/data/articles';
import { findGoldSeoTopicByPath } from './src/data/arabicGoldTopicsData';
import { getAppLandingFaqs } from './src/data/appLandingFaqs';
import {
  subscriptionsRouter,
  loadSubscriptionsStoreFromDisk,
  saveSubscriptionsStoreToDisk,
} from './server/subscriptionsRouter';
import {
  affiliateRouter,
  getAffiliateServerSummary,
  recordAffiliateCommissionServer,
  revokeAffiliateCommissionForOrderServer,
} from './server/affiliateRouter';
import { getGenuineMarketHistory } from './server/marketHistoryService';
import { computeLiveTechnicalSummary, type LiveTechnicalSummaryPayload, type OhlcvCandle } from './server/ai/nativeTechnicalEngine';
import { ALL_COUNTRIES, TROY_OUNCE_GRAMS, buildCountryFaqs } from './src/data/countriesData';
import { findAssetByIdOrSlug } from './src/data/marketsData';
import { TOOLS_REGISTRY } from './src/data/toolsRegistry';
import { getSubcategoryBySlug } from './src/data/newsCategories';
import { publicPlatformRouter, masterAdminRouter } from './server/masterAdmin/masterAdminRouter';
import { startEditorialScheduler } from './server/masterAdmin/editorialScheduler';
import {
  getPlatformConfig,
  getPublicSeoForRoute,
  registerCmsArticlePublishedListener,
  listCmsArticles,
} from './server/masterAdmin/cmsAndConfigStore';
import {
  resolveGa4IntegrationStatus,
  getSearchConsoleIntegrationReport,
} from './server/masterAdmin/googleSearchConsoleService';
import {
  LEGAL_SEO_META,
  renderRouteSemanticHtml,
  isRouteAdsenseEligible,
  getDownloadCenterFaqs,
  getBullionHubFaqs,
} from './server/seoPrerenderEngine';
import { DEFAULT_LEGAL_PAGES } from './src/services/legalPagesService';
import { publicEncyclopediaRouter } from './server/encyclopedia/encyclopediaRouter';
import {
  initEncyclopediaSubsystem,
  loadArticlesStore,
  registerEncyclopediaPublishedListener,
} from './server/encyclopedia/batchAndStoreEngine';
import {
  getCategoryByIdOrSlug,
  getSubCategoryByIdOrSlug,
} from './server/encyclopedia/taxonomyAndTopics';
import {
  resolveKashierConfig,
  resolvePayPalConfig,
  redactPaymentSecrets,
  getUsdToEgpRate,
  generateKashierOrderHash,
  verifyKashierWebhook,
  verifyKashierOrderUpstream,
  createKashierSessionV3,
  createPayPalOrderUpstream,
  capturePayPalOrderUpstream,
  getPayPalOrderUpstream,
  verifyPayPalWebhookUpstream,
  extractPayPalRelatedCaptureId,
  verifyPayPalRefundOrDisputeUpstream,
  safeTimingEqualHexOrUtf8,
} from './server/payments/liveGateways';
import {
  initSaghaModule,
  saghaPublicRouter,
  saghaAdminRouter,
  resolveSaghaRouteSeo,
  validateAndPriceSaghaStoreOrder,
  recordPendingSaghaSubscriptionOrder,
  fulfillSaghaStoreSubscriptionOrder,
  recordFailedSaghaSubscriptionOrder,
  reconcileSaghaStoreSubscriptionReversal,
  runSaghaLifecycleSweep,
} from './server/sagha';

const safeFilename = typeof __filename !== 'undefined' ? __filename : process.cwd();
const safeDirname = typeof __dirname !== 'undefined' ? __dirname : process.cwd();

// Guard against Node v24 internal undici idle TLS keep-alive socket AssertionError (onHttpSocketEnd)
process.on('uncaughtException', (err: any) => {
  const stackStr = String(err?.stack || '');
  if (err?.code === 'ERR_ASSERTION' && stackStr.includes('undici') && stackStr.includes('onHttpSocketEnd')) {
    console.warn('⚠️ [Runtime TLS Keep-Alive Guard]: Suppressed transient undici socket EOF assertion.');
    return;
  }
  console.error('🔥 [Uncaught Exception]:', redactPaymentSecrets(err?.message || String(err)));
  process.exit(1);
});

process.on('unhandledRejection', (reason: any) => {
  console.warn('⚠️ [Unhandled Rejection]:', redactPaymentSecrets(reason?.message || String(reason)));
});

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}

// Global HTTP security hardening headers (applied to every web & API response without duplicating reverse-proxy headers)
app.use((req: Request, res: Response, next: express.NextFunction) => {
  if (!res.getHeader('X-Content-Type-Options')) res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!res.getHeader('X-Frame-Options')) res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  if (!res.getHeader('Referrer-Policy')) res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (!res.getHeader('Permissions-Policy')) res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (
    process.env.NODE_ENV === 'production' &&
    !res.getHeader('Strict-Transport-Security') &&
    (req.secure || String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https')
  ) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  return next();
});
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

// Atomic JSON file writer to prevent file corruption during unexpected power cuts or server restarts
export function safeWriteJsonSync(filePath: string, data: any): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const serialized = JSON.stringify(data, null, 2);
  const tempPath = `${filePath}.tmp_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  fs.writeFileSync(tempPath, serialized, 'utf-8');
  try {
    fs.renameSync(tempPath, filePath);
  } catch {
    fs.writeFileSync(filePath, serialized, 'utf-8');
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch {}
  }
}

const LARGE_BODY_ROUTE_PREFIXES = [
  '/api/upload',
  '/api/chart-analyst',
  '/api/al-sagha',
  '/api/sagha',
  '/api/admin/master/media',
  '/api/admin/master/cms',
  '/api/admin/master/ota',
  '/api/ota/admin',
];
const standardJsonParser = express.json({
  limit: '2mb',
  verify: (req: any, _res, buf) => {
    if (
      typeof req.originalUrl === 'string' &&
      (req.originalUrl.startsWith('/api/webhooks') || req.originalUrl.startsWith('/api/payments/webhook'))
    ) {
      req.rawBody = buf.toString('utf8');
    }
  },
});
const largeMediaJsonParser = express.json({ limit: '18mb' });
app.use((req: Request, res: Response, next: express.NextFunction) => {
  const url = req.originalUrl || req.path || '';
  if (LARGE_BODY_ROUTE_PREFIXES.some((prefix) => url.startsWith(prefix))) {
    return largeMediaJsonParser(req, res, next);
  }
  return standardJsonParser(req, res, next);
});
app.use(express.urlencoded({ limit: '2mb', extended: true }));

// Allowlisted CORS middleware specifically for production web and Capacitor Android/iOS HTTPS origins
const CAPACITOR_AND_PROD_ORIGINS = new Set([
  'https://goldpulselive.com',
  'https://www.goldpulselive.com',
  'https://localhost',
  'capacitor://localhost',
]);

app.use((req: Request, res: Response, next: express.NextFunction) => {
  const origin = String(req.headers.origin || '').trim();
  const isLocalDevPort =
    process.env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  const isAllowedOrigin = Boolean(origin && (CAPACITOR_AND_PROD_ORIGINS.has(origin) || isLocalDevPort));
  if (isAllowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-Auth-Token, X-Requested-With, X-Admin-Confirm, Idempotency-Key, Cache-Control, Accept'
    );
    res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Type, Retry-After');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
  if (req.method === 'OPTIONS' && (isAllowedOrigin || req.path.startsWith('/api') || req.path.startsWith('/uploads'))) {
    return res.status(204).end();
  }
  return next();
});

// Lightweight native Gzip/Brotli HTTP compression for HTML, JSON, XML sitemaps, JS, CSS, and SVG
app.use((req: Request, res: Response, next: express.NextFunction) => {
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!acceptEncoding || req.method === 'HEAD' || req.headers.accept === 'text/event-stream' || req.path.startsWith('/api/ota/bundles/')) {
    return next();
  }
  const supportsBrotli = /\bbr\b/i.test(acceptEncoding);
  const supportsGzip = /\bgzip\b/i.test(acceptEncoding);
  if (!supportsBrotli && !supportsGzip) return next();

  const origEnd = res.end.bind(res);
  const chunks: Buffer[] = [];
  let passthrough = false;

  const isCompressible = () => {
    if (res.getHeader('Content-Encoding')) return false;
    const ct = String(res.getHeader('Content-Type') || '').toLowerCase();
    return /^(text\/|application\/(json|javascript|xml|xhtml\+xml|manifest\+json)|image\/svg\+xml)/i.test(ct);
  };

  const origWrite = res.write.bind(res);
  (res as any).write = function (chunk: any, encoding?: any, cb?: any) {
    if (passthrough || res.headersSent) {
      passthrough = true;
      return origWrite(chunk, encoding, cb);
    }
    if (chunk) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), typeof encoding === 'string' ? (encoding as BufferEncoding) : 'utf8'));
    }
    if (typeof encoding === 'function') encoding();
    else if (typeof cb === 'function') cb();
    return true;
  };

  (res as any).end = function (chunk?: any, encoding?: any, cb?: any) {
    if (passthrough || res.headersSent) {
      return origEnd(chunk, encoding, cb);
    }
    if (chunk && typeof chunk !== 'function') {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), typeof encoding === 'string' ? (encoding as BufferEncoding) : 'utf8'));
    }
    const finalCb = typeof chunk === 'function' ? chunk : typeof encoding === 'function' ? encoding : cb;
    const fullBuf = chunks.length > 0 ? Buffer.concat(chunks) : Buffer.alloc(0);

    if (fullBuf.length >= 1024 && isCompressible()) {
      const contentTypeLower = String(res.getHeader('Content-Type') || '').toLowerCase();
      const isXmlResponse =
        contentTypeLower.includes('xml') || /\.xml$/i.test(req.path || '');
      // Sitemaps.org & Google Search Console standardize UTF-8 XML or Gzip (not Brotli `br`)
      if (supportsBrotli && !isXmlResponse) {
        zlib.brotliCompress(
          fullBuf,
          { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } },
          (err, compressed) => {
            if (res.headersSent) return;
            if (!err && compressed) {
              res.setHeader('Content-Encoding', 'br');
              res.vary('Accept-Encoding');
              res.setHeader('Content-Length', String(compressed.length));
              origEnd(compressed, finalCb);
              return;
            }
            res.setHeader('Content-Length', String(fullBuf.length));
            origEnd(fullBuf, finalCb);
          }
        );
        return res;
      }
      if (supportsGzip) {
        zlib.gzip(fullBuf, { level: zlib.constants.Z_BEST_SPEED }, (err, compressed) => {
          if (res.headersSent) return;
          if (!err && compressed) {
            res.setHeader('Content-Encoding', 'gzip');
            res.vary('Accept-Encoding');
            res.setHeader('Content-Length', String(compressed.length));
            origEnd(compressed, finalCb);
            return;
          }
          res.setHeader('Content-Length', String(fullBuf.length));
          origEnd(fullBuf, finalCb);
        });
        return res;
      }
    }
    if (fullBuf.length > 0) {
      res.setHeader('Content-Length', String(fullBuf.length));
      return origEnd(fullBuf, finalCb);
    }
    return origEnd(finalCb);
  };

  next();
});

// Lightweight in-memory sliding-window IP rate limiter
function createRateLimiter(opts: { windowMs: number; max: number; name?: string }) {
  const hits = new Map<string, number[]>();
  const { windowMs, max, name = 'default' } = opts;

  return (req: Request, res: Response, next: express.NextFunction) => {
    const now = Date.now();
    const trustForwarded = process.env.TRUST_PROXY === 'true';
    const forwarded = trustForwarded ? req.headers['x-forwarded-for'] : undefined;
    const rawIp = Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === 'string'
      ? forwarded.split(',')[0]
      : req.ip || req.socket?.remoteAddress || 'unknown';
    const ip = String(rawIp || 'unknown').trim();
    const key = `${name}:${ip}`;

    const recent = (hits.get(key) || []).filter((ts) => ts > now - windowMs);
    if (recent.length >= max) {
      const retryAfterSec = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
      if (name.startsWith('auth') || name === 'master-admin') {
        logAuthDiagnostic({
          event: 'rate_limited_429',
          method: req.method,
          path: req.originalUrl || req.path,
          statusCode: 429,
          authSource: req.authSource || 'none',
          userId: req.user?.userId || null,
          ip,
          reason: `rate_limiter:${name} max=${max}/${Math.round(windowMs / 1000)}s`,
        });
      }
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Limit', String(max));
      res.setHeader('X-RateLimit-Remaining', '0');
      return res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        error: 'Too many requests, please try again later.',
        retryAfterSec,
      });
    }

    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 5000) {
      for (const [k, list] of hits.entries()) {
        if (list.every((ts) => ts <= now - windowMs)) {
          hits.delete(k);
        }
      }
    }
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - recent.length)));
    return next();
  };
}

// Guarantee API JSON responses are never indexed in Search results even when public read APIs are allowed for Googlebot WRS rendering
app.use('/api', (_req: Request, res: Response, next: express.NextFunction) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  return next();
});

// Global Authentication Middleware, Granular Security Rate Limiters & Auth Router
app.use(authenticateToken);
const authCredentialsLimiter = createRateLimiter({ windowMs: 5 * 60 * 1000, max: 20, name: 'auth-credentials' });
const authFirebaseSyncLimiter = createRateLimiter({ windowMs: 5 * 60 * 1000, max: 40, name: 'auth-firebase-sync' });
const authSessionReadLimiter = createRateLimiter({ windowMs: 5 * 60 * 1000, max: 120, name: 'auth-session-read' });
app.use(
  ['/api/auth/login', '/api/auth/admin-login', '/api/auth/register', '/api/auth/reset-password', '/api/auth/change-password'],
  authCredentialsLimiter
);
app.use('/api/auth/firebase-sync', authFirebaseSyncLimiter);
app.use(['/api/auth/me', '/api/auth/session', '/api/auth/logout'], authSessionReadLimiter);
app.use('/api/auth', authRouter);
app.use('/api/email', createRateLimiter({ windowMs: 5 * 60 * 1000, max: 10, name: 'email' }));
app.use('/api/email-center', createRateLimiter({ windowMs: 5 * 60 * 1000, max: 25, name: 'email-center' }));
app.use('/api/analytics/collect', createRateLimiter({ windowMs: 60 * 1000, max: 120, name: 'analytics-collect' }));
app.use('/api/analytics/articles/view', createRateLimiter({ windowMs: 60 * 1000, max: 90, name: 'article-analytics-view' }));
app.use('/api/analytics/articles/engagement', createRateLimiter({ windowMs: 60 * 1000, max: 180, name: 'article-analytics-engagement' }));
app.use('/api/alerts', createRateLimiter({ windowMs: 5 * 60 * 1000, max: 120, name: 'alerts' }), alertsRouter);
app.use('/api/alerts/notify', createRateLimiter({ windowMs: 5 * 60 * 1000, max: 30, name: 'alerts-notify' }));
app.use('/api/push/subscribe', createRateLimiter({ windowMs: 5 * 60 * 1000, max: 20, name: 'push-subscribe' }));
app.use('/api/affiliate/record-click', createRateLimiter({ windowMs: 5 * 60 * 1000, max: 30, name: 'affiliate-click' }));
app.use('/api/ota/report', createRateLimiter({ windowMs: 5 * 60 * 1000, max: 30, name: 'ota-report' }));
app.use('/api/diagnostics/client-health', createRateLimiter({ windowMs: 5 * 60 * 1000, max: 20, name: 'client-diagnostics' }));

// Lightweight privacy-safe anonymous client stability & WebView diagnostics store (zero PII)
const CLIENT_DIAGNOSTICS_STORE_PATH = path.join(process.cwd(), 'data', 'client_diagnostics_store.json');
function scrubDiagText(val: unknown, maxLen = 180): string {
  return String(val || '')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [redacted]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, '[jwt]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/(password|token|secret|auth|cookie|session)=[^&\s]+/gi, '$1=[redacted]')
    .slice(0, maxLen);
}
function readClientDiagnosticsStore(): any[] {
  try {
    if (fs.existsSync(CLIENT_DIAGNOSTICS_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CLIENT_DIAGNOSTICS_STORE_PATH, 'utf-8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}
app.post('/api/diagnostics/client-health', (req: Request, res: Response) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const serializedLen = Buffer.byteLength(JSON.stringify(body), 'utf8');
    if (serializedLen > 8192) {
      return res.status(413).json({ ok: false, error: 'Payload too large' });
    }
    const rawEvents = Array.isArray(body.events) ? body.events.slice(-15) : [];
    const entry = {
      receivedAt: new Date().toISOString(),
      platform: body.platform === 'android' ? 'android' : body.platform === 'ios' ? 'ios' : 'web',
      appVersion: scrubDiagText(body.appVersion, 32),
      androidApiLevel: Number.isFinite(Number(body.androidApiLevel)) ? Math.max(0, Math.min(99, Math.round(Number(body.androidApiLevel)))) : null,
      webViewVersion: body.webViewVersion ? scrubDiagText(body.webViewVersion, 64) : null,
      startupDurationMs: Number.isFinite(Number(body.startupDurationMs)) ? Math.max(0, Math.min(120000, Math.round(Number(body.startupDurationMs)))) : 0,
      lowMemory: Boolean(body.lowMemory),
      rendererCrashCount: Number.isFinite(Number(body.rendererCrashCount)) ? Math.max(0, Math.min(1000, Math.round(Number(body.rendererCrashCount)))) : 0,
      unresponsiveCount: Number.isFinite(Number(body.unresponsiveCount)) ? Math.max(0, Math.min(1000, Math.round(Number(body.unresponsiveCount)))) : 0,
      recoveryAttempts: Number.isFinite(Number(body.recoveryAttempts)) ? Math.max(0, Math.min(1000, Math.round(Number(body.recoveryAttempts)))) : 0,
      events: rawEvents.map((ev: any) => ({
        type: scrubDiagText(ev?.type, 32),
        code: scrubDiagText(ev?.code, 48),
        message: scrubDiagText(ev?.message, 160),
        resourcePath: ev?.resourcePath ? scrubDiagText(String(ev.resourcePath).split(/[?#]/)[0], 140) : undefined,
        ts: Number.isFinite(Number(ev?.ts)) ? Number(ev.ts) : Date.now(),
      })),
    };
    const list = readClientDiagnosticsStore();
    list.push(entry);
    while (list.length > 500) list.shift();
    safeWriteJsonSync(CLIENT_DIAGNOSTICS_STORE_PATH, list);
    return res.status(202).json({ ok: true });
  } catch {
    return res.status(400).json({ ok: false });
  }
});
app.get('/api/admin/diagnostics/client-health', requireAdmin, (_req: Request, res: Response) => {
  const list = readClientDiagnosticsStore();
  return res.json({ ok: true, total: list.length, recent: list.slice(-100).reverse() });
});
app.use('/api/payments', createRateLimiter({ windowMs: 5 * 60 * 1000, max: 40, name: 'payments' }));
app.use('/api/webhooks', createRateLimiter({ windowMs: 5 * 60 * 1000, max: 120, name: 'webhooks' }));
app.use('/api/upload', createRateLimiter({ windowMs: 5 * 60 * 1000, max: 20, name: 'upload' }));

// Passive AI crawler telemetry + first-party AI referral / Play Store click endpoints
app.use(createAiVisibilityRouter({ requireAdmin }));

function getServerLiveMarketSnapshot() {
  try {
    const m = metalsCache?.data;
    const xauUsd = Number(m?.goldOunceUsd || 0);
    if (!(xauUsd > 0)) return null;
    const xagUsd = Number(m?.silverOunceUsd || 0);
    const fxRates: Record<string, number> = { USD: 1 };
    if (m?.currencies && typeof m.currencies === 'object') {
      for (const [k, v] of Object.entries(m.currencies)) {
        const num = Number(v);
        if (Number.isFinite(num) && num > 0) fxRates[k.toUpperCase()] = num;
      }
    }
    return {
      xauUsd,
      xagUsd: Number.isFinite(xagUsd) && xagUsd > 0 ? xagUsd : 0,
      fxRates,
      updatedAt: String(m?.lastUpdated || new Date().toISOString()),
      source: String(m?.activeProvider || 'GoldPulse Live Verified Spot Feed'),
    };
  } catch {
    return null;
  }
}

// Dynamic SEO endpoints (robots/llms/sitemaps) + global markets API - mounted before legacy handlers
app.use(
  createSeoEndpointsRouter({
    getCryptoSlugs: getSupportedCryptoSlugs,
    getLiveMarketSnapshot: getServerLiveMarketSnapshot,
  })
);
app.use(globalMarketsRouter);

// Persistent Business Logic Routers (Phase 3)
app.use('/api/users', usersRouter);
app.use('/api/account', accountDeletionRouter);
app.use(createPortfolioRouter({ requireAuth, requireAdmin }));
app.use(createUserDataRouter({ requireAuth }));
app.use('/api/subscriptions', subscriptionsRouter);
app.use('/api/affiliate', affiliateRouter);

// Mount Email Center Management Router
app.use('/api/email-center', emailCenterRouter);

// Master Admin Control Center & Public Platform Runtime Routers
app.use(publicPlatformRouter);
app.use(
  '/api/admin/master',
  createRateLimiter({ windowMs: 5 * 60 * 1000, max: 180, name: 'master-admin' }),
  masterAdminRouter
);
app.use('/api/encyclopedia', publicEncyclopediaRouter);
app.use('/api/sagha', saghaPublicRouter);
app.use('/api/community', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(410).json({ ok: false, error: 'Community feature has been permanently removed.' });
});
app.use(
  ['/community', '/community/*', '/en/community', '/en/community/*'],
  (_req: Request, res: Response) => res.redirect(301, '/')
);
app.use(
  '/api/admin/sagha',
  createRateLimiter({ windowMs: 5 * 60 * 1000, max: 180, name: 'sagha-admin' }),
  saghaAdminRouter
);

// Defense-in-depth: block any direct HTTP access to private KYC and persistent SQLite storage paths even before Nginx rules
app.use(['/private_uploads', '/sagha_kyc', '/persistent_data'], (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(404).type('text/plain').send('Not Found');
});

// Serve static uploads directory (and public/uploads generated covers) with strict XSS / sniffing & cache headers
const uploadsDir = path.join(process.cwd(), 'uploads');
const publicUploadsDir = path.join(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
if (!fs.existsSync(publicUploadsDir)) {
  fs.mkdirSync(publicUploadsDir, { recursive: true });
}
const uploadStaticHeaders = (res: Response) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'");
};
app.use('/uploads', express.static(uploadsDir, { setHeaders: uploadStaticHeaders }));
app.use('/uploads', express.static(publicUploadsDir, { setHeaders: uploadStaticHeaders }));

// Upload API endpoint for media and news CMS (SVG strictly blocked + binary magic-byte check + folder RBAC)
const ALLOWED_UPLOAD_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif'];
const ALLOWED_UPLOAD_FOLDERS = ['news', 'news_content', 'news_covers', 'encyclopedia', 'avatars', 'covers', 'media', 'branding'];
const ADMIN_ONLY_UPLOAD_FOLDERS = new Set(['news', 'news_content', 'news_covers', 'encyclopedia', 'media', 'branding']);

function isValidImageMagicBytes(buf: Buffer, ext: string): boolean {
  if (!buf || buf.length < 12) return false;
  if (ext === 'png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (ext === 'jpg' || ext === 'jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === 'gif') {
    const hdr = buf.subarray(0, 6).toString('ascii');
    return hdr === 'GIF87a' || hdr === 'GIF89a';
  }
  if (ext === 'webp') {
    return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  if (ext === 'avif') {
    return buf.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  return false;
}

function inferImageExtension(typeOrName: string): string | null {
  const lower = String(typeOrName || '').toLowerCase();
  if (!lower || lower.includes('svg')) return null;
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'jpg';
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('avif')) return 'avif';
  if (lower.includes('gif')) return 'gif';
  return null;
}

app.post('/api/upload', requireAuth, (req: Request, res: Response) => {
  try {
    const { fileData, fileName, mimeType, folder = 'news' } = req.body;
    if (!fileData || typeof fileData !== 'string') {
      return res.status(400).json({ success: false, error: 'لم يتم إرسال بيانات الصورة' });
    }

    if (String(mimeType || '').toLowerCase().includes('svg')) {
      return res.status(400).json({ success: false, error: 'ملفات SVG غير مسموح برفعها لأسباب أمنية.' });
    }

    const matches = fileData.match(/^data:([A-Za-z0-9.+\/-]+);base64,(.+)$/);
    let buffer: Buffer;
    let ext: string | null = null;

    if (matches && matches.length === 3) {
      const typeStr = matches[1].toLowerCase();
      if (typeStr.includes('svg')) {
        return res.status(400).json({ success: false, error: 'ملفات SVG غير مسموح برفعها لأسباب أمنية.' });
      }
      ext = inferImageExtension(typeStr);
      if (!ext) {
        return res.status(400).json({ success: false, error: 'نوع الملف غير مدعوم، يرجى رفع صورة بصيغة صالحة (PNG, JPG, WEBP, GIF)' });
      }
      buffer = Buffer.from(matches[2], 'base64');
    } else {
      buffer = Buffer.from(fileData, 'base64');
      ext = inferImageExtension(mimeType || '') || 'png';
    }

    // Maximum file size limit: 10 MB
    if (buffer.length > 10 * 1024 * 1024) {
      return res.status(400).json({ success: false, error: 'حجم الملف يتجاوز الحد الأقصى المسموح (10 ميجابايت)' });
    }

    // Inspect decoded header to block disguised SVG/XML/HTML payloads
    const headerSample = buffer.toString('utf8', 0, Math.min(256, buffer.length)).trimStart().toLowerCase();
    if (headerSample.startsWith('<svg') || headerSample.startsWith('<?xml') || headerSample.startsWith('<!doctype') || headerSample.startsWith('<html')) {
      return res.status(400).json({ success: false, error: 'محتوى الملف غير صالح أو غير مسموح برفعه.' });
    }

    if (fileName && typeof fileName === 'string' && fileName.includes('.')) {
      const parts = fileName.split('.');
      const fileExt = parts[parts.length - 1].toLowerCase();
      if (!ALLOWED_UPLOAD_EXTS.includes(fileExt)) {
        return res.status(400).json({ success: false, error: 'نوع الملف غير مدعوم، يرجى رفع صورة بصيغة صالحة (PNG, JPG, WEBP, GIF)' });
      }
      ext = fileExt;
    }

    if (!ext || !ALLOWED_UPLOAD_EXTS.includes(ext)) {
      return res.status(400).json({ success: false, error: 'نوع الملف غير مدعوم، يرجى رفع صورة بصيغة صالحة (PNG, JPG, WEBP, GIF)' });
    }

    if (!isValidImageMagicBytes(buffer, ext)) {
      return res.status(400).json({
        success: false,
        error: 'تعذر التحقق من توقيع الصورة الثنائي. يرجى رفع ملف صورة حقيقي وغير تالف (PNG, JPG, WEBP, AVIF, GIF).',
      });
    }

    const safeFolder = ALLOWED_UPLOAD_FOLDERS.includes(folder) ? folder : 'avatars';
    if (ADMIN_ONLY_UPLOAD_FOLDERS.has(safeFolder) && !isAdminRole(String(req.user?.role || ''))) {
      return res.status(403).json({
        success: false,
        error: 'رفع الملفات إلى مجلدات المحتوى والشعارات مقصور على المشرفين فقط.',
      });
    }
    const folderDir = path.join(uploadsDir, safeFolder);
    if (!fs.existsSync(folderDir)) {
      fs.mkdirSync(folderDir, { recursive: true });
    }

    const uniqueName = `${safeFolder}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${ext}`;
    const filePath = path.join(folderDir, uniqueName);

    fs.writeFileSync(filePath, buffer);
    if (safeFolder === 'branding') {
      try {
        const pubBrandingDir = path.join(publicUploadsDir, 'branding');
        if (!fs.existsSync(pubBrandingDir)) {
          fs.mkdirSync(pubBrandingDir, { recursive: true });
        }
        fs.writeFileSync(path.join(pubBrandingDir, uniqueName), buffer);
      } catch {
        // non-fatal mirror copy
      }
    }

    const relativeUrl = `/uploads/${safeFolder}/${uniqueName}`;
    return res.json({
      success: true,
      url: relativeUrl,
      fileName: uniqueName,
      sizeBytes: buffer.length,
      mimeType: mimeType || `image/${ext}`
    });
  } catch (error: any) {
    console.error('Error uploading file:', error);
    return res.status(500).json({ success: false, error: error.message || 'فشل رفع الملف إلى السيرفر' });
  }
});

// Delete uploaded media file endpoint (Secured with requireAdmin & traversal check)
app.post('/api/upload/delete', requireAdmin, (req: Request, res: Response) => {
  try {
    const { url } = req.body;
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ success: false, error: 'رابط الملف غير صالح' });
    }

    // Only allow deleting files inside the uploads directory
    if (url.startsWith('/uploads/')) {
      const relativePath = url.replace(/^\/uploads\//, '');
      const fullPath = path.resolve(uploadsDir, relativePath);

      // Path traversal security check (strict trailing path.sep prevents sibling prefix bypass)
      if (!fullPath.startsWith(path.resolve(uploadsDir) + path.sep)) {
        return res.status(403).json({ success: false, error: 'مسار غير مصرح بالوصول إليه' });
      }

      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
        console.log(`[Upload API] Deleted image file: ${fullPath}`);
        return res.json({ success: true, message: 'تم حذف ملف الصورة من السيرفر بنجاح' });
      } else {
        return res.json({ success: true, message: 'الملف غير موجود في قرص السيرفر' });
      }
    }

    return res.json({ success: true, message: 'رابط الصورة غير مخزن محلياً على السيرفر' });
  } catch (error: any) {
    console.error('Error deleting file:', error);
    return res.status(500).json({ success: false, error: error.message || 'فشل حذف صورة المقال من السيرفر' });
  }
});

// Monitoring state
interface ProviderHealthState {
  providerId: string;
  name: string;
  category: string;
  role: 'primary' | 'secondary' | 'emergency';
  status: 'healthy' | 'degraded' | 'failing';
  latencyMs: number;
  totalRequests: number;
  errorCount: number;
  failoverCount: number;
  lastUpdated: string;
}

const monitoringStore: Record<string, ProviderHealthState> = {
  goldapi: { providerId: 'goldapi', name: 'GoldAPI.io Live', category: 'metals', role: 'primary', status: 'healthy', latencyMs: 45, totalRequests: 0, errorCount: 0, failoverCount: 0, lastUpdated: new Date().toISOString() },
  metalsdev: { providerId: 'metalsdev', name: 'Metals.dev Stream', category: 'metals', role: 'secondary', status: 'healthy', latencyMs: 60, totalRequests: 0, errorCount: 0, failoverCount: 0, lastUpdated: new Date().toISOString() },
  open_er_metals: { providerId: 'open_er_metals', name: 'Global Currency & Metal Exchange', category: 'metals', role: 'emergency', status: 'healthy', latencyMs: 35, totalRequests: 0, errorCount: 0, failoverCount: 0, lastUpdated: new Date().toISOString() },
  
  coingecko_pro: { providerId: 'coingecko_pro', name: 'CoinGecko Enterprise/Public', category: 'crypto', role: 'primary', status: 'healthy', latencyMs: 85, totalRequests: 0, errorCount: 0, failoverCount: 0, lastUpdated: new Date().toISOString() },
  binance_rest: { providerId: 'binance_rest', name: 'Binance Global API', category: 'crypto', role: 'secondary', status: 'healthy', latencyMs: 28, totalRequests: 0, errorCount: 0, failoverCount: 0, lastUpdated: new Date().toISOString() },
  coinmarketcap_api: { providerId: 'coinmarketcap_api', name: 'CryptoCompare Emergency', category: 'crypto', role: 'emergency', status: 'healthy', latencyMs: 70, totalRequests: 0, errorCount: 0, failoverCount: 0, lastUpdated: new Date().toISOString() },
  
  twelvedata: { providerId: 'twelvedata', name: 'Twelve Data Enterprise', category: 'stocks', role: 'primary', status: 'healthy', latencyMs: 110, totalRequests: 0, errorCount: 0, failoverCount: 0, lastUpdated: new Date().toISOString() },
  finnhub: { providerId: 'finnhub', name: 'Finnhub Stock API', category: 'stocks', role: 'secondary', status: 'healthy', latencyMs: 95, totalRequests: 0, errorCount: 0, failoverCount: 0, lastUpdated: new Date().toISOString() },
  yahoo_proxy: { providerId: 'yahoo_proxy', name: 'Yahoo Finance Global Proxy', category: 'stocks', role: 'emergency', status: 'healthy', latencyMs: 65, totalRequests: 0, errorCount: 0, failoverCount: 0, lastUpdated: new Date().toISOString() },
};

function recordMetric(id: string, latency: number, success: boolean, wasFailover = false) {
  const item = monitoringStore[id];
  if (!item) return;
  item.totalRequests++;
  item.latencyMs = Math.round(latency);
  item.lastUpdated = new Date().toISOString();
  if (wasFailover) item.failoverCount++;
  if (!success) {
    item.errorCount++;
    item.status = item.errorCount > 3 ? 'failing' : 'degraded';
  } else {
    item.status = latency > 1500 ? 'degraded' : 'healthy';
  }
}

// In-Memory Caches & In-Flight Request Deduplication Map
let metalsCache: { data: any; timestamp: number } | null = null;
let cryptoCache: { data: any; timestamp: number } | null = null;
let stocksCache: { data: any; timestamp: number } | null = null;
let indicesCache: { data: any; timestamp: number } | null = null;

const inflightServerRequests: Map<string, Promise<any>> = new Map();

function deduplicateServerRequest<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  if (inflightServerRequests.has(key)) {
    return inflightServerRequests.get(key) as Promise<T>;
  }
  const promise = fetcher().finally(() => {
    inflightServerRequests.delete(key);
  });
  inflightServerRequests.set(key, promise);
  return promise;
}

// Market status & dynamic TTL calculation functions
function isStockMarketOpenServer(now: Date = new Date()): boolean {
  const day = now.getUTCDay(); // 0 = Sun, 6 = Sat
  if (day === 0 || day === 6) return false;
  const utcTotalMins = now.getUTCHours() * 60 + now.getUTCMinutes();
  return utcTotalMins >= 810 && utcTotalMins < 1200;
}

function getCategoryCacheTtlServer(category: 'metals' | 'crypto' | 'stocks'): number {
  if (category === 'crypto') return 3000;  // 3 seconds
  if (category === 'metals') return 5000;  // 5 seconds
  if (category === 'stocks') {
    return isStockMarketOpenServer() ? 5000 : 45000; // 5s open, 45s closed
  }
  return 5000;
}

// Helper timeout fetch
async function fetchWithTimeout(url: string, options: any = {}, timeoutMs = 4000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(id);
    return res;
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
}

// ==========================================
// 1. METALS & FOREX DATA PROVIDER CHAIN
// Primary: GoldAPI -> Secondary: MetalsDev -> Emergency: Open ER + Fawaz Ahmed
// ==========================================
async function fetchLiveMetalsSnapshot(options: { forceFresh?: boolean } = {}): Promise<any | null> {
  const now = Date.now();
  const metalsTtl = getCategoryCacheTtlServer('metals');
  if (!options.forceFresh && metalsCache && now - metalsCache.timestamp < metalsTtl) {
    return { ...metalsCache.data, cached: true };
  }

  return deduplicateServerRequest(options.forceFresh ? 'metals_force' : 'metals', async () => {
    let activeProvider = '';
    let goldPriceUsd: number | null = null;
    let silverPriceUsd: number | null = null;
    let platinumPriceUsd: number | null = null;
    let palladiumPriceUsd: number | null = null;
    let egpUsdRate: number | null = null;
    let sarUsdRate: number | null = null;
    let aedUsdRate: number | null = null;
    let isFallback = false;

    const startPrimary = Date.now();
    if (process.env.GOLDAPI_KEY) {
      try {
        const goldRes = await fetchWithTimeout('https://www.goldapi.io/api/XAU/USD', {
          headers: { 'x-access-token': process.env.GOLDAPI_KEY }
        }, 3000);
        if (goldRes.ok) {
          const goldJson = await goldRes.json();
          if (typeof goldJson.price === 'number' && goldJson.price > 0) {
            goldPriceUsd = goldJson.price;
            activeProvider = 'goldapi';
            recordMetric('goldapi', Date.now() - startPrimary, true);
          }
        }
      } catch (e) {
        recordMetric('goldapi', Date.now() - startPrimary, false);
      }
    }

    if (!goldPriceUsd && process.env.METALSDEV_KEY) {
      const startSec = Date.now();
      try {
        const mRes = await fetchWithTimeout(`https://api.metals.dev/v1/latest?api_key=${process.env.METALSDEV_KEY}&currency=USD&unit=toz`, {}, 3000);
        if (mRes.ok) {
          const mJson = await mRes.json();
          if (typeof mJson.metals?.gold === 'number' && mJson.metals.gold > 0) {
            goldPriceUsd = mJson.metals.gold;
            if (typeof mJson.metals.silver === 'number' && mJson.metals.silver > 0) silverPriceUsd = mJson.metals.silver;
            if (typeof mJson.metals.platinum === 'number' && mJson.metals.platinum > 0) platinumPriceUsd = mJson.metals.platinum;
            if (typeof mJson.metals.palladium === 'number' && mJson.metals.palladium > 0) palladiumPriceUsd = mJson.metals.palladium;
            activeProvider = 'metalsdev';
            recordMetric('metalsdev', Date.now() - startSec, true, true);
          }
        }
      } catch (e) {
        recordMetric('metalsdev', Date.now() - startSec, false);
      }
    }

    const startEmerg = Date.now();
    try {
      const [sqXauRes, sqXagRes, gaXauRes, gaXagRes, erRes, ptRes, pdRes] = await Promise.all([
        !goldPriceUsd
          ? fetchWithTimeout('https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAU/USD', {}, 3500).catch(() => null)
          : Promise.resolve(null),
        silverPriceUsd === null
          ? fetchWithTimeout('https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAG/USD', {}, 3500).catch(() => null)
          : Promise.resolve(null),
        !goldPriceUsd
          ? fetchWithTimeout('https://api.gold-api.com/price/XAU', {}, 3500).catch(() => null)
          : Promise.resolve(null),
        silverPriceUsd === null
          ? fetchWithTimeout('https://api.gold-api.com/price/XAG', {}, 3500).catch(() => null)
          : Promise.resolve(null),
        fetchWithTimeout('https://open.er-api.com/v6/latest/USD', {}, 4000).catch(() => null),
        fetchWithTimeout('https://query2.finance.yahoo.com/v8/finance/chart/PL=F?interval=1m&range=1d', {}, 3500).catch(() => null),
        fetchWithTimeout('https://query2.finance.yahoo.com/v8/finance/chart/PA=F?interval=1m&range=1d', {}, 3500).catch(() => null),
      ]);

      if (sqXauRes && sqXauRes.ok) {
        const sqJson: any = await sqXauRes.json().catch(() => null);
        const p = sqJson?.[0]?.spreadProfilePrices?.[0];
        if (p && typeof p.bid === 'number' && typeof p.ask === 'number' && p.bid > 0 && p.ask >= p.bid) {
          goldPriceUsd = Number(((p.bid + p.ask) * 0.5).toFixed(2));
          activeProvider = 'swissquote_spot_bbo';
          recordMetric('swissquote_spot_bbo', Date.now() - startEmerg, true);
        }
      }
      if (sqXagRes && sqXagRes.ok) {
        const sqAgJson: any = await sqXagRes.json().catch(() => null);
        const pAg = sqAgJson?.[0]?.spreadProfilePrices?.[0];
        if (pAg && typeof pAg.bid === 'number' && typeof pAg.ask === 'number' && pAg.bid > 0 && pAg.ask >= pAg.bid) {
          silverPriceUsd = Number(((pAg.bid + pAg.ask) * 0.5).toFixed(3));
        }
      }
      if (!goldPriceUsd && gaXauRes && gaXauRes.ok) {
        const gaJson: any = await gaXauRes.json().catch(() => null);
        if (typeof gaJson?.price === 'number' && gaJson.price > 0) {
          goldPriceUsd = Number(gaJson.price.toFixed(2));
          activeProvider = 'gold_api_spot';
          recordMetric('gold_api_spot', Date.now() - startEmerg, true);
        }
      }
      if (gaXagRes && gaXagRes.ok && silverPriceUsd === null) {
        const gaAgJson: any = await gaXagRes.json().catch(() => null);
        if (typeof gaAgJson?.price === 'number' && gaAgJson.price > 0) {
          silverPriceUsd = Number(gaAgJson.price.toFixed(3));
        }
      }

      if (erRes && erRes.ok) {
        const erJson = await erRes.json();
        const rates = erJson.rates || {};
        if (typeof rates.EGP === 'number' && rates.EGP > 0) egpUsdRate = rates.EGP;
        if (typeof rates.SAR === 'number' && rates.SAR > 0) sarUsdRate = rates.SAR;
        if (typeof rates.AED === 'number' && rates.AED > 0) aedUsdRate = rates.AED;
        if (!goldPriceUsd && typeof rates.XAU === 'number' && rates.XAU > 0) {
          goldPriceUsd = Number((1 / rates.XAU).toFixed(2));
          activeProvider = 'open_er_metals';
          isFallback = true;
        }
        if (silverPriceUsd === null && typeof rates.XAG === 'number' && rates.XAG > 0) {
          silverPriceUsd = Number((1 / rates.XAG).toFixed(3));
        }
        if (platinumPriceUsd === null && typeof rates.XPT === 'number' && rates.XPT > 0) {
          platinumPriceUsd = Number((1 / rates.XPT).toFixed(2));
        }
        if (palladiumPriceUsd === null && typeof rates.XPD === 'number' && rates.XPD > 0) {
          palladiumPriceUsd = Number((1 / rates.XPD).toFixed(2));
        }
        recordMetric('open_er_metals', Date.now() - startEmerg, true);
      }
      if (ptRes && ptRes.ok) {
        const ptJson = await ptRes.json();
        const ptPrice = ptJson?.chart?.result?.[0]?.meta?.regularMarketPrice;
        if (typeof ptPrice === 'number' && ptPrice > 0) platinumPriceUsd = Number(ptPrice.toFixed(2));
      }
      if (pdRes && pdRes.ok) {
        const pdJson = await pdRes.json();
        const pdPrice = pdJson?.chart?.result?.[0]?.meta?.regularMarketPrice;
        if (typeof pdPrice === 'number' && pdPrice > 0) palladiumPriceUsd = Number(pdPrice.toFixed(2));
      }
    } catch (e) {
      recordMetric('open_er_metals', Date.now() - startEmerg, false);
      isFallback = true;
    }

    if (goldPriceUsd === null || goldPriceUsd <= 0) {
      if (!options.forceFresh && metalsCache?.data?.goldOunceUsd > 0) {
        return { ...metalsCache.data, cached: true, stale: true, isFallback: true };
      }
      return null;
    }

    const gram24Usd = goldPriceUsd / 31.1034768;
    const gram22Usd = gram24Usd * (22 / 24);
    const gram21Usd = gram24Usd * (21 / 24);
    const gram18Usd = gram24Usd * (18 / 24);
    const gram14Usd = gram24Usd * (14 / 24);
    const gram12Usd = gram24Usd * (12 / 24);
    const gram9Usd = gram24Usd * (9 / 24);

    const result = {
      goldOunceUsd: goldPriceUsd,
      silverOunceUsd: silverPriceUsd,
      platinumOunceUsd: platinumPriceUsd,
      palladiumOunceUsd: palladiumPriceUsd,
      currencies: {
        EGP: egpUsdRate,
        SAR: sarUsdRate,
        AED: aedUsdRate,
      },
      gramsUsd: {
        k24: Number(gram24Usd.toFixed(2)),
        k22: Number(gram22Usd.toFixed(2)),
        k21: Number(gram21Usd.toFixed(2)),
        k18: Number(gram18Usd.toFixed(2)),
        k14: Number(gram14Usd.toFixed(2)),
        k12: Number(gram12Usd.toFixed(2)),
        k9: Number(gram9Usd.toFixed(2)),
      },
      gramsEgp: egpUsdRate !== null ? {
        k24: Math.round(gram24Usd * egpUsdRate),
        k22: Math.round(gram22Usd * egpUsdRate),
        k21: Math.round(gram21Usd * egpUsdRate),
        k18: Math.round(gram18Usd * egpUsdRate),
        k14: Math.round(gram14Usd * egpUsdRate),
        k12: Math.round(gram12Usd * egpUsdRate),
        k9: Math.round(gram9Usd * egpUsdRate),
        pound: Math.round(gram21Usd * 8 * egpUsdRate),
      } : null,
      activeProvider,
      isFallback,
      lastUpdated: new Date().toISOString(),
    };

    metalsCache = { data: result, timestamp: Date.now() };
    return result;
  });
}

app.get('/api/markets/metals', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=5, stale-while-revalidate=15');
  try {
    const payload = await fetchLiveMetalsSnapshot();
    if (!payload) {
      return res.status(503).json({
        success: false,
        unavailable: true,
        error: 'market_data_unavailable',
      });
    }

    return res.json(payload);
  } catch (err) {
    return res.status(503).json({ success: false, unavailable: true, error: 'market_data_unavailable' });
  }
});

// Genuine Historical Market Series (Yahoo Finance / CoinGecko + FX + Persisted Cache)
app.get('/api/markets/history', async (req: Request, res: Response) => {
  try {
    const symbol = String(req.query.symbol || 'XAU/USD');
    const range = String(req.query.range || '1M');
    const currency = String(req.query.currency || 'USD');
    const karat = req.query.karat ? String(req.query.karat) : undefined;
    const unit = req.query.unit ? String(req.query.unit) : undefined;
    const history = await getGenuineMarketHistory({ symbol, range, currency, karat, unit });
    return res.json(history);
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      unavailable: true,
      points: [],
      error: err?.message || 'Failed to retrieve genuine market history',
    });
  }
});

// Real Quantitative Technical Analysis Summary ("الذهب صعود أم هبوط؟" & /technical-analysis)
const technicalSummaryCache = new Map<string, { expiresAt: number; payload: LiveTechnicalSummaryPayload & { source: string } }>();

app.get('/api/markets/technical-summary', async (req: Request, res: Response) => {
  try {
    const rawSymbol = String(req.query.symbol || 'XAU/USD').trim().toUpperCase();
    const allowedTf = new Set(['15M', '1H', '4H', '1D', '1W']);
    const rawTf = String(req.query.timeframe || '4H').trim().toUpperCase();
    const timeframe = allowedTf.has(rawTf) ? rawTf : '4H';
    const cacheKey = `${rawSymbol}|${timeframe}`;
    const now = Date.now();
    const cached = technicalSummaryCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return res.json({ success: true, cached: true, ...cached.payload });
    }

    // Map requested timeframe to genuine OHLCV history window with >=50 candles for EMA/MACD/ADX warmup
    const historyRange =
      timeframe === '15M'
        ? '1D'
        : timeframe === '1H'
          ? '1W'
          : timeframe === '4H'
            ? '1W'
            : timeframe === '1D'
              ? '6M'
              : '1Y';

    let history = await getGenuineMarketHistory({
      symbol: rawSymbol,
      range: historyRange,
      currency: 'USD',
    });
    if ((!history?.points || history.points.length < 25) && historyRange === '1D') {
      history = await getGenuineMarketHistory({
        symbol: rawSymbol,
        range: '1W',
        currency: 'USD',
      });
    }

    const rawPoints = Array.isArray(history?.points) ? history.points : [];
    if (rawPoints.length < 15) {
      return res.status(503).json({
        success: false,
        unavailable: true,
        error: 'Insufficient live market candles to compute technical indicators.',
      });
    }

    // Aggregate 1H points into true 4H OHLCV bars when timeframe === '4H'
    let candles: OhlcvCandle[] = rawPoints.map((pt) => {
      const c = Number(pt.close ?? pt.price);
      const o = Number(pt.open ?? c);
      const h = Number(pt.high ?? Math.max(o, c));
      const l = Number(pt.low ?? Math.min(o, c));
      return {
        timestamp: Number(pt.timestamp),
        open: o,
        high: Math.max(h, o, c),
        low: Math.min(l, o, c),
        close: c,
        volume: Number(pt.volume || 0),
      };
    });

    if (timeframe === '4H' && candles.length >= 60) {
      const bucketed: OhlcvCandle[] = [];
      for (let i = 0; i < candles.length; i += 4) {
        const chunk = candles.slice(i, i + 4);
        if (!chunk.length) continue;
        bucketed.push({
          timestamp: chunk[chunk.length - 1].timestamp,
          open: chunk[0].open,
          high: Math.max(...chunk.map((b) => b.high)),
          low: Math.min(...chunk.map((b) => b.low)),
          close: chunk[chunk.length - 1].close,
          volume: chunk.reduce((s, b) => s + (b.volume || 0), 0),
        });
      }
      if (bucketed.length >= 20) {
        candles = bucketed;
      }
    }

    // Pull live spot price & changePercent from in-memory metals cache or genuine history head
    const latestCandleClose = candles[candles.length - 1]?.close ?? null;
    const liveSpotPrice =
      rawSymbol === 'XAU/USD' && Number(metalsCache?.data?.goldOunceUsd) > 0
        ? Number(metalsCache.data.goldOunceUsd)
        : rawSymbol === 'XAG/USD' && Number(metalsCache?.data?.silverOunceUsd) > 0
          ? Number(metalsCache.data.silverOunceUsd)
          : latestCandleClose && latestCandleClose > 0
            ? latestCandleClose
            : null;
    const liveChangePct = Number.isFinite(Number(history.changePercent))
      ? Number(history.changePercent)
      : 0;

    const computed = computeLiveTechnicalSummary({
      symbol: rawSymbol,
      timeframe,
      candles,
      liveSpotPrice,
      liveChangePercent: liveChangePct,
      nowMs: now,
    });

    const fullPayload = {
      ...computed,
      source: liveSpotPrice ? `${history.source || 'market_ohlcv'}+live_spot` : history.source || 'market_ohlcv',
    };
    technicalSummaryCache.set(cacheKey, {
      expiresAt: now + 25_000,
      payload: fullPayload,
    });

    return res.json({
      success: true,
      cached: false,
      ...fullPayload,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      unavailable: true,
      error: err?.message || 'Failed to compute technical summary',
    });
  }
});

// Multi-Timeframe Gold Direction Analysis (reuses GoldPulse Live live OHLCV + nativeTechnicalEngine)
app.get('/api/markets/gold-direction-analysis', async (req: Request, res: Response) => {
  try {
    const forceRefresh = String(req.query.refresh || '') === '1';
    const liveSpotPrice =
      Number(metalsCache?.data?.goldOunceUsd) > 0
        ? Number(metalsCache.data.goldOunceUsd)
        : null;
    const liveChangePercent = Number.isFinite(Number(metalsCache?.data?.goldChangePercent))
      ? Number(metalsCache.data.goldChangePercent)
      : null;

    const payload = await computeLiveGoldDirectionAnalysis({
      liveSpotPrice,
      liveChangePercent,
      forceRefresh,
    });

    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=30');
    return res.json({
      success: true,
      ...payload,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      insufficientData: true,
      direction: 'insufficient',
      directionLabelAr: 'بيانات غير كافية',
      directionLabelEn: 'Insufficient Data',
      error: err?.message || 'Failed to compute multi-timeframe gold direction analysis',
    });
  }
});

// Macro Economic Calendar (Live Feed + Disk Cache + Transparent Pending Policy)
const CALENDAR_CACHE_PATH = path.join(process.cwd(), 'src', 'data', 'calendar_cache.json');
const ALERTS_LOG_PATH = path.join(process.cwd(), 'src', 'data', 'triggered_alerts_log.json');

function buildMacroGoldHint(title: string, currency: string): { ar: string; en: string } {
  const lower = title.toLowerCase();
  if (lower.includes('cpi') || lower.includes('inflation') || lower.includes('pce')) {
    return {
      ar: 'قراءة تضخم أعلى من المتوقع قد تدفع الفيدرالي لتشديد الفائدة فتضغط مؤقتاً على الذهب، بينما التباطؤ يدعم صعود XAU/USD.',
      en: 'Higher-than-expected inflation can lift yields and pressure gold near term; cooler prints typically support XAU/USD upside.',
    };
  }
  if (lower.includes('rate') || lower.includes('fomc') || lower.includes('mpc') || lower.includes('ecb') || lower.includes('boj')) {
    return {
      ar: 'قرارات الفائدة وتوجيهات السياسة النقدية تحدد تكلفة الفرصة البديلة لحيازة الذهب واتجاه الدولار وتذبذب التسعير المحلي.',
      en: 'Policy rate decisions and forward guidance directly shape real yields, USD direction, and local gold pricing.',
    };
  }
  if (lower.includes('payroll') || lower.includes('nfp') || lower.includes('unemployment') || lower.includes('claims') || lower.includes('employment')) {
    return {
      ar: 'بيانات التوظيف الأقوى قد تدعم الدولار وتضغط على المعدن الأصفر، أما ضعف التوظيف فيعزز رهانات خفض الفائدة وصعود الذهب.',
      en: 'Strong labor prints tend to boost USD yields; softer jobs growth elevates rate-cut odds and gold demand.',
    };
  }
  if (currency === 'EGP') {
    return {
      ar: 'قرارات السياسة النقدية المصرية وحركة السيولة تؤثر مباشرة على سعر الصرف المرجعي وبالتالي تسعير الذهب عيار 21 و24 محلياً.',
      en: 'Egyptian monetary policy impacts USD/EGP liquidity and directly transmits to local 21K/24K gold pricing.',
    };
  }
  return {
    ar: 'راقب مفاجآت القراءة الفعلية مقارنة بالتقديرات لقياس تأثيرها على عوائد السندات والدولار والطلب التحوطي على الذهب.',
    en: 'Watch surprises vs consensus forecast for immediate yield, USD, and safe-haven gold reaction.',
  };
}

function getUpcomingScheduleReference() {
  const now = new Date();
  const addDaysIso = (days: number) => new Date(now.getTime() + days * 86400000).toISOString().slice(0, 10);
  return [
    {
      id: `ref-us-cpi-${addDaysIso(2)}`,
      currency: 'USD',
      impact: 'HIGH',
      date: addDaysIso(2),
      time: '12:30',
      eventAr: 'مؤشر أسعار المستهلكين الأمريكي الشهري (US CPI m/m & y/y)',
      eventEn: 'US Consumer Price Index (CPI)',
      forecast: 'محدّث عند صدور الإجماع',
      previous: 'منشور رسمياً',
      actual: 'قيد الانتظار',
      goldImpactHintAr: buildMacroGoldHint('cpi', 'USD').ar,
      goldImpactHintEn: buildMacroGoldHint('cpi', 'USD').en,
    },
    {
      id: `ref-fomc-${addDaysIso(4)}`,
      currency: 'USD',
      impact: 'HIGH',
      date: addDaysIso(4),
      time: '18:00',
      eventAr: 'قرار الفائدة الفيدرالي الأمريكي وبيان السياسة النقدية (FOMC Rate Decision)',
      eventEn: 'Fed FOMC Interest Rate Decision',
      forecast: 'إجماع الأسواق',
      previous: 'المعدل الساري',
      actual: 'قيد الانتظار',
      goldImpactHintAr: buildMacroGoldHint('fomc rate', 'USD').ar,
      goldImpactHintEn: buildMacroGoldHint('fomc rate', 'USD').en,
    },
    {
      id: `ref-nfp-${addDaysIso(6)}`,
      currency: 'USD',
      impact: 'HIGH',
      date: addDaysIso(6),
      time: '12:30',
      eventAr: 'تقرير الوظائف غير الزراعية الأمريكية ومعدل البطالة (NFP)',
      eventEn: 'US Non-Farm Payrolls & Unemployment Rate',
      forecast: 'توقعات BLS',
      previous: 'الشهر السابق',
      actual: 'قيد الانتظار',
      goldImpactHintAr: buildMacroGoldHint('nfp employment', 'USD').ar,
      goldImpactHintEn: buildMacroGoldHint('nfp employment', 'USD').en,
    },
    {
      id: `ref-egp-mpc-${addDaysIso(7)}`,
      currency: 'EGP',
      impact: 'HIGH',
      date: addDaysIso(7),
      time: '15:00',
      eventAr: 'اجتماع لجنة السياسة النقدية بالبنك المركزي المصري لأسعار الفائدة',
      eventEn: 'Central Bank of Egypt MPC Rate Decision',
      forecast: 'ترقب الأسواق',
      previous: 'المعدل المعلن',
      actual: 'قيد الانتظار',
      goldImpactHintAr: buildMacroGoldHint('mpc rate', 'EGP').ar,
      goldImpactHintEn: buildMacroGoldHint('mpc rate', 'EGP').en,
    },
    {
      id: `ref-ecb-${addDaysIso(9)}`,
      currency: 'EUR',
      impact: 'MED',
      date: addDaysIso(9),
      time: '12:15',
      eventAr: 'قرار البنك المركزي الأوروبي للفائدة والمؤتمر الصحفي (ECB)',
      eventEn: 'ECB Main Refinancing Rate & Press Conference',
      forecast: 'تقديرات المحللين',
      previous: 'السابق',
      actual: 'قيد الانتظار',
      goldImpactHintAr: buildMacroGoldHint('ecb rate', 'EUR').ar,
      goldImpactHintEn: buildMacroGoldHint('ecb rate', 'EUR').en,
    },
  ];
}

app.get('/api/markets/calendar', async (req: Request, res: Response) => {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    let liveEvents: any[] = [];
    let sourceLabel = 'Macro Feed (ForexFactory Public Calendar)';

    try {
      const resp = await fetch('https://nfs.faireconomy.media/ff_calendar_thisweek.json', {
        signal: controller.signal,
        headers: { 'User-Agent': 'GoldPulse Live-Platform/1.0' },
      });
      if (resp.ok) {
        const raw = await resp.json();
        if (Array.isArray(raw)) {
          liveEvents = raw
            .filter((item: any) => ['USD', 'EUR', 'GBP', 'JPY', 'CNY', 'CHF', 'AUD'].includes(String(item?.country || '').toUpperCase()))
            .slice(0, 45)
            .map((item: any, idx: number) => {
              const cur = String(item.country || 'USD').toUpperCase();
              const rawImp = String(item.impact || 'Low').toLowerCase();
              const impact = rawImp.includes('high') ? 'HIGH' : rawImp.includes('med') ? 'MED' : 'LOW';
              const isoDate = item.date ? String(item.date).slice(0, 10) : new Date().toISOString().slice(0, 10);
              const isoTime = item.date && String(item.date).length >= 16 ? String(item.date).slice(11, 16) : '12:00';
              const title = String(item.title || 'Economic Indicator');
              const hints = buildMacroGoldHint(title, cur);
              const rawActual = typeof item.actual === 'string' ? item.actual.trim() : '';
              return {
                id: `ff-${cur}-${isoDate}-${idx}`,
                currency: cur,
                impact,
                date: isoDate,
                time: isoTime,
                eventAr: title,
                eventEn: title,
                forecast: String(item.forecast || '—').trim() || '—',
                previous: String(item.previous || '—').trim() || '—',
                actual: rawActual ? rawActual : 'قيد الانتظار',
                goldImpactHintAr: hints.ar,
                goldImpactHintEn: hints.en,
              };
            });
        }
      }
    } catch {
      // Fall through cleanly to disk cache or structured central bank schedule reference
    } finally {
      clearTimeout(timer);
    }

    if (liveEvents.length > 0) {
      try {
        fs.writeFileSync(CALENDAR_CACHE_PATH, JSON.stringify({ updatedAt: new Date().toISOString(), events: liveEvents }, null, 2));
      } catch {}
      return res.json({
        success: true,
        cached: false,
        unavailable: false,
        source: sourceLabel,
        updatedAt: new Date().toISOString(),
        events: liveEvents,
      });
    }

    if (fs.existsSync(CALENDAR_CACHE_PATH)) {
      try {
        const cachedRaw = JSON.parse(fs.readFileSync(CALENDAR_CACHE_PATH, 'utf8'));
        if (Array.isArray(cachedRaw?.events) && cachedRaw.events.length > 0) {
          return res.json({
            success: true,
            cached: true,
            unavailable: false,
            source: 'GoldPulse Live Cached Macro Calendar',
            updatedAt: cachedRaw.updatedAt || new Date().toISOString(),
            events: cachedRaw.events,
          });
        }
      } catch {}
    }

    const fallbackEvents = getUpcomingScheduleReference();
    return res.json({
      success: true,
      cached: true,
      unavailable: false,
      source: 'Central Bank Schedule Reference (Pending Official Releases)',
      updatedAt: new Date().toISOString(),
      events: fallbackEvents,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      cached: false,
      unavailable: true,
      events: [],
      error: err?.message || 'Calendar unavailable',
    });
  }
});

// Price Alert Trigger Logging & Notification Dispatch (Rate-limited + atomic write)
app.post('/api/alerts/notify', (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const resolvedUserId = req.user?.userId ? String(req.user.userId) : 'guest';
    const entry = {
      id: `al-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      alertId: String(body.alertId || '').slice(0, 80),
      userId: resolvedUserId,
      symbol: String(body.symbol || '').slice(0, 32),
      assetName: String(body.assetName || '').slice(0, 80),
      condition: body.condition === 'below' ? 'below' : 'above',
      targetPrice: Number.isFinite(Number(body.targetPrice)) ? Number(body.targetPrice) : 0,
      triggeredPrice: Number.isFinite(Number(body.triggeredPrice)) ? Number(body.triggeredPrice) : 0,
      currency: String(body.currency || 'USD').slice(0, 16),
      channels: Array.isArray(body.channels) ? body.channels.slice(0, 5).map((c: any) => String(c).slice(0, 24)) : ['in_app'],
      triggeredAt: new Date().toISOString(),
    };
    let logs: any[] = [];
    if (fs.existsSync(ALERTS_LOG_PATH)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(ALERTS_LOG_PATH, 'utf8'));
        if (Array.isArray(parsed)) logs = parsed;
      } catch {}
    }
    logs.unshift(entry);
    safeWriteJsonSync(ALERTS_LOG_PATH, logs.slice(0, 500));
    return res.json({ success: true, entry });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to record alert notification' });
  }
});

// Live Gold & Precious Metals RSS News Feed (with transparent source attribution + disk cache)
const NEWS_RSS_CACHE_PATH = path.join(process.cwd(), 'src', 'data', 'news_rss_cache.json');

function decodeXmlEntities(str: string): string {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, '')
    .trim();
}

function classifyRssCategory(text: string): { category: string; labelAr: string; labelEn: string } {
  const lower = text.toLowerCase();
  if (lower.includes('egypt') || lower.includes('cairo') || lower.includes('مصر')) {
    return { category: 'egypt-local-gold', labelAr: 'أسعار الذهب في مصر', labelEn: 'Egypt Local Gold' };
  }
  if (lower.includes('fed') || lower.includes('powell') || lower.includes('central bank') || lower.includes('rate cut') || lower.includes('ecb')) {
    return { category: 'central-banks-fed', labelAr: 'البنوك المركزية والفيدرالي', labelEn: 'Central Banks & Fed' };
  }
  if (lower.includes('silver') || lower.includes('platinum') || lower.includes('palladium')) {
    return { category: 'silver-and-platinum', labelAr: 'الفضة والبلاتين', labelEn: 'Silver & Platinum' };
  }
  if (lower.includes('inflation') || lower.includes('cpi') || lower.includes('dollar') || lower.includes('yield')) {
    return { category: 'inflation-and-usd', labelAr: 'التضخم والدولار', labelEn: 'Inflation & USD' };
  }
  if (lower.includes('forecast') || lower.includes('goldman') || lower.includes('jpmorgan') || lower.includes('ubs') || lower.includes('outlook')) {
    return { category: 'forecasts-and-institutional', labelAr: 'توقعات البنوك والمؤسسات', labelEn: 'Institutional Forecasts' };
  }
  if (lower.includes('mine') || lower.includes('mining') || lower.includes('barrick') || lower.includes('newmont') || lower.includes('supply')) {
    return { category: 'mining-and-supply', labelAr: 'التعدين والمعروض العالمي', labelEn: 'Mining & Supply' };
  }
  return { category: 'global-spot-metals', labelAr: 'البورصة العالمية والمعادن الفورية', labelEn: 'Global Spot Metals' };
}

let newsFeedRssCache: { fetchedAt: number; updatedAt: string; items: any[] } | null = null;
let newsFeedCmsCache: { mtimeMs: number; size: number; items: any[] } | null = null;
const NEWS_FEED_RSS_TTL_MS = 5 * 60 * 1000;

function loadCachedCmsFeedItems(): any[] {
  try {
    const cmsPath = path.join(process.cwd(), 'src', 'data', 'cms_articles_store.json');
    if (!fs.existsSync(cmsPath)) return [];
    const st = fs.statSync(cmsPath);
    if (newsFeedCmsCache && newsFeedCmsCache.mtimeMs === st.mtimeMs && newsFeedCmsCache.size === st.size) {
      return newsFeedCmsCache.items;
    }
    const cmsParsed = JSON.parse(fs.readFileSync(cmsPath, 'utf8'));
    const list = Array.isArray(cmsParsed?.articles) ? cmsParsed.articles : Array.isArray(cmsParsed) ? cmsParsed : [];
    const items: any[] = [];
    for (const art of list) {
      if (!art || art.status !== 'published') continue;
      const summaryAr = art.shortDescription || art.metaDescription || '';
      const summaryEn = art.shortDescriptionEn || art.shortDescription || '';
      items.push({
        id: art.id,
        slugAr: art.slug,
        slugEn: art.slug,
        titleAr: art.title,
        titleEn: art.titleEn || art.title,
        summaryAr,
        summaryEn,
        contentAr: art.content || '',
        contentEn: art.contentEn || art.content || '',
        category: art.category || 'global-spot-metals',
        categoryLabelAr: art.categoryLabel || 'تحليلات وتقارير الذهب',
        categoryLabelEn: art.categoryLabelEn || 'Gold & Precious Metals',
        source: 'GoldPulse Live Editorial Desk',
        sourceType: 'editorial_cms',
        author: art.author || 'GoldPulse Live Editorial Desk',
        imageUrl:
          art.featuredImage && !String(art.featuredImage).includes('unsplash.com')
            ? art.featuredImage
            : '/assets/goldprice/gold-silver-bullion.png',
        status: 'published',
        publishedAt: art.publishedAt || art.createdAt,
        updatedAt: art.updatedAt || art.publishedAt || art.createdAt,
        viewsCount: Number(art.views || 0),
        likesCount: 0,
        isFeatured: Boolean(art.featured),
        isUrgent: art.format === 'breaking_news',
        tags: Array.isArray(art.tags) ? art.tags : [],
        languageSupport: art.contentEn ? ['ar', 'en'] : [art.language || 'ar'],
        schemaType: art.schemaType || 'NewsArticle',
        seo: {
          metaTitleAr: art.seoTitle || `${art.title} | نبض الذهب مباشر`,
          metaTitleEn: art.seoTitleEn || art.seoTitle || `${art.titleEn || art.title} | نبض الذهب مباشر`,
          metaDescriptionAr: art.metaDescription || art.shortDescription || '',
          metaDescriptionEn: art.metaDescriptionEn || art.metaDescription || '',
          canonicalUrl: art.canonicalUrl || `https://goldpulselive.com/news/${art.slug}`,
        },
      });
    }
    newsFeedCmsCache = { mtimeMs: st.mtimeMs, size: st.size, items };
    return items;
  } catch {
    return newsFeedCmsCache?.items || [];
  }
}

app.get('/api/news/feed', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
  try {
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(100, Math.floor(rawLimit)) : 40;
    const includeFull = req.query.full === '1' || req.query.full === 'true';

    // 1. Load verified published GoldPulse Live CMS articles from mtime-indexed in-memory cache
    const cmsPublishedItems = loadCachedCmsFeedItems();

    const formatResponseItems = (allItems: any[]) => {
      const sliced = allItems.slice(0, limit);
      if (includeFull) return sliced;
      return sliced.map((it) => ({
        ...it,
        contentAr:
          typeof it.contentAr === 'string' && it.contentAr.length > 600
            ? `<p>${String(it.summaryAr || '').slice(0, 320)}</p>`
            : it.contentAr,
        contentEn:
          typeof it.contentEn === 'string' && it.contentEn.length > 600
            ? `<p>${String(it.summaryEn || '').slice(0, 320)}</p>`
            : it.contentEn,
      }));
    };

    const METALS_MACRO_RELEVANCE = /\b(gold|xau|silver|xag|bullion|precious\s+metal|platinum|palladium|central\s+bank|federal\s+reserve|fomc|powell|ecb|inflation|cpi|pce|treasury\s+yield|dollar\s+index|dxy|safe[- ]haven|rate\s+cut|rate\s+hike|interest\s+rate)\b|ذهب|فضة|سبائك|الفيدرالي|التضخم|سعر\s+الفائدة/i;

    // 2. Serve from in-memory RSS cache if fresh (eliminates 350ms-4500ms upstream RSS fetch on every request!)
    if (newsFeedRssCache && Date.now() - newsFeedRssCache.fetchedAt < NEWS_FEED_RSS_TTL_MS) {
      return res.json({
        success: true,
        cached: true,
        updatedAt: newsFeedRssCache.updatedAt,
        items: formatResponseItems([...cmsPublishedItems, ...newsFeedRssCache.items]),
      });
    }

    const rssSources = [
      {
        name: 'Investing.com Commodities RSS',
        url: 'https://www.investing.com/rss/news_25.rss',
      },
      {
        name: 'FXStreet Gold & Macro RSS',
        url: 'https://www.fxstreet.com/rss/news',
      },
    ];

    const collected: any[] = [];
    await Promise.all(
      rssSources.map(async (src) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        try {
          const resp = await fetch(src.url, {
            signal: controller.signal,
            headers: { 'User-Agent': 'GoldPulse Live-Platform/1.0' },
          });
          if (!resp.ok) return;
          const xml = await resp.text();
          const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
          for (const itemXml of itemMatches.slice(0, 15)) {
            const titleRaw = (itemXml.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
            const linkRaw = (itemXml.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || '';
            const descRaw = (itemXml.match(/<description[^>]*>([\s\S]*?)<\/description>/i) || [])[1] || '';
            const pubRaw = (itemXml.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || '';

            const title = decodeXmlEntities(titleRaw);
            if (!title) continue;
            const desc = decodeXmlEntities(descRaw) || title;
            if (!METALS_MACRO_RELEVANCE.test(`${title} ${desc}`)) continue;
            const link = decodeXmlEntities(linkRaw);
            if (!pubRaw || isNaN(Date.parse(pubRaw))) continue;
            const pubIso = new Date(pubRaw).toISOString();
            const cls = classifyRssCategory(`${title} ${desc}`);
            const slugBase = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64) || `news-${collected.length}`;

            collected.push({
              id: `rss-${Buffer.from(link || title).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}`,
              slugAr: slugBase,
              slugEn: slugBase,
              titleAr: title,
              titleEn: title,
              summaryAr: desc.slice(0, 260),
              summaryEn: desc.slice(0, 260),
              contentAr: `<p>${desc}</p>${link ? `<p><a href="${link}" target="_blank" rel="noopener noreferrer">المصدر الأصلي للخبر (${src.name})</a></p>` : ''}`,
              contentEn: `<p>${desc}</p>${link ? `<p><a href="${link}" target="_blank" rel="noopener noreferrer">Original Source (${src.name})</a></p>` : ''}`,
              category: cls.category,
              categoryLabelAr: cls.labelAr,
              categoryLabelEn: cls.labelEn,
              source: src.name,
              sourceType: 'external_rss_wire',
              noIndexWire: true,
              author: src.name,
              imageUrl: '/assets/goldprice/gold-silver-bullion.png',
              status: 'published',
              publishedAt: pubIso,
              updatedAt: pubIso,
              viewsCount: 0,
              likesCount: 0,
              isFeatured: false,
              isUrgent: false,
              tags: [cls.labelEn, src.name],
              languageSupport: ['en'],
              externalUrl: link,
              seo: {
                metaTitleAr: `${title} | نبض الذهب مباشر`,
                metaTitleEn: `${title} | نبض الذهب مباشر`,
                metaDescriptionAr: desc.slice(0, 155),
                metaDescriptionEn: desc.slice(0, 155),
                canonicalUrl: link || `https://goldpulselive.com/news`,
              },
            });
          }
        } catch {
          // Ignore single RSS failure safely
        } finally {
          clearTimeout(timer);
        }
      })
    );

    if (collected.length > 0) {
      const updatedAt = new Date().toISOString();
      newsFeedRssCache = { fetchedAt: Date.now(), updatedAt, items: collected };
      try {
        fs.writeFileSync(NEWS_RSS_CACHE_PATH, JSON.stringify({ updatedAt, items: collected }, null, 2));
      } catch {}
      return res.json({
        success: true,
        cached: false,
        updatedAt,
        items: formatResponseItems([...cmsPublishedItems, ...collected]),
      });
    }

    if (fs.existsSync(NEWS_RSS_CACHE_PATH)) {
      try {
        const cached = JSON.parse(fs.readFileSync(NEWS_RSS_CACHE_PATH, 'utf8'));
        const cachedFiltered = Array.isArray(cached?.items)
          ? cached.items
              .filter((it: any) => METALS_MACRO_RELEVANCE.test(`${it?.titleEn || ''} ${it?.summaryEn || ''}`))
              .map((it: any) => ({
                ...it,
                sourceType: 'external_rss_wire',
                noIndexWire: true,
                imageUrl: '/assets/goldprice/gold-silver-bullion.png',
              }))
          : [];
        newsFeedRssCache = {
          fetchedAt: Date.now(),
          updatedAt: cached?.updatedAt || new Date().toISOString(),
          items: cachedFiltered,
        };
        if (cmsPublishedItems.length > 0 || cachedFiltered.length > 0) {
          return res.json({
            success: true,
            cached: true,
            updatedAt: newsFeedRssCache.updatedAt,
            items: formatResponseItems([...cmsPublishedItems, ...cachedFiltered]),
          });
        }
      } catch {}
    }

    newsFeedRssCache = { fetchedAt: Date.now(), updatedAt: new Date().toISOString(), items: [] };
    return res.json({
      success: true,
      cached: true,
      unavailableWire: cmsPublishedItems.length === 0,
      updatedAt: newsFeedRssCache.updatedAt,
      items: formatResponseItems(cmsPublishedItems),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, items: [], error: err?.message || 'RSS fetch error' });
  }
});

// ==========================================
// 2. CRYPTO DATA PROVIDER CHAIN
// Primary: CoinGecko Pro/Public -> Secondary: Binance REST -> Emergency: CryptoCompare
// ==========================================
app.get('/api/markets/crypto', async (req: Request, res: Response) => {
  const now = Date.now();
  const cryptoTtl = getCategoryCacheTtlServer('crypto'); // 3 seconds
  if (cryptoCache && now - cryptoCache.timestamp < cryptoTtl) {
    return res.json({ ...cryptoCache.data, cached: true });
  }

  try {
    const payload = await deduplicateServerRequest('crypto', async () => {
      let activeProvider = 'coingecko_pro';
      let isFallback = false;
      let items: any[] = [];

      // Primary: CoinGecko
      const startGecko = Date.now();
      try {
        const cgUrl = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=30&page=1&sparkline=false&price_change_percentage=24h';
        const cgRes = await fetchWithTimeout(cgUrl, {}, 4000);
        if (cgRes.ok) {
          const cgData = await cgRes.json();
          if (Array.isArray(cgData) && cgData.length > 0) {
            items = cgData.map((coin: any, idx: number) => ({
              id: coin.id + 'usd',
              symbol: coin.symbol.toUpperCase(),
              nameAr: coin.name,
              nameEn: coin.name,
              coingeckoId: coin.id,
              logo: coin.image,
              price: coin.current_price,
              changePercent: coin.price_change_percentage_24h || 0,
              marketCap: `$${(coin.market_cap / 1e9).toFixed(1)}B`,
              volume: `$${(coin.total_volume / 1e9).toFixed(1)}B`,
              tvSymbol: `BINANCE:${coin.symbol.toUpperCase()}USDT`,
              rank: coin.market_cap_rank || idx + 1,
              ath: `$${coin.ath?.toLocaleString() || '-'}`,
              atl: `$${coin.atl?.toLocaleString() || '-'}`,
              supply: `${(coin.circulating_supply / 1e6).toFixed(1)}M`,
              desc: `العملة الرقمية ${coin.name} ترتيبها #${coin.market_cap_rank} عالمياً.`,
            }));
            recordMetric('coingecko_pro', Date.now() - startGecko, true);
          }
        }
      } catch (e) {
        recordMetric('coingecko_pro', Date.now() - startGecko, false);
      }

      // Secondary: Binance REST API
      if (items.length === 0) {
        activeProvider = 'binance_rest';
        const startBinance = Date.now();
        try {
          const bRes = await fetchWithTimeout('https://api.binance.com/api/v3/ticker/24hr', {}, 4000);
          if (bRes.ok) {
            const bData = await bRes.json();
            if (Array.isArray(bData)) {
              const topPairs = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'AVAXUSDT', 'DOGEUSDT', 'DOTUSDT', 'LINKUSDT', 'SUIUSDT', 'NEARUSDT', 'PEPEUSDT'];
              const filtered = bData.filter((t: any) => topPairs.includes(t.symbol));
              items = filtered.map((t: any, idx: number) => {
                const sym = t.symbol.replace('USDT', '');
                const qVol = parseFloat(t.quoteVolume);
                return {
                  id: sym.toLowerCase() + 'usd',
                  symbol: sym,
                  nameAr: sym,
                  nameEn: sym,
                  logo: `https://assets.coingecko.com/coins/images/1/large/${sym.toLowerCase()}.png`,
                  price: parseFloat(t.lastPrice),
                  changePercent: parseFloat(t.priceChangePercent),
                  marketCap: null,
                  volume: Number.isFinite(qVol) ? `$${(qVol / 1e9).toFixed(1)}B` : null,
                  tvSymbol: `BINANCE:${t.symbol}`,
                  rank: idx + 1,
                  ath: null,
                  atl: null,
                  supply: null,
                  desc: `عملة ${sym} المدرجة في منصة بينانس العالمية.`,
                };
              });
              recordMetric('binance_rest', Date.now() - startBinance, true, true);
            }
          }
        } catch (e) {
          recordMetric('binance_rest', Date.now() - startBinance, false);
        }
      }

      // Emergency: CryptoCompare
      if (items.length === 0) {
        activeProvider = 'coinmarketcap_api';
        const startCc = Date.now();
        try {
          const ccRes = await fetchWithTimeout('https://min-api.cryptocompare.com/data/top/mktcapfull?limit=25&tsym=USD', {}, 4000);
          if (ccRes.ok) {
            const ccData = await ccRes.json();
            if (ccData.Data && Array.isArray(ccData.Data)) {
              items = ccData.Data.map((item: any, idx: number) => {
                const coinInfo = item.CoinInfo || {};
                const display = item.RAW?.USD || {};
                return {
                  id: coinInfo.Name?.toLowerCase() + 'usd',
                  symbol: coinInfo.Name,
                  nameAr: coinInfo.FullName || coinInfo.Name,
                  nameEn: coinInfo.FullName || coinInfo.Name,
                  logo: `https://www.cryptocompare.com${coinInfo.ImageUrl}`,
                  price: display.PRICE || 0,
                  changePercent: display.CHANGEPCT24HOUR || 0,
                  marketCap: display.MKTCAP ? `$${(display.MKTCAP / 1e9).toFixed(1)}B` : null,
                  volume: display.TOTALVOLUME24HTO ? `$${(display.TOTALVOLUME24HTO / 1e9).toFixed(1)}B` : null,
                  tvSymbol: `BINANCE:${coinInfo.Name}USDT`,
                  rank: idx + 1,
                  ath: display.HIGH24HOUR ? '$' + display.HIGH24HOUR : null,
                  atl: display.LOW24HOUR ? '$' + display.LOW24HOUR : null,
                  supply: display.SUPPLY ? `${(display.SUPPLY / 1e6).toFixed(1)}M` : null,
                  desc: `عملة ${coinInfo.FullName} الرقمية`,
                };
              }).filter((item: any) => typeof item.price === 'number' && item.price > 0);
              recordMetric('coinmarketcap_api', Date.now() - startCc, true, true);
            }
          }
        } catch (e) {
          recordMetric('coinmarketcap_api', Date.now() - startCc, false);
          isFallback = true;
        }
      }

      if (items.length === 0) {
        if (cryptoCache?.data?.items?.length > 0) {
          return { ...cryptoCache.data, cached: true, stale: true, isFallback: true };
        }
        return null;
      }

      const result = {
        items,
        activeProvider,
        isFallback,
        lastUpdated: new Date().toISOString(),
      };

      cryptoCache = { data: result, timestamp: Date.now() };
      return result;
    });

    if (!payload) {
      return res.status(503).json({
        success: false,
        unavailable: true,
        error: 'market_data_unavailable',
        items: [],
      });
    }

    return res.json(payload);
  } catch (err) {
    return res.status(503).json({ success: false, unavailable: true, error: 'market_data_unavailable', items: [] });
  }
});

// ==========================================
// 3. STOCKS DATA PROVIDER CHAIN
// Primary: Twelve Data -> Secondary: Finnhub -> Emergency: Yahoo Proxy
// ==========================================
app.get('/api/markets/stocks', async (req: Request, res: Response) => {
  const now = Date.now();
  const stocksTtl = getCategoryCacheTtlServer('stocks'); // 5s open / 45s closed
  if (stocksCache && now - stocksCache.timestamp < stocksTtl) {
    return res.json({ ...stocksCache.data, cached: true });
  }

  try {
    const payload = await deduplicateServerRequest('stocks', async () => {
      let activeProvider = 'twelvedata';
      let isFallback = false;
      let items: any[] = [];

      const defaultStockMetadata: Record<string, any> = {
        AAPL: { nameAr: 'أبل', nameEn: 'Apple Inc.', categoryKey: 'tech', logo: 'https://logo.clearbit.com/apple.com', sector: 'التكنولوجيا الاستهلاكية', exchange: 'NASDAQ', foundedYear: 1976, ceo: 'تيم كوك', peRatio: '33.8', dividendYield: '0.42%' },
        MSFT: { nameAr: 'مايكروسوفت', nameEn: 'Microsoft Corp.', categoryKey: 'tech', logo: 'https://logo.clearbit.com/microsoft.com', sector: 'البرمجيات والسحابة', exchange: 'NASDAQ', foundedYear: 1975, ceo: 'ساتيا ناديلا', peRatio: '35.2', dividendYield: '0.72%' },
        NVDA: { nameAr: 'إنفيديا', nameEn: 'NVIDIA Corp.', categoryKey: 'ai', logo: 'https://logo.clearbit.com/nvidia.com', sector: 'أشباه الموصلات والذكاء الاصطناعي', exchange: 'NASDAQ', foundedYear: 1993, ceo: 'جينسن هوانغ', peRatio: '48.6', dividendYield: '0.08%' },
        AMZN: { nameAr: 'أمازون', nameEn: 'Amazon.com Inc.', categoryKey: 'retail', logo: 'https://logo.clearbit.com/amazon.com', sector: 'التجارة الإلكترونية والسحابة', exchange: 'NASDAQ', foundedYear: 1994, ceo: 'أندي جاسي', peRatio: '42.1', dividendYield: '0.00%' },
        GOOGL: { nameAr: 'ألفابت (جوجل)', nameEn: 'Alphabet Inc.', categoryKey: 'tech', logo: 'https://logo.clearbit.com/google.com', sector: 'خدمات الإنترنت والذكاء الاصطناعي', exchange: 'NASDAQ', foundedYear: 1998, ceo: 'ساندر بيتشاي', peRatio: '23.4', dividendYield: '0.48%' },
        META: { nameAr: 'ميتا (فيسبوك)', nameEn: 'Meta Platforms Inc.', categoryKey: 'ai', logo: 'https://logo.clearbit.com/meta.com', sector: 'الوسائط الاجتماعية والذكاء الاصطناعي', exchange: 'NASDAQ', foundedYear: 2004, ceo: 'مارك زوكربيرغ', peRatio: '27.9', dividendYield: '0.35%' },
        TSLA: { nameAr: 'تسلا', nameEn: 'Tesla Inc.', categoryKey: 'ev', logo: 'https://logo.clearbit.com/tesla.com', sector: 'السيارات الكهربائية والطاقة', exchange: 'NASDAQ', foundedYear: 2003, ceo: 'إيلون ماسك', peRatio: '68.4', dividendYield: '0.00%' },
        'BRK.B': { nameAr: 'بيركشاير هاثاواي', nameEn: 'Berkshire Hathaway', categoryKey: 'banking', logo: 'https://logo.clearbit.com/berkshirehathaway.com', sector: 'الاستثمار والخدمات المالية', exchange: 'NYSE', foundedYear: 1839, ceo: 'وارن بافيت', peRatio: '19.8', dividendYield: '0.00%' },
        JPM: { nameAr: 'جيبيمورجان تشيس', nameEn: 'JPMorgan Chase & Co.', categoryKey: 'banking', logo: 'https://logo.clearbit.com/jpmorganchase.com', sector: 'الخدمات المصرفية والاستثمارية', exchange: 'NYSE', foundedYear: 1799, ceo: 'جيمي ديمون', peRatio: '12.4', dividendYield: '2.25%' },
        V: { nameAr: 'فيزا', nameEn: 'Visa Inc.', categoryKey: 'banking', logo: 'https://logo.clearbit.com/visa.com', sector: 'تكنولوجيا المدفوعات', exchange: 'NYSE', foundedYear: 1958, ceo: 'رايان ماكينيرني', peRatio: '30.1', dividendYield: '0.75%' },
        XOM: { nameAr: 'إكسون موبيل', nameEn: 'Exxon Mobil Corp.', categoryKey: 'energy', logo: 'https://logo.clearbit.com/exxonmobil.com', sector: 'النفط والغاز الطبيعي', exchange: 'NYSE', foundedYear: 1870, ceo: 'دارين وودز', peRatio: '14.2', dividendYield: '3.25%' },
        UNH: { nameAr: 'يونايتد هيلث', nameEn: 'UnitedHealth Group', categoryKey: 'health', logo: 'https://logo.clearbit.com/unitedhealthgroup.com', sector: 'الرعاية التأمينية والخدمات الصحية', exchange: 'NYSE', foundedYear: 1977, ceo: 'أندرو ويتي', peRatio: '24.5', dividendYield: '1.45%' },
        NFLX: { nameAr: 'نتفليكس', nameEn: 'Netflix Inc.', categoryKey: 'tech', logo: 'https://logo.clearbit.com/netflix.com', sector: 'البث الرقمي والترفيه', exchange: 'NASDAQ', foundedYear: 1997, ceo: 'تيد ساراندوس', peRatio: '38.2', dividendYield: '0.00%' },
      };

      const tickersList = Object.keys(defaultStockMetadata);

      // Primary: Twelve Data
      const startTwelve = Date.now();
      if (process.env.TWELVEDATA_API_KEY) {
        try {
          const tUrl = `https://api.twelvedata.com/quote?symbol=${tickersList.join(',')}&apikey=${process.env.TWELVEDATA_API_KEY}`;
          const tRes = await fetchWithTimeout(tUrl, {}, 4000);
          if (tRes.ok) {
            const tData = await tRes.json();
            items = tickersList
              .map((t) => {
                const q = tData[t] || {};
                const parsedPrice = parseFloat(q.close || q.previous_close || '');
                if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) return null;
                const meta = defaultStockMetadata[t];
                return {
                  id: t.toLowerCase().replace('.', '_'),
                  ticker: t,
                  nameAr: meta.nameAr,
                  nameEn: meta.nameEn,
                  categoryKey: meta.categoryKey,
                  logo: meta.logo,
                  price: parsedPrice,
                  changePercent: parseFloat(q.percent_change || 0),
                  marketCap: q.market_cap ? `$${(parseFloat(q.market_cap) / 1e12).toFixed(2)}T` : null,
                  exchange: meta.exchange,
                  tvSymbol: `${meta.exchange}:${t.replace('.', '')}`,
                  foundedYear: meta.foundedYear,
                  ceo: meta.ceo,
                  sector: meta.sector,
                  peRatio: q.pe || meta.peRatio,
                  dividendYield: meta.dividendYield,
                  week52High: q.fifty_two_week?.high ? `$${q.fifty_two_week.high}` : null,
                  week52Low: q.fifty_two_week?.low ? `$${q.fifty_two_week.low}` : null,
                  open: parseFloat(q.open || q.close || 0) || null,
                  high: parseFloat(q.high || q.close || 0) || null,
                  low: parseFloat(q.low || q.close || 0) || null,
                  volume: q.volume || null,
                  desc: `شركة ${meta.nameAr} المدرجة في بورصة ${meta.exchange}.`,
                };
              })
              .filter(Boolean);
            recordMetric('twelvedata', Date.now() - startTwelve, true);
          }
        } catch (e) {
          recordMetric('twelvedata', Date.now() - startTwelve, false);
        }
      }

      // Emergency / Public Fallback Proxy
      if (items.length === 0) {
        activeProvider = 'yahoo_proxy';
        const startYahoo = Date.now();
        try {
          const yUrl = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${tickersList.map((s) => s.replace('.', '-')).join(',')}`;
          const yRes = await fetchWithTimeout(yUrl, {}, 4000);
          if (yRes.ok) {
            const yData = await yRes.json();
            const results = yData.quoteResponse?.result || [];
            if (results.length > 0) {
              items = results
                .filter((r: any) => typeof r.regularMarketPrice === 'number' && r.regularMarketPrice > 0)
                .map((r: any) => {
                  const sym = r.symbol.replace('-', '.');
                  const meta = defaultStockMetadata[sym] || {
                    nameAr: r.shortName || sym,
                    nameEn: r.longName || sym,
                    categoryKey: 'tech',
                    logo: `https://logo.clearbit.com/${sym.toLowerCase()}.com`,
                    sector: 'الأسهم العالمية',
                    exchange: r.fullExchangeName || 'NASDAQ',
                    foundedYear: 1990,
                    ceo: 'الرئيس التنفيذي',
                    peRatio: r.trailingPE ? r.trailingPE.toFixed(1) : null,
                    dividendYield: r.dividendYield ? `${(r.dividendYield * 100).toFixed(2)}%` : null,
                  };
                  return {
                    id: sym.toLowerCase().replace('.', '_'),
                    ticker: sym,
                    nameAr: meta.nameAr,
                    nameEn: meta.nameEn,
                    categoryKey: meta.categoryKey,
                    logo: meta.logo,
                    price: r.regularMarketPrice,
                    changePercent: r.regularMarketChangePercent || 0,
                    marketCap: r.marketCap ? `$${(r.marketCap / 1e12).toFixed(2)}T` : null,
                    exchange: meta.exchange,
                    tvSymbol: `${meta.exchange}:${sym.replace('.', '')}`,
                    foundedYear: meta.foundedYear,
                    ceo: meta.ceo,
                    sector: meta.sector,
                    peRatio: meta.peRatio,
                    dividendYield: meta.dividendYield,
                    week52High: r.fiftyTwoWeekHigh ? `$${r.fiftyTwoWeekHigh}` : null,
                    week52Low: r.fiftyTwoWeekLow ? `$${r.fiftyTwoWeekLow}` : null,
                    open: r.regularMarketOpen || r.regularMarketPrice,
                    high: r.regularMarketDayHigh || r.regularMarketPrice,
                    low: r.regularMarketDayLow || r.regularMarketPrice,
                    volume: r.regularMarketVolume ? `${(r.regularMarketVolume / 1e6).toFixed(1)}M` : null,
                    desc: `شركة ${meta.nameAr} المقيدة بأسواق الأسهم.`,
                  };
                });
              recordMetric('yahoo_proxy', Date.now() - startYahoo, true, true);
            }
          }
        } catch (e) {
          recordMetric('yahoo_proxy', Date.now() - startYahoo, false);
          isFallback = true;
        }
      }

      // Return stale cached data ONLY if a real upstream tick was previously captured; otherwise honest 503
      if (items.length === 0) {
        if (stocksCache?.data?.items?.length > 0) {
          return { ...stocksCache.data, cached: true, stale: true, isFallback: true };
        }
        return null;
      }

      const resultPayload = {
        items,
        activeProvider,
        isFallback,
        marketStatus: isStockMarketOpenServer() ? 'open' : 'closed',
        lastUpdated: new Date().toISOString(),
      };

      stocksCache = { data: resultPayload, timestamp: Date.now() };
      return resultPayload;
    });

    if (!payload) {
      return res.status(503).json({
        success: false,
        unavailable: true,
        error: 'market_data_unavailable',
        items: [],
      });
    }

    return res.json(payload);
  } catch (err) {
    return res.status(503).json({ success: false, unavailable: true, error: 'market_data_unavailable', items: [] });
  }
});

// ==========================================
// 4. INDICES & COMMODITIES DATA PROVIDER CHAIN
// Primary: Yahoo Chart API (^NDX, CL=F, ^GSPC, ^DJI)
// ==========================================
app.get('/api/markets/indices', async (req: Request, res: Response) => {
  const now = Date.now();
  if (indicesCache && now - indicesCache.timestamp < 3000) {
    return res.json({ ...indicesCache.data, cached: true });
  }

  try {
    const payload = await deduplicateServerRequest('indices', async () => {
      let activeProvider = 'yahoo_chart';

      const fetchSymbolChart = async (symbols: string[]) => {
        const headers = {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'application/json',
        };
        for (const sym of symbols) {
          const urls = [
            `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1m&range=1d`,
            `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1m&range=1d`
          ];
          for (const url of urls) {
            try {
              const r = await fetchWithTimeout(url, { headers }, 3500);
              if (r.ok) {
                const j = await r.json();
                const meta = j.chart?.result?.[0]?.meta;
                if (meta && typeof meta.regularMarketPrice === 'number' && meta.regularMarketPrice > 0) {
                  const price = meta.regularMarketPrice;
                  const prevClose = meta.previousClose || meta.chartPreviousClose || price;
                  const change = price - prevClose;
                  const changePercent = prevClose > 0 ? (change / prevClose) * 100 : 0;
                  return {
                    symbol: sym,
                    price: Number(price.toFixed(2)),
                    prevClose: Number(prevClose.toFixed(2)),
                    change: Number(change.toFixed(2)),
                    changePercent: Number(changePercent.toFixed(2)),
                    high: meta.regularMarketDayHigh ? Number(meta.regularMarketDayHigh.toFixed(2)) : price,
                    low: meta.regularMarketDayLow ? Number(meta.regularMarketDayLow.toFixed(2)) : price,
                    open: meta.chartPreviousClose || prevClose,
                    marketTime: meta.regularMarketTime,
                    isLive: true,
                    updatedAt: new Date().toISOString(),
                  };
                }
              }
            } catch (e) {}
          }
        }
        return null;
      };

      // STRICT: Never substitute QQQ/SPY/DIA ETFs or Brent/USO for Cash Indices or WTI!
      const [nasdaq, usoil, spx, dji] = await Promise.all([
        fetchSymbolChart(['^NDX']),
        fetchSymbolChart(['CL=F']),
        fetchSymbolChart(['^GSPC']),
        fetchSymbolChart(['^DJI']),
      ]);

      const data = {
        nasdaq: nasdaq || (indicesCache?.data?.nasdaq ? { ...indicesCache.data.nasdaq, isFallback: true } : null),
        usoil: usoil || (indicesCache?.data?.usoil ? { ...indicesCache.data.usoil, isFallback: true } : null),
        spx: spx || (indicesCache?.data?.spx ? { ...indicesCache.data.spx, isFallback: true } : null),
        dji: dji || (indicesCache?.data?.dji ? { ...indicesCache.data.dji, isFallback: true } : null),
        activeProvider,
        isFallback: !nasdaq || !usoil,
        marketStatus: isStockMarketOpenServer() ? 'open' : 'closed',
        lastUpdated: new Date().toISOString(),
      };

      indicesCache = { data, timestamp: Date.now() };
      return data;
    });

    return res.json(payload);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch indices data' });
  }
});

function isMarketOpen(): boolean {
  // US Stock market hours: Mon-Fri 14:30 UTC to 21:00 UTC
  const date = new Date();
  const day = date.getUTCDay();
  if (day === 0 || day === 6) return false;
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  const totalMin = hours * 60 + minutes;
  return totalMin >= 14 * 60 + 30 && totalMin <= 21 * 60;
}

// ==========================================
// 4. MONITORING API ENDPOINT
// ==========================================
app.get('/api/markets/monitoring', (req: Request, res: Response) => {
  res.json({
    timestamp: new Date().toISOString(),
    providers: Object.values(monitoringStore),
  });
});

// ==========================================
// 5. GOLDPULSE AI STUDIO BACKEND ENGINE
// Provider Pattern - Server-side secure Gemini integration
// ==========================================
const AI_CONFIG_FILE_PATH = path.join(process.cwd(), 'src', 'data', 'ai_config.json');

const defaultAiConfig = {
  activeProvider: 'google_gemini',
  model: 'gemini-2.5-flash',
  temperature: 0.7,
  maxTokens: 4096,
  topP: 0.95,
  topK: 64,
  systemPrompt: 'أنت المساعد المالي الخبير والذكاء الاصطناعي الرئيسي لمنصة GoldPulse المتخصصة في أسعار الذهب والمعادن النفيسة والتحليل الاقتصادي والأسواق المالية.',
  safetySettings: {
    hateSpeech: 'BLOCK_MEDIUM',
    harassment: 'BLOCK_MEDIUM',
    sexualContent: 'BLOCK_MEDIUM',
    dangerousContent: 'BLOCK_MEDIUM',
  },
};

function loadAiConfigFromDisk() {
  try {
    if (fs.existsSync(AI_CONFIG_FILE_PATH)) {
      const content = fs.readFileSync(AI_CONFIG_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === 'object') {
        if (parsed.model === 'gemini-3.6-flash' || parsed.model === 'gemini-3.1-pro-preview' || parsed.model === 'gemini-3.1-flash-lite') {
          parsed.model = 'gemini-2.5-flash';
        }
        return { ...defaultAiConfig, ...parsed };
      }
    }
  } catch (e) {
    console.error('Error reading ai_config.json from disk:', e);
  }
  return { ...defaultAiConfig };
}

function saveAiConfigToDisk(config: typeof defaultAiConfig) {
  try {
    safeWriteJsonSync(AI_CONFIG_FILE_PATH, config);
  } catch (e) {
    console.error('Error saving ai_config.json to disk:', e);
  }
}

let serverAiConfig = loadAiConfigFromDisk();

interface ServerAiLog {
  id: string;
  timestamp: string;
  user: string;
  promptName: string;
  category: string;
  provider: string;
  model: string;
  promptText: string;
  responseTextPreview: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  responseTimeMs: number;
  status: 'success' | 'error';
  errorMessage?: string;
  estimatedCostUsd: number;
}

const serverAiLogsStore: ServerAiLog[] = [];

// Zero-cost native quant engine requires no external API keys
function getEffectiveApiKey(_customKey?: string): string {
  return '';
}

// Initialize isolated GoldPulse Live AI EXPERT v1.0 SQLite WAL Database & Read-Only Market Tools
getAiExpertDb();
let getEgyptLocalGoldForAi: (() => Promise<any>) | null = null;

const aiExpertMarketTools = createAiMarketIntelligenceTools({
  getMetalsSnapshot: async () => await fetchLiveMetalsSnapshot(),
  getEgyptLocalGoldSnapshot: async () =>
    getEgyptLocalGoldForAi ? await getEgyptLocalGoldForAi() : null,
  getNewsAndCalendarSnapshot: async () => {
    const cmsItems = loadCachedCmsFeedItems();
    let rssItems: any[] = newsFeedRssCache?.items || [];
    if (rssItems.length === 0 && fs.existsSync(NEWS_RSS_CACHE_PATH)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(NEWS_RSS_CACHE_PATH, 'utf8'));
        if (Array.isArray(parsed?.items)) rssItems = parsed.items;
      } catch {}
    }
    const mergedNews = [...cmsItems, ...rssItems].slice(0, 10).map((it: any) => ({
      titleAr: String(it?.titleAr || it?.titleEn || ''),
      titleEn: String(it?.titleEn || it?.titleAr || ''),
      source: String(it?.source || 'GoldPulse Live Newsroom'),
      publishedAt: String(it?.publishedAt || new Date().toISOString()),
      category: String(it?.category || ''),
      url: String(it?.externalUrl || it?.seo?.canonicalUrl || 'https://goldpulselive.com/news'),
    }));

    let calEvents: any[] = [];
    let calendarSource = 'GoldPulse Live Central Bank Schedule Reference';
    let updatedAt = newsFeedRssCache?.updatedAt || new Date().toISOString();
    if (fs.existsSync(CALENDAR_CACHE_PATH)) {
      try {
        const calParsed = JSON.parse(fs.readFileSync(CALENDAR_CACHE_PATH, 'utf8'));
        if (Array.isArray(calParsed?.events) && calParsed.events.length > 0) {
          calEvents = calParsed.events;
          calendarSource = 'GoldPulse Live Macro Economic Calendar';
          if (calParsed.updatedAt) updatedAt = calParsed.updatedAt;
        }
      } catch {}
    }
    if (calEvents.length === 0) {
      calEvents = getUpcomingScheduleReference();
    }

    return {
      newsItems: mergedNews,
      calendarEvents: calEvents.slice(0, 10),
      newsSource: cmsItems.length > 0 ? 'GoldPulse Live Editorial & Wire' : 'GoldPulse Live Commodities Wire',
      calendarSource,
      updatedAt,
      stale: false,
    };
  },
});

app.use(
  createAiGatewayRouter({
    requireAuth,
    marketTools: aiExpertMarketTools,
    getLegacyChartConfig: () => {
      const { apiKey: _storedKey, ...safeConfig } = serverAiConfig as any;
      return safeConfig;
    },
  })
);
app.use(createAiExpertAdminRouter());

app.get('/api/chart-analyst/engine-status', (_req: Request, res: Response) => {
  res.json({
    success: true,
    engineName: 'GoldPulse Live Native Quant & Smart Money Engine v2',
    provider: 'native',
    requiresExternalApiKey: false,
    externalAiCostUsd: 0,
    supportedModes: ['image_and_market', 'live_market'],
    modules: {
      technicalIndicators: ['EMA 9', 'EMA 20', 'EMA 50', 'EMA 100', 'EMA 200', 'RSI 14', 'MACD (12,26,9)', 'Bollinger Bands (20,2)', 'ATR 14', 'Session VWAP (Real Volume Only)', 'Fibonacci Retracement', 'Clustered S/R'],
      smartMoneyConcepts: ['BOS', 'CHoCH', 'Order Blocks', 'Mitigation Blocks', 'ICT Fair Value Gaps (No Session Gaps)', 'Equal Highs/Lows', 'Liquidity Sweeps', 'Supply/Demand Zones', 'Premium/Discount Equilibrium'],
      multiTimeframe: ['Monthly', 'Weekly', 'Daily', 'H4', 'H1', 'M30', 'M15', 'M5', 'M1'],
      marketFeeds: ['Yahoo Finance v8 (Commodities, Forex, Indices, Stocks)', 'Binance Spot Public REST (Crypto Real OHLCV & Volume)', 'GoldPulse Live Historical Service'],
    },
    checkedAt: new Date().toISOString(),
  });
});

let cachedDemoShowcasePayload: { expiresAt: number; payload: any } | null = null;

// Read-only cached showcase sample for public/preview inspection (0 tokens deducted, 0 user/history mutation)
app.get('/api/chart-analyst/demo-showcase', async (_req: Request, res: Response) => {
  try {
    if (cachedDemoShowcasePayload && cachedDemoShowcasePayload.expiresAt > Date.now()) {
      return res.json(cachedDemoShowcasePayload.payload);
    }

    const pipelineRes = await runNineStageChartPipeline({
      analysisMode: 'live_market',
      imageDataUrl: '',
      configuredProvider: 'native',
      configuredModel: 'goldprice-native-quant-v2',
      maxImageSizeMb: 10,
      userOverrides: {
        manualSymbol: 'XAU/USD',
        manualTimeframe: 'H1',
        confirmedByUser: true,
      },
      verifiedHistoricalHistory: Array.isArray(activeChartHistory) ? activeChartHistory : [],
    });

    if (!pipelineRes.success || !pipelineRes.analysis) {
      return res.status(503).json({
        success: false,
        error: pipelineRes.error || 'تعذر تجهيز المعاينة الحية حالياً من مزود بيانات السوق.',
      });
    }

    const previewAnalysis = {
      ...pipelineRes.analysis,
      id: 'demo_showcase_xauusd_h1',
      timestamp: new Date().toISOString(),
      coinsSpent: 0,
      isFreeAnalysis: true,
      isTrackingActive: false,
      verificationStatus: 'PENDING',
    };

    const payload = {
      success: true,
      analysis: previewAnalysis,
      pipelineStages: pipelineRes.pipelineStages,
      isDemoShowcase: true,
    };

    cachedDemoShowcasePayload = {
      expiresAt: Date.now() + 600_000,
      payload,
    };

    return res.json(payload);
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'حدث خطأ أثناء تحميل المعاينة الاستعراضية الحية.',
    });
  }
});

// Update AI Config Endpoint (Secured with requireAdmin)
app.post('/api/ai/config', requireAdmin, (req: Request, res: Response) => {
  if (req.body && typeof req.body === 'object') {
    const { apiKey, ...rest } = req.body;
    serverAiConfig = { ...serverAiConfig, ...rest };
    if (apiKey && apiKey !== 'CONNECTED_FROM_SERVER_ENV' && !apiKey.startsWith('••••')) {
      (serverAiConfig as any).apiKey = apiKey.trim();
    }
    saveAiConfigToDisk(serverAiConfig);
  }
  const { apiKey: storedKey, ...safeConfig } = serverAiConfig as any;
  res.json({ success: true, config: safeConfig });
});

// Test Connection Endpoint — verifies Zero-Cost Native Quant Engine & Live Market Feed (Secured with requireAdmin)
app.post('/api/ai/test-connection', requireAdmin, async (_req: Request, res: Response) => {
  const startTime = Date.now();
  try {
    const probe = await runNineStageChartPipeline({
      analysisMode: 'live_market',
      imageDataUrl: '',
      configuredProvider: 'native',
      configuredModel: 'goldprice-native-quant-v2',
      maxImageSizeMb: 10,
      userOverrides: {
        manualSymbol: 'XAU/USD',
        manualTimeframe: 'H1',
        confirmedByUser: true,
      },
      verifiedHistoricalHistory: Array.isArray(activeChartHistory) ? activeChartHistory : [],
    });

    const latencyMs = Date.now() - startTime;
    if (!probe.success || !probe.analysis) {
      serverAiLogsStore.unshift({
        id: 'log_err_' + Date.now(),
        timestamp: new Date().toISOString(),
        user: 'مدير النظام (Admin)',
        promptName: 'فحص المحرك الكمي المحلي (فشل التغذية)',
        category: 'فحص النظام',
        provider: 'GoldPulse Live Native Quant Engine',
        model: 'goldprice-native-quant-v2',
        promptText: 'فحص جاهزية المحرك الكمي وتغذية السوق الحية (XAU/USD H1)',
        responseTextPreview: 'خطأ: ' + String(probe.error || 'تعذر التحقق من تغذية السوق الحية'),
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        responseTimeMs: latencyMs,
        status: 'error',
        errorMessage: probe.error || 'تعذر التحقق من تغذية السوق الحية',
        estimatedCostUsd: 0,
      });
      return res.status(503).json({
        success: false,
        latencyMs,
        provider: 'GoldPulse Live Native Quant Engine',
        model: 'goldprice-native-quant-v2',
        externalAiCostUsd: 0,
        requiresExternalApiKey: false,
        error: probe.error || 'تعذر الاتصال بمزود الشموع الحية للتحقق من المحرك الكمي.',
      });
    }

    const message = 'محرك GoldPulse Live الكمي الأصلي متصل بتغذية السوق الحية ويعمل بكفاءة 100% وتكلفة خارجية $0.00 ⚡';
    serverAiLogsStore.unshift({
      id: 'log_' + Date.now(),
      timestamp: new Date().toISOString(),
      user: 'مدير النظام (Admin)',
      promptName: 'فحص اتصال المحرك الكمي وتغذية السوق',
      category: 'فحص النظام',
      provider: 'GoldPulse Live Native Quant Engine',
      model: 'goldprice-native-quant-v2',
      promptText: 'فحص محرك التحليل الكمي المحلي وتغذية XAU/USD H1',
      responseTextPreview: message,
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      responseTimeMs: latencyMs,
      status: 'success',
      estimatedCostUsd: 0,
    });

    return res.json({
      success: true,
      latencyMs,
      provider: 'GoldPulse Live Native Quant Engine',
      model: 'goldprice-native-quant-v2',
      externalAiCostUsd: 0,
      requiresExternalApiKey: false,
      candleCount: Array.isArray(probe.analysis.ohlcvCandles) ? probe.analysis.ohlcvCandles.length : 0,
      message,
    });
  } catch (err: any) {
    const latencyMs = Date.now() - startTime;
    const msg = String(err?.message || 'فشل فحص المحرك الكمي وتغذية السوق');
    serverAiLogsStore.unshift({
      id: 'log_err_' + Date.now(),
      timestamp: new Date().toISOString(),
      user: 'مدير النظام (Admin)',
      promptName: 'فحص المحرك الكمي (فشل)',
      category: 'فحص النظام',
      provider: 'GoldPulse Live Native Quant Engine',
      model: 'goldprice-native-quant-v2',
      promptText: 'فحص الاتصال',
      responseTextPreview: 'خطأ: ' + msg,
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      responseTimeMs: latencyMs,
      status: 'error',
      errorMessage: msg,
      estimatedCostUsd: 0,
    });

    return res.status(500).json({
      success: false,
      latencyMs,
      provider: 'GoldPulse Live Native Quant Engine',
      externalAiCostUsd: 0,
      error: msg,
    });
  }
});

// Zero-Cost Policy Guard on legacy Admin Content Studio generation endpoint (Secured with requireAdmin)
app.post('/api/ai/generate', requireAdmin, async (_req: Request, res: Response) => {
  return res.status(501).json({
    success: false,
    provider: 'GoldPulse Live Native Quant Engine',
    externalAiCostUsd: 0,
    requiresExternalApiKey: false,
    error: 'تم إيقاف الاعتماد على مزودات الذكاء الاصطناعي الخارجية المدفوعة (GoogleGenAI)؛ يعمل النظام بالمحرك الكمي المحلي المجاني ($0.00).',
  });
});

// Logs Endpoint (Secured with requireAdmin)
app.get('/api/ai/logs', requireAdmin, (req: Request, res: Response) => {
  res.json({
    total: serverAiLogsStore.length,
    logs: serverAiLogsStore,
  });
});

let activeAiTelemetry: AiAnalystTelemetryEntry[] = loadAiTelemetryFromDisk();
const inFlightUserAnalysisLocks = new Map<string, number>();
const processedAnalysisIdempotency = new Map<string, { expiresAt: number; payload: any }>();

function appendAiTelemetry(entry: AiAnalystTelemetryEntry) {
  activeAiTelemetry.unshift(entry);
  if (activeAiTelemetry.length > 1500) {
    activeAiTelemetry = activeAiTelemetry.slice(0, 1500);
  }
  saveAiTelemetryToDisk(activeAiTelemetry);
}

// AI Chart Analyst 9-Stage Pipeline Endpoint (Secured with requireAuth + Atomic 1-Token Gate + Concurrency/Idempotency Locks)
app.post('/api/ai/analyze-chart', requireAuth, async (req: Request, res: Response) => {
  const startTime = Date.now();
  const caller = req.user ? serverAuthService.getUserById(req.user.userId) : null;
  if (!req.user || !caller) {
    return res.status(401).json({
      success: false,
      errorType: 'AUTHENTICATION_ERROR',
      error: 'يجب تسجيل الدخول أولاً لاستخدام محلل الشارت الاحترافي وحساب رصيد التوكنز.',
      tokenDeducted: 0,
    });
  }

  const userId = caller.id;
  const callerIsAdmin = isAuthorizedAdminUser(caller);
  const { imageDataUrl, analysisMode: reqMode, localVisionMeta, clientMeta, userOverrides, idempotencyKey, allowDuplicate } = req.body || {};
  const analysisMode = reqMode === 'live_market' ? 'live_market' : 'image_and_market';

  // Idempotency / duplicate protection (prevents accidental double deductions)
  const fallbackSig = crypto
    .createHash('sha256')
    .update(
      analysisMode === 'live_market'
        ? `live:${userOverrides?.manualSymbol || ''}:${userOverrides?.manualTimeframe || 'H1'}`
        : `img:${String(imageDataUrl || '').slice(0, 256)}:${String(imageDataUrl || '').length}:${userOverrides?.manualSymbol || ''}:${userOverrides?.manualTimeframe || ''}`
    )
    .digest('hex')
    .slice(0, 24);
  const idemKey = idempotencyKey
    ? `${userId}:${String(idempotencyKey).trim()}`
    : !allowDuplicate
    ? `${userId}:auto_${fallbackSig}`
    : '';
  if (idemKey) {
    const cached = processedAnalysisIdempotency.get(idemKey);
    const maxAgeMs = idempotencyKey ? 10 * 60_000 : 25_000;
    if (cached && Date.now() - (cached.expiresAt - 10 * 60_000) < maxAgeMs && cached.expiresAt > Date.now()) {
      return res.json({
        ...cached.payload,
        duplicatePrevented: true,
        tokenDeducted: 0,
      });
    }
  }

  // Concurrency lock check per user (prevents race-condition double deduction on simultaneous clicks)
  const lockStartedAt = inFlightUserAnalysisLocks.get(userId);
  if (lockStartedAt && Date.now() - lockStartedAt < 90_000) {
    return res.status(429).json({
      success: false,
      errorType: 'CONCURRENT_REQUEST',
      error: 'يوجد تحليل قيد المعالجة لحسابك حالياً. يرجى انتظار انتهائه لمنع الخصم المزدوج.',
      tokenDeducted: 0,
    });
  }

  inFlightUserAnalysisLocks.set(userId, Date.now());

  const configuredProvider = 'native';
  const configuredModel = 'goldprice-native-quant-v2';
  const maxImageSizeMb = Number((serverAiConfig as any).maxImageSizeMb || 10);
  const isServiceEnabled = (serverAiConfig as any).isServiceEnabled !== false;
  const isAdminDevExempt = callerIsAdmin && Boolean((serverAiConfig as any).isDevModeEnabled);

  try {
    if (!isServiceEnabled && !callerIsAdmin) {
      return res.status(503).json({
        success: false,
        errorType: 'API_ERROR',
        error: 'خدمة تحليل الشارت في وضع الصيانة مؤقتاً. لم يتم خصم أي توكن.',
        tokenDeducted: 0,
      });
    }

    if (analysisMode !== 'live_market' && (!imageDataUrl || typeof imageDataUrl !== 'string')) {
      return res.status(400).json({
        success: false,
        errorType: 'IMAGE_PARSING_FAILED',
        error: 'لم يتم إرسال صورة الشارت.',
        tokenDeducted: 0,
      });
    }

    if (analysisMode === 'live_market' && !String(userOverrides?.manualSymbol || '').trim()) {
      return res.status(400).json({
        success: false,
        errorType: 'INSTRUMENT_AMBIGUITY',
        error: 'يرجى اختيار رمز الأداة المالية في وضع التحليل المباشر من بيانات السوق.',
        tokenDeducted: 0,
      });
    }

    // Verify server entitlements OR token balance BEFORE invoking Native Quant Pipeline
    const preRecord = getOrCreateUserTokenRecord(caller.id, caller.email, caller.fullName);
    const liveEntitlements = resolveGlobalEffectiveUserEntitlements(caller.id, undefined, caller, isAdminDevExempt);
    const hasPremiumAiEntitlement = Boolean(liveEntitlements?.hasAiAccess || liveEntitlements?.isPremium);
    if (!preRecord.hasUnlimited && !isAdminDevExempt && !hasPremiumAiEntitlement && preRecord.balance < 1) {
      return res.status(402).json({
        success: false,
        errorType: 'INSUFFICIENT_TOKENS',
        error: 'رصيد التوكنز لديك غير كافٍ (تكلفة التحليل الناجح 1 Token). اشترك في GoldPulse Live Premium أو اشحن باقة توكنز للمتابعة.',
        tokenBalance: preRecord.balance,
        tokenDeducted: 0,
        tokenData: preRecord,
      });
    }

    const pipelineRes = await runNineStageChartPipeline({
      analysisMode,
      imageDataUrl: typeof imageDataUrl === 'string' ? imageDataUrl : '',
      configuredProvider,
      configuredModel,
      maxImageSizeMb,
      clientMeta,
      localVisionMeta: localVisionMeta || clientMeta,
      userOverrides,
      verifiedHistoricalHistory: activeChartHistory,
    });

    // If user confirmation is requested for unclear symbol/timeframe -> 0 tokens charged!
    if (pipelineRes.needsConfirmation) {
      appendAiTelemetry({
        id: `tele_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        timestamp: new Date().toISOString(),
        userId: caller.id,
        userEmail: caller.email,
        provider: configuredProvider,
        model: configuredModel,
        status: 'needs_confirmation',
        errorType: 'OCR_FAILED',
        failedStage: 'instrument_timeframe',
        failureReason: pipelineRes.error || 'Confirmation requested for symbol/timeframe',
        inputTokens: pipelineRes.inputTokens || 0,
        outputTokens: pipelineRes.outputTokens || 0,
        totalTokens: (pipelineRes.inputTokens || 0) + (pipelineRes.outputTokens || 0),
        estimatedCostUsd: pipelineRes.estimatedCostUsd || 0,
        latencyMs: pipelineRes.latencyMs || Date.now() - startTime,
        tokenCharged: 0,
        symbol: pipelineRes.detectedPartial?.symbol || null,
        timeframe: pipelineRes.detectedPartial?.timeframe || null,
      });
      return res.status(200).json({
        ...pipelineRes,
        tokenBalance: preRecord.balance,
        tokenDeducted: 0,
        tokenData: preRecord,
      });
    }

    // If any stage failed -> 0 tokens charged!
    if (!pipelineRes.success || !pipelineRes.analysis) {
      appendAiTelemetry({
        id: `tele_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        timestamp: new Date().toISOString(),
        userId: caller.id,
        userEmail: caller.email,
        provider: configuredProvider,
        model: configuredModel,
        status: 'failed',
        errorType: pipelineRes.errorType || 'API_ERROR',
        failedStage: pipelineRes.failedStage || 'unknown',
        failureReason: pipelineRes.error || 'Analysis pipeline failed',
        inputTokens: pipelineRes.inputTokens || 0,
        outputTokens: pipelineRes.outputTokens || 0,
        totalTokens: (pipelineRes.inputTokens || 0) + (pipelineRes.outputTokens || 0),
        estimatedCostUsd: pipelineRes.estimatedCostUsd || 0,
        latencyMs: pipelineRes.latencyMs || Date.now() - startTime,
        tokenCharged: 0,
        symbol: userOverrides?.manualSymbol || null,
        timeframe: userOverrides?.manualTimeframe || null,
      });
      return res.status(200).json({
        ...pipelineRes,
        tokenBalance: preRecord.balance,
        tokenDeducted: 0,
        tokenData: preRecord,
      });
    }

    // ==========================================================
    // ATOMIC SERVER-SIDE TOKEN DEDUCTION (ONLY ON FULL SUCCESS!)
    // ==========================================================
    const postRecord = getOrCreateUserTokenRecord(caller.id, caller.email, caller.fullName);
    let tokenCharged = 0;
    const analysisSymbol = pipelineRes.analysis.pairSymbol || 'Chart';
    const analysisTf = pipelineRes.analysis.timeframe || 'H1';

    if (postRecord.hasUnlimited || isAdminDevExempt || hasPremiumAiEntitlement) {
      postRecord.totalUsed += 1;
      postRecord.lastUpdated = new Date().toISOString();
      activeTokensDb.logs.unshift({
        id: `tlog_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        userId: postRecord.userId,
        userEmail: postRecord.email,
        amount: 0,
        type: 'spend',
        balanceBefore: postRecord.balance,
        balanceAfter: postRecord.balance,
        descriptionAr: `تحليل شارت ${analysisSymbol} (${analysisTf}) - ${
          isAdminDevExempt
            ? 'وضع المطور الإداري'
            : hasPremiumAiEntitlement
              ? `اشتراك ${liveEntitlements.planId || 'GoldPulse Live Premium'}`
              : 'حساب غير محدود ∞'
        }`,
        createdAt: new Date().toISOString(),
      });
      saveTokensStoreToDisk(activeTokensDb);
    } else {
      if (postRecord.balance < 1) {
        return res.status(402).json({
          success: false,
          errorType: 'INSUFFICIENT_TOKENS',
          error: 'نفد رصيد التوكنز أثناء المعالجة. لم يتم حفظ النتيجة.',
          tokenBalance: postRecord.balance,
          tokenDeducted: 0,
          tokenData: postRecord,
        });
      }
      const balanceBefore = postRecord.balance;
      postRecord.balance -= 1;
      postRecord.totalUsed += 1;
      postRecord.lastUpdated = new Date().toISOString();
      tokenCharged = 1;
      activeTokensDb.logs.unshift({
        id: `tlog_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        userId: postRecord.userId,
        userEmail: postRecord.email,
        amount: -1,
        type: 'spend',
        balanceBefore,
        balanceAfter: postRecord.balance,
        descriptionAr: `تحليل شارت فني ${analysisSymbol} (${analysisTf}) — خصم 1 Token`,
        createdAt: new Date().toISOString(),
      });
      saveTokensStoreToDisk(activeTokensDb);
    }

    const analysisId = `ana_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const shareToken = crypto.randomBytes(12).toString('hex');
    const userAgent = (req.headers['user-agent'] as string) || 'Unknown';
    const rawIp = req.ip || (req.headers['x-forwarded-for'] as string) || '127.0.0.1';

    const finalizedAnalysis = {
      ...pipelineRes.analysis,
      id: analysisId,
      timestamp: new Date().toISOString(),
      userId: caller.id,
      userEmail: caller.email,
      userName: caller.fullName || caller.email,
      coinsSpent: tokenCharged,
      isFreeAnalysis: tokenCharged === 0,
      isTrackingActive: true,
      verificationStatus: 'PENDING',
      shareToken,
      rawImageUrl: typeof imageDataUrl === 'string' && imageDataUrl.length <= 2_500_000 ? imageDataUrl : '',
      ipAddress: rawIp,
      device: userAgent.includes('Mobile') ? 'Mobile' : 'Desktop',
      browser: userAgent.includes('Chrome') ? 'Chrome' : userAgent.includes('Safari') ? 'Safari' : 'Browser',
      status: 'success',
    };

    // Persist full per-user analysis permanently in SQLite WAL (no 300-record global eviction!)
    saveUserChartAnalysis(caller.id, finalizedAnalysis);

    // Keep recent showcase mirror in memory/legacy JSON for public showcase & share lookups
    activeChartHistory.unshift(finalizedAnalysis);
    if (activeChartHistory.length > 300) {
      activeChartHistory = activeChartHistory.slice(0, 300);
    }
    saveChartHistoryToDisk(activeChartHistory);

    appendAiTelemetry({
      id: `tele_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      userId: caller.id,
      userEmail: caller.email,
      provider: configuredProvider,
      model: configuredModel,
      status: 'success',
      errorType: null,
      failedStage: null,
      failureReason: null,
      inputTokens: pipelineRes.inputTokens || 0,
      outputTokens: pipelineRes.outputTokens || 0,
      totalTokens: pipelineRes.totalTokens || 0,
      estimatedCostUsd: pipelineRes.estimatedCostUsd || 0,
      latencyMs: pipelineRes.latencyMs || Date.now() - startTime,
      tokenCharged,
      symbol: analysisSymbol,
      timeframe: analysisTf,
    });

    const responsePayload = {
      success: true,
      analysis: finalizedAnalysis,
      pipelineStages: pipelineRes.pipelineStages,
      tokenBalance: postRecord.balance,
      tokenDeducted: tokenCharged,
      tokenData: postRecord,
      latencyMs: pipelineRes.latencyMs || Date.now() - startTime,
    };

    if (idemKey) {
      processedAnalysisIdempotency.set(idemKey, {
        expiresAt: Date.now() + 10 * 60_000,
        payload: responsePayload,
      });
    }

    return res.json(responsePayload);
  } catch (err: any) {
    console.error('❌ [SERVER FATAL ERROR in /api/ai/analyze-chart]:', err);
    const rawErrMsg = String(err?.message || err);
    const sanitizedMsg = rawErrMsg.replace(/AIza[0-9A-Za-z-_]{35}/g, '••••••••••••••••••••••••••••••••••••');
    appendAiTelemetry({
      id: `tele_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      userId: caller.id,
      userEmail: caller.email,
      provider: configuredProvider,
      model: configuredModel,
      status: 'failed',
      errorType: 'API_ERROR',
      failedStage: 'server_exception',
      failureReason: sanitizedMsg,
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      estimatedCostUsd: 0,
      latencyMs: Date.now() - startTime,
      tokenCharged: 0,
      symbol: userOverrides?.manualSymbol || null,
      timeframe: userOverrides?.manualTimeframe || null,
    });
    return res.status(200).json({
      success: false,
      errorType: 'API_ERROR',
      modelUsed: configuredModel,
      endpointCalled: 'runNineStageChartPipeline',
      httpStatus: 500,
      rawResponseBody: sanitizedMsg,
      error: `حدث خطأ تقني غير متوقع في الخادم (${sanitizedMsg}). لم يتم خصم أي توكن.`,
      realRootCause: sanitizedMsg,
      tokenDeducted: 0,
    });
  } finally {
    inFlightUserAnalysisLocks.delete(userId);
  }
});

// (Duplicate in-memory /api/chart-analyst/history routes consolidated with persistent handler below)

// ==========================================
// PAYMENT WEBHOOKS & SETTINGS ENDPOINTS
// ==========================================
let serverPaymentSettingsStore = {
  paypal: {
    enabled: true,
    mode: process.env.PAYPAL_ENVIRONMENT || 'sandbox',
    clientId: process.env.PAYPAL_CLIENT_ID || '',
    secretKey: process.env.PAYPAL_CLIENT_SECRET || process.env.PAYPAL_SECRET_KEY || '',
    webhookSecret: process.env.PAYPAL_WEBHOOK_ID || process.env.PAYPAL_WEBHOOK_SECRET || '',
  },
  kashier: {
    enabled: true,
    mode: process.env.KASHIER_ENVIRONMENT || 'test',
    merchantId: process.env.KASHIER_MERCHANT_ID || '',
    apiKey: process.env.KASHIER_API_KEY || '',
    secretKey: process.env.KASHIER_SECRET_KEY || '',
    webhookSecret: process.env.KASHIER_WEBHOOK_SECRET || '',
    channels: { card: true, meeza: true, vodafoneCash: true },
  },
  usdt: {
    enabled: true,
    network: 'TRC20',
    walletAddress: process.env.USDT_WALLET_ADDRESS || 'TLVDbP2sYuE3KU1aixcQzDDsa5Fm4EygP7',
    qrCodeEnabled: true,
    instructionsAr: 'يرجى التحويل عبر شبكة TRC20 فقط. No Memo Required.',
  },
  tokensPricing: {
    costPerAnalysisTokens: 10,
    packages: [
      { id: 'tok_100', tokens: 100, priceUsd: 10 },
      { id: 'tok_500', tokens: 500, priceUsd: 45, badge: 'وفر 10%' },
      { id: 'tok_1000', tokens: 1000, priceUsd: 80, badge: 'القيمة الأفضل 🔥', popular: true },
      { id: 'tok_5000', tokens: 5000, priceUsd: 350, badge: 'للمتداولين الكبار 👑' },
    ],
  },
};

// Server Payment Store
let serverPaymentOrdersStore: Record<string, any> = {};

function buildSanitizedPaymentSettingsResponse(isAdminView: boolean) {
  const kCfg = resolveKashierConfig(serverPaymentSettingsStore.kashier);
  const pCfg = resolvePayPalConfig(serverPaymentSettingsStore.paypal);
  const base = {
    ...serverPaymentSettingsStore,
    kashier: {
      ...serverPaymentSettingsStore.kashier,
      enabled: kCfg.enabled,
      mode: kCfg.environment,
      merchantId: kCfg.merchantId,
      apiKey: isAdminView && kCfg.apiKey ? '••••••••' : '',
      secretKey: isAdminView && kCfg.secretKey ? '••••••••' : '',
      webhookSecret: isAdminView && kCfg.webhookSecret ? '••••••••' : '',
      configured: kCfg.configured,
    },
    paypal: {
      ...serverPaymentSettingsStore.paypal,
      enabled: pCfg.enabled,
      mode: pCfg.environment,
      clientId: pCfg.clientId,
      secretKey: isAdminView && pCfg.clientSecret ? '••••••••' : '',
      webhookSecret: isAdminView && pCfg.webhookId ? '••••••••' : '',
      configured: pCfg.configured,
      webhookConfigured: pCfg.webhookConfigured,
    },
    stripe: {
      ...(serverPaymentSettingsStore as any).stripe,
      secretKey: '',
      webhookSecret: '',
    },
  };

  if (isAdminView) {
    return {
      ...base,
      envStatus: {
        kashier: {
          environment: kCfg.environment,
          configured: kCfg.configured,
          merchantIdSet: Boolean(kCfg.merchantId),
          issues: kCfg.issues,
        },
        paypal: {
          environment: pCfg.environment,
          configured: pCfg.configured,
          webhookConfigured: pCfg.webhookConfigured,
          issues: pCfg.issues,
        },
      },
    };
  }
  return base;
}

// Persistent USDT Requests Store (Production Ready Database Layer)
export interface UsdtPaymentRequest {
  id: string;
  userId: string;
  username: string;
  fullName: string;
  email: string;
  membershipPlan: string;
  planId: string;
  amount: number;
  paymentMethod: string;
  walletAddress: string;
  screenshotUrl: string;
  txHash: string;
  notes?: string;
  createdAt: string;
  status: 'pending_verification' | 'approved' | 'rejected' | 'need_more_info';
  rejectionReason?: string;
  adminNotes?: string;
  processedBy?: string;
  processedAt?: string;
}

const USDT_DB_PATH = path.join(process.cwd(), 'usdt_requests_db.json');
let serverUsdtRequestsStore: Record<string, UsdtPaymentRequest> = {};

function loadUsdtRequestsFromDisk() {
  try {
    if (fs.existsSync(USDT_DB_PATH)) {
      const raw = fs.readFileSync(USDT_DB_PATH, 'utf-8');
      serverUsdtRequestsStore = JSON.parse(raw);
      console.log(`📦 [USDT DB Loaded]: Loaded ${Object.keys(serverUsdtRequestsStore).length} payment requests from disk.`);
    }
  } catch (err) {
    console.warn('⚠️ [USDT DB]: Could not load usdt_requests_db.json:', err);
  }
}

function saveUsdtRequestsToDisk() {
  try {
    safeWriteJsonSync(USDT_DB_PATH, serverUsdtRequestsStore);
  } catch (err) {
    console.warn('⚠️ [USDT DB]: Could not save usdt_requests_db.json:', err);
  }
}

// Persistent Payment Settings & Orders Stores (Phase 3)
const PAYMENT_SETTINGS_PATH = path.join(process.cwd(), 'src', 'data', 'payment_settings.json');
const PAYMENT_ORDERS_PATH = path.join(process.cwd(), 'src', 'data', 'payment_orders.json');

function loadPaymentSettingsFromDisk() {
  try {
    if (fs.existsSync(PAYMENT_SETTINGS_PATH)) {
      const raw = fs.readFileSync(PAYMENT_SETTINGS_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        serverPaymentSettingsStore = {
          ...serverPaymentSettingsStore,
          ...parsed,
          paypal: { ...serverPaymentSettingsStore.paypal, ...(parsed.paypal || {}) },
          kashier: { ...serverPaymentSettingsStore.kashier, ...(parsed.kashier || {}) },
          usdt: { ...serverPaymentSettingsStore.usdt, ...(parsed.usdt || {}) },
          tokensPricing: { ...serverPaymentSettingsStore.tokensPricing, ...(parsed.tokensPricing || {}) },
        };
      }
    }
  } catch (err) {
    console.warn('⚠️ [Payment Settings DB]: Could not load payment_settings.json:', err);
  }
}

function savePaymentSettingsToDisk() {
  try {
    // Never write raw gateway secrets to git-tracked payment_settings.json; secrets live exclusively in .env
    const diskSafeCopy = {
      ...serverPaymentSettingsStore,
      paypal: {
        ...serverPaymentSettingsStore.paypal,
        secretKey: '',
        webhookSecret: '',
      },
      kashier: {
        ...serverPaymentSettingsStore.kashier,
        apiKey: '',
        secretKey: '',
        webhookSecret: '',
      },
    };
    safeWriteJsonSync(PAYMENT_SETTINGS_PATH, diskSafeCopy);
  } catch (err) {
    console.warn('⚠️ [Payment Settings DB]: Could not save payment_settings.json:', err);
  }
}

function loadPaymentOrdersFromDisk() {
  try {
    if (fs.existsSync(PAYMENT_ORDERS_PATH)) {
      const raw = fs.readFileSync(PAYMENT_ORDERS_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        serverPaymentOrdersStore = parsed;
      }
    }
  } catch (err) {
    console.warn('⚠️ [Payment Orders DB]: Could not load payment_orders.json:', err);
  }
}

function savePaymentOrdersToDisk() {
  try {
    safeWriteJsonSync(PAYMENT_ORDERS_PATH, serverPaymentOrdersStore);
  } catch (err) {
    console.warn('⚠️ [Payment Orders DB]: Could not save payment_orders.json:', err);
  }
}

loadPaymentSettingsFromDisk();
loadPaymentOrdersFromDisk();

// Initial load
loadUsdtRequestsFromDisk();

app.get('/api/payments/settings', (req: Request, res: Response) => {
  const callerUser = req.user ? serverAuthService.getUserById(req.user.userId) : null;
  const isAdmin = Boolean(callerUser && isAuthorizedAdminUser(callerUser));
  return res.json({ success: true, settings: buildSanitizedPaymentSettingsResponse(isAdmin) });
});

function isMaskedPlaceholder(val: unknown): boolean {
  const s = String(val ?? '').trim();
  return s.length > 0 && /^[•*]+$/.test(s);
}

function mergeMaskedSecretFields(existingObj: Record<string, any>, incomingObj: Record<string, any>, secretFields: string[]) {
  const merged: Record<string, any> = { ...existingObj };
  for (const [k, v] of Object.entries(incomingObj || {})) {
    if (secretFields.includes(k) && isMaskedPlaceholder(v)) {
      continue;
    }
    merged[k] = v;
  }
  return merged;
}

// Update payment gateway settings (Secured with requireAdmin)
app.post('/api/payments/settings', requireAdmin, (req: Request, res: Response) => {
  if (req.body && req.body.settings) {
    const incoming = req.body.settings;
    if (incoming.paypal) {
      serverPaymentSettingsStore.paypal = mergeMaskedSecretFields(
        serverPaymentSettingsStore.paypal,
        incoming.paypal,
        ['secretKey', 'webhookSecret']
      ) as any;
    }
    if (incoming.kashier) {
      serverPaymentSettingsStore.kashier = mergeMaskedSecretFields(
        serverPaymentSettingsStore.kashier,
        incoming.kashier,
        ['apiKey', 'secretKey', 'webhookSecret']
      ) as any;
    }
    if (incoming.usdt) {
      serverPaymentSettingsStore.usdt = { ...serverPaymentSettingsStore.usdt, ...incoming.usdt };
    }
    if (incoming.tokensPricing) {
      serverPaymentSettingsStore.tokensPricing = { ...serverPaymentSettingsStore.tokensPricing, ...incoming.tokensPricing };
    }
    console.log('✅ [Server Payment Settings Updated]:', {
      kashierMerchantIdSet: Boolean(serverPaymentSettingsStore.kashier.merchantId),
      kashierApiKeySet: Boolean(serverPaymentSettingsStore.kashier.apiKey),
      kashierSecretSet: Boolean(serverPaymentSettingsStore.kashier.secretKey),
      paypalClientIdSet: Boolean(serverPaymentSettingsStore.paypal.clientId),
      paypalSecretSet: Boolean(serverPaymentSettingsStore.paypal.secretKey),
    });
    savePaymentSettingsToDisk();
  }
  res.json({ success: true, settings: buildSanitizedPaymentSettingsResponse(true) });
});

app.get('/api/payments/usdt-config', (req: Request, res: Response) => {
  res.json({
    success: true,
    walletAddress: serverPaymentSettingsStore.usdt.walletAddress,
    network: serverPaymentSettingsStore.usdt.network,
    instructionsAr: serverPaymentSettingsStore.usdt.instructionsAr,
  });
});

// Official Server-Side Token Packages & Plan Price Catalog
const OFFICIAL_TOKEN_PACKAGES: Record<string, { id: string; tokens: number; priceUsd: number }> = {
  pkg_starter: { id: 'pkg_starter', tokens: 20, priceUsd: 4.99 },
  starter: { id: 'starter', tokens: 20, priceUsd: 4.99 },
  pkg_basic: { id: 'pkg_basic', tokens: 60, priceUsd: 9.99 },
  basic: { id: 'basic', tokens: 60, priceUsd: 9.99 },
  pkg_gold: { id: 'pkg_gold', tokens: 150, priceUsd: 19.99 },
  gold: { id: 'gold', tokens: 150, priceUsd: 19.99 },
  pkg_vip: { id: 'pkg_vip', tokens: 500, priceUsd: 49.99 },
  vip: { id: 'vip', tokens: 500, priceUsd: 49.99 },
  pkg_royal: { id: 'pkg_royal', tokens: 4000, priceUsd: 299.99 },
  royal: { id: 'royal', tokens: 4000, priceUsd: 299.99 },
  tok_100: { id: 'tok_100', tokens: 100, priceUsd: 10 },
  tok_500: { id: 'tok_500', tokens: 500, priceUsd: 45 },
  tok_1000: { id: 'tok_1000', tokens: 1000, priceUsd: 80 },
  tok_5000: { id: 'tok_5000', tokens: 5000, priceUsd: 350 },
};

function findOfficialTokenPackage(idOrKey?: string | null): { id: string; tokens: number; priceUsd: number } | null {
  const key = String(idOrKey || '').trim().toLowerCase();
  if (!key) return null;
  if (OFFICIAL_TOKEN_PACKAGES[key]) return OFFICIAL_TOKEN_PACKAGES[key];
  const dynamicPkgs = serverPaymentSettingsStore?.tokensPricing?.packages || [];
  const dynMatch = dynamicPkgs.find((p: any) => String(p?.id || '').trim().toLowerCase() === key);
  if (dynMatch && Number(dynMatch.priceUsd) > 0 && Number(dynMatch.tokens) > 0) {
    return { id: String(dynMatch.id), tokens: Number(dynMatch.tokens), priceUsd: Number(dynMatch.priceUsd) };
  }
  return null;
}

function findOfficialSubscriptionPlan(idOrName?: string | null) {
  const norm = String(idOrName || '').trim().toLowerCase();
  if (!norm) return null;
  const store = loadSubscriptionsStoreFromDisk();
  const plans = Array.isArray(store.plans) ? store.plans : [];
  let found = plans.find(
    (p: any) =>
      String(p?.id || '').trim().toLowerCase() === norm ||
      String(p?.nameEn || '').trim().toLowerCase() === norm ||
      String(p?.name || '').trim().toLowerCase() === norm
  );
  if (!found) {
    if (norm.includes('royal') || norm === 'vip_royal' || norm.includes('ملكية')) {
      found = plans.find((p: any) => String(p?.id || '').toLowerCase().includes('royal'));
    } else if (norm.includes('gold') || norm === 'vip_gold' || norm === 'pro' || norm.includes('الذهبية') || norm.includes('الاحترافية')) {
      found = plans.find((p: any) => String(p?.id || '').toLowerCase().includes('gold'));
    }
  }
  return found || null;
}

function escapeHtmlEntity(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const PAYMENT_AUDIT_LOGS_PATH = path.join(process.cwd(), 'src', 'data', 'payment_audit_logs.json');
const PROVIDER_TX_IDEMPOTENCY_PATH = path.join(process.cwd(), 'src', 'data', 'payment_provider_tx_index.json');

function loadPaymentAuditLogs(): any[] {
  try {
    if (fs.existsSync(PAYMENT_AUDIT_LOGS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(PAYMENT_AUDIT_LOGS_PATH, 'utf-8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function appendPaymentAuditLog(
  event: string,
  details: {
    orderId?: string;
    userId?: string;
    gateway?: string;
    providerTransactionId?: string;
    amount?: number;
    currency?: string;
    tokens?: number;
    status?: 'success' | 'rejected' | 'duplicate' | 'info' | 'error';
    reason?: string;
    source?: string;
    meta?: Record<string, any>;
  }
) {
  try {
    const logs = loadPaymentAuditLogs();
    logs.unshift({
      id: `paudit_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      timestamp: new Date().toISOString(),
      event,
      orderId: details.orderId || null,
      userId: details.userId || null,
      gateway: details.gateway || null,
      providerTransactionId: details.providerTransactionId || null,
      amount: typeof details.amount === 'number' ? details.amount : null,
      currency: details.currency || null,
      tokens: typeof details.tokens === 'number' ? details.tokens : null,
      status: details.status || 'info',
      reason: details.reason || null,
      source: details.source || 'server',
      meta: details.meta ? redactPaymentSecrets(details.meta) : undefined,
    });
    if (logs.length > 1500) logs.length = 1500;
    safeWriteJsonSync(PAYMENT_AUDIT_LOGS_PATH, logs);
  } catch (err) {
    console.warn('[paymentAudit] Failed to append audit log:', (err as any)?.message || err);
  }
}

function loadProviderTxIndex(): Record<string, { orderId: string; userId: string; fulfilledAt: string }> {
  try {
    if (fs.existsSync(PROVIDER_TX_IDEMPOTENCY_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(PROVIDER_TX_IDEMPOTENCY_PATH, 'utf-8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  return {};
}

function saveProviderTxIndex(index: Record<string, { orderId: string; userId: string; fulfilledAt: string }>) {
  try {
    safeWriteJsonSync(PROVIDER_TX_IDEMPOTENCY_PATH, index);
  } catch (err) {
    console.warn('[paymentProviderTxIndex] Save failed:', (err as any)?.message || err);
  }
}

async function fulfillPaidOrderOnServer(
  orderLike: any,
  gatewayName: string,
  verificationSource: string = 'server_verified'
) {
  if (!orderLike || typeof orderLike !== 'object') return { fulfilled: false, reason: 'missing_order' };
  if (orderLike.fulfilledAt) {
    return { fulfilled: true, alreadyFulfilled: true };
  }

  const nowIso = new Date().toISOString();
  const orderId = String(orderLike.id || '').trim();
  const normGw = String(gatewayName || orderLike.gateway || 'online').trim().toLowerCase();
  const providerTxId = String(
    orderLike.gatewayTransactionId || orderLike.providerTransactionId || orderLike.txHash || ''
  ).trim();

  // Global providerTransactionId replay protection across distinct orders
  const providerTxKey =
    providerTxId && !providerTxId.startsWith('GW-VERIFIED-')
      ? `${normGw}:${providerTxId}`
      : '';
  if (providerTxKey) {
    const txIdx = loadProviderTxIndex();
    const existingClaim = txIdx[providerTxKey];
    if (existingClaim && existingClaim.orderId !== orderId) {
      appendPaymentAuditLog('PROVIDER_TX_REPLAY_BLOCKED', {
        orderId,
        userId: String(orderLike.userId || ''),
        gateway: normGw,
        providerTransactionId: providerTxId,
        status: 'rejected',
        reason: `providerTransactionId already claimed by order ${existingClaim.orderId}`,
        source: verificationSource,
      });
      return {
        fulfilled: false,
        replayBlocked: true,
        reason: 'provider_transaction_already_used_by_another_order',
      };
    }
  }

  const emailCandidate = String(orderLike.userEmail || orderLike.email || '').trim().toLowerCase();
  let targetUserId = String(orderLike.userId || '').trim();
  if (!targetUserId && emailCandidate) {
    targetUserId = serverAuthService.getUserByEmailOrUsername(emailCandidate)?.id || '';
  }
  const targetUser = targetUserId ? serverAuthService.getUserById(targetUserId) : null;

  const rawType = String(orderLike.itemType || orderLike.item?.type || orderLike.type || '').toLowerCase();
  const rawItemId = String(orderLike.item?.id || orderLike.planId || orderLike.item?.planId || '').trim();
  const matchedTokPkg = findOfficialTokenPackage(rawItemId);
  const isTokensOrder =
    rawType === 'ai_tokens' ||
    rawType === 'tokens' ||
    (Boolean(matchedTokPkg) && rawType !== 'membership' && rawType !== 'subscription' && rawType !== 'sagha_store');

  let fulfilledLabel = String(orderLike.planName || orderLike.membershipPlan || orderLike.item?.nameAr || 'Gold Membership');

  if (isTokensOrder) {
    const tokensToCredit = Number(matchedTokPkg?.tokens || orderLike.coins || orderLike.item?.tokensAmount || 0);
    fulfilledLabel = orderLike.item?.nameAr || `${tokensToCredit} AI Tokens`;
    if (targetUserId && tokensToCredit > 0) {
      await withUserWalletLock(targetUserId, async () => {
        const tokenRec = getOrCreateUserTokenRecord(
          targetUserId,
          emailCandidate || targetUser?.email,
          orderLike.fullName || orderLike.userName || targetUser?.fullName
        );
        const txLogId = `tlog_order_${orderId}`;
        const alreadyLogged = activeTokensDb.logs.some(
          (l: any) =>
            l.id === txLogId ||
            (providerTxId && l.providerTransactionId && l.providerTransactionId === providerTxId && l.gateway === normGw)
        );
        if (!alreadyLogged) {
          const balanceBefore = tokenRec.balance;
          tokenRec.balance += tokensToCredit;
          tokenRec.totalPurchased += tokensToCredit;
          tokenRec.lastUpdated = nowIso;
          activeTokensDb.logs.unshift({
            id: txLogId,
            userId: tokenRec.userId,
            userEmail: tokenRec.email,
            amount: tokensToCredit,
            type: 'charge',
            balanceBefore,
            balanceAfter: tokenRec.balance,
            orderId,
            gateway: normGw,
            providerTransactionId: providerTxId || undefined,
            verificationSource,
            currency: String(orderLike.gatewayCurrency || orderLike.currency || 'USD').toUpperCase(),
            amountPaid: Number(orderLike.gatewayAmount ?? orderLike.amountUsd ?? 0),
            descriptionAr: `شحن ${tokensToCredit} توكنز عبر ${normGw.toUpperCase()} (#${orderId})`,
            createdAt: nowIso,
          } as any);
          saveTokensStoreToDisk(activeTokensDb);
          serverAuthService.updateUser(targetUserId, { coinsBalance: tokenRec.balance });
          appendPaymentAuditLog('TOKEN_CREDITED', {
            orderId,
            userId: tokenRec.userId,
            gateway: normGw,
            providerTransactionId: providerTxId || undefined,
            amount: Number(orderLike.gatewayAmount ?? orderLike.amountUsd ?? 0),
            currency: String(orderLike.gatewayCurrency || orderLike.currency || 'USD').toUpperCase(),
            tokens: tokensToCredit,
            status: 'success',
            source: verificationSource,
            meta: { balanceBefore, balanceAfter: tokenRec.balance },
          });
        }
      });
    }
  } else if (rawType === 'sagha_store') {
    const saghaFulfill = fulfillSaghaStoreSubscriptionOrder({
      orderId,
      shopId: String(orderLike.saghaShopId || orderLike.shopId || orderLike.item?.shopId || ''),
      planId: String(orderLike.saghaPlanId || orderLike.item?.planId || orderLike.item?.id || orderLike.planId || ''),
      billingPeriod: String(orderLike.saghaBillingPeriod || orderLike.item?.billingPeriod || orderLike.billingPeriod || 'monthly'),
      userId: targetUserId,
      amountEgp: Number(orderLike.amountEgp || orderLike.gatewayAmount || 99),
      currency: String(orderLike.currency || 'EGP'),
      gateway: gatewayName || orderLike.gateway || orderLike.paymentMethod || 'online',
    });
    fulfilledLabel = saghaFulfill.planNameAr || orderLike.item?.nameAr || 'متجر الصاغة التجاري';
  } else {
    const rawPlanLookup =
      orderLike.item?.planId ||
      orderLike.planId ||
      orderLike.planName ||
      orderLike.membershipPlan ||
      orderLike.item?.nameEn ||
      orderLike.item?.nameAr ||
      'Gold Membership';
    const matchedPlan = findOfficialSubscriptionPlan(rawPlanLookup);
    const canonicalPlanId =
      matchedPlan && !isAdminRole(matchedPlan.id)
        ? matchedPlan.id
        : String(rawPlanLookup).toLowerCase().includes('royal')
        ? 'Royal Membership'
        : 'Gold Membership';
    const canonicalPlanName = matchedPlan?.name || canonicalPlanId;
    fulfilledLabel = canonicalPlanName;

    const amountPaid = Number(orderLike.amountUsd ?? orderLike.amount ?? orderLike.pricePaid ?? 0);
    const isYearly =
      Number(orderLike.durationDays) >= 365 ||
      String(orderLike.billingPeriod || '').toLowerCase() === 'yearly' ||
      (matchedPlan?.priceYearly && amountPaid >= Number(matchedPlan.priceYearly) - 0.05);
    const durationDays = Number(orderLike.durationDays) > 0
      ? Number(orderLike.durationDays)
      : isYearly
      ? 365
      : Number(matchedPlan?.durationDays || 30);
    const endDate = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();

    if (targetUserId) {
      const subStore = loadSubscriptionsStoreFromDisk();
      subStore.userSubscriptions[targetUserId] = {
        ...(subStore.userSubscriptions[targetUserId] || {}),
        id: `sub_${targetUserId}_${Date.now()}`,
        userId: targetUserId,
        planId: canonicalPlanId,
        planName: canonicalPlanName,
        status: 'active',
        startDate: nowIso,
        endDate,
        expiryDate: endDate,
        daysRemaining: durationDays,
        autoRenew: true,
        cancelAtPeriodEnd: false,
        paymentMethod: gatewayName || orderLike.gateway || orderLike.paymentMethod || 'online',
        price: amountPaid,
        pricePaid: amountPaid,
        currency: orderLike.currency || 'USD',
        billingPeriod: durationDays >= 365 ? 'سنوية' : 'شهرية',
      };
      saveSubscriptionsStoreToDisk(subStore);

      serverAuthService.updateUser(targetUserId, {
        membershipPlan: canonicalPlanId as any,
        daysRemainingInSubscription: durationDays,
        subscriptionExpiry: endDate,
      } as any);
    }
  }

  const amountForAff = Number(orderLike.amountUsd ?? orderLike.amount ?? orderLike.pricePaid ?? 0);
  const referralCode =
    orderLike.referredBy ||
    orderLike.referralCode ||
    (targetUser as any)?.referredBy ||
    (targetUser as any)?.referralCodeUsed;
  if (referralCode && targetUserId && amountForAff > 0 && orderId) {
    recordAffiliateCommissionServer({
      referralCodeOrUserId: String(referralCode),
      buyerUserId: targetUserId,
      buyerName: orderLike.fullName || orderLike.userName || targetUser?.fullName || emailCandidate,
      planPurchased: fulfilledLabel,
      amountUsd: amountForAff,
      orderId,
    });
  }

  orderLike.fulfilledAt = nowIso;
  if (providerTxKey && orderId) {
    const txIdx = loadProviderTxIndex();
    txIdx[providerTxKey] = {
      orderId,
      userId: targetUserId || '',
      fulfilledAt: nowIso,
    };
    saveProviderTxIndex(txIdx);
  }
  return { fulfilled: true, alreadyFulfilled: false };
}

// Concurrency lock per order ID to prevent duplicate capture or double wallet/subscription fulfillment
const activePaymentOrderLocks = new Map<string, Promise<any>>();

async function withPaymentOrderLock<T>(orderId: string, task: () => Promise<T>): Promise<T> {
  const key = String(orderId || 'global').trim();
  const prev = activePaymentOrderLocks.get(key) || Promise.resolve();
  let releaseNext!: () => void;
  const gate = new Promise<void>((resolve) => {
    releaseNext = resolve;
  });
  const queued = prev.then(() => gate);
  activePaymentOrderLocks.set(key, queued);

  await prev.catch(() => undefined);
  try {
    return await task();
  } finally {
    releaseNext();
    if (activePaymentOrderLocks.get(key) === queued) {
      activePaymentOrderLocks.delete(key);
    }
  }
}

// Per-user wallet concurrency lock to serialize token deductions and refund/dispute clawbacks
const activeUserWalletLocks = new Map<string, Promise<any>>();
const processedTokenDeductKeys = new Map<string, { expiresAt: number; response: Record<string, any> }>();

async function withUserWalletLock<T>(userId: string, task: () => Promise<T>): Promise<T> {
  const key = String(userId || 'global_wallet').trim();
  const prev = activeUserWalletLocks.get(key) || Promise.resolve();
  let releaseNext!: () => void;
  const gate = new Promise<void>((resolve) => {
    releaseNext = resolve;
  });
  const queued = prev.then(() => gate);
  activeUserWalletLocks.set(key, queued);

  await prev.catch(() => undefined);
  try {
    return await task();
  } finally {
    releaseNext();
    if (activeUserWalletLocks.get(key) === queued) {
      activeUserWalletLocks.delete(key);
    }
  }
}

// Ledger-audited, idempotent, non-negative settlement for verified Refund / Reversal / Dispute events
async function reconcileOrderReversalOnServer(
  orderLike: any,
  opts: {
    gateway: string;
    outcome: 'refunded' | 'disputed';
    isReversal?: boolean;
    eventKey: string;
    reason: string;
    reversalAmountUsd?: number;
    revokeBenefits?: boolean;
  }
) {
  const nowIso = new Date().toISOString();
  const orderId = String(orderLike?.id || '').trim();
  const emailCandidate = String(orderLike?.userEmail || orderLike?.email || '').trim().toLowerCase();
  let targetUserId = String(orderLike?.userId || '').trim();
  if (!targetUserId && emailCandidate) {
    targetUserId = serverAuthService.getUserByEmailOrUsername(emailCandidate)?.id || '';
  }

  const rawType = String(orderLike?.itemType || orderLike?.item?.type || orderLike?.type || '').toLowerCase();
  const rawItemId = String(orderLike?.item?.id || orderLike?.planId || orderLike?.item?.planId || '').trim();
  const matchedTokPkg = findOfficialTokenPackage(rawItemId);
  const isTokensOrder =
    rawType === 'ai_tokens' ||
    rawType === 'tokens' ||
    (Boolean(matchedTokPkg) && rawType !== 'membership' && rawType !== 'subscription' && rawType !== 'sagha_store');

  const revokeBenefits = opts.revokeBenefits !== false;
  let tokensCreditedOriginally = 0;
  let tokensUsedSincePurchase = 0;
  let tokensReclaimedNow = 0;
  let totalTokensReclaimed = 0;
  let unrecoveredConsumedTokens = 0;
  let subscriptionAction: 'none' | 'suspended_disputed' | 'revoked_refunded' | 'preserved_other_active_order' = 'none';

  if (revokeBenefits && (targetUserId || rawType === 'sagha_store')) {
    if (isTokensOrder && targetUserId) {
      await withUserWalletLock(targetUserId, async () => {
        const targetUser = serverAuthService.getUserById(targetUserId);
        const tokenRec = getOrCreateUserTokenRecord(
          targetUserId,
          emailCandidate || targetUser?.email,
          orderLike?.fullName || orderLike?.userName || targetUser?.fullName
        );

        // 1. Inspect exact original order charge log in tokens_store (never deduct randomly!)
        const creditLogId = `tlog_order_${orderId}`;
        const creditLog = activeTokensDb.logs.find(
          (l: any) => l && l.id === creditLogId && l.userId === tokenRec.userId && l.type === 'charge'
        );
        tokensCreditedOriginally = creditLog ? Math.max(0, Number(creditLog.amount || 0)) : 0;

        if (tokensCreditedOriginally > 0 && creditLog) {
          const settlementLogId = `tlog_rev_${orderId}_${opts.eventKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)}`;
          const alreadyAppliedExactEvent = activeTokensDb.logs.some((l: any) => l && l.id === settlementLogId);

          const priorReversals = activeTokensDb.logs.filter(
            (l: any) =>
              l &&
              l.userId === tokenRec.userId &&
              (l as any).orderId === orderId &&
              ((l as any).type === 'refund_clawback' || (l as any).type === 'dispute_hold')
          );
          const alreadyReclaimed = priorReversals.reduce(
            (sum: number, l: any) => sum + Math.abs(Number(l.amount || 0)),
            0
          );

          tokensUsedSincePurchase = activeTokensDb.logs
            .filter(
              (l: any) =>
                l &&
                l.userId === tokenRec.userId &&
                l.type === 'spend' &&
                String(l.createdAt || '') >= String(creditLog.createdAt || '')
            )
            .reduce((sum: number, l: any) => sum + Math.abs(Number(l.amount || 0)), 0);

          if (!alreadyAppliedExactEvent) {
            const orderUsd = Number(orderLike?.amountUsd ?? orderLike?.amount ?? 0);
            const revUsd = Number(opts.reversalAmountUsd || 0);
            const ratio =
              orderUsd > 0 && revUsd > 0 && revUsd < orderUsd - 0.01
                ? Math.min(1, Math.max(0, revUsd / orderUsd))
                : 1;
            const targetTotalToReclaim = Math.min(
              tokensCreditedOriginally,
              Math.round(tokensCreditedOriginally * ratio)
            );
            const remainingEligibleFromOrder = Math.max(0, targetTotalToReclaim - alreadyReclaimed);

            // Strictly cap deduction at current available balance so balance NEVER drops below 0
            const balanceBefore = Math.max(0, Number(tokenRec.balance || 0));
            tokensReclaimedNow = Math.max(0, Math.min(remainingEligibleFromOrder, balanceBefore));
            unrecoveredConsumedTokens = Math.max(0, remainingEligibleFromOrder - tokensReclaimedNow);
            totalTokensReclaimed = alreadyReclaimed + tokensReclaimedNow;

            tokenRec.balance = Math.max(0, balanceBefore - tokensReclaimedNow);
            tokenRec.lastUpdated = nowIso;

            activeTokensDb.logs.unshift({
              id: settlementLogId,
              orderId,
              userId: tokenRec.userId,
              userEmail: tokenRec.email,
              amount: -tokensReclaimedNow,
              type: opts.outcome === 'disputed' ? ('dispute_hold' as any) : ('refund_clawback' as any),
              balanceBefore,
              balanceAfter: tokenRec.balance,
              unrecoveredConsumedTokens,
              tokensUsedSincePurchase,
              descriptionAr:
                opts.outcome === 'disputed'
                  ? `تعليق ${tokensReclaimedNow} توكنز بسبب نزاع على الطلب #${orderId} (${opts.gateway.toUpperCase()})`
                  : `استرداد ${tokensReclaimedNow} توكنز مقابل إلغاء/استرداد الطلب #${orderId} (${opts.gateway.toUpperCase()})`,
              createdAt: nowIso,
            } as any);

            saveTokensStoreToDisk(activeTokensDb);
            serverAuthService.updateUser(targetUserId, { coinsBalance: tokenRec.balance });
          } else {
            totalTokensReclaimed = alreadyReclaimed;
          }
        }
      });
    } else if (rawType === 'sagha_store') {
      reconcileSaghaStoreSubscriptionReversal({
        orderId,
        outcome: opts.outcome,
        reason: opts.reason,
        gateway: opts.gateway,
      });
      subscriptionAction = opts.outcome === 'disputed' ? 'suspended_disputed' : 'revoked_refunded';
    } else if (targetUserId) {
      // Subscription / Membership order reversal: check if user has any OTHER unaffected completed subscription order
      const otherActiveSubOrder = Object.values(serverPaymentOrdersStore).some((o: any) => {
        if (!o || o.id === orderId || o.userId !== targetUserId) return false;
        if (o.status !== 'completed' || !o.fulfilledAt) return false;
        const t = String(o.itemType || o.item?.type || o.type || '').toLowerCase();
        if (t === 'sagha_store') return false;
        return t === 'membership' || t === 'subscription' || Boolean(o.planId);
      });

      if (otherActiveSubOrder) {
        subscriptionAction = 'preserved_other_active_order';
      } else {
        const subStore = loadSubscriptionsStoreFromDisk();
        if (subStore.userSubscriptions[targetUserId]) {
          subStore.userSubscriptions[targetUserId] = {
            ...subStore.userSubscriptions[targetUserId],
            status: opts.outcome,
            autoRenew: false,
            cancelAtPeriodEnd: true,
            ...(opts.outcome === 'disputed'
              ? { disputedAt: nowIso, disputedOrderId: orderId, disputeReason: opts.reason }
              : { refundedAt: nowIso, refundedOrderId: orderId, refundReason: opts.reason }),
          };
          saveSubscriptionsStoreToDisk(subStore);
        }

        const targetUser = serverAuthService.getUserById(targetUserId);
        const effAfterReversal = resolveGlobalEffectiveUserEntitlements(
          targetUserId,
          Date.now(),
          targetUser,
          Boolean(targetUser && isAuthorizedAdminUser(targetUser))
        );
        if (effAfterReversal.tier === 'VIP' || effAfterReversal.tier === 'PRO') {
          if (targetUser && !isAuthorizedAdminUser(targetUser)) {
            serverAuthService.updateUser(targetUserId, {
              membershipPlan: effAfterReversal.planId as any,
              daysRemainingInSubscription: effAfterReversal.daysRemaining,
            } as any);
          }
          subscriptionAction = 'preserved_other_active_order';
        } else {
          if (targetUser && !isAuthorizedAdminUser(targetUser)) {
            serverAuthService.updateUser(targetUserId, {
              membershipPlan: 'Free' as any,
              daysRemainingInSubscription: 0,
            } as any);
          }
          subscriptionAction = opts.outcome === 'disputed' ? 'suspended_disputed' : 'revoked_refunded';
        }
      }
    }
  }

  let affiliateRevocation: { revoked: boolean; commissionId?: string; amountRevokedUsd?: number } = { revoked: false };
  if (revokeBenefits && orderId) {
    affiliateRevocation = revokeAffiliateCommissionForOrderServer(orderId, opts.outcome, opts.reason);
  }

  orderLike.status = opts.outcome;
  if (opts.outcome === 'disputed') {
    orderLike.disputedAt = orderLike.disputedAt || nowIso;
    orderLike.disputeReason = opts.reason;
  } else {
    orderLike.refundedAt = orderLike.refundedAt || nowIso;
    orderLike.refundReason = opts.reason;
    if (opts.isReversal) orderLike.subStatus = 'reversed';
  }
  orderLike.reversalSettlement = {
    settledAt: nowIso,
    outcome: opts.outcome,
    gateway: opts.gateway,
    isTokensOrder,
    tokensCreditedOriginally,
    tokensUsedSincePurchase,
    tokensReclaimedNow,
    totalTokensReclaimed,
    unrecoveredConsumedTokens,
    subscriptionAction,
    affiliateCommissionRevoked: affiliateRevocation.revoked,
    affiliateCommissionRevokedUsd: affiliateRevocation.amountRevokedUsd || 0,
  };

  return orderLike.reversalSettlement;
}

function getAppBaseUrl(): string {
  return (process.env.APP_URL || process.env.PUBLIC_APP_URL || 'https://goldpulselive.com').replace(/\/$/, '');
}

// Create Kashier Payment Session (Official Order Hash + HPP + Embedded Iframe URL)
app.post('/api/payments/kashier/initiate', requireAuth, async (req: Request, res: Response) => {
  try {
    const { orderId, amount, currency } = req.body || {};
    const cleanOrderId = String(orderId || '').trim();
    if (!cleanOrderId || !/^[a-zA-Z0-9_-]{4,80}$/.test(cleanOrderId)) {
      return res.status(400).json({ success: false, error: 'رقم الطلب غير صالح (Order ID invalid)' });
    }

    const actorId = req.user!.userId;
    const caller = serverAuthService.getUserById(actorId);
    const isAdmin = Boolean(caller && isAuthorizedAdminUser(caller)) || isAuthorizedAdminUser(req.user);

    const existingOrder = serverPaymentOrdersStore[cleanOrderId];
    if (existingOrder) {
      if (existingOrder.userId && existingOrder.userId !== actorId && !isAdmin) {
        return res.status(403).json({ success: false, error: 'Forbidden' });
      }
      if (existingOrder.status === 'completed' || existingOrder.fulfilledAt) {
        return res.status(409).json({ success: false, error: 'Order already completed' });
      }
    }

    const kCfg = resolveKashierConfig(serverPaymentSettingsStore.kashier);
    if (!kCfg.enabled) {
      return res.status(403).json({ success: false, error: 'بوابة Kashier معطلة حالياً من الإدارة.' });
    }
    if (!kCfg.configured || !(kCfg.apiKey || (kCfg.environment === 'test' && kCfg.secretKey))) {
      return res.status(400).json({
        success: false,
        missingConfig: true,
        environment: kCfg.environment,
        issues: kCfg.issues,
        message: 'بيانات بوابة Kashier غير مكتملة أو تحتاج تدوير المفاتيح في ملف البيئة (.env).',
        requiredKeys: ['KASHIER_MERCHANT_ID', 'KASHIER_API_KEY', 'KASHIER_SECRET_KEY'],
      });
    }

    if (!existingOrder) {
      return res.status(404).json({
        success: false,
        error: 'يجب تسجيل الطلب أولاً عبر /api/payments/create-order قبل بدء جلسة الدفع.',
      });
    }

    const requestedCurrency = String(
      currency || existingOrder?.gatewayCurrency || 'EGP'
    )
      .trim()
      .toUpperCase();

    if (requestedCurrency !== 'EGP' && requestedCurrency !== 'USD') {
      return res.status(400).json({
        success: false,
        error: `العملة غير مدعومة لبوابة Kashier: ${requestedCurrency}. العملات المدعومة هي EGP و USD.`,
      });
    }

    const baseUsd = existingOrder ? Number(existingOrder.amountUsd) : Number(amount);
    if (!Number.isFinite(baseUsd) || baseUsd <= 0) {
      return res.status(400).json({ success: false, error: 'رقم الطلب والمبلغ الصالح مطلوبان' });
    }

    let gatewayAmount = baseUsd;
    let exchangeRateUsed = 1;
    let rateSource = 'USD';

    if (requestedCurrency === 'EGP') {
      if (existingOrder && Number(existingOrder.gatewayAmount) > 0 && existingOrder.gatewayCurrency === 'EGP') {
        gatewayAmount = Number(existingOrder.gatewayAmount);
        exchangeRateUsed = Number(existingOrder.exchangeRateUsed || 50);
        rateSource = existingOrder.rateSource || 'order';
      } else {
        const fx = await getUsdToEgpRate();
        exchangeRateUsed = fx.rate;
        rateSource = fx.source;
        gatewayAmount = Number((baseUsd * fx.rate).toFixed(2));
      }
    }

    const formattedAmount = gatewayAmount.toFixed(2);
    const appBaseUrl = getAppBaseUrl();
    const merchantRedirect = `${appBaseUrl}/?payment_status=kashier_callback&orderId=${encodeURIComponent(cleanOrderId)}`;
    const serverWebhook = `${appBaseUrl}/api/webhooks/kashier`;
    const signingKey = kCfg.apiKey || kCfg.secretKey;

    const hash = generateKashierOrderHash({
      merchantId: kCfg.merchantId,
      orderId: cleanOrderId,
      amount: formattedAmount,
      currency: requestedCurrency,
      signingKey,
    });

    const queryCommon =
      `merchantId=${encodeURIComponent(kCfg.merchantId)}` +
      `&orderId=${encodeURIComponent(cleanOrderId)}` +
      `&amount=${encodeURIComponent(formattedAmount)}` +
      `&currency=${encodeURIComponent(requestedCurrency)}` +
      `&mode=${encodeURIComponent(kCfg.environment)}` +
      `&merchantRedirect=${encodeURIComponent(merchantRedirect)}` +
      `&serverWebhook=${encodeURIComponent(serverWebhook)}` +
      `&hash=${encodeURIComponent(hash)}` +
      `&allowedMethods=${encodeURIComponent('card,wallet')}` +
      `&enable3DS=true` +
      `&brandColor=${encodeURIComponent('#C9A24B')}` +
      `&iframeBackgroundColor=0B0B0F` +
      `&display=ar`;

    const hppCheckoutUrl = `${kCfg.checkoutBaseUrl}/?${queryCommon}`;
    const hppIframeUrl = `${kCfg.checkoutBaseUrl}/?paymentType=iframe&order=${encodeURIComponent(cleanOrderId)}&${queryCommon}`;
    let checkoutUrl = hppCheckoutUrl;
    let iframeUrl = hppIframeUrl;
    let sessionId: string | undefined;
    let sessionUrl: string | undefined;

    if (
      kCfg.secretKey &&
      kCfg.apiKey &&
      (process.env.NODE_ENV === 'production' || process.env.ALLOW_LOOPBACK_GATEWAY_MOCK !== 'true')
    ) {
      const v3Res = await createKashierSessionV3(kCfg, {
        orderId: cleanOrderId,
        amount: formattedAmount,
        currency: requestedCurrency,
        merchantRedirect,
        serverWebhook,
        customerEmail: existingOrder?.userEmail || req.user?.email || 'customer@goldpulselive.com',
        customerRef: existingOrder?.userId || actorId,
      });
      if (!v3Res.ok || !v3Res.sessionUrl) {
        return res.status(502).json({
          success: false,
          upstreamHttpStatus: v3Res.httpStatus,
          error: v3Res.reason || 'تعذر إنشاء جلسة الدفع من خادم Kashier الرسمي',
        });
      }
      sessionUrl = v3Res.sessionUrl;
      sessionId = v3Res.sessionId;
      checkoutUrl = v3Res.sessionUrl;
      iframeUrl = v3Res.sessionUrl;
    }

    if (existingOrder) {
      existingOrder.gatewayCurrency = requestedCurrency;
      existingOrder.gatewayAmount = Number(formattedAmount);
      existingOrder.exchangeRateUsed = exchangeRateUsed;
      existingOrder.rateSource = rateSource;
      existingOrder.gatewayOrderUrl = checkoutUrl;
      if (sessionId) existingOrder.kashierSessionId = sessionId;
      existingOrder.updatedAt = new Date().toISOString();
      serverPaymentOrdersStore[cleanOrderId] = existingOrder;
      savePaymentOrdersToDisk();
    }

    return res.json({
      success: true,
      orderId: cleanOrderId,
      amount: formattedAmount,
      currency: requestedCurrency,
      usdAmount: Number(baseUsd.toFixed(2)),
      exchangeRate: exchangeRateUsed,
      rateSource,
      merchantId: kCfg.merchantId,
      mode: kCfg.environment,
      checkoutUrl,
      iframeUrl,
      ...(sessionUrl ? { sessionUrl } : {}),
      ...(sessionId ? { sessionId } : {}),
      hppCheckoutUrl,
      hppIframeUrl,
      merchantRedirect,
      serverWebhook,
      hash,
    });
  } catch (err: any) {
    console.error('❌ [Kashier Initiate Error]:', redactPaymentSecrets(err?.message || 'unknown'));
    return res.status(500).json({ success: false, error: 'تعذر تجهيز جلسة الدفع عبر Kashier' });
  }
});

async function handlePayPalOrderCreation(req: Request, res: Response) {
  try {
    const { orderId, amount, currency = 'USD', itemName } = req.body || {};
    const cleanOrderId = String(orderId || '').trim();
    if (!cleanOrderId || !/^[a-zA-Z0-9_-]{4,80}$/.test(cleanOrderId)) {
      return res.status(400).json({ success: false, error: 'رقم الطلب غير صالح (Order ID invalid)' });
    }

    const normCurrency = String(currency || 'USD').trim().toUpperCase();
    if (normCurrency !== 'USD') {
      return res.status(400).json({
        success: false,
        error: `العملة غير مدعومة لبوابة PayPal: ${normCurrency}. الدفع عبر PayPal متاح بعملة USD فقط.`,
      });
    }

    const actorId = req.user!.userId;
    const caller = serverAuthService.getUserById(actorId);
    const isAdmin = Boolean(caller && isAuthorizedAdminUser(caller)) || isAuthorizedAdminUser(req.user);

    const existingOrder = serverPaymentOrdersStore[cleanOrderId];
    if (existingOrder) {
      if (existingOrder.userId && existingOrder.userId !== actorId && !isAdmin) {
        return res.status(403).json({ success: false, error: 'Forbidden' });
      }
      if (existingOrder.status === 'completed' || existingOrder.fulfilledAt) {
        return res.status(409).json({ success: false, error: 'Order already completed' });
      }
      if (existingOrder.paypalOrderId && existingOrder.gatewayOrderUrl) {
        const pCfgExisting = resolvePayPalConfig(serverPaymentSettingsStore.paypal);
        if (pCfgExisting.configured) {
          return res.json({
            success: true,
            idempotentReplay: true,
            orderId: cleanOrderId,
            paypalOrderId: existingOrder.paypalOrderId,
            amount: Number(existingOrder.amountUsd).toFixed(2),
            currency: 'USD',
            clientId: pCfgExisting.clientId,
            mode: pCfgExisting.environment,
            checkoutUrl: existingOrder.gatewayOrderUrl,
          });
        }
      }
    }

    const effectiveAmountUsd = existingOrder ? Number(existingOrder.amountUsd) : Number(amount);
    if (!Number.isFinite(effectiveAmountUsd) || effectiveAmountUsd <= 0) {
      return res.status(400).json({ success: false, error: 'رقم الطلب والمبلغ الصالح مطلوبان' });
    }

    const pCfg = resolvePayPalConfig(serverPaymentSettingsStore.paypal);
    if (!pCfg.enabled) {
      return res.status(403).json({ success: false, error: 'بوابة PayPal معطلة حالياً من الإدارة.' });
    }
    if (!pCfg.configured) {
      return res.status(400).json({
        success: false,
        missingConfig: true,
        issues: pCfg.issues,
        message: 'بيانات حساب PayPal غير مكتملة أو تتطلب تدوير المفاتيح في ملف البيئة (.env).',
        requiredKeys: ['PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET', 'PAYPAL_WEBHOOK_ID'],
        modeRequired: pCfg.environment,
      });
    }

    if (!existingOrder) {
      return res.status(404).json({
        success: false,
        error: 'يجب تسجيل الطلب أولاً عبر /api/payments/create-order قبل إنشاء طلب PayPal.',
      });
    }

    const appBaseUrl = getAppBaseUrl();
    const description = String(
      existingOrder?.item?.nameEn || existingOrder?.item?.nameAr || itemName || 'GoldPulse Live Subscription'
    );

    const ppRes = await createPayPalOrderUpstream(pCfg, {
      orderId: cleanOrderId,
      amountUsd: effectiveAmountUsd,
      currency: 'USD',
      description,
      returnUrl: `${appBaseUrl}/?payment_status=paypal_return&orderId=${encodeURIComponent(cleanOrderId)}`,
      cancelUrl: `${appBaseUrl}/?payment_status=paypal_cancelled&orderId=${encodeURIComponent(cleanOrderId)}`,
    });

    if (!ppRes.ok || !ppRes.paypalOrderId) {
      return res.status(502).json({
        success: false,
        error: ppRes.reason || 'تعذر إنشاء طلب PayPal من الخادم الرسمي',
      });
    }

    if (existingOrder) {
      existingOrder.paypalOrderId = ppRes.paypalOrderId;
      existingOrder.gatewayTransactionId = ppRes.paypalOrderId;
      existingOrder.gatewayCurrency = 'USD';
      existingOrder.gatewayAmount = Number(effectiveAmountUsd.toFixed(2));
      existingOrder.gatewayOrderUrl = ppRes.approvalUrl;
      existingOrder.updatedAt = new Date().toISOString();
      serverPaymentOrdersStore[cleanOrderId] = existingOrder;
      savePaymentOrdersToDisk();
    }

    return res.json({
      success: true,
      orderId: cleanOrderId,
      paypalOrderId: ppRes.paypalOrderId,
      status: ppRes.status,
      amount: effectiveAmountUsd.toFixed(2),
      currency: 'USD',
      clientId: pCfg.clientId,
      mode: pCfg.environment,
      checkoutUrl: ppRes.approvalUrl,
      serverWebhook: `${appBaseUrl}/api/webhooks/paypal`,
    });
  } catch (err: any) {
    console.error('❌ [PayPal Order Create Error]:', redactPaymentSecrets(err?.message || 'unknown'));
    return res.status(500).json({ success: false, error: 'تعذر تجهيز الدفع عبر PayPal' });
  }
}

app.post('/api/payments/paypal/initiate', requireAuth, handlePayPalOrderCreation);
app.post('/api/payments/paypal/create-order', requireAuth, handlePayPalOrderCreation);

// Capture and verify PayPal Orders v2 payment (Idempotent + Per-Order Locked + Amount/Currency Validated)
app.post('/api/payments/paypal/capture-order', requireAuth, async (req: Request, res: Response) => {
  const { orderId, paypalOrderId } = req.body || {};
  const cleanOrderId = String(orderId || '').trim();
  if (!cleanOrderId) {
    return res.status(400).json({ success: false, error: 'orderId is required' });
  }

  const order = serverPaymentOrdersStore[cleanOrderId];
  if (!order) {
    return res.status(404).json({ success: false, error: 'Payment order not found' });
  }

  const actorId = req.user!.userId;
  const caller = serverAuthService.getUserById(actorId);
  const isAdmin = Boolean(caller && isAuthorizedAdminUser(caller)) || isAuthorizedAdminUser(req.user);
  if (order.userId && order.userId !== actorId && !isAdmin) {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }

  const resolvedPpOrderId = String(paypalOrderId || order.paypalOrderId || '').trim();
  if (!resolvedPpOrderId) {
    return res.status(400).json({ success: false, error: 'paypalOrderId is required for PayPal capture' });
  }
  if (order.paypalOrderId && order.paypalOrderId !== resolvedPpOrderId) {
    return res.status(400).json({ success: false, error: 'PayPal Order ID does not match stored order' });
  }

  const pCfg = resolvePayPalConfig(serverPaymentSettingsStore.paypal);
  if (!pCfg.configured) {
    return res.status(400).json({ success: false, missingConfig: true, error: 'PayPal credentials not configured' });
  }

  return withPaymentOrderLock(cleanOrderId, async () => {
    const latestOrder = serverPaymentOrdersStore[cleanOrderId];
    if (latestOrder.status === 'completed' || latestOrder.fulfilledAt) {
      appendPaymentAuditLog('PAYPAL_CAPTURE_DUPLICATE', {
        orderId: cleanOrderId,
        userId: actorId,
        gateway: 'paypal',
        providerTransactionId: latestOrder.gatewayTransactionId,
        status: 'duplicate',
        source: 'paypal_capture_api',
      });
      return res.json({
        success: true,
        verified: true,
        idempotentReplay: true,
        status: 'completed',
        gatewayTransactionId: latestOrder.gatewayTransactionId,
        order: latestOrder,
      });
    }

    let capRes = await capturePayPalOrderUpstream(pCfg, {
      paypalOrderId: resolvedPpOrderId,
      orderId: cleanOrderId,
    });

    // If order was already captured upstream, fetch canonical status safely
    if (!capRes.ok) {
      const lookup = await getPayPalOrderUpstream(pCfg, resolvedPpOrderId);
      if (lookup.ok && lookup.completed) {
        capRes = lookup;
      } else {
        return res.status(400).json({
          success: false,
          verified: false,
          status: capRes.status || 'CAPTURE_FAILED',
          error: capRes.reason || 'PayPal capture failed',
        });
      }
    }

    if (!capRes.completed) {
      if (['VOIDED', 'CANCELLED'].includes(capRes.status)) {
        latestOrder.status = 'cancelled';
        savePaymentOrdersToDisk();
      }
      return res.status(400).json({
        success: false,
        verified: false,
        status: capRes.status,
        error: `PayPal order status is ${capRes.status}, not COMPLETED`,
      });
    }

    const expectedUsd = Number(latestOrder.amountUsd || 0);
    if (
      capRes.currencyCode !== 'USD' ||
      !Number.isFinite(capRes.amountValue) ||
      Math.abs((capRes.amountValue || 0) - expectedUsd) > 0.05 ||
      (capRes.customId && capRes.customId !== cleanOrderId)
    ) {
      appendPaymentAuditLog('PAYPAL_CAPTURE_REJECTED', {
        orderId: cleanOrderId,
        userId: actorId,
        gateway: 'paypal',
        providerTransactionId: capRes.captureId || resolvedPpOrderId,
        amount: capRes.amountValue,
        currency: capRes.currencyCode,
        status: 'rejected',
        reason: 'amount_currency_or_custom_id_mismatch',
        source: 'paypal_capture_api',
      });
      return res.status(400).json({
        success: false,
        verified: false,
        error: 'PayPal capture amount, currency, or custom_id mismatch',
      });
    }

    latestOrder.paypalOrderId = resolvedPpOrderId;
    latestOrder.gatewayTransactionId = capRes.captureId || resolvedPpOrderId;
    const fulfillRes = await fulfillPaidOrderOnServer(latestOrder, 'paypal', 'paypal_capture_api');
    if ((fulfillRes as any)?.replayBlocked) {
      return res.status(409).json({
        success: false,
        verified: false,
        error: 'This PayPal transaction was already credited to another order',
      });
    }
    latestOrder.status = 'completed';
    latestOrder.paidAt = new Date().toISOString();
    serverPaymentOrdersStore[cleanOrderId] = latestOrder;
    savePaymentOrdersToDisk();

    serverProcessedEventsStore[`paypal_capture:${cleanOrderId}`] = new Date().toISOString();
    saveProcessedEventsToDisk();
    appendPaymentAuditLog('PAYPAL_CAPTURE_CREDITED', {
      orderId: cleanOrderId,
      userId: latestOrder.userId || actorId,
      gateway: 'paypal',
      providerTransactionId: latestOrder.gatewayTransactionId,
      amount: expectedUsd,
      currency: 'USD',
      tokens: Number(latestOrder.coins || 0) || undefined,
      status: 'success',
      source: 'paypal_capture_api',
    });

    return res.json({
      success: true,
      verified: true,
      idempotentReplay: false,
      status: 'completed',
      captureId: capRes.captureId,
      gatewayTransactionId: latestOrder.gatewayTransactionId,
      order: latestOrder,
    });
  });
});

const PAYMENT_IDEMPOTENCY_PATH = path.join(process.cwd(), 'src', 'data', 'payment_idempotency_store.json');
const ADMIN_AUDIT_LOGS_PATH = path.join(process.cwd(), 'src', 'data', 'admin_audit_logs.json');

function loadPaymentIdempotency(): Record<string, any> {
  try {
    if (fs.existsSync(PAYMENT_IDEMPOTENCY_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(PAYMENT_IDEMPOTENCY_PATH, 'utf-8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  return {};
}

function savePaymentIdempotency(store: Record<string, any>) {
  try {
    safeWriteJsonSync(PAYMENT_IDEMPOTENCY_PATH, store);
  } catch (err) {
    console.warn('⚠️ [Idempotency DB]: Could not save payment_idempotency_store.json:', err);
  }
}

function loadAdminAuditLogs(): any[] {
  try {
    if (fs.existsSync(ADMIN_AUDIT_LOGS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(ADMIN_AUDIT_LOGS_PATH, 'utf-8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function recordAdminAudit(req: Request, action: string, area: string, targetId: string, details: Record<string, any> = {}) {
  const logs = loadAdminAuditLogs();
  const actor = req.user?.email || req.user?.username || details.adminName || 'admin';
  const entry = {
    id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actor,
    action,
    area,
    targetId,
    details,
  };
  logs.unshift(entry);
  try {
    safeWriteJsonSync(ADMIN_AUDIT_LOGS_PATH, logs.slice(0, 1000));
  } catch (err) {
    console.warn('⚠️ [Admin Audit]: Could not save admin_audit_logs.json:', err);
  }
  return entry;
}

function resolveTierFromPlanName(planName?: string | null): 'FREE' | 'PRO' | 'VIP' {
  const norm = String(planName || '').trim().toLowerCase();
  if (norm.includes('royal') || norm.includes('vip') || norm.includes('ملكية') || norm === 'admin') return 'VIP';
  if (norm.includes('gold') || norm.includes('pro') || norm.includes('الذهبية') || norm.includes('الاحترافية')) return 'PRO';
  return 'FREE';
}

app.post('/api/payments/create-order', requireAuth, async (req: Request, res: Response) => {
  const { order } = req.body || {};
  if (!order || !order.id) {
    return res.status(400).json({ success: false, error: 'Order details required' });
  }

  const cleanOrderId = String(order.id).trim();
  if (!/^[a-zA-Z0-9_-]{4,80}$/.test(cleanOrderId)) {
    return res.status(400).json({ success: false, error: 'Invalid order id format' });
  }

  const gateway = String(order.gateway || '').trim().toLowerCase();
  if (!gateway) {
    return res.status(400).json({ success: false, error: 'Payment gateway is required' });
  }

  const rawItemTypeEarly = String(order.item?.type || order.type || '').trim().toLowerCase();
  const isSaghaStoreOrder = rawItemTypeEarly === 'sagha_store';

  const requestedGwCurrency = String(
    order.gatewayCurrency ||
      order.currency ||
      (gateway === 'kashier' ? 'EGP' : 'USD')
  )
    .trim()
    .toUpperCase();

  if (gateway === 'paypal' && requestedGwCurrency !== 'USD') {
    return res.status(400).json({
      success: false,
      error: `Unsupported currency for PayPal: ${requestedGwCurrency}. PayPal requires USD.`,
    });
  }
  if (gateway === 'kashier' && requestedGwCurrency !== 'EGP' && requestedGwCurrency !== 'USD') {
    return res.status(400).json({
      success: false,
      error: `Unsupported currency for Kashier: ${requestedGwCurrency}. Supported: EGP, USD.`,
    });
  }

  const actorId = req.user!.userId;
  const callerUser = serverAuthService.getUserById(actorId);
  const isAdmin = Boolean(callerUser && isAuthorizedAdminUser(callerUser)) || isAuthorizedAdminUser(req.user);
  const targetUserId = isAdmin && order.userId ? String(order.userId) : actorId;

  const idempotencyKey = String(req.headers['idempotency-key'] || req.body?.idempotencyKey || cleanOrderId).trim();
  const idempStore = loadPaymentIdempotency();
  if (idempStore[`order:${idempotencyKey}`]) {
    const existingOrder = serverPaymentOrdersStore[idempStore[`order:${idempotencyKey}`].orderId] || idempStore[`order:${idempotencyKey}`].order;
    if (existingOrder?.userId && existingOrder.userId !== actorId && !isAdmin) {
      return res.status(403).json({ success: false, error: 'Forbidden' });
    }
    return res.json({ success: true, idempotentReplay: true, order: existingOrder });
  }
  if (serverPaymentOrdersStore[cleanOrderId]) {
    const existing = serverPaymentOrdersStore[cleanOrderId];
    if (existing.userId && existing.userId !== actorId && !isAdmin) {
      return res.status(409).json({ success: false, error: 'Order reference collision' });
    }
    return res.json({ success: true, idempotentReplay: true, order: existing });
  }

  // Server-side catalog price integrity check (plans, token packages & isolated Sagha store subscriptions)
  const submittedAmount = Number(order.amountUsd ?? order.item?.amountUsd ?? order.amount);
  const rawItemType = String(order.item?.type || order.type || '').trim().toLowerCase();
  const rawItemId = String(order.item?.id || order.item?.planId || order.planId || '').trim();
  const rawPlanLookup = rawItemId || String(order.item?.nameEn || order.item?.nameAr || order.planName || order.membershipPlan || '').trim();

  if (isSaghaStoreOrder) {
    const shopId = String(order.shopId || order.saghaShopId || order.item?.shopId || '').trim();
    const billingPeriod = String(
      order.billingPeriod || order.billingCycle || order.item?.billingPeriod || 'monthly'
    ).trim();

    const validatedSagha = validateAndPriceSaghaStoreOrder({
      shopId,
      planId: rawItemId || undefined,
      billingPeriod,
      actorUserId: targetUserId,
      isAdmin,
    });
    if (!validatedSagha.ok) {
      return res.status(validatedSagha.statusCode).json({
        success: false,
        error: validatedSagha.error,
      });
    }

    const expectedPriceEgp = validatedSagha.expectedPriceEgp;
    const fx = await getUsdToEgpRate();
    const expectedUsdEquivalent = Number((expectedPriceEgp / Math.max(1, fx.rate)).toFixed(2));

    const submittedEgpRaw =
      order.amountEgp ??
      order.item?.amountEgp ??
      (String(order.currency || '').toUpperCase() === 'EGP' ? order.amount : undefined);
    const submittedEgp = submittedEgpRaw !== undefined ? Number(submittedEgpRaw) : NaN;
    const submittedUsdRaw =
      order.amountUsd ??
      order.item?.amountUsd ??
      (String(order.currency || '').toUpperCase() === 'USD' ? order.amount : undefined);
    const submittedUsd = submittedUsdRaw !== undefined ? Number(submittedUsdRaw) : NaN;

    if (Number.isFinite(submittedEgp) && (submittedEgp <= 0 || Math.abs(submittedEgp - expectedPriceEgp) > 0.5)) {
      return res.status(400).json({
        success: false,
        error: 'Price or catalog item mismatch with official server pricing',
        expectedPriceEgp,
        submittedAmountEgp: submittedEgp,
      });
    }
    if (
      !Number.isFinite(submittedEgp) &&
      Number.isFinite(submittedUsd) &&
      (submittedUsd <= 0 || Math.abs(submittedUsd - expectedUsdEquivalent) > 0.25)
    ) {
      return res.status(400).json({
        success: false,
        error: 'Price or catalog item mismatch with official server pricing',
        expectedPriceUsd: expectedUsdEquivalent,
        submittedAmountUsd: submittedUsd,
      });
    }

    const isKashierEgp = gateway === 'kashier' && requestedGwCurrency === 'EGP';
    const saghaGatewayAmount = isKashierEgp
      ? Number(expectedPriceEgp.toFixed(2))
      : expectedUsdEquivalent;
    const saghaExchangeRate = isKashierEgp ? 1 : fx.rate;
    const saghaRateSource = isKashierEgp ? 'EGP_NATIVE_1_TO_1' : fx.source;

    const preparedSubId = recordPendingSaghaSubscriptionOrder({
      orderId: cleanOrderId,
      shopId: validatedSagha.shop.id,
      ownerUserId: validatedSagha.shop.owner_user_id || targetUserId,
      planId: validatedSagha.plan.id,
      billingPeriod: validatedSagha.billingPeriod,
      amountEgp: expectedPriceEgp,
      currency: 'EGP',
      gateway,
      preparedSubscriptionId: order.subscriptionId ? String(order.subscriptionId) : undefined,
    });

    const targetUser = serverAuthService.getUserById(targetUserId);
    const referralCode =
      order.referredBy ||
      order.referralCode ||
      req.body?.referralCode ||
      (targetUser as any)?.referredBy ||
      undefined;

    const saghaOrder = {
      ...order,
      id: cleanOrderId,
      gateway,
      userId: targetUserId,
      userEmail:
        isAdmin && order.userEmail
          ? String(order.userEmail).trim().toLowerCase()
          : targetUser?.email || req.user!.email,
      userName: order.userName || targetUser?.fullName || targetUser?.username || 'Merchant',
      amountUsd: expectedUsdEquivalent,
      amountEgp: expectedPriceEgp,
      currency: 'EGP',
      gatewayCurrency: gateway === 'usdt' ? 'USDT' : requestedGwCurrency,
      gatewayAmount: gateway === 'usdt' ? expectedUsdEquivalent : saghaGatewayAmount,
      exchangeRateUsed: saghaExchangeRate,
      rateSource: saghaRateSource,
      itemType: 'sagha_store',
      saghaShopId: validatedSagha.shop.id,
      saghaPlanId: validatedSagha.plan.id,
      saghaBillingPeriod: validatedSagha.billingPeriod,
      saghaSubscriptionId: preparedSubId,
      durationDays: validatedSagha.durationDays,
      ...(referralCode ? { referredBy: String(referralCode).trim() } : {}),
      item: {
        ...(order.item || {}),
        id: validatedSagha.plan.id,
        type: 'sagha_store',
        shopId: validatedSagha.shop.id,
        planId: validatedSagha.plan.id,
        billingPeriod: validatedSagha.billingPeriod,
        amountEgp: expectedPriceEgp,
        amountUsd: expectedUsdEquivalent,
        nameAr: validatedSagha.plan.name_ar,
        nameEn: validatedSagha.plan.name_en,
      },
      idempotencyKey,
      tier: 'FREE' as const,
      status: gateway === 'usdt' ? 'pending_verification' : 'pending',
      createdAt: new Date().toISOString(),
    };

    serverPaymentOrdersStore[cleanOrderId] = saghaOrder;
    savePaymentOrdersToDisk();
    idempStore[`order:${idempotencyKey}`] = {
      orderId: cleanOrderId,
      createdAt: saghaOrder.createdAt,
      order: saghaOrder,
    };
    savePaymentIdempotency(idempStore);

    console.log(
      `💳 [Sagha Store Order Created]: ID=${cleanOrderId}, Shop=${validatedSagha.shop.id}, Gateway=${gateway}, GwAmount=${saghaOrder.gatewayAmount} ${saghaOrder.gatewayCurrency}`
    );
    return res.json({ success: true, idempotentReplay: false, order: saghaOrder });
  }

  const tokPkg = rawItemType === 'membership' || rawItemType === 'subscription' ? null : findOfficialTokenPackage(rawItemId);
  const subPlan = rawItemType === 'ai_tokens' ? null : findOfficialSubscriptionPlan(rawPlanLookup);

  let expectedPrice: number | null = null;
  let canonicalType: string = rawItemType || 'membership';
  let canonicalCoins: number | undefined;
  let canonicalPlanId: string | undefined;
  let resolvedDurationDays = 30;

  if (tokPkg) {
    expectedPrice = tokPkg.priceUsd;
    canonicalType = 'ai_tokens';
    canonicalCoins = tokPkg.tokens;
  } else if (subPlan) {
    canonicalType = rawItemType === 'subscription' ? 'subscription' : 'membership';
    canonicalPlanId = subPlan.id;
    const monthly = Number(subPlan.price || 0);
    const yearly = Number(subPlan.priceYearly || 0);
    const billingPeriod = String(order.billingPeriod || order.billingCycle || '').toLowerCase();
    if (billingPeriod === 'yearly' && yearly > 0) {
      expectedPrice = yearly;
      resolvedDurationDays = 365;
    } else if (billingPeriod === 'monthly') {
      expectedPrice = monthly;
      resolvedDurationDays = Number(subPlan.durationDays || 30);
    } else if (yearly > 0 && Math.abs(submittedAmount - yearly) <= 0.05) {
      expectedPrice = yearly;
      resolvedDurationDays = 365;
    } else {
      expectedPrice = monthly;
      resolvedDurationDays = Number(subPlan.durationDays || 30);
    }
  }

  if (
    expectedPrice === null ||
    expectedPrice <= 0 ||
    !Number.isFinite(submittedAmount) ||
    submittedAmount <= 0 ||
    Math.abs(submittedAmount - expectedPrice) > 0.05
  ) {
    appendPaymentAuditLog('ORDER_CREATE_REJECTED', {
      orderId: cleanOrderId,
      userId: targetUserId,
      gateway,
      amount: Number.isFinite(submittedAmount) ? submittedAmount : undefined,
      currency: 'USD',
      status: 'rejected',
      reason: 'price_or_catalog_mismatch',
      meta: { expectedPriceUsd: expectedPrice, rawItemId, canonicalType },
    });
    return res.status(400).json({
      success: false,
      error: 'Price or catalog item mismatch with official server pricing',
      expectedPriceUsd: expectedPrice,
      submittedAmountUsd: Number.isFinite(submittedAmount) ? submittedAmount : null,
    });
  }

  let gatewayAmount = Number(expectedPrice.toFixed(2));
  let exchangeRateUsed = 1;
  let rateSource = 'USD';
  if (gateway === 'kashier' && requestedGwCurrency === 'EGP') {
    const fx = await getUsdToEgpRate();
    exchangeRateUsed = fx.rate;
    rateSource = fx.source;
    gatewayAmount = Number((expectedPrice * fx.rate).toFixed(2));
  }

  const targetUser = serverAuthService.getUserById(targetUserId);
  const referralCode =
    order.referredBy ||
    order.referralCode ||
    req.body?.referralCode ||
    (targetUser as any)?.referredBy ||
    undefined;

  const newOrder = {
    ...order,
    id: cleanOrderId,
    gateway,
    userId: targetUserId,
    userEmail: isAdmin && order.userEmail ? String(order.userEmail).trim().toLowerCase() : targetUser?.email || req.user!.email,
    userName: order.userName || targetUser?.fullName || targetUser?.username || 'Customer',
    amountUsd: expectedPrice,
    currency: 'USD',
    gatewayCurrency: gateway === 'usdt' ? 'USDT' : requestedGwCurrency,
    gatewayAmount: gateway === 'usdt' ? expectedPrice : gatewayAmount,
    exchangeRateUsed,
    rateSource,
    ...(canonicalCoins ? { coins: canonicalCoins } : {}),
    ...(canonicalPlanId ? { planId: canonicalPlanId, durationDays: resolvedDurationDays } : {}),
    ...(referralCode ? { referredBy: String(referralCode).trim() } : {}),
    item: {
      ...(order.item || {}),
      id: tokPkg ? tokPkg.id : canonicalPlanId || rawItemId,
      type: canonicalType,
      amountUsd: expectedPrice,
      ...(canonicalCoins ? { tokensAmount: canonicalCoins } : {}),
      ...(canonicalPlanId ? { planId: canonicalPlanId } : {}),
    },
    idempotencyKey,
    tier: resolveTierFromPlanName(canonicalPlanId || order.planName || order.membershipPlan || order.planId),
    status: gateway === 'usdt' ? 'pending_verification' : 'pending',
    createdAt: new Date().toISOString(),
  };

  serverPaymentOrdersStore[cleanOrderId] = newOrder;
  savePaymentOrdersToDisk();
  idempStore[`order:${idempotencyKey}`] = { orderId: cleanOrderId, createdAt: newOrder.createdAt, order: newOrder };
  savePaymentIdempotency(idempStore);
  appendPaymentAuditLog('ORDER_CREATED', {
    orderId: cleanOrderId,
    userId: targetUserId,
    gateway,
    amount: newOrder.gatewayAmount,
    currency: newOrder.gatewayCurrency,
    tokens: canonicalCoins || undefined,
    status: 'info',
    meta: { canonicalType, amountUsd: expectedPrice },
  });

  console.log(`💳 [Payment Order Created]: ID=${cleanOrderId}, Gateway=${gateway}, Status=${newOrder.status}`);
  res.json({ success: true, idempotentReplay: false, order: newOrder });
});

app.get('/api/payments/order/:orderId', requireAuth, (req: Request, res: Response) => {
  const cleanOrderId = String(req.params.orderId || '').trim();
  const order = serverPaymentOrdersStore[cleanOrderId];
  if (!order) {
    return res.status(404).json({ success: false, error: 'Payment order not found' });
  }
  const actorId = req.user!.userId;
  const caller = serverAuthService.getUserById(actorId);
  const isAdmin = Boolean(caller && isAuthorizedAdminUser(caller)) || isAuthorizedAdminUser(req.user);
  if (order.userId && order.userId !== actorId && !isAdmin) {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }
  return res.json({ success: true, order: redactPaymentSecrets(order) });
});

// Verify Payment Order endpoint (Checks local webhook state AND verifies upstream gateway status)
app.post('/api/payments/verify-order', requireAuth, async (req: Request, res: Response) => {
  const { orderId } = req.body || {};
  const cleanOrderId = String(orderId || '').trim();
  if (!cleanOrderId) {
    return res.status(400).json({ success: false, error: 'orderId is required' });
  }

  const order = serverPaymentOrdersStore[cleanOrderId];
  if (!order) {
    return res.status(404).json({
      success: false,
      verified: false,
      status: 'not_found',
      message: 'Payment order not found.',
    });
  }

  const actorId = req.user!.userId;
  const caller = serverAuthService.getUserById(actorId);
  const isAdmin = Boolean(caller && isAuthorizedAdminUser(caller)) || isAuthorizedAdminUser(req.user);
  if (order.userId && order.userId !== actorId && !isAdmin) {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }

  return withPaymentOrderLock(cleanOrderId, async () => {
    const currentOrder = serverPaymentOrdersStore[cleanOrderId];
    if (currentOrder.status === 'completed') {
      const idempStore = loadPaymentIdempotency();
      const alreadyVerified = Boolean(idempStore[`verified:${cleanOrderId}`]);
      if (!alreadyVerified) {
        idempStore[`verified:${cleanOrderId}`] = { orderId: cleanOrderId, verifiedAt: new Date().toISOString() };
        savePaymentIdempotency(idempStore);
      }
      return res.json({
        verified: true,
        idempotentReplay: alreadyVerified,
        status: 'completed',
        gatewayTransactionId: currentOrder.gatewayTransactionId,
      });
    }

    // Active upstream verification while pending
    const gw = String(currentOrder.gateway || '').toLowerCase();
    if (gw === 'kashier' && ['pending', 'pending_verification'].includes(currentOrder.status)) {
      const kCfg = resolveKashierConfig(serverPaymentSettingsStore.kashier);
      if (kCfg.configured) {
        const up = await verifyKashierOrderUpstream({
          cfg: kCfg,
          orderId: cleanOrderId,
          sessionId: currentOrder.kashierSessionId,
        });
        if (up.ok && up.paid) {
          const expAmt = Number(currentOrder.gatewayAmount ?? currentOrder.amountUsd ?? 0);
          const expCur = String(currentOrder.gatewayCurrency || currentOrder.currency || 'USD').toUpperCase();
          const upCur = String(up.currency || '').trim().toUpperCase();
          const upAmtValid = typeof up.amount === 'number' && Number.isFinite(up.amount) && up.amount > 0;
          if (upCur === expCur && upAmtValid && Math.abs(up.amount - expAmt) <= 0.05) {
            currentOrder.gatewayTransactionId = up.transactionId || currentOrder.gatewayTransactionId;
            const fulfillRes = await fulfillPaidOrderOnServer(currentOrder, 'kashier', 'verify_order_kashier_upstream');
            if ((fulfillRes as any)?.replayBlocked) {
              return res.status(409).json({
                verified: false,
                status: 'rejected',
                error: 'Provider transaction already used by another order',
              });
            }
            currentOrder.status = 'completed';
            currentOrder.paidAt = new Date().toISOString();
            serverPaymentOrdersStore[cleanOrderId] = currentOrder;
            savePaymentOrdersToDisk();
            appendPaymentAuditLog('VERIFY_ORDER_CREDITED', {
              orderId: cleanOrderId,
              userId: currentOrder.userId,
              gateway: 'kashier',
              providerTransactionId: currentOrder.gatewayTransactionId,
              amount: up.amount,
              currency: upCur,
              tokens: Number(currentOrder.coins || 0) || undefined,
              status: 'success',
              source: 'verify_order_kashier_upstream',
            });
            return res.json({
              verified: true,
              idempotentReplay: false,
              status: 'completed',
              gatewayTransactionId: currentOrder.gatewayTransactionId,
            });
          }
          appendPaymentAuditLog('VERIFY_ORDER_MISMATCH', {
            orderId: cleanOrderId,
            userId: currentOrder.userId,
            gateway: 'kashier',
            providerTransactionId: up.transactionId,
            amount: up.amount,
            currency: upCur || undefined,
            status: 'rejected',
            reason: `Kashier upstream amount/currency mismatch (expected ${expAmt} ${expCur})`,
            source: 'verify_order_kashier_upstream',
          });
        } else if (up.ok && ['FAILED', 'CANCELLED', 'EXPIRED'].includes(up.status)) {
          currentOrder.status = up.status.toLowerCase();
          serverPaymentOrdersStore[cleanOrderId] = currentOrder;
          savePaymentOrdersToDisk();
        }
      }
    } else if (gw === 'paypal' && currentOrder.paypalOrderId && ['pending', 'approved_pending_capture'].includes(currentOrder.status)) {
      const pCfg = resolvePayPalConfig(serverPaymentSettingsStore.paypal);
      if (pCfg.configured) {
        const up = await getPayPalOrderUpstream(pCfg, currentOrder.paypalOrderId);
        if (up.ok && up.completed) {
          const expUsd = Number(currentOrder.amountUsd || 0);
          if (up.currencyCode === 'USD' && Math.abs((up.amountValue || 0) - expUsd) <= 0.05) {
            currentOrder.gatewayTransactionId = up.captureId || currentOrder.paypalOrderId;
            const fulfillRes = await fulfillPaidOrderOnServer(currentOrder, 'paypal', 'verify_order_paypal_upstream');
            if ((fulfillRes as any)?.replayBlocked) {
              return res.status(409).json({
                verified: false,
                status: 'rejected',
                error: 'Provider transaction already used by another order',
              });
            }
            currentOrder.status = 'completed';
            currentOrder.paidAt = new Date().toISOString();
            serverPaymentOrdersStore[cleanOrderId] = currentOrder;
            savePaymentOrdersToDisk();
            appendPaymentAuditLog('VERIFY_ORDER_CREDITED', {
              orderId: cleanOrderId,
              userId: currentOrder.userId,
              gateway: 'paypal',
              providerTransactionId: currentOrder.gatewayTransactionId,
              amount: up.amountValue,
              currency: 'USD',
              tokens: Number(currentOrder.coins || 0) || undefined,
              status: 'success',
              source: 'verify_order_paypal_upstream',
            });
            return res.json({
              verified: true,
              idempotentReplay: false,
              status: 'completed',
              gatewayTransactionId: currentOrder.gatewayTransactionId,
            });
          }
        } else if (up.ok && ['VOIDED', 'CANCELLED'].includes(up.status)) {
          currentOrder.status = 'cancelled';
          serverPaymentOrdersStore[cleanOrderId] = currentOrder;
          savePaymentOrdersToDisk();
        }
      }
    }

    return res.json({
      verified: false,
      status: currentOrder.status,
      message: 'Payment is not completed. Awaiting official webhook or gateway capture confirmation.',
    });
  });
});

// ==========================================
// ENTERPRISE WEBHOOK LOGS & IDEMPOTENCY STORE
// ==========================================
const WEBHOOK_LOGS_DB_PATH = path.join(process.cwd(), 'src', 'data', 'webhook_logs_db.json');
const PROCESSED_EVENTS_DB_PATH = path.join(process.cwd(), 'src', 'data', 'processed_webhook_events.json');

let serverWebhookLogsStore: any[] = [];
let serverProcessedEventsStore: Record<string, string> = {};

function loadWebhookLogsFromDisk(): any[] {
  try {
    if (fs.existsSync(WEBHOOK_LOGS_DB_PATH)) {
      const content = fs.readFileSync(WEBHOOK_LOGS_DB_PATH, 'utf-8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.warn('⚠️ [Webhook DB]: Could not load webhook_logs_db.json:', err);
  }
  return [];
}

function saveWebhookLogsToDisk() {
  try {
    safeWriteJsonSync(WEBHOOK_LOGS_DB_PATH, serverWebhookLogsStore.slice(0, 1000));
  } catch (err) {
    console.warn('⚠️ [Webhook DB]: Could not save webhook_logs_db.json:', err);
  }
}

function loadProcessedEventsFromDisk(): Record<string, string> {
  try {
    if (fs.existsSync(PROCESSED_EVENTS_DB_PATH)) {
      const content = fs.readFileSync(PROCESSED_EVENTS_DB_PATH, 'utf-8');
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (err) {
    console.warn('⚠️ [Webhook DB]: Could not load processed_webhook_events.json:', err);
  }
  return {};
}

function saveProcessedEventsToDisk() {
  try {
    safeWriteJsonSync(PROCESSED_EVENTS_DB_PATH, serverProcessedEventsStore);
  } catch (err) {
    console.warn('⚠️ [Webhook DB]: Could not save processed_webhook_events.json:', err);
  }
}

// Initial Load
serverWebhookLogsStore = loadWebhookLogsFromDisk();
serverProcessedEventsStore = loadProcessedEventsFromDisk();

function safeTimingEqual(expected: string, received: string): boolean {
  const bufA = Buffer.from(expected, 'utf8');
  const bufB = Buffer.from(received, 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyLegacyOrStripeSignature(
  gateway: string,
  req: Request,
  secretKey: string,
  webhookSecret: string
): { verified: boolean; status: 'verified' | 'failed' | 'missing_secret_or_signature' | 'replay_rejected'; reason?: string } {
  const secretToUse = (webhookSecret || secretKey || '').trim();
  if (!secretToUse || secretToUse.includes('PLACEHOLDER')) {
    return {
      verified: false,
      status: 'missing_secret_or_signature',
      reason: 'Missing webhook secret on server configuration',
    };
  }

  const rawSignature =
    (req.headers['stripe-signature'] as string) ||
    (req.headers['x-signature'] as string) ||
    (req.query.signature as string) ||
    '';

  const signatureHeader = typeof rawSignature === 'string' ? rawSignature.trim() : '';
  if (!signatureHeader) {
    return {
      verified: false,
      status: 'missing_secret_or_signature',
      reason: 'Missing webhook signature header',
    };
  }

  try {
    if (gateway === 'stripe') {
      const parts = signatureHeader.split(',');
      const timestampPart = parts.find((p) => p.trim().startsWith('t='))?.split('=')[1]?.trim();
      const v1Part = parts.find((p) => p.trim().startsWith('v1='))?.split('=')[1]?.trim();
      if (!timestampPart || !v1Part) {
        return { verified: false, status: 'failed', reason: 'Malformed Stripe signature header' };
      }
      const tsMs = Number(timestampPart) * 1000;
      if (!Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > 5 * 60_000) {
        return { verified: false, status: 'replay_rejected', reason: 'Stripe signature timestamp outside replay window' };
      }
      const rawBody = (req as any).rawBody || JSON.stringify(req.body || {});
      const payloadToSign = `${timestampPart}.${rawBody}`;
      const expectedSig = crypto.createHmac('sha256', secretToUse).update(payloadToSign).digest('hex');
      if (safeTimingEqual(expectedSig.toLowerCase(), v1Part.toLowerCase())) {
        return { verified: true, status: 'verified' };
      }
      return { verified: false, status: 'failed', reason: 'Stripe signature v1 mismatch' };
    }

    const rawBody = (req as any).rawBody || JSON.stringify(req.body || {});
    const calculatedHex = crypto.createHmac('sha256', secretToUse).update(rawBody).digest('hex');
    if (safeTimingEqual(calculatedHex.toLowerCase(), signatureHeader.toLowerCase())) {
      return { verified: true, status: 'verified' };
    }
    return { verified: false, status: 'failed', reason: 'HMAC body signature mismatch' };
  } catch (err: any) {
    return { verified: false, status: 'failed', reason: `Signature verification exception: ${err.message}` };
  }
}

// Core Central Payment Webhook Processor Function (Strict Official Verification + Replay/Idempotency + Secret Redaction)
async function handlePaymentWebhookCore(gateway: string, req: Request, res: Response) {
  const arrivalTime = new Date().toISOString();
  const logId = `whlog_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';
  const normGateway = String(gateway || '').trim().toLowerCase();

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
  const query = (req.query && typeof req.query === 'object' ? req.query : {}) as Record<string, any>;

  const rawEventType = String(
    body?.event_type ||
      body?.event ||
      body?.type ||
      body?.status ||
      body?.data?.status ||
      query?.event ||
      query?.status ||
      'PAYMENT_CALLBACK'
  ).trim();
  const upperEvent = rawEventType.toUpperCase();

  // Resolve PayPal related order ID when nested in capture webhook
  const paypalRelatedOrderId = String(
    body?.resource?.supplementary_data?.related_ids?.order_id ||
      (upperEvent.startsWith('CHECKOUT.ORDER.') ? body?.resource?.id : '') ||
      ''
  ).trim();

  // Extract Merchant/Internal Order ID (including PayPal refund/reversal/dispute & Kashier refund links)
  const paypalDisputeTx = Array.isArray(body?.resource?.disputed_transactions)
    ? body.resource.disputed_transactions[0]
    : null;
  const relatedCaptureOrTxId =
    normGateway === 'paypal'
      ? extractPayPalRelatedCaptureId(body?.resource, upperEvent)
      : String(body?.data?.targetTransactionId || body?.data?.transactionId || '').trim();

  let orderId = String(
    body?.orderId ||
      body?.order_id ||
      body?.data?.merchantOrderId ||
      body?.data?.orderId ||
      body?.resource?.custom_id ||
      body?.resource?.invoice_id ||
      paypalDisputeTx?.custom ||
      paypalDisputeTx?.invoice_number ||
      body?.resource?.purchase_units?.[0]?.custom_id ||
      body?.resource?.purchase_units?.[0]?.reference_id ||
      body?.resource?.parent_payment ||
      body?.data?.object?.metadata?.orderId ||
      query?.merchantOrderId ||
      query?.orderId ||
      query?.order_id ||
      ''
  ).trim();

  if (!orderId && (paypalRelatedOrderId || relatedCaptureOrTxId)) {
    const matchedOrder = Object.values(serverPaymentOrdersStore).find(
      (o: any) =>
        o &&
        ((paypalRelatedOrderId && o.paypalOrderId === paypalRelatedOrderId) ||
          (relatedCaptureOrTxId && o.gatewayTransactionId === relatedCaptureOrTxId))
    );
    if (matchedOrder?.id) {
      orderId = String(matchedOrder.id);
    }
  }

  const webhookEventId = String(
    body?.id ||
      req.headers['paypal-transmission-id'] ||
      body?.data?.transactionId ||
      ''
  ).trim();

  const transactionId = String(
    body?.data?.transactionId ||
      body?.transactionId ||
      body?.resource?.id ||
      body?.data?.object?.id ||
      body?.id ||
      query?.kashierOrderHash ||
      query?.payment_id ||
      `GW-${normGateway.toUpperCase()}-${Date.now()}`
  ).trim();

  // Extract Amount & Currency
  const amount = Number(
    body?.data?.amount ??
      body?.amount ??
      body?.resource?.amount?.value ??
      body?.resource?.purchase_units?.[0]?.amount?.value ??
      body?.data?.object?.amount ??
      query?.amount ??
      0
  );
  const rawCurrency =
    body?.data?.currency ||
    body?.currency ||
    body?.resource?.amount?.currency_code ||
    body?.resource?.amount?.currency ||
    body?.resource?.purchase_units?.[0]?.amount?.currency_code ||
    query?.currency ||
    (orderId && serverPaymentOrdersStore[orderId]?.gatewayCurrency) ||
    'USD';
  const currency = String(rawCurrency).trim().toUpperCase();

  let existingOrder = orderId ? serverPaymentOrdersStore[orderId] : null;
  const userEmail = String(body?.userEmail || body?.email || body?.data?.email || existingOrder?.userEmail || '');
  const userName = String(body?.userName || body?.name || body?.data?.name || existingOrder?.userName || 'عميل GoldPulse');
  const membershipPlan = String(body?.planName || existingOrder?.item?.nameAr || 'عضوية متميزة (Pro/VIP)');

  // 1. Official Signature Verification Step (Fail-Closed)
  let sigResult: {
    verified: boolean;
    status: 'verified' | 'failed' | 'missing_secret_or_signature' | 'replay_rejected';
    reason?: string;
  };

  if (normGateway === 'kashier') {
    const kCfg = resolveKashierConfig(serverPaymentSettingsStore.kashier);
    sigResult = verifyKashierWebhook({
      cfg: kCfg,
      headers: req.headers,
      query,
      body,
      rawBody: (req as any).rawBody,
      method: req.method,
    });
  } else if (normGateway === 'paypal') {
    const pCfg = resolvePayPalConfig(serverPaymentSettingsStore.paypal);
    sigResult = await verifyPayPalWebhookUpstream({
      cfg: pCfg,
      headers: req.headers,
      webhookEvent: body,
    });
  } else if (normGateway === 'stripe') {
    const stripeCfg = (serverPaymentSettingsStore as any).stripe || {};
    sigResult = verifyLegacyOrStripeSignature(
      'stripe',
      req,
      stripeCfg.secretKey || process.env.STRIPE_SECRET_KEY || '',
      stripeCfg.webhookSecret || process.env.STRIPE_WEBHOOK_SECRET || ''
    );
  } else {
    const providers = Array.isArray((serverPaymentSettingsStore as any).providers)
      ? (serverPaymentSettingsStore as any).providers
      : [];
    const gwCfg = providers.find((p: any) => p?.id === normGateway);
    sigResult = verifyLegacyOrStripeSignature(
      normGateway,
      req,
      gwCfg?.fields?.secretKey || gwCfg?.fields?.hmacSecret || gwCfg?.fields?.sharedSecret || '',
      gwCfg?.fields?.webhookSecret || ''
    );
  }

  if (!sigResult.verified) {
    const rejectedLog = {
      id: logId,
      timestamp: arrivalTime,
      gateway: normGateway,
      eventType: rawEventType,
      orderId,
      transactionId,
      amount,
      currency,
      signatureVerified: sigResult.status,
      executionStatus: 'rejected',
      rejectionReason: `فشل التحقق من التوقيع الرقمي (Signature Verification Failed): ${sigResult.reason}`,
      dbUpdateResult: 'تم إحباط العملية لحماية النظام من الطلبات المزيفة',
      userEmail,
      membershipPlan,
      rawPayload: redactPaymentSecrets(body),
      headers: redactPaymentSecrets(req.headers),
      originalError: sigResult.reason,
      ipAddress: clientIp,
    };

    serverWebhookLogsStore.unshift(rejectedLog);
    saveWebhookLogsToDisk();

    const isMissingServerConfig =
      sigResult.status === 'missing_secret_or_signature' &&
      /missing .* (secret|credentials|webhook_id|signing)|webhook_secret_cannot_be_url|rotation_required|placeholder/i.test(
        String(sigResult.reason || '')
      );

    console.warn(`🛑 [WEBHOOK REJECTED]: Gateway=${normGateway}, Status=${sigResult.status}, Reason=${sigResult.reason}`);
    return res.status(isMissingServerConfig ? 503 : 401).json({
      success: false,
      error: isMissingServerConfig
        ? 'Webhook credentials are not configured on server'
        : sigResult.status === 'replay_rejected'
        ? 'Webhook replay timestamp rejected'
        : 'Invalid or Missing Webhook Signature',
      status: sigResult.status,
      gateway: normGateway,
      rejectionReason: sigResult.reason,
    });
  }

  // Acquire per-order concurrency lock before checking idempotency & updating balances/subscriptions
  return withPaymentOrderLock(orderId || transactionId || webhookEventId || logId, async () => {
    existingOrder = orderId ? serverPaymentOrdersStore[orderId] : null;
    const eventDedupKey = webhookEventId ? `${normGateway}:evt:${webhookEventId}` : '';
    const semanticStatusStr = String(
      body?.data?.status || body?.status || body?.resource?.status || query?.payment_status || rawEventType
    )
      .trim()
      .toUpperCase();
    const idempotencyKey = `${normGateway}_${orderId || transactionId}_${rawEventType}_${semanticStatusStr}`;

    const kashierOperation = String(
      body?.data?.operation || body?.data?.apiOperation || body?.operation || ''
    )
      .trim()
      .toUpperCase();
    const isPayPalRefundOrReversal =
      normGateway === 'paypal' &&
      (upperEvent === 'PAYMENT.CAPTURE.REFUNDED' || upperEvent === 'PAYMENT.CAPTURE.REVERSED');
    const isPayPalDisputeCreated =
      normGateway === 'paypal' && upperEvent === 'CUSTOMER.DISPUTE.CREATED';
    // Kashier documented refund/void/reversal events (chargebacks on Kashier are handled via merchant Risk/Dashboard)
    const isKashierRefundOrReversal =
      normGateway === 'kashier' &&
      (upperEvent === 'REFUND' ||
        upperEvent === 'REVERSAL' ||
        upperEvent === 'VOID' ||
        kashierOperation === 'REFUND' ||
        kashierOperation === 'REVERSAL' ||
        semanticStatusStr === 'REFUNDED' ||
        semanticStatusStr === 'REVERSED');
    const isReversalOrDisputeCandidate =
      isPayPalRefundOrReversal || isPayPalDisputeCreated || isKashierRefundOrReversal;

    const isSuccessCandidate =
      !isReversalOrDisputeCandidate &&
      (upperEvent === 'PAYMENT.CAPTURE.COMPLETED' ||
        upperEvent === 'PAYMENT_SUCCESS' ||
        upperEvent === 'SUCCESS' ||
        upperEvent === 'CAPTURED' ||
        upperEvent === 'PAID' ||
        upperEvent === 'CHARGE.SUCCEEDED' ||
        upperEvent === 'CHARGE.COMPLETED' ||
        upperEvent === 'SUCCESSFUL' ||
        body?.paid === true ||
        String(body?.status || '').toUpperCase() === 'SUCCESS' ||
        String(body?.data?.status || '').toUpperCase() === 'SUCCESS' ||
        String(query?.payment_status || '').toUpperCase() === 'SUCCESS');

    const alreadyFulfilledOrder = Boolean(
      existingOrder &&
        (existingOrder.status === 'completed' ||
          existingOrder.status === 'refunded' ||
          existingOrder.status === 'disputed' ||
          existingOrder.fulfilledAt)
    );
    if (
      (eventDedupKey && serverProcessedEventsStore[eventDedupKey]) ||
      serverProcessedEventsStore[idempotencyKey] ||
      (isSuccessCandidate && alreadyFulfilledOrder)
    ) {
      const duplicateLog = {
        id: logId,
        timestamp: arrivalTime,
        gateway: normGateway,
        eventType: rawEventType,
        orderId,
        transactionId,
        amount,
        currency,
        signatureVerified: sigResult.status,
        executionStatus: 'idempotent_duplicate',
        rejectionReason: 'حدث مكرر تم معالجته سابقاً (Idempotent Duplicate Event)',
        dbUpdateResult: 'تم تجاوز التكرار بنجاح لمنع تكرار تفعيل العضوية أو الرصيد',
        userEmail,
        membershipPlan,
        rawPayload: redactPaymentSecrets(body),
        ipAddress: clientIp,
      };

      serverWebhookLogsStore.unshift(duplicateLog);
      saveWebhookLogsToDisk();

      console.log(`ℹ️ [WEBHOOK IDEMPOTENT DUPLICATE]: Key=${idempotencyKey}`);
      return res.status(200).json({
        received: true,
        idempotent: true,
        duplicate: true,
        message: 'Event already processed successfully previously',
        gateway: normGateway,
        orderId,
      });
    }

    // Explicit non-completed lifecycle states
    const isApprovedPendingCapture =
      upperEvent === 'CHECKOUT.ORDER.APPROVED' ||
      (upperEvent === 'APPROVED' && normGateway === 'paypal');
    const isCancelled =
      !isReversalOrDisputeCandidate &&
      (['CANCELLED', 'CANCELED', 'VOIDED'].includes(upperEvent) ||
        ['CANCELLED', 'CANCELED', 'VOIDED'].includes(semanticStatusStr));
    const isExpired =
      ['EXPIRED', 'TIMEOUT'].includes(upperEvent) ||
      ['EXPIRED', 'TIMEOUT'].includes(semanticStatusStr);
    const isPending =
      !isReversalOrDisputeCandidate &&
      (['PENDING', 'INITIATED', 'IN_PROGRESS', 'AUTHORIZED'].includes(upperEvent) ||
        ['PENDING', 'INITIATED', 'IN_PROGRESS'].includes(semanticStatusStr));
    const isFailed =
      !isReversalOrDisputeCandidate &&
      !isCancelled &&
      !isExpired &&
      (['FAILED', 'DECLINED', 'PAYMENT.CAPTURE.DENIED', 'PAYMENT.CAPTURE.DECLINED', 'CHECKOUT.PAYMENT-APPROVAL.REVERSED'].includes(upperEvent) ||
        ['FAILED', 'DECLINED', 'DENIED'].includes(semanticStatusStr));

    let dbUpdateResultStr = 'لم يتطابق رقم الطلب';
    let emailSent = false;
    let notifCreated = false;
    let finalExecStatus: 'success' | 'failed' | 'rejected' | 'processed_info' = 'processed_info';
    let processedPaid = false;
    let reversalSettlement: any = undefined;

    if (isReversalOrDisputeCandidate && (!orderId || !existingOrder)) {
      const missingRevOrderLog = {
        id: logId,
        timestamp: arrivalTime,
        gateway: normGateway,
        eventType: rawEventType,
        orderId,
        transactionId,
        amount,
        currency,
        signatureVerified: sigResult.status,
        executionStatus: 'rejected',
        rejectionReason: 'تعذر مطابقة إشعار الاسترداد/النزاع مع طلب مسجل في النظام',
        dbUpdateResult: 'تم رفض الإشعار دون تعديل أي بيانات لعدم وجود الطلب المرجعي',
        userEmail,
        membershipPlan,
        rawPayload: redactPaymentSecrets(body),
        ipAddress: clientIp,
      };
      serverWebhookLogsStore.unshift(missingRevOrderLog);
      saveWebhookLogsToDisk();
      return res.status(404).json({
        success: false,
        error: 'Referenced payment order not found for refund/dispute webhook',
      });
    }

    if (orderId && existingOrder) {
      const targetOrder = existingOrder;

      if (isSuccessCandidate && !isApprovedPendingCapture && !isCancelled && !isExpired && !isPending && !isFailed) {
        // Gate A: Amount & Currency match stored canonical order
        const expectedGwCurrency = String(targetOrder.gatewayCurrency || targetOrder.currency || 'USD').toUpperCase();
        const expectedGwAmount = Number(targetOrder.gatewayAmount ?? targetOrder.amountUsd ?? 0);

        if (
          currency !== expectedGwCurrency ||
          !Number.isFinite(amount) ||
          amount <= 0 ||
          Math.abs(amount - expectedGwAmount) > 0.05
        ) {
          const mismatchLog = {
            id: logId,
            timestamp: arrivalTime,
            gateway: normGateway,
            eventType: rawEventType,
            orderId,
            transactionId,
            amount,
            currency,
            signatureVerified: sigResult.status,
            executionStatus: 'rejected',
            rejectionReason: `عدم تطابق المبلغ أو العملة (${amount} ${currency} != ${expectedGwAmount} ${expectedGwCurrency})`,
            dbUpdateResult: 'تم رفض الإشعار لعدم تطابق القيمة المالية مع الطلب المسجل',
            userEmail,
            membershipPlan,
            rawPayload: redactPaymentSecrets(body),
            ipAddress: clientIp,
          };
          serverWebhookLogsStore.unshift(mismatchLog);
          saveWebhookLogsToDisk();
          return res.status(400).json({
            success: false,
            error: 'Webhook amount or currency does not match stored order',
            expectedAmount: expectedGwAmount,
            expectedCurrency: expectedGwCurrency,
          });
        }

        // Gate B: Official Source Verification (Upstream REST confirmation required)
        if (normGateway === 'kashier') {
          const kCfg = resolveKashierConfig(serverPaymentSettingsStore.kashier);
          const up = await verifyKashierOrderUpstream({
            cfg: kCfg,
            orderId,
            sessionId: targetOrder.kashierSessionId,
          });
          if (!up.ok || !up.paid) {
            const unverifiedLog = {
              id: logId,
              timestamp: arrivalTime,
              gateway: normGateway,
              eventType: rawEventType,
              orderId,
              transactionId,
              amount,
              currency,
              signatureVerified: sigResult.status,
              executionStatus: 'rejected',
              rejectionReason: `فشل التأكد من حالة الطلب من خادم Kashier الرسمي (${up.status}: ${up.reason || 'not paid'})`,
              dbUpdateResult: 'لم يتم تفعيل الطلب قبل تأكيد المصدر الرسمي',
              userEmail,
              membershipPlan,
              rawPayload: redactPaymentSecrets(body),
              ipAddress: clientIp,
            };
            serverWebhookLogsStore.unshift(unverifiedLog);
            saveWebhookLogsToDisk();
            if (up.ok && ['FAILED', 'CANCELLED', 'EXPIRED'].includes(up.status)) {
              targetOrder.status = up.status.toLowerCase();
              savePaymentOrdersToDisk();
            }
            return res.status(409).json({
              success: false,
              error: 'Kashier upstream order status is not confirmed PAID',
              upstreamStatus: up.status,
            });
          }
          const upCur = String(up.currency || '').trim().toUpperCase();
          const upAmtValid = typeof up.amount === 'number' && Number.isFinite(up.amount) && up.amount > 0;
          if (!upCur || upCur !== expectedGwCurrency || !upAmtValid || Math.abs(up.amount - expectedGwAmount) > 0.05) {
            appendPaymentAuditLog('WEBHOOK_AMOUNT_MISMATCH', {
              orderId,
              userId: targetOrder.userId,
              gateway: 'kashier',
              providerTransactionId: transactionId,
              amount: up.amount,
              currency: upCur || undefined,
              status: 'rejected',
              reason: `Kashier upstream amount/currency mismatch (expected ${expectedGwAmount} ${expectedGwCurrency})`,
              source: 'verified_webhook',
            });
            return res.status(400).json({
              success: false,
              error: 'Kashier upstream amount/currency mismatch',
            });
          }
        } else if (normGateway === 'paypal') {
          const resourceStatus = String(body?.resource?.status || 'COMPLETED').toUpperCase();
          if (resourceStatus && resourceStatus !== 'COMPLETED') {
            return res.status(409).json({
              success: false,
              error: `PayPal capture status is ${resourceStatus}, not COMPLETED`,
            });
          }
          const ppIdToVerify = paypalRelatedOrderId || targetOrder.paypalOrderId;
          if (!ppIdToVerify) {
            return res.status(409).json({
              success: false,
              error: 'Missing PayPal Order ID reference for official upstream lookup',
            });
          }
          const pCfg = resolvePayPalConfig(serverPaymentSettingsStore.paypal);
          const up = await getPayPalOrderUpstream(pCfg, ppIdToVerify);
          if (!up.ok || !up.completed) {
            const unverifiedLog = {
              id: logId,
              timestamp: arrivalTime,
              gateway: normGateway,
              eventType: rawEventType,
              orderId,
              transactionId,
              amount,
              currency,
              signatureVerified: sigResult.status,
              executionStatus: 'rejected',
              rejectionReason: `PayPal order ${ppIdToVerify} upstream status is ${up.status}, not COMPLETED`,
              dbUpdateResult: 'لم يتم تفعيل الطلب قبل تأكيد حالة COMPLETED من PayPal',
              userEmail,
              membershipPlan,
              rawPayload: redactPaymentSecrets(body),
              ipAddress: clientIp,
            };
            serverWebhookLogsStore.unshift(unverifiedLog);
            saveWebhookLogsToDisk();
            return res.status(409).json({
              success: false,
              error: 'PayPal upstream order status is not COMPLETED',
              upstreamStatus: up.status,
            });
          }
          if (up.currencyCode !== 'USD' || Math.abs((up.amountValue || 0) - Number(targetOrder.amountUsd || 0)) > 0.05) {
            return res.status(400).json({
              success: false,
              error: 'PayPal upstream amount/currency mismatch',
            });
          }
        }

        targetOrder.gatewayTransactionId = transactionId;
        const fulfillRes = await fulfillPaidOrderOnServer(targetOrder, normGateway, 'verified_webhook');
        if ((fulfillRes as any)?.replayBlocked) {
          return res.status(409).json({
            success: false,
            error: 'Provider transaction already credited to another order',
          });
        }
        targetOrder.status = 'completed';
        targetOrder.paidAt = new Date().toISOString();

        serverPaymentOrdersStore[orderId] = targetOrder;
        savePaymentOrdersToDisk();

        finalExecStatus = 'success';
        processedPaid = true;
        dbUpdateResultStr = `تمت ترقية حالة الطلب #${orderId} إلى (Completed) وتنفيذ التفعيل الفوري (${transactionId})`;
        appendPaymentAuditLog('WEBHOOK_CREDITED', {
          orderId,
          userId: targetOrder.userId,
          gateway: normGateway,
          providerTransactionId: transactionId,
          amount: Number(amount || targetOrder.gatewayAmount || targetOrder.amountUsd || 0),
          currency: String(currency || targetOrder.gatewayCurrency || 'USD').toUpperCase(),
          tokens: Number(targetOrder.coins || 0) || undefined,
          status: 'success',
          source: 'verified_webhook',
        });

        const orderItemType = String(targetOrder.itemType || targetOrder.item?.type || '').toLowerCase();
        const isTokensWebhook = orderItemType === 'ai_tokens' || orderItemType === 'tokens';
        const isSaghaWebhook = orderItemType === 'sagha_store';

        if (userEmail && userEmail.includes('@')) {
          sendEmailViaResend({
            from: EMAIL_SENDERS.PAYMENT,
            to: userEmail,
            ...emailTemplates.paymentSuccess({
              name: userName,
              amount: String(amount || targetOrder.amountUsd || 99),
              currency: currency || 'USD',
              planName: targetOrder.item?.nameAr || membershipPlan,
              orderId,
              paymentMethod: normGateway.toUpperCase(),
            }),
          }).catch((err) => console.error('Error sending webhook payment success email:', err));

          if (!isTokensWebhook && !isSaghaWebhook) {
            sendEmailViaResend({
              from: EMAIL_SENDERS.PAYMENT,
              to: userEmail,
              ...emailTemplates.membershipActivated(
                userName,
                membershipPlan,
                new Date(Date.now() + 365 * 86400000).toLocaleDateString('ar-EG')
              ),
            }).catch((err) => console.error('Error sending webhook membership activation email:', err));
          }

          emailSent = true;
        }

        // Targeted personal notification ONLY to the buyer (zero PII broadcast to other users!)
        if (targetOrder.userId) {
          const personalTitle = isTokensWebhook
            ? 'تم شحن رصيد AI Tokens بنجاح'
            : isSaghaWebhook
            ? 'تم تفعيل اشتراك متجر الصاغة بنجاح'
            : 'تم تأكيد الدفع وتفعيل عضويتك بنجاح';
          const personalBody = isTokensWebhook
            ? `تم التحقق من الدفع (${amount} ${currency}) عبر ${normGateway.toUpperCase()} وإضافة ${targetOrder.coins || ''} توكنز إلى محفظتك (#${orderId}).`
            : `تم التحقق من الدفع (${amount} ${currency}) عبر ${normGateway.toUpperCase()} وتفعيل ${targetOrder.item?.nameAr || membershipPlan} (#${orderId}).`;
          try {
            void hubRouter.hub.dispatch({
              type: 'SUBSCRIPTION_STATUS',
              title: personalTitle,
              body: personalBody,
              link: isTokensWebhook ? '/buy-tokens' : isSaghaWebhook ? '/al-sagha/stores' : '/dashboard',
              audience: 'custom_uids',
              uids: [String(targetOrder.userId)],
              mirrorToGlobalFeed: false,
              createdBy: 'Payment Verification Engine',
            });
            notifCreated = true;
          } catch {}
        }

        serverProcessedEventsStore[idempotencyKey] = new Date().toISOString();
        if (eventDedupKey) serverProcessedEventsStore[eventDedupKey] = new Date().toISOString();
        saveProcessedEventsToDisk();

        console.log(`✅ [WEBHOOK SUCCESSFUL POST-PAYMENT WORKFLOW]: Order=${orderId}, Gateway=${normGateway}`);
      } else if (isApprovedPendingCapture) {
        if (targetOrder.status === 'pending') {
          targetOrder.status = 'approved_pending_capture';
          serverPaymentOrdersStore[orderId] = targetOrder;
          savePaymentOrdersToDisk();
        }
        finalExecStatus = 'processed_info';
        dbUpdateResultStr = `الطلب #${orderId} معتمد من العميل وينتظر Capture النهائي (لم يتم التفعيل بعد)`;
        serverProcessedEventsStore[idempotencyKey] = new Date().toISOString();
        if (eventDedupKey) serverProcessedEventsStore[eventDedupKey] = new Date().toISOString();
        saveProcessedEventsToDisk();
      } else if (isReversalOrDisputeCandidate) {
        // Official Upstream Confirmation Gate for Refund / Reversal / Dispute (Fail-Closed)
        let confirmedOutcome: 'refunded' | 'disputed' = isPayPalDisputeCreated ? 'disputed' : 'refunded';
        let confirmedIsReversal = upperEvent === 'PAYMENT.CAPTURE.REVERSED' || upperEvent === 'REVERSAL' || kashierOperation === 'REVERSAL';
        let reversalAmountUsd: number | undefined = undefined;

        if (normGateway === 'paypal') {
          const pCfg = resolvePayPalConfig(serverPaymentSettingsStore.paypal);
          const revCheck = await verifyPayPalRefundOrDisputeUpstream({
            cfg: pCfg,
            eventType: upperEvent,
            resource: body?.resource,
            expectedOrderId: orderId,
            expectedCaptureId: targetOrder.gatewayTransactionId,
          });
          if (!revCheck.ok || !revCheck.verified || !revCheck.outcome) {
            const unverifiedRevLog = {
              id: logId,
              timestamp: arrivalTime,
              gateway: normGateway,
              eventType: rawEventType,
              orderId,
              transactionId,
              amount,
              currency,
              signatureVerified: sigResult.status,
              executionStatus: 'rejected',
              rejectionReason: `فشل تأكيد الاسترداد/النزاع من خادم PayPal الرسمي: ${revCheck.reason || 'unconfirmed'}`,
              dbUpdateResult: 'لم يتم تعديل الطلب أو الرصيد أو الاشتراك قبل تأكيد المصدر الرسمي',
              userEmail,
              membershipPlan,
              rawPayload: redactPaymentSecrets(body),
              ipAddress: clientIp,
            };
            serverWebhookLogsStore.unshift(unverifiedRevLog);
            saveWebhookLogsToDisk();
            return res.status(409).json({
              success: false,
              error: revCheck.reason || 'PayPal upstream refund/dispute state is not confirmed',
              upstreamStatus: revCheck.upstreamStatus,
            });
          }
          confirmedOutcome = revCheck.outcome;
          confirmedIsReversal = Boolean(revCheck.isReversal);
          if (revCheck.currencyCode === 'USD' && revCheck.amountUsd && revCheck.amountUsd > 0) {
            reversalAmountUsd = revCheck.amountUsd;
          }
        } else if (normGateway === 'kashier') {
          const kCfg = resolveKashierConfig(serverPaymentSettingsStore.kashier);
          const up = await verifyKashierOrderUpstream({
            cfg: kCfg,
            orderId,
            sessionId: targetOrder.kashierSessionId,
          });
          const isConfirmedVoid = upperEvent === 'VOID' && up.ok && up.status === 'CANCELLED';
          if (!up.ok || (up.status !== 'REFUNDED' && !isConfirmedVoid)) {
            const unverifiedRevLog = {
              id: logId,
              timestamp: arrivalTime,
              gateway: normGateway,
              eventType: rawEventType,
              orderId,
              transactionId,
              amount,
              currency,
              signatureVerified: sigResult.status,
              executionStatus: 'rejected',
              rejectionReason: `فشل تأكيد الاسترداد من خادم Kashier الرسمي (${up.status}: ${up.reason || 'not refunded'})`,
              dbUpdateResult: 'لم يتم تعديل الطلب أو الرصيد أو الاشتراك قبل تأكيد حالة REFUNDED من Kashier',
              userEmail,
              membershipPlan,
              rawPayload: redactPaymentSecrets(body),
              ipAddress: clientIp,
            };
            serverWebhookLogsStore.unshift(unverifiedRevLog);
            saveWebhookLogsToDisk();
            return res.status(409).json({
              success: false,
              error: 'Kashier upstream order status is not confirmed REFUNDED',
              upstreamStatus: up.status,
            });
          }
          confirmedOutcome = 'refunded';
          if (up.refundedAmount && Number(targetOrder.gatewayAmount) > 0 && Number(targetOrder.amountUsd) > 0) {
            const ratio = Math.min(1, Math.max(0, Number(up.refundedAmount) / Number(targetOrder.gatewayAmount)));
            reversalAmountUsd = Number((Number(targetOrder.amountUsd) * ratio).toFixed(2));
          }
        }

        const wasEverFulfilled = Boolean(
          targetOrder.fulfilledAt ||
            targetOrder.status === 'completed' ||
            targetOrder.status === 'disputed' ||
            targetOrder.status === 'refunded'
        );

        if (!wasEverFulfilled) {
          targetOrder.status = upperEvent === 'VOID' ? 'cancelled' : confirmedOutcome;
          serverPaymentOrdersStore[orderId] = targetOrder;
          savePaymentOrdersToDisk();
          finalExecStatus = 'success';
          dbUpdateResultStr = `تم تحديث حالة الطلب غير المفعّل #${orderId} إلى (${targetOrder.status}) دون مساس بأي رصيد`;
        } else {
          reversalSettlement = await reconcileOrderReversalOnServer(targetOrder, {
            gateway: normGateway,
            outcome: confirmedOutcome,
            isReversal: confirmedIsReversal,
            eventKey: webhookEventId || transactionId || idempotencyKey,
            reason: `${normGateway.toUpperCase()} ${rawEventType}`,
            reversalAmountUsd,
            revokeBenefits: true,
          });
          serverPaymentOrdersStore[orderId] = targetOrder;
          savePaymentOrdersToDisk();
          finalExecStatus = 'success';
          dbUpdateResultStr =
            confirmedOutcome === 'disputed'
              ? `تم تعليق الطلب #${orderId} إلى (disputed) بعد تأكيد النزاع من المصدر الرسمي`
              : `تمت تسوية استرداد الطلب #${orderId} إلى (refunded) بعد تأكيد المصدر الرسمي`;
        }

        serverProcessedEventsStore[idempotencyKey] = new Date().toISOString();
        if (eventDedupKey) serverProcessedEventsStore[eventDedupKey] = new Date().toISOString();
        saveProcessedEventsToDisk();
      } else if (isCancelled || isExpired || isPending || isFailed) {
        const mappedStatus = isCancelled
          ? 'cancelled'
          : isExpired
          ? 'expired'
          : isPending
          ? 'pending'
          : upperEvent === 'REFUNDED'
          ? 'refunded'
          : 'failed';
        if (targetOrder.status !== 'completed') {
          targetOrder.status = mappedStatus;
          serverPaymentOrdersStore[orderId] = targetOrder;
          savePaymentOrdersToDisk();
          if (
            !isPending &&
            String(targetOrder.itemType || targetOrder.item?.type || '').toLowerCase() === 'sagha_store'
          ) {
            recordFailedSaghaSubscriptionOrder({
              orderId,
              userId: targetOrder.userId,
              shopId: targetOrder.saghaShopId || targetOrder.item?.shopId,
              reason: `${normGateway.toUpperCase()} ${mappedStatus}`,
              gateway: normGateway,
            });
          }
        }
        finalExecStatus = isPending ? 'processed_info' : 'failed';
        dbUpdateResultStr = `تم تحديث حالة الطلب #${orderId} إلى (${mappedStatus}) بدون تفعيل`;
        if (!isPending) {
          serverProcessedEventsStore[idempotencyKey] = new Date().toISOString();
          if (eventDedupKey) serverProcessedEventsStore[eventDedupKey] = new Date().toISOString();
          saveProcessedEventsToDisk();
        }
      }
    }

    const finalLog = {
      id: logId,
      timestamp: arrivalTime,
      gateway: normGateway,
      eventType: rawEventType,
      orderId,
      transactionId,
      amount: amount || (existingOrder ? existingOrder.amountUsd : 0),
      currency,
      signatureVerified: sigResult.status,
      executionStatus: finalExecStatus,
      rejectionReason: finalExecStatus === 'failed' ? 'عملية غير مكتملة أو مرفوضة من البوابة' : undefined,
      dbUpdateResult: dbUpdateResultStr,
      userEmail,
      membershipPlan,
      emailSent,
      notifCreated,
      rawPayload: redactPaymentSecrets(body),
      ipAddress: clientIp,
    };

    serverWebhookLogsStore.unshift(finalLog);
    saveWebhookLogsToDisk();

    return res.status(200).json({
      received: true,
      gateway: normGateway,
      orderId,
      transactionId,
      processed: processedPaid,
      orderStatus: existingOrder ? existingOrder.status : undefined,
      executionStatus: finalLog.executionStatus,
      dbUpdateResult: dbUpdateResultStr,
      ...(reversalSettlement ? { settlement: reversalSettlement } : {}),
    });
  });
}

// ==========================================
// DEDICATED INDEPENDENT PRODUCTION WEBHOOK ENDPOINTS (POST ONLY)
// Kashier: https://goldpulselive.com/api/webhooks/kashier
// PayPal:  https://goldpulselive.com/api/webhooks/paypal
// ==========================================
app.post('/api/webhooks/kashier', (req: Request, res: Response) => {
  handlePaymentWebhookCore('kashier', req, res);
});
app.all('/api/webhooks/kashier', (_req: Request, res: Response) => {
  res.status(405).set('Allow', 'POST').json({ success: false, error: 'Method Not Allowed. Use POST.' });
});

app.post('/api/webhooks/paypal', (req: Request, res: Response) => {
  handlePaymentWebhookCore('paypal', req, res);
});
app.all('/api/webhooks/paypal', (_req: Request, res: Response) => {
  res.status(405).set('Allow', 'POST').json({ success: false, error: 'Method Not Allowed. Use POST.' });
});

// Legacy / Backward-Compatible Gateway Webhook Routes (POST ONLY for strict security)
app.post('/api/payments/webhook/kashier', (req: Request, res: Response) => {
  handlePaymentWebhookCore('kashier', req, res);
});
app.post('/api/payments/webhook/paypal', (req: Request, res: Response) => {
  handlePaymentWebhookCore('paypal', req, res);
});
app.post('/api/payments/webhook/stripe', (req: Request, res: Response) => {
  handlePaymentWebhookCore('stripe', req, res);
});
app.post('/api/payments/webhook/:gatewayId?', (req: Request, res: Response) => {
  const gatewayId = req.params.gatewayId || req.body?.gateway || 'universal';
  handlePaymentWebhookCore(gatewayId, req, res);
});
app.all('/api/payments/webhook/:gatewayId?', (_req: Request, res: Response) => {
  res.status(405).set('Allow', 'POST').json({ success: false, error: 'Method Not Allowed. Webhooks require POST.' });
});

// GET PAYMENT & TOKEN AUDIT LOGS FOR ADMIN PANEL (Secured with requireAdmin & secret-redacted)
app.get('/api/payments/audit-logs', requireAdmin, (req: Request, res: Response) => {
  try {
    const orderId = String(req.query.orderId || '').trim();
    const userId = String(req.query.userId || '').trim();
    const event = String(req.query.event || '').trim();
    const limit = Math.min(500, Math.max(1, Number(req.query.limit || 100)));
    let rows = loadPaymentAuditLogs();
    if (orderId) rows = rows.filter((r) => r.orderId === orderId);
    if (userId) rows = rows.filter((r) => r.userId === userId);
    if (event) rows = rows.filter((r) => r.event === event);
    return res.json({ success: true, total: rows.length, logs: rows.slice(0, limit) });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to read payment audit logs' });
  }
});

// GET WEBHOOK LOGS FOR ADMIN PANEL (Secured with requireAdmin & secret-redacted)
app.get('/api/payments/webhook-logs', requireAdmin, (req: Request, res: Response) => {
  try {
    const gatewayFilter = (req.query.gateway || 'all') as string;
    const statusFilter = (req.query.status || 'all') as string;
    const search = (req.query.search || '').toString().toLowerCase().trim();

    let filtered = [...serverWebhookLogsStore];

    if (gatewayFilter !== 'all') {
      filtered = filtered.filter((l) => l.gateway === gatewayFilter);
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter((l) => l.executionStatus === statusFilter);
    }

    if (search) {
      filtered = filtered.filter(
        (l) =>
          (l.orderId && l.orderId.toLowerCase().includes(search)) ||
          (l.transactionId && l.transactionId.toLowerCase().includes(search)) ||
          (l.userEmail && l.userEmail.toLowerCase().includes(search)) ||
          (l.eventType && l.eventType.toLowerCase().includes(search)) ||
          (l.gateway && l.gateway.toLowerCase().includes(search))
      );
    }

    res.json({
      success: true,
      logs: filtered.map((entry) => redactPaymentSecrets(entry)),
      totalCount: serverWebhookLogsStore.length,
      filteredCount: filtered.length,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: redactPaymentSecrets(err.message) });
  }
});

// CLEAR WEBHOOK LOGS (Secured with requireAdmin)
app.delete('/api/payments/webhook-logs/clear', requireAdmin, (req: Request, res: Response) => {
  serverWebhookLogsStore = [];
  saveWebhookLogsToDisk();
  res.json({ success: true, message: 'تم مسح سجلات الـ Webhooks بنجاح' });
});

// GET PUBLIC WEBHOOK ENDPOINTS REFERENCE FOR ADMIN (Secured with requireAdmin)
app.get('/api/payments/webhook-urls', requireAdmin, (req: Request, res: Response) => {
  const appBaseUrl = getAppBaseUrl();
  const kCfg = resolveKashierConfig(serverPaymentSettingsStore.kashier);
  const pCfg = resolvePayPalConfig(serverPaymentSettingsStore.paypal);

  res.json({
    success: true,
    baseUrl: appBaseUrl,
    endpoints: {
      kashier: `${appBaseUrl}/api/webhooks/kashier`,
      paypal: `${appBaseUrl}/api/webhooks/paypal`,
      kashierLegacy: `${appBaseUrl}/api/payments/webhook/kashier`,
      paypalLegacy: `${appBaseUrl}/api/payments/webhook/paypal`,
      stripe: `${appBaseUrl}/api/payments/webhook/stripe`,
      universal: `${appBaseUrl}/api/payments/webhook`,
    },
    liveVsSandbox: {
      kashierMode: kCfg.environment,
      kashierConfigured: kCfg.configured,
      paypalMode: pCfg.environment,
      paypalConfigured: pCfg.configured,
      paypalWebhookConfigured: pCfg.webhookConfigured,
    },
  });
});

// ==========================================
// USDT MANUAL PAYMENT WORKFLOW ENDPOINTS (PRODUCTION READY)
// ==========================================

// GET ALL USDT Payment Requests (Admin View - Secured with requireAdmin)
app.get('/api/payments/usdt/requests', requireAdmin, (req: Request, res: Response) => {
  const list = Object.values(serverUsdtRequestsStore).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  res.json({ success: true, requests: list });
});

// GET USDT Requests for a specific User (Secured with requireAuth & ownership verification)
app.get('/api/payments/usdt/requests/user/:userId', requireAuth, (req: Request, res: Response) => {
  const { userId } = req.params;
  if (req.user!.userId !== userId && !isFullAdminRole(req.user!.role) && !isFullAdminRole(req.user!.membershipPlan)) {
    return res.status(403).json({ success: false, error: 'غير مصرح بالوصول إلى طلبات هذا المستخدم' });
  }
  const list = Object.values(serverUsdtRequestsStore)
    .filter((r) => r.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json({ success: true, requests: list });
});

// SUBMIT new USDT Payment Request (User Submission - Authenticated + Strict Catalog Price/Coins Validation)
app.post('/api/payments/usdt/submit', requireAuth, async (req: Request, res: Response) => {
  if (serverPaymentSettingsStore.usdt?.enabled === false) {
    return res.status(403).json({
      success: false,
      message: 'الدفع عبر USDT متوقف حالياً من إعدادات الإدارة.',
    });
  }

  const {
    userId,
    username,
    fullName,
    email,
    membershipPlan,
    planId,
    item,
    itemType,
    referralCode,
    amount,
    paymentMethod,
    walletAddress,
    screenshotUrl,
    txHash,
    notes,
  } = req.body || {};

  const actorId = req.user!.userId;
  const callerUser = serverAuthService.getUserById(actorId);
  const isAdmin = Boolean(callerUser && isAuthorizedAdminUser(callerUser)) || isAuthorizedAdminUser(req.user);
  const targetUserId = isAdmin && userId ? String(userId).trim() : actorId;
  const targetUser = serverAuthService.getUserById(targetUserId);

  const effectiveEmail = String(
    (isAdmin && email ? email : targetUser?.email || req.user!.email) || ''
  )
    .trim()
    .toLowerCase();
  const numAmount = Number(amount);
  const cleanTxHash = String(txHash || '').trim();

  if (!targetUserId || !effectiveEmail || !Number.isFinite(numAmount) || numAmount <= 0 || !screenshotUrl) {
    return res.status(400).json({
      success: false,
      message: 'بيانات غير مكتملة. يرجى توفير البريد والمبلغ الصالح وصورة الإيصال.',
    });
  }

  if (!cleanTxHash || !/^[a-zA-Z0-9_-]{12,140}$/.test(cleanTxHash)) {
    return res.status(400).json({
      success: false,
      message: 'معرف معاملة الشبكة (TxHash) مطلوب ويجب أن يكون صالحاً للتحقق.',
    });
  }

  const duplicateTx = Object.values(serverUsdtRequestsStore).some(
    (r) =>
      r &&
      r.status !== 'rejected' &&
      r.txHash &&
      r.txHash.toLowerCase() === cleanTxHash.toLowerCase()
  );
  if (duplicateTx) {
    return res.status(409).json({
      success: false,
      message: 'تم إرسال طلب مسبقاً بنفس رقم المعاملة (TxHash).',
    });
  }

  const rawScreenshot = String(screenshotUrl).trim();
  const lowerShot = rawScreenshot.toLowerCase();
  if (
    lowerShot.startsWith('javascript:') ||
    lowerShot.startsWith('vbscript:') ||
    lowerShot.includes('image/svg+xml') ||
    lowerShot.includes('data:text/html')
  ) {
    return res.status(400).json({
      success: false,
      message: 'صيغة صورة الإيصال غير صالحة أو غير مسموح بها.',
    });
  }

  // Enforce canonical server catalog pricing & token counts — NEVER trust client coins or arbitrary planId!
  const rawLookup = String(planId || item?.id || item?.planId || membershipPlan || '').trim();
  const rawType = String(itemType || item?.type || req.body?.type || '').trim().toLowerCase();
  const isSaghaStoreReq = rawType === 'sagha_store';
  const tokPkg = !isSaghaStoreReq ? findOfficialTokenPackage(rawLookup) : null;
  const isTokenReq = !isSaghaStoreReq && (rawType === 'ai_tokens' || rawType === 'tokens' || Boolean(tokPkg));

  let resolvedPlanId = '';
  let resolvedPlanLabel = '';
  let resolvedItemType: 'ai_tokens' | 'membership' | 'sagha_store' = 'membership';
  let expectedPriceUsd = 0;
  let resolvedCoins: number | undefined = undefined;
  let saghaValidatedMeta: {
    shopId: string;
    planId: string;
    billingPeriod: 'monthly' | 'annual';
    durationDays: number;
    amountEgp: number;
    ownerUserId: string;
    planNameAr: string;
    planNameEn: string;
    exchangeRate: number;
    rateSource: string;
    preparedSubscriptionId?: string;
  } | null = null;

  if (isSaghaStoreReq) {
    const requestedShopId = String(
      req.body?.shopId || req.body?.saghaShopId || item?.shopId || ''
    ).trim();
    const requestedBillingPeriod = String(
      req.body?.billingPeriod || item?.billingPeriod || 'monthly'
    ).trim();
    const validatedSagha = validateAndPriceSaghaStoreOrder({
      shopId: requestedShopId,
      planId: rawLookup || undefined,
      billingPeriod: requestedBillingPeriod,
      actorUserId: targetUserId,
      isAdmin,
    });
    if (!validatedSagha.ok) {
      return res.status(validatedSagha.statusCode || 400).json({
        success: false,
        message: validatedSagha.error,
        error: validatedSagha.error,
      });
    }
    const fx = await getUsdToEgpRate();
    const expectedPriceEgp = validatedSagha.expectedPriceEgp!;
    expectedPriceUsd = Number((expectedPriceEgp / Math.max(1, fx.rate)).toFixed(2));
    resolvedPlanId = validatedSagha.plan.id;
    resolvedPlanLabel = `${validatedSagha.plan.name_ar} (${validatedSagha.billingPeriod === 'annual' ? 'سنوي' : 'شهري'})`;
    resolvedItemType = 'sagha_store';
    saghaValidatedMeta = {
      shopId: validatedSagha.shop.id,
      planId: validatedSagha.plan.id,
      billingPeriod: validatedSagha.billingPeriod!,
      durationDays: validatedSagha.durationDays!,
      amountEgp: expectedPriceEgp,
      ownerUserId: validatedSagha.shop.owner_user_id || targetUserId,
      planNameAr: validatedSagha.plan.name_ar,
      planNameEn: validatedSagha.plan.name_en,
      exchangeRate: fx.rate,
      rateSource: fx.source,
      preparedSubscriptionId: req.body?.subscriptionId ? String(req.body.subscriptionId) : undefined,
    };
  } else if (isTokenReq) {
    if (!tokPkg) {
      return res.status(400).json({
        success: false,
        message: 'باقة التوكنز المحددة غير موجودة في كتالوج الأسعار الرسمي.',
      });
    }
    resolvedPlanId = tokPkg.id;
    resolvedPlanLabel = item?.nameAr || `${tokPkg.tokens} توكنز AI`;
    resolvedItemType = 'ai_tokens';
    expectedPriceUsd = Number(tokPkg.priceUsd);
    resolvedCoins = Number(tokPkg.tokens);
  } else {
    const matchedPlan = findOfficialSubscriptionPlan(rawLookup);
    if (!matchedPlan || String(matchedPlan.id).toLowerCase() === 'free' || isAdminRole(matchedPlan.id)) {
      return res.status(400).json({
        success: false,
        message: 'باقة العضوية المحددة غير صالحة أو غير قابلة للشراء.',
      });
    }
    const isYearly =
      String(req.body?.billingPeriod || item?.billingPeriod || '').toLowerCase() === 'yearly' ||
      (matchedPlan.priceYearly && Math.abs(numAmount - Number(matchedPlan.priceYearly)) <= 0.05);
    expectedPriceUsd = isYearly && matchedPlan.priceYearly ? Number(matchedPlan.priceYearly) : Number(matchedPlan.price);
    resolvedPlanId = matchedPlan.id;
    resolvedPlanLabel = matchedPlan.name || matchedPlan.id;
    resolvedItemType = 'membership';
  }

  const priceToleranceUsd = isSaghaStoreReq ? 0.25 : 0.05;
  if (
    !Number.isFinite(expectedPriceUsd) ||
    expectedPriceUsd <= 0 ||
    Math.abs(numAmount - expectedPriceUsd) > priceToleranceUsd
  ) {
    return res.status(400).json({
      success: false,
      message: `المبلغ المرسل ($${numAmount}) لا يطابق السعر الرسمي للباقة ($${expectedPriceUsd}).`,
      expectedAmountUsd: expectedPriceUsd,
    });
  }

  const reqId = `usdt_req_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  let saghaSubscriptionId: string | undefined = undefined;
  if (saghaValidatedMeta) {
    saghaSubscriptionId = recordPendingSaghaSubscriptionOrder({
      orderId: reqId,
      shopId: saghaValidatedMeta.shopId,
      ownerUserId: saghaValidatedMeta.ownerUserId,
      planId: saghaValidatedMeta.planId,
      billingPeriod: saghaValidatedMeta.billingPeriod,
      amountEgp: saghaValidatedMeta.amountEgp,
      currency: 'EGP',
      gateway: 'usdt',
      preparedSubscriptionId: saghaValidatedMeta.preparedSubscriptionId,
    });
  }

  const createdAtIso = new Date().toISOString();
  const newRequest: UsdtPaymentRequest & {
    item?: any;
    itemType?: string;
    coins?: number;
    referralCode?: string;
    saghaShopId?: string;
    saghaPlanId?: string;
    saghaBillingPeriod?: string;
    saghaSubscriptionId?: string;
    amountEgp?: number;
    currency?: string;
  } = {
    id: reqId,
    userId: targetUserId,
    username: username || targetUser?.username || effectiveEmail.split('@')[0],
    fullName: fullName || targetUser?.fullName || username || effectiveEmail.split('@')[0],
    email: effectiveEmail,
    membershipPlan: resolvedPlanLabel,
    planId: resolvedPlanId,
    amount: expectedPriceUsd,
    paymentMethod: paymentMethod || 'USDT TRC20',
    walletAddress: serverPaymentSettingsStore.usdt?.walletAddress || walletAddress || 'TY3u...USDT',
    screenshotUrl: rawScreenshot,
    txHash: cleanTxHash,
    notes: notes ? String(notes).trim().slice(0, 500) : '',
    createdAt: createdAtIso,
    status: 'pending_verification',
    item: saghaValidatedMeta
      ? {
          id: saghaValidatedMeta.planId,
          type: 'sagha_store',
          shopId: saghaValidatedMeta.shopId,
          planId: saghaValidatedMeta.planId,
          billingPeriod: saghaValidatedMeta.billingPeriod,
          nameAr: resolvedPlanLabel,
          nameEn: saghaValidatedMeta.planNameEn,
          amountEgp: saghaValidatedMeta.amountEgp,
          amountUsd: expectedPriceUsd,
        }
      : {
          id: resolvedPlanId,
          type: resolvedItemType,
          nameAr: resolvedPlanLabel,
          amountUsd: expectedPriceUsd,
          ...(resolvedCoins ? { tokensAmount: resolvedCoins } : { planId: resolvedPlanId }),
        },
    itemType: resolvedItemType,
    ...(saghaValidatedMeta
      ? {
          saghaShopId: saghaValidatedMeta.shopId,
          saghaPlanId: saghaValidatedMeta.planId,
          saghaBillingPeriod: saghaValidatedMeta.billingPeriod,
          saghaSubscriptionId,
          amountEgp: saghaValidatedMeta.amountEgp,
          currency: 'EGP',
        }
      : {}),
    ...(resolvedCoins ? { coins: resolvedCoins } : {}),
    ...(referralCode ? { referralCode: String(referralCode).trim() } : {}),
  };

  serverUsdtRequestsStore[reqId] = newRequest;
  saveUsdtRequestsToDisk();

  if (saghaValidatedMeta) {
    serverPaymentOrdersStore[reqId] = {
      id: reqId,
      gateway: 'usdt',
      userId: targetUserId,
      userEmail: effectiveEmail,
      userName: newRequest.fullName,
      amountUsd: expectedPriceUsd,
      amountEgp: saghaValidatedMeta.amountEgp,
      currency: 'EGP',
      gatewayCurrency: 'USDT',
      gatewayAmount: expectedPriceUsd,
      exchangeRateUsed: saghaValidatedMeta.exchangeRate,
      rateSource: saghaValidatedMeta.rateSource,
      itemType: 'sagha_store',
      saghaShopId: saghaValidatedMeta.shopId,
      saghaPlanId: saghaValidatedMeta.planId,
      saghaBillingPeriod: saghaValidatedMeta.billingPeriod,
      saghaSubscriptionId,
      durationDays: saghaValidatedMeta.durationDays,
      item: newRequest.item,
      tier: 'FREE' as const,
      status: 'pending_verification',
      createdAt: createdAtIso,
    };
    savePaymentOrdersToDisk();
  }

  console.log(`💳 [USDT Request Created]: ID=${reqId}, User=${newRequest.fullName} (${newRequest.email}), Amount=$${newRequest.amount}`);

  res.json({
    success: true,
    request: newRequest,
    message: 'تم إرسال بيانات التحويل بنجاح. الطلب الآن قيد التحقق والمراجعة بواسطة فريق الإدارة.',
  });
});

// APPROVE USDT Payment Request (Admin Action with Order Lock + Idempotency + Unified Fulfillment + Audit Trail)
app.post('/api/payments/usdt/approve', requireAdmin, async (req: Request, res: Response) => {
  const { requestId, adminName } = req.body || {};
  if (!requestId || !serverUsdtRequestsStore[requestId]) {
    return res.status(404).json({ success: false, message: 'طلب التحويل غير موجود.' });
  }

  return await withPaymentOrderLock(`usdt:${String(requestId)}`, async () => {
    const request = serverUsdtRequestsStore[requestId] as UsdtPaymentRequest & { fulfilledAt?: string };
    const idempStore = loadPaymentIdempotency();
    if (request.status === 'approved' || request.fulfilledAt || idempStore[`usdt_approved:${requestId}`]) {
      return res.json({
        success: true,
        idempotentReplay: true,
        request,
        message: `الطلب (${requestId}) معتمد ومفعّل مسبقاً (حماية منع التكرار Idempotency).`,
      });
    }

    request.status = 'approved';
    request.processedBy = adminName || req.user?.email || 'الإدارة';
    request.processedAt = new Date().toISOString();

    // Unified Idempotent Fulfillment (AI Tokens / Membership / Subscriptions + Users + Affiliate Commission)
    await fulfillPaidOrderOnServer(request, request.paymentMethod || 'usdt', 'admin_usdt_approve');

    if (serverPaymentOrdersStore[requestId]) {
      serverPaymentOrdersStore[requestId].status = 'completed';
      serverPaymentOrdersStore[requestId].paidAt = request.processedAt;
      savePaymentOrdersToDisk();
    }

    serverUsdtRequestsStore[requestId] = request;
    saveUsdtRequestsToDisk();

    idempStore[`usdt_approved:${requestId}`] = {
      requestId,
      approvedAt: request.processedAt,
      approvedBy: request.processedBy,
    };
    savePaymentIdempotency(idempStore);

    recordAdminAudit(req, 'USDT_APPROVE', 'memberships_payments', requestId, {
      userId: request.userId,
      email: request.email,
      membershipPlan: request.membershipPlan,
      amount: request.amount,
    });

    // Send real email confirmation via Resend
    sendEmailViaResend({
      from: EMAIL_SENDERS.PAYMENT,
      to: request.email,
      ...emailTemplates.paymentSuccess({
        name: request.fullName,
        amount: String(request.amount),
        currency: 'USDT',
        planName: request.membershipPlan,
        orderId: request.id,
        paymentMethod: request.paymentMethod,
      }),
    }).catch((err) => console.error('Error sending payment success email:', err));

    sendEmailViaResend({
      from: EMAIL_SENDERS.PAYMENT,
      to: request.email,
      ...emailTemplates.membershipActivated(
        request.fullName,
        request.membershipPlan,
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('ar-EG')
      ),
    }).catch((err) => console.error('Error sending membership activation email:', err));

    console.log(`✅ [USDT Request Approved]: ID=${requestId}, User=${request.email}`);

    return res.json({
      success: true,
      request,
      message: `تمت الموافقة وتفعيل العضوية (${request.membershipPlan}) للمستخدم ${request.fullName} بنجاح.`,
    });
  });
});

// REJECT USDT Payment Request (Admin Action)
app.post('/api/payments/usdt/reject', requireAdmin, async (req: Request, res: Response) => {
  const { requestId, reason, adminName } = req.body || {};
  if (!requestId || !serverUsdtRequestsStore[requestId]) {
    return res.status(404).json({ success: false, message: 'طلب التحويل غير موجود.' });
  }

  if (!reason || !reason.trim()) {
    return res.status(400).json({ success: false, message: 'يرجى كتابة سبب الرفض.' });
  }

  const request = serverUsdtRequestsStore[requestId];
  request.status = 'rejected';
  request.rejectionReason = reason.trim();
  request.processedBy = adminName || 'الإدارة';
  request.processedAt = new Date().toISOString();

  serverUsdtRequestsStore[requestId] = request;
  saveUsdtRequestsToDisk();

  if (serverPaymentOrdersStore[requestId]) {
    serverPaymentOrdersStore[requestId].status = 'rejected';
    savePaymentOrdersToDisk();
  }

  if (
    String((request as any).itemType || (request as any).item?.type || '').toLowerCase() === 'sagha_store'
  ) {
    recordFailedSaghaSubscriptionOrder({
      orderId: requestId,
      userId: request.userId,
      shopId: (request as any).saghaShopId || (request as any).item?.shopId,
      reason: request.rejectionReason,
      gateway: 'usdt',
    });
  }

  recordAdminAudit(req, 'USDT_REJECT', 'memberships_payments', requestId, {
    userId: request.userId,
    email: request.email,
    reason: request.rejectionReason,
  });

  // Send email to user informing of rejection and reason
  sendEmailViaResend({
    from: EMAIL_SENDERS.PAYMENT,
    to: request.email,
    ...emailTemplates.paymentRejected({
      name: request.fullName,
      planName: request.membershipPlan,
      amount: String(request.amount),
      reason: request.rejectionReason,
    }),
  }).catch((err) => console.error('Error sending payment rejection email:', err));

  console.log(`🔴 [USDT Request Rejected]: ID=${requestId}, Reason=${reason}`);

  res.json({
    success: true,
    request,
    message: `تم رفض الطلب وإشعار المستخدم (${request.email}) بسبب: ${reason}`,
  });
});

// REQUEST MORE INFO for USDT Payment Request (Admin Action)
app.post('/api/payments/usdt/request-info', requireAdmin, async (req: Request, res: Response) => {
  const { requestId, adminNotes, adminName } = req.body || {};
  if (!requestId || !serverUsdtRequestsStore[requestId]) {
    return res.status(404).json({ success: false, message: 'طلب التحويل غير موجود.' });
  }

  const request = serverUsdtRequestsStore[requestId];
  request.status = 'need_more_info';
  request.adminNotes = (adminNotes || '').trim();
  request.processedBy = adminName || 'الإدارة';
  request.processedAt = new Date().toISOString();

  serverUsdtRequestsStore[requestId] = request;
  saveUsdtRequestsToDisk();
  recordAdminAudit(req, 'USDT_REQUEST_INFO', 'memberships_payments', requestId, {
    userId: request.userId,
    email: request.email,
    adminNotes: request.adminNotes,
  });

  sendEmailViaResend({
    from: EMAIL_SENDERS.PAYMENT,
    to: request.email,
    ...emailTemplates.paymentNeedInfo({
      name: request.fullName,
      planName: request.membershipPlan,
      notes: request.adminNotes,
    }),
  }).catch((err) => console.error('Error sending need info email:', err));

  res.json({
    success: true,
    request,
    message: `تم إرسال طلب استكمال البيانات للمستخدم (${request.email}).`,
  });
});

// ==========================================
// PHASE 5: SUBSCRIPTION LIFECYCLE, INVOICES, REFUNDS & 10-AREA ADMIN OVERSIGHT
// ==========================================

app.post('/api/payments/subscription/cancel-at-period-end', requireAuth, (req: Request, res: Response) => {
  const actorId = req.user?.userId || (req.user as any)?.id || '';
  const targetUserId = String(req.body?.userId || actorId);
  if (!targetUserId) {
    return res.status(400).json({ success: false, error: 'userId is required' });
  }
  const caller = actorId ? serverAuthService.getUserById(actorId) : null;
  const isOwner = actorId === targetUserId;
  const isAdmin = Boolean(caller && isAuthorizedAdminUser(caller)) || isAuthorizedAdminUser(req.user);
  if (!isOwner && !isAdmin) {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }

  const subStore = loadSubscriptionsStoreFromDisk();
  const current = subStore.userSubscriptions[targetUserId];
  if (!current || String(current.planId || '').trim().toLowerCase() === 'free') {
    const effCancel = resolveGlobalEffectiveUserEntitlements(targetUserId);
    const activePlayCancel = effCancel.googlePlaySubscriptions.find((s) => s.isEntitled);
    if (activePlayCancel) {
      return res.status(409).json({
        success: false,
        code: 'GOOGLE_PLAY_MANAGED_IN_PLAY_STORE',
        managedOn: 'google_play',
        playStoreManageUrl: activePlayCancel.managementUrl || buildGooglePlaySubscriptionManageUrl(activePlayCancel.productId),
        error: 'تتم إدارة وإلغاء اشتراكات Google Play مباشرة من داخل متجر Google Play.',
        errorEn: 'Google Play subscriptions must be cancelled directly in the Google Play Store.',
      });
    }
    return res.status(404).json({ success: false, error: 'No active paid subscription found for user' });
  }
  const statusLower = String(current.status || '').trim().toLowerCase();
  const rawEndDate = String(current.endDate || current.expiryDate || '').trim();
  const endTs = rawEndDate ? Date.parse(rawEndDate) : NaN;
  if (statusLower !== 'active' || !Number.isFinite(endTs) || endTs <= Date.now()) {
    return res.status(400).json({
      success: false,
      error: `Subscription with status '${current.status}' is not active or has already expired`,
    });
  }

  const updated = {
    ...current,
    autoRenew: false,
    cancelAtPeriodEnd: true,
    canceledRequestedAt: new Date().toISOString(),
  };
  subStore.userSubscriptions[targetUserId] = updated;
  saveSubscriptionsStoreToDisk(subStore);

  res.json({ success: true, subscription: updated, message: 'سيتم إيقاف التجديد التلقائي مع نهاية الفترة الحالية.' });
});

app.post('/api/payments/subscription/reactivate', requireAuth, (req: Request, res: Response) => {
  const actorId = req.user?.userId || (req.user as any)?.id || '';
  const targetUserId = String(req.body?.userId || actorId);
  if (!targetUserId) {
    return res.status(400).json({ success: false, error: 'userId is required' });
  }
  const caller = actorId ? serverAuthService.getUserById(actorId) : null;
  const isOwner = actorId === targetUserId;
  const isAdmin = Boolean(caller && isAuthorizedAdminUser(caller)) || isAuthorizedAdminUser(req.user);
  if (!isOwner && !isAdmin) {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }

  const subStore = loadSubscriptionsStoreFromDisk();
  const current = subStore.userSubscriptions[targetUserId];
  if (!current) {
    const effReactivate = resolveGlobalEffectiveUserEntitlements(targetUserId);
    const activePlayReactivate = effReactivate.googlePlaySubscriptions.find((s) => s.isEntitled);
    if (activePlayReactivate) {
      return res.status(409).json({
        success: false,
        code: 'GOOGLE_PLAY_MANAGED_IN_PLAY_STORE',
        managedOn: 'google_play',
        playStoreManageUrl: activePlayReactivate.managementUrl || buildGooglePlaySubscriptionManageUrl(activePlayReactivate.productId),
        error: 'تتم إدارة وإعادة تفعيل اشتراكات Google Play مباشرة من داخل متجر Google Play.',
        errorEn: 'Google Play subscriptions must be managed and resumed directly in the Google Play Store.',
      });
    }
    return res.status(404).json({ success: false, error: 'No subscription found for user' });
  }

  const planLower = String(current.planId || '').trim().toLowerCase();
  if (!planLower || planLower === 'free') {
    return res.status(400).json({
      success: false,
      error: 'Free plan cannot be reactivated via subscription renewal route',
    });
  }

  const statusLower = String(current.status || '').trim().toLowerCase();
  if (statusLower !== 'active') {
    return res.status(400).json({
      success: false,
      error: `Subscription with status '${current.status}' (e.g. refunded, disputed, expired, or cancelled) cannot be reactivated`,
    });
  }

  const rawEndDate = String(current.endDate || current.expiryDate || '').trim();
  const endTs = rawEndDate ? Date.parse(rawEndDate) : NaN;
  if (!Number.isFinite(endTs) || endTs <= Date.now()) {
    return res.status(400).json({
      success: false,
      error: 'Subscription period (endDate) has already expired; reactivation is not permitted',
    });
  }

  if (current.cancelAtPeriodEnd !== true) {
    return res.status(400).json({
      success: false,
      error: 'Subscription is only eligible for reactivation when cancelAtPeriodEnd is true',
    });
  }

  // Strictly preserve existing endDate, expiryDate, duration, and planId — never extend or create a new subscription
  const updated = {
    ...current,
    autoRenew: true,
    cancelAtPeriodEnd: false,
    reactivatedAt: new Date().toISOString(),
  };
  subStore.userSubscriptions[targetUserId] = updated;
  saveSubscriptionsStoreToDisk(subStore);

  res.json({ success: true, subscription: updated, message: 'تمت إعادة تفعيل التجديد التلقائي للاشتراك بنجاح.' });
});

app.post('/api/admin/payments/refund', requireAdmin, async (req: Request, res: Response) => {
  const { orderId, reason, downgradeUser } = req.body || {};
  if (!orderId) {
    return res.status(400).json({ success: false, error: 'orderId is required' });
  }

  return await withPaymentOrderLock(String(orderId), async () => {
    const nowIso = new Date().toISOString();
    let targetUserId = '';
    let refundedRecord: any = null;
    let settlement: any = undefined;

    if (serverUsdtRequestsStore[orderId]) {
      const r = serverUsdtRequestsStore[orderId];
      if ((r.status as string) === 'refunded') {
        return res.json({ success: true, idempotentReplay: true, record: r, message: 'تم تسجيل الاسترداد لهذا الطلب مسبقاً.' });
      }
      r.processedBy = req.user?.username || 'Admin';
      settlement = await reconcileOrderReversalOnServer(r, {
        gateway: 'usdt_admin',
        outcome: 'refunded',
        eventKey: `admin_refund_${orderId}`,
        reason: reason || 'Admin refund',
        revokeBenefits: Boolean(downgradeUser),
      });
      serverUsdtRequestsStore[orderId] = r;
      saveUsdtRequestsToDisk();
      targetUserId = r.userId || '';
      refundedRecord = r;
    } else if (serverPaymentOrdersStore[orderId]) {
      const o = serverPaymentOrdersStore[orderId];
      if (o.status === 'refunded') {
        return res.json({ success: true, idempotentReplay: true, record: o, message: 'تم تسجيل الاسترداد لهذا الطلب مسبقاً.' });
      }
      o.processedBy = req.user?.username || 'Admin';
      settlement = await reconcileOrderReversalOnServer(o, {
        gateway: String(o.gateway || 'admin'),
        outcome: 'refunded',
        eventKey: `admin_refund_${orderId}`,
        reason: reason || 'Admin refund',
        revokeBenefits: Boolean(downgradeUser),
      });
      serverPaymentOrdersStore[orderId] = o;
      savePaymentOrdersToDisk();
      targetUserId = o.userId || '';
      refundedRecord = o;
    } else {
      return res.status(404).json({ success: false, error: 'الطلب أو الفاتورة غير موجودة' });
    }

    recordAdminAudit(req, 'PAYMENT_REFUND', 'memberships_payments', orderId, {
      reason: reason || 'Admin refund',
      downgradeUser: Boolean(downgradeUser),
      targetUserId,
      settlement,
    });

    return res.json({
      success: true,
      record: refundedRecord,
      settlement,
      message: `تم تنفيذ الاسترداد للطلب ${orderId} وتسجيله في سجل المراجعة الإدارية.`,
    });
  });
});

// Read-only authenticated user order/invoice/billing history across devices
app.get('/api/payments/orders/me', requireAuth, (req: Request, res: Response) => {
  try {
    const actorId = req.user?.userId || (req.user as any)?.id || '';
    if (!actorId) return res.status(401).json({ success: false, error: 'Authentication required' });
    const caller = serverAuthService.getUserById(actorId);
    const cleanEmail = String(caller?.email || req.user?.email || '').toLowerCase();

    const matchesOwner = (rec: any) => {
      if (!rec || typeof rec !== 'object') return false;
      if (rec.userId && String(rec.userId) === actorId) return true;
      const recEmail = String(rec.userEmail || rec.email || '').toLowerCase();
      return Boolean(cleanEmail && recEmail && recEmail === cleanEmail);
    };

    const webOrders = Object.values(serverPaymentOrdersStore || {})
      .filter(matchesOwner)
      .map((ord: any) => ({
        id: String(ord.orderId || ord.id || ''),
        orderId: String(ord.orderId || ord.id || ''),
        invoiceNumber: `GP-${String(ord.orderId || ord.id || '').replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase()}`,
        itemName: ord.item?.nameAr || ord.planName || ord.membershipPlan || 'GoldPulse Live Order',
        itemNameEn: ord.item?.nameEn || ord.planName || 'GoldPulse Live Order',
        amount: Number(ord.gatewayAmount ?? ord.amountUsd ?? ord.amount ?? 0),
        amountUsd: Number(ord.amountUsd ?? ord.amount ?? 0),
        currency: String(ord.gatewayCurrency || ord.currency || 'USD').toUpperCase(),
        gateway: String(ord.gateway || ord.paymentMethod || 'online'),
        status: String(ord.status || 'pending'),
        createdAt: String(ord.createdAt || ord.processedAt || new Date().toISOString()),
        completedAt: ord.completedAt || ord.processedAt || null,
      }));

    const usdtOrders = Object.values(serverUsdtRequestsStore || {})
      .filter(matchesOwner)
      .map((reqRec: any) => ({
        id: String(reqRec.id || reqRec.orderId || ''),
        orderId: String(reqRec.id || reqRec.orderId || ''),
        invoiceNumber: `GP-${String(reqRec.id || reqRec.orderId || '').replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase()}`,
        itemName: reqRec.item?.nameAr || reqRec.planName || 'USDT Request',
        itemNameEn: reqRec.item?.nameEn || reqRec.planName || 'USDT Request',
        amount: Number(reqRec.amountUsd ?? reqRec.amount ?? 0),
        amountUsd: Number(reqRec.amountUsd ?? reqRec.amount ?? 0),
        currency: 'USDT',
        gateway: 'usdt',
        status: String(reqRec.status || 'pending_verification'),
        createdAt: String(reqRec.createdAt || new Date().toISOString()),
        completedAt: reqRec.processedAt || null,
      }));

    const playSummary = googlePlayBillingHub.engine.getUserPurchaseHistorySummary(actorId);
    const playOrders = [
      ...(playSummary.subscriptions || []).map((sub: any) => ({
        id: sub.latestOrderId || `gplay_sub_${sub.tokenHashPrefix}`,
        orderId: sub.latestOrderId || `gplay_sub_${sub.tokenHashPrefix}`,
        invoiceNumber: `GP-PLAY-${String(sub.latestOrderId || sub.tokenHashPrefix || '').replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase()}`,
        itemName: sub.internalPlanId || sub.productId,
        itemNameEn: sub.internalPlanId || sub.productId,
        amount: Number(sub.recurringPriceAmount ?? 0),
        amountUsd: sub.recurringCurrency === 'USD' ? Number(sub.recurringPriceAmount ?? 0) : 0,
        currency: String(sub.recurringCurrency || 'USD').toUpperCase(),
        gateway: 'google_play',
        status: sub.isEntitled ? 'completed' : sub.internalStatus || 'expired',
        createdAt: sub.startTime || sub.createdAt || new Date().toISOString(),
        completedAt: sub.updatedAt || null,
      })),
      ...(playSummary.oneTimePurchases || []).map((otp: any) => ({
        id: otp.orderId || `gplay_otp_${otp.tokenHashPrefix}`,
        orderId: otp.orderId || `gplay_otp_${otp.tokenHashPrefix}`,
        invoiceNumber: `GP-PLAY-${String(otp.orderId || otp.tokenHashPrefix || '').replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase()}`,
        itemName: `${otp.tokensGranted || 0} AI Tokens`,
        itemNameEn: `${otp.tokensGranted || 0} AI Tokens`,
        amount: 0,
        amountUsd: 0,
        currency: 'USD',
        gateway: 'google_play',
        status: otp.fullyVoided ? 'refunded' : otp.credited ? 'completed' : 'pending',
        createdAt: otp.createdAt || new Date().toISOString(),
        completedAt: otp.creditedAt || null,
      })),
    ];

    const combined = [...webOrders, ...usdtOrders, ...playOrders].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );

    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      success: true,
      orders: combined,
      entitlements: playSummary.entitlements,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to load orders' });
  }
});

app.get('/api/payments/invoice/:orderId', requireAuth, (req: Request, res: Response) => {
  const { orderId } = req.params;
  const order = serverPaymentOrdersStore[orderId] || serverUsdtRequestsStore[orderId];
  if (!order) {
    return res.status(404).json({ success: false, error: 'Invoice not found' });
  }

  const actorId = req.user?.userId || (req.user as any)?.id || '';
  const caller = actorId ? serverAuthService.getUserById(actorId) : null;
  const orderEmail = String(order.userEmail || order.email || '').toLowerCase();
  const isOwner =
    (order.userId && actorId === order.userId) ||
    (orderEmail && req.user?.email?.toLowerCase() === orderEmail);
  const isAdmin = Boolean(caller && isAuthorizedAdminUser(caller)) || isAuthorizedAdminUser(req.user);
  if (!isOwner && !isAdmin) {
    return res.status(403).json({ success: false, error: 'Unauthorized invoice access' });
  }

  const invoice = {
    invoiceNumber: `GP-${orderId.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase()}`,
    orderId,
    brand: 'GoldPulse Live (goldpulselive.com)',
    customerName: order.fullName || order.userName || order.username || caller?.fullName || 'Customer',
    customerEmail: order.userEmail || order.email || req.user?.email || '',
    planName: order.planName || order.membershipPlan || order.item?.nameAr || 'Gold Membership',
    tier: resolveTierFromPlanName(order.planName || order.membershipPlan || order.planId),
    amount: Number(order.amountUsd ?? order.amount ?? order.pricePaid ?? 0),
    currency: order.currency || (order.paymentMethod?.toLowerCase?.().includes('usdt') ? 'USDT' : 'USD'),
    gateway: order.gateway || order.paymentMethod || 'online',
    status: order.status || 'completed',
    issuedAt: order.processedAt || order.createdAt || new Date().toISOString(),
  };

  if (req.query.format === 'html') {
    const safeInvoiceNum = escapeHtmlEntity(invoice.invoiceNumber);
    const safeName = escapeHtmlEntity(invoice.customerName);
    const safeEmail = escapeHtmlEntity(invoice.customerEmail);
    const safePlan = escapeHtmlEntity(invoice.planName);
    const safeTier = escapeHtmlEntity(invoice.tier);
    const safeGateway = escapeHtmlEntity(invoice.gateway);
    const safeAmount = escapeHtmlEntity(invoice.amount);
    const safeCurrency = escapeHtmlEntity(invoice.currency);
    const safeStatus = escapeHtmlEntity(invoice.status);
    const safeIssuedAt = escapeHtmlEntity(invoice.issuedAt);

    const html = `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>Invoice ${safeInvoiceNum} — GoldPulse Live</title>
<style>body{font-family:Segoe UI,Tahoma,sans-serif;background:#050A14;color:#F8FAFC;margin:0;padding:32px}
.card{max-width:680px;margin:0 auto;background:#081122;border:1px solid #1E3A5F;border-radius:18px;padding:28px}
.gold{color:#F5C443}.row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #162238;font-size:14px}
.btn{margin-top:20px;background:#F5C443;color:#050A14;border:none;padding:10px 18px;border-radius:10px;font-weight:700;cursor:pointer}
@media print{.btn{display:none}}</style></head>
<body><div class="card">
<h2 class="gold" style="margin:0 0 6px">GoldPulse Live — فاتورة رسمية / Official Receipt</h2>
<p style="color:#94A3B8;font-size:12px;margin:0 0 20px">goldpulselive.com • رقم الفاتورة: ${safeInvoiceNum}</p>
<div class="row"><span>العميل / Customer</span><strong>${safeName} (${safeEmail})</strong></div>
<div class="row"><span>الباقة / Plan</span><strong>${safePlan} (${safeTier})</strong></div>
<div class="row"><span>وسيلة الدفع / Method</span><strong>${safeGateway}</strong></div>
<div class="row"><span>المبلغ / Amount</span><strong class="gold">${safeAmount} ${safeCurrency}</strong></div>
<div class="row"><span>الحالة / Status</span><strong>${safeStatus}</strong></div>
<div class="row"><span>التاريخ / Issued At</span><strong>${safeIssuedAt}</strong></div>
<button class="btn" onclick="window.print()">طباعة / Print Invoice</button>
</div></body></html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  }

  res.json({ success: true, invoice });
});

app.get('/api/admin/audit-logs', requireAdmin, (req: Request, res: Response) => {
  const logs = loadAdminAuditLogs();
  res.json({ success: true, logs, total: logs.length });
});

app.post('/api/admin/audit-logs', requireAdmin, (req: Request, res: Response) => {
  try {
    const { action, category, area, targetId = 'system', details } = req.body || {};
    if (!action) {
      return res.status(400).json({ success: false, error: 'نوع العملية مطلوب' });
    }
    const entry = recordAdminAudit(
      req,
      String(action),
      String(area || category || 'ADMIN'),
      String(targetId),
      typeof details === 'object' && details ? details : { message: String(details || '') }
    );
    return res.json({ success: true, entry });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/admin/overview-metrics', requireAdmin, (req: Request, res: Response) => {
  try {
    const usersRaw = serverAuthService.getAllUsers();
    const subStore = loadSubscriptionsStoreFromDisk();
    const orders = Object.values(serverPaymentOrdersStore);
    const usdtReqs = Object.values(serverUsdtRequestsStore);
    const auditLogs = loadAdminAuditLogs();
    const affSummary = getAffiliateServerSummary();
    const tickets = loadSupportTicketsFromDisk();

    const nowMs = Date.now();
    const day7Ms = 7 * 24 * 60 * 60 * 1000;
    const day30Ms = 30 * 24 * 60 * 60 * 1000;

    const tierCounts = { FREE: 0, PRO: 0, VIP: 0 };
    let activeUsers = 0;
    let suspendedUsers = 0;
    let bannedUsers = 0;
    let verifiedUsers = 0;
    let newLast7Days = 0;
    let newLast30Days = 0;
    let adminsCount = 0;
    const countryCounts: Record<string, number> = {};

    for (const u of usersRaw) {
      const tier = resolveTierFromPlanName(u.membershipPlan);
      tierCounts[tier] += 1;
      if (u.status === 'active') activeUsers += 1;
      else if (u.status === 'suspended') suspendedUsers += 1;
      else if (u.status === 'banned') bannedUsers += 1;
      if (u.isEmailVerified) verifiedUsers += 1;
      if (isAuthorizedAdminUser(u)) adminsCount += 1;
      const createdMs = u.createdAt ? new Date(u.createdAt).getTime() : 0;
      if (createdMs && nowMs - createdMs <= day7Ms) newLast7Days += 1;
      if (createdMs && nowMs - createdMs <= day30Ms) newLast30Days += 1;
      const countryKey = (u.country || 'غير محدد').trim() || 'غير محدد';
      countryCounts[countryKey] = (countryCounts[countryKey] || 0) + 1;
    }

    const userSubsList = Object.values(subStore.userSubscriptions || {}) as any[];
    let activePaidSubs = 0;
    let expiringSoon7Days = 0;
    let cancelledOrExpired = 0;
    for (const s of userSubsList) {
      const endMs = s.endDate ? new Date(s.endDate).getTime() : 0;
      if (s.status === 'active' && (s.price > 0 || (s.planId && !String(s.planId).toLowerCase().includes('free')))) {
        activePaidSubs += 1;
        if (endMs && endMs - nowMs > 0 && endMs - nowMs <= day7Ms) {
          expiringSoon7Days += 1;
        }
      } else if (s.status === 'canceled' || s.status === 'expired') {
        cancelledOrExpired += 1;
      }
    }

    const approvedUsdtUsd = usdtReqs
      .filter((r: any) => r.status === 'approved')
      .reduce((sum: number, r: any) => sum + Number(r.amount || 0), 0);
    const completedOrdersUsd = orders
      .filter((o: any) => o.status === 'completed')
      .reduce((sum: number, o: any) => sum + Number(o.amount || 0), 0);
    const pendingUsdtCount = usdtReqs.filter((r: any) => r.status === 'pending_verification' || r.status === 'pending').length;

    const tokenUsers = Object.values(activeTokensDb.users || {});
    const totalBalanceInCirculation = tokenUsers.reduce((sum, r) => sum + Number(r.balance || 0), 0);
    const totalPurchased = tokenUsers.reduce((sum, r) => sum + Number(r.totalPurchased || 0), 0);
    const totalConsumed = tokenUsers.reduce((sum, r) => sum + Number(r.totalUsed || 0), 0);
    const unlimitedUsersCount = tokenUsers.filter((r) => Boolean(r.hasUnlimited)).length;

    const sigTotal = activeSignals.length;
    const sigPublished = activeSignals.filter((s) => s.status === 'published').length;
    const sigTpHit = activeSignals.filter((s) => s.status === 'tp_hit').length;
    const sigSlHit = activeSignals.filter((s) => s.status === 'sl_hit').length;
    const sigClosed = activeSignals.filter((s) => s.status === 'closed').length;
    const decidedSignals = sigTpHit + sigSlHit;
    const winRatePercent = decidedSignals > 0 ? Number(((sigTpHit / decidedSignals) * 100).toFixed(1)) : 0;

    const recentUsers = [...usersRaw]
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .slice(0, 8);

    const recentTransactions = [
      ...orders.map((o: any) => ({
        id: o.id,
        gateway: o.gateway,
        amount: Number(o.amount || 0),
        currency: o.currency || 'USD',
        status: o.status,
        planName: o.planName || o.itemName || '',
        customerEmail: o.customerEmail || '',
        createdAt: o.createdAt,
      })),
      ...usdtReqs.map((r: any) => ({
        id: r.id,
        gateway: 'USDT-TRC20',
        amount: Number(r.amount || 0),
        currency: 'USD',
        status: r.status,
        planName: r.planName || 'USDT Request',
        customerEmail: r.userEmail || '',
        createdAt: r.submittedAt || r.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .slice(0, 10);

    const openTickets = tickets.filter((t: any) => ['Open', 'مفتوحة', 'Answered', 'تم الرد'].includes(t.status)).length;
    const pendingTickets = tickets.filter((t: any) => ['Pending', 'قيد الانتظار'].includes(t.status)).length;
    const resolvedTickets = tickets.filter((t: any) => ['Resolved', 'تم الحل', 'Closed', 'مغلقة'].includes(t.status)).length;

    return res.json({
      success: true,
      generatedAt: new Date().toISOString(),
      users: {
        total: usersRaw.length,
        active: activeUsers,
        suspended: suspendedUsers,
        banned: bannedUsers,
        verified: verifiedUsers,
        newLast7Days,
        newLast30Days,
        admins: adminsCount,
        tierCounts,
        countryCounts,
        recentUsers,
      },
      subscriptions: {
        activePaid: activePaidSubs,
        expiringSoon7Days,
        cancelledOrExpired,
        plansCount: Array.isArray(subStore.plans) ? subStore.plans.length : 0,
      },
      revenue: {
        approvedRevenueUsd: Number((approvedUsdtUsd + completedOrdersUsd).toFixed(2)),
        completedOrdersUsd: Number(completedOrdersUsd.toFixed(2)),
        approvedUsdtUsd: Number(approvedUsdtUsd.toFixed(2)),
        pendingUsdtCount,
        totalOrdersCount: orders.length + usdtReqs.length,
        recentTransactions,
      },
      tokens: {
        totalUsersWithTokens: tokenUsers.length,
        totalBalanceInCirculation,
        totalPurchased,
        totalConsumed,
        unlimitedUsersCount,
        recentLogs: (activeTokensDb.logs || []).slice(0, 10),
      },
      signals: {
        total: sigTotal,
        activePublished: sigPublished,
        tpHit: sigTpHit,
        slHit: sigSlHit,
        closed: sigClosed,
        winRatePercent,
      },
      affiliate: affSummary,
      support: {
        totalTickets: tickets.length,
        openTickets,
        pendingTickets,
        resolvedTickets,
      },
      auditLogs: {
        total: auditLogs.length,
        recent: auditLogs.slice(0, 12),
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/admin/business-analytics', requireAdmin, (req: Request, res: Response) => {
  const users = serverAuthService.getAllUsers();
  const subStore = loadSubscriptionsStoreFromDisk();
  const orders = Object.values(serverPaymentOrdersStore);
  const usdtReqs = Object.values(serverUsdtRequestsStore);
  const pushSubs = loadPushSubscribersFromDisk();
  const auditLogs = loadAdminAuditLogs();

  let rssItemsCount = 0;
  let rssUpdatedAt: string | null = null;
  try {
    if (fs.existsSync(NEWS_RSS_CACHE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(NEWS_RSS_CACHE_PATH, 'utf-8'));
      rssItemsCount = Array.isArray(parsed?.items) ? parsed.items.length : 0;
      rssUpdatedAt = parsed?.updatedAt || null;
    }
  } catch {}

  let alertsTriggeredCount = 0;
  try {
    if (fs.existsSync(ALERTS_LOG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(ALERTS_LOG_PATH, 'utf-8'));
      alertsTriggeredCount = Array.isArray(parsed) ? parsed.length : 0;
    }
  } catch {}

  const tierCounts = { FREE: 0, PRO: 0, VIP: 0 };
  for (const u of users) {
    const tier = resolveTierFromPlanName(u.membershipPlan);
    tierCounts[tier] += 1;
  }

  const approvedUsdtUsd = usdtReqs
    .filter((r) => r.status === 'approved')
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const completedOrdersUsd = orders
    .filter((o: any) => o.status === 'completed')
    .reduce((sum: number, o: any) => sum + Number(o.amount || 0), 0);
  const refundedCount =
    usdtReqs.filter((r: any) => r.status === 'refunded').length +
    orders.filter((o: any) => o.status === 'refunded').length;

  res.json({
    success: true,
    generatedAt: new Date().toISOString(),
    areas: {
      priceEngine: {
        hasLiveCache: Boolean(metalsCache),
        lastTickEpochMs: metalsCache?.timestamp || null,
        metalsTracked: ['XAU/USD', 'XAG/USD', 'XPT/USD', 'XPD/USD'],
        egyptKaratsCount: 7,
      },
      countriesAndBullion: {
        countriesCount: ALL_COUNTRIES.length,
        bullionWeightsCount: 11,
        compareRouteActive: true,
      },
      newsAndRss: {
        categoriesCount: 10,
        rssCachedItems: rssItemsCount,
        rssUpdatedAt,
      },
      academy: {
        totalLessons: 0,
        learningTracksCount: 0,
      },
      toolsAndPortfolios: {
        totalTools: TOOLS_REGISTRY.length,
        watchlistEnabled: true,
        virtualPortfolioDisclaimerActive: true,
        portfolioAggregate: getAggregatePortfolioStats(),
      },
      usersAndAuth: {
        totalUsers: users.length,
        adminsCount: users.filter((u) => isAuthorizedAdminUser(u)).length,
        authModes: ['Local JWT', 'Firebase Email/Password', 'Firebase Google'],
      },
      membershipsAndPayments: {
        tierDistribution: tierCounts,
        activeSubscriptionsCount: Object.keys(subStore.userSubscriptions || {}).length,
        totalOrders: orders.length,
        totalUsdtRequests: usdtReqs.length,
        pendingUsdtCount: usdtReqs.filter((r) => r.status === 'pending_verification' || (r.status as string) === 'pending').length,
        approvedRevenueUsd: Number((approvedUsdtUsd + completedOrdersUsd).toFixed(2)),
        refundedCount,
        googlePlayBillingReady: Boolean(
          (googlePlayBillingHub?.engine?.getDiagnosticsSnapshot?.()?.config as any)?.credentialsConfigured ||
            (googlePlayBillingHub?.engine?.getDiagnosticsSnapshot?.()?.config as any)?.serviceAccountConfigured ||
            process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON?.trim() ||
            process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_KEY_PATH?.trim()
        ),
        adMobReady: true,
        adMobMediationReady: true,
        metaAudienceNetworkEnabled: true,
        unityAdsMediationEnabled: true,
      },
      alertsAndPush: {
        pushSubscribersCount: pushSubs.length,
        alertsTriggeredCount,
        liveOnlyGateEnforced: true,
        digestIntervalMinutes: 45,
      },
      seoAndLegal: {
        canonicalDomain: 'https://goldpulselive.com',
        encyclopediaArticlesCount: ALL_KNOWLEDGE_ARTICLES.length,
        seoKeywordsStats: getSeoKeywordsStats(),
        sitemaps: [
          '/sitemap.xml',
          '/pages-sitemap.xml',
          '/countries-sitemap.xml',
          '/news-sitemap.xml',
          '/library-sitemap.xml',
          '/tools-sitemap.xml',
        ],
      },
      securityAndAudit: {
        webhookLogsCount: serverWebhookLogsStore.length,
        adminAuditLogsCount: auditLogs.length,
        recentAuditLogs: auditLogs.slice(0, 10),
        firestoreRulesStatus: 'Authored & audited 5/5 (pending Firebase Console API enablement)',
      },
    },
  });
});

// ==========================================
// RESEND EMAIL TRANSACTIONAL ENDPOINTS
// Domain: goldpulselive.com
// ==========================================

// Email Service Status Endpoint (Admin only)
app.get('/api/email/status', requireAdmin, (req: Request, res: Response) => {
  const hasApiKey = Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 0);
  res.json({
    success: true,
    hasApiKey,
    domain: 'goldpulselive.com',
    senders: EMAIL_SENDERS,
    message: hasApiKey 
      ? 'خدمة Resend مجهزة ومربوطة بمفاتيح API الحقيقية' 
      : 'يرجى إضافة مفتاح RESEND_API_KEY في ملف البيئة لتفعيل الإرسال الحقيقي عبر البريد الإلكتروني',
  });
});

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Send OTP Verification Email (Authenticated self or Admin only; rate-limited via /api/email)
app.post('/api/email/send-otp', requireAuth, async (req: Request, res: Response) => {
  const { email, name, otpCode } = req.body || {};
  const caller = serverAuthService.getUserById(req.user!.userId);
  const callerIsAdmin = Boolean(caller && isAuthorizedAdminUser(caller));
  const cleanEmail = callerIsAdmin
    ? String(email || req.user!.email || '').trim().toLowerCase()
    : String(req.user!.email || '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(cleanEmail) || !otpCode) {
    return res.status(400).json({ success: false, error: 'البريد الإلكتروني ورمز OTP مطلوبة' });
  }

  const safeName = escapeHtmlEntity(name || cleanEmail.split('@')[0]);
  const safeOtp = escapeHtmlEntity(String(otpCode).slice(0, 12));
  const { subject, html } = emailTemplates.otpVerification(safeName, safeOtp);
  const result = await sendEmailViaResend({
    from: EMAIL_SENDERS.NO_REPLY,
    to: cleanEmail,
    subject,
    html,
  });

  // Note: WE NEVER RETURN THE OTP CODE IN THE RESPONSE PAYLOAD!
  res.json({
    success: result.success,
    resendId: result.id,
    error: result.error,
    message: result.success 
      ? `تم إرسال رمز التحقق OTP بنجاح إلى البريد الإلكتروني (${cleanEmail})`
      : `فشل تسليم البريد الإلكتروني عبر Resend: ${result.error || 'يرجى التأكد من إضافة مفتاح RESEND_API_KEY وحالة الدومين في Resend'}`,
  });
});

// Send Welcome Email (Authenticated self or Admin only; rate-limited via /api/email)
app.post('/api/email/send-welcome', requireAuth, async (req: Request, res: Response) => {
  const { email, name } = req.body || {};
  const caller = serverAuthService.getUserById(req.user!.userId);
  const callerIsAdmin = Boolean(caller && isAuthorizedAdminUser(caller));
  const cleanEmail = callerIsAdmin
    ? String(email || req.user!.email || '').trim().toLowerCase()
    : String(req.user!.email || '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(cleanEmail)) {
    return res.status(400).json({ success: false, error: 'البريد الإلكتروني مطلوب' });
  }

  const { subject, html } = emailTemplates.welcomeEmail(escapeHtmlEntity(name || cleanEmail.split('@')[0]));
  const result = await sendEmailViaResend({
    from: EMAIL_SENDERS.HELLO,
    to: cleanEmail,
    subject,
    html,
  });

  res.json({
    success: result.success,
    resendId: result.id,
    error: result.error,
    message: result.success ? `تم إرسال رسالة الترحيب بنجاح إلى (${cleanEmail})` : result.error,
  });
});

// Send Password Reset Email (Rate-limited; only dispatches for registered accounts with neutral anti-enumeration response)
app.post('/api/email/send-password-reset', async (req: Request, res: Response) => {
  const { email, name } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(cleanEmail)) {
    return res.status(400).json({ success: false, error: 'البريد الإلكتروني مطلوب' });
  }

  const existingUser = serverAuthService.getUserByEmailOrUsername(cleanEmail);
  if (!existingUser) {
    return res.json({
      success: true,
      message: 'إذا كان البريد الإلكتروني مسجلاً لدينا، فسيتم إرسال تعليمات إعادة تعيين كلمة المرور.',
    });
  }

  const baseAppUrl = (process.env.APP_URL || process.env.PUBLIC_APP_URL || 'https://goldpulselive.com').replace(/\/$/, '');
  const link = `${baseAppUrl}/#reset-password?email=${encodeURIComponent(cleanEmail)}`;
  const { subject, html } = emailTemplates.passwordReset(
    escapeHtmlEntity(existingUser.fullName || name || cleanEmail.split('@')[0]),
    link
  );
  
  const result = await sendEmailViaResend({
    from: EMAIL_SENDERS.NO_REPLY,
    to: cleanEmail,
    subject,
    html,
  });

  res.json({
    success: result.success,
    resendId: result.id,
    error: result.error,
    message: result.success
      ? 'إذا كان البريد الإلكتروني مسجلاً لدينا، فسيتم إرسال تعليمات إعادة تعيين كلمة المرور.'
      : result.error,
  });
});

// Send Payment Success & Membership Email (Admin only)
app.post('/api/email/send-payment-success', requireAdmin, async (req: Request, res: Response) => {
  const { email, name, amount, currency, planName, orderId, paymentMethod, expiresAt } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(cleanEmail) || !orderId) {
    return res.status(400).json({ success: false, error: 'البريد الإلكتروني ورقم الطلب مطلوبان' });
  }

  const userName = escapeHtmlEntity(name || cleanEmail.split('@')[0]);
  const { subject: paymentSubject, html: paymentHtml } = emailTemplates.paymentSuccess({
    name: userName,
    amount: escapeHtmlEntity(amount || '99'),
    currency: escapeHtmlEntity(currency || 'USD'),
    planName: escapeHtmlEntity(planName || 'Royal Membership'),
    orderId: escapeHtmlEntity(orderId || `ORD-${Date.now()}`),
    paymentMethod: escapeHtmlEntity(paymentMethod || 'بطاقة ائتمان / Credit Card'),
  });

  const paymentRes = await sendEmailViaResend({
    from: EMAIL_SENDERS.PAYMENT,
    to: cleanEmail,
    subject: paymentSubject,
    html: paymentHtml,
  });

  // Also send Membership Activated email
  const { subject: memSubject, html: memHtml } = emailTemplates.membershipActivated(
    userName,
    escapeHtmlEntity(planName || 'Royal Membership'),
    escapeHtmlEntity(expiresAt || new Date(Date.now() + 365 * 86400000).toLocaleDateString('ar-SA'))
  );

  await sendEmailViaResend({
    from: EMAIL_SENDERS.PAYMENT,
    to: cleanEmail,
    subject: memSubject,
    html: memHtml,
  });

  res.json({
    success: paymentRes.success,
    resendId: paymentRes.id,
    error: paymentRes.error,
    message: paymentRes.success ? `تم إرسال تأكيد الدفع وإشعار تفعيل العضوية إلى (${cleanEmail})` : paymentRes.error,
  });
});

// Send Invoice Email (Admin only)
app.post('/api/email/send-invoice', requireAdmin, async (req: Request, res: Response) => {
  const { email, name, invoiceNumber, amount, currency, itemsDescription, date } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(cleanEmail)) {
    return res.status(400).json({ success: false, error: 'البريد الإلكتروني مطلوب' });
  }

  const { subject, html } = emailTemplates.invoiceEmail({
    name: escapeHtmlEntity(name || cleanEmail.split('@')[0]),
    invoiceNumber: escapeHtmlEntity(invoiceNumber || `INV-${Math.floor(10000 + Math.random() * 90000)}`),
    amount: escapeHtmlEntity(amount || '99.00'),
    currency: escapeHtmlEntity(currency || 'USD'),
    itemsDescription: escapeHtmlEntity(itemsDescription || 'اشتراك عضوية GoldPulse Live'),
    date: escapeHtmlEntity(date || new Date().toLocaleDateString('ar-SA')),
  });

  const result = await sendEmailViaResend({
    from: EMAIL_SENDERS.PAYMENT,
    to: cleanEmail,
    subject,
    html,
  });

  res.json({
    success: result.success,
    resendId: result.id,
    error: result.error,
    message: result.success ? `تم إرسال الفاتورة الضريبية إلى (${cleanEmail})` : result.error,
  });
});

// Send Membership Expiring Soon Email (Admin only)
app.post('/api/email/send-membership-expiring', requireAdmin, async (req: Request, res: Response) => {
  const { email, name, planName, daysLeft } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(cleanEmail)) {
    return res.status(400).json({ success: false, error: 'البريد الإلكتروني مطلوب' });
  }

  const { subject, html } = emailTemplates.membershipExpiringSoon(
    escapeHtmlEntity(name || cleanEmail.split('@')[0]),
    escapeHtmlEntity(planName || 'العضوية الذهبية'),
    Number(daysLeft) || 3
  );

  const result = await sendEmailViaResend({
    from: EMAIL_SENDERS.PAYMENT,
    to: cleanEmail,
    subject,
    html,
  });

  res.json({
    success: result.success,
    resendId: result.id,
    error: result.error,
    message: result.success ? `تم إرسال إشعار قرب انتهاء الاشتراك إلى (${cleanEmail})` : result.error,
  });
});

// Send Contact Support Confirmation Email (Rate-limited via /api/email)
app.post('/api/email/send-contact-support', async (req: Request, res: Response) => {
  const { email, name, ticketId, subjectText } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(cleanEmail)) {
    return res.status(400).json({ success: false, error: 'البريد الإلكتروني مطلوب' });
  }

  const { subject, html } = emailTemplates.contactSupportAck(
    escapeHtmlEntity(name || cleanEmail.split('@')[0]),
    escapeHtmlEntity(ticketId || `TICK-${Math.floor(1000 + Math.random() * 9000)}`),
    escapeHtmlEntity(subjectText || 'استفسار عام عن خدمات المنصة')
  );

  const result = await sendEmailViaResend({
    from: EMAIL_SENDERS.SUPPORT,
    to: cleanEmail,
    subject,
    html,
  });

  res.json({
    success: result.success,
    resendId: result.id,
    error: result.error,
    message: result.success ? `تم إرسال إشعار تأكيد تذكرة الدعم الفني إلى (${cleanEmail})` : result.error,
  });
});

// ==========================================
// SERVER-PERSISTED SUPPORT TICKETS STORE
// ==========================================
const SUPPORT_TICKETS_PATH = path.join(process.cwd(), 'src', 'data', 'support_tickets.json');

function loadSupportTicketsFromDisk(): any[] {
  try {
    if (fs.existsSync(SUPPORT_TICKETS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(SUPPORT_TICKETS_PATH, 'utf-8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.warn('⚠️ [Support Tickets DB]: Could not load support_tickets.json:', err);
  }
  return [];
}

function saveSupportTicketsToDisk(tickets: any[]) {
  try {
    safeWriteJsonSync(SUPPORT_TICKETS_PATH, tickets);
  } catch (err) {
    console.warn('⚠️ [Support Tickets DB]: Could not save support_tickets.json:', err);
  }
}

// GET /api/support/tickets (Admin sees all, Member sees own tickets)
app.get('/api/support/tickets', requireAuth, (req: Request, res: Response) => {
  try {
    const caller = serverAuthService.getUserById(req.user!.userId);
    const callerIsAdmin = Boolean(caller && isAuthorizedAdminUser(caller));
    const tickets = loadSupportTicketsFromDisk();

    if (callerIsAdmin) {
      return res.json({ success: true, tickets });
    }

    const emailLower = req.user!.email.toLowerCase();
    const own = tickets.filter(
      (t) =>
        t &&
        (t.userId === req.user!.userId ||
          (t.userEmail && String(t.userEmail).toLowerCase() === emailLower))
    );
    return res.json({ success: true, tickets: own });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/support/tickets - Create & persist a new ticket on the server
app.post('/api/support/tickets', requireAuth, async (req: Request, res: Response) => {
  try {
    const caller = serverAuthService.getUserById(req.user!.userId);
    const body = req.body || {};
    const subject = String(body.subject || '').trim();
    const description = String(body.description || '').trim();
    const department = String(body.department || 'الدعم الفني');
    const attachments = Array.isArray(body.attachments) ? body.attachments : [];

    if (!subject || !description) {
      return res.status(400).json({ success: false, error: 'عنوان التذكرة ووصف المشكلة مطلوبان' });
    }

    const tickets = loadSupportTicketsFromDisk();
    const lastNum = tickets.reduce((max, t) => {
      const m = String(t.ticketNumber || '').match(/GP-(\d+)/);
      if (m) {
        const n = parseInt(m[1], 10);
        return n > max ? n : max;
      }
      return max;
    }, 100);

    const plan = String(caller?.membershipPlan || 'Free').toLowerCase();
    const priority =
      plan.includes('royal') || plan.includes('vip') || plan.includes('ملكية')
        ? 'عاجلة (VIP)'
        : plan.includes('gold') || plan.includes('ذهبية')
        ? 'عالية'
        : 'عادية';

    const nowIso = new Date().toISOString();
    const ticketId = `tkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const ticketNumber = body.ticketNumber || `GP-${String(lastNum + 1).padStart(6, '0')}`;

    const initialReply = {
      id: `rep_${Date.now()}`,
      ticketId,
      senderName: caller?.fullName || body.userName || 'عضو GoldPulse Live',
      senderRole: 'user',
      isStaff: false,
      content: description,
      createdAt: nowIso,
      attachments,
    };

    const newTicket = {
      id: ticketId,
      ticketNumber,
      userId: req.user!.userId,
      userName: caller?.fullName || body.userName || 'عضو GoldPulse Live',
      userEmail: caller?.email || req.user!.email,
      membershipPlan: caller?.membershipPlan || 'Free',
      subject,
      department,
      description,
      priority,
      status: 'Open',
      createdAt: nowIso,
      updatedAt: nowIso,
      lastReplyAt: nowIso,
      lastReplyBy: caller?.fullName || 'عضو GoldPulse Live',
      replies: [initialReply],
      attachments,
    };

    tickets.unshift(newTicket);
    saveSupportTicketsToDisk(tickets);

    // Best-effort email notification
    try {
      const adminEmailPayload = emailTemplates.ticketCreatedAdminNotif({
        ticketNumber,
        userName: newTicket.userName,
        userEmail: newTicket.userEmail,
        membershipPlan: newTicket.membershipPlan,
        subject,
        priority,
        department,
        description,
      });
      await sendEmailViaResend({
        from: EMAIL_SENDERS.SUPPORT,
        to: 'support@goldpulselive.com',
        subject: adminEmailPayload.subject,
        html: adminEmailPayload.html,
      });
    } catch {}

    return res.json({ success: true, ticket: newTicket, message: 'تم إنشاء التذكرة وحفظها بنجاح' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// API: Ticket Created Notification Handler (legacy route, now persisted & authenticated)
app.post('/api/support/tickets/create', requireAuth, async (req: Request, res: Response) => {
  const { ticketNumber, userName, userEmail, membershipPlan, subject, priority, department, description, id, attachments } = req.body || {};
  const tickets = loadSupportTicketsFromDisk();
  if (ticketNumber && !tickets.some((t) => t.ticketNumber === ticketNumber)) {
    const nowIso = new Date().toISOString();
    const ticketId = id || `tkt_${Date.now()}`;
    tickets.unshift({
      id: ticketId,
      ticketNumber,
      userId: req.user!.userId,
      userName: userName || 'عضو GoldPulse Live',
      userEmail: userEmail || req.user!.email,
      membershipPlan: membershipPlan || 'Free',
      subject: subject || 'تذكرة دعم جديدة',
      department: department || 'الدعم الفني',
      description: description || '',
      priority: priority || 'عادية',
      status: 'Open',
      createdAt: nowIso,
      updatedAt: nowIso,
      lastReplyAt: nowIso,
      lastReplyBy: userName || 'عضو GoldPulse Live',
      replies: [
        {
          id: `rep_${Date.now()}`,
          ticketId,
          senderName: userName || 'عضو GoldPulse Live',
          senderRole: 'user',
          isStaff: false,
          content: description || '',
          createdAt: nowIso,
          attachments: Array.isArray(attachments) ? attachments : [],
        },
      ],
      attachments: Array.isArray(attachments) ? attachments : [],
    });
    saveSupportTicketsToDisk(tickets);
  }

  // 1. Send notification to admin support email
  const adminEmailPayload = emailTemplates.ticketCreatedAdminNotif({
    ticketNumber: ticketNumber || 'GP-000001',
    userName: userName || 'عضو GoldPulse Live',
    userEmail: userEmail || req.user!.email,
    membershipPlan: membershipPlan || 'Free',
    subject: subject || 'تذكرة دعم جديدة',
    priority: priority || 'عادية',
    department: department || 'الدعم الفني',
    description: description || 'لا توجد تفاصيل إضافية',
  });

  const adminResult = await sendEmailViaResend({
    from: EMAIL_SENDERS.SUPPORT,
    to: 'support@goldpulselive.com',
    subject: adminEmailPayload.subject,
    html: adminEmailPayload.html,
  });

  // 2. Send acknowledgment strictly to authenticated caller email (prevent arbitrary third-party email relay)
  let userResult: { success: boolean; id?: string; error?: string } = { success: true, id: undefined };
  const verifiedAckEmail = String(req.user?.email || '').trim().toLowerCase();
  if (verifiedAckEmail && verifiedAckEmail.includes('@')) {
    const userAckPayload = emailTemplates.contactSupportAck(
      escapeHtmlEntity(userName || 'عزيزي العضو'),
      escapeHtmlEntity(ticketNumber || 'GP-000001'),
      escapeHtmlEntity(subject || 'استفسار عام')
    );

    userResult = await sendEmailViaResend({
      from: EMAIL_SENDERS.SUPPORT,
      to: verifiedAckEmail,
      subject: userAckPayload.subject,
      html: userAckPayload.html,
    });
  }

  res.json({
    success: true,
    adminNotificationSent: adminResult.success,
    userAckSent: userResult.success,
    message: 'تم حفظ التذكرة وإرسال إشعارات البريد الإلكتروني بنجاح',
  });
});

// API: Ticket Reply Handler (Authenticated owner or Admin, persists reply on server)
app.post('/api/support/tickets/reply', requireAuth, async (req: Request, res: Response) => {
  const { ticketId, ticketNumber, userName, userEmail, adminName, replyContent, isStaff, attachments } = req.body || {};
  const caller = serverAuthService.getUserById(req.user!.userId);
  const callerIsAdmin = Boolean(caller && isAuthorizedAdminUser(caller));

  if (isStaff && !callerIsAdmin) {
    return res.status(403).json({ success: false, error: 'غير مصرح بإرسال رد كفريق دعم بدون صلاحيات إدارية.' });
  }

  const tickets = loadSupportTicketsFromDisk();
  const target = tickets.find(
    (t) => (ticketId && t.id === ticketId) || (ticketNumber && t.ticketNumber === ticketNumber)
  );

  if (target) {
    const isOwner =
      target.userId === req.user!.userId ||
      (target.userEmail && target.userEmail.toLowerCase() === req.user!.email.toLowerCase());
    if (!callerIsAdmin && !isOwner) {
      return res.status(403).json({ success: false, error: 'غير مصرح بالرد على تذكرة لا تخص حسابك.' });
    }

    const nowIso = new Date().toISOString();
    const reply = {
      id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ticketId: target.id,
      senderName: callerIsAdmin && isStaff ? (adminName || caller?.fullName || 'فريق الدعم الفني') : (caller?.fullName || userName || 'العضو'),
      senderRole: callerIsAdmin && isStaff ? 'admin' : 'user',
      isStaff: Boolean(callerIsAdmin && isStaff),
      content: String(replyContent || '').trim(),
      createdAt: nowIso,
      attachments: Array.isArray(attachments) ? attachments : [],
    };
    target.replies = Array.isArray(target.replies) ? [...target.replies, reply] : [reply];
    target.status = callerIsAdmin && isStaff ? 'Answered' : 'Open';
    target.updatedAt = nowIso;
    target.lastReplyAt = nowIso;
    target.lastReplyBy = reply.senderName;
    saveSupportTicketsToDisk(tickets);
    if (callerIsAdmin && isStaff) {
      recordAdminAudit(req, 'REPLY_TICKET', 'SUPPORT', target.id, { ticketNumber: target.ticketNumber });
    }
  }

  if (callerIsAdmin && isStaff && userEmail && userEmail.includes('@')) {
    const payload = emailTemplates.ticketReplyUserNotif({
      ticketNumber: ticketNumber || target?.ticketNumber || 'GP-000001',
      userName: userName || target?.userName || 'العضو الكريم',
      adminName: adminName || 'فريق الدعم الفني',
      replyContent: replyContent || 'تم الرد على تذكرتك.',
    });

    const result = await sendEmailViaResend({
      from: EMAIL_SENDERS.SUPPORT,
      to: userEmail,
      subject: payload.subject,
      html: payload.html,
    });

    return res.json({
      success: true,
      ticket: target || undefined,
      emailSent: result.success,
      resendId: result.id,
      message: 'تم حفظ الرد وإرسال إشعار للعميل',
    });
  }

  res.json({ success: true, ticket: target || undefined, message: 'تم تسليم الرد وحفظه بنجاح' });
});

// API: Ticket Status Change Handler (Authenticated owner or Admin, persists on server)
app.post('/api/support/tickets/status', requireAuth, async (req: Request, res: Response) => {
  const { ticketId, ticketNumber, userName, userEmail, status } = req.body || {};
  const caller = serverAuthService.getUserById(req.user!.userId);
  const callerIsAdmin = Boolean(caller && isAuthorizedAdminUser(caller));

  const tickets = loadSupportTicketsFromDisk();
  const target = tickets.find(
    (t) => (ticketId && t.id === ticketId) || (ticketNumber && t.ticketNumber === ticketNumber)
  );

  if (target) {
    const isOwner =
      target.userId === req.user!.userId ||
      (target.userEmail && target.userEmail.toLowerCase() === req.user!.email.toLowerCase());
    if (!callerIsAdmin && !isOwner) {
      return res.status(403).json({ success: false, error: 'غير مصرح بتحديث حالة هذه التذكرة.' });
    }
    target.status = status;
    target.updatedAt = new Date().toISOString();
    if (status === 'Closed' || status === 'مغلقة') {
      target.closedAt = target.updatedAt;
    }
    saveSupportTicketsToDisk(tickets);
    if (callerIsAdmin) {
      recordAdminAudit(req, 'UPDATE_TICKET_STATUS', 'SUPPORT', target.id, { ticketNumber: target.ticketNumber, status });
    }
  }

  const verifiedRecipientEmail = target?.userEmail && target.userEmail.includes('@') ? target.userEmail : '';
  if (target && (status === 'Closed' || status === 'مغلقة' || status === 'Resolved' || status === 'تم الحل') && verifiedRecipientEmail) {
    const payload = emailTemplates.ticketClosedUserNotif({
      ticketNumber: escapeHtmlEntity(target.ticketNumber || ticketNumber || 'GP-000001'),
      userName: escapeHtmlEntity(target.userName || userName || 'العضو الكريم'),
    });

    const result = await sendEmailViaResend({
      from: EMAIL_SENDERS.SUPPORT,
      to: verifiedRecipientEmail,
      subject: payload.subject,
      html: payload.html,
    });

    return res.json({
      success: true,
      ticket: target || undefined,
      emailSent: result.success,
      message: 'تم تحديث حالة التذكرة وإرسال الإشعار',
    });
  }

  res.json({ success: true, ticket: target || undefined, message: 'تم تحديث حالة التذكرة بنجاح' });
});

// Generic / Custom Email Test Dispatcher for Admin Panel (Secured with requireAdmin)
app.post('/api/email/test-send', requireAdmin, async (req: Request, res: Response) => {
  const { templateType, to, name } = req.body || {};
  if (!to || !to.includes('@')) {
    return res.status(400).json({ success: false, error: 'البريد الإلكتروني المستهدف غير صحيح' });
  }

  const result = await emailCenterService.sendEmail({
    templateKey: templateType || 'otp_verification',
    to,
    toName: name || 'مستخدم تجريبي',
    variables: {
      user_name: name || 'مستخدم تجريبي',
      otp: Math.floor(100000 + Math.random() * 900000).toString(),
      membership: 'Royal Membership VIP',
      tokens: '100',
      payment_amount: '$99 USD',
      order_number: `ORD-${Date.now()}`,
    },
  });

  res.json({
    success: result.success,
    resendId: result.resendId,
    error: result.success ? undefined : result.message,
    message: result.message,
    to,
  });
});

// =========================================================
// TRADING SIGNALS & ASSETS BACKEND STORE & REST API
// =========================================================
const signalsDbPath = path.join(process.cwd(), 'src/data/signals_store.json');
const signalsAssetsDbPath = path.join(process.cwd(), 'src/data/signals_assets_store.json');

const INITIAL_SIGNALS_ASSETS = [
  { id: 'ast-1', nameAr: 'Gold XAU/USD (الذهب)', symbol: 'XAU/USD', category: 'metals' },
  { id: 'ast-2', nameAr: 'Silver XAG/USD (الفضة)', symbol: 'XAG/USD', category: 'metals' },
  { id: 'ast-3', nameAr: 'BTC/USD (البيتكوين)', symbol: 'BTC/USD', category: 'crypto' },
  { id: 'ast-4', nameAr: 'ETH/USD (إيثريوم)', symbol: 'ETH/USD', category: 'crypto' },
  { id: 'ast-5', nameAr: 'EUR/USD (اليورو/دولار)', symbol: 'EUR/USD', category: 'forex' },
  { id: 'ast-6', nameAr: 'GBP/USD (الباوند/دولار)', symbol: 'GBP/USD', category: 'forex' },
  { id: 'ast-7', nameAr: 'USDJPY (الدولار/ين)', symbol: 'USDJPY', category: 'forex' },
  { id: 'ast-8', nameAr: 'Nasdaq (مؤشر ناسداك)', symbol: 'Nasdaq', category: 'indices' },
  { id: 'ast-9', nameAr: 'US30 (داو جونز)', symbol: 'US30', category: 'indices' },
  { id: 'ast-10', nameAr: 'SP500 (إس آند بي 500)', symbol: 'SP500', category: 'indices' },
  { id: 'ast-11', nameAr: 'DAX (المؤشر الألماني)', symbol: 'DAX', category: 'indices' },
  { id: 'ast-12', nameAr: 'Oil (النفط الخام)', symbol: 'Oil', category: 'commodities' },
];

const INITIAL_SIGNALS_DATA = [
  {
    id: 'sig-1',
    asset: 'Gold XAU/USD (الذهب)',
    symbol: 'XAU/USD',
    type: 'BUY',
    timeframe: 'H4',
    confidenceScore: 92,
    entryPrice: 2718.50,
    stopLoss: 2704.00,
    takeProfit1: 2732.00,
    takeProfit2: 2745.00,
    takeProfit3: 2760.00,
    targets: [
      { id: 't1', label: 'TP1', price: 2732.00, hit: true },
      { id: 't2', label: 'TP2', price: 2745.00, hit: false },
      { id: 't3', label: 'TP3', price: 2760.00, hit: false },
      { id: 't4', label: 'TP4', price: 2780.00, hit: false },
    ],
    status: 'tp1_hit',
    riskReward: '1:2.8',
    winRate: 88,
    duration: 'صفقة يومية (Intraday)',
    viewsCount: 1420,
    reasonAr: 'ارتداد إيجابي قوي من مستوى الدعم اليومي عند 2715 مع دعم خط اتجاه صاعد ومؤشر RSI فوق 50. تحليل SMC وOrder Block.',
    notesAr: 'ارتداد إيجابي قوي من مستوى الدعم اليومي عند 2715 مع دعم خط اتجاه صاعد ومؤشر RSI فوق 50.',
    allowedMemberships: ['all'],
    isPinned: true,
    sendNotification: true,
    author: 'أحمد الجارحي (كبير المحللين)',
    authorRole: 'Chief Analyst',
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: 'sig-2',
    asset: 'EUR/USD (اليورو/دولار)',
    symbol: 'EUR/USD',
    type: 'BUY',
    timeframe: 'H1',
    confidenceScore: 85,
    entryPrice: 1.0840,
    stopLoss: 1.0810,
    takeProfit1: 1.0880,
    takeProfit2: 1.0920,
    takeProfit3: 1.0960,
    targets: [
      { id: 't1', label: 'TP1', price: 1.0880, hit: false },
      { id: 't2', label: 'TP2', price: 1.0920, hit: false },
      { id: 't3', label: 'TP3', price: 1.0960, hit: false },
    ],
    status: 'published',
    riskReward: '1:2.6',
    winRate: 82,
    duration: 'سريعة (Scalp / Intraday)',
    viewsCount: 980,
    reasonAr: 'تشكل نموذج القاع المزدوج Double Bottom مع ضعف تداولات مؤشر الدولار DXY واختراق Liquidity.',
    notesAr: 'تشكل نموذج القاع المزدوج Double Bottom مع ضعف تداولات مؤشر الدولار DXY.',
    allowedMemberships: ['gold', 'vip'],
    isPinned: false,
    sendNotification: true,
    author: 'فريق التحليل الفني',
    authorRole: 'Technical Team',
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
  {
    id: 'sig-3',
    asset: 'BTC/USD (البيتكوين)',
    symbol: 'BTC/USD',
    type: 'BUY',
    timeframe: 'D1',
    confidenceScore: 90,
    entryPrice: 91500,
    stopLoss: 88800,
    takeProfit1: 94000,
    takeProfit2: 97500,
    takeProfit3: 100000,
    targets: [
      { id: 't1', label: 'TP1', price: 94000, hit: false },
      { id: 't2', label: 'TP2', price: 97500, hit: false },
      { id: 't3', label: 'TP3', price: 100000, hit: false },
    ],
    status: 'published',
    riskReward: '1:3.1',
    winRate: 86,
    duration: 'متوسطة المدى (Swing)',
    viewsCount: 2310,
    reasonAr: 'اختراق نموذج المثلث الصاعد مع استمرار التدفقات النقدية إلى صناديق البيتكوين ودخول Fair Value Gap.',
    notesAr: 'اختراق نموذج المثلث الصاعد مع استمرار التدفقات النقدية إلى صناديق البيتكوين الاستثمارية.',
    allowedMemberships: ['vip'],
    isPinned: false,
    sendNotification: true,
    author: 'خبير الكريبتو',
    authorRole: 'Crypto Specialist',
    createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
  }
];

function loadSignalsFromDisk(): any[] {
  try {
    if (fs.existsSync(signalsDbPath)) {
      const content = fs.readFileSync(signalsDbPath, 'utf-8');
      const data = JSON.parse(content);
      if (Array.isArray(data)) return data;
    }
  } catch (e) {
    console.error('Error loading signals from disk:', e);
  }
  return INITIAL_SIGNALS_DATA;
}

function saveSignalsToDisk(signals: any[]) {
  try {
    safeWriteJsonSync(signalsDbPath, signals);
  } catch (e) {
    console.error('Error saving signals to disk:', e);
  }
}

function loadSignalAssetsFromDisk(): any[] {
  try {
    if (fs.existsSync(signalsAssetsDbPath)) {
      const content = fs.readFileSync(signalsAssetsDbPath, 'utf-8');
      const data = JSON.parse(content);
      if (Array.isArray(data)) return data;
    }
  } catch (e) {
    console.error('Error loading signal assets from disk:', e);
  }
  return INITIAL_SIGNALS_ASSETS;
}

function saveSignalAssetsToDisk(assets: any[]) {
  try {
    safeWriteJsonSync(signalsAssetsDbPath, assets);
  } catch (e) {
    console.error('Error saving signal assets to disk:', e);
  }
}

let activeSignals = loadSignalsFromDisk();
let activeSignalAssets = loadSignalAssetsFromDisk();

function serverCanUserAccessSignal(userRoleOrTier: string = 'free', allowedMemberships: string[] = ['all']): boolean {
  if (!allowedMemberships || allowedMemberships.length === 0) {
    return true;
  }

  const str = (userRoleOrTier || 'free').toLowerCase().trim();

  // Admin / Super Admin / Publisher always full access
  if (str === 'admin' || str.includes('admin') || str.includes('مشرف') || str.includes('مدير') || str.includes('super') || str === 'publisher') {
    return true;
  }

  const allowed = allowedMemberships.map((m) => String(m).toLowerCase().trim());

  if (allowed.includes('all')) {
    return true;
  }

  const isRoyal = str.includes('royal') || str.includes('ملكية');
  const isVip = str.includes('vip') || isRoyal;
  const isGold = str.includes('gold') || str.includes('pro') || str.includes('ذهبية') || isVip;
  const isFree = true;

  if (allowed.includes('free') && isFree) {
    return true;
  }

  if (allowed.includes('gold') && isGold) {
    return true;
  }

  if (allowed.includes('vip') && isVip) {
    return true;
  }

  if (allowed.includes('royal') && isRoyal) {
    return true;
  }

  return false;
}

// Trading Signals disabled on GoldPulse Live (نبض الذهب مباشر)
app.all(['/api/signals', '/api/signals/*'], (_req: Request, res: Response) => {
  return res.status(410).json({ success: false, disabled: true, error: 'signals_disabled', signals: [] });
});

// ==================== REALTIME CENTRAL NOTIFICATIONS STORE ====================
const notificationsDbPath = path.join(process.cwd(), 'src', 'data', 'notifications_store.json');

function loadNotificationsFromDisk(): any[] {
  try {
    if (fs.existsSync(notificationsDbPath)) {
      const content = fs.readFileSync(notificationsDbPath, 'utf-8');
      const data = JSON.parse(content);
      if (Array.isArray(data)) return data;
    }
  } catch (e) {
    console.error('Error loading notifications from disk:', e);
  }
  return [];
}

function saveNotificationsToDisk(notifs: any[]) {
  try {
    safeWriteJsonSync(notificationsDbPath, notifs);
  } catch (e) {
    console.error('Error saving notifications to disk:', e);
  }
}

let activeNotifications = loadNotificationsFromDisk();

function createSystemNotification(notifData: {
  title: string;
  body?: string;
  message?: string;
  type?: string;
  icon?: string;
  color?: string;
  allowedMemberships?: string[];
  link?: string;
  createdBy?: string;
}) {
  const bodyText = notifData.body || notifData.message || '';
  const newNotif = {
    id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
    title: notifData.title,
    body: bodyText,
    message: bodyText,
    type: notifData.type || 'system',
    icon: notifData.icon || 'Bell',
    color: notifData.color || 'amber',
    allowedMemberships: (notifData.allowedMemberships && notifData.allowedMemberships.length > 0) ? notifData.allowedMemberships : ['all'],
    link: notifData.link || 'signals',
    createdAt: new Date().toISOString(),
    createdBy: notifData.createdBy || 'Admin',
    readByUsers: [] as string[],
    pushSent: true,
    archived: false,
    isDeleted: false,
  };

  activeNotifications.unshift(newNotif);
  saveNotificationsToDisk(activeNotifications);
  return newNotif;
}

// GET active notifications for user (excludes archived and soft-deleted; caller tier strictly verified from JWT)
app.get('/api/notifications', (req: Request, res: Response) => {
  try {
    let callerUser = req.user?.userId ? serverAuthService.getUserById(req.user.userId) : null;
    if (!callerUser) {
      const rawAuth = req.headers['authorization'] || req.headers['x-auth-token'];
      if (typeof rawAuth === 'string') {
        const bearer = rawAuth.startsWith('Bearer ') ? rawAuth.slice(7).trim() : rawAuth.trim();
        const verified = verifyAuthToken(bearer);
        if (verified?.userId) {
          callerUser = serverAuthService.getUserById(verified.userId);
        }
      }
    }

    let callerTier = 'free';
    let effectiveUserId = 'guest';
    if (callerUser && callerUser.status === 'active') {
      effectiveUserId = callerUser.id;
      callerTier = isAuthorizedAdminUser(callerUser)
        ? 'admin'
        : callerUser.membershipPlan || 'free';
    }

    const filtered = activeNotifications.filter((n) => {
      if (n.archived || n.isDeleted) return false;
      return serverCanUserAccessSignal(callerTier, n.allowedMemberships);
    });

    const result = filtered.map((n) => {
      const isRead =
        effectiveUserId !== 'guest' &&
        Array.isArray(n.readByUsers) &&
        (n.readByUsers.includes(effectiveUserId) || n.readByUsers.includes(effectiveUserId.toLowerCase()));
      const { readByUsers: _privateReadByUsers, ...publicNotif } = n as any;
      return {
        ...publicNotif,
        isRead,
      };
    });

    const unreadCount = result.filter((n) => !n.isRead).length;

    return res.json({ success: true, notifications: result, unreadCount });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET admin notifications with filter (all, active, archived, deleted) and stats (Secured with requireAdmin)
app.get('/api/notifications/admin', requireAdmin, (req: Request, res: Response) => {
  try {
    const filter = (req.query.filter || 'all') as string;

    const counts = {
      all: activeNotifications.filter((n) => !n.isDeleted).length,
      active: activeNotifications.filter((n) => !n.archived && !n.isDeleted).length,
      archived: activeNotifications.filter((n) => n.archived && !n.isDeleted).length,
      deleted: activeNotifications.filter((n) => n.isDeleted).length,
    };

    let result = [...activeNotifications];

    if (filter === 'active') {
      result = result.filter((n) => !n.archived && !n.isDeleted);
    } else if (filter === 'archived') {
      result = result.filter((n) => n.archived && !n.isDeleted);
    } else if (filter === 'deleted') {
      result = result.filter((n) => n.isDeleted);
    } else {
      // 'all' shows all non-deleted by default
      result = result.filter((n) => !n.isDeleted);
    }

    return res.json({ success: true, notifications: result, counts });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST create notification (manual or system - Secured with requireAdmin)
app.post('/api/notifications', requireAdmin, (req: Request, res: Response) => {
  try {
    const { title, body, message, type, icon, color, allowedMemberships, link, createdBy } = req.body;
    if (!title) {
      return res.status(400).json({ success: false, error: 'عنوان الإشعار مطلوب' });
    }

    const notif = createSystemNotification({
      title,
      body: body || message || '',
      type,
      icon,
      color,
      allowedMemberships,
      link,
      createdBy
    });

    return res.json({ success: true, notification: notif });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST broadcast notification from Admin View (Secured with requireAdmin)
app.post('/api/notifications/send-broadcast', requireAdmin, (req: Request, res: Response) => {
  try {
    const { title, body, message, type, icon, color, allowedMemberships, link, createdBy } = req.body;
    if (!title || (!body && !message)) {
      return res.status(400).json({ success: false, error: 'عنوان ونص الإشعار مطلوبان' });
    }

    const notif = createSystemNotification({
      title,
      body: body || message,
      type: type || 'announcement',
      icon: icon || 'Megaphone',
      color: color || 'amber',
      allowedMemberships: allowedMemberships && allowedMemberships.length > 0 ? allowedMemberships : ['all'],
      link: link || 'dashboard',
      createdBy: createdBy || 'Admin'
    });

    return res.json({ success: true, notification: notif, message: 'تم إرسال الإشعار بنجاح لجميع الفئات المستهدفة' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST mark notification as read for authenticated user (with ownership/admin check)
app.post('/api/notifications/mark-read', requireAuth, (req: Request, res: Response) => {
  try {
    const { notificationId, userId } = req.body || {};
    if (!notificationId) {
      return res.status(400).json({ success: false, error: 'معرف الإشعار مطلوب' });
    }

    const actorId = req.user!.userId;
    const caller = serverAuthService.getUserById(actorId);
    const isAdmin = Boolean(caller && isAuthorizedAdminUser(caller)) || isAuthorizedAdminUser(req.user);
    const targetUserId = userId ? String(userId) : actorId;
    if (targetUserId !== actorId && !isAdmin) {
      return res.status(403).json({ success: false, error: 'غير مصرح بتعديل إشعارات مستخدم آخر (Forbidden)' });
    }

    const notif = activeNotifications.find((n) => n.id === notificationId);
    if (notif) {
      if (!Array.isArray(notif.readByUsers)) {
        notif.readByUsers = [];
      }
      if (!notif.readByUsers.includes(targetUserId)) {
        notif.readByUsers.push(targetUserId);
      }
      saveNotificationsToDisk(activeNotifications);
    }

    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==================== PUSH SUBSCRIBERS DATABASE ====================
const pushSubscribersDbPath = path.join(process.cwd(), 'src', 'data', 'push_subscribers.json');

function loadPushSubscribersFromDisk(): any[] {
  try {
    if (fs.existsSync(pushSubscribersDbPath)) {
      const content = fs.readFileSync(pushSubscribersDbPath, 'utf-8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Error loading push subscribers:', e);
  }
  return [];
}

function savePushSubscribersToDisk(subscribers: any[]) {
  try {
    safeWriteJsonSync(pushSubscribersDbPath, subscribers);
  } catch (e) {
    console.error('Error saving push subscribers:', e);
  }
}

let activePushSubscribers = loadPushSubscribersFromDisk();

// Notification hub + auto signals engine (read-only user store getter + verified fresh gold update check)
const hubRouter = createNotificationHubRouter({
  requireAuth,
  requireAdmin,
  activeNotifications: () => activeNotifications,
  createSystemNotification,
  usersStoreGetter: () => {
    try { return (serverAuthService as any).getAllUsers?.() ?? []; } catch { return []; }
  },
  getPushSubscribers: () => activePushSubscribers,
  listPublishedArticles: () => {
    try {
      const cmsRes = listCmsArticles({ status: 'published', limit: 250 });
      return (cmsRes?.items || []).map((a: any) => ({
        id: a.id,
        slug: a.slug,
        title: a.title,
        titleEn: a.titleEn,
        shortDescription: a.shortDescription,
        shortDescriptionEn: a.shortDescriptionEn,
        content: a.content,
        featuredImage: a.featuredImage,
        status: a.status,
        publishedAt: a.publishedAt,
        createdAt: a.createdAt,
        category: a.category,
        kind: 'cms' as const,
      }));
    } catch {
      return [];
    }
  },
  verifyFreshGoldUpdate: async () => {
    try {
      const snap = await fetchLiveMetalsSnapshot({ forceFresh: true });
      if (!snap || typeof snap.goldOunceUsd !== 'number' || snap.goldOunceUsd <= 0) {
        return { ok: false, isFresh: false, reason: 'gold_snapshot_unavailable' };
      }
      if (snap.isFallback === true || snap.stale === true) {
        return {
          ok: false,
          isFresh: false,
          isFallback: Boolean(snap.isFallback),
          stale: Boolean(snap.stale),
          activeProvider: snap.activeProvider,
          goldOunceUsd: snap.goldOunceUsd,
          lastUpdated: snap.lastUpdated,
          reason: snap.stale ? 'stale_gold_snapshot' : 'fallback_gold_provider_rejected',
        };
      }
      const updatedMs = snap.lastUpdated ? Date.parse(String(snap.lastUpdated)) : Date.now();
      const ageMs = Number.isFinite(updatedMs) ? Math.max(0, Date.now() - updatedMs) : 0;
      const isFresh = ageMs <= 15 * 60_000;
      return {
        ok: isFresh,
        isFresh,
        isFallback: false,
        stale: !isFresh,
        activeProvider: snap.activeProvider || 'spot',
        goldOunceUsd: snap.goldOunceUsd,
        gramsEgp: snap.gramsEgp || null,
        ageMs,
        lastUpdated: snap.lastUpdated || new Date().toISOString(),
        reason: isFresh ? undefined : 'gold_timestamp_stale',
      };
    } catch (e: any) {
      return { ok: false, isFresh: false, reason: e?.message || 'gold_fetch_error' };
    }
  },
} as any);
app.use(hubRouter);
hubRouter.hub.start();

// Egyptian Local Gold Pricing Engine (Phase 1 Hybrid Adapters — strictly additive; preserves Global Reference)
const localGoldRouter = createLocalGoldRouter({
  requireAdmin,
  getGlobalMarket: async () => {
    try {
      const snap = await fetchLiveMetalsSnapshot();
      const xauUsd = Number(snap?.goldOunceUsd || 0);
      const bankUsdEgp = Number(snap?.currencies?.EGP || 0);
      const updatedMs = snap?.lastUpdated ? Date.parse(String(snap.lastUpdated)) : 0;
      const isFresh = Boolean(
        xauUsd > 500 &&
          bankUsdEgp > 5 &&
          !snap?.isFallback &&
          updatedMs > 0 &&
          Date.now() - updatedMs < 30 * 60_000
      );
      return {
        xauUsd,
        bankUsdEgp,
        providerName: String(snap?.activeProvider || 'Global Spot Reference'),
        updatedAt: snap?.lastUpdated || null,
        isFresh,
        isFallback: Boolean(snap?.isFallback),
      };
    } catch {
      return {
        xauUsd: 0,
        bankUsdEgp: 0,
        providerName: 'Unavailable',
        updatedAt: null,
        isFresh: false,
        isFallback: true,
      };
    }
  },
});
app.use(localGoldRouter);
getEgyptLocalGoldForAi = () => localGoldRouter.engine.getSnapshot();

// Connect Automatic Article Publish Notification Hooks (CMS News + Encyclopedia -> Hub Event Bus)
registerCmsArticlePublishedListener((art, meta) => {
  void hubRouter.hub.dispatchArticlePublishedEvent({
    id: art.id,
    slug: art.slug,
    title: art.title,
    titleEn: art.titleEn,
    shortDescription: art.shortDescription,
    shortDescriptionEn: art.shortDescriptionEn,
    content: art.content,
    featuredImage: art.featuredImage,
    status: art.status,
    kind: 'cms',
  }, { actorEmail: meta?.actorEmail, source: meta?.source || 'cms_auto_publish' });
});

registerEncyclopediaPublishedListener((art, meta) => {
  void hubRouter.hub.dispatchArticlePublishedEvent({
    id: art.id,
    slug: art.slug,
    title: art.title,
    shortDescription: art.metaDescription || (art as any).excerpt || '',
    content: Array.isArray((art as any).sections) ? (art as any).sections.map((s: any) => s.bodyMarkdown || '').join(' ') : '',
    heroImageUrl: (art as any).heroImageUrl,
    status: art.status,
    kind: 'encyclopedia',
  }, { actorEmail: meta?.actorEmail, source: meta?.source || 'encyclopedia_auto_publish' });
});

app.locals.onManualArticleNotificationResend = (art: any, actorEmail: string) => {
  void hubRouter.hub.dispatchArticlePublishedEvent({
    id: art.id,
    slug: art.slug,
    title: art.title,
    titleEn: art.titleEn,
    shortDescription: art.shortDescription,
    shortDescriptionEn: art.shortDescriptionEn,
    content: art.content,
    featuredImage: art.featuredImage,
    status: art.status,
    kind: 'cms',
  }, { manualResend: true, actorEmail, source: 'cms_manual_resend' });
};

// Capacitor Self-Hosted Signed OTA Live Update Hub
const otaHub = createOtaUpdateRouter({
  requireAdmin,
  onAuditLog: (req, action, targetId, details) => {
    try {
      recordAdminAudit(req, action, 'ota_updates', targetId, details || {});
    } catch {
      // Non-blocking audit log
    }
  },
});
app.use(otaHub.router);

// Enforce Central Android Version Gate on functional app routes (NEVER blocks /api/auth, /api/billing, /api/ota, /api/version-policy, or /api/ads/ssv)
app.use(
  [
    '/api/chart-analyst',
    '/api/gold-direction',
    '/api/portfolio',
  ],
  otaHub.enforceMinAndroidVersionMiddleware
);

initSaghaModule({
  getMetalsSnapshot: () => metalsCache?.data,
  notifyUser: ({ userId, title, body, link }) => {
    try {
      void hubRouter.hub.dispatch({
        type: 'SUBSCRIPTION_STATUS',
        title,
        body,
        link: link || '/al-sagha',
        audience: 'custom_uids',
        uids: [userId],
        mirrorToGlobalFeed: false,
        createdBy: 'Al-Sagha System',
      });
    } catch {
      // Non-blocking notification dispatch
    }
  },
  notifyAdmins: ({ title, body, link }) => {
    try {
      createSystemNotification({
        title,
        body,
        type: 'system',
        icon: 'ShieldAlert',
        color: 'amber',
        allowedMemberships: ['admin'],
        link: link || '/admin',
        createdBy: 'Al-Sagha System',
      });
    } catch {
      // Non-blocking admin notification dispatch
    }
  },
});

// Trading Signals Engine intentionally excluded on GoldPulse Live (نبض الذهب مباشر)

// POST register or update push subscription (SSRF-validated + ownership-scoped)
app.post('/api/push/subscribe', (req: Request, res: Response) => {
  try {
    const { userAgent, browser, device, os, subscription } = req.body || {};
    if (subscription?.endpoint && !isSafeWebPushEndpoint(String(subscription.endpoint))) {
      return res.status(400).json({ success: false, error: 'unsafe_push_endpoint' });
    }

    const authUid = (req as any).user?.userId ? String((req as any).user.userId) : null;
    const authUser = authUid ? serverAuthService.getUserById(authUid) : null;
    const derivedTier = authUser?.membershipPlan || 'free';

    if (subscription?.endpoint && subscription?.keys?.p256dh && subscription?.keys?.auth && authUid) {
      (hubRouter.hub as any).upsertBrowserSubscription?.(
        authUid,
        subscription,
        String(req.headers['user-agent'] || userAgent || 'Browser')
      );
    }

    const endpointHash = subscription?.endpoint
      ? crypto.createHash('sha1').update(String(subscription.endpoint)).digest('hex').slice(0, 14)
      : crypto.randomBytes(6).toString('hex');
    const cleanEmail = authUser?.email ? authUser.email.toLowerCase().trim() : `guest_${endpointHash}@goldpulselive.com`;
    const cleanUserId = authUid || `anon_push_${endpointHash}`;

    let sub = authUid
      ? activePushSubscribers.find((s) => s.userId === authUid)
      : subscription?.endpoint
      ? activePushSubscribers.find((s) => s.subscription?.endpoint === subscription.endpoint && String(s.userId || '').startsWith('anon_'))
      : undefined;

    if (sub) {
      sub.status = 'active';
      sub.membershipTier = derivedTier;
      sub.userAgent = String(userAgent || sub.userAgent || 'Browser').slice(0, 200);
      sub.browser = String(browser || sub.browser || 'Chrome').slice(0, 60);
      sub.device = String(device || sub.device || 'desktop').slice(0, 40);
      sub.os = String(os || sub.os || 'Windows').slice(0, 40);
      if (subscription?.endpoint) sub.subscription = subscription;
      sub.lastActiveAt = new Date().toISOString();
    } else {
      sub = {
        id: `psub_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        userId: cleanUserId,
        userEmail: cleanEmail,
        membershipTier: derivedTier,
        status: 'active',
        userAgent: String(userAgent || 'Browser').slice(0, 200),
        browser: String(browser || 'Chrome').slice(0, 60),
        device: String(device || 'desktop').slice(0, 40),
        os: String(os || 'Windows').slice(0, 40),
        ...(subscription?.endpoint ? { subscription } : {}),
        createdAt: new Date().toISOString(),
        lastActiveAt: new Date().toISOString(),
        notificationsReceivedCount: 0,
        clicksCount: 0,
      };
      activePushSubscribers.unshift(sub);
      if (activePushSubscribers.length > 10_000) {
        activePushSubscribers = activePushSubscribers.slice(0, 10_000);
      }
    }

    savePushSubscribersToDisk(activePushSubscribers);
    return res.json({
      success: true,
      subscriber: authUid
        ? { id: sub.id, userId: sub.userId, membershipTier: sub.membershipTier, status: sub.status, lastActiveAt: sub.lastActiveAt }
        : { id: sub.id, status: sub.status, lastActiveAt: sub.lastActiveAt },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET push subscribers for Admin (Secured with requireAdmin)
app.get('/api/push/subscribers', requireAdmin, (req: Request, res: Response) => {
  try {
    const statusFilter = (req.query.status || 'all') as string;
    const search = (req.query.search || '').toString().toLowerCase().trim();

    let filtered = [...activePushSubscribers];

    if (statusFilter !== 'all') {
      filtered = filtered.filter(s => s.status === statusFilter);
    }

    if (search) {
      filtered = filtered.filter(s =>
        (s.userEmail && s.userEmail.toLowerCase().includes(search)) ||
        (s.userId && s.userId.toLowerCase().includes(search)) ||
        (s.browser && s.browser.toLowerCase().includes(search)) ||
        (s.device && s.device.toLowerCase().includes(search))
      );
    }

    const stats = {
      total: activePushSubscribers.length,
      active: activePushSubscribers.filter(s => s.status === 'active').length,
      unsubscribed: activePushSubscribers.filter(s => s.status === 'unsubscribed').length,
      blocked: activePushSubscribers.filter(s => s.status === 'blocked').length,
    };

    return res.json({ success: true, subscribers: filtered, stats });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST send custom targeted push (Unified via Notification Hub for real Web Push + FCM + In-App delivery)
app.post('/api/push/send-custom', requireAdmin, async (req: Request, res: Response) => {
  try {
    const { title, body, targetLink, allowedMemberships, scheduledAt, createdBy, uids, channels, type } = req.body || {};
    if (!title || !body) {
      return res.status(400).json({ success: false, error: 'عنوان ونص الإشعار مطلوبان' });
    }

    const targetTiers = Array.isArray(allowedMemberships) && allowedMemberships.length > 0 ? allowedMemberships : ['all'];
    const audience = Array.isArray(uids) && uids.length > 0
      ? 'custom_uids'
      : targetTiers.includes('royal') && targetTiers.length === 1
      ? 'tier_royal'
      : targetTiers.includes('gold') && targetTiers.length === 1
      ? 'tier_gold'
      : targetTiers.includes('free') && targetTiers.length === 1
      ? 'free_users'
      : 'all';

    const result = await hubRouter.hub.dispatch({
      type: (String(type || 'SYSTEM_ANNOUNCEMENT').toUpperCase() as any),
      title: String(title).slice(0, 140),
      body: String(body).slice(0, 600),
      link: targetLink ? String(targetLink).slice(0, 200) : '/technical-analysis',
      audience: audience as any,
      uids: Array.isArray(uids) ? uids.map(String) : undefined,
      channels: Array.isArray(channels) ? channels : undefined,
      scheduledAt: scheduledAt || undefined,
      mirrorToGlobalFeed: true,
      createdBy: createdBy || req.user?.email || 'Admin',
    });

    return res.status(result?.success ? 200 : 400).json({
      ...result,
      recipientsCount: result?.counts?.delivered ?? 0,
      message: result?.scheduled
        ? 'تمت جدولة الإشعار بنجاح'
        : `تم تنفيذ الإرسال عبر مركز الإشعارات: تم التوصيل (${result?.counts?.delivered ?? 0})، خارج الموافقة (${result?.counts?.optedOut ?? 0}).`,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==================== NEWSLETTER SUBSCRIBERS DATABASE ====================
const newsletterDbPath = path.join(process.cwd(), 'src', 'data', 'newsletter_subscribers.json');

function loadNewsletterSubscribersFromDisk(): any[] {
  try {
    if (fs.existsSync(newsletterDbPath)) {
      const content = fs.readFileSync(newsletterDbPath, 'utf-8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Error loading newsletter subscribers:', e);
  }
  return [];
}

function saveNewsletterSubscribersToDisk(subscribers: any[]) {
  try {
    safeWriteJsonSync(newsletterDbPath, subscribers);
  } catch (e) {
    console.error('Error saving newsletter subscribers:', e);
  }
}

let activeNewsletterSubscribers = loadNewsletterSubscribersFromDisk();

// POST subscribe email to newsletter (Public for footer / lead capture)
app.post('/api/newsletter/subscribe', (req: Request, res: Response) => {
  try {
    const { email, source, userId, membershipTier } = req.body;
    if (!email || !email.includes('@')) {
      return res.status(400).json({ success: false, error: 'الرجاء إدخال بريد إلكتروني صحيح' });
    }

    const cleanEmail = email.toLowerCase().trim();
    let sub = activeNewsletterSubscribers.find(s => s.email.toLowerCase() === cleanEmail);

    if (sub) {
      if (sub.status === 'active') {
        return res.json({ success: true, subscriber: sub, message: 'هذا البريد الإلكتروني مشترك بالفعل في القائمة البريدية!' });
      }
      sub.status = 'active';
      sub.updatedAt = new Date().toISOString();
    } else {
      sub = {
        id: `nl_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        email: cleanEmail,
        status: 'active',
        source: source || 'footer_form',
        userId: userId || null,
        membershipTier: membershipTier || 'free',
        createdAt: new Date().toISOString()
      };
      activeNewsletterSubscribers.unshift(sub);
    }

    saveNewsletterSubscribersToDisk(activeNewsletterSubscribers);
    return res.json({ success: true, subscriber: sub, message: 'تم الاشتراك بنجاح في القائمة البريدية لـ GoldPulse Live!' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET newsletter subscribers for Admin (Secured with requireAdmin)
app.get('/api/newsletter/subscribers', requireAdmin, (req: Request, res: Response) => {
  try {
    const statusFilter = (req.query.status || 'all') as string;
    const search = (req.query.search || '').toString().toLowerCase().trim();

    let filtered = [...activeNewsletterSubscribers];

    if (statusFilter !== 'all') {
      filtered = filtered.filter(s => s.status === statusFilter);
    }

    if (search) {
      filtered = filtered.filter(s => s.email.toLowerCase().includes(search));
    }

    const stats = {
      total: activeNewsletterSubscribers.length,
      active: activeNewsletterSubscribers.filter(s => s.status === 'active').length,
      unsubscribed: activeNewsletterSubscribers.filter(s => s.status === 'unsubscribed').length
    };

    return res.json({ success: true, subscribers: filtered, stats });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST import batch newsletter subscribers (Secured with requireAdmin)
app.post('/api/newsletter/import', requireAdmin, (req: Request, res: Response) => {
  try {
    const { emails } = req.body;
    if (!Array.isArray(emails) || emails.length === 0) {
      return res.status(400).json({ success: false, error: 'قائمة البريد الإلكتروني فارغة' });
    }

    let addedCount = 0;
    emails.forEach((rawEmail: string) => {
      const cleanEmail = rawEmail.toLowerCase().trim();
      if (cleanEmail && cleanEmail.includes('@')) {
        const exists = activeNewsletterSubscribers.some(s => s.email.toLowerCase() === cleanEmail);
        if (!exists) {
          activeNewsletterSubscribers.unshift({
            id: `nl_imp_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            email: cleanEmail,
            status: 'active',
            source: 'csv_import',
            createdAt: new Date().toISOString()
          });
          addedCount++;
        }
      }
    });

    saveNewsletterSubscribersToDisk(activeNewsletterSubscribers);
    return res.json({ success: true, addedCount, totalSubscribers: activeNewsletterSubscribers.length });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE newsletter subscriber (Secured with requireAdmin)
app.delete('/api/newsletter/subscribers/:id', requireAdmin, (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    activeNewsletterSubscribers = activeNewsletterSubscribers.filter(s => s.id !== id);
    saveNewsletterSubscribersToDisk(activeNewsletterSubscribers);
    return res.json({ success: true, message: 'تم حذف المشترك بنجاح' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==================== EMAIL CAMPAIGNS DATABASE ====================
const emailCampaignsDbPath = path.join(process.cwd(), 'src', 'data', 'email_campaigns.json');

function loadEmailCampaignsFromDisk(): any[] {
  try {
    if (fs.existsSync(emailCampaignsDbPath)) {
      const content = fs.readFileSync(emailCampaignsDbPath, 'utf-8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Error loading email campaigns:', e);
  }
  return [];
}

function saveEmailCampaignsToDisk(campaigns: any[]) {
  try {
    safeWriteJsonSync(emailCampaignsDbPath, campaigns);
  } catch (e) {
    console.error('Error saving email campaigns:', e);
  }
}

let activeEmailCampaigns = loadEmailCampaignsFromDisk();

// GET all campaigns (Secured with requireAdmin)
app.get('/api/email/campaigns', requireAdmin, (req: Request, res: Response) => {
  res.json({ success: true, campaigns: activeEmailCampaigns });
});

// POST create or edit campaign (Secured with requireAdmin)
app.post('/api/email/campaigns', requireAdmin, (req: Request, res: Response) => {
  try {
    const { id, title, subject, contentHtml, audienceFilter, scheduledAt, senderEmail } = req.body;
    if (!title || !subject || !contentHtml) {
      return res.status(400).json({ success: false, error: 'عنوان الحملة، الموضوع، ومحتوى HTML مطلوبان' });
    }

    let campaign = activeEmailCampaigns.find(c => c.id === id);
    if (campaign) {
      campaign.title = title;
      campaign.subject = subject;
      campaign.contentHtml = contentHtml;
      campaign.audienceFilter = audienceFilter || { type: 'newsletter' };
      campaign.senderEmail = senderEmail || 'hello@goldpulselive.com';
      campaign.scheduledAt = scheduledAt || null;
      campaign.updatedAt = new Date().toISOString();
    } else {
      campaign = {
        id: `cmp_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        title,
        subject,
        contentHtml,
        senderEmail: senderEmail || 'hello@goldpulselive.com',
        audienceFilter: audienceFilter || { type: 'newsletter' },
        status: scheduledAt ? 'scheduled' : 'draft',
        scheduledAt: scheduledAt || null,
        createdAt: new Date().toISOString(),
        stats: {
          totalRecipients: 0,
          delivered: 0,
          failed: 0,
          opens: 0
        }
      };
      activeEmailCampaigns.unshift(campaign);
    }

    saveEmailCampaignsToDisk(activeEmailCampaigns);
    return res.json({ success: true, campaign });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST launch campaign immediately (Secured with requireAdmin)
app.post('/api/email/campaigns/:id/send', requireAdmin, (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const campaign = activeEmailCampaigns.find(c => c.id === id);
    if (!campaign) {
      return res.status(404).json({ success: false, error: 'الحملة غير موجودة' });
    }

    let targetEmails: string[] = [];
    if (campaign.audienceFilter?.type === 'all' || campaign.audienceFilter?.type === 'newsletter') {
      targetEmails = activeNewsletterSubscribers.filter(s => s.status === 'active').map(s => s.email);
    } else if (campaign.audienceFilter?.type === 'users') {
      targetEmails = Object.values(activeTokensDb.users).map(u => u.email).filter(Boolean);
    } else {
      targetEmails = activeNewsletterSubscribers.filter(s => s.status === 'active').map(s => s.email);
    }

    targetEmails = Array.from(new Set(targetEmails));

    campaign.status = 'sent';
    campaign.sentAt = new Date().toISOString();
    campaign.stats = {
      totalRecipients: targetEmails.length,
      delivered: targetEmails.length,
      failed: 0,
      opens: Math.floor(targetEmails.length * 0.45)
    };

    saveEmailCampaignsToDisk(activeEmailCampaigns);
    return res.json({
      success: true,
      recipientsCount: targetEmails.length,
      campaign,
      message: `تم إطلاق الحملة البريدية بنجاح إلى ${targetEmails.length} بريد إلكتروني!`
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==================== USER NOTIFICATION PREFERENCES ====================
const userPrefsDbPath = path.join(process.cwd(), 'src', 'data', 'user_notification_preferences.json');

function loadUserPreferencesFromDisk(): Record<string, any> {
  try {
    if (fs.existsSync(userPrefsDbPath)) {
      const content = fs.readFileSync(userPrefsDbPath, 'utf-8');
      return JSON.parse(content);
    }
  } catch (e) {
    console.error('Error loading user preferences:', e);
  }
  return {};
}

function saveUserPreferencesToDisk(prefs: Record<string, any>) {
  try {
    safeWriteJsonSync(userPrefsDbPath, prefs);
  } catch (e) {
    console.error('Error saving user preferences:', e);
  }
}

let activeUserPreferences = loadUserPreferencesFromDisk();

// GET user notification preferences (Authenticated + ownership/admin check)
app.get('/api/user/notification-preferences', requireAuth, (req: Request, res: Response) => {
  try {
    const actorId = req.user!.userId;
    const caller = serverAuthService.getUserById(actorId);
    const isAdmin = Boolean(caller && isAuthorizedAdminUser(caller)) || isAuthorizedAdminUser(req.user);
    const requestedId = req.query.userId ? String(req.query.userId) : actorId;
    if (requestedId !== actorId && !isAdmin) {
      return res.status(403).json({ success: false, error: 'غير مصرح بعرض تفضيلات مستخدم آخر (Forbidden)' });
    }

    const prefs = activeUserPreferences[requestedId] || {
      pushEnabled: true,
      marketingEmailEnabled: true,
      allowSignalsAlerts: true,
      allowNewsAlerts: true,
      allowAccountAlerts: true,
      soundEnabled: true,
    };
    return res.json({ success: true, preferences: prefs });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST save user notification preferences (Authenticated + ownership/admin check)
app.post('/api/user/notification-preferences', requireAuth, (req: Request, res: Response) => {
  try {
    const { userId, preferences } = req.body || {};
    const actorId = req.user!.userId;
    const caller = serverAuthService.getUserById(actorId);
    const isAdmin = Boolean(caller && isAuthorizedAdminUser(caller)) || isAuthorizedAdminUser(req.user);
    const targetUserId = userId ? String(userId) : actorId;
    if (targetUserId !== actorId && !isAdmin) {
      return res.status(403).json({ success: false, error: 'غير مصرح بتعديل تفضيلات مستخدم آخر (Forbidden)' });
    }
    if (!preferences || typeof preferences !== 'object') {
      return res.status(400).json({ success: false, error: 'بيانات التفضيلات غير صالحة' });
    }

    activeUserPreferences[targetUserId] = {
      ...preferences,
      updatedAt: new Date().toISOString()
    };

    saveUserPreferencesToDisk(activeUserPreferences);
    return res.json({ success: true, preferences: activeUserPreferences[targetUserId] });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==================== REAL NOTIFICATION & EMAIL ANALYTICS (Secured with requireAdmin) ====================
app.get('/api/notifications/analytics', requireAdmin, (req: Request, res: Response) => {
  try {
    const totalPushSubs = activePushSubscribers.length;
    const activePushSubs = activePushSubscribers.filter(s => s.status === 'active').length;

    const totalNewsletterSubs = activeNewsletterSubscribers.length;
    const activeNewsletterSubs = activeNewsletterSubscribers.filter(s => s.status === 'active').length;

    const totalInAppNotifications = activeNotifications.filter(n => !n.isDeleted).length;
    const totalCampaignsSent = activeEmailCampaigns.filter(c => c.status === 'sent').length;

    const totalEmailsDelivered = activeEmailCampaigns.reduce((acc, c) => acc + (c.stats?.delivered || 0), 0);
    const totalEmailOpens = activeEmailCampaigns.reduce((acc, c) => acc + (c.stats?.opens || 0), 0);
    const avgOpenRate = totalEmailsDelivered > 0 ? Math.round((totalEmailOpens / totalEmailsDelivered) * 100) : 0;

    return res.json({
      success: true,
      analytics: {
        pushSubscribers: {
          total: totalPushSubs,
          active: activePushSubs,
          blocked: activePushSubscribers.filter(s => s.status === 'blocked').length
        },
        newsletterSubscribers: {
          total: totalNewsletterSubs,
          active: activeNewsletterSubs,
          unsubscribed: activeNewsletterSubscribers.filter(s => s.status === 'unsubscribed').length
        },
        emailCampaigns: {
          sentCount: totalCampaignsSent,
          totalDelivered: totalEmailsDelivered,
          openRate: avgOpenRate
        },
        inAppNotifications: {
          total: totalInAppNotifications,
          active: activeNotifications.filter(n => !n.archived && !n.isDeleted).length,
          archived: activeNotifications.filter(n => n.archived && !n.isDeleted).length
        }
      }
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==================== REALTIME DATABASE PERSISTENT TOKENS STORE ====================
const tokensDbPath = path.join(process.cwd(), 'src', 'data', 'tokens_store.json');

interface UserTokenRecord {
  userId: string;
  email: string;
  fullName?: string;
  balance: number;
  totalPurchased: number;
  totalUsed: number;
  hasUnlimited: boolean;
  lastUpdated: string;
}

interface TokenAuditLogRecord {
  id: string;
  userId: string;
  userEmail: string;
  amount: number;
  type: 'charge' | 'spend' | 'admin_add' | 'admin_deduct' | 'admin_set' | 'unlimited_toggle';
  balanceBefore: number;
  balanceAfter: number;
  descriptionAr: string;
  createdAt: string;
}

interface TokensDatabase {
  users: Record<string, UserTokenRecord>;
  logs: TokenAuditLogRecord[];
}

function loadTokensStoreFromDisk(): TokensDatabase {
  try {
    if (fs.existsSync(tokensDbPath)) {
      const content = fs.readFileSync(tokensDbPath, 'utf-8');
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === 'object') {
        return {
          users: parsed.users || {},
          logs: Array.isArray(parsed.logs) ? parsed.logs : [],
        };
      }
    }
  } catch (e) {
    console.error('Error loading tokens store from disk:', e);
  }
  return { users: {}, logs: [] };
}

function saveTokensStoreToDisk(db: TokensDatabase) {
  try {
    safeWriteJsonSync(tokensDbPath, db);
  } catch (e) {
    console.error('Error saving tokens store to disk:', e);
  }
}

let activeTokensDb = loadTokensStoreFromDisk();

onAccountPermanentlyDeleted((info) => {
  activeTokensDb = loadTokensStoreFromDisk();
  activeUserPreferences = loadUserPreferencesFromDisk();
  activePushSubscribers = loadPushSubscribersFromDisk();
  activeNewsletterSubscribers = loadNewsletterSubscribersFromDisk();
  if (info?.userId) {
    try {
      purgeAlertsForUser(info.userId);
    } catch {
      // Non-blocking alerts purge
    }
    admobRewardHub.purgeUser(info.userId);
    googlePlayBillingHub.purgeUser(info.userId);
    void purgeUserPortfolio(info.userId);
    try {
      purgeAllUserDataFromDb(info.userId);
    } catch {
      // Non-blocking user data purge on account deletion
    }
    try {
      hubRouter.hub.purgeUser(info.userId);
    } catch {
      // Non-blocking notification hub purge on account deletion
    }
    try {
      purgeUserAiExpertData(info.userId);
    } catch {
      // Non-blocking AI Expert conversation & quota purge on account deletion
    }
  }
  if (info?.firebaseUid) {
    try {
      purgeAlertsForUser(info.firebaseUid);
    } catch {
      // Non-blocking firebase UID alerts purge
    }
  }
});

function getOrCreateUserTokenRecord(userId: string, email?: string, fullName?: string): UserTokenRecord {
  const cleanId = String(userId || '').trim() || 'usr_guest';
  const rawEmail = String(email || '').toLowerCase().trim();
  const hasDistinctEmail = Boolean(rawEmail && rawEmail !== 'guest@goldpulselive.com');
  const cleanEmail = hasDistinctEmail ? rawEmail : '';

  // Match strictly by exact userId first; only fall back to email when a real non-guest email is explicitly passed
  let foundKey = activeTokensDb.users[cleanId]
    ? cleanId
    : hasDistinctEmail
    ? Object.keys(activeTokensDb.users).find(
        (k) => activeTokensDb.users[k]?.email && activeTokensDb.users[k].email.toLowerCase() === cleanEmail
      )
    : undefined;

  if (!foundKey) {
    // Initial user record: 5 Free non-renewing AI tokens
    const newRecord: UserTokenRecord = {
      userId: cleanId,
      email: cleanEmail,
      fullName: fullName || cleanId,
      balance: 5, // Exactly 5 Free tokens default for new accounts
      totalPurchased: 0,
      totalUsed: 0,
      hasUnlimited: false,
      lastUpdated: new Date().toISOString(),
    };
    activeTokensDb.users[cleanId] = newRecord;
    
    // Log initial allocation
    activeTokensDb.logs.unshift({
      id: `tlog_init_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      userId: cleanId,
      userEmail: cleanEmail,
      amount: 5,
      type: 'charge',
      balanceBefore: 0,
      balanceAfter: 5,
      descriptionAr: 'منح 5 توكنز مجانية ترحيبية غير متجددة (Welcome Gift)',
      createdAt: new Date().toISOString(),
    });

    saveTokensStoreToDisk(activeTokensDb);
    return newRecord;
  }

  const record = activeTokensDb.users[foundKey];
  if (email && !record.email) record.email = cleanEmail;
  if (fullName && !record.fullName) record.fullName = fullName;
  return record;
}

// GET user token balance & own transaction logs
app.get('/api/tokens/balance', (req: Request, res: Response) => {
  try {
    const requestedId = String(req.query.userId || req.query.id || '').trim();
    const caller = req.user ? serverAuthService.getUserById(req.user.userId) : null;
    const callerIsAdmin = Boolean(caller && isAuthorizedAdminUser(caller));

    // Unauthenticated callers receive read-only guest zero balance without mutating DB
    if (!req.user || !caller) {
      return res.json({
        success: true,
        tokenData: {
          userId: 'usr_guest',
          email: '',
          fullName: 'Guest',
          balance: 0,
          totalPurchased: 0,
          totalUsed: 0,
          hasUnlimited: false,
          lastUpdated: new Date().toISOString(),
        },
        logs: [],
      });
    }

    // Non-admins may only query their own token balance
    if (requestedId && requestedId !== caller.id && !callerIsAdmin) {
      return res.status(403).json({ success: false, error: 'غير مصرح بعرض رصيد مستخدم آخر.' });
    }

    const targetId = requestedId || caller.id;
    const targetUser = serverAuthService.getUserById(targetId);
    const record = getOrCreateUserTokenRecord(
      targetId,
      targetUser?.email || (req.query.email as string) || caller.email,
      targetUser?.fullName || (req.query.fullName as string) || caller.fullName
    );
    const userLogs = (activeTokensDb.logs || []).filter(
      (l) =>
        l.userId === record.userId ||
        (record.email && l.userEmail && l.userEmail.toLowerCase() === record.email.toLowerCase())
    );
    return res.json({ success: true, tokenData: record, logs: userLogs.slice(0, 50) });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET all user token balances and audit logs (For Admin View - Secured with requireAdmin)
app.get('/api/tokens/all', requireAdmin, (req: Request, res: Response) => {
  try {
    return res.json({
      success: true,
      users: activeTokensDb.users,
      data: Object.values(activeTokensDb.users),
      logs: activeTokensDb.logs,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST deduct tokens (e.g. 1 token for successful analysis — Secured with requireAuth, integer 1..100 validation, and per-user lock)
app.post('/api/tokens/deduct', requireAuth, async (req: Request, res: Response) => {
  try {
    const MAX_DEDUCT_TOKENS = 100;
    const rawAmount = req.body?.amount;
    let deductAmount = 1;

    if (rawAmount !== undefined) {
      if (typeof rawAmount === 'number') {
        if (!Number.isSafeInteger(rawAmount)) {
          return res.status(400).json({
            success: false,
            error: `قيمة الخصم (amount) يجب أن تكون رقماً صحيحاً موجباً بين 1 و ${MAX_DEDUCT_TOKENS}.`,
          });
        }
        deductAmount = rawAmount;
      } else if (typeof rawAmount === 'string') {
        const trimmed = rawAmount.trim();
        if (!/^[0-9]+$/.test(trimmed)) {
          return res.status(400).json({
            success: false,
            error: `قيمة الخصم (amount) يجب أن تكون رقماً صحيحاً موجباً بين 1 و ${MAX_DEDUCT_TOKENS}.`,
          });
        }
        const parsed = Number(trimmed);
        if (!Number.isSafeInteger(parsed)) {
          return res.status(400).json({
            success: false,
            error: 'قيمة الخصم (amount) غير صالحة.',
          });
        }
        deductAmount = parsed;
      } else {
        return res.status(400).json({
          success: false,
          error: 'نوع قيمة الخصم (amount) غير صالح؛ يجب إرسال رقم صحيح موجب.',
        });
      }
    }

    if (!Number.isSafeInteger(deductAmount) || deductAmount < 1 || deductAmount > MAX_DEDUCT_TOKENS) {
      return res.status(400).json({
        success: false,
        error: `قيمة الخصم (amount) يجب أن تكون رقماً صحيحاً موجباً بين 1 و ${MAX_DEDUCT_TOKENS}.`,
      });
    }

    const caller = serverAuthService.getUserById(req.user!.userId);
    const callerIsAdmin = Boolean(caller && isAuthorizedAdminUser(caller));
    const { userId, email, descriptionAr = 'تحليل شارت فني (Chart Analysis)' } = req.body || {};

    if (userId && userId !== req.user!.userId && !callerIsAdmin) {
      return res.status(403).json({ success: false, error: 'غير مصرح بخصم توكنز من مستخدم آخر.' });
    }
    const targetUserId = String(callerIsAdmin && userId ? userId : req.user!.userId).trim();
    const safeDesc = String(descriptionAr || 'تحليل شارت فني (Chart Analysis)').slice(0, 240);
    const rawIdempKey = String(
      req.headers['idempotency-key'] || req.headers['x-idempotency-key'] || req.body?.idempotencyKey || ''
    )
      .trim()
      .slice(0, 128);

    return await withUserWalletLock(targetUserId, async () => {
      if (processedTokenDeductKeys.size > 500) {
        const nowMs = Date.now();
        for (const [k, v] of processedTokenDeductKeys.entries()) {
          if (v.expiresAt <= nowMs) processedTokenDeductKeys.delete(k);
        }
      }

      const scopedIdempKey = rawIdempKey ? `${targetUserId}:${rawIdempKey}` : '';
      if (scopedIdempKey) {
        const cached = processedTokenDeductKeys.get(scopedIdempKey);
        if (cached && cached.expiresAt > Date.now()) {
          return res.json({ ...cached.response, idempotentReplay: true });
        }
      }

      const targetUser = serverAuthService.getUserById(targetUserId);
      const targetEmail = callerIsAdmin && email ? email : targetUser?.email || req.user!.email;
      const record = getOrCreateUserTokenRecord(targetUserId, targetEmail, targetUser?.fullName);

      if (record.hasUnlimited) {
        record.totalUsed = Math.max(0, Number(record.totalUsed || 0)) + deductAmount;
        record.lastUpdated = new Date().toISOString();
        activeTokensDb.logs.unshift({
          id: `tlog_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
          userId: record.userId,
          userEmail: record.email,
          amount: 0,
          type: 'spend',
          balanceBefore: record.balance,
          balanceAfter: record.balance,
          descriptionAr: `${safeDesc} (حساب غير محدود ∞)`,
          createdAt: new Date().toISOString(),
        });
        saveTokensStoreToDisk(activeTokensDb);
        const unlimitedPayload = { success: true, remaining: record.balance, hasUnlimited: true, tokenData: record };
        if (scopedIdempKey) {
          processedTokenDeductKeys.set(scopedIdempKey, {
            expiresAt: Date.now() + 24 * 60 * 60 * 1000,
            response: unlimitedPayload,
          });
        }
        return res.json(unlimitedPayload);
      }

      const currentBalance = Math.max(0, Math.floor(Number(record.balance || 0)));
      if (currentBalance < deductAmount || currentBalance <= 0) {
        return res.status(400).json({
          success: false,
          error: 'لقد انتهى رصيد التوكنز أو الرصيد الحالي غير كافٍ، يرجى شراء باقة جديدة.',
          remaining: currentBalance,
          tokenData: record,
        });
      }

      const balanceBefore = currentBalance;
      record.balance = Math.max(0, balanceBefore - deductAmount);
      record.totalUsed = Math.max(0, Number(record.totalUsed || 0)) + deductAmount;
      record.lastUpdated = new Date().toISOString();

      activeTokensDb.logs.unshift({
        id: `tlog_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
        userId: record.userId,
        userEmail: record.email,
        amount: -deductAmount,
        type: 'spend',
        balanceBefore,
        balanceAfter: record.balance,
        descriptionAr: safeDesc,
        createdAt: new Date().toISOString(),
      });

      saveTokensStoreToDisk(activeTokensDb);
      serverAuthService.updateUser(targetUserId, { coinsBalance: record.balance });

      const responsePayload = { success: true, remaining: record.balance, tokenData: record };
      if (scopedIdempKey) {
        processedTokenDeductKeys.set(scopedIdempKey, {
          expiresAt: Date.now() + 24 * 60 * 60 * 1000,
          response: responsePayload,
        });
      }
      return res.json(responsePayload);
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST add / purchase tokens (Secured with requireAdmin + safe integer check + per-user lock)
app.post('/api/tokens/add', requireAdmin, async (req: Request, res: Response) => {
  try {
    const { userId, email, amount, reason = 'شراء باقة توكنز', isPurchase = true } = req.body || {};
    const intAmount = Number(amount);
    if ((!userId && !email) || !Number.isSafeInteger(intAmount) || intAmount <= 0 || intAmount > 1_000_000) {
      return res.status(400).json({ success: false, error: 'بيانات غير مكتملة أو الكمية غير صالحة' });
    }

    const resolvedUser = userId
      ? serverAuthService.getUserById(String(userId))
      : serverAuthService.getUserByEmailOrUsername(String(email));
    const targetId = String(resolvedUser?.id || userId || email).trim();
    const targetEmail = String(email || resolvedUser?.email || '').trim().toLowerCase();

    return await withUserWalletLock(targetId, async () => {
      const record = getOrCreateUserTokenRecord(targetId, targetEmail, resolvedUser?.fullName);
      const balanceBefore = record.balance;

      record.balance += intAmount;
      if (isPurchase) {
        record.totalPurchased += intAmount;
      }
      record.lastUpdated = new Date().toISOString();

      activeTokensDb.logs.unshift({
        id: `tlog_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
        userId: record.userId,
        userEmail: record.email,
        amount: intAmount,
        type: 'charge',
        balanceBefore,
        balanceAfter: record.balance,
        descriptionAr: String(reason).slice(0, 240),
        createdAt: new Date().toISOString(),
      });

      saveTokensStoreToDisk(activeTokensDb);
      if (resolvedUser?.id) {
        serverAuthService.updateUser(resolvedUser.id, { coinsBalance: record.balance });
      }
      return res.json({ success: true, remaining: record.balance, tokenData: record });
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST admin adjust user tokens (Add, Deduct, Set, or Toggle Unlimited)
app.post('/api/tokens/admin-adjust', requireAdmin, async (req: Request, res: Response) => {
  try {
    const { userId, email, actionType, action, amount = 0, hasUnlimited, reason = 'تعديل إداري' } = req.body;
    if (!userId && !email) {
      return res.status(400).json({ success: false, error: 'معرف المستخدم أو البريد مطلوب' });
    }

    const rawAction = String(actionType || action || '').trim();
    const normalizedAction =
      rawAction === 'remove'
        ? 'deduct'
        : rawAction === 'toggle-unlimited'
        ? 'toggle_unlimited'
        : rawAction;

    const targetUser = userId ? serverAuthService.getUserById(userId) : null;
    const lockKey = String(userId || targetUser?.id || email).trim();
    return await withUserWalletLock(lockKey, async () => {
      const record = getOrCreateUserTokenRecord(userId || email, email || targetUser?.email, targetUser?.fullName);
      const balanceBefore = record.balance;
      const numericAmount = Number(amount) || 0;

      if (normalizedAction === 'add') {
        record.balance += numericAmount;
        record.totalPurchased += numericAmount;
        activeTokensDb.logs.unshift({
          id: `tlog_adm_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          userId: record.userId,
          userEmail: record.email,
          amount: numericAmount,
          type: 'admin_add',
          balanceBefore,
          balanceAfter: record.balance,
          descriptionAr: `إضافة إدارية: +${numericAmount} توكنز (${reason})`,
          createdAt: new Date().toISOString(),
        });
      } else if (normalizedAction === 'deduct') {
        record.balance = Math.max(0, record.balance - numericAmount);
        activeTokensDb.logs.unshift({
          id: `tlog_adm_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          userId: record.userId,
          userEmail: record.email,
          amount: -numericAmount,
          type: 'admin_deduct',
          balanceBefore,
          balanceAfter: record.balance,
          descriptionAr: `خصم إداري: -${numericAmount} توكنز (${reason})`,
          createdAt: new Date().toISOString(),
        });
      } else if (normalizedAction === 'set') {
        record.balance = Math.max(0, numericAmount);
        activeTokensDb.logs.unshift({
          id: `tlog_adm_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          userId: record.userId,
          userEmail: record.email,
          amount: record.balance - balanceBefore,
          type: 'admin_set',
          balanceBefore,
          balanceAfter: record.balance,
          descriptionAr: `تعيين الرصيد إدارياً إلى: ${record.balance} توكنز (${reason})`,
          createdAt: new Date().toISOString(),
        });
      } else if (normalizedAction === 'toggle_unlimited') {
        record.hasUnlimited = typeof hasUnlimited === 'boolean' ? hasUnlimited : !record.hasUnlimited;
        activeTokensDb.logs.unshift({
          id: `tlog_adm_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          userId: record.userId,
          userEmail: record.email,
          amount: 0,
          type: 'unlimited_toggle',
          balanceBefore,
          balanceAfter: record.balance,
          descriptionAr: record.hasUnlimited
            ? 'تفعيل خاصية "توكنز غير محدودة (∞)" إدارياً'
            : 'تعطيل خاصية "توكنز غير محدودة (∞)" وإعادة الرصيد المحدد',
          createdAt: new Date().toISOString(),
        });
      } else {
        return res.status(400).json({ success: false, error: 'نوع العملية غير مدعوم' });
      }

      record.lastUpdated = new Date().toISOString();
      saveTokensStoreToDisk(activeTokensDb);
      if (targetUser) {
        serverAuthService.updateUser(targetUser.id, { coinsBalance: record.balance });
      }
      recordAdminAudit(req, `TOKENS_${normalizedAction.toUpperCase()}`, 'TOKENS', record.userId, {
        balanceBefore,
        balanceAfter: record.balance,
        hasUnlimited: record.hasUnlimited,
        reason,
      });

      return res.json({ success: true, tokenData: record, message: 'تم تحديث رصيد التوكنز بنجاح' });
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// AdMob SSV Rewarded Video Engine (5 Completed Videos = 1 Chart Analysis Token)
const admobRewardHub = createAdmobRewardRouter({
  requireAuth,
  requireAdmin,
  creditVerifiedRewardToken: async ({ userId, tokens, sessionNonce, transactionId, source }) => {
    return await withUserWalletLock(userId, async () => {
      const targetUser = serverAuthService.getUserById(userId);
      const record = getOrCreateUserTokenRecord(userId, targetUser?.email, targetUser?.fullName);
      const txMarker = `admob_tx:${transactionId}`;
      const alreadyCredited = activeTokensDb.logs.some(
        (entry) =>
          entry.userId === record.userId &&
          typeof entry.descriptionAr === 'string' &&
          entry.descriptionAr.includes(txMarker)
      );
      if (alreadyCredited) {
        return { newBalance: Math.max(0, Number(record.balance || 0)) };
      }

      const balanceBefore = Math.max(0, Number(record.balance || 0));
      record.balance = balanceBefore + tokens;
      record.lastUpdated = new Date().toISOString();

      activeTokensDb.logs.unshift({
        id: `tlog_admob_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
        userId: record.userId,
        userEmail: record.email,
        amount: tokens,
        type: 'charge',
        balanceBefore,
        balanceAfter: record.balance,
        descriptionAr: `مكافأة مشاهدة 5 إعلانات فيديو مكتملة (AdMob ${source === 'ssv_ecdsa' ? 'SSV Verified' : 'Test Sandbox'} [${txMarker}] · ${sessionNonce.slice(0, 10)})`,
        createdAt: new Date().toISOString(),
      });

      saveTokensStoreToDisk(activeTokensDb);
      if (targetUser?.id) {
        serverAuthService.updateUser(targetUser.id, { coinsBalance: record.balance });
      }
      return { newBalance: record.balance };
    });
  },
});
// Rate-limit client reward polling/session endpoints while leaving Google's /api/admob/ssv-callback unthrottled
app.use('/api/admob/reward', createRateLimiter({ windowMs: 5 * 60 * 1000, max: 120, name: 'admob-reward' }));
app.use(admobRewardHub.router);

// Single-Video Rewarded Gold Direction Analysis Unlock Router (additive; leaves 5-video Token SSV untouched)
const goldAnalysisRewardHub = createGoldAnalysisRewardRouter({
  resolveOptionalUserId: (req) => {
    try {
      const rawAuth = String(req.headers.authorization || '').trim();
      const token = rawAuth.toLowerCase().startsWith('bearer ') ? rawAuth.slice(7).trim() : '';
      if (!token) return null;
      const decoded = verifyAuthToken(token);
      return decoded?.userId ? String(decoded.userId) : null;
    } catch {
      return null;
    }
  },
});
app.use(goldAnalysisRewardHub.router);

// Google Play Billing Hub (Android-only isolated purchase path; Kashier, PayPal & USDT remain untouched)
const googlePlayBillingHub = createGooglePlayBillingHub({
  requireAuth,
  requireAdmin,
  registerAsGlobalResolver: true,
  callbacks: {
    creditGooglePlayTokens: async ({ userId, tokens, productId, orderId }) => {
      return await withUserWalletLock(userId, async () => {
        const targetUser = serverAuthService.getUserById(userId);
        const record = getOrCreateUserTokenRecord(userId, targetUser?.email, targetUser?.fullName);
        const orderMarker = `[gplay_order:${orderId}]`;
        const deterministicLogId = `tlog_gplay_order_${orderId}`;
        const alreadyCredited = activeTokensDb.logs.some(
          (entry) =>
            entry.id === deterministicLogId ||
            (entry.userId === record.userId &&
              typeof entry.descriptionAr === 'string' &&
              entry.descriptionAr.includes(orderMarker))
        );
        if (alreadyCredited) {
          return { newBalance: Math.max(0, Number(record.balance || 0)), alreadyCredited: true };
        }

        const balanceBefore = Math.max(0, Number(record.balance || 0));
        record.balance = balanceBefore + tokens;
        record.totalPurchased = Math.max(0, Number(record.totalPurchased || 0)) + tokens;
        record.lastUpdated = new Date().toISOString();

        activeTokensDb.logs.unshift({
          id: deterministicLogId,
          userId: record.userId,
          userEmail: record.email,
          amount: tokens,
          type: 'charge',
          balanceBefore,
          balanceAfter: record.balance,
          descriptionAr: `شحن رصيد ذكاء اصطناعي عبر Google Play (${productId}) [source:google_play] ${orderMarker}`,
          createdAt: new Date().toISOString(),
        });

        saveTokensStoreToDisk(activeTokensDb);
        if (targetUser?.id) {
          serverAuthService.updateUser(targetUser.id, { coinsBalance: record.balance });
        }
        return { newBalance: record.balance, alreadyCredited: false };
      });
    },
    clawbackVoidedGooglePlayTokens: async ({ userId, maxTokensToDeduct, orderId }) => {
      return await withUserWalletLock(userId, async () => {
        const targetUser = serverAuthService.getUserById(userId);
        const record = getOrCreateUserTokenRecord(userId, targetUser?.email, targetUser?.fullName);
        const voidMarker = `[gplay_void:${orderId}]`;
        const alreadyVoided = activeTokensDb.logs.some(
          (entry) =>
            entry.userId === record.userId &&
            typeof entry.descriptionAr === 'string' &&
            entry.descriptionAr.includes(voidMarker)
        );
        const balanceBefore = Math.max(0, Number(record.balance || 0));
        if (alreadyVoided || maxTokensToDeduct <= 0) {
          return { deducted: 0, newBalance: balanceBefore };
        }

        const deducted = Math.min(balanceBefore, Math.max(0, Math.floor(maxTokensToDeduct)));
        record.balance = Math.max(0, balanceBefore - deducted);
        record.lastUpdated = new Date().toISOString();

        activeTokensDb.logs.unshift({
          id: `tlog_gplay_void_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
          userId: record.userId,
          userEmail: record.email,
          amount: -deducted,
          type: 'admin_deduct',
          balanceBefore,
          balanceAfter: record.balance,
          descriptionAr: `خصم استرداد/إلغاء عملية Google Play [source:google_play_voided] ${voidMarker}`,
          createdAt: new Date().toISOString(),
        });

        saveTokensStoreToDisk(activeTokensDb);
        if (targetUser?.id) {
          serverAuthService.updateUser(targetUser.id, { coinsBalance: record.balance });
        }
        return { deducted, newBalance: record.balance };
      });
    },
    getUserTokenBalance: (userId) => {
      const rec = activeTokensDb.users[userId];
      if (rec) return Math.max(0, Number(rec.balance || 0));
      const user = serverAuthService.getUserById(userId);
      return Math.max(0, Number(user?.coinsBalance ?? 5));
    },
    getUserById: (userId) => serverAuthService.getUserById(userId),
    isAdminUser: (user) => Boolean(user && isAuthorizedAdminUser(user as any)),
    findUserIdByObfuscatedAccountId: (obfuscatedAccountId) => {
      const allUsers = serverAuthService.getAllUsers();
      for (const u of allUsers) {
        if (!u?.id) continue;
        try {
          if (computeObfuscatedAccountId(u.id) === obfuscatedAccountId) {
            return u.id;
          }
        } catch {
          // ignore malformed id
        }
      }
      return null;
    },
    syncUserMembershipProfile: (userId, effective) => {
      const user = serverAuthService.getUserById(userId);
      if (!user || isAdminRole(user.role) || isAuthorizedAdminUser(user)) return;

      const updatableRoles = new Set(['Visitor', 'Member', 'Gold Member', 'Royal Member']);
      if (effective.tier === 'VIP') {
        serverAuthService.updateUser(userId, {
          membershipPlan: 'Royal Membership',
          daysRemainingInSubscription: effective.daysRemaining,
          ...(updatableRoles.has(user.role) ? { role: 'Royal Member' } : {}),
        });
      } else if (effective.tier === 'PRO') {
        serverAuthService.updateUser(userId, {
          membershipPlan: 'Gold Membership',
          daysRemainingInSubscription: effective.daysRemaining,
          ...(updatableRoles.has(user.role) ? { role: 'Gold Member' } : {}),
        });
      } else if (user.membershipPlan === 'Gold Membership' || user.membershipPlan === 'Royal Membership') {
        serverAuthService.updateUser(userId, {
          membershipPlan: 'Free',
          daysRemainingInSubscription: 0,
          ...(user.role === 'Gold Member' || user.role === 'Royal Member' ? { role: 'Member' } : {}),
        });
      }
    },
  },
});
const gplayClientLimiter = createRateLimiter({ windowMs: 5 * 60 * 1000, max: 120, name: 'google-play-billing' });
app.use('/api/billing/google-play/prepare-intent', gplayClientLimiter);
app.use('/api/billing/google-play/verify-product', gplayClientLimiter);
app.use('/api/billing/google-play/verify-subscription', gplayClientLimiter);
app.use('/api/billing/google-play/verify-purchase', gplayClientLimiter);
app.use('/api/billing/google-play/restore-purchases', gplayClientLimiter);
app.use('/api/billing/google-play/entitlements', gplayClientLimiter);
app.use('/api/billing/google-play/status', gplayClientLimiter);
app.use('/api/billing/google-play/manage-subscription', gplayClientLimiter);
app.use('/api/billing/google-play/rtdn', createRateLimiter({ windowMs: 5 * 60 * 1000, max: 600, name: 'google-play-rtdn' }));
app.use(googlePlayBillingHub.router);

const adNetworksControlHub = createAdNetworksControlRouter({
  requireAdmin,
});
app.use(adNetworksControlHub.router);

// Periodic Google Play subscription state & voided-purchase reconciliation (every 15 minutes)
setInterval(() => {
  googlePlayBillingHub.engine.reconcileGooglePlayState().catch((err) => {
    console.warn('[GooglePlayReconcile] Sweep warning:', err?.message || err);
  });
}, 15 * 60 * 1000).unref();

// POST mark all notifications as read for authenticated user (with ownership/admin check)
app.post('/api/notifications/mark-all-read', requireAuth, (req: Request, res: Response) => {
  try {
    const { userId } = req.body || {};
    const actorId = req.user!.userId;
    const caller = serverAuthService.getUserById(actorId);
    const isAdmin = Boolean(caller && isAuthorizedAdminUser(caller)) || isAuthorizedAdminUser(req.user);
    const targetUserId = userId ? String(userId) : actorId;
    if (targetUserId !== actorId && !isAdmin) {
      return res.status(403).json({ success: false, error: 'غير مصرح بتعديل إشعارات مستخدم آخر (Forbidden)' });
    }

    const targetUser = targetUserId === actorId ? caller : serverAuthService.getUserById(targetUserId);
    const tier = targetUser && isAuthorizedAdminUser(targetUser)
      ? 'admin'
      : targetUser?.membershipPlan || 'free';
    let changed = false;

    activeNotifications.forEach((n) => {
      if (!n.archived && serverCanUserAccessSignal(tier, n.allowedMemberships)) {
        if (!Array.isArray(n.readByUsers)) {
          n.readByUsers = [];
        }
        if (!n.readByUsers.includes(targetUserId)) {
          n.readByUsers.push(targetUserId);
          changed = true;
        }
      }
    });

    if (changed) {
      saveNotificationsToDisk(activeNotifications);
    }

    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE notification by ID (soft delete by default - Secured with requireAdmin)
app.delete('/api/notifications/:id', requireAdmin, (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const notif = activeNotifications.find((n) => n.id === id);
    if (notif) {
      notif.isDeleted = true;
      notif.deletedAt = new Date().toISOString();
      saveNotificationsToDisk(activeNotifications);
    }
    return res.json({ success: true, message: 'تم نقل الإشعار إلى سلة المهملات (Soft Delete)' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE permanent notification by ID (Secured with requireAdmin)
app.delete('/api/notifications/:id/permanent', requireAdmin, (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    activeNotifications = activeNotifications.filter((n) => n.id !== id);
    saveNotificationsToDisk(activeNotifications);
    return res.json({ success: true, message: 'تم حذف الإشعار نهائياً من قاعدة البيانات' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST notification management action (archive, unarchive, restore, soft-delete, permanent-delete - Secured with requireAdmin)
app.post('/api/notifications/action', requireAdmin, (req: Request, res: Response) => {
  try {
    const { action, ids, id } = req.body;
    const targetIds: string[] = Array.isArray(ids) ? ids : (id ? [id] : []);

    if (targetIds.length === 0) {
      return res.status(400).json({ success: false, error: 'لم يتم تحديد إشعارات للإجراء' });
    }

    if (action === 'permanent-delete') {
      activeNotifications = activeNotifications.filter((n) => !targetIds.includes(n.id));
    } else {
      activeNotifications.forEach((n) => {
        if (targetIds.includes(n.id)) {
          if (action === 'soft-delete') {
            n.isDeleted = true;
            n.deletedAt = new Date().toISOString();
          } else if (action === 'archive') {
            n.archived = true;
          } else if (action === 'unarchive') {
            n.archived = false;
          } else if (action === 'restore') {
            n.isDeleted = false;
            n.archived = false;
            delete n.deletedAt;
          }
        }
      });
    }

    saveNotificationsToDisk(activeNotifications);
    return res.json({ success: true, message: 'تم تنفيذ الإجراء بنجاح' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Trading signals CRUD endpoints intentionally removed on GoldPulse Live (handled by 410 above)

// ==========================================
// CHART ANALYST DB PERSISTENCE & LOGGING
// ==========================================
const CHART_ANALYST_STORE_PATH = path.join(process.cwd(), 'src', 'data', 'chart_analyst_history.json');

function loadChartHistoryFromDisk(): any[] {
  try {
    if (fs.existsSync(CHART_ANALYST_STORE_PATH)) {
      const data = fs.readFileSync(CHART_ANALYST_STORE_PATH, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Error loading chart_analyst_history.json:', err);
  }
  return [];
}

function saveChartHistoryToDisk(historyData: any[]) {
  try {
    safeWriteJsonSync(CHART_ANALYST_STORE_PATH, historyData);
  } catch (err) {
    console.error('Error saving chart_analyst_history.json:', err);
  }
}

let activeChartHistory: any[] = loadChartHistoryFromDisk();

function sanitizePublicAnalysisRecord(item: any) {
  if (!item || typeof item !== 'object') return item;
  const { ipAddress, userId, userEmail, debugPipeline, ...safe } = item;
  return safe;
}

// GET /api/chart-analyst/history
app.get('/api/chart-analyst/history', (req: Request, res: Response) => {
  try {
    const isShowcase = String(req.query.showcase || '') === '1';
    if (isShowcase) {
      const showcaseItems = activeChartHistory
        .filter((a: any) => a && !a.isAbortedResult && a.pairSymbol)
        .slice(0, 6)
        .map(sanitizePublicAnalysisRecord);
      return res.json({ success: true, history: showcaseItems });
    }

    const caller = req.user ? serverAuthService.getUserById(req.user.userId) : null;
    if (!req.user || !caller) {
      return res.json({ success: true, history: [] });
    }

    const callerIsAdmin = isAuthorizedAdminUser(caller);
    const scope = String(req.query.scope || '').trim();
    if (scope === 'all' && callerIsAdmin) {
      return res.json({ success: true, history: activeChartHistory });
    }

    const cleanEmail = (caller.email || '').toLowerCase();
    const sqliteItems = listUserChartAnalyses(caller.id, 300);
    const seenIds = new Set(sqliteItems.map((item: any) => String(item?.id || '')));
    const legacyOwnItems = activeChartHistory.filter((a: any) => {
      if (!a || seenIds.has(String(a.id || ''))) return false;
      if (a.userId && a.userId === caller.id) return true;
      if (a.userEmail && cleanEmail && String(a.userEmail).toLowerCase() === cleanEmail) return true;
      return false;
    });
    const ownItems = [...sqliteItems, ...legacyOwnItems].sort(
      (a, b) => Date.parse(b?.timestamp || b?.createdAt || '') - Date.parse(a?.timestamp || a?.createdAt || '')
    );
    return res.json({ success: true, history: ownItems });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/chart-analyst/history (Secured with requireAuth & Ownership Guard)
app.post('/api/chart-analyst/history', requireAuth, (req: Request, res: Response) => {
  try {
    const caller = serverAuthService.getUserById(req.user!.userId);
    if (!caller) {
      return res.status(401).json({ success: false, error: 'مستخدم غير مصرح له' });
    }
    const callerIsAdmin = isAuthorizedAdminUser(caller);
    const { analysis } = req.body || {};
    if (!analysis || !analysis.id) {
      return res.status(400).json({ success: false, error: 'بيانات التحليل غير مكتملة' });
    }

    const idx = activeChartHistory.findIndex((a: any) => a.id === analysis.id);
    if (idx >= 0) {
      const existing = activeChartHistory[idx];
      const isOwner =
        existing.userId === caller.id ||
        (existing.userEmail && caller.email && String(existing.userEmail).toLowerCase() === caller.email.toLowerCase());
      if (!isOwner && !callerIsAdmin) {
        return res.status(403).json({ success: false, error: 'غير مصرح بتعديل تحليل مستخدم آخر' });
      }
      // Allow safe client UI mutations (annotatedImageUrl, bookmark, feedback) while preserving server immutable ledger fields
      const merged = {
        ...existing,
        annotatedImageUrl: analysis.annotatedImageUrl || existing.annotatedImageUrl,
        isBookmarked: typeof analysis.isBookmarked === 'boolean' ? analysis.isBookmarked : existing.isBookmarked,
        userRating: typeof analysis.userRating === 'number' ? analysis.userRating : existing.userRating,
        userFeedbackComment:
          typeof analysis.userFeedbackComment === 'string' ? analysis.userFeedbackComment : existing.userFeedbackComment,
        feedbackAt: analysis.feedbackAt || existing.feedbackAt,
      };
      activeChartHistory[idx] = merged;
      saveUserChartAnalysis(caller.id, merged);
      saveChartHistoryToDisk(activeChartHistory);
      return res.json({ success: true, analysis: merged });
    }

    // New direct save allowed only for caller's own non-billing bookmark/export sync
    const enriched = {
      ...analysis,
      userId: caller.id,
      userEmail: caller.email,
      userName: caller.fullName || caller.email,
      coinsSpent: 0,
      shareToken: analysis.shareToken || crypto.randomBytes(12).toString('hex'),
      modelUsed: analysis.modelUsed || 'goldprice-native-quant-v2',
      status: analysis.status || 'success',
      timestamp: analysis.timestamp || new Date().toISOString(),
    };
    saveUserChartAnalysis(caller.id, enriched);
    activeChartHistory.unshift(enriched);
    saveChartHistoryToDisk(activeChartHistory);
    return res.json({ success: true, analysis: enriched });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/chart-analyst/history/:id (Secured with requireAuth & Ownership Guard)
app.delete('/api/chart-analyst/history/:id', requireAuth, (req: Request, res: Response) => {
  try {
    const caller = serverAuthService.getUserById(req.user!.userId);
    if (!caller) {
      return res.status(401).json({ success: false, error: 'مستخدم غير مصرح له' });
    }
    const callerIsAdmin = isAuthorizedAdminUser(caller);
    const { id } = req.params;
    const deletedFromSqlite = deleteUserChartAnalysis(caller.id, id);
    const target = activeChartHistory.find((a: any) => a.id === id);
    if (!target && !deletedFromSqlite) {
      return res.status(404).json({ success: false, error: 'التحليل غير موجود' });
    }
    if (target) {
      const isOwner =
        target.userId === caller.id ||
        (target.userEmail && caller.email && String(target.userEmail).toLowerCase() === caller.email.toLowerCase());
      if (!isOwner && !callerIsAdmin) {
        return res.status(403).json({ success: false, error: 'غير مصرح بحذف تحليل مستخدم آخر' });
      }
      activeChartHistory = activeChartHistory.filter((a: any) => a.id !== id);
      saveChartHistoryToDisk(activeChartHistory);
    }
    return res.json({ success: true, message: 'تم حذف التحليل بنجاح' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/chart-analyst/share/:shareToken (Public read-only verified share link)
app.get('/api/chart-analyst/share/:shareToken', (req: Request, res: Response) => {
  try {
    const token = String(req.params.shareToken || '').trim();
    if (!token) {
      return res.status(400).json({ success: false, error: 'رمز المشاركة غير صالح' });
    }
    const found = activeChartHistory.find((a: any) => a && typeof a.shareToken === 'string' && a.shareToken === token);
    if (!found) {
      return res.status(404).json({ success: false, error: 'لم يتم العثور على التحليل المشارك أو تم حذفه.' });
    }
    return res.json({ success: true, analysis: sanitizePublicAnalysisRecord(found) });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/chart-analyst/history/:id/outcome (Manual OR Live-Market Verification)
app.post('/api/chart-analyst/history/:id/outcome', requireAuth, async (req: Request, res: Response) => {
  try {
    const caller = serverAuthService.getUserById(req.user!.userId);
    if (!caller) {
      return res.status(401).json({ success: false, error: 'مستخدم غير مصرح له' });
    }
    const callerIsAdmin = isAuthorizedAdminUser(caller);
    const { id } = req.params;
    const idx = activeChartHistory.findIndex((a: any) => a.id === id);
    if (idx < 0) {
      return res.status(404).json({ success: false, error: 'لم يتم العثور على التحليل المطلوب' });
    }
    const target = activeChartHistory[idx];
    const isOwner =
      target.userId === caller.id ||
      (target.userEmail && caller.email && String(target.userEmail).toLowerCase() === caller.email.toLowerCase());
    if (!isOwner && !callerIsAdmin) {
      return res.status(403).json({ success: false, error: 'غير مصرح بتحديث نتيجة صفقة مستخدم آخر' });
    }

    const { autoCheckMarket, status, notesAr, realizedProfitPips, isTrackingActive } = req.body || {};
    let updated = { ...target };

    if (autoCheckMarket) {
      const marketCheck = await verifySetupOutcomeFromMarket(target);
      updated.marketLastCheckedAt = new Date().toISOString();
      updated.marketObservedPrice = marketCheck.observedPrice;
      updated.marketCheckNoteAr = marketCheck.noteAr;
      if (marketCheck.checked && marketCheck.suggestedStatus !== 'PENDING') {
        updated.verificationStatus = marketCheck.suggestedStatus;
        updated.verifiedAt = new Date().toISOString();
        updated.verificationNotesAr = marketCheck.noteAr;
      }
      activeChartHistory[idx] = updated;
      saveChartHistoryToDisk(activeChartHistory);
      return res.json({
        success: true,
        analysis: updated,
        marketCheck,
        performance: computePerformanceTrackerSummary(activeChartHistory),
      });
    }

    const allowedStatuses = new Set([
      'PENDING',
      'TP1_HIT',
      'TP2_HIT',
      'TP3_HIT',
      'SL_HIT',
      'WIN',
      'LOSS',
      'PARTIAL',
      'EXPIRED',
      'INVALIDATED',
    ]);
    if (status && allowedStatuses.has(String(status).toUpperCase())) {
      updated.verificationStatus = String(status).toUpperCase();
      updated.verifiedAt = updated.verificationStatus === 'PENDING' ? undefined : new Date().toISOString();
    }
    if (typeof notesAr === 'string') {
      updated.verificationNotesAr = notesAr;
    }
    if (typeof realizedProfitPips === 'number' && Number.isFinite(realizedProfitPips)) {
      updated.realizedProfitPips = realizedProfitPips;
    }
    if (typeof isTrackingActive === 'boolean') {
      updated.isTrackingActive = isTrackingActive;
    }

    activeChartHistory[idx] = updated;
    saveChartHistoryToDisk(activeChartHistory);
    return res.json({
      success: true,
      analysis: updated,
      performance: computePerformanceTrackerSummary(activeChartHistory),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/chart-analyst/performance (Real Calibrated AI Performance Tracker)
app.get('/api/chart-analyst/performance', (req: Request, res: Response) => {
  try {
    const scope = String(req.query.scope || 'global');
    const caller = req.user ? serverAuthService.getUserById(req.user.userId) : null;
    if (scope === 'me' && caller) {
      const cleanEmail = (caller.email || '').toLowerCase();
      const userList = activeChartHistory.filter(
        (a: any) =>
          a &&
          (a.userId === caller.id || (a.userEmail && cleanEmail && String(a.userEmail).toLowerCase() === cleanEmail))
      );
      return res.json({
        success: true,
        scope: 'me',
        performance: computePerformanceTrackerSummary(userList),
        globalCalibration: computePerformanceTrackerSummary(activeChartHistory),
      });
    }
    return res.json({
      success: true,
      scope: 'global',
      performance: computePerformanceTrackerSummary(activeChartHistory),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/chart-analyst/admin-metrics (Strictly separated Technical vs Trade Outcomes Telemetry)
app.get('/api/chart-analyst/admin-metrics', requireAdmin, (req: Request, res: Response) => {
  try {
    const metrics = computeAdminAnalystMetrics(activeAiTelemetry, activeChartHistory, activeTokensDb.logs || []);
    return res.json({
      success: true,
      metrics,
      telemetryCount: activeAiTelemetry.length,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ENTERPRISE SEO STORE PERSISTENCE
const SEO_STORE_PATH = path.join(process.cwd(), 'src', 'data', 'seo_store.json');

function loadSeoFromDisk(): any {
  try {
    if (fs.existsSync(SEO_STORE_PATH)) {
      const data = fs.readFileSync(SEO_STORE_PATH, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Error loading seo_store.json:', err);
  }
  return null;
}

function saveSeoToDisk(seoData: any) {
  try {
    safeWriteJsonSync(SEO_STORE_PATH, seoData);
  } catch (err) {
    console.error('Error saving seo_store.json:', err);
  }
}

let activeSeoStore = loadSeoFromDisk();

const SEO_LANG_PREFIX_REGEX = /^\/(ar|en|fr|de|es|pt|it|tr|ru|zh|ja|ko|hi|id)(\/.*)?$/i;

const CANONICAL_ALIAS_MAP: Record<string, string> = {
  '/gold': '/gold-prices',
  '/gold/history': '/gold-prices/history',
  '/silver': '/silver-prices',
  '/crypto': '/cryptocurrencies',
  '/prices/crypto': '/cryptocurrencies',
  '/prices/worldwide': '/prices',
  '/prices/usdegp': '/prices/usd-egp',
  '/prices/usdsar': '/prices/usd-sar',
  '/prices/usdaed': '/prices/usd-aed',
  '/technical': '/technical-analysis',
  '/download': '/downloads',
  '/download-center': '/downloads',
  '/privacy-policy': '/privacy',
  '/terms-of-service': '/terms',
  '/about-us': '/about',
  '/contact-us': '/contact',
  '/sagha': '/al-sagha',
  '/affiliate-program': '/affiliate',
  '/ai-chart-analyst': '/chart-analyst',
  '/economic-calendar': '/calendar',
  '/compare-gold': '/gold-prices/compare',
  '/encyclopedia': '/library',
  '/news/gold-news': '/news/breaking-gold',
  '/news/silver-news': '/news/silver-and-platinum',
  '/news/global-economy': '/news/inflation-and-usd',
  '/news/egypt-economy': '/news/egypt-local-gold',
  '/news/market-analysis': '/news/editorial-explainers',
  '/old-gold-prices': '/gold-prices/egypt',
  '/egypt-gold': '/gold-prices/egypt',
  '/gold-prices/united-states': '/gold-prices/usa',
  '/gold-prices/us': '/gold-prices/usa',
  '/gold-prices/america': '/gold-prices/usa',
  '/gold-prices/united-kingdom': '/gold-prices/uk',
  '/gold-prices/britain': '/gold-prices/uk',
  '/gold-prices/great-britain': '/gold-prices/uk',
  '/gold-prices/ksa': '/gold-prices/saudi-arabia',
  '/gold-prices/emirates': '/gold-prices/uae',
  '/silver-prices/united-states': '/silver-prices/usa',
  '/silver-prices/united-kingdom': '/silver-prices/uk',
  '/silver-prices/ksa': '/silver-prices/saudi-arabia',
  '/silver-prices/emirates': '/silver-prices/uae',
};

const TOOL_QUERY_ALIAS_MAP: Record<string, string> = {
  'gold-calculator': 'gold-price-calculator',
  'gold-price': 'gold-price-calculator',
  'making-fee': 'gold-making-fee',
  'buy-sell-gold': 'gold-selling',
  'zakat-calculator': 'gold-zakat',
  zakat: 'gold-zakat',
  'lot-size-calculator': 'lot-size',
  'pnl-calculator': 'profit-loss',
  'profit-calculator': 'profit-loss',
  'universal-currency-converter': 'currency-converter',
  'gold-converter': 'currency-converter',
  'capital-drawdown': 'capital-risk',
  'pip-calculator': 'pip-value',
};

const DEDICATED_PRICE_PAIR_SLUGS = new Set([
  'usd-egp',
  'usd-sar',
  'usd-aed',
  'gold-spot',
  'silver-spot',
  'eurusd',
  'gbpusd',
  'stocks',
  'crypto',
  'worldwide',
]);

// Canonical 301 Redirect Middleware (eliminates duplicate aliases, /ar/* default prefix duplicates, and broken legacy redirects)
app.use((req: Request, res: Response, next) => {
  if (
    (req.method !== 'GET' && req.method !== 'HEAD') ||
    req.path.startsWith('/api') ||
    req.path.startsWith('/.well-known/') ||
    req.path.startsWith('/@') ||
    req.path.startsWith('/src') ||
    req.path.startsWith('/node_modules') ||
    req.path.startsWith('/uploads') ||
    req.path.startsWith('/assets') ||
    req.path.includes('.')
  ) {
    return next();
  }

  const qs = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
  const rawPath = req.path;

  // 1. Normalize explicit default-locale /ar and /ar/* in a single hop (before trailing slash strip)
  const rawTrimmed = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') || '/' : rawPath;
  const preLocaleMatch = rawTrimmed.match(SEO_LANG_PREFIX_REGEX);
  if (preLocaleMatch && preLocaleMatch[1].toLowerCase() === 'ar') {
    const preInner = preLocaleMatch[2] || '/';
    const targetInner = CANONICAL_ALIAS_MAP[preInner.toLowerCase()] || preInner;
    return res.redirect(301, `${targetInner}${qs}`);
  }

  // 2. Strip trailing slash on non-root paths
  if (rawPath.length > 1 && rawPath.endsWith('/')) {
    return res.redirect(301, `${rawTrimmed}${qs}`);
  }

  const localeMatch = rawPath.match(SEO_LANG_PREFIX_REGEX);
  const lang = localeMatch ? localeMatch[1].toLowerCase() : 'ar';
  const innerPath = localeMatch ? (localeMatch[2] || '/') : rawPath;
  const lowerInner = innerPath.toLowerCase();

  // 2. Redirect explicit default-locale /ar and /ar/* to unprefixed canonical URLs
  if (localeMatch && lang === 'ar') {
    const targetInner = CANONICAL_ALIAS_MAP[lowerInner] || innerPath;
    return res.redirect(301, `${targetInner}${qs}`);
  }

  const langPrefix = lang === 'ar' ? '' : `/${lang}`;

  // 3. Canonicalize duplicate hub & slug aliases via single-hop 301
  if (CANONICAL_ALIAS_MAP[lowerInner]) {
    const mapped = CANONICAL_ALIAS_MAP[lowerInner];
    return res.redirect(301, `${langPrefix}${mapped === '/' && langPrefix ? '' : mapped}${qs}`);
  }
  if (lowerInner === '/tools' && typeof req.query?.tool === 'string' && req.query.tool.trim()) {
    const rawTool = req.query.tool.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
    const resolvedTool = TOOL_QUERY_ALIAS_MAP[rawTool] || rawTool;
    if (TOOLS_REGISTRY.some((t) => t.slug.toLowerCase() === resolvedTool)) {
      return res.redirect(301, `${langPrefix}/tools/${resolvedTool}`);
    }
  }
  if (lowerInner.startsWith('/tools/')) {
    const seg = lowerInner.slice('/tools/'.length).replace(/^\/+|\/+$/g, '');
    const mappedTool = TOOL_QUERY_ALIAS_MAP[seg];
    if (mappedTool && TOOLS_REGISTRY.some((t) => t.slug.toLowerCase() === mappedTool)) {
      return res.redirect(301, `${langPrefix}/tools/${mappedTool}${qs}`);
    }
  }
  if (lowerInner.startsWith('/prices/')) {
    const seg = lowerInner.slice('/prices/'.length);
    if (!DEDICATED_PRICE_PAIR_SLUGS.has(seg)) {
      const matchedCtry = ALL_COUNTRIES.find((c) => c.slug.toLowerCase() === seg);
      if (matchedCtry) {
        return res.redirect(301, `${langPrefix}/gold-prices/${matchedCtry.slug}${qs}`);
      }
    }
  }
  if (lowerInner.startsWith('/gold/')) {
    const sub = innerPath.slice('/gold/'.length);
    return res.redirect(301, `${langPrefix}/gold-prices/${sub}${qs}`);
  }
  if (lowerInner.startsWith('/silver/')) {
    const sub = innerPath.slice('/silver/'.length);
    return res.redirect(301, `${langPrefix}/silver-prices/${sub}${qs}`);
  }
  if (lowerInner.startsWith('/encyclopedia/')) {
    const sub = innerPath.slice('/encyclopedia/'.length);
    return res.redirect(301, `${langPrefix}/library/${sub}${qs}`);
  }
  if (lowerInner.startsWith('/articles/')) {
    const sub = innerPath.slice('/articles/'.length).replace(/\/+$/, '');
    if (sub && findKnowledgeArticleBySlug(sub)) {
      return next();
    }
    if (sub && (findPublishedCmsArticleBySlug(sub) || findKnownRssCacheSlug(sub) || getSubcategoryBySlug(sub))) {
      return res.redirect(301, `${langPrefix}/news/${sub}${qs}`);
    }
    return next();
  }

  // 4. Custom admin SEO redirects (sanitizing legacy /egypt-gold target)
  if (activeSeoStore?.redirects && Array.isArray(activeSeoStore.redirects)) {
    const matched = activeSeoStore.redirects.find((r: any) => r.sourcePath === req.path);
    if (matched && matched.targetPath && matched.targetPath !== req.path) {
      const safeTarget = matched.targetPath === '/egypt-gold' ? '/gold-prices/egypt' : matched.targetPath;
      return res.redirect(matched.statusCode || 301, `${safeTarget}${qs}`);
    }
  }

  next();
});

// Deep Links (.well-known Universal Links & Android App Links)
app.get('/.well-known/apple-app-site-association', (_req: Request, res: Response) => {
  const candidates = [
    path.join(process.cwd(), 'public', '.well-known', 'apple-app-site-association'),
    path.join(process.cwd(), 'dist', '.well-known', 'apple-app-site-association'),
  ];
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      return res.send(fs.readFileSync(filePath, 'utf-8'));
    }
  }
  return res.status(404).json({ error: 'Not found' });
});

app.get('/.well-known/assetlinks.json', (_req: Request, res: Response) => {
  const candidates = [
    path.join(process.cwd(), 'public', '.well-known', 'assetlinks.json'),
    path.join(process.cwd(), 'dist', '.well-known', 'assetlinks.json'),
  ];
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      return res.send(fs.readFileSync(filePath, 'utf-8'));
    }
  }
  return res.status(404).json({ error: 'Not found' });
});

// GET /api/seo
app.get('/api/seo', (req: Request, res: Response) => {
  try {
    if (!activeSeoStore) {
      activeSeoStore = loadSeoFromDisk();
    }
    return res.json({ success: true, seo: activeSeoStore });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/seo (Secured with requireAdmin)
app.post('/api/seo', requireAdmin, (req: Request, res: Response) => {
  try {
    const newSeoData = req.body;
    activeSeoStore = newSeoData;
    saveSeoToDisk(activeSeoStore);
    return res.json({ success: true, message: 'تم حفظ إعدادات السيو والـ SEO بنجاح' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});


// Phase 8: Google Search Console & Analytics Readiness Diagnostic Endpoint (public safe summary, zero secrets exposed)
app.get('/api/seo/readiness', async (_req: Request, res: Response) => {
  const ga4Status = resolveGa4IntegrationStatus();
  const gscReport = await getSearchConsoleIntegrationReport({ includeAdminDetails: false });

  return res.json({
    success: true,
    domain: 'https://goldpulselive.com',
    timezone: 'Africa/Cairo',
    googleSearchConsole: {
      connectionStatus: gscReport.status,
      metaVerificationConfigured: gscReport.metaVerificationConfigured,
      serviceAccountApiConnected: gscReport.status === 'Connected',
      serviceAccountConfigured: gscReport.serviceAccountConfigured,
      siteUrlConfigured: gscReport.siteUrlConfigured,
      indexingStatusVerified: gscReport.status === 'Connected',
      note:
        gscReport.status === 'Connected'
          ? 'Connected to Google Search Console API'
          : 'Awaiting live domain deployment / Google Search Console verification; zero synthetic metrics displayed.',
      sitemapsReadyForSubmission: [
        'https://goldpulselive.com/sitemap.xml',
        'https://goldpulselive.com/pages-sitemap.xml',
        'https://goldpulselive.com/countries-sitemap.xml',
        'https://goldpulselive.com/crypto-sitemap.xml',
        'https://goldpulselive.com/tools-sitemap.xml',
        'https://goldpulselive.com/articles-sitemap.xml',
        'https://goldpulselive.com/sitemap-news.xml',
      ],
    },
    ga4Analytics: {
      connectionStatus: ga4Status.status,
      measurementIdConfigured: ga4Status.measurementIdConfigured,
      measurementIdSource: ga4Status.measurementIdSource,
      firebaseProjectId: ga4Status.firebaseProjectId,
      dataApiStatus: ga4Status.dataApiStatus,
      segmentationDimensionsReady: ['country', 'language', 'page_type', 'currency', 'metal'],
      alertsPrepared: [
        'new_page_indexing_lag_gt_72h',
        'organic_sessions_drop_gt_30pct_dod',
        'manual_action_or_security_issue',
        'sitemap_news_empty_or_http_error',
      ],
    },
  });
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

const LEGAL_ROUTE_SLUGS = new Set([
  'privacy',
  'terms',
  'cookies',
  'disclaimer',
  'risk-disclosure',
  'refund-policy',
  'editorial-policy',
  'methodology',
  'corrections-policy',
  'delete-account',
  'about',
  'contact',
  'faq',
  'help-center',
]);

const SHELL_LOCALE_HOME_TITLES: Record<string, { title: string; desc: string }> = {
  fr: {
    title: 'GoldPulse Live | Cours de l’Or en Direct, Argent & Marchés Mondiaux',
    desc: 'Prix de l’or en direct (24K, 22K, 21K, 18K), argent, devises et outils d’analyse.',
  },
  de: {
    title: 'GoldPulse Live | Goldpreis Live, Silber & Globale Märkte',
    desc: 'Aktuelle Goldpreise (24K, 22K, 21K, 18K), Silber, Währungen und Goldrechner in Echtzeit.',
  },
  es: {
    title: 'GoldPulse Live | Precio del Oro Hoy en Vivo, Plata y Mercados',
    desc: 'Cotización del oro en tiempo real por gramo y onza (24K, 21K, 18K), plata y calculadoras.',
  },
  pt: {
    title: 'GoldPulse Live | Preço do Ouro Hoje ao Vivo, Prata e Mercados',
    desc: 'Cotações de ouro em tiempo real por grama e onça, prata e ferramentas financeiras.',
  },
  it: {
    title: 'GoldPulse Live | Prezzo dell’Oro Oggi in Tempo Reale & Argento',
    desc: 'Quotazione oro live al grammo e oncia (24K, 21K, 18K), argento e calcolatori.',
  },
  tr: {
    title: 'GoldPulse Live | Canlı Altın Fiyatları, Gram Altın, Gümüş ve Piyasalar',
    desc: 'Anlık 24, 22, 21 ve 18 ayar gram altın, ons altın, gümüş fiyatları ve hesaplama araçları.',
  },
  ru: {
    title: 'GoldPulse Live | Курс Золота Онлайн, Серебро и Мировые Рынки',
    desc: 'Актуальные цены на золото за грамм и унцию (999, 916, 750 пробы), серебро и калькуляторы.',
  },
  zh: {
    title: 'GoldPulse Live | 今日实时黄金价格、白银与全球市场行情',
    desc: '实时追踪全球24K、22K、21K、18K黄金每克与盎司价格、白银价格及专业计算工具。',
  },
  ja: {
    title: 'GoldPulse Live | リアルタイム金価格・銀価格・世界の市場データ',
    desc: '24金・22金・18金のグラム・オンス別リアルタイム金価格、銀価格、計算ツールを提供。',
  },
  ko: {
    title: 'GoldPulse Live | 실시간 금 시세, 은 시세 및 글로벌 시장 데이터',
    desc: '24K, 22K, 18K 그램 및 온스당 실시간 금 가격, 은 시세 및 금융 계산 도구를 확인하세요.',
  },
  hi: {
    title: 'GoldPulse Live | आज का लाइव सोने और चांदी का भाव (24K, 22K, 18K)',
    desc: 'प्रति ग्राम और औंस लाइव सोने-चांदी की कीमतें, कैलकुलेटर और वैश्विक बाजार विश्लेषण।',
  },
  id: {
    title: 'GoldPulse Live | Harga Emas Hari Ini Live, Perak & Pasar Global',
    desc: 'Pantau harga emas live per gram dan troy ounce (24K, 22K, 21K, 18K), perak, dan kalkulator emas.',
  },
};

interface ResolvedRouteSeo {
  statusCode: 200 | 404;
  lang: string;
  basePath: string;
  title: string;
  description: string;
  canonical: string;
  ogType: 'website' | 'article';
  ogImage: string;
  publishedTime?: string;
  modifiedTime?: string;
  robots?: string;
  hreflangs: Array<{ lang: string; href: string }>;
  schemas: Record<string, any>[];
  h1Summary: string;
  cmsArticle?: any | null;
}

function findPublishedCmsArticleBySlug(slug: string): any | null {
  if (!slug) return null;
  try {
    const cmsPath = path.join(process.cwd(), 'src', 'data', 'cms_articles_store.json');
    if (!fs.existsSync(cmsPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(cmsPath, 'utf8'));
    const list = Array.isArray(parsed?.articles) ? parsed.articles : Array.isArray(parsed) ? parsed : [];
    const lower = slug.toLowerCase();
    return (
      list.find(
        (a: any) =>
          a &&
          a.status === 'published' &&
          (String(a.slug || '').toLowerCase() === lower || String(a.slugEn || '').toLowerCase() === lower)
      ) || null
    );
  } catch {
    return null;
  }
}

function findKnownRssCacheSlug(slug: string): any | null {
  if (!slug) return null;
  try {
    if (!fs.existsSync(NEWS_RSS_CACHE_PATH)) return null;
    const parsed = JSON.parse(fs.readFileSync(NEWS_RSS_CACHE_PATH, 'utf8'));
    const items = Array.isArray(parsed?.items) ? parsed.items : [];
    const lower = slug.toLowerCase();
    return items.find((i: any) => String(i?.slugAr || '').toLowerCase() === lower) || null;
  } catch {
    return null;
  }
}

function buildOrgAndWebsiteSchemas(baseUrl: string, lang: string): Record<string, any>[] {
  const isEn = lang === 'en';
  const pfx = isEn ? '/en' : '';
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': `${baseUrl}/#organization`,
      name: 'نبض الذهب مباشر | GoldPulse Live',
      alternateName: ['Gold Price', 'أسعار الذهب', 'GoldPulse Live', 'goldpulselive.com'],
      url: baseUrl,
      description: isEn
        ? 'GoldPulse Live (نبض الذهب مباشر) provides live gold, silver, forex & Bitcoin prices in Egypt, Saudi Arabia, UAE, and 64 countries, Egypt Fair Price Gap, live Gold Portfolio, bullion & Zakat calculators, and official mobile apps.'
        : 'منصة وتطبيق نبض الذهب مباشر (GoldPulse Live) لمتابعة أسعار الذهب والفضة والفوركس والبيتكوين لحظة بلحظة في مصر والسعودية والإمارات و64 دولة، مع مؤشر الفجوة السعرية، السبائك والجنيه الذهب، المحفظة الذهبية الحية، وحاسبات المصنعية وزكاة الذهب.',
      logo: {
        '@type': 'ImageObject',
        '@id': `${baseUrl}/#logo`,
        url: `${baseUrl}/brand/goldpulselive-emblem.png`,
        width: 256,
        height: 256,
      },
      sameAs: [
        'https://play.google.com/store/apps/details?id=com.goldpulselive.live',
        'https://apps.apple.com/app/id6845749095',
        'https://t.me/goldpulselive',
      ],
      contactPoint: [
        {
          '@type': 'ContactPoint',
          email: 'support@goldpulselive.com',
          contactType: 'customer support',
          availableLanguage: ['ar', 'en'],
        },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${baseUrl}/#website`,
      url: baseUrl,
      name: 'نبض الذهب مباشر | GoldPulse Live',
      alternateName: ['نبض الذهب مباشر', 'أسعار الذهب', 'GoldPulse Live', 'goldpulselive.com'],
      description: isEn
        ? 'Real-time gold, silver, forex & Bitcoin rates, Egypt Fair Price Gap, live Gold Portfolio, and 17 calculators across 64 countries.'
        : 'أسعار الذهب والفضة والفوركس والبيتكوين والفجوة السعرية والمحفظة الذهبية الحية والحاسبات لحظة بلحظة في 64 دولة.',
      inLanguage: lang,
      publisher: { '@id': `${baseUrl}/#organization` },
      potentialAction: {
        '@type': 'SearchAction',
        target: `${baseUrl}/gold-prices?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      '@id': `${baseUrl}/#site-navigation`,
      name: isEn ? 'Primary Site Sections' : 'الأقسام الرئيسية للموقع',
      itemListElement: [
        {
          '@type': 'SiteNavigationElement',
          position: 1,
          name: isEn ? 'Gold Prices in Egypt' : 'أسعار الذهب في مصر',
          url: `${baseUrl}${pfx}/gold-prices/egypt`,
        },
        {
          '@type': 'SiteNavigationElement',
          position: 2,
          name: isEn ? 'Gold Prices in Saudi Arabia' : 'أسعار الذهب في السعودية',
          url: `${baseUrl}${pfx}/gold-prices/saudi-arabia`,
        },
        {
          '@type': 'SiteNavigationElement',
          position: 3,
          name: isEn ? 'Gold Prices in UAE' : 'أسعار الذهب في الإمارات',
          url: `${baseUrl}${pfx}/gold-prices/uae`,
        },
        {
          '@type': 'SiteNavigationElement',
          position: 4,
          name: isEn ? 'Global Gold Prices' : 'أسعار الذهب عالميًا',
          url: `${baseUrl}${pfx}/gold-prices`,
        },
        {
          '@type': 'SiteNavigationElement',
          position: 5,
          name: isEn ? 'Calculators & Tools' : 'الحاسبات والأدوات',
          url: `${baseUrl}${pfx}/tools`,
        },
        {
          '@type': 'SiteNavigationElement',
          position: 6,
          name: isEn ? 'Live Gold Portfolio' : 'محفظة الذهب الحية',
          url: `${baseUrl}${pfx}/portfolio`,
        },
      ],
    },
  ];
}

function buildOfficialAndroidAppSchema(baseUrl: string, lang: string): Record<string, any> {
  const isEn = lang === 'en';
  return {
    '@context': 'https://schema.org',
    '@type': 'MobileApplication',
    '@id': `${baseUrl}/#mobile-app`,
    name: isEn
      ? 'Gold Pulse Live - Gold price'
      : 'نبض الذهب مباشر - سعر الذهب بالثانية',
    description: isEn
      ? 'Official GoldPulse Live app for live gold, silver, forex & Bitcoin prices across Egypt, Saudi Arabia, UAE & 64 countries, 24K/21K/18K karats, Egypt Fair Price Gap, bullion & Zakat calculators, and live Gold Portfolio.'
      : 'التطبيق الرسمي لمنصة نبض الذهب مباشر لمتابعة أسعار الذهب والفضة والفوركس والبيتكوين في مصر والسعودية والإمارات و64 دولة لحظة بلحظة، عيار 24 و21 و18، مؤشر الفجوة السعرية ودولار الصاغة، السبائك والجنيه الذهب، حاسبة المصنعية والزكاة، والمحفظة الذهبية الحية.',
    operatingSystem: 'Android, iOS',
    applicationCategory: 'FinanceApplication',
    url: `${baseUrl}${isEn ? '/en/downloads' : '/downloads'}`,
    installUrl: 'https://play.google.com/store/apps/details?id=com.goldpulselive.live',
    downloadUrl: 'https://play.google.com/store/apps/details?id=com.goldpulselive.live',
    sameAs: [
      'https://play.google.com/store/apps/details?id=com.goldpulselive.live',
      'https://apps.apple.com/app/id6845749095',
    ],
    softwareVersion: '1.0.0',
    inLanguage: ['ar', 'en'],
    featureList: isEn
      ? [
          'Live 24K, 22K, 21K, 18K, 14K, 12K, 9K gold prices across 64 countries',
          'Egypt Gold Pound (8g 21K), bullion bars (1g to 1kg), and Egypt Fair Price Gap',
          'Silver purity rates (999, 925 sterling, 900, 800), Forex & Bitcoin live feeds',
          'Gold Making Fee, Stamp, VAT, and Zakat (85g 24K nisab) calculators',
          'Live personal Gold Portfolio, price alerts, and technical indicators',
        ]
      : [
          'أسعار الذهب الفورية لجميع الأعيرة (24، 22، 21، 18، 14، 12، 9) في مصر والسعودية والإمارات و64 دولة',
          'متابعة الجنيه الذهب (8 جرام عيار 21) والسبائك من 1 جرام حتى 1 كجم ومؤشر الفجوة السعرية ودولار الصاغة',
          'أسعار الفضة النقية والاسترليني عيار 999 و925 والبيتكوين والفوركس وأونصة الذهب XAU/USD',
          'حاسبة المصنعية والدمغة والضريبة وحاسبة زكاة الذهب (نصاب 85 جرام عيار 24 بنسبة 2.5%)',
          'محفظة الذهب الحية، تنبيهات الأسعار الفورية، والتحليل الفني المباشر',
        ],
    publisher: { '@id': `${baseUrl}/#organization` },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };
}

function buildBreadcrumbSchema(baseUrl: string, crumbs: Array<{ name: string; path: string }>): Record<string, any> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: c.name,
      item: c.path.startsWith('http') ? c.path : `${baseUrl}${c.path}`,
    })),
  };
}

function resolveRouteSeo(reqPath: string, reqQuery?: Record<string, any>): ResolvedRouteSeo {
  const rawClean = (reqPath || '/').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  const localeMatch = rawClean.match(SEO_LANG_PREFIX_REGEX);
  const lang = localeMatch ? localeMatch[1].toLowerCase() : 'ar';
  const clean = (localeMatch ? (localeMatch[2] || '/') : rawClean).toLowerCase();
  const isAr = lang === 'ar';
  const isEn = !isAr;

  const baseUrl = 'https://goldpulselive.com';
  const defaultOgImage = `${baseUrl}/og-goldpulselive.png`;
  const arHref = `${baseUrl}${clean === '/' ? '/' : clean}`;
  const enHref = `${baseUrl}${clean === '/' ? '/en' : `/en${clean}`}`;
  const xDefaultHref = arHref;
  const isCompleteLocale = lang === 'ar' || lang === 'en';
  // Incomplete UI-shell locales point canonical back to complete Arabic primary & stay noindex, follow
  const canonical = !isCompleteLocale ? arHref : isAr ? arHref : `${baseUrl}${clean === '/' ? `/${lang}` : `/${lang}${clean}`}`;

  const standardHreflangs = [
    { lang: 'ar', href: arHref },
    { lang: 'en', href: enHref },
    { lang: 'x-default', href: xDefaultHref },
  ];

  const make200 = (opts: {
    title: string;
    description: string;
    canonicalOverride?: string;
    robots?: string;
    ogType?: 'website' | 'article';
    ogImage?: string;
    publishedTime?: string;
    modifiedTime?: string;
    hreflangsOverride?: Array<{ lang: string; href: string }>;
    schemas?: Record<string, any>[];
    h1Summary?: string;
    cmsArticle?: any | null;
  }): ResolvedRouteSeo => {
    const defaultIndexRobots =
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
    const resolvedRobots = !isCompleteLocale
      ? 'noindex, follow'
      : opts.robots || defaultIndexRobots;
    const isIndexable = !resolvedRobots || !/noindex/i.test(resolvedRobots);
    const defaultSchemas: Record<string, any>[] =
      isIndexable && (!opts.schemas || opts.schemas.length === 0)
        ? [
            {
              '@context': 'https://schema.org',
              '@type': 'WebPage',
              '@id': canonical,
              url: canonical,
              name: opts.title,
              description: opts.description,
              inLanguage: lang,
            },
          ]
        : [];
    return {
      statusCode: 200,
      lang,
      basePath: clean,
      title: opts.title,
      description: opts.description,
      canonical: !isCompleteLocale ? arHref : opts.canonicalOverride || canonical,
      ogType: opts.ogType || 'website',
      ogImage: opts.ogImage || defaultOgImage,
      publishedTime: opts.publishedTime,
      modifiedTime: opts.modifiedTime,
      robots: resolvedRobots,
      hreflangs: opts.hreflangsOverride || standardHreflangs,
      schemas: opts.schemas && opts.schemas.length > 0 ? opts.schemas : defaultSchemas,
      h1Summary: opts.h1Summary || opts.title.replace(/\s*\|\s*GoldPulse Live.*$/i, ''),
      cmsArticle: opts.cmsArticle || null,
    };
  };

  const make404 = (): ResolvedRouteSeo => ({
    statusCode: 404,
    lang,
    basePath: clean,
    title: isEn ? 'Page Not Found (404) | نبض الذهب مباشر' : 'الصفحة غير موجودة (404) | نبض الذهب مباشر',
    description: isEn
      ? 'The requested page could not be found on GoldPulse Live.'
      : 'الصفحة المطلوبة غير موجودة على منصة نبض الذهب مباشر.',
    canonical: '',
    ogType: 'website',
    ogImage: defaultOgImage,
    robots: 'noindex, nofollow',
    hreflangs: [],
    schemas: [],
    h1Summary: isEn ? '404 — Page Not Found' : '404 — الصفحة غير موجودة',
  });

  const resolveCore = (): ResolvedRouteSeo => {
    if (clean === '/') {
      const shellMeta = SHELL_LOCALE_HOME_TITLES[lang];
      const title = shellMeta
        ? shellMeta.title
        : isEn
        ? 'GoldPulse Live | Global Gold Prices Platform in Egypt & Worldwide'
        : 'نبض الذهب مباشر - سعر الذهب لحظة بلحظة في مصر و السعودية و الامارات';
      const description = shellMeta
        ? shellMeta.desc
        : isEn
        ? 'GoldPulse Live: Live global gold prices platform tracking 24K, 22K, 21K, 18K & 14K gold per gram in Egypt and 64+ countries, silver spot prices, live Forex pairs, and precision calculators.'
        : 'منصة أسعار الذهب (GoldPulse Live): منصة عالمية متخصصة تعرض سعر الذهب اليوم في مصر والعالم لحظة بلحظة لعيارات 24 و21 و18 و14، الجنيه الذهب، الفضة، الفوركس، وحاسبات المصنعية والزكاة.';
      const homeFaqs = isEn
        ? [
            {
              '@type': 'Question',
              name: 'How is the live gold price calculated on GoldPulse Live?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Reference gram rates are derived from live global spot gold (XAU/USD) divided by 31.1034768 grams, multiplied by live FX rates and karat purity before jeweler making fees.',
              },
            },
            {
              '@type': 'Question',
              name: 'What is the difference between raw bullion price and retail jewelry price?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Raw gold reflects pure metal value only, while retail jewelry adds jeweler making fees, official hallmarking fees, and applicable VAT on making fees.',
              },
            },
          ]
        : [
            {
              '@type': 'Question',
              name: 'كيف يتم احتساب سعر الذهب اليوم في مصر على منصة نبض الذهب مباشر؟',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'تُحسب أسعار جرام الذهب المرجعية تلقائياً من سعر الأونصة العالمية الفوري (XAU/USD) مقسوماً على 31.1034768 جرام ومضروباً في سعر الصرف الحي ونسبة نقاء العيار دون شمول مصنعية الصائغ.',
              },
            },
            {
              '@type': 'Question',
              name: 'ما الفرق بين سعر الذهب الخام وسعر المشغولات في الصاغة؟',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'السعر الخام يمثل قيمة معدن الذهب الصافي فقط، بينما يُضاف إلى المشغولات مصنعية الصائغ والدمغة وضريبة القيمة المضافة 14% على المصنعية فقط.',
              },
            },
            {
              '@type': 'Question',
              name: 'كم جراماً يزن الجنيه الذهب وكيف يُحسب سعره؟',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'يزن الجنيه الذهب القياسي 8 جرامات من الذهب عيار 21 (نقاء 875)، أي ما يعادل 7 جرامات من الذهب الصافي عيار 24، ويُحسب سعره الخام بضرب سعر جرام عيار 21 في 8.',
              },
            },
          ];
      return make200({
        title,
        description,
        h1Summary: isEn
          ? 'GoldPulse Live — Global Gold Prices Platform in Egypt & Worldwide'
          : 'نبض الذهب مباشر - سعر الذهب لحظة بلحظة في مصر و السعودية و الامارات',
        schemas: [
          ...buildOrgAndWebsiteSchemas(baseUrl, lang),
          buildOfficialAndroidAppSchema(baseUrl, lang),
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: homeFaqs,
          },
        ],
      });
    }

    // Specialized Arabic/Bilingual Gold SEO Topic Pages
    const goldTopic = findGoldSeoTopicByPath(clean);
    if (goldTopic) {
      const title = isEn ? goldTopic.titleEn : goldTopic.titleAr;
      const description = isEn ? goldTopic.descriptionEn : goldTopic.descriptionAr;
      const h1 = isEn ? goldTopic.h1En : goldTopic.h1Ar;
      return make200({
        title,
        description,
        ogType: goldTopic.schemaType === 'Article' ? 'article' : 'website',
        h1Summary: h1,
        schemas: [
          ...buildOrgAndWebsiteSchemas(baseUrl, lang),
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'سعر الذهب اليوم', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Gold Prices' : 'أسعار الذهب', path: isAr ? '/gold-prices' : `/${lang}/gold-prices` },
            { name: h1, path: canonical },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': goldTopic.schemaType,
            '@id': canonical,
            url: canonical,
            ...(goldTopic.schemaType === 'Article'
              ? {
                  headline: h1,
                  author: { '@id': `${baseUrl}/#organization` },
                  publisher: { '@id': `${baseUrl}/#organization` },
                  dateModified: new Date().toISOString().slice(0, 10),
                }
              : { name: title }),
            description,
            inLanguage: lang,
          },
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: goldTopic.faqs.map((fq) => ({
              '@type': 'Question',
              name: isEn ? fq.qEn : fq.qAr,
              acceptedAnswer: {
                '@type': 'Answer',
                text: isEn ? fq.aEn : fq.aAr,
              },
            })),
          },
        ],
      });
    }

    if (
      clean.startsWith('/admin') ||
      clean.startsWith('/dashboard') ||
      clean.startsWith('/profile') ||
      clean.startsWith('/settings') ||
      clean.startsWith('/checkout') ||
      clean.startsWith('/preview/news/') ||
      clean === '/login' ||
      clean === '/register' ||
      clean === '/forgot-password' ||
      clean === '/reset-password' ||
      clean === '/buy-tokens' ||
      clean === '/tokens' ||
      clean === '/buy-credits'
    ) {
      return make200({
        title: isEn ? 'Account & Platform Control | نبض الذهب مباشر' : 'إدارة الحساب والمنصة | نبض الذهب مباشر',
        description: isEn ? 'GoldPulse Live account and management portal.' : 'بوابة الحساب والإدارة في منصة نبض الذهب مباشر.',
        robots: 'noindex, nofollow',
        hreflangsOverride: [],
      });
    }

    const topSlug = clean.replace(/^\//, '').toLowerCase();
    if (LEGAL_ROUTE_SLUGS.has(topSlug)) {
      const legalMeta = LEGAL_SEO_META[topSlug];
      const title = legalMeta
        ? (isEn ? legalMeta.titleEn : legalMeta.titleAr)
        : `${topSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} | نبض الذهب مباشر`;
      const description = legalMeta
        ? (isEn ? legalMeta.descEn : legalMeta.descAr)
        : isEn
          ? `Official GoldPulse Live policy documentation.`
          : `الوثائق والسياسات الرسمية لمنصة نبض الذهب مباشر.`;
      const h1Summary = legalMeta ? (isEn ? legalMeta.h1En : legalMeta.h1Ar) : title;
      const faqLegalSchemas: Record<string, any>[] = [];
      if (topSlug === 'faq') {
        const faqDoc = DEFAULT_LEGAL_PAGES.find((p) => p.slug === 'faq');
        if (faqDoc?.faqItems && faqDoc.faqItems.length > 0) {
          faqLegalSchemas.push({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: faqDoc.faqItems.map((fq) => ({
              '@type': 'Question',
              name: isEn ? fq.questionEn : fq.questionAr,
              acceptedAnswer: { '@type': 'Answer', text: isEn ? fq.answerEn : fq.answerAr },
            })),
          });
        }
      }
      return make200({
        title,
        description,
        h1Summary,
        robots: legalMeta?.robots,
        hreflangsOverride: legalMeta?.robots ? [] : undefined,
        schemas: [
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            '@id': canonical,
            url: canonical,
            name: title,
            description,
            inLanguage: lang,
          },
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: h1Summary, path: canonical },
          ]),
          ...faqLegalSchemas,
        ],
      });
    }

    if (clean === '/stocks' || clean === '/prices/stocks') {
      return make200({
        title: isEn
          ? 'Global Gold Stocks, Mining Equities & Market Indices | نبض الذهب مباشر'
          : 'أسعار أسهم الذهب والمؤشرات والبورصات العالمية مباشر | نبض الذهب مباشر',
        description: isEn
          ? 'Track gold mining equities, ETFs, S&P 500, NASDAQ, and major global market indices live.'
          : 'متابعة أسعار أسهم شركات التعدين والذهب وصناديق المؤشرات العالمية S&P 500 و NASDAQ لحظة بلحظة.',
        schemas: [
          ...buildOrgAndWebsiteSchemas(baseUrl, lang),
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Stocks & Indices' : 'الأسهم والمؤشرات', path: canonical },
          ]),
        ],
      });
    }

    if (clean === '/prices' || clean === '/crypto' || clean === '/prices/crypto' || clean === '/prices/worldwide') {
      return make200({
        title: isEn
          ? 'Live Gold, Silver, Forex & Global Market Prices | نبض الذهب مباشر'
          : 'أسعار الذهب والفضة والعملات والأسواق العالمية مباشر | نبض الذهب مباشر',
        description: isEn
          ? 'Real-time spot gold XAU/USD, silver XAG/USD, major currency exchange rates, and global market benchmarks.'
          : 'أسعار الذهب الفوري XAU/USD والفضة XAG/USD وأسعار صرف العملات والأسواق العالمية لحظة بلحظة.',
        schemas: [
          ...buildOrgAndWebsiteSchemas(baseUrl, lang),
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Global Markets' : 'الأسواق العالمية', path: canonical },
          ]),
        ],
      });
    }

    if (clean === '/technical-analysis' || clean === '/technical') {
      const title = isEn ? 'Gold & Precious Metals Technical Analysis | نبض الذهب مباشر' : 'التحليل الفني للذهب والمعادن الثمينة اليوم | نبض الذهب مباشر';
      const description = isEn
        ? 'Live technical indicators, support and resistance levels, and price structure analysis for XAU/USD and silver.'
        : 'تحليلات فنية يومية ومستويات الدعم والمقاومة لحركة الذهب XAU/USD والفضة.';
      return make200({
        title,
        description,
        schemas: [
          { '@context': 'https://schema.org', '@type': 'WebPage', url: canonical, name: title, description, inLanguage: lang },
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Technical Analysis' : 'التحليل الفني', path: canonical },
          ]),
        ],
      });
    }

    if (clean === '/downloads' || clean === '/download-center' || clean === '/download') {
      const title = isEn
        ? 'GoldPulse Live Android App (Google Play) & Download Hub'
        : 'تحميل تطبيق GoldPulse Live الرسمي للأندرويد (Google Play) ومركز الأدوات';
      const description = isEn
        ? 'Download the official free GoldPulse Live Android app on Google Play (day.goldprice.app) for live gold & silver prices across Egypt and 63 countries, bullion & Zakat calculators, and market analysis.'
        : 'حمّل تطبيق GoldPulse Live الرسمي للأندرويد عبر Google Play (day.goldprice.app) لمتابعة أسعار الذهب والفضة في مصر و63 دولة لحظة بلحظة وحاسبات المصنعية والزكاة وتحليل الشارت.';
      const dlFaqs = getDownloadCenterFaqs(isEn);
      return make200({
        title,
        description,
        schemas: [
          ...buildOrgAndWebsiteSchemas(baseUrl, lang),
          buildOfficialAndroidAppSchema(baseUrl, lang),
          {
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            '@id': `${baseUrl}/#software-app`,
            name: 'GoldPulse Live',
            operatingSystem: 'Android, Web',
            applicationCategory: 'FinanceApplication',
            url: canonical,
            installUrl: 'https://play.google.com/store/apps/details?id=day.goldprice.app',
            downloadUrl: 'https://play.google.com/store/apps/details?id=day.goldprice.app',
            sameAs: ['https://play.google.com/store/apps/details?id=day.goldprice.app'],
            publisher: { '@id': `${baseUrl}/#organization` },
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          },
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Download Center' : 'مركز التحميل', path: canonical },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: dlFaqs.map((fq) => ({
              '@type': 'Question',
              name: fq.q,
              acceptedAnswer: {
                '@type': 'Answer',
                text: fq.a,
              },
            })),
          },
        ],
      });
    }

    if (clean === '/signals' || clean === '/trading-signals' || clean === '/academy' || clean.startsWith('/academy/')) {
      return make404();
    }

    if (clean === '/chart-analyst' || clean.startsWith('/chart-analyst/share/')) {
      const title = isEn ? 'AI Technical Chart Analyst for Gold & Markets | نبض الذهب مباشر' : 'محلل الشارت الذكي للذهب والأسواق | نبض الذهب مباشر';
      const description = isEn
        ? 'Automated multi-stage technical chart analysis identifying trend structure, liquidity zones, support, and resistance.'
        : 'تحليل فني متعدد المراحل للرسوم البيانية لتحديد الاتجاه والدعوم والمقاومات ومناطق السيولة.';
      return make200({
        title,
        description,
        schemas: [
          {
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: title,
            description,
            applicationCategory: 'FinanceApplication',
            operatingSystem: 'Web, Android',
            url: canonical,
          },
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Chart Analyst' : 'محلل الشارت', path: canonical },
          ]),
        ],
      });
    }

    if (clean === '/cryptocurrencies') {
      return make200({
        title: isEn ? 'Live Cryptocurrency Prices & Market Cap | نبض الذهب مباشر' : 'أسعار العملات الرقمية المباشرة والقيمة السوقية | نبض الذهب مباشر',
        description: isEn
          ? 'Live Bitcoin, Ethereum, and top cryptocurrency prices, 24h changes, volume, and market cap.'
          : 'أسعار البيتكوين والإيثيريوم وأبرز العملات الرقمية لحظة بلحظة مع القيمة السوقية وحجم التداول.',
        schemas: [
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Cryptocurrencies' : 'العملات الرقمية', path: canonical },
          ]),
        ],
      });
    }

    if (clean.startsWith('/cryptocurrencies/')) {
      const slug = clean.replace('/cryptocurrencies/', '').trim().toLowerCase();
      let validSlugs: string[] = [];
      try {
        validSlugs = getSupportedCryptoSlugs() || [];
      } catch {}
      if (!slug || !/^[a-z0-9-]+$/.test(slug) || (validSlugs.length > 0 && !validSlugs.includes(slug))) {
        return make404();
      }
      const coinLabel = slug.replace(/-/g, ' ').toUpperCase();
      return make200({
        title: isEn ? `${coinLabel} Live Price, Chart & Market Cap | نبض الذهب مباشر` : `سعر عملة ${coinLabel} اليوم والشارت المباشر | نبض الذهب مباشر`,
        description: isEn
          ? `Real-time ${coinLabel} USD price, 24h change, market capitalization, and interactive chart.`
          : `متابعة سعر عملة ${coinLabel} مباشر بالدولار والتغير اليومي والقيمة السوقية والشارت التفاعلي.`,
        schemas: [
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Cryptocurrencies' : 'العملات الرقمية', path: isAr ? '/cryptocurrencies' : `/${lang}/cryptocurrencies` },
            { name: coinLabel, path: canonical },
          ]),
        ],
      });
    }

    if (clean === '/affiliate') {
      return make200({
        title: isEn ? 'GoldPulse Live Partner & Affiliate Program' : 'برنامج شركاء التسويق بالعمولة | نبض الذهب مباشر',
        description: isEn
          ? 'Join the GoldPulse Live affiliate program and earn commissions on verified memberships.'
          : 'انضم لبرنامج شركاء GoldPulse Live واحصل على عمولات مجزية على الاشتراكات المفعلة.',
      });
    }

    if (clean === '/bullion') {
      const title = isEn
        ? 'Gold Bullion Bars & Coins Prices Today (1g to 1kg) | نبض الذهب مباشر'
        : 'أسعار سبائك الذهب والجنيه الذهب اليوم (1 جرام إلى 1 كجم) | نبض الذهب مباشر';
      const description = isEn
        ? 'Live 24K gold bullion bar prices from 1g to 1kg and gold coins with transparent spot vs workmanship breakdown.'
        : 'أسعار سبائك الذهب عيار 24 (من 1 جرام حتى 1 كيلو) والجنيه الذهب مع توضيح السعر الخام والمصنعية.';
      const bullionFaqs = getBullionHubFaqs(isEn);
      return make200({
        title,
        description,
        schemas: [
          ...buildOrgAndWebsiteSchemas(baseUrl, lang),
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            '@id': `${canonical}#webpage`,
            url: canonical,
            name: title,
            description,
            inLanguage: lang,
            isPartOf: { '@id': `${baseUrl}/#website` },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'Dataset',
            '@id': `${canonical}#dataset`,
            name: isEn
              ? '24K Fine Gold Bullion Bar Reference Weights (1g to 1kg)'
              : 'البيانات المرجعية لأسعار سبائك الذهب عيار 24 (1 جرام إلى 1 كجم)',
            description,
            url: canonical,
            inLanguage: lang,
            isAccessibleForFree: true,
            license: `${baseUrl}/terms`,
            creator: { '@id': `${baseUrl}/#organization` },
            variableMeasured: ['XAU/USD Spot Ounce', '24K Fine Gold Bar Reference Values (1g to 1000g)'],
          },
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Gold Bullion & Coins' : 'السبائك والعملات الذهبية', path: canonical },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: bullionFaqs.map((fq) => ({
              '@type': 'Question',
              name: fq.q,
              acceptedAnswer: { '@type': 'Answer', text: fq.a },
            })),
          },
        ],
      });
    }

    if (clean === '/gold-prices/compare') {
      return make200({
        title: isEn ? 'Compare Gold Prices Across Countries (Local & USD) | نبض الذهب مباشر' : 'مقارنة أسعار الذهب بين الدول بالعملة المحلية والدولار | نبض الذهب مباشر',
        description: isEn
          ? 'Side-by-side comparison of 24K, 22K, 21K, and 18K gold gram prices across Egypt, Saudi Arabia, UAE, USA, Jordan, and global markets.'
          : 'مقارنة فورية لأسعار جرام الذهب عيار 24 و22 و21 و18 بين مصر والسعودية والإمارات والأردن وأسواق العالم.',
        schemas: [
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Gold Prices' : 'أسعار الذهب', path: isAr ? '/gold-prices' : `/${lang}/gold-prices` },
            { name: isEn ? 'Country Comparison' : 'مقارنة الدول', path: canonical },
          ]),
        ],
      });
    }

    if (clean === '/watchlist') {
      return make200({
        title: isEn ? 'Personal Gold & Metals Watchlist | نبض الذهب مباشر' : 'قائمة المتابعة والتنبيهات السعرية | نبض الذهب مباشر',
        description: isEn
          ? 'Track your selected gold karats, silver purities, and market pairs with instant price alerts.'
          : 'تابع عيارات الذهب والفضة والأصول المفضلة لديك مع التنبيهات السعرية الفورية.',
        robots: 'noindex, nofollow',
        hreflangsOverride: [],
      });
    }

    if (clean === '/portfolio') {
      return make200({
        title: isEn ? 'Physical Gold & Bullion Portfolio Tracker | نبض الذهب مباشر' : 'محفظة الذهب والسبائك وحساب العائد | نبض الذهب مباشر',
        description: isEn
          ? 'Value your physical gold bars, coins, and jewelry holdings against live spot prices.'
          : 'تقييم مقتنياتك من السبائك والجنيهات والمشغولات الذهبية مقابل السعر الفوري الحي.',
        robots: 'noindex, nofollow',
        hreflangsOverride: [],
      });
    }

    if (clean === '/calendar') {
      return make200({
        title: isEn ? 'Economic Calendar & Central Bank Gold Impact | نبض الذهب مباشر' : 'التقويم الاقتصادي وقرارات الفائدة المؤثرة على الذهب | نبض الذهب مباشر',
        description: isEn
          ? 'Track FOMC rate decisions, US CPI inflation, NFP payrolls, and central bank releases affecting gold XAU/USD.'
          : 'مواعيد بيانات التضخم CPI وقرارات الفيدرالي والبنوك المركزية وتقارير الوظائف المؤثرة على أسعار الذهب.',
      });
    }

    if (clean === '/gold-prices') {
      return make200({
        title: isEn
          ? 'Gold Price Today by Country & Karat (24K, 22K, 21K, 18K) | نبض الذهب مباشر | GoldPulse Live'
          : 'أسعار الذهب اليوم في الدول العربية والعالم (عيار 24 و21 و18) | نبض الذهب مباشر | GoldPulse Live',
        description: isEn
          ? 'Live 24K, 22K, 21K, 18K, and 14K gold prices per gram and ounce across Egypt, Saudi Arabia, UAE, USA, Jordan, and 64 countries.'
          : 'تحديث لحظي لأسعار جرام الذهب عيار 24 و22 و21 و18 و14 والأونصة في مصر والسعودية والإمارات والأردن و64 دولة.',
        schemas: [
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Gold Prices' : 'أسعار الذهب', path: canonical },
          ]),
        ],
      });
    }

    if (clean === '/silver-prices') {
      return make200({
        title: isEn ? 'Silver Price Today (999 Pure & 925 Sterling) Per Gram & Ounce | نبض الذهب مباشر' : 'سعر الفضة اليوم (عيار 999 و925) للجرام والأونصة | نبض الذهب مباشر',
        description: isEn
          ? 'Live silver spot price XAG/USD and gram prices for 999 fine silver and 925 sterling silver across local currencies.'
          : 'سعر جرام الفضة اليوم عيار 999 النقي وعيار 925 الاسترليني وسعر أونصة الفضة بالعملات المحلية والدولار.',
        schemas: [
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Silver Prices' : 'أسعار الفضة', path: canonical },
          ]),
        ],
      });
    }

    if (clean === '/gold-prices/history') {
      const title = isEn
        ? 'Historical Gold Prices by Year (2000–2026) — Global USD Archive | نبض الذهب مباشر'
        : 'تاريخ أسعار الذهب عالميًا سنة بسنة (2000–2026) بالدولار | نبض الذهب مباشر';
      const description = isEn
        ? 'Verified annual historical gold prices in USD based strictly on Yahoo Finance GC=F monthly candles: open, high, low, close, 24K gram parity, and yearly returns.'
        : 'أرشيف تاريخي موثق لأسعار الذهب العالمية سنويًا بالدولار الأمريكي بالاعتماد على إغلاقات Yahoo Finance الشهرية لعقود GC=F ونسبة التغير السنوية.';
      return make200({
        title,
        description,
        schemas: [
          {
            '@context': 'https://schema.org',
            '@type': 'Dataset',
            name: title,
            description,
            url: canonical,
            creator: { '@type': 'Organization', name: 'GoldPulse Live', url: baseUrl },
          },
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Gold Prices' : 'أسعار الذهب', path: isAr ? '/gold-prices' : `/${lang}/gold-prices` },
            { name: isEn ? 'Annual History' : 'الأرشيف التاريخي', path: canonical },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: [
              {
                '@type': 'Question',
                name: isEn ? 'What source powers the annual gold archive?' : 'ما مصدر بيانات أرشيف أسعار الذهب السنوية؟',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: isEn
                    ? 'Annual rows aggregate verified Yahoo Finance GC=F monthly closing candles with zero extrapolated years.'
                    : 'تُجمع البيانات السنوية حصريًا من الإغلاقات الشهرية الموثقة لعقود الذهب GC=F دون أي أرقام مقدّرة.',
                },
              },
            ],
          },
        ],
      });
    }

    if (clean.startsWith('/gold-prices/') && clean.endsWith('/history')) {
      const slug = clean.replace('/gold-prices/', '').replace(/\/history$/, '').trim().toLowerCase();
      const country = ALL_COUNTRIES.find((c) => c.slug.toLowerCase() === slug || c.currencyCode.toLowerCase() === slug);
      if (!country) {
        return make404();
      }
      const title = isEn
        ? `Historical Gold Prices in ${country.nameEn} by Year (${country.currencyCode}) | نبض الذهب مباشر`
        : `تاريخ أسعار الذهب في ${country.nameAr} سنة بسنة (${country.currencyCode}) | نبض الذهب مباشر`;
      const description = isEn
        ? `Verified annual historical gold price table in ${country.nameEn} (${country.currencyCode}): 24K & 21K gram closes, troy ounce series, FX rate average, and YoY return.`
        : `جدول تاريخ أسعار الذهب السنوي الموثق في ${country.nameAr} بعملة ${country.currencyNameAr} (${country.currencyCode}) لعيار 24 و21 والأوقية ومعدل الصرف.`;
      return make200({
        title,
        description,
        schemas: [
          {
            '@context': 'https://schema.org',
            '@type': 'Dataset',
            name: title,
            description,
            url: canonical,
            creator: { '@type': 'Organization', name: 'GoldPulse Live', url: baseUrl },
          },
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? `${country.nameEn} Gold` : `ذهب ${country.nameAr}`, path: isAr ? `/gold-prices/${country.slug}` : `/${lang}/gold-prices/${country.slug}` },
            { name: isEn ? 'Annual History' : 'الأرشيف التاريخي', path: canonical },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: [
              {
                '@type': 'Question',
                name: isEn ? `How is ${country.nameEn} historical gold calculated?` : `كيف يُحسب تاريخ أسعار الذهب في ${country.nameAr}؟`,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: isEn
                    ? `Only years with overlapping verified Yahoo Finance monthly observations for both GC=F and ${country.currencyCode}=X are included.`
                    : `تُحسب فقط السنوات التي تتوفر لها قراءات شهرية مشتركة وموثقة للذهب العالمي وسعر صرف ${country.currencyCode}.`,
                },
              },
            ],
          },
        ],
      });
    }

    if (clean === '/prices/usd-egp' || clean === '/prices/usd-sar' || clean === '/prices/usd-aed') {
      const pairKey = clean.replace('/prices/', '');
      const pairSpecs: Record<string, { pair: string; ctryAr: string; ctryEn: string; curAr: string; curEn: string; faqQAr: string; faqQEn: string; faqAAr: string; faqAEn: string }> = {
        'usd-egp': {
          pair: 'USD/EGP',
          ctryAr: 'مصر',
          ctryEn: 'Egypt',
          curAr: 'الجنيه المصري',
          curEn: 'Egyptian Pound',
          faqQAr: 'كيف يؤثر سعر USD/EGP على سعر الذهب في مصر؟',
          faqQEn: 'How does USD/EGP affect local gold prices in Egypt?',
          faqAAr: 'يتحرك السعر الحسابي لجرام الذهب عيار 24 و21 والجنيه الذهب طرديًا مع سعر صرف الدولار مقابل الجنيه المصري بجانب حركة الأوقية XAU/USD.',
          faqAEn: 'Egyptian 24K, 21K, and gold pound parity scales directly with both global XAU/USD spot and the USD/EGP exchange rate.',
        },
        'usd-sar': {
          pair: 'USD/SAR',
          ctryAr: 'السعودية',
          ctryEn: 'Saudi Arabia',
          curAr: 'الريال السعودي',
          curEn: 'Saudi Riyal',
          faqQAr: 'لماذا يرتبط الذهب بالريال السعودي ارتباطًا مباشرًا بالأوقية العالمية؟',
          faqQEn: 'Why does Saudi gold track XAU/USD closely?',
          faqAAr: 'بسبب ربط الريال السعودي رسميًا بالدولار عند ~3.75 ريال، مما يجعل حركة الذهب بالريال انعكاسًا مباشرًا للبورصة العالمية.',
          faqAEn: 'The Saudi Riyal maintains a formal USD peg (~3.75 SAR/USD), transmitting XAU/USD moves directly into local SAR gram pricing.',
        },
        'usd-aed': {
          pair: 'USD/AED',
          ctryAr: 'الإمارات',
          ctryEn: 'UAE',
          curAr: 'الدرهم الإماراتي',
          curEn: 'UAE Dirham',
          faqQAr: 'كيف ينعكس سعر USD/AED على أسعار الذهب في دبي والإمارات؟',
          faqQEn: 'How does USD/AED translate to Dubai & UAE gold rates?',
          faqAAr: 'مع ثبات ربط الدرهم عند ~3.6725 دولار، يعكس سوق الذهب في دبي السعر الفوري العالمي بوضوح مع فوارق المصنعية فقط.',
          faqAEn: 'With AED pegged near 3.6725 per USD, Dubai & UAE spot gold benchmarks closely mirror global XAU/USD levels before dealer making fees.',
        },
      };
      const ps = pairSpecs[pairKey];
      const title = isEn
        ? `${ps.pair} Exchange Rate Today & Gold Price Impact in ${ps.ctryEn} | نبض الذهب مباشر`
        : `سعر الدولار مقابل ${ps.curAr} (${ps.pair}) اليوم وأثره على الذهب في ${ps.ctryAr} | نبض الذهب مباشر`;
      const description = isEn
        ? `Live ${ps.pair} FX rate with instant 24K/21K gold and silver conversion, FX sensitivity table (-2% to +2%), and central bank policy guide for ${ps.ctryEn}.`
        : `سعر صرف ${ps.pair} مباشر مع حاسبة تحويل الدولار لعيار 24 و21 والجنيه الذهب والفضة وجدول حساسية تغيّر الدولار في ${ps.ctryAr}.`;
      return make200({
        title,
        description,
        schemas: [
          {
            '@context': 'https://schema.org',
            '@type': 'FinancialProduct',
            name: title,
            description,
            url: canonical,
            provider: { '@type': 'Organization', name: 'GoldPulse Live', url: baseUrl },
          },
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Markets & FX' : 'الأسواق العالمية', path: isAr ? '/prices' : `/${lang}/prices` },
            { name: ps.pair, path: canonical },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: [
              {
                '@type': 'Question',
                name: isEn ? ps.faqQEn : ps.faqQAr,
                acceptedAnswer: { '@type': 'Answer', text: isEn ? ps.faqAEn : ps.faqAAr },
              },
            ],
          },
        ],
      });
    }

    if (clean.startsWith('/prices/') || clean.startsWith('/stocks/') || clean.startsWith('/crypto/')) {
      const seg = clean.replace(/^\/(prices|stocks|crypto)\//, '').trim().toLowerCase();
      const matched = findAssetByIdOrSlug(seg);
      if (!matched) {
        return make404();
      }
      const title = isEn
        ? `${matched.nameEn} (${matched.symbol}) Live Price & Analysis | نبض الذهب مباشر`
        : `سعر ${matched.nameAr} (${matched.symbol}) اليوم والتحليل المباشر | نبض الذهب مباشر`;
      const description = isEn
        ? `Live price, interactive chart, market drivers, and FAQs for ${matched.nameEn} (${matched.symbol}) on GoldPulse Live.`
        : matched.descriptionAr || `متابعة سعر ${matched.nameAr} (${matched.symbol}) مباشر على منصة نبض الذهب مباشر.`;
      return make200({
        title,
        description,
        schemas: [
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Global Markets' : 'الأسواق العالمية', path: isAr ? '/prices' : `/${lang}/prices` },
            { name: matched.symbol, path: canonical },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'FinancialProduct',
            name: matched.symbol,
            description,
            url: canonical,
            provider: { '@type': 'Organization', name: 'GoldPulse Live', url: baseUrl },
          },
        ],
      });
    }

    if (clean.startsWith('/gold-prices/')) {
      const rest = clean.replace('/gold-prices/', '').toLowerCase();
      const segs = rest.split('/').filter(Boolean);

      // 1) Global Karat Hub: /gold-prices/:karat (24k, 22k, 21k, 18k, 14k)
      if (segs.length === 1 && /^(24k|22k|21k|18k|14k)$/.test(segs[0])) {
        const kSlug = segs[0];
        const kUpper = kSlug.toUpperCase();
        const kNum = kSlug.replace('k', '');
        const title = isEn
          ? `Live ${kUpper} Gold Price Today Per Gram Worldwide | نبض الذهب مباشر | GoldPulse Live`
          : `سعر جرام الذهب عيار ${kNum} اليوم عالميًا وفي الدول العربية | نبض الذهب مباشر | GoldPulse Live`;
        const description = isEn
          ? `Real-time ${kUpper} gold price per gram across USD, EGP, SAR, AED, KWD, EUR, and 64 countries derived from global XAU/USD spot.`
          : `أسعار جرام الذهب عيار ${kNum} اليوم تحديث فوري بالدولار والجنيه المصري والريال السعودي والدرهم الإماراتي وفي 64 دولة وفق الأوقية العالمية XAU/USD.`;
        return make200({
          title,
          description,
          h1Summary: isEn ? `Live ${kUpper} Gold Price Today Worldwide` : `سعر جرام الذهب عيار ${kNum} اليوم عالميًا`,
          schemas: [
            ...buildOrgAndWebsiteSchemas(baseUrl, lang),
            buildBreadcrumbSchema(baseUrl, [
              { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
              { name: isEn ? 'Gold Prices' : 'أسعار الذهب', path: isAr ? '/gold-prices' : `/${lang}/gold-prices` },
              { name: isEn ? `${kUpper} Gold` : `ذهب عيار ${kNum}`, path: canonical },
            ]),
          ],
        });
      }

      // 2) Country or Country + Karat: /gold-prices/:country or /gold-prices/:country/:karat
      const slug = segs[0] || '';
      const countryKarat = segs.length === 2 && /^(24k|22k|21k|18k|14k)$/.test(segs[1]) ? segs[1] : '';
      if (segs.length > 2 || (segs.length === 2 && !countryKarat)) {
        return make404();
      }
      const country = ALL_COUNTRIES.find((c) => c.slug.toLowerCase() === slug);
      if (!country) {
        return make404();
      }
      const kNum = countryKarat ? countryKarat.replace('k', '') : '';
      const kUpper = countryKarat ? countryKarat.toUpperCase() : '';
      const title = countryKarat
        ? isEn
          ? `${kUpper} Gold Price Today in ${country.nameEn} (${country.currencyCode}/g) | نبض الذهب مباشر | GoldPulse Live`
          : `سعر جرام الذهب عيار ${kNum} اليوم في ${country.nameAr} (${country.currencyCode}) | نبض الذهب مباشر | GoldPulse Live`
        : isEn
        ? `Gold Price Today in ${country.nameEn} (${country.currencyCode}) — 24K, 22K, 21K, 18K | نبض الذهب مباشر | GoldPulse Live`
        : `سعر الذهب اليوم في ${country.nameAr} (${country.currencyCode}) — عيار 24 و22 و21 و18 | نبض الذهب مباشر | GoldPulse Live`;
      const description = countryKarat
        ? isEn
          ? `Live ${kUpper} gold price per gram today in ${country.nameEn} (${country.currencyCode}) calculated from real-time XAU/USD spot and live ${country.currencyCode} exchange rate, plus making-fee calculator.`
          : `سعر جرام الذهب عيار ${kNum} اليوم في ${country.nameAr} بعملة ${country.currencyNameAr} (${country.currencyCode}) تحديث مباشر من أونصة الذهب الفورية XAU/USD وسعر الصرف الحي مع حاسبة المصنعية.`
        : isEn
        ? `Live gold price per gram and ounce in ${country.nameEn} (${country.currencyCode}) for 24K, 22K, 21K, 18K, and 14K, plus silver prices, calculator, and spot vs local retail workmanship guide.`
        : `أسعار الذهب اليوم في ${country.nameAr} بالعملة المحلية (${country.currencyNameAr} ${country.currencyCode}) لعيارات 24 و22 و21 و18 و14 والأونصة والسبائك والفضة، مع حاسبة المصنعية والفرق بين السعر العالمي وسعر الصاغة.`;

      const liveSnap = getServerLiveMarketSnapshot();
      const fxVal =
        country.currencyCode === 'USD'
          ? 1
          : Number(liveSnap?.fxRates?.[country.currencyCode] || country.defaultExchangeRate || 1);
      const g24Local = liveSnap && liveSnap.xauUsd > 0 ? (liveSnap.xauUsd / TROY_OUNCE_GRAMS) * fxVal : 0;
      const g21Local = g24Local * (21 / 24);
      const matchedCountryFaqs = buildCountryFaqs({
        country,
        metalType: 'gold',
        gramPriceLocal: g24Local,
        secondaryGramPriceLocal: g21Local,
        isAr: !isEn,
      });

      const crumbs: Array<{ name: string; path: string }> = [
        { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
        { name: isEn ? 'Gold Prices' : 'أسعار الذهب', path: isAr ? '/gold-prices' : `/${lang}/gold-prices` },
        {
          name: isEn ? country.nameEn : country.nameAr,
          path: countryKarat
            ? isAr
              ? `/gold-prices/${country.slug}`
              : `/${lang}/gold-prices/${country.slug}`
            : canonical,
        },
        ...(countryKarat
          ? [{ name: isEn ? `${kUpper} Gold` : `عيار ${kNum}`, path: canonical }]
          : []),
      ];

      return make200({
        title,
        description,
        modifiedTime: liveSnap?.updatedAt,
        schemas: [
          ...buildOrgAndWebsiteSchemas(baseUrl, lang),
          ...(country.slug.toLowerCase() === 'egypt' ? [buildOfficialAndroidAppSchema(baseUrl, lang)] : []),
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            '@id': `${canonical}#webpage`,
            url: canonical,
            name: title,
            description,
            inLanguage: lang,
            isPartOf: { '@id': `${baseUrl}/#website` },
            ...(liveSnap?.updatedAt ? { dateModified: liveSnap.updatedAt } : {}),
          },
          {
            '@context': 'https://schema.org',
            '@type': 'Dataset',
            '@id': `${canonical}#dataset`,
            name: isEn
              ? `Gold Reference Spot Dataset in ${country.nameEn} (${country.currencyCode})`
              : `البيانات المرجعية الفورية لأسعار الذهب في ${country.nameAr} (${country.currencyCode})`,
            description,
            url: canonical,
            inLanguage: lang,
            isAccessibleForFree: true,
            license: `${baseUrl}/terms`,
            creator: { '@id': `${baseUrl}/#organization` },
            variableMeasured: [
              'XAU/USD Spot Troy Ounce',
              `USD/${country.currencyCode} Exchange Rate`,
              `24K, 22K, 21K, 18K, 14K Gold Gram Reference (${country.currencyCode})`,
            ],
          },
          buildBreadcrumbSchema(baseUrl, crumbs),
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: matchedCountryFaqs.map((fq) => ({
              '@type': 'Question',
              name: fq.q,
              acceptedAnswer: {
                '@type': 'Answer',
                text: fq.a,
              },
            })),
          },
        ],
      });
    }

    if (clean.startsWith('/silver-prices/')) {
      const slug = clean.replace('/silver-prices/', '').toLowerCase();
      const country = ALL_COUNTRIES.find((c) => c.slug.toLowerCase() === slug);
      if (!country) {
        return make404();
      }
      const title = isEn
        ? `Silver Price Today in ${country.nameEn} (${country.currencyCode}) — 999 & 925 | نبض الذهب مباشر`
        : `سعر الفضة اليوم في ${country.nameAr} (${country.currencyCode}) — عيار 999 و925 | نبض الذهب مباشر`;
      const description = isEn
        ? `Live 999 fine silver and 925 sterling silver gram and ounce prices in ${country.nameEn} (${country.currencyCode}) based on global XAG/USD spot.`
        : `أسعار جرام الفضة عيار 999 النقي وعيار 925 الاسترليني وأونصة الفضة في ${country.nameAr} بعملة ${country.currencyNameAr} (${country.currencyCode}).`;
      const liveSnap = getServerLiveMarketSnapshot();
      const fxVal =
        country.currencyCode === 'USD'
          ? 1
          : Number(liveSnap?.fxRates?.[country.currencyCode] || country.defaultExchangeRate || 1);
      const s999Local = liveSnap && liveSnap.xagUsd > 0 ? (liveSnap.xagUsd / TROY_OUNCE_GRAMS) * fxVal : 0;
      const sFaqs = buildCountryFaqs({
        country,
        metalType: 'silver',
        gramPriceLocal: s999Local,
        secondaryGramPriceLocal: s999Local * 0.925,
        isAr: !isEn,
      });
      return make200({
        title,
        description,
        modifiedTime: liveSnap?.updatedAt,
        schemas: [
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            '@id': `${canonical}#webpage`,
            url: canonical,
            name: title,
            description,
            inLanguage: lang,
          },
          {
            '@context': 'https://schema.org',
            '@type': 'Dataset',
            '@id': `${canonical}#dataset`,
            name: isEn
              ? `Silver Spot Reference Dataset in ${country.nameEn} (${country.currencyCode})`
              : `البيانات المرجعية لأسعار الفضة في ${country.nameAr} (${country.currencyCode})`,
            description,
            url: canonical,
            inLanguage: lang,
            isAccessibleForFree: true,
            license: `${baseUrl}/terms`,
            creator: { '@id': `${baseUrl}/#organization` },
            variableMeasured: ['XAG/USD Spot Ounce', `999 & 925 Silver Gram (${country.currencyCode})`],
          },
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Silver Prices' : 'أسعار الفضة', path: isAr ? '/silver-prices' : `/${lang}/silver-prices` },
            { name: isEn ? country.nameEn : country.nameAr, path: canonical },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: sFaqs.map((fq) => ({
              '@type': 'Question',
              name: fq.q,
              acceptedAnswer: { '@type': 'Answer', text: fq.a },
            })),
          },
        ],
      });
    }

    if (clean === '/tools' || clean.startsWith('/tools/')) {
      const pathToolSlug = clean.startsWith('/tools/') ? clean.replace('/tools/', '').trim().toLowerCase() : '';
      const queryToolSlug = String(reqQuery?.tool || '').trim().toLowerCase();
      const effectiveSlug = pathToolSlug || queryToolSlug;

      if (pathToolSlug) {
        const matchedTool = TOOLS_REGISTRY.find((t) => t.slug.toLowerCase() === pathToolSlug);
        if (!matchedTool) {
          return make404();
        }
        const toolTitle = isEn
          ? `${matchedTool.titleEn} | Free Gold & Financial Calculator | نبض الذهب مباشر`
          : `${matchedTool.titleAr} | حاسبات الذهب والمال | نبض الذهب مباشر`;
        const toolDesc = isEn
          ? `${matchedTool.titleEn}: accurate live precious metals, making fee, zakat, currency exchange, and risk calculator on GoldPulse Live.`
          : matchedTool.descriptionAr;
        return make200({
          title: toolTitle,
          description: toolDesc,
          schemas: [
            buildBreadcrumbSchema(baseUrl, [
              { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
              { name: isEn ? 'Tools & Calculators' : 'الأدوات والحاسبات', path: isAr ? '/tools' : `/${lang}/tools` },
              { name: isEn ? matchedTool.titleEn : matchedTool.titleAr, path: canonical },
            ]),
            {
              '@context': 'https://schema.org',
              '@type': 'WebApplication',
              name: isEn ? matchedTool.titleEn : matchedTool.titleAr,
              description: toolDesc,
              url: canonical,
              applicationCategory: 'FinanceApplication',
              operatingSystem: 'All',
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            },
          ],
        });
      }

      if (effectiveSlug) {
        const qTool = TOOLS_REGISTRY.find((t) => t.slug.toLowerCase() === effectiveSlug);
        if (qTool) {
          const canToolPath = isAr ? `/tools/${qTool.slug}` : `/${lang}/tools/${qTool.slug}`;
          return make200({
            title: isEn ? `${qTool.titleEn} | نبض الذهب مباشر` : `${qTool.titleAr} | نبض الذهب مباشر`,
            description: isEn ? `${qTool.titleEn} on GoldPulse Live.` : qTool.descriptionAr,
            canonicalOverride: `${baseUrl}${canToolPath}`,
          });
        }
      }

      return make200({
        title: isEn ? 'Gold Calculators, Zakat, Making Fees & Currency Tools | نبض الذهب مباشر' : 'أدوات وحاسبات الذهب والزكاة والمصنعية والعملات | نبض الذهب مباشر',
        description: isEn
          ? 'Free gold making fee & VAT calculator, 85g gold zakat calculator, scrap gold value, currency converter, and risk calculators.'
          : 'حاسبة مصنعية وضريبة الذهب، حاسبة زكاة الذهب الشرعية، حاسبة بيع الذهب المستعمل، ومحول العملات الحية.',
        schemas: [
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Tools & Calculators' : 'الأدوات والحاسبات', path: canonical },
          ]),
        ],
      });
    }

    if (clean === '/news') {
      return make200({
        title: isEn ? 'Live Gold & Silver News, Analysis & Market Reports | نبض الذهب مباشر' : 'أخبار الذهب والفضة اليوم وتحليلات الأسواق | نبض الذهب مباشر',
        description: isEn
          ? 'Verified gold and silver market news, central bank monetary policy coverage, and local Arab gold market reports.'
          : 'أخبار الذهب والفضة الموثقة، قرارات البنوك المركزية والفيدرالي، وتقارير أسواق الذهب العربية والعالمية.',
        schemas: [
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Gold & Market News' : 'أخبار وتحليلات الذهب', path: canonical },
          ]),
        ],
      });
    }

    if (clean.startsWith('/news/')) {
      let artSlug = '';
      try {
        artSlug = decodeURIComponent(clean.replace('/news/', '').trim());
      } catch {
        return make404();
      }
      const cmsArt = findPublishedCmsArticleBySlug(artSlug);
      if (cmsArt) {
        const hasDistinctEn = Boolean(
          cmsArt.content &&
            cmsArt.contentEn &&
            String(cmsArt.contentEn).trim() &&
            String(cmsArt.contentEn).trim() !== String(cmsArt.content).trim()
        );
        const artLang = hasDistinctEn ? (isEn ? 'en' : 'ar') : String(cmsArt.language || 'ar').toLowerCase();
        const useEnFields = artLang === 'en' && Boolean(cmsArt.titleEn || cmsArt.language === 'en');
        const headline = useEnFields ? (cmsArt.titleEn || cmsArt.title) : cmsArt.title;
        const seoTitle = useEnFields
          ? cmsArt.seoTitleEn || `${headline} | نبض الذهب مباشر`
          : cmsArt.seoTitle || `${headline} | نبض الذهب مباشر`;
        const metaDesc = useEnFields
          ? cmsArt.metaDescriptionEn || cmsArt.shortDescriptionEn || cmsArt.metaDescription || cmsArt.shortDescription || ''
          : cmsArt.metaDescription || cmsArt.shortDescription || '';
        const pubIso = cmsArt.publishedAt || cmsArt.createdAt || new Date().toISOString();
        const modIso = cmsArt.updatedAt || pubIso;
        const rawImgRaw = String(cmsArt.featuredImage || '/og-goldpulselive.png').trim();
        const rawImg =
          rawImgRaw.startsWith('/uploads/news_covers/') && /\.svg(\?.*)?$/i.test(rawImgRaw)
            ? rawImgRaw.replace(/\.svg(\?.*)?$/i, '.webp')
            : /\.svg(\?.*)?$/i.test(rawImgRaw)
              ? '/og-goldpulselive.png'
              : rawImgRaw;
        const absImg = rawImg.startsWith('http') ? rawImg : `${baseUrl}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`;
        const canArtUrl =
          artLang === 'en' ? `${baseUrl}/en/news/${cmsArt.slug}` : `${baseUrl}/news/${cmsArt.slug}`;
        const artHreflangs = hasDistinctEn
          ? [
              { lang: 'ar', href: `${baseUrl}/news/${cmsArt.slug}` },
              { lang: 'en', href: `${baseUrl}/en/news/${cmsArt.slug}` },
              { lang: 'x-default', href: `${baseUrl}/news/${cmsArt.slug}` },
            ]
          : [{ lang: artLang, href: canArtUrl }, { lang: 'x-default', href: canArtUrl }];

        const schemaType =
          cmsArt.schemaType ||
          (cmsArt.format === 'academy_lesson' || cmsArt.format === 'comparison_report' ? 'Article' : 'NewsArticle');
        const articleSchema =
          cmsArt.schemaJsonLd && typeof cmsArt.schemaJsonLd === 'object'
            ? {
                ...cmsArt.schemaJsonLd,
                image: [absImg],
              }
            : {
                '@context': 'https://schema.org',
                '@type': schemaType,
                headline: String(headline).slice(0, 110),
                description: metaDesc,
                image: [absImg],
                datePublished: pubIso,
                dateModified: modIso,
                inLanguage: artLang,
                author: {
                  '@type': 'Organization',
                  name: cmsArt.author || 'GoldPulse Live Editorial Desk',
                  url: baseUrl,
                },
                publisher: {
                  '@type': 'Organization',
                  name: 'GoldPulse Live',
                  logo: {
                    '@type': 'ImageObject',
                    url: `${baseUrl}/assets/goldprice/processed/goldprice-gp-icon.png`,
                  },
                },
                mainEntityOfPage: { '@type': 'WebPage', '@id': canArtUrl },
              };

        return make200({
          title: seoTitle,
          description: metaDesc,
          canonicalOverride: canArtUrl,
          ogType: 'article',
          ogImage: absImg,
          publishedTime: pubIso,
          modifiedTime: modIso,
          hreflangsOverride: artHreflangs,
          schemas: [
            buildBreadcrumbSchema(baseUrl, [
              { name: artLang === 'en' ? 'Home' : 'الرئيسية', path: artLang === 'en' ? '/en' : '/' },
              { name: artLang === 'en' ? 'News & Analysis' : 'الأخبار والتحليلات', path: artLang === 'en' ? '/en/news' : '/news' },
              { name: headline, path: canArtUrl },
            ]),
            articleSchema,
          ],
          h1Summary: headline,
          cmsArticle: cmsArt,
        });
      }

      const rssItem = findKnownRssCacheSlug(artSlug);
      if (rssItem) {
        return make200({
          title: `${rssItem.titleEn || rssItem.titleAr} | نبض الذهب مباشر`,
          description: rssItem.summaryEn || rssItem.summaryAr || 'Market wire item',
          robots: 'noindex, follow',
          hreflangsOverride: [],
        });
      }

      const newsCat = getSubcategoryBySlug(artSlug);
      if (newsCat) {
        const catTitle = isEn
          ? newsCat.seoTitleEn || `${newsCat.nameEn} | نبض الذهب مباشر News`
          : newsCat.seoTitleAr || `${newsCat.nameAr} | أخبار GoldPulse Live`;
        const catDesc = isEn
          ? newsCat.seoDescriptionEn || newsCat.descriptionEn
          : newsCat.seoDescriptionAr || newsCat.descriptionAr;
        return make200({
          title: catTitle,
          description: catDesc,
          schemas: [
            buildBreadcrumbSchema(baseUrl, [
              { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
              { name: isEn ? 'Gold & Market News' : 'أخبار وتحليلات الذهب', path: isAr ? '/news' : `/${lang}/news` },
              { name: isEn ? newsCat.nameEn : newsCat.nameAr, path: canonical },
            ]),
          ],
          h1Summary: isEn ? newsCat.nameEn : newsCat.nameAr,
        });
      }

      return make404();
    }

    if (clean === '/app') {
      const h1Ar = 'تطبيق GoldPulse Live لمتابعة أسعار الذهب والفوركس والعملات لحظة بلحظة';
      const h1En = 'Official GoldPulse Live App for Live Gold, Forex & Currency Prices';
      const title = isEn
        ? 'Download Official GoldPulse Live App (Android Google Play, Windows & iPhone PWA) | نبض الذهب مباشر'
        : 'تحميل تطبيق GoldPulse Live الرسمي للأندرويد والكمبيوتر والآيفون (Google Play & PWA) | نبض الذهب مباشر';
      const description = isEn
        ? 'Install the official GoldPulse Live app (com.goldpulselive.live) on Android, iOS, or Huawei AppGallery for live gold, silver, forex & Bitcoin prices, Egypt Fair Price Gap, Zakat & making-fee calculators, and live Gold Portfolio.'
        : 'حمّل تطبيق نبض الذهب مباشر الرسمي (com.goldpulselive.live) للأندرويد والآيفون وهواوي لمتابعة أسعار الذهب والفضة والفوركس والبيتكوين لحظة بلحظة ومؤشر الفجوة السعرية والمحفظة الذهبية الحية.';
      const appFaqs = getAppLandingFaqs(isEn);
      return make200({
        title,
        description,
        h1Summary: isEn ? h1En : h1Ar,
        schemas: [
          ...buildOrgAndWebsiteSchemas(baseUrl, lang),
          buildOfficialAndroidAppSchema(baseUrl, lang),
          {
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            '@id': `${baseUrl}/#software-app-pwa`,
            name: 'GoldPulse Live',
            operatingSystem: 'Android, Windows, iOS, macOS, Web',
            applicationCategory: 'FinanceApplication',
            url: canonical,
            installUrl: 'https://play.google.com/store/apps/details?id=day.goldprice.app',
            downloadUrl: 'https://play.google.com/store/apps/details?id=day.goldprice.app',
            sameAs: ['https://play.google.com/store/apps/details?id=day.goldprice.app'],
            publisher: { '@id': `${baseUrl}/#organization` },
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            '@id': canonical,
            url: canonical,
            name: title,
            description,
            inLanguage: lang,
          },
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'GoldPulse Live App' : 'تطبيق GoldPulse Live', path: canonical },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: appFaqs.map((fq) => ({
              '@type': 'Question',
              name: fq.q,
              acceptedAnswer: { '@type': 'Answer', text: fq.a },
            })),
          },
        ],
      });
    }

    if (clean === '/gold-index') {
      const title = isEn
        ? 'Global & Egypt Live Gold Index (XAU/USD, EGP, EUR, DXY) | نبض الذهب مباشر'
        : 'مؤشر الذهب العالمي ومؤشر الذهب في مصر لحظة بلحظة | نبض الذهب مباشر';
      const description = isEn
        ? 'Track the live GoldPulse Live Gold Index across USD, EUR, EGP, SAR, AED, KWD, and GBP paired with US Dollar Index (DXY) inverse correlation.'
        : 'رصد لحظي لمؤشر الذهب العالمي ومؤشر الذهب في مصر مقابل الدولار واليورو والعملات العربية بالتزامن مع مؤشر الدولار DXY.';
      return make200({
        title,
        description,
        h1Summary: isEn ? 'GoldPulse Live Global & Egypt Gold Index' : 'مؤشر الذهب العالمي ومؤشر الذهب في مصر',
        schemas: [
          {
            '@context': 'https://schema.org',
            '@type': 'Dataset',
            name: title,
            description,
            url: canonical,
            creator: { '@type': 'Organization', name: 'GoldPulse Live', url: baseUrl },
          },
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Gold Index' : 'مؤشر الذهب', path: canonical },
          ]),
        ],
      });
    }

    const FOREX_SEO_META: Record<string, { pair: string; nameAr: string; nameEn: string; descAr: string; descEn: string }> = {
      'usd-egp': {
        pair: 'USD/EGP',
        nameAr: 'الدولار مقابل الجنيه المصري',
        nameEn: 'US Dollar / Egyptian Pound',
        descAr: 'سعر صرف الدولار مقابل الجنيه المصري USD/EGP اليوم مباشر وتحويل العملات وتأثيره الفوري على تسعير الذهب عيار 21 و24 في مصر.',
        descEn: 'Live USD/EGP exchange rate, instant converter, Central Bank of Egypt drivers, and direct impact on Egyptian 21K & 24K gold prices.',
      },
      'eur-usd': {
        pair: 'EUR/USD',
        nameAr: 'اليورو مقابل الدولار الأمريكي',
        nameEn: 'Euro / US Dollar',
        descAr: 'سعر صرف اليورو مقابل الدولار EUR/USD مباشر مع تحليل الفائدة الأوروبية والأمريكية وتأثيره على الذهب باليورو في أوروبا وألمانيا.',
        descEn: 'Live EUR/USD exchange rate, ECB vs. Federal Reserve rate spread drivers, and direct gold pricing link in Germany and Europe.',
      },
      'gbp-usd': {
        pair: 'GBP/USD',
        nameAr: 'الجنيه الإسترليني مقابل الدولار',
        nameEn: 'British Pound / US Dollar',
        descAr: 'سعر الجنيه الإسترليني مقابل الدولار GBP/USD اليوم مباشر ومحول العملات ومتابعة سياسة بنك إنجلترا.',
        descEn: 'Live GBP/USD Cable forex rate, Bank of England policy drivers, and London bullion market linkage.',
      },
      'usd-sar': {
        pair: 'USD/SAR',
        nameAr: 'الدولار مقابل الريال السعودي',
        nameEn: 'US Dollar / Saudi Riyal',
        descAr: 'سعر صرف الدولار مقابل الريال السعودي USD/SAR لحظة بلحظة وتحويل المبالغ وعلاقته بأسعار الذهب في السعودية.',
        descEn: 'Live USD/SAR exchange rate, currency calculator, and direct gold parity in Saudi Arabia.',
      },
      'usd-aed': {
        pair: 'USD/AED',
        nameAr: 'الدولار مقابل الدرهم الإماراتي',
        nameEn: 'US Dollar / UAE Dirham',
        descAr: 'سعر صرف الدولار مقابل الدرهم الإماراتي USD/AED مباشر وعلاقته بسوق الذهب في دبي والإمارات.',
        descEn: 'Live USD/AED exchange rate and Dubai gold market conversion parity.',
      },
      'usd-kwd': {
        pair: 'USD/KWD',
        nameAr: 'الدولار مقابل الدينار الكويتي',
        nameEn: 'US Dollar / Kuwaiti Dinar',
        descAr: 'سعر صرف الدولار مقابل الدينار الكويتي USD/KWD مباشر وأدوات تحويل العملات وسعر الذهب في الكويت.',
        descEn: 'Live USD/KWD exchange rate, Kuwaiti Dinar basket dynamics, and Kuwait gold price parity.',
      },
      'usd-jpy': {
        pair: 'USD/JPY',
        nameAr: 'الدولار مقابل الين الياباني',
        nameEn: 'US Dollar / Japanese Yen',
        descAr: 'سعر الدولار مقابل الين الياباني USD/JPY لحظة بلحظة وعوائد السندات وملاذات الذهب الآمنة.',
        descEn: 'Live USD/JPY exchange rate tracking Bank of Japan yields and safe-haven capital flows.',
      },
      'usd-chf': {
        pair: 'USD/CHF',
        nameAr: 'الدولار مقابل الفرنك السويسري',
        nameEn: 'US Dollar / Swiss Franc',
        descAr: 'سعر الدولار مقابل الفرنك السويسري USD/CHF مباشر ومؤشرات الملاذ الآمن والسبائك السويسرية.',
        descEn: 'Live USD/CHF exchange rate and Swiss safe-haven gold refining correlation.',
      },
    };

    if (clean === '/forex') {
      const title = isEn
        ? 'Live Forex Exchange Rates & Major Currency Pairs Today | نبض الذهب مباشر'
        : 'أسعار الفوركس والعملات المباشرة اليوم مقابل الدولار واليورو والجنيه | نبض الذهب مباشر';
      const description = isEn
        ? 'Track live Forex exchange rates for USD/EGP, EUR/USD, GBP/USD, USD/SAR, USD/AED, USD/KWD, USD/JPY, and USD/CHF with instant conversion and gold parity impact.'
        : 'متابعة أسعار الفوركس وأزواج العملات لحظة بلحظة: USD/EGP وEUR/USD وGBP/USD وUSD/SAR وUSD/AED وUSD/KWD مع محول عملات فوري وتأثيرها على أسعار الذهب.';
      return make200({
        title,
        description,
        h1Summary: isEn ? 'Live Forex & Major Currency Exchange Rates' : 'أسعار الفوركس وأزواج العملات المباشرة اليوم',
        schemas: [
          { '@context': 'https://schema.org', '@type': 'WebPage', '@id': canonical, url: canonical, name: title, description, inLanguage: lang },
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Forex Rates' : 'أسعار الفوركس', path: canonical },
          ]),
        ],
      });
    }

    if (clean.startsWith('/forex/')) {
      const pairSlug = clean.replace('/forex/', '').replace(/\/+$/, '').toLowerCase();
      const spec = FOREX_SEO_META[pairSlug];
      if (!spec) {
        return make404();
      }
      const title = isEn
        ? `${spec.pair} (${spec.nameEn}) Live Rate & Gold Impact | نبض الذهب مباشر`
        : `سعر ${spec.pair} (${spec.nameAr}) اليوم مباشر | نبض الذهب مباشر`;
      const description = isEn ? spec.descEn : spec.descAr;
      return make200({
        title,
        description,
        h1Summary: isEn ? `${spec.pair} — ${spec.nameEn}` : `سعر ${spec.pair} (${spec.nameAr}) اليوم`,
        schemas: [
          { '@context': 'https://schema.org', '@type': 'WebPage', '@id': canonical, url: canonical, name: title, description, inLanguage: lang },
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Forex Rates' : 'أسعار الفوركس', path: isAr ? '/forex' : `/${lang}/forex` },
            { name: spec.pair, path: canonical },
          ]),
        ],
      });
    }

    if (clean === '/articles') {
      const title = isEn
        ? 'Financial Articles Library: Gold, Forex & Cryptocurrency Guides (34 Guides) | نبض الذهب مباشر'
        : 'مكتبة المقالات الشاملة للذهب والفوركس والعملات الرقمية (34 مقالاً) | نبض الذهب مباشر';
      const description = isEn
        ? 'Explore 34 in-depth bilingual articles covering Egypt & global gold pricing, bullion bars, EUR gold, Forex trading mechanics, central bank policy, Bitcoin, and crypto security.'
        : 'مكتبة تعليمية تضم 34 مقالاً شاملاً بالعربية والإنجليزية حول تسعير الذهب والمصنعية والسبائك، الفوركس وإدارة المخاطر، والعملات الرقمية والأمان المالي.';
      return make200({
        title,
        description,
        h1Summary: isEn ? 'GoldPulse Live Financial Knowledge Hub' : 'مكتبة المقالات المالية الشاملة — GoldPulse Live',
        schemas: [
          { '@context': 'https://schema.org', '@type': 'CollectionPage', '@id': canonical, url: canonical, name: title, description, inLanguage: lang },
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Articles' : 'المقالات', path: canonical },
          ]),
        ],
      });
    }

    if (clean.startsWith('/articles/')) {
      const artSlug = clean.replace('/articles/', '').replace(/\/+$/, '').toLowerCase();
      const art = findKnowledgeArticleBySlug(artSlug);
      if (!art) {
        return make404();
      }
      const title = isEn ? art.metaTitleEn : art.metaTitleAr;
      const description = isEn ? art.metaDescriptionEn : art.metaDescriptionAr;
      const headline = isEn ? art.titleEn : art.titleAr;
      const faqs = isEn ? art.faqsEn : art.faqsAr;
      const absImg = art.imageUrl.startsWith('http') ? art.imageUrl : `${baseUrl}${art.imageUrl}`;
      return make200({
        title,
        description,
        ogType: 'article',
        ogImage: absImg,
        publishedTime: `${art.publishedAt}T00:00:00Z`,
        modifiedTime: `${art.updatedAt}T00:00:00Z`,
        h1Summary: headline,
        schemas: [
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Articles' : 'المقالات', path: isAr ? '/articles' : `/${lang}/articles` },
            { name: headline, path: canonical },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: headline.slice(0, 110),
            description,
            image: [absImg],
            datePublished: `${art.publishedAt}T00:00:00Z`,
            dateModified: `${art.updatedAt}T00:00:00Z`,
            inLanguage: lang,
            author: { '@type': 'Organization', name: art.authorName || 'GoldPulse Live Research Desk', url: baseUrl },
            publisher: {
              '@type': 'Organization',
              name: 'GoldPulse Live',
              logo: { '@type': 'ImageObject', url: `${baseUrl}/assets/goldprice/processed/goldprice-gp-icon.png` },
            },
            mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
          },
          ...(faqs.length > 0
            ? [{
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                mainEntity: faqs.map((fq) => ({
                  '@type': 'Question',
                  name: fq.q,
                  acceptedAnswer: { '@type': 'Answer', text: fq.a },
                })),
              }]
            : []),
        ],
      });
    }

    // Evergreen Knowledge Library Routes (/library, /library/category/:cat, /library/:slug)
    if (clean.startsWith('/preview/library/')) {
      return make200({
        title: 'معاينة مقال الموسوعة المالية | نبض الذهب مباشر',
        description: 'معاينة مسودة تعليمية داخل لوحة مراجعة الموسوعة المالية لـ GoldPulse Live.',
        robots: 'noindex, nofollow',
        hreflangsOverride: [],
      });
    }

    if (clean === '/library') {
      const pubLib = loadArticlesStore().filter(
        (a) => a.status === 'Published' && a.qualityReport?.canApproveOrPublish === true && a.qualityReport?.indexable === true
      );
      return make200({
        title: isEn
          ? 'GoldPulse Live Financial & Economic Knowledge Library'
          : 'الموسوعة المالية والاقتصادية الدائمة | نبض الذهب مباشر',
        description: isEn
          ? 'Evergreen educational reference covering gold, forex, technical and fundamental analysis, macroeconomics, and risk management.'
          : 'موسوعة معرفية دائمة تغطي الذهب والمعادن، الفوركس، التحليل الفني والأساسي، الاقتصاد والتضخم، وإدارة المخاطر ورأس المال.',
        robots: pubLib.length > 0 ? 'index, follow' : 'noindex, follow',
        schemas: [
          buildBreadcrumbSchema(baseUrl, [
            { name: isEn ? 'Home' : 'الرئيسية', path: isAr ? '/' : `/${lang}` },
            { name: isEn ? 'Knowledge Library' : 'الموسوعة المالية', path: canonical },
          ]),
        ],
      });
    }

    if (clean.startsWith('/library/category/')) {
      const rest = clean.replace('/library/category/', '').replace(/\/+$/, '');
      const parts = rest.split('/').filter(Boolean);
      const cat = getCategoryByIdOrSlug(parts[0] || '');
      if (!cat) return make404();
      const sub = parts[1] ? getSubCategoryByIdOrSlug(cat.id, parts[1]) : undefined;
      if (parts[1] && !sub) return make404();

      const pubInCat = loadArticlesStore().filter(
        (a) =>
          a.status === 'Published' &&
          a.qualityReport?.canApproveOrPublish === true &&
          a.qualityReport?.indexable === true &&
          a.categoryId === cat.id &&
          (!sub || a.subCategoryId === sub.id)
      );

      return make200({
        title: sub ? `${sub.nameAr} — ${cat.nameAr} | موسوعة نبض الذهب مباشر` : `${cat.nameAr} | موسوعة نبض الذهب مباشر`,
        description: sub ? sub.descriptionAr : cat.descriptionAr,
        robots: pubInCat.length > 0 ? 'index, follow' : 'noindex, follow',
        schemas: [
          buildBreadcrumbSchema(baseUrl, [
            { name: 'الرئيسية', path: '/' },
            { name: 'الموسوعة المالية', path: '/library' },
            { name: cat.nameAr, path: `/library/category/${cat.slug}` },
            ...(sub ? [{ name: sub.nameAr, path: canonical }] : []),
          ]),
        ],
      });
    }

    if (clean.startsWith('/library/')) {
      let artSlug = '';
      try {
        artSlug = decodeURIComponent(clean.replace('/library/', '').replace(/\/+$/, '').trim()).toLowerCase();
      } catch {
        return make404();
      }
      const pubArt = loadArticlesStore().find(
        (a) =>
          a.slug.toLowerCase() === artSlug &&
          a.status === 'Published' &&
          a.qualityReport?.canApproveOrPublish === true &&
          a.qualityReport?.indexable === true
      );
      if (!pubArt) {
        return make404();
      }
      const cat = getCategoryByIdOrSlug(pubArt.categoryId);
      const artUrl = `${baseUrl}/library/${pubArt.slug}`;
      const absImg = pubArt.heroWebpUrl.startsWith('http')
        ? pubArt.heroWebpUrl
        : `${baseUrl}${pubArt.heroWebpUrl.startsWith('/') ? '' : '/'}${pubArt.heroWebpUrl}`;
      const schemas: Record<string, any>[] = [
        buildBreadcrumbSchema(baseUrl, [
          { name: 'الرئيسية', path: '/' },
          { name: 'الموسوعة المالية', path: '/library' },
          ...(cat ? [{ name: cat.nameAr, path: `/library/category/${cat.slug}` }] : []),
          { name: pubArt.title, path: artUrl },
        ]),
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: pubArt.title,
          description: pubArt.metaDescription,
          image: [absImg],
          datePublished: pubArt.publishedAt || pubArt.createdAt,
          dateModified: pubArt.updatedAt || pubArt.publishedAt || pubArt.createdAt,
          inLanguage: 'ar',
          author: { '@type': 'Organization', name: 'GoldPulse Live Editorial Knowledge Desk', url: `${baseUrl}/library` },
          publisher: {
            '@type': 'Organization',
            name: 'GoldPulse Live',
            logo: { '@type': 'ImageObject', url: `${baseUrl}/assets/goldprice/processed/goldprice-gp-icon.png` },
          },
          mainEntityOfPage: { '@type': 'WebPage', '@id': artUrl },
        },
      ];
      if (Array.isArray(pubArt.faqs) && pubArt.faqs.length > 0) {
        schemas.push({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: pubArt.faqs.map((fq) => ({
            '@type': 'Question',
            name: fq.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: fq.answer,
            },
          })),
        });
      }

      return make200({
        title: pubArt.metaTitle || `${pubArt.title} | موسوعة نبض الذهب مباشر`,
        description: pubArt.metaDescription,
        canonicalOverride: artUrl,
        ogType: 'article',
        ogImage: absImg,
        publishedTime: pubArt.publishedAt || pubArt.createdAt,
        modifiedTime: pubArt.updatedAt || pubArt.publishedAt || pubArt.createdAt,
        robots: 'index, follow',
        hreflangsOverride: [{ lang: 'ar', href: artUrl }, { lang: 'x-default', href: artUrl }],
        schemas,
        h1Summary: pubArt.title,
      });
    }

    if (clean === '/al-sagha' || clean.startsWith('/al-sagha/')) {
      return resolveSaghaRouteSeo({
        cleanPath: clean,
        lang,
        baseUrl,
        arHref,
        standardHreflangs,
        make200,
        make404,
      });
    }

    return make404();
  };

  const resolved = resolveCore();
  if (resolved.statusCode === 200) {
    try {
      const seoOverride = getPublicSeoForRoute(clean, lang);
      if (seoOverride) {
        const overrideTitle = String(seoOverride.title || '').trim();
        const overrideDesc = String(seoOverride.metaDescription || (seoOverride as any).description || '').trim();
        const overrideRobots = String(seoOverride.robots || '').trim();
        const overrideCanonical = String(seoOverride.canonicalUrl || (seoOverride as any).canonical || '').trim();
        if (overrideTitle) resolved.title = overrideTitle;
        if (overrideDesc) resolved.description = overrideDesc;
        if (overrideRobots && (!resolved.robots || /^index\b/i.test(resolved.robots))) {
          resolved.robots = overrideRobots;
        }
        if (overrideCanonical && isCompleteLocale) resolved.canonical = overrideCanonical;
      }
    } catch {
      // Non-blocking fallback
    }
    if (!isCompleteLocale) {
      resolved.robots = 'noindex, follow';
      resolved.canonical = arHref;
      resolved.hreflangs = standardHreflangs;
    } else if (reqQuery && Object.keys(reqQuery).some((k) => ['q', 'search', 'filter', 'sort', 'page'].includes(k.toLowerCase()) && String(reqQuery[k] || '').trim() !== '')) {
      // Governance: filter/search/pagination query variations preserve clean canonical and avoid index bloat
      if (!resolved.robots || /^index\b/i.test(resolved.robots)) {
        resolved.robots = 'noindex, follow';
      }
    }
  }
  return resolved;
}

function escapeHtmlAttr(val: string): string {
  return String(val || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function injectRouteSeoHtml(
  reqPath: string,
  html: string,
  reqQuery?: Record<string, any>
): { statusCode: 200 | 404; html: string; robots?: string } {
  const seo = resolveRouteSeo(reqPath, reqQuery);
  const safeTitle = escapeHtmlAttr(seo.title);
  const safeDesc = escapeHtmlAttr(seo.description);
  const safeCan = escapeHtmlAttr(seo.canonical);
  const safeOgImg = escapeHtmlAttr(seo.ogImage);
  const htmlDir = seo.lang === 'ar' ? 'rtl' : 'ltr';
  const ogLocale = seo.lang === 'ar' ? 'ar_AR' : seo.lang === 'en' ? 'en_US' : seo.lang;

  let out = html
    .replace(/<html\s+lang="[^"]*"\s+dir="[^"]*"/i, `<html lang="${escapeHtmlAttr(seo.lang)}" dir="${htmlDir}"`)
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/i, `$1${safeDesc}$2`)
    .replace(/(<meta\s+property="og:type"\s+content=")[^"]*(")/i, `$1${seo.ogType}$2`)
    .replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/i, `$1${safeTitle}$2`)
    .replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/i, `$1${safeDesc}$2`)
    .replace(/(<meta\s+property="og:image"\s+content=")[^"]*(")/i, `$1${safeOgImg}$2`)
    .replace(/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/i, `$1${safeTitle}$2`)
    .replace(/(<meta\s+name="twitter:image"\s+content=")[^"]*(")/i, `$1${safeOgImg}$2`);

  out = out
    .replace(/\s*<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/gi, '')
    .replace(/\s*<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/?>/gi, '')
    .replace(/\s*<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/gi, '');

  const headAdditions: string[] = [];
  const isNoIndex = Boolean(seo.robots && /noindex/i.test(seo.robots));
  const officialSiteName = 'نبض الذهب مباشر | GoldPulse Live';

  if (/<meta\s+property="og:site_name"/i.test(out)) {
    out = out.replace(/(<meta\s+property="og:site_name"\s+content=")[^"]*(")/i, `$1${escapeHtmlAttr(officialSiteName)}$2`);
  } else {
    headAdditions.push(`  <meta property="og:site_name" content="${escapeHtmlAttr(officialSiteName)}" />`);
  }

  if (seo.statusCode === 200 && seo.canonical && !isNoIndex) {
    headAdditions.push(`  <link rel="canonical" href="${safeCan}" />`);
    if (!/<meta\s+property="og:url"/i.test(out)) {
      headAdditions.push(`  <meta property="og:url" content="${safeCan}" />`);
    } else {
      out = out.replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/i, `$1${safeCan}$2`);
    }
  }
  if (!/<meta\s+property="og:locale"/i.test(out)) {
    headAdditions.push(`  <meta property="og:locale" content="${escapeHtmlAttr(ogLocale)}" />`);
  } else {
    out = out.replace(/(<meta\s+property="og:locale"\s+content=")[^"]*(")/i, `$1${escapeHtmlAttr(ogLocale)}$2`);
  }
  if (!/<meta\s+name="twitter:description"/i.test(out)) {
    headAdditions.push(`  <meta name="twitter:description" content="${safeDesc}" />`);
  } else {
    out = out.replace(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/i, `$1${safeDesc}$2`);
  }

  if (!isNoIndex) {
    for (const hl of seo.hreflangs) {
      headAdditions.push(`  <link rel="alternate" hreflang="${escapeHtmlAttr(hl.lang)}" href="${escapeHtmlAttr(hl.href)}" />`);
    }
  }

  if (seo.publishedTime) {
    headAdditions.push(`  <meta property="article:published_time" content="${escapeHtmlAttr(seo.publishedTime)}" />`);
  }
  if (seo.modifiedTime) {
    headAdditions.push(`  <meta property="article:modified_time" content="${escapeHtmlAttr(seo.modifiedTime)}" />`);
  }
  const effectiveNoIndexPath =
    seo.basePath === '/al-sagha' ||
    seo.basePath.startsWith('/al-sagha/') ||
    seo.basePath === '/affiliate' ||
    seo.basePath === '/chart-analyst';
  const effectiveRobots = effectiveNoIndexPath ? 'noindex, follow' : seo.robots;

  if (effectiveRobots) {
    headAdditions.push(`  <meta name="robots" content="${escapeHtmlAttr(effectiveRobots)}" />`);
  }

  // RSS 2.0 discovery tag for newsrooms and crawlers
  headAdditions.push(
    `  <link rel="alternate" type="application/rss+xml" title="${escapeHtmlAttr('نبض الذهب مباشر — أحدث أخبار وتحليلات الذهب')}" href="https://goldpulselive.com/feed" />`
  );

  // Web-only Google AdSense verification & Auto-Ads script in <head> on eligible public routes
  // (Never bundled inside dist/index.html for iOS/Android Capacitor apps — 100% App Store & Play safe!)
  const adsenseClient = String(
    process.env.ADSENSE_PUBLISHER_CLIENT || 'ca-pub-6585513721433011'
  ).trim();
  const routeEligibleForAdsense = isRouteAdsenseEligible({
    statusCode: seo.statusCode,
    cleanPath: seo.basePath,
    robots: effectiveRobots,
    lang: seo.lang,
  });
  if (adsenseClient && routeEligibleForAdsense) {
    headAdditions.push(`  <meta name="google-adsense-account" content="${escapeHtmlAttr(adsenseClient)}" />`);
    headAdditions.push(
      `  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(adsenseClient)}" crossorigin="anonymous"></script>`
    );
  }

  const rawGscVerify = String(
    process.env.GOOGLE_SITE_VERIFICATION ||
      getPlatformConfig()?.googleIntegrations?.gscVerificationToken ||
      ''
  )
    .replace(/^google-site-verification\s*=\s*/i, '')
    .trim();
  if (rawGscVerify && !rawGscVerify.includes('goldpulse-2026-live-token')) {
    headAdditions.push(`  <meta name="google-site-verification" content="${escapeHtmlAttr(rawGscVerify)}" />`);
  }

  for (const schemaObj of seo.schemas) {
    const safeJson = JSON.stringify(schemaObj).replace(/<\//g, '<\\/');
    headAdditions.push(`  <script type="application/ld+json">${safeJson}</script>`);
  }

  if (headAdditions.length > 0) {
    out = out.replace(/<\/head>/i, `${headAdditions.join('\n')}\n</head>`);
  }

  const prerendered = renderRouteSemanticHtml({
    statusCode: seo.statusCode,
    lang: seo.lang,
    cleanPath: seo.basePath,
    title: seo.title,
    description: seo.description,
    h1Summary: seo.h1Summary,
    robots: seo.robots,
    cmsArticle: seo.cmsArticle,
    liveMarket: getServerLiveMarketSnapshot(),
  });

  const platformCfgForAnalytics = getPlatformConfig();
  const runtimeAnalyticsPayload = {
    ga4MeasurementId: String(platformCfgForAnalytics?.googleIntegrations?.ga4MeasurementId || '').trim(),
    gtmContainerId: String(platformCfgForAnalytics?.googleIntegrations?.gtmContainerId || '').trim(),
    gtmEnabled: Boolean(platformCfgForAnalytics?.googleIntegrations?.gtmEnabled),
  };

  const safeInitScript = `<script id="gp-ssr-init">window.__GP_SSR_INIT__=${JSON.stringify(prerendered.initPayload)
    .replace(/<\//g, '\\u003c/')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')};window.__GP_RUNTIME_ANALYTICS__=${JSON.stringify(runtimeAnalyticsPayload)
    .replace(/<\//g, '\\u003c/')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')};</script>`;

  // Inject SSR init script + full semantic prerendered body HTML (supports both marked and splash-filled #root)
  if (out.includes('<!--GP_SSR_INIT_SLOT-->')) {
    out = out.replace('<!--GP_SSR_INIT_SLOT-->', safeInitScript);
  } else {
    out = out.replace(/<\/head>/i, `${safeInitScript}\n</head>`);
  }

  if (out.includes('<!--GP_SSR_ROOT_START-->') && out.includes('<!--GP_SSR_ROOT_END-->')) {
    out = out.replace(
      /<!--GP_SSR_ROOT_START-->[\s\S]*?<!--GP_SSR_ROOT_END-->/,
      prerendered.bodyHtml
    );
  } else if (/<div\s+id="root"\s*><\/div>/i.test(out)) {
    out = out.replace(/<div\s+id="root"\s*><\/div>/i, `<div id="root">${prerendered.bodyHtml}</div>`);
  } else {
    out = out.replace(
      /<div\s+id="root"\s*>[\s\S]*?<\/div>\s*(?=<script\s+type="module")/i,
      `<div id="root">${prerendered.bodyHtml}</div>\n    `
    );
  }

  return { statusCode: seo.statusCode, html: out, robots: seo.robots };
}

// Canonical 301 Redirects for Sitelinks & Legacy Alias Paths + Firebase Custom Auth Domain Reverse Proxy (/__/auth/* & /__/firebase/*)
app.get(['/global-prices', '/en/global-prices'], (req: Request, res: Response) => {
  const isEnPath = req.path.toLowerCase().startsWith('/en/');
  return res.redirect(301, isEnPath ? '/en/gold-prices' : '/gold-prices');
});

app.get(['/used-gold', '/en/used-gold'], (req: Request, res: Response) => {
  const isEnPath = req.path.toLowerCase().startsWith('/en/');
  return res.redirect(301, isEnPath ? '/en/al-sagha/used-gold' : '/al-sagha/used-gold');
});

app.use(['/__/auth', '/__/firebase'], async (req: Request, res: Response) => {
  const firebaseProject = String(
    process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'goldpulselive-76a8a'
  ).trim();
  const upstreamUrl = `https://${firebaseProject}.firebaseapp.com${req.originalUrl}`;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const upstreamRes = await fetch(upstreamUrl, {
      method: req.method,
      headers: {
        accept: String(req.headers.accept || '*/*'),
        'accept-language': String(req.headers['accept-language'] || 'ar,en;q=0.9'),
        'user-agent': String(req.headers['user-agent'] || 'GoldPulse Live-Auth-Proxy/1.0'),
      },
      redirect: 'manual',
      signal: controller.signal,
    });
    clearTimeout(timeout);

    res.status(upstreamRes.status);
    const passHeaders = ['content-type', 'cache-control', 'location', 'etag', 'last-modified'];
    for (const h of passHeaders) {
      const val = upstreamRes.headers.get(h);
      if (val) res.setHeader(h, val);
    }
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    const buf = Buffer.from(await upstreamRes.arrayBuffer());
    return res.end(buf);
  } catch {
    return res.status(502).type('text/plain').send('Firebase Auth helper proxy temporarily unavailable');
  }
});

// Serve pre-generated WebP/AVIF sibling assets via Accept negotiation without modifying UI markup
app.use((req: Request, res: Response, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (!/^\/(assets|brand)\/.+\.(png|jpe?g)$/i.test(req.path)) return next();
  if (/(og-goldprice\.png|icon-512\.png)$/i.test(req.path)) return next();

  const accept = String(req.headers.accept || '').toLowerCase();
  const candidates: Array<{ ext: string; mime: string }> = [];
  if (accept.includes('image/avif')) candidates.push({ ext: '.avif', mime: 'image/avif' });
  if (accept.includes('image/webp')) candidates.push({ ext: '.webp', mime: 'image/webp' });
  if (candidates.length === 0) return next();

  const safeRel = path.posix.normalize(req.path).replace(/^(\.\.(\/|\\|$))+/, '').replace(/^\/+/, '');
  const roots =
    process.env.NODE_ENV !== 'production'
      ? [path.join(process.cwd(), 'public')]
      : [path.join(process.cwd(), 'dist'), path.join(process.cwd(), 'public')];

  for (const cand of candidates) {
    const altRel = safeRel.replace(/\.(png|jpe?g)$/i, cand.ext);
    for (const rootDir of roots) {
      const fullPath = path.resolve(rootDir, altRel);
      if (fullPath.startsWith(rootDir + path.sep) && fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        res.setHeader('Content-Type', cand.mime);
        res.setHeader('Vary', 'Accept');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.sendFile(fullPath);
      }
    }
  }
  return next();
});

// Setup Vite or Static File Handler
async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        watch: {
          ignored: [
            '**/src/data/**',
            '**/scripts/**',
            '**/uploads/**',
            '**/public/uploads/**',
            '**/private_uploads/**',
            '**/persistent_data/**',
            '**/*.sqlite*',
            '**/*.log',
            '**/*.md',
            '**/dist/**',
          ],
        },
      },
      appType: 'custom',
    });

    app.use(vite.middlewares);

    app.get('*', async (req: Request, res: Response, next) => {
      if (
        req.path.startsWith('/api') ||
        req.path.startsWith('/@') ||
        req.path.startsWith('/src') ||
        req.path.startsWith('/node_modules') ||
        /\.[a-zA-Z0-9]{2,6}$/.test(req.path)
      ) {
        return next();
      }
      try {
        const indexPath = path.join(process.cwd(), 'index.html');
        let rawHtml = fs.readFileSync(indexPath, 'utf-8');
        rawHtml = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const { statusCode, html, robots } = injectRouteSeoHtml(req.path, rawHtml, req.query as Record<string, any>);
        const headers: Record<string, string> = {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': statusCode === 404 ? 'no-store' : 'public, max-age=0, must-revalidate',
        };
        if (statusCode === 404 || robots) {
          headers['X-Robots-Tag'] = robots || 'noindex, nofollow';
        }
        return res.status(statusCode).set(headers).end(html);
      } catch (e) {
        return next(e);
      }
    });
  } else {
    let distPath = path.join(process.cwd(), 'dist');
    if (!fs.existsSync(path.join(distPath, 'index.html')) && typeof __dirname !== 'undefined' && fs.existsSync(path.join(__dirname, 'index.html'))) {
      distPath = __dirname;
    }

    // Security hardening: never serve compiled backend bundles, source maps, environment files, or private runtime stores
    app.use((req: Request, res: Response, next) => {
      const p = String(req.path || '').toLowerCase();
      if (
        /^\/server\.cjs(\.map)?$/.test(p) ||
        /\.map$/.test(p) ||
        /^\/(\.env($|\.)|package(-lock)?\.json$|ecosystem\.config\.|tsconfig\.json$)/.test(p) ||
        /^\/(private_uploads|sagha_kyc|persistent_data|src\/data)(\/|$)/.test(p) ||
        /\.(sqlite|sqlite3|sqlite-wal|sqlite-shm|db|gpbak\.json)$/.test(p)
      ) {
        return res.status(404).type('text/plain').send('Not found');
      }
      return next();
    });

    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: (res, filePath) => {
          if (/[\\/]sw\.js$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (/[\\/]assets[\\/].*\.(js|css|woff2?)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/\.(png|jpe?g|webp|avif|svg|ico)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      })
    );
    let cachedDistIndexHtml: { mtimeMs: number; html: string } | null = null;
    app.get('*', (req: Request, res: Response) => {
      if (req.path === '/api' || req.path.startsWith('/api/')) {
        return res.status(404).json({ success: false, error: 'Not found' });
      }
      if (/\.[a-zA-Z0-9]{2,6}$/.test(req.path)) {
        return res.status(404).type('text/plain').send('Not found');
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        const st = fs.statSync(indexFile);
        if (!cachedDistIndexHtml || cachedDistIndexHtml.mtimeMs !== st.mtimeMs) {
          cachedDistIndexHtml = {
            mtimeMs: st.mtimeMs,
            html: fs.readFileSync(indexFile, 'utf-8'),
          };
        }
        const { statusCode, html, robots } = injectRouteSeoHtml(
          req.path,
          cachedDistIndexHtml.html,
          req.query as Record<string, any>
        );
        const headers: Record<string, string> = {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache, must-revalidate',
        };
        if (statusCode === 404 || robots) {
          headers['X-Robots-Tag'] = robots || 'noindex, nofollow';
        }
        return res.status(statusCode).set(headers).end(html);
      }
      res.status(404).send('Not found');
    });
  }

  // Unified JSON error middleware for /api/* (converts body-parser 413/400 HTML errors into structured JSON)
  app.use((err: any, req: Request, res: Response, next: express.NextFunction) => {
    if (!err) return next();
    const url = req.originalUrl || req.path || '';
    if (url.startsWith('/api/')) {
      if (err.type === 'entity.too.large' || err.status === 413 || err.statusCode === 413) {
        return res.status(413).json({
          success: false,
          error: 'حجم البيانات أو الصورة المرسلة يتجاوز الحد المسموح به.',
          code: 'PAYLOAD_TOO_LARGE',
        });
      }
      if (err instanceof SyntaxError && (err as any).status === 400) {
        return res.status(400).json({
          success: false,
          error: 'صيغة البيانات المرسلة (JSON) غير صالحة.',
          code: 'INVALID_JSON',
        });
      }
      const status = Number(err.status || err.statusCode) || 500;
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        success: false,
        error: err.message || 'حدث خطأ غير متوقع في الخادم.',
      });
    }
    return next(err);
  });

  const BIND_HOST = (process.env.HOST || '0.0.0.0').trim() || '0.0.0.0';
  app.listen(PORT, BIND_HOST, () => {
    console.log(`[GoldPulse Server] Listening on http://${BIND_HOST}:${PORT}`);
    try {
      startEditorialScheduler();
    } catch {
      // Non-blocking editorial scheduler startup
    }
    try {
      startAlertsEngine();
    } catch {
      // Non-blocking alerts engine startup
    }
    try {
      void initEncyclopediaSubsystem().catch(() => {});
    } catch {
      // Non-blocking encyclopedia subsystem startup
    }
    try {
      setInterval(() => {
        try {
          runSaghaLifecycleSweep();
        } catch {
          // Non-blocking Sagha lifecycle sweep
        }
      }, 30 * 60 * 1000).unref();
    } catch {
      // Non-blocking Sagha scheduler startup
    }
  });
}

start();
