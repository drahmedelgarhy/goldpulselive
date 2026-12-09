import fs from 'fs';
import path from 'path';
import { Router, type Request, type Response } from 'express';
import type {
  AdminModuleId,
  AdminRoleName,
  CmsArticleStatus,
  DailyPublishingBucket,
  EditorialFormat,
  PermissionAction,
  VersionDomain,
} from './types';
import {
  ALL_ADMIN_MODULES,
  ALL_ADMIN_ROLES,
  ALL_PERMISSION_ACTIONS,
  RbacPolicyError,
  getRolePermissionsMatrix,
  hasPermission,
  requirePermission,
  requireSuperAdmin,
  updateRolePermissions,
} from './rbacMiddleware';
import {
  getSearchConsoleIntegrationReport,
  resolveGa4IntegrationStatus,
  redactGoogleSecrets,
  submitSitemapToGsc,
} from './googleSearchConsoleService';
import {
  getPlatformAnalyticsOverview,
  recordPlatformAnalyticsEvent,
  type AnalyticsDateRange,
} from '../analytics/platformAnalyticsStore';
import {
  createAdminArticleAnalyticsRouter,
  createPublicArticleAnalyticsRouter,
} from '../analytics/articleAnalyticsRouter';
import { runSeoIntelligenceAudit } from './seoIntelligenceService';
import { loadArticlesStore } from '../encyclopedia/batchAndStoreEngine';
import { getSeoKeywordsStats } from '../encyclopedia/seoKeywordsEngine';
import { getAggregatePortfolioStats } from '../portfolioRouter';
import { adminEncyclopediaRouter } from '../encyclopedia/encyclopediaRouter';
import { getAuthDiagnosticsSummary } from '../authDiagnosticsLogger';
import {
  appendAuditLog,
  diffVersionSnapshots,
  getAuditLogs,
  getVersionSnapshotById,
  listVersionSnapshots,
  verifyRollbackConflict,
} from './auditAndVersioning';
import {
  ALLOWED_PLATFORM_ROUTES,
  bulkActionCmsArticles,
  createCmsArticle,
  deleteCmsArticle,
  deleteMediaAsset,
  deleteSeoOverride,
  getDesignTokensState,
  getMaskedSecretsStatus,
  getNavigationConfig,
  getPageBuilderPage,
  getPageBuilderPages,
  getPlatformConfig,
  getAiAssistantFlagState,
  setAiAssistantEnabledFlag,
  getPublicCmsArticles,
  getPublicDesignTokens,
  getPublicPageSections,
  getPublicRuntimeConfig,
  getPublicSeoForRoute,
  getPublicTranslations,
  getSeoOverrides,
  getUnusedMedia,
  getCmsArticleById,
  listCmsArticles,
  listMediaAssets,
  listTranslations,
  publishDesignTokens,
  registerMediaAsset,
  replaceMediaAsset,
  restoreDesignVersion,
  restoreDomainFromSnapshot,
  saveDesignDraft,
  saveNavigationConfig,
  savePageBuilderPage,
  savePlatformConfig,
  saveSeoOverride,
  scanAssetUsage,
  updateCmsArticle,
  updateMediaAsset,
  updateTranslationStatus,
  upsertTranslationEntry,
  validateApprovedPalette,
  validateNavDestination,
} from './cmsAndConfigStore';
import {
  createEncryptedBackup,
  executeBackupRestore,
  listBackups,
  previewBackupRestore,
} from './backupCenter';
import {
  ALL_LOCAL_AI_TASKS,
  assignModelToTask,
  getLocalAiStatus,
  inspectHostHardware,
  runLocalEditorialModel,
  updateLocalAiRuntimeConfig,
  type LocalAiTaskKey,
} from './localAiManager';
import {
  EDITORIAL_FORMATS_11,
  composeAndQueueCandidate,
  deleteSource,
  evaluateArticleQualityGate,
  getDiscoveryCandidates,
  getSources,
  runNewsDiscoveryScan,
  toggleSource,
  updateCandidateStatus,
  upsertSource,
} from './automatedNewsroom';
import {
  generateDailyGoldReports,
  getGoldPublisherConfig,
  updateGoldPublisherConfig,
} from './goldPricePublisher';
import {
  getSchedulerHistory,
  getSchedulerJobs,
  processDueScheduledCmsArticles,
  recoverDueJobsOnBoot,
  togglePauseJob,
  triggerSchedulerJobNow,
  upsertSchedulerJob,
} from './editorialScheduler';
import {
  ALL_PUBLISHING_BUCKETS,
  evaluateTenStageQualityGate,
  getDailyPublishingStatusSummary,
  getDeficitReports,
  getFailedQueueItems,
  getPublishAuditLogs,
  resolvePublishingEnvironmentLock,
  runDailyPublishingCycle,
} from './dailyPublishingEngine';

export async function getAutomatedPublishingDiagnosticsSummary(dateKeyCairo?: string) {
  return getDailyPublishingStatusSummary({ dateKeyCairo });
}

const DATA_DIR = path.join(process.cwd(), 'src', 'data');

function readJsonSafe<T>(fileName: string, fallback: T): T {
  try {
    const full = path.join(DATA_DIR, fileName);
    if (fs.existsSync(full)) {
      return JSON.parse(fs.readFileSync(full, 'utf-8')) as T;
    }
  } catch {
    // Fall back gracefully
  }
  return fallback;
}

function getActorEmail(req: Request): string {
  return String(req.adminActor?.email || req.user?.email || 'admin@goldpulselive.com').toLowerCase();
}

function handleError(res: Response, err: any, defaultStatus = 400) {
  const status = err instanceof RbacPolicyError ? err.statusCode : err?.statusCode || defaultStatus;
  return res.status(status).json({
    success: false,
    error: String(err?.message || 'Unexpected server error'),
  });
}

function buildHonestServerMetrics() {
  const cmsFirst = listCmsArticles({ page: 1, limit: 200 });
  const articles = [...cmsFirst.items];
  for (let p = 2; p <= cmsFirst.totalPages; p++) {
    articles.push(...listCmsArticles({ page: p, limit: 200 }).items);
  }
  const cmsAll = { total: cmsFirst.total, items: articles };
  const sources = getSources();
  const candidates = getDiscoveryCandidates();
  const goldCfg = getGoldPublisherConfig();
  const schedulerJobs = getSchedulerJobs();
  const schedulerHistory = getSchedulerHistory(25);
  const auditLogs = getAuditLogs({ limit: 100 });
  const backups = listBackups();
  const versions = listVersionSnapshots();
  const secretsStatus = getMaskedSecretsStatus();
  const platformCfg = getPlatformConfig();
  const hardware = inspectHostHardware();

  const usersRaw = readJsonSafe<Record<string, any>>('users_store.json', {});
  const usersList = Object.values(usersRaw || {});
  const subsStore = readJsonSafe<{ plans?: any[]; userSubscriptions?: Record<string, any> }>('subscriptions_store.json', {});
  const paymentOrders = readJsonSafe<Record<string, any>>('payment_orders.json', {});
  const signalsRaw = readJsonSafe<any[]>('signals_store.json', []);
  const autoSignalsCfg = readJsonSafe<Record<string, any>>('auto_signals_config.json', {});
  const aiTelemetryRaw = readJsonSafe<any[]>('ai_analyst_telemetry.json', []);
  const newsRssCache = readJsonSafe<{ items?: any[]; updatedAt?: string }>('news_rss_cache.json', {});

  const ga4Status = resolveGa4IntegrationStatus();
  const rawGscVerify = String(process.env.GOOGLE_SITE_VERIFICATION || '').trim();
  const metaVerifyOk = Boolean(
    rawGscVerify && !rawGscVerify.includes('goldpulse-2026-live-token') && !/placeholder|your_/i.test(rawGscVerify)
  );
  const gscSiteSet = Boolean(String(process.env.GSC_SITE_URL || '').trim());
  const gscSaSet = Boolean(String(process.env.GSC_SERVICE_ACCOUNT_JSON || '').trim());
  const gscOverviewStatus =
    !gscSiteSet || !gscSaSet ? 'Awaiting ID' : metaVerifyOk ? 'Connected' : 'Awaiting Ownership';

  return {
    generatedAt: new Date().toISOString(),
    cms: {
      totalArticles: cmsAll.total,
      published: articles.filter((a) => a.status === 'published').length,
      awaitingReview: articles.filter((a) => a.status === 'awaiting_review').length,
      draft: articles.filter((a) => a.status === 'draft').length,
      scheduled: articles.filter((a) => a.status === 'scheduled').length,
      archived: articles.filter((a) => a.status === 'archived').length,
    },
    newsroom: {
      totalSources: sources.length,
      enabledSources: sources.filter((s) => s.enabled).length,
      totalCandidates: candidates.length,
      verifiedCandidates: candidates.filter((c) => c.verificationStatus === 'verified_multi_source').length,
      awaitingReviewCandidates: candidates.filter((c) => c.verificationStatus === 'awaiting_review').length,
      duplicateCandidates: candidates.filter((c) => c.verificationStatus === 'duplicate').length,
      rssCachedCount: Array.isArray(newsRssCache.items) ? newsRssCache.items.length : 0,
      rssUpdatedAt: newsRssCache.updatedAt || null,
    },
    goldPublishing: {
      enabled: goldCfg.enabled,
      publishTimeCairo: goldCfg.publishTimeCairo,
      timezone: goldCfg.timezone,
      targetReportsCount: goldCfg.targetReports.length,
      schedulerJobsCount: schedulerJobs.length,
      activeJobsCount: schedulerJobs.filter((j) => !j.paused).length,
      recentRunsCount: schedulerHistory.length,
    },
    usersAndRevenue: {
      totalUsers: usersList.length,
      activeUsers: usersList.filter((u) => u?.status === 'active').length,
      activeSubscriptions: Object.keys(subsStore.userSubscriptions || {}).length,
      paymentOrdersCount: Object.keys(paymentOrders || {}).length,
    },
    signalsAndAi: {
      totalSignals: Array.isArray(signalsRaw) ? signalsRaw.length : 0,
      autoPublishEnabled: Boolean(autoSignalsCfg.autoPublishEnabled),
      operatingMode: autoSignalsCfg.operatingMode || 'paper',
      emergencyStop: Boolean(autoSignalsCfg.emergencyStop),
      chartAnalystRunsCount: Array.isArray(aiTelemetryRaw) ? aiTelemetryRaw.length : 0,
    },
    governance: {
      auditLogsCount: auditLogs.length,
      versionSnapshotsCount: versions.length,
      backupsCount: backups.length,
      secretsConfiguredCount: secretsStatus.filter((s) => s.configured).length,
      secretsTotalCount: secretsStatus.length,
      maintenanceMode: platformCfg.maintenanceMode.enabled,
    },
    hardware,
    integrations: {
      googleAnalytics4: {
        connected: ga4Status.status === 'Connected',
        status: ga4Status.status,
        measurementId: ga4Status.measurementId,
        measurementIdConfigured: ga4Status.measurementIdConfigured,
        measurementIdSource: ga4Status.measurementIdSource,
        firebaseProjectId: ga4Status.firebaseProjectId,
        dataApiStatus: ga4Status.dataApiStatus,
        pageviews24h: null,
        activeUsersNow: null,
        note: ga4Status.noteAr,
      },
      googleSearchConsole: {
        connected: gscSiteSet && gscSaSet,
        status: gscOverviewStatus,
        impressions7d: null,
        clicks7d: null,
        note:
          gscSiteSet && gscSaSet
            ? 'افتح وحدة #10 إدارة السيو لتشغيل الفحص الحي من Google Search Console API.'
            : 'Google Search Console API بانتظار ضبط GSC_SITE_URL و GSC_SERVICE_ACCOUNT_JSON (لا تُعرض أي أرقام تقديرية).',
      },
    },
  };
}

// ============================================================================
// 1. PUBLIC PLATFORM ROUTER (unauthenticated read-only runtime config & CMS)
// ============================================================================

export const publicPlatformRouter = Router();

// Public, lightweight, privacy-safe first-party telemetry collector (Web + Android App)
publicPlatformRouter.post('/api/analytics/collect', (req: Request, res: Response) => {
  try {
    const out = recordPlatformAnalyticsEvent(req, req.body || {});
    return res.status(202).json({ ok: out.accepted });
  } catch {
    return res.status(202).json({ ok: false });
  }
});

// Public, async, bot-filtered & event_id-deduplicated Article Analytics collector (Web + Android + iOS)
const publicArticleAnalyticsRouter = createPublicArticleAnalyticsRouter();
publicPlatformRouter.use(publicArticleAnalyticsRouter);

// Public Single-Source-of-Truth Remote Feature Flags endpoint for Web & Android Capacitor
// Strictly uncached so Admin ON/OFF changes propagate immediately without stale caches.
publicPlatformRouter.get('/api/public/feature-flags', (_req: Request, res: Response) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
    const aiFlag = getAiAssistantFlagState();
    return res.json({
      success: true,
      aiAssistantEnabled: aiFlag.aiAssistantEnabled,
      featureFlags: {
        aiAssistantEnabled: aiFlag.aiAssistantEnabled,
      },
      updatedAt: aiFlag.updatedAt,
      updatedBy: aiFlag.updatedBy,
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    return handleError(res, err, 500);
  }
});

publicPlatformRouter.get(['/api/platform/runtime-config', '/api/public/runtime-config'], (req: Request, res: Response) => {
  try {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=180');
    const route = typeof req.query.route === 'string' ? req.query.route : '/';
    const lang = typeof req.query.lang === 'string' ? req.query.lang : 'ar';
    return res.json({
      success: true,
      config: getPublicRuntimeConfig(),
      designTokens: getPublicDesignTokens(),
      navigation: getNavigationConfig(),
      seo: getPublicSeoForRoute(route, lang),
    });
  } catch (err) {
    return handleError(res, err, 500);
  }
});

publicPlatformRouter.get('/api/platform/translations/:lang', (req: Request, res: Response) => {
  try {
    const lang = String(req.params.lang || 'ar').trim().toLowerCase();
    return res.json({
      success: true,
      lang,
      translations: getPublicTranslations(lang),
    });
  } catch (err) {
    return handleError(res, err, 500);
  }
});

publicPlatformRouter.get('/api/platform/page-sections/:pageType', (req: Request, res: Response) => {
  try {
    const sections = getPublicPageSections(String(req.params.pageType || 'home'));
    return res.json({ success: true, sections });
  } catch (err) {
    return handleError(res, err, 500);
  }
});

publicPlatformRouter.get('/api/cms/public/articles', (req: Request, res: Response) => {
  try {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=180');
    const lang = req.query.lang === 'en' ? 'en' : req.query.lang === 'ar' ? 'ar' : undefined;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const format = typeof req.query.format === 'string' ? (req.query.format as EditorialFormat) : undefined;
    const limit = req.query.limit ? Number(req.query.limit) : undefined;
    const offset = req.query.offset ? Number(req.query.offset) : undefined;
    const summaryOnly = req.query.summary === '1' || req.query.summary === 'true';

    const rawArticles = getPublicCmsArticles(lang, { category, format, limit, offset });
    const articles = summaryOnly
      ? rawArticles.map((art) => ({
          ...art,
          content: '',
          contentEn: '',
        }))
      : rawArticles;
    return res.json({
      success: true,
      count: articles.length,
      articles,
    });
  } catch (err) {
    return handleError(res, err, 500);
  }
});

publicPlatformRouter.get('/api/cms/public/articles/:slug', (req: Request, res: Response) => {
  try {
    const article = getCmsArticleById(String(req.params.slug || ''));
    if (!article || article.status !== 'published') {
      return res.status(404).json({ success: false, error: 'Article not found' });
    }
    if (article.scheduledAt && new Date(article.scheduledAt).getTime() > Date.now()) {
      return res.status(404).json({ success: false, error: 'Article not yet published' });
    }
    return res.json({ success: true, article });
  } catch (err) {
    return handleError(res, err, 500);
  }
});

// ============================================================================
// 2. MASTER ADMIN CONTROL CENTER ROUTER (strict RBAC + audit on all endpoints)
// ============================================================================

const adminRoutes = Router();

// Identity & current actor permissions
adminRoutes.get('/my-permissions', requirePermission('overview', 'view'), (req: Request, res: Response) => {
  const actor = req.adminActor!;
  const matrix = getRolePermissionsMatrix();
  const rolePermissions = matrix[actor.role] || {};
  const accessibleModules = ALL_ADMIN_MODULES.filter(
    (mod) => Array.isArray(rolePermissions[mod]) && rolePermissions[mod].length > 0
  );

  return res.json({
    success: true,
    actor,
    role: actor.role,
    permissions: rolePermissions,
    accessibleModules,
    allRoles: ALL_ADMIN_ROLES,
    allModules: ALL_ADMIN_MODULES,
    allActions: ALL_PERMISSION_ACTIONS,
  });
});

// Safe authentication diagnostics summary (Admin / System Config view, zero secrets/passwords)
adminRoutes.get('/auth-diagnostics', requirePermission('system_config', 'view'), (_req: Request, res: Response) => {
  return res.json({
    success: true,
    ...getAuthDiagnosticsSummary(100),
  });
});

// Overview & Honest Telemetry
adminRoutes.get('/overview', requirePermission('overview', 'view'), async (_req: Request, res: Response) => {
  try {
    const [metrics, localAi] = await Promise.all([
      Promise.resolve(buildHonestServerMetrics()),
      getLocalAiStatus(),
    ]);
    return res.json({
      success: true,
      ...metrics,
      localAi: {
        ollamaOnline: localAi.ollamaOnline,
        llamaCppOnline: localAi.llamaCppOnline,
        installedModelsCount: localAi.installedModels.length,
        allowPaidApis: false,
      },
    });
  } catch (err) {
    return handleError(res, err, 500);
  }
});

adminRoutes.post('/system/telemetry-overview', requirePermission('overview', 'view'), async (_req: Request, res: Response) => {
  try {
    const [metrics, localAi] = await Promise.all([
      Promise.resolve(buildHonestServerMetrics()),
      getLocalAiStatus(),
    ]);
    return res.json({
      success: true,
      ...metrics,
      localAi,
    });
  } catch (err) {
    return handleError(res, err, 500);
  }
});

adminRoutes.get('/analytics/summary', requirePermission('analytics', 'view'), (_req: Request, res: Response) => {
  return res.json({
    success: true,
    ...buildHonestServerMetrics(),
  });
});

// Roles & Permissions RBAC Matrix
adminRoutes.get('/roles/matrix', requirePermission('roles_permissions', 'view'), (_req: Request, res: Response) => {
  return res.json({
    success: true,
    roles: ALL_ADMIN_ROLES,
    modules: ALL_ADMIN_MODULES,
    actions: ALL_PERMISSION_ACTIONS,
    matrix: getRolePermissionsMatrix(),
  });
});

adminRoutes.put(
  '/roles/permissions',
  requirePermission('roles_permissions', 'configure', { requireConfirmHeader: true }),
  (req: Request, res: Response) => {
    try {
      const actorEmail = getActorEmail(req);
      const body = req.body || {};
      const role = body.role as AdminRoleName;

      if (!role) {
        return res.status(400).json({ success: false, error: 'role is required' });
      }

      if (body.module && Array.isArray(body.actions)) {
        const result = updateRolePermissions(
          role,
          body.module as AdminModuleId,
          body.actions as PermissionAction[],
          actorEmail
        );
        return res.json(result);
      }

      if (body.permissions && typeof body.permissions === 'object') {
        let lastResult: any = null;
        for (const [mod, actions] of Object.entries(body.permissions)) {
          if (Array.isArray(actions)) {
            lastResult = updateRolePermissions(
              role,
              mod as AdminModuleId,
              actions as PermissionAction[],
              actorEmail
            );
          }
        }
        return res.json(lastResult || { success: true, matrix: getRolePermissionsMatrix() });
      }

      return res.status(400).json({
        success: false,
        error: 'Provide either { role, module, actions } or { role, permissions }',
      });
    } catch (err) {
      return handleError(res, err, 400);
    }
  }
);

// Audit Logs & Version Snapshots
adminRoutes.get('/audit-logs', requirePermission('audit_logs', 'view'), (req: Request, res: Response) => {
  const logs = getAuditLogs({
    module: typeof req.query.module === 'string' ? req.query.module : undefined,
    actorEmail: typeof req.query.actorEmail === 'string' ? req.query.actorEmail : undefined,
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    limit: req.query.limit ? Number(req.query.limit) : 100,
  });
  return res.json({ success: true, count: logs.length, logs });
});

adminRoutes.get('/audit-logs/export', requirePermission('audit_logs', 'export'), (req: Request, res: Response) => {
  const logs = getAuditLogs({
    module: typeof req.query.module === 'string' ? req.query.module : undefined,
    limit: 2000,
  });
  return res.json({
    success: true,
    exportedAt: new Date().toISOString(),
    count: logs.length,
    logs,
  });
});

adminRoutes.get('/versions', requirePermission('audit_logs', 'view'), (req: Request, res: Response) => {
  const domain = typeof req.query.domain === 'string' ? (req.query.domain as VersionDomain) : undefined;
  const snapshots = listVersionSnapshots(domain);
  return res.json({
    success: true,
    count: snapshots.length,
    snapshots: snapshots.map(({ payload: _p, ...meta }) => meta),
  });
});

adminRoutes.get('/versions/diff', requirePermission('audit_logs', 'view'), (req: Request, res: Response) => {
  const domain = String(req.query.domain || '') as VersionDomain;
  const fromId = String(req.query.fromId || '');
  const toId = req.query.toId ? String(req.query.toId) : undefined;
  if (!domain || !fromId) {
    return res.status(400).json({ success: false, error: 'domain and fromId are required' });
  }
  const diff = diffVersionSnapshots(domain, fromId, toId);
  return res.json({ success: true, ...diff });
});

adminRoutes.post('/versions/:id/restore', requirePermission('backup_restore', 'restore'), (req: Request, res: Response) => {
  try {
    const snapshot = getVersionSnapshotById(String(req.params.id || ''));
    if (!snapshot) {
      return res.status(404).json({ success: false, error: 'Version snapshot not found' });
    }
    const forceConfirm = Boolean(req.body?.force || req.body?.forceConfirm);
    if (forceConfirm && req.headers['x-admin-confirm'] !== 'CONFIRM') {
      return res.status(400).json({
        success: false,
        requiresConfirmation: true,
        error: 'Force rollback over newer versions requires X-Admin-Confirm: CONFIRM header.',
      });
    }
    const conflict = verifyRollbackConflict(snapshot.domain, snapshot.id, forceConfirm);
    if (!conflict.ok) {
      return res.status(409).json({
        success: false,
        conflict: true,
        newerVersionsCount: conflict.newerVersionsCount,
        error: conflict.message,
      });
    }
    const restored = restoreDomainFromSnapshot(snapshot, getActorEmail(req));
    return res.json(restored);
  } catch (err) {
    return handleError(res, err, 400);
  }
});

// CMS Articles CRUD & Workflow
adminRoutes.get('/cms/articles', requirePermission('cms_articles', 'view'), (req: Request, res: Response) => {
  const result = listCmsArticles({
    status: typeof req.query.status === 'string' ? (req.query.status as CmsArticleStatus | 'all') : 'all',
    format: typeof req.query.format === 'string' ? (req.query.format as EditorialFormat | 'all') : 'all',
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
    language: typeof req.query.language === 'string' ? (req.query.language as 'ar' | 'en' | 'all') : 'all',
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 50,
  });
  return res.json({ success: true, ...result });
});

adminRoutes.get('/cms/articles/:id', requirePermission('cms_articles', 'view'), (req: Request, res: Response) => {
  const article = getCmsArticleById(String(req.params.id || ''));
  if (!article) return res.status(404).json({ success: false, error: 'Article not found' });
  return res.json({ success: true, article });
});

adminRoutes.post('/cms/articles', requirePermission('cms_articles', 'create'), (req: Request, res: Response) => {
  try {
    const actorEmail = getActorEmail(req);
    const body = req.body || {};
    const requestedStatus: CmsArticleStatus = body.status || 'draft';

    if (requestedStatus === 'published' && !hasPermission(req.adminActor!.role, 'cms_articles', 'publish')) {
      return res.status(403).json({ success: false, error: 'Role lacks cms_articles:publish permission' });
    }
    if (requestedStatus === 'scheduled' && !hasPermission(req.adminActor!.role, 'cms_articles', 'schedule')) {
      return res.status(403).json({ success: false, error: 'Role lacks cms_articles:schedule permission' });
    }

    const existing = listCmsArticles({ page: 1, limit: 200 }).items;
    const quality = evaluateArticleQualityGate(body, existing);
    if (requestedStatus === 'published' && (!quality.passed || quality.score < 75)) {
      return res.status(400).json({
        success: false,
        error: 'Article failed the 11-point pre-publish quality gate (minimum score 75 required).',
        qualityChecks: quality,
      });
    }

    const created = createCmsArticle(
      {
        ...body,
        qualityChecks: {
          passed: quality.passed,
          score: quality.score,
          duplicateScore: quality.duplicateScore,
          issues: quality.issues,
        },
      },
      actorEmail
    );
    return res.status(201).json({ success: true, article: created, qualityChecks: quality });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.put('/cms/articles/:id', requirePermission('cms_articles', 'edit'), (req: Request, res: Response) => {
  try {
    const actorEmail = getActorEmail(req);
    const existing = getCmsArticleById(String(req.params.id || ''));
    if (!existing) return res.status(404).json({ success: false, error: 'Article not found' });

    const body = req.body || {};
    if (body.status === 'published' && existing.status !== 'published') {
      if (!hasPermission(req.adminActor!.role, 'cms_articles', 'publish')) {
        return res.status(403).json({ success: false, error: 'Role lacks cms_articles:publish permission' });
      }
      const all = listCmsArticles({ page: 1, limit: 200 }).items;
      const quality = evaluateArticleQualityGate({ ...existing, ...body }, all);
      if (!quality.passed || quality.score < 75) {
        return res.status(400).json({
          success: false,
          error: 'Article failed the 11-point pre-publish quality gate.',
          qualityChecks: quality,
        });
      }
    }

    const updated = updateCmsArticle(existing.id, body, actorEmail);
    return res.json({ success: true, article: updated });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.post('/cms/articles/:id/publish', requirePermission('cms_articles', 'publish'), (req: Request, res: Response) => {
  try {
    const existing = getCmsArticleById(String(req.params.id || ''));
    if (!existing) return res.status(404).json({ success: false, error: 'Article not found' });

    const resendRequested = req.body?.resendNotification === true;
    const all = listCmsArticles({ page: 1, limit: 200 }).items;
    const quality = evaluateArticleQualityGate(existing, all);
    if (!quality.passed || quality.score < 75) {
      return res.status(400).json({
        success: false,
        error: 'Article failed 11-point quality gate and cannot be published.',
        qualityChecks: quality,
      });
    }

    const updated = updateCmsArticle(
      existing.id,
      {
        status: 'published',
        publishedAt: existing.publishedAt || new Date().toISOString(),
        qualityChecks: {
          passed: quality.passed,
          score: quality.score,
          duplicateScore: quality.duplicateScore,
          issues: quality.issues,
        },
      },
      getActorEmail(req)
    );
    if (updated && existing.status === 'published' && resendRequested) {
      // Explicit admin manual re-send handled via listener hook when explicitly requested
      (req.app?.locals?.onManualArticleNotificationResend || (() => {}))(updated, getActorEmail(req));
    }
    return res.json({ success: true, article: updated, qualityChecks: quality, manualResend: Boolean(resendRequested) });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.post('/cms/articles/:id/approve', requirePermission('cms_articles', 'approve'), (req: Request, res: Response) => {
  try {
    const updated = updateCmsArticle(
      String(req.params.id || ''),
      { status: 'approved', reviewerNote: req.body?.note },
      getActorEmail(req)
    );
    if (!updated) return res.status(404).json({ success: false, error: 'Article not found' });
    return res.json({ success: true, article: updated });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.post('/cms/articles/:id/schedule', requirePermission('cms_articles', 'schedule'), (req: Request, res: Response) => {
  try {
    const scheduledAt = req.body?.scheduledAt;
    if (!scheduledAt || Number.isNaN(Date.parse(String(scheduledAt)))) {
      return res.status(400).json({ success: false, error: 'Valid scheduledAt ISO timestamp is required' });
    }
    const updated = updateCmsArticle(
      String(req.params.id || ''),
      { status: 'scheduled', scheduledAt: new Date(String(scheduledAt)).toISOString() },
      getActorEmail(req)
    );
    if (!updated) return res.status(404).json({ success: false, error: 'Article not found' });
    return res.json({ success: true, article: updated });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.post('/cms/articles/bulk', requirePermission('cms_articles', 'edit'), (req: Request, res: Response) => {
  const { ids, action, note } = req.body || {};
  if (!Array.isArray(ids) || !action) {
    return res.status(400).json({ success: false, error: 'ids array and action are required' });
  }
  if (action === 'publish' && !hasPermission(req.adminActor!.role, 'cms_articles', 'publish')) {
    return res.status(403).json({ success: false, error: 'Role lacks publish permission' });
  }
  if (action === 'delete' && !hasPermission(req.adminActor!.role, 'cms_articles', 'delete')) {
    return res.status(403).json({ success: false, error: 'Role lacks delete permission' });
  }
  if (action === 'approve' && !hasPermission(req.adminActor!.role, 'cms_articles', 'approve')) {
    return res.status(403).json({ success: false, error: 'Role lacks approve permission' });
  }
  const result = bulkActionCmsArticles(ids, action, getActorEmail(req), note);
  if (action === 'publish' && result.affected === 0 && result.blockedCount > 0) {
    return res.status(400).json({
      success: false,
      error: 'Selected article(s) failed the pre-publish quality gate and cannot be published.',
      ...result,
    });
  }
  return res.json({ success: true, ...result });
});

adminRoutes.delete('/cms/articles/:id', requirePermission('cms_articles', 'delete'), (req: Request, res: Response) => {
  const deleted = deleteCmsArticle(String(req.params.id || ''), getActorEmail(req));
  if (!deleted) return res.status(404).json({ success: false, error: 'Article not found' });
  return res.json({ success: true });
});

// Page Builder & Website Content
adminRoutes.get('/website-content', requirePermission('website_content', 'view'), (_req: Request, res: Response) => {
  return res.json({ success: true, pages: getPageBuilderPages() });
});

adminRoutes.put('/website-content/:pageId', requirePermission('website_content', 'edit'), (req: Request, res: Response) => {
  try {
    const allowLockedOverride =
      req.headers['x-admin-confirm'] === 'CONFIRM' || Boolean(req.body?.allowLockedOverride);
    const updated = savePageBuilderPage(
      String(req.params.pageId || ''),
      req.body || {},
      getActorEmail(req),
      { allowLockedOverride }
    );
    return res.json({ success: true, page: updated });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.get('/page-builder', requirePermission('page_builder', 'view'), (_req: Request, res: Response) => {
  return res.json({ success: true, pages: getPageBuilderPages() });
});

adminRoutes.get('/page-builder/:pageId', requirePermission('page_builder', 'view'), (req: Request, res: Response) => {
  const page = getPageBuilderPage(String(req.params.pageId || ''));
  if (!page) return res.status(404).json({ success: false, error: 'Page not found' });
  return res.json({ success: true, page });
});

adminRoutes.put('/page-builder/:pageId', requirePermission('page_builder', 'edit'), (req: Request, res: Response) => {
  try {
    const allowLockedOverride =
      req.headers['x-admin-confirm'] === 'CONFIRM' || Boolean(req.body?.allowLockedOverride);
    const updated = savePageBuilderPage(
      String(req.params.pageId || ''),
      req.body || {},
      getActorEmail(req),
      { allowLockedOverride }
    );
    return res.json({ success: true, page: updated });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

// Design Manager
adminRoutes.get('/design', requirePermission('design_theme', 'view'), (_req: Request, res: Response) => {
  return res.json({
    success: true,
    ...getDesignTokensState(),
    snapshots: listVersionSnapshots('design').map(({ payload: _p, ...m }) => m),
  });
});

adminRoutes.post('/design/validate-palette', requirePermission('design_theme', 'view'), (req: Request, res: Response) => {
  return res.json({
    success: true,
    ...validateApprovedPalette(req.body?.palette || req.body || {}),
  });
});

adminRoutes.put('/design/draft', requirePermission('design_theme', 'edit'), (req: Request, res: Response) => {
  try {
    const state = saveDesignDraft(req.body || {}, getActorEmail(req));
    return res.json({ success: true, ...state });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.post('/design/publish', requirePermission('design_theme', 'publish'), (req: Request, res: Response) => {
  try {
    const result = publishDesignTokens(getActorEmail(req), req.body?.summary);
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.post('/design/restore/:versionId', requirePermission('design_theme', 'restore'), (req: Request, res: Response) => {
  try {
    const forceConfirm = Boolean(req.body?.force || req.body?.forceConfirm);
    if (forceConfirm && req.headers['x-admin-confirm'] !== 'CONFIRM') {
      return res.status(400).json({
        success: false,
        requiresConfirmation: true,
        error: 'Force rollback requires X-Admin-Confirm: CONFIRM header.',
      });
    }
    const result = restoreDesignVersion(String(req.params.versionId || ''), getActorEmail(req), forceConfirm);
    if (!result.ok) {
      return res.status(result.statusCode || 409).json({
        success: false,
        conflict: result.statusCode === 409,
        newerVersionsCount: result.newerVersionsCount,
        error: result.message,
      });
    }
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

// Navigation Manager
adminRoutes.get('/navigation', requirePermission('navigation', 'view'), (_req: Request, res: Response) => {
  return res.json({
    success: true,
    navigation: getNavigationConfig(),
    allowedRoutes: ALLOWED_PLATFORM_ROUTES,
  });
});

adminRoutes.post('/navigation/validate', requirePermission('navigation', 'view'), (req: Request, res: Response) => {
  const check = validateNavDestination(String(req.body?.destination || ''));
  return res.json({ success: true, ...check });
});

adminRoutes.put('/navigation', requirePermission('navigation', 'edit'), (req: Request, res: Response) => {
  try {
    const updated = saveNavigationConfig(req.body || {}, getActorEmail(req));
    return res.json({ success: true, navigation: updated });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

// Media Library
adminRoutes.get('/media', requirePermission('media_library', 'view'), (req: Request, res: Response) => {
  const assets = listMediaAssets({
    folder: typeof req.query.folder === 'string' ? req.query.folder : undefined,
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    type: typeof req.query.type === 'string' ? req.query.type : undefined,
  });
  return res.json({ success: true, count: assets.length, assets });
});

adminRoutes.get('/media/unused', requirePermission('media_library', 'view'), (_req: Request, res: Response) => {
  const unused = getUnusedMedia();
  return res.json({ success: true, count: unused.length, assets: unused });
});

adminRoutes.get('/media/usage', requirePermission('media_library', 'view'), (req: Request, res: Response) => {
  const url = String(req.query.url || '').trim();
  if (!url) return res.status(400).json({ success: false, error: 'url query parameter is required' });
  const usedIn = scanAssetUsage(url);
  return res.json({ success: true, url, usedIn });
});

adminRoutes.post('/media', requirePermission('media_library', 'create'), (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.url || !body.fileName) {
      return res.status(400).json({ success: false, error: 'fileName and url are required' });
    }
    const buffer =
      typeof body.svgContent === 'string'
        ? Buffer.from(body.svgContent, 'utf-8')
        : typeof body.base64Data === 'string'
          ? Buffer.from(body.base64Data, 'base64')
          : undefined;
    const asset = registerMediaAsset({ ...body, buffer }, getActorEmail(req));
    return res.status(201).json({ success: true, asset });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.put('/media/:id', requirePermission('media_library', 'edit'), (req: Request, res: Response) => {
  const updated = updateMediaAsset(String(req.params.id || ''), req.body || {}, getActorEmail(req));
  if (!updated) return res.status(404).json({ success: false, error: 'Media asset not found' });
  return res.json({ success: true, asset: updated });
});

adminRoutes.post('/media/:id/replace', requirePermission('media_library', 'edit'), (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.url) return res.status(400).json({ success: false, error: 'replacement url is required' });
    const replaced = replaceMediaAsset(String(req.params.id || ''), body, getActorEmail(req));
    if (!replaced) return res.status(404).json({ success: false, error: 'Media asset not found' });
    return res.json({ success: true, asset: replaced });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.delete('/media/:id', requirePermission('media_library', 'delete'), (req: Request, res: Response) => {
  try {
    const result = deleteMediaAsset(String(req.params.id || ''), getActorEmail(req), {
      replacementUrl: typeof req.query.replacementUrl === 'string' ? req.query.replacementUrl : req.body?.replacementUrl,
      forceConfirm: req.query.force === 'true' || Boolean(req.body?.forceConfirm),
      deleteFileFromDisk: req.query.deleteFile === 'true' || Boolean(req.body?.deleteFileFromDisk),
    });
    if (result.conflict) {
      return res.status(409).json({
        success: false,
        conflict: true,
        usedIn: result.usedIn,
        error: 'Asset is referenced across platform content; provide replacementUrl or forceConfirm.',
      });
    }
    if (!result.deleted) {
      return res.status(404).json({ success: false, error: 'Media asset not found' });
    }
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

// SEO & Translations
adminRoutes.get('/seo', requirePermission('seo', 'view'), (_req: Request, res: Response) => {
  return res.json({ success: true, seo: getSeoOverrides() });
});

adminRoutes.post('/seo', requirePermission('seo', 'edit'), (req: Request, res: Response) => {
  try {
    if (!req.body?.routePath) return res.status(400).json({ success: false, error: 'routePath is required' });
    const saved = saveSeoOverride(req.body, getActorEmail(req));
    return res.json({ success: true, override: saved });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.delete('/seo/:id', requirePermission('seo', 'delete'), (req: Request, res: Response) => {
  const deleted = deleteSeoOverride(String(req.params.id || ''), getActorEmail(req));
  if (!deleted) return res.status(404).json({ success: false, error: 'SEO override not found' });
  return res.json({ success: true });
});

function buildInternalSeoInventorySnapshot() {
  const seoOverrides = getSeoOverrides();
  let keywordSummary = { totalKeywords: 0, coveredKeywords: 0, contentGapsCount: 0 };
  try {
    const dbPath = path.join(process.cwd(), 'src', 'data', 'seo_keyword_database.json');
    if (fs.existsSync(dbPath)) {
      const raw = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
      const total = Number(raw?.contentGapSummary?.totalKeywords || raw?.keywords?.length || 0);
      const covered = Number(raw?.contentGapSummary?.existingUrlMappingsCount || 0);
      const gaps = Number(raw?.contentGapSummary?.contentGapsCount || 0);
      keywordSummary = { totalKeywords: total, coveredKeywords: covered, contentGapsCount: gaps };
    }
  } catch {
    // Keep zero counts on read error
  }

  const sitemaps = [
    'https://goldpulselive.com/sitemap.xml',
    'https://goldpulselive.com/pages-sitemap.xml',
    'https://goldpulselive.com/countries-sitemap.xml',
    'https://goldpulselive.com/crypto-sitemap.xml',
    'https://goldpulselive.com/tools-sitemap.xml',
    'https://goldpulselive.com/academy-sitemap.xml',
    'https://goldpulselive.com/sagha-sitemap.xml',
  ];

  try {
    const cmsPath = path.join(process.cwd(), 'src', 'data', 'cms_articles_store.json');
    if (fs.existsSync(cmsPath)) {
      const parsed = JSON.parse(fs.readFileSync(cmsPath, 'utf-8'));
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.articles) ? parsed.articles : [];
      const published = list.filter((a: any) => a && a.status === 'published');
      if (published.length > 0) sitemaps.push('https://goldpulselive.com/articles-sitemap.xml');
      const nowMs = Date.now();
      const has48h = published.some((a: any) => {
        const ts = Date.parse(String(a.publishedAt || a.createdAt || ''));
        return Number.isFinite(ts) && nowMs - ts <= 48 * 3600 * 1000;
      });
      if (has48h) sitemaps.push('https://goldpulselive.com/sitemap-news.xml');
    }
  } catch {}

  try {
    const enc = loadArticlesStore();
    if (Array.isArray(enc) && enc.some((a: any) => a && a.status === 'Published' && a.qualityReport?.canApproveOrPublish)) {
      sitemaps.push('https://goldpulselive.com/library-sitemap.xml');
    }
  } catch {}

  return {
    source: 'internal_platform_inventory',
    keywordSummary,
    overridesCount: Array.isArray(seoOverrides?.overrides) ? seoOverrides.overrides.length : 0,
    indexableLanguages: ['ar', 'en'],
    noindexShellLanguagesCount: 12,
    sitemaps,
  };
}

adminRoutes.get('/seo/intelligence', requirePermission('seo', 'view'), async (_req: Request, res: Response) => {
  try {
    const report = await runSeoIntelligenceAudit();
    return res.json({ success: true, report });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: redactGoogleSecrets(err?.message || 'Failed to run SEO intelligence audit'),
    });
  }
});

adminRoutes.post('/seo/submit-sitemap', requireSuperAdmin(), async (req: Request, res: Response) => {
  try {
    const submitAll = Boolean(req.body?.submitAll);
    if (submitAll) {
      const allUrls = [
        'https://goldpulselive.com/sitemap.xml',
        'https://goldpulselive.com/pages-sitemap.xml',
        'https://goldpulselive.com/prices-sitemap.xml',
        'https://goldpulselive.com/karats-sitemap.xml',
        'https://goldpulselive.com/articles-sitemap.xml',
        'https://goldpulselive.com/news-sitemap.xml',
        'https://goldpulselive.com/tools-sitemap.xml',
      ];
      const results = [];
      for (const sUrl of allUrls) {
        results.push({ sitemapUrl: sUrl, ...(await submitSitemapToGsc(sUrl)) });
      }
      const okCount = results.filter((r) => r.ok).length;
      appendAuditLog({
        actorId: req.adminActor?.userId || getActorEmail(req),
        actorEmail: getActorEmail(req),
        actorRole: req.adminActor?.role || 'Super Admin',
        module: 'seo',
        action: 'submit_all_sitemaps_gsc',
        targetId: 'all_sitemaps',
        newValue: { total: results.length, okCount },
        status: okCount > 0 ? 'success' : 'failed',
      });
      return res.json({
        success: true,
        submittedCount: okCount,
        totalCount: results.length,
        results,
        result: {
          ok: okCount === results.length,
          message:
            okCount === results.length
              ? `تم تقديم جميع خرائط الموقع الـ ${results.length} إلى Google Search Console بنجاح.`
              : results[0]?.message || `تم تقديم ${okCount} من أصل ${results.length} خرائط موقع.`,
        },
      });
    }

    const sitemapUrl =
      typeof req.body?.sitemapUrl === 'string' && req.body.sitemapUrl.trim()
        ? req.body.sitemapUrl.trim()
        : 'https://goldpulselive.com/sitemap.xml';
    const result = await submitSitemapToGsc(sitemapUrl);
    appendAuditLog({
      actorId: req.adminActor?.userId || getActorEmail(req),
      actorEmail: getActorEmail(req),
      actorRole: req.adminActor?.role || 'Super Admin',
      module: 'seo',
      action: 'submit_sitemap_gsc',
      targetId: sitemapUrl,
      newValue: {
        ok: result.ok,
        status: result.status,
        httpStatus: result.httpStatus,
      },
      reason: redactGoogleSecrets(result.message),
      status: result.ok ? 'success' : 'failed',
    });
    return res.json({
      success: true,
      result,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: redactGoogleSecrets(err?.message || 'Failed to submit sitemap to Google Search Console'),
    });
  }
});

adminRoutes.get('/seo/google-integration', requireSuperAdmin(), async (_req: Request, res: Response) => {
  try {
    const ga4 = resolveGa4IntegrationStatus();
    const gsc = await getSearchConsoleIntegrationReport({ includeAdminDetails: true });
    const internalInventory = buildInternalSeoInventorySnapshot();
    return res.json({
      success: true,
      ga4,
      gsc,
      internalInventory,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: redactGoogleSecrets(err?.message || 'Failed to inspect Google SEO integration status'),
    });
  }
});

adminRoutes.post('/seo/google-verify', requireSuperAdmin(), async (req: Request, res: Response) => {
  try {
    const ga4 = resolveGa4IntegrationStatus();
    const gsc = await getSearchConsoleIntegrationReport({ forceRefresh: true, includeAdminDetails: true });
    const internalInventory = buildInternalSeoInventorySnapshot();
    appendAuditLog({
      actorId: req.adminActor?.userId || getActorEmail(req),
      actorEmail: getActorEmail(req),
      actorRole: req.adminActor?.role || 'Super Admin',
      module: 'seo',
      action: 'verify_google_integration',
      targetId: 'gsc_ga4',
      newValue: {
        ga4Status: ga4.status,
        gscStatus: gsc.status,
        permissionLevel: gsc.permissionLevel,
      },
      reason: redactGoogleSecrets(gsc.diagnosticMessage),
      status: 'success',
    });
    return res.json({
      success: true,
      ga4,
      gsc,
      internalInventory,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: redactGoogleSecrets(err?.message || 'Failed to verify Google Search Console API connection'),
    });
  }
});

adminRoutes.get('/translations', requirePermission('translations', 'view'), (req: Request, res: Response) => {
  const entries = listTranslations({
    namespace: typeof req.query.namespace === 'string' ? req.query.namespace : undefined,
    language: typeof req.query.language === 'string' ? req.query.language : undefined,
    status: typeof req.query.status === 'string' ? (req.query.status as any) : undefined,
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
  });
  return res.json({ success: true, count: entries.length, entries });
});

adminRoutes.post('/translations', requirePermission('translations', 'edit'), (req: Request, res: Response) => {
  try {
    if (!req.body?.key) return res.status(400).json({ success: false, error: 'Translation key is required' });
    const entry = upsertTranslationEntry(req.body, getActorEmail(req));
    return res.json({ success: true, entry });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.patch('/translations/:key/status', requirePermission('translations', 'approve'), (req: Request, res: Response) => {
  const { lang, status, text } = req.body || {};
  if (!lang || !status) return res.status(400).json({ success: false, error: 'lang and status are required' });
  const updated = updateTranslationStatus(
    String(req.params.key || ''),
    String(lang),
    status,
    text,
    getActorEmail(req)
  );
  if (!updated) return res.status(404).json({ success: false, error: 'Translation key not found' });
  return res.json({ success: true, entry: updated });
});

// Platform Config, Ads, App Downloads, Notifications, Secrets
adminRoutes.get('/platform-config', requirePermission('system_config', 'view'), (_req: Request, res: Response) => {
  return res.json({ success: true, config: getPlatformConfig() });
});

adminRoutes.put('/platform-config', requirePermission('system_config', 'configure'), (req: Request, res: Response) => {
  try {
    const nextBody = { ...(req.body || {}) };
    if (nextBody.featureFlags && typeof nextBody.featureFlags === 'object') {
      const confirmed = req.headers['x-admin-confirm'] === 'CONFIRM';
      const currentFlags = getPlatformConfig().featureFlags || {};
      // Never auto-enable public signal/production publishing via platform config shortcut
      nextBody.featureFlags = {
        ...nextBody.featureFlags,
        aiAssistantEnabled:
          typeof nextBody.featureFlags.aiAssistantEnabled === 'boolean'
            ? nextBody.featureFlags.aiAssistantEnabled
            : currentFlags.aiAssistantEnabled === true,
        autoSignalsPublicPublishing: false,
        newsroomAutoPublishEnabled: confirmed
          ? Boolean(nextBody.featureFlags.newsroomAutoPublishEnabled)
          : false,
        goldReportsAutoPublishEnabled: confirmed
          ? Boolean(nextBody.featureFlags.goldReportsAutoPublishEnabled)
          : false,
        localAutoPublishEnabled:
          typeof nextBody.featureFlags.localAutoPublishEnabled === 'boolean'
            ? nextBody.featureFlags.localAutoPublishEnabled
            : typeof currentFlags.localAutoPublishEnabled === 'boolean'
              ? currentFlags.localAutoPublishEnabled
              : true,
        productionAutoPublishEnabled:
          confirmed && process.env.ALLOW_PRODUCTION_AUTO_PUBLISH === 'true'
            ? Boolean(nextBody.featureFlags.productionAutoPublishEnabled)
            : false,
      };
    }
    const updated = savePlatformConfig(nextBody, getActorEmail(req));
    return res.json({ success: true, config: updated });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

// Dedicated Unified Remote Feature Flag Toggle Endpoint for GoldPulse Live AI Assistant (Admin Only)
adminRoutes.put(
  '/feature-flags/ai-assistant',
  requirePermission('system_config', 'configure'),
  (req: Request, res: Response) => {
    try {
      const raw = req.body?.aiAssistantEnabled;
      if (typeof raw !== 'boolean') {
        return res.status(400).json({
          success: false,
          error: 'aiAssistantEnabled must be a boolean (true or false).',
        });
      }
      const state = setAiAssistantEnabledFlag(raw, getActorEmail(req));
      return res.json({
        success: true,
        ...state,
        config: getPlatformConfig(),
      });
    } catch (err) {
      return handleError(res, err, 400);
    }
  }
);

adminRoutes.get('/secrets-status', requirePermission('system_config', 'view'), (_req: Request, res: Response) => {
  return res.json({ success: true, secrets: getMaskedSecretsStatus() });
});

adminRoutes.get('/ads', requirePermission('ads', 'view'), (_req: Request, res: Response) => {
  const cfg = getPlatformConfig();
  return res.json({ success: true, adSlots: cfg.adSlots, banners: cfg.banners });
});

adminRoutes.put('/ads', requirePermission('ads', 'configure'), (req: Request, res: Response) => {
  try {
    const updated = savePlatformConfig(
      {
        adSlots: req.body?.adSlots,
        banners: req.body?.banners,
      },
      getActorEmail(req)
    );
    return res.json({ success: true, adSlots: updated.adSlots, banners: updated.banners });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.get('/app-downloads', requirePermission('app_downloads', 'view'), (_req: Request, res: Response) => {
  return res.json({ success: true, appDownloads: getPlatformConfig().appDownloads });
});

adminRoutes.put('/app-downloads', requirePermission('app_downloads', 'configure'), (req: Request, res: Response) => {
  try {
    const updated = savePlatformConfig({ appDownloads: req.body || {} }, getActorEmail(req));
    return res.json({ success: true, appDownloads: updated.appDownloads });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.get('/notifications/templates', requirePermission('notifications', 'view'), (_req: Request, res: Response) => {
  return res.json({ success: true, templates: getPlatformConfig().notificationTemplates });
});

adminRoutes.put('/notifications/templates', requirePermission('notifications', 'edit'), (req: Request, res: Response) => {
  try {
    const templates = Array.isArray(req.body?.templates) ? req.body.templates : [];
    const updated = savePlatformConfig({ notificationTemplates: templates }, getActorEmail(req));
    return res.json({ success: true, templates: updated.notificationTemplates });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

// Automated Newsroom Endpoints
adminRoutes.get('/newsroom/sources', requirePermission('automated_newsroom', 'view'), (_req: Request, res: Response) => {
  return res.json({ success: true, sources: getSources() });
});

adminRoutes.post('/newsroom/sources', requirePermission('automated_newsroom', 'configure'), (req: Request, res: Response) => {
  try {
    const saved = upsertSource(req.body || {}, getActorEmail(req));
    return res.json({ success: true, source: saved });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.patch('/newsroom/sources/:id/toggle', requirePermission('automated_newsroom', 'configure'), (req: Request, res: Response) => {
  const updated = toggleSource(String(req.params.id || ''), Boolean(req.body?.enabled), getActorEmail(req));
  if (!updated) return res.status(404).json({ success: false, error: 'Source not found' });
  return res.json({ success: true, source: updated });
});

adminRoutes.delete('/newsroom/sources/:id', requirePermission('automated_newsroom', 'delete'), (req: Request, res: Response) => {
  const deleted = deleteSource(String(req.params.id || ''), getActorEmail(req));
  if (!deleted) return res.status(404).json({ success: false, error: 'Source not found' });
  return res.json({ success: true });
});

adminRoutes.post('/newsroom/scan', requirePermission('automated_newsroom', 'create'), async (req: Request, res: Response) => {
  try {
    const result = await runNewsDiscoveryScan({
      sourceIds: Array.isArray(req.body?.sourceIds) ? req.body.sourceIds : undefined,
      dryRun: Boolean(req.body?.dryRun),
      fixtureItems: Array.isArray(req.body?.fixtureItems) ? req.body.fixtureItems : undefined,
      actorEmail: getActorEmail(req),
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleError(res, err, 500);
  }
});

adminRoutes.get('/newsroom/candidates', requirePermission('automated_newsroom', 'view'), (req: Request, res: Response) => {
  const candidates = getDiscoveryCandidates({
    status: typeof req.query.status === 'string' ? (req.query.status as any) : undefined,
    sourceId: typeof req.query.sourceId === 'string' ? req.query.sourceId : undefined,
    limit: req.query.limit ? Number(req.query.limit) : 100,
  });
  return res.json({
    success: true,
    count: candidates.length,
    supportedFormats: EDITORIAL_FORMATS_11,
    candidates,
  });
});

adminRoutes.patch('/newsroom/candidates/:id/status', requirePermission('automated_newsroom', 'approve'), (req: Request, res: Response) => {
  const updated = updateCandidateStatus(
    String(req.params.id || ''),
    req.body?.verificationStatus,
    getActorEmail(req),
    req.body?.note
  );
  if (!updated) return res.status(404).json({ success: false, error: 'Candidate not found' });
  return res.json({ success: true, candidate: updated });
});

adminRoutes.post('/newsroom/candidates/:id/compose', requirePermission('automated_newsroom', 'create'), async (req: Request, res: Response) => {
  try {
    const format = (req.body?.format || 'daily_market_news') as EditorialFormat;
    const platformCfg = getPlatformConfig();
    const saveAsDraft = Boolean(req.body?.saveAsDraft || req.body?.saveAsStatus === 'draft');
    const publishIfVerified =
      !saveAsDraft &&
      Boolean(req.body?.publishIfVerified) &&
      Boolean(platformCfg.featureFlags?.newsroomAutoPublishEnabled) &&
      hasPermission(req.adminActor!.role, 'automated_newsroom', 'publish');

    const result = await composeAndQueueCandidate(
      String(req.params.id || ''),
      format,
      getActorEmail(req),
      {
        language: req.body?.language === 'en' ? 'en' : 'ar',
        publishIfVerified,
        saveAsDraft,
        saveAsStatus: req.body?.saveAsStatus === 'draft' ? 'draft' : undefined,
      }
    );
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

// Automated 20+/Day Publishing Engine & 10-Stage Quality Gate Monitoring Endpoints
adminRoutes.get('/publishing/status', requirePermission('automated_newsroom', 'view'), async (req: Request, res: Response) => {
  try {
    const dateKeyCairo = typeof req.query.dateKeyCairo === 'string' ? req.query.dateKeyCairo : undefined;
    const status = await getDailyPublishingStatusSummary({ dateKeyCairo });
    return res.json({ success: true, ...status });
  } catch (err) {
    return handleError(res, err, 500);
  }
});

adminRoutes.post('/publishing/run-cycle', requirePermission('automated_newsroom', 'create'), async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const canPublish = hasPermission(req.adminActor!.role, 'automated_newsroom', 'publish');
    const requestedBuckets = Array.isArray(body.buckets)
      ? (body.buckets.filter((b: string) =>
          (ALL_PUBLISHING_BUCKETS as readonly string[]).includes(b)
        ) as DailyPublishingBucket[])
      : undefined;

    const scheduledSweep = !body.dryRun
      ? processDueScheduledCmsArticles(getActorEmail(req))
      : { publishedIds: [], heldForReviewIds: [], failedGateIds: [] };

    const result = await runDailyPublishingCycle({
      actorEmail: getActorEmail(req),
      dateKeyCairo: typeof body.dateKeyCairo === 'string' ? body.dateKeyCairo : undefined,
      buckets: requestedBuckets,
      maxItems: body.maxItems ? Number(body.maxItems) : undefined,
      maxDailyCap: body.maxDailyCap ? Number(body.maxDailyCap) : undefined,
      forceSourceScan: Boolean(body.forceSourceScan),
      dryRun: Boolean(body.dryRun),
      requireManualReviewOverride: !canPublish || Boolean(body.requireManualReview),
      fixtureMarket: body.fixtureMarket || body.fixturePrices,
      fixtureCandidates: Array.isArray(body.fixtureCandidates) ? body.fixtureCandidates : undefined,
    });

    return res.json({
      success: true,
      scheduledSweep,
      ...result,
    });
  } catch (err) {
    return handleError(res, err, 500);
  }
});

adminRoutes.get('/publishing/failed-queue', requirePermission('automated_newsroom', 'view'), (req: Request, res: Response) => {
  const bucket =
    typeof req.query.bucket === 'string' && (ALL_PUBLISHING_BUCKETS as readonly string[]).includes(req.query.bucket)
      ? (req.query.bucket as DailyPublishingBucket)
      : undefined;
  const dateKeyCairo = typeof req.query.dateKeyCairo === 'string' ? req.query.dateKeyCairo : undefined;
  const limit = req.query.limit ? Number(req.query.limit) : 100;
  const items = getFailedQueueItems({ bucket, dateKeyCairo, limit });
  return res.json({
    success: true,
    count: items.length,
    environmentLock: resolvePublishingEnvironmentLock(),
    items,
  });
});

adminRoutes.get('/publishing/deficit-reports', requirePermission('automated_newsroom', 'view'), (req: Request, res: Response) => {
  const limit = req.query.limit ? Number(req.query.limit) : 60;
  const reports = getDeficitReports(limit);
  return res.json({
    success: true,
    count: reports.length,
    deficitPolicy: 'honest_deficit_no_fabrication',
    reports,
  });
});

adminRoutes.get('/publishing/logs', requirePermission('automated_newsroom', 'view'), (req: Request, res: Response) => {
  const dateKeyCairo = typeof req.query.dateKeyCairo === 'string' ? req.query.dateKeyCairo : undefined;
  const bucket =
    typeof req.query.bucket === 'string' && (ALL_PUBLISHING_BUCKETS as readonly string[]).includes(req.query.bucket)
      ? (req.query.bucket as DailyPublishingBucket)
      : undefined;
  const limit = req.query.limit ? Number(req.query.limit) : 100;
  const logs = getPublishAuditLogs({ dateKeyCairo, bucket, limit });
  return res.json({
    success: true,
    count: logs.length,
    logs,
  });
});

adminRoutes.post('/publishing/evaluate-gate', requirePermission('automated_newsroom', 'view'), (req: Request, res: Response) => {
  try {
    const report = evaluateTenStageQualityGate(req.body?.article || req.body || {}, {
      sourceSnippet: req.body?.sourceSnippet,
      sourceClaims: Array.isArray(req.body?.sourceClaims) ? req.body.sourceClaims : undefined,
      verifiedNumbers: Array.isArray(req.body?.verifiedNumbers) ? req.body.verifiedNumbers : undefined,
    });
    return res.json({ success: true, report });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

// Gold Price Publisher & Persistent Editorial Scheduler
adminRoutes.get('/gold-publisher/config', requirePermission('gold_publishing', 'view'), (_req: Request, res: Response) => {
  return res.json({ success: true, config: getGoldPublisherConfig() });
});

adminRoutes.put('/gold-publisher/config', requirePermission('gold_publishing', 'configure'), (req: Request, res: Response) => {
  try {
    const config = updateGoldPublisherConfig(req.body || {}, getActorEmail(req));
    return res.json({ success: true, config });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.post('/gold-publisher/generate', requirePermission('gold_publishing', 'publish'), async (req: Request, res: Response) => {
  try {
    const goldCfg = getGoldPublisherConfig();
    const publishStatus =
      req.body?.publishStatus === 'published' && goldCfg.autoPublishEnabled === true
        ? 'published'
        : 'draft';
    const result = await generateDailyGoldReports({
      actorEmail: getActorEmail(req),
      publishStatus,
      fixturePrices: req.body?.fixturePrices,
      dateKeyCairo: req.body?.dateKeyCairo,
      reportKeys: Array.isArray(req.body?.reportKeys) ? req.body.reportKeys : undefined,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleError(res, err, 500);
  }
});

adminRoutes.get('/scheduler/jobs', requirePermission('gold_publishing', 'view'), (_req: Request, res: Response) => {
  return res.json({
    success: true,
    jobs: getSchedulerJobs(),
    history: getSchedulerHistory(50),
  });
});

adminRoutes.get('/scheduler/history', requirePermission('gold_publishing', 'view'), (req: Request, res: Response) => {
  const limit = req.query.limit ? Number(req.query.limit) : 100;
  return res.json({ success: true, history: getSchedulerHistory(limit) });
});

adminRoutes.post('/scheduler/jobs', requirePermission('gold_publishing', 'schedule'), (req: Request, res: Response) => {
  try {
    const job = upsertSchedulerJob(req.body || {}, getActorEmail(req));
    return res.json({ success: true, job });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.patch('/scheduler/jobs/:id/pause', requirePermission('gold_publishing', 'schedule'), (req: Request, res: Response) => {
  const job = togglePauseJob(String(req.params.id || ''), Boolean(req.body?.paused), getActorEmail(req));
  if (!job) return res.status(404).json({ success: false, error: 'Scheduler job not found' });
  return res.json({ success: true, job });
});

adminRoutes.post('/scheduler/jobs/:id/run', requirePermission('gold_publishing', 'publish'), async (req: Request, res: Response) => {
  try {
    const run = await triggerSchedulerJobNow(
      String(req.params.id || ''),
      req.body || {},
      getActorEmail(req)
    );
    return res.json({ success: true, run });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.post('/scheduler/recover', requirePermission('gold_publishing', 'schedule'), async (req: Request, res: Response) => {
  try {
    const runs = await recoverDueJobsOnBoot({
      actorEmail: getActorEmail(req),
      fixturePrices: req.body?.fixturePrices,
      fixtureItems: req.body?.fixtureItems,
    });
    return res.json({ success: true, recoveredCount: runs.length, runs });
  } catch (err) {
    return handleError(res, err, 500);
  }
});

// Local AI Model Manager
adminRoutes.get('/local-ai/status', requirePermission('system_config', 'view'), async (_req: Request, res: Response) => {
  try {
    const status = await getLocalAiStatus();
    return res.json({ success: true, tasks: ALL_LOCAL_AI_TASKS, ...status });
  } catch (err) {
    return handleError(res, err, 500);
  }
});

adminRoutes.put('/local-ai/runtime', requirePermission('system_config', 'configure'), (req: Request, res: Response) => {
  try {
    const config = updateLocalAiRuntimeConfig(req.body || {}, getActorEmail(req));
    return res.json({ success: true, config });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.put('/local-ai/assign', requirePermission('system_config', 'configure'), (req: Request, res: Response) => {
  try {
    const { task, modelId } = req.body || {};
    const config = assignModelToTask(task as LocalAiTaskKey, String(modelId || ''), getActorEmail(req));
    return res.json({ success: true, config });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.post('/local-ai/run', requirePermission('automated_newsroom', 'create'), async (req: Request, res: Response) => {
  try {
    const { task, promptInput } = req.body || {};
    if (!task) return res.status(400).json({ success: false, error: 'task is required' });
    const result = await runLocalEditorialModel(task as LocalAiTaskKey, promptInput ?? '');
    return res.json(result);
  } catch (err) {
    return handleError(res, err, 400);
  }
});

// Encrypted Backup & Restore Center
adminRoutes.get('/backups', requirePermission('backup_restore', 'view'), (_req: Request, res: Response) => {
  return res.json({ success: true, backups: listBackups() });
});

adminRoutes.post('/backups', requirePermission('backup_restore', 'create'), (req: Request, res: Response) => {
  try {
    const backup = createEncryptedBackup(getActorEmail(req), {
      label: req.body?.label,
      domains: Array.isArray(req.body?.domains) ? req.body.domains : undefined,
    });
    return res.status(201).json({ success: true, backup });
  } catch (err) {
    return handleError(res, err, 400);
  }
});

adminRoutes.get('/backups/:id/preview', requirePermission('backup_restore', 'view'), (req: Request, res: Response) => {
  try {
    const preview = previewBackupRestore(String(req.params.id || ''));
    return res.json({ success: true, preview });
  } catch (err) {
    return handleError(res, err, 404);
  }
});

adminRoutes.post(
  '/backups/:id/restore',
  requirePermission('backup_restore', 'restore', { requireConfirmHeader: true }),
  (req: Request, res: Response) => {
    try {
      const result = executeBackupRestore(String(req.params.id || ''), getActorEmail(req), {
        selectedFiles: Array.isArray(req.body?.selectedFiles) ? req.body.selectedFiles : undefined,
        createSafetySnapshotFirst: req.body?.createSafetySnapshotFirst !== false,
      });
      return res.json(result);
    } catch (err) {
      return handleError(res, err, 400);
    }
  }
);

// Signals Emergency Governance (never enables public auto-publishing automatically)
adminRoutes.get('/signals/overview', requirePermission('signals', 'view'), (_req: Request, res: Response) => {
  const cfg = readJsonSafe<Record<string, any>>('auto_signals_config.json', {});
  const signals = readJsonSafe<any[]>('signals_store.json', []);
  return res.json({
    success: true,
    config: {
      enabled: Boolean(cfg.enabled),
      operatingMode: cfg.operatingMode || 'paper',
      autoPublishEnabled: false,
      emergencyStop: Boolean(cfg.emergencyStop),
      lastScanAt: cfg.lastScanAt || null,
    },
    totalSignals: Array.isArray(signals) ? signals.length : 0,
  });
});

adminRoutes.post(
  '/signals/emergency-config',
  requirePermission('signals', 'configure', { requireConfirmHeader: true }),
  (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      if (body.autoPublishEnabled === true) {
        return res.status(403).json({
          success: false,
          error: 'Automatic public signal publishing cannot be enabled via emergency control.',
        });
      }
      const cfgPath = path.join(DATA_DIR, 'auto_signals_config.json');
      const current = readJsonSafe<Record<string, any>>('auto_signals_config.json', {});
      const updated = {
        ...current,
        emergencyStop:
          body.emergencyStop !== undefined ? Boolean(body.emergencyStop) : Boolean(current.emergencyStop),
        enabled: body.enabled !== undefined ? Boolean(body.enabled) : Boolean(current.enabled),
        operatingMode: 'paper',
        autoPublishEnabled: false,
      };
      const tmp = `${cfgPath}.tmp_${Date.now()}`;
      fs.writeFileSync(tmp, JSON.stringify(updated, null, 2), 'utf-8');
      fs.renameSync(tmp, cfgPath);

      appendAuditLog({
        actorId: getActorEmail(req),
        actorEmail: getActorEmail(req),
        actorRole: req.adminActor!.role,
        module: 'signals',
        action: 'emergency_config',
        targetId: 'auto_signals_config',
        previousValue: { emergencyStop: current.emergencyStop, enabled: current.enabled },
        newValue: { emergencyStop: updated.emergencyStop, enabled: updated.enabled },
        status: 'success',
      });

      return res.json({ success: true, config: updated });
    } catch (err) {
      return handleError(res, err, 500);
    }
  }
);

// Sanitized Read-Only Summaries for Users, Memberships, Payments, Affiliate, Chart Analyst, Market Providers
adminRoutes.get('/users/summary', requirePermission('users', 'view'), (_req: Request, res: Response) => {
  const raw = readJsonSafe<Record<string, any>>('users_store.json', {});
  const users = Object.values(raw || {}).map((u: any) => ({
    id: u.id,
    username: u.username,
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    status: u.status,
    membershipPlan: u.membershipPlan,
    createdAt: u.createdAt,
  }));
  return res.json({ success: true, count: users.length, users });
});

adminRoutes.get('/memberships/summary', requirePermission('memberships', 'view'), (_req: Request, res: Response) => {
  const store = readJsonSafe<{ plans?: any[]; userSubscriptions?: Record<string, any> }>('subscriptions_store.json', {});
  return res.json({
    success: true,
    plans: store.plans || [],
    subscriptionsCount: Object.keys(store.userSubscriptions || {}).length,
  });
});

adminRoutes.get('/payments/summary', requirePermission('payments', 'view'), (_req: Request, res: Response) => {
  const orders = Object.values(readJsonSafe<Record<string, any>>('payment_orders.json', {}));
  return res.json({
    success: true,
    totalOrders: orders.length,
    completedCount: orders.filter((o: any) => o.status === 'completed').length,
    orders: orders.slice(0, 100),
  });
});

adminRoutes.get('/affiliate/summary', requirePermission('affiliate', 'view'), (_req: Request, res: Response) => {
  const store = readJsonSafe<any>('affiliate_store.json', {});
  return res.json({
    success: true,
    affiliatesTracked: Object.keys(store.clicks || {}).length,
    commissionsOwnersCount: Object.keys(store.commissions || {}).length,
    withdrawalsOwnersCount: Object.keys(store.withdrawals || {}).length,
  });
});

adminRoutes.get('/chart-analyst/summary', requirePermission('chart_analyst', 'view'), (_req: Request, res: Response) => {
  const telemetry = readJsonSafe<any[]>('ai_analyst_telemetry.json', []);
  return res.json({
    success: true,
    totalRuns: Array.isArray(telemetry) ? telemetry.length : 0,
    recentRuns: Array.isArray(telemetry) ? telemetry.slice(0, 50) : [],
  });
});

adminRoutes.get('/market-providers/status', requirePermission('market_providers', 'view'), (_req: Request, res: Response) => {
  const cfg = getPlatformConfig();
  const secrets = getMaskedSecretsStatus().filter((s) => s.category === 'market_data');
  return res.json({
    success: true,
    marketProviders: cfg.marketProviders,
    providerKeys: secrets,
  });
});

adminRoutes.use('/encyclopedia', adminEncyclopediaRouter);

adminRoutes.use('/analytics/articles', requirePermission('analytics', 'view'), createAdminArticleAnalyticsRouter());

adminRoutes.get('/analytics/platform-overview', requirePermission('analytics', 'view'), (req: Request, res: Response) => {
  try {
    const rawRange = String(req.query.range || '7d').trim().toLowerCase();
    const range: AnalyticsDateRange =
      rawRange === 'today' || rawRange === '7d' || rawRange === '30d' || rawRange === '90d'
        ? rawRange
        : '7d';
    const overview = getPlatformAnalyticsOverview(range);
    return res.json({
      success: true,
      ...overview,
    });
  } catch (err) {
    return handleError(res, err, 500);
  }
});

adminRoutes.get('/system-overview', requirePermission('analytics', 'view'), (_req: Request, res: Response) => {
  const articles = loadArticlesStore();
  const seoKeywords = getSeoKeywordsStats();
  const portfolioStats = getAggregatePortfolioStats();
  const telemetry = readJsonSafe<any[]>('ai_analyst_telemetry.json', []);
  return res.json({
    success: true,
    privacyScope: 'aggregate_only',
    generatedAt: new Date().toISOString(),
    encyclopedia: {
      totalArticles: articles.length,
      publishedCount: articles.filter((a) => a.status === 'Published').length,
      reviewCount: articles.filter((a) => a.status === 'Quality Review').length,
      draftCount: articles.filter((a) => a.status === 'Draft').length,
    },
    seoKeywords,
    portfolioAggregate: portfolioStats,
    aiTelemetry: {
      totalRuns: Array.isArray(telemetry) ? telemetry.length : 0,
      calibrationMinSamples: 30,
    },
    billingAndAds: {
      googlePlayConsumablesCount: 5,
      googlePlaySubscriptionsCount: 3,
      adMobAppIdConfigured: true,
      metaMediationSdkConfigured: true,
    },
  });
});

export const masterAdminRouter = Router();

// Public, lightweight, privacy-safe first-party telemetry collector (Web + Android App)
masterAdminRouter.post('/api/analytics/collect', (req: Request, res: Response) => {
  try {
    const out = recordPlatformAnalyticsEvent(req, req.body || {});
    return res.status(202).json({ ok: out.accepted });
  } catch {
    return res.status(202).json({ ok: false });
  }
});
masterAdminRouter.use(publicArticleAnalyticsRouter);

// Admin-protected alias for Unified Remote Feature Flag control
masterAdminRouter.put(
  '/api/admin/feature-flags',
  requirePermission('system_config', 'configure'),
  (req: Request, res: Response) => {
    try {
      const raw = req.body?.aiAssistantEnabled;
      if (typeof raw !== 'boolean') {
        return res.status(400).json({
          success: false,
          error: 'aiAssistantEnabled must be a boolean (true or false).',
        });
      }
      const state = setAiAssistantEnabledFlag(raw, getActorEmail(req));
      return res.json({
        success: true,
        ...state,
        config: getPlatformConfig(),
      });
    } catch (err) {
      return handleError(res, err, 400);
    }
  }
);

masterAdminRouter.use('/api/admin/master', adminRoutes);
masterAdminRouter.use((req, res, next) => {
  if (req.baseUrl && req.baseUrl.startsWith('/api/admin/master')) {
    return adminRoutes(req, res, next);
  }
  return next();
});
