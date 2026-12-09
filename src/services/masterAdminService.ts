import { adminService } from './adminService';
import { authService } from './authService';

export type AdminRoleName =
  | 'Super Admin'
  | 'Admin'
  | 'Editor-in-Chief'
  | 'Editor'
  | 'Journalist'
  | 'SEO Manager'
  | 'Marketing Manager'
  | 'Affiliate Manager'
  | 'Customer Support'
  | 'Analyst'
  | 'Read-only Auditor';

export type AdminModuleId =
  | 'overview'
  | 'website_content'
  | 'page_builder'
  | 'design_theme'
  | 'navigation'
  | 'media_library'
  | 'cms_articles'
  | 'automated_newsroom'
  | 'gold_publishing'
  | 'seo'
  | 'translations'
  | 'users'
  | 'memberships'
  | 'payments'
  | 'affiliate'
  | 'signals'
  | 'chart_analyst'
  | 'market_providers'
  | 'notifications'
  | 'app_downloads'
  | 'ads'
  | 'analytics'
  | 'system_config'
  | 'audit_logs'
  | 'backup_restore'
  | 'roles_permissions';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'publish'
  | 'schedule'
  | 'approve'
  | 'configure'
  | 'export'
  | 'restore';

export type RolePermissionsMatrix = Record<AdminRoleName, Record<AdminModuleId, PermissionAction[]>>;

export type VersionDomain =
  | 'cms'
  | 'page_builder'
  | 'design'
  | 'navigation'
  | 'seo'
  | 'translations'
  | 'system_config';

export type CmsArticleStatus =
  | 'draft'
  | 'awaiting_review'
  | 'approved'
  | 'scheduled'
  | 'published'
  | 'archived'
  | 'rejected';

export type EditorialFormat =
  | 'breaking_news'
  | 'daily_market_news'
  | 'gold_analysis'
  | 'silver_analysis'
  | 'currency_report'
  | 'stock_market_report'
  | 'global_economic_report'
  | 'weekly_review'
  | 'monthly_review'
  | 'country_gold_report'
  | 'crypto_market_report'
  | 'academy_lesson'
  | 'landing_page';

export interface CmsArticleRecord {
  id: string;
  format: EditorialFormat;
  title: string;
  titleEn?: string;
  slug: string;
  shortDescription: string;
  shortDescriptionEn?: string;
  content: string;
  contentEn?: string;
  featuredImage: string;
  imageAlt: string;
  category: string;
  subcategory?: string;
  tags: string[];
  author: string;
  contributors?: string[];
  isFeatured?: boolean;
  isUrgent?: boolean;
  language: 'ar' | 'en';
  status: CmsArticleStatus;
  createdAt: string;
  updatedAt: string;
  scheduledAt?: string | null;
  publishedAt?: string | null;
  seoTitle: string;
  metaDescription: string;
  canonicalUrl: string;
  internalLinks: Array<{ label: string; path: string }>;
  relatedArticleIds: string[];
  sourceReferences: Array<{ name: string; url: string; publishedAt?: string; verified?: boolean }>;
  qualityChecks?: {
    passed: boolean;
    score: number;
    duplicateScore: number;
    issues: string[];
  };
  publicationKey?: string;
  reviewerNote?: string;
}

export interface DesignTokensConfig {
  activePalette: {
    black: string;
    charcoal: string;
    surface: string;
    elevated: string;
    silver: string;
    white: string;
    muted: string;
    metallicGold: string;
    goldBorder: string;
  };
  typography: {
    fontFamilyAr: string;
    fontFamilyEn: string;
    baseFontSizePx: number;
    headingWeight: number;
    bodyWeight: number;
  };
  components: {
    cardRadiusPx: number;
    buttonRadiusPx: number;
    borderStyle: 'hairline' | 'solid';
    shadowLevel: 'none' | 'subtle' | 'elevated';
    reducedMotion: boolean;
    decorativeSparklesAllowed: false;
  };
  updatedAt: string;
  updatedBy: string;
}

export interface PublicRuntimeConfigPayload {
  success: boolean;
  config: {
    featureFlags: Record<string, boolean>;
    maintenanceMode: { enabled: boolean; messageAr: string; messageEn: string };
    defaultLanguage: 'ar' | 'en';
    timezone: string;
    displayLimits: {
      homepageNewsCount: number;
      signalsPreviewCount: number;
      cryptoCoinsLimit: number;
      articlesPerPage: number;
    };
    appDownloads: {
      windowsUrl: string;
      windowsEnabled: boolean;
      windowsVersion: string;
      macUrl: string;
      macEnabled: boolean;
      macVersion: string;
      androidUrl: string;
      androidEnabled: boolean;
      androidVersion: string;
      iosUrl: string;
      iosEnabled: boolean;
      iosVersion: string;
    };
    banners: Array<{
      id: string;
      titleAr: string;
      titleEn?: string;
      destination: string;
      active: boolean;
      placement: 'top' | 'home' | 'downloads' | 'signals';
    }>;
    adSlots: Array<{
      id: string;
      name: string;
      placement: string;
      enabled: boolean;
      imageUrl?: string;
      destination?: string;
      altText?: string;
    }>;
    updatedAt: string;
  };
  designTokens: DesignTokensConfig;
  navigation: any;
  seo: {
    id?: string;
    routePath?: string;
    locale?: string;
    title?: string;
    metaDescription?: string;
    canonicalUrl?: string;
    robots?: string;
    ogTitle?: string;
    ogDescription?: string;
    ogImage?: string;
    keywords?: string[];
  } | null;
}

export class MasterAdminApiError extends Error {
  public status: number;
  public data: any;
  public requiresConfirmation?: boolean;
  public conflict?: boolean;
  public usedIn?: any[];
  public qualityChecks?: any;
  public newerVersionsCount?: number;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.name = 'MasterAdminApiError';
    this.status = status;
    this.data = data;
    this.requiresConfirmation = Boolean(data?.requiresConfirmation);
    this.conflict = Boolean(data?.conflict);
    this.usedIn = Array.isArray(data?.usedIn) ? data.usedIn : undefined;
    this.qualityChecks = data?.qualityChecks;
    this.newerVersionsCount = typeof data?.newerVersionsCount === 'number' ? data.newerVersionsCount : undefined;
  }
}

function buildQueryString(params?: Record<string, unknown>): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      search.set(k, String(v));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

function getAuthTokenSafe(): string | null {
  return authService.getAuthToken() || adminService.getAdminAuthToken();
}

function buildRichErrorMessage(status: number, statusText: string, data: any): string {
  const base = String(data?.error || data?.message || `Request failed (${status} ${statusText || 'Error'})`).trim();
  const issues = Array.isArray(data?.qualityChecks?.issues) ? data.qualityChecks.issues : [];
  if (issues.length > 0) {
    return `${base} — ${issues.slice(0, 3).join('; ')}`;
  }
  if (data?.conflict && Array.isArray(data?.usedIn) && data.usedIn.length > 0) {
    return `${base} (referenced in ${data.usedIn.length} location(s))`;
  }
  if (data?.conflict && typeof data?.newerVersionsCount === 'number') {
    return `${base} (${data.newerVersionsCount} newer version(s))`;
  }
  return base;
}

async function masterAdminRequest<T = any>(
  path: string,
  opts?: { method?: string; body?: any; confirm?: boolean }
): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `/api/admin/master${normalizedPath}`;
  const method = (opts?.method || 'GET').toUpperCase();
  const token = getAuthTokenSafe();

  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (opts?.confirm === true) {
    headers['X-Admin-Confirm'] = 'CONFIRM';
  }
  if (opts?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    method,
    headers,
    body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.success === false)) {
    throw new MasterAdminApiError(
      buildRichErrorMessage(res.status, res.statusText, data),
      res.status,
      data
    );
  }

  return data as T;
}

const runtimeConfigClientCache = new Map<string, { expiresAt: number; payload: PublicRuntimeConfigPayload }>();
const runtimeConfigInFlight = new Map<string, Promise<PublicRuntimeConfigPayload>>();

export const masterAdminService = {
  request: masterAdminRequest,

  invalidatePublicRuntimeConfigCache(): void {
    runtimeConfigClientCache.clear();
  },

  // --- Public Platform Runtime & Public CMS Endpoints ---
  async fetchPublicRuntimeConfig(route = '/', lang = 'ar', force = false): Promise<PublicRuntimeConfigPayload> {
    const cacheKey = `${route}|${lang}`;
    const now = Date.now();
    if (!force) {
      const hit = runtimeConfigClientCache.get(cacheKey);
      if (hit && hit.expiresAt > now) {
        return hit.payload;
      }
      const pending = runtimeConfigInFlight.get(cacheKey);
      if (pending) return pending;
    }
    const reqPromise = (async () => {
      const qs = buildQueryString({ route, lang });
      const res = await fetch(`/api/platform/runtime-config${qs}`);
      const data = await res.json().catch(() => null);
      if (!res.ok || (data && data.success === false)) {
        throw new MasterAdminApiError(
          buildRichErrorMessage(res.status, res.statusText, data),
          res.status,
          data
        );
      }
      const payload = data as PublicRuntimeConfigPayload;
      runtimeConfigClientCache.set(cacheKey, { expiresAt: Date.now() + 120_000, payload });
      return payload;
    })();
    runtimeConfigInFlight.set(cacheKey, reqPromise);
    try {
      return await reqPromise;
    } finally {
      runtimeConfigInFlight.delete(cacheKey);
    }
  },

  async fetchPublicArticles(
    lang?: 'ar' | 'en' | string,
    opts?: { category?: string; format?: string; limit?: number; offset?: number }
  ): Promise<{ success: boolean; count: number; articles: CmsArticleRecord[] }> {
    const qs = buildQueryString({
      lang: lang === 'ar' || lang === 'en' ? lang : undefined,
      category: opts?.category,
      format: opts?.format,
      limit: opts?.limit,
      offset: opts?.offset,
    });
    const res = await fetch(`/api/cms/public/articles${qs}`);
    const data = await res.json().catch(() => null);
    if (!res.ok || (data && data.success === false)) {
      throw new MasterAdminApiError(
        buildRichErrorMessage(res.status, res.statusText, data),
        res.status,
        data
      );
    }
    return data as { success: boolean; count: number; articles: CmsArticleRecord[] };
  },

  async fetchPublicArticleBySlug(slug: string): Promise<{ success: boolean; article: CmsArticleRecord }> {
    const res = await fetch(`/api/cms/public/articles/${encodeURIComponent(slug)}`);
    const data = await res.json().catch(() => null);
    if (!res.ok || (data && data.success === false)) {
      throw new MasterAdminApiError(
        buildRichErrorMessage(res.status, res.statusText, data),
        res.status,
        data
      );
    }
    return data;
  },

  async fetchPublicTranslations(lang = 'ar'): Promise<{ success: boolean; lang: string; translations: Record<string, string> }> {
    const res = await fetch(`/api/platform/translations/${encodeURIComponent(lang)}`);
    const data = await res.json().catch(() => null);
    if (!res.ok || (data && data.success === false)) {
      throw new MasterAdminApiError(
        buildRichErrorMessage(res.status, res.statusText, data),
        res.status,
        data
      );
    }
    return data;
  },

  async fetchPublicPageSections(pageType = 'home'): Promise<{ success: boolean; sections: any[] }> {
    const res = await fetch(`/api/platform/page-sections/${encodeURIComponent(pageType)}`);
    const data = await res.json().catch(() => null);
    if (!res.ok || (data && data.success === false)) {
      throw new MasterAdminApiError(
        buildRichErrorMessage(res.status, res.statusText, data),
        res.status,
        data
      );
    }
    return data;
  },

  // --- Identity, Overview & Analytics ---
  getMyPermissions() {
    return masterAdminRequest<{
      success: boolean;
      actor: { userId: string; email: string; role: AdminRoleName };
      role: AdminRoleName;
      permissions: Record<AdminModuleId, PermissionAction[]>;
      accessibleModules: AdminModuleId[];
      allRoles: AdminRoleName[];
      allModules: AdminModuleId[];
      allActions: PermissionAction[];
    }>('/my-permissions');
  },

  getOverview() {
    return masterAdminRequest<any>('/overview');
  },

  getAnalyticsSummary() {
    return masterAdminRequest<any>('/analytics/summary');
  },

  // --- RBAC Matrix ---
  getRoleMatrix() {
    return masterAdminRequest<{
      success: boolean;
      roles: AdminRoleName[];
      modules: AdminModuleId[];
      actions: PermissionAction[];
      matrix: RolePermissionsMatrix;
    }>('/roles/matrix');
  },

  updateRolePermissions(payload: {
    role: AdminRoleName;
    module?: AdminModuleId;
    actions?: PermissionAction[];
    permissions?: Partial<Record<AdminModuleId, PermissionAction[]>>;
  }) {
    return masterAdminRequest<any>('/roles/permissions', {
      method: 'PUT',
      body: payload,
      confirm: true,
    });
  },

  // --- Audit Logs & Version History ---
  getAuditLogs(filters?: {
    module?: string;
    actorEmail?: string;
    status?: string;
    search?: string;
    limit?: number;
  }) {
    return masterAdminRequest<{ success: boolean; count: number; logs: any[] }>(
      `/audit-logs${buildQueryString(filters)}`
    );
  },

  listVersions(domain?: VersionDomain | string) {
    return masterAdminRequest<{ success: boolean; count: number; snapshots: any[] }>(
      `/versions${buildQueryString({ domain })}`
    );
  },

  diffVersion(domain: VersionDomain | string, fromId: string, toId?: string) {
    return masterAdminRequest<any>(
      `/versions/diff${buildQueryString({ domain, fromId, toId })}`
    );
  },

  restoreVersion(id: string, opts?: { force?: boolean; forceConfirm?: boolean; confirm?: boolean }) {
    const forceConfirm = Boolean(opts?.forceConfirm ?? opts?.force ?? opts?.confirm);
    return masterAdminRequest<any>(`/versions/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
      body: { forceConfirm },
      confirm: forceConfirm,
    });
  },

  // --- CMS Articles ---
  listCmsArticles(filters?: {
    status?: CmsArticleStatus | 'all';
    format?: EditorialFormat | 'all';
    category?: string;
    language?: 'ar' | 'en' | 'all';
    search?: string;
    page?: number;
    limit?: number;
  }) {
    return masterAdminRequest<{
      success: boolean;
      items: CmsArticleRecord[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/cms/articles${buildQueryString(filters)}`);
  },

  createCmsArticle(payload: Partial<CmsArticleRecord>) {
    return masterAdminRequest<{ success: boolean; article: CmsArticleRecord; qualityChecks: any }>(
      '/cms/articles',
      { method: 'POST', body: payload }
    );
  },

  updateCmsArticle(id: string, payload: Partial<CmsArticleRecord>) {
    return masterAdminRequest<{ success: boolean; article: CmsArticleRecord }>(
      `/cms/articles/${encodeURIComponent(id)}`,
      { method: 'PUT', body: payload }
    );
  },

  publishCmsArticle(id: string) {
    return masterAdminRequest<{ success: boolean; article: CmsArticleRecord; qualityChecks: any }>(
      `/cms/articles/${encodeURIComponent(id)}/publish`,
      { method: 'POST' }
    );
  },

  approveCmsArticle(id: string, note?: string) {
    return masterAdminRequest<{ success: boolean; article: CmsArticleRecord }>(
      `/cms/articles/${encodeURIComponent(id)}/approve`,
      { method: 'POST', body: note !== undefined ? { note } : {} }
    );
  },

  scheduleCmsArticle(id: string, scheduledAt: string) {
    return masterAdminRequest<{ success: boolean; article: CmsArticleRecord }>(
      `/cms/articles/${encodeURIComponent(id)}/schedule`,
      { method: 'POST', body: { scheduledAt } }
    );
  },

  bulkCmsAction(
    ids: string[],
    action: 'publish' | 'archive' | 'delete' | 'approve' | 'draft',
    note?: string
  ) {
    return masterAdminRequest<{ success: boolean; affected: number; items: CmsArticleRecord[] }>(
      '/cms/articles/bulk',
      { method: 'POST', body: { ids, action, note } }
    );
  },

  deleteCmsArticle(id: string) {
    return masterAdminRequest<{ success: boolean }>(
      `/cms/articles/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  // --- Website Content & Page Builder ---
  getWebsiteContent() {
    return masterAdminRequest<{ success: boolean; pages: any[] }>('/website-content');
  },

  saveWebsiteContent(pageId: string, payload: any, opts?: { confirm?: boolean }) {
    const confirm = Boolean(opts?.confirm || payload?.allowLockedOverride);
    return masterAdminRequest<{ success: boolean; page: any }>(
      `/website-content/${encodeURIComponent(pageId)}`,
      { method: 'PUT', body: payload, confirm }
    );
  },

  getPageBuilderPages() {
    return masterAdminRequest<{ success: boolean; pages: any[] }>('/page-builder');
  },

  savePageBuilderPage(pageId: string, payload: any, opts?: { confirm?: boolean }) {
    const confirm = Boolean(opts?.confirm || payload?.allowLockedOverride);
    return masterAdminRequest<{ success: boolean; page: any }>(
      `/page-builder/${encodeURIComponent(pageId)}`,
      { method: 'PUT', body: payload, confirm }
    );
  },

  // --- Design Theme Manager ---
  getDesignState() {
    return masterAdminRequest<{
      success: boolean;
      draft: DesignTokensConfig;
      live: DesignTokensConfig;
      snapshots: any[];
    }>('/design');
  },

  validatePalette(palette: Record<string, string>) {
    return masterAdminRequest<{
      success: boolean;
      valid: boolean;
      rejected: Array<{ token: string; value: string; reason: string }>;
    }>('/design/validate-palette', {
      method: 'POST',
      body: { palette },
    });
  },

  saveDesignDraft(payload: Partial<DesignTokensConfig>) {
    return masterAdminRequest<{ success: boolean; draft: DesignTokensConfig; live: DesignTokensConfig }>(
      '/design/draft',
      { method: 'PUT', body: payload }
    );
  },

  publishDesign(summary?: string) {
    return masterAdminRequest<any>('/design/publish', {
      method: 'POST',
      body: summary ? { summary } : {},
    });
  },

  restoreDesignVersion(
    versionId: string,
    opts?: { force?: boolean; forceConfirm?: boolean; confirm?: boolean }
  ) {
    const forceConfirm = Boolean(opts?.forceConfirm ?? opts?.force ?? opts?.confirm);
    return masterAdminRequest<any>(`/design/restore/${encodeURIComponent(versionId)}`, {
      method: 'POST',
      body: { forceConfirm },
      confirm: forceConfirm,
    });
  },

  // --- Navigation ---
  getNavigation() {
    return masterAdminRequest<{ success: boolean; navigation: any; allowedRoutes: string[] }>(
      '/navigation'
    );
  },

  validateNavDestination(destination: string) {
    return masterAdminRequest<{ success: boolean; valid: boolean; reason?: string }>(
      '/navigation/validate',
      { method: 'POST', body: { destination } }
    );
  },

  saveNavigation(payload: any) {
    return masterAdminRequest<{ success: boolean; navigation: any }>('/navigation', {
      method: 'PUT',
      body: payload,
    });
  },

  // --- Media Library ---
  listMedia(filters?: { folder?: string; search?: string; type?: string }) {
    return masterAdminRequest<{ success: boolean; count: number; assets: any[] }>(
      `/media${buildQueryString(filters)}`
    );
  },

  getUnusedMedia() {
    return masterAdminRequest<{ success: boolean; count: number; assets: any[] }>('/media/unused');
  },

  getMediaUsage(url: string) {
    return masterAdminRequest<{ success: boolean; url: string; usedIn: any[] }>(
      `/media/usage${buildQueryString({ url })}`
    );
  },

  uploadOrRegisterMedia(payload: {
    fileName: string;
    url: string;
    folder?: string;
    mimeType?: string;
    altAr?: string;
    altEn?: string;
    captionAr?: string;
    svgContent?: string;
    base64Data?: string;
  }) {
    return masterAdminRequest<{ success: boolean; asset: any }>('/media', {
      method: 'POST',
      body: payload,
    });
  },

  updateMedia(id: string, payload: { altAr?: string; altEn?: string; captionAr?: string; folder?: string }) {
    return masterAdminRequest<{ success: boolean; asset: any }>(
      `/media/${encodeURIComponent(id)}`,
      { method: 'PUT', body: payload }
    );
  },

  replaceMedia(id: string, payload: { url: string; fileName?: string; mimeType?: string }) {
    return masterAdminRequest<{ success: boolean; asset: any }>(
      `/media/${encodeURIComponent(id)}/replace`,
      { method: 'POST', body: payload }
    );
  },

  deleteMedia(
    id: string,
    opts?: { replacementUrl?: string; forceConfirm?: boolean; deleteFileFromDisk?: boolean }
  ) {
    const qs = buildQueryString({
      replacementUrl: opts?.replacementUrl,
      force: opts?.forceConfirm ? 'true' : undefined,
      deleteFile: opts?.deleteFileFromDisk ? 'true' : undefined,
    });
    return masterAdminRequest<any>(`/media/${encodeURIComponent(id)}${qs}`, {
      method: 'DELETE',
      body: opts,
    });
  },

  // --- SEO & Translations ---
  getSeoOverrides() {
    return masterAdminRequest<{ success: boolean; seo: any }>('/seo');
  },

  saveSeoOverride(payload: any) {
    return masterAdminRequest<{ success: boolean; override: any }>('/seo', {
      method: 'POST',
      body: payload,
    });
  },

  deleteSeoOverride(id: string) {
    return masterAdminRequest<{ success: boolean }>(`/seo/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  getTranslations(filters?: {
    namespace?: string;
    language?: string;
    status?: string;
    search?: string;
  }) {
    return masterAdminRequest<{ success: boolean; count: number; entries: any[] }>(
      `/translations${buildQueryString(filters)}`
    );
  },

  upsertTranslation(payload: any) {
    return masterAdminRequest<{ success: boolean; entry: any }>('/translations', {
      method: 'POST',
      body: payload,
    });
  },

  updateTranslationStatus(
    key: string,
    payload: { lang: string; status: string; text?: string }
  ) {
    return masterAdminRequest<{ success: boolean; entry: any }>(
      `/translations/${encodeURIComponent(key)}/status`,
      { method: 'PATCH', body: payload }
    );
  },

  // --- Platform Config, Secrets, Ads, Downloads, Notifications ---
  getPlatformConfig() {
    return masterAdminRequest<{ success: boolean; config: any }>('/platform-config');
  },

  savePlatformConfig(payload: any) {
    return masterAdminRequest<{ success: boolean; config: any }>('/platform-config', {
      method: 'PUT',
      body: payload,
    });
  },

  getSecretsStatus() {
    return masterAdminRequest<{ success: boolean; secrets: any[] }>('/secrets-status');
  },

  getAds() {
    return masterAdminRequest<{ success: boolean; adSlots: any[]; banners: any[] }>('/ads');
  },

  saveAds(payload: { adSlots?: any[]; banners?: any[] }) {
    return masterAdminRequest<{ success: boolean; adSlots: any[]; banners: any[] }>('/ads', {
      method: 'PUT',
      body: payload,
    });
  },

  getAppDownloads() {
    return masterAdminRequest<{ success: boolean; appDownloads: any }>('/app-downloads');
  },

  saveAppDownloads(payload: any) {
    return masterAdminRequest<{ success: boolean; appDownloads: any }>('/app-downloads', {
      method: 'PUT',
      body: payload,
    });
  },

  getNotificationTemplates() {
    return masterAdminRequest<{ success: boolean; templates: any[] }>('/notifications/templates');
  },

  saveNotificationTemplates(templates: any[] | { templates: any[] }) {
    const body = Array.isArray(templates) ? { templates } : templates;
    return masterAdminRequest<{ success: boolean; templates: any[] }>('/notifications/templates', {
      method: 'PUT',
      body,
    });
  },

  // --- Automated Newsroom ---
  getNewsroomSources() {
    return masterAdminRequest<{ success: boolean; sources: any[] }>('/newsroom/sources');
  },

  upsertNewsroomSource(payload: any) {
    return masterAdminRequest<{ success: boolean; source: any }>('/newsroom/sources', {
      method: 'POST',
      body: payload,
    });
  },

  toggleNewsroomSource(id: string, enabled: boolean) {
    return masterAdminRequest<{ success: boolean; source: any }>(
      `/newsroom/sources/${encodeURIComponent(id)}/toggle`,
      { method: 'PATCH', body: { enabled } }
    );
  },

  deleteNewsroomSource(id: string) {
    return masterAdminRequest<{ success: boolean }>(
      `/newsroom/sources/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  runNewsroomScan(payload?: { sourceIds?: string[]; dryRun?: boolean; fixtureItems?: any[] }) {
    return masterAdminRequest<any>('/newsroom/scan', {
      method: 'POST',
      body: payload || {},
    });
  },

  getNewsroomCandidates(filters?: { status?: string; sourceId?: string; limit?: number }) {
    return masterAdminRequest<{
      success: boolean;
      count: number;
      supportedFormats: EditorialFormat[];
      candidates: any[];
    }>(`/newsroom/candidates${buildQueryString(filters)}`);
  },

  updateCandidateStatus(id: string, verificationStatus: string, note?: string) {
    return masterAdminRequest<{ success: boolean; candidate: any }>(
      `/newsroom/candidates/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: { verificationStatus, note } }
    );
  },

  composeCandidate(
    id: string,
    payload?: { format?: EditorialFormat | string; language?: 'ar' | 'en'; publishIfVerified?: boolean }
  ) {
    return masterAdminRequest<any>(
      `/newsroom/candidates/${encodeURIComponent(id)}/compose`,
      { method: 'POST', body: payload || {} }
    );
  },

  // --- Gold Publisher & Editorial Scheduler ---
  getGoldPublisherConfig() {
    return masterAdminRequest<{ success: boolean; config: any }>('/gold-publisher/config');
  },

  saveGoldPublisherConfig(payload: any) {
    return masterAdminRequest<{ success: boolean; config: any }>('/gold-publisher/config', {
      method: 'PUT',
      body: payload,
    });
  },

  generateGoldReports(payload?: {
    publishStatus?: 'draft' | 'published';
    fixturePrices?: any;
    dateKeyCairo?: string;
    reportKeys?: string[];
  }) {
    return masterAdminRequest<any>('/gold-publisher/generate', {
      method: 'POST',
      body: payload || {},
    });
  },

  getSchedulerJobs() {
    return masterAdminRequest<{ success: boolean; jobs: any[]; history: any[] }>('/scheduler/jobs');
  },

  getSchedulerHistory(limit?: number) {
    return masterAdminRequest<{ success: boolean; history: any[] }>(
      `/scheduler/history${buildQueryString({ limit })}`
    );
  },

  upsertSchedulerJob(payload: any) {
    return masterAdminRequest<{ success: boolean; job: any }>('/scheduler/jobs', {
      method: 'POST',
      body: payload,
    });
  },

  togglePauseSchedulerJob(id: string, paused: boolean) {
    return masterAdminRequest<{ success: boolean; job: any }>(
      `/scheduler/jobs/${encodeURIComponent(id)}/pause`,
      { method: 'PATCH', body: { paused } }
    );
  },

  runSchedulerJobNow(id: string, payload?: any) {
    return masterAdminRequest<{ success: boolean; run: any }>(
      `/scheduler/jobs/${encodeURIComponent(id)}/run`,
      { method: 'POST', body: payload || {} }
    );
  },

  recoverSchedulerJobs(payload?: { fixturePrices?: any; fixtureItems?: any[] }) {
    return masterAdminRequest<{ success: boolean; recoveredCount: number; runs: any[] }>(
      '/scheduler/recover',
      { method: 'POST', body: payload || {} }
    );
  },

  // --- Local AI Model Manager ---
  getLocalAiStatus() {
    return masterAdminRequest<any>('/local-ai/status');
  },

  updateLocalAiRuntime(payload: { ollamaEndpoint?: string; llamaCppEndpoint?: string }) {
    return masterAdminRequest<{ success: boolean; config: any }>('/local-ai/runtime', {
      method: 'PUT',
      body: payload,
    });
  },

  assignLocalAiTask(task: string, modelId: string) {
    return masterAdminRequest<{ success: boolean; config: any }>('/local-ai/assign', {
      method: 'PUT',
      body: { task, modelId },
    });
  },

  runLocalAiTest(task: string, promptInput?: string) {
    return masterAdminRequest<any>('/local-ai/run', {
      method: 'POST',
      body: { task, promptInput: promptInput ?? '' },
    });
  },

  // --- Encrypted Backup & Restore ---
  listBackups() {
    return masterAdminRequest<{ success: boolean; backups: any[] }>('/backups');
  },

  createBackup(payload?: { label?: string; domains?: string[] }) {
    return masterAdminRequest<{ success: boolean; backup: any }>('/backups', {
      method: 'POST',
      body: payload || {},
    });
  },

  previewBackup(id: string) {
    return masterAdminRequest<{ success: boolean; preview: any }>(
      `/backups/${encodeURIComponent(id)}/preview`
    );
  },

  restoreBackup(
    id: string,
    payload?: { selectedFiles?: string[]; createSafetySnapshotFirst?: boolean }
  ) {
    return masterAdminRequest<any>(`/backups/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
      body: payload || {},
      confirm: true,
    });
  },

  // --- Signals Emergency & Sanitized Domain Summaries ---
  getSignalsOverview() {
    return masterAdminRequest<{ success: boolean; config: any; totalSignals: number }>(
      '/signals/overview'
    );
  },

  updateSignalsEmergencyConfig(payload: { emergencyStop?: boolean; enabled?: boolean }) {
    return masterAdminRequest<{ success: boolean; config: any }>('/signals/emergency-config', {
      method: 'POST',
      body: payload,
      confirm: true,
    });
  },

  getUsersSummary() {
    return masterAdminRequest<{ success: boolean; count: number; users: any[] }>('/users/summary');
  },

  getMembershipsSummary() {
    return masterAdminRequest<{ success: boolean; plans: any[]; subscriptionsCount: number }>(
      '/memberships/summary'
    );
  },

  getPaymentsSummary() {
    return masterAdminRequest<{
      success: boolean;
      totalOrders: number;
      completedCount: number;
      orders: any[];
    }>('/payments/summary');
  },

  getAffiliateSummary() {
    return masterAdminRequest<{
      success: boolean;
      affiliatesTracked: number;
      commissionsOwnersCount: number;
      withdrawalsOwnersCount: number;
    }>('/affiliate/summary');
  },

  getChartAnalystSummary() {
    return masterAdminRequest<{ success: boolean; totalRuns: number; recentRuns: any[] }>(
      '/chart-analyst/summary'
    );
  },

  getMarketProvidersStatus() {
    return masterAdminRequest<{ success: boolean; marketProviders: any; providerKeys: any[] }>(
      '/market-providers/status'
    );
  },
};
