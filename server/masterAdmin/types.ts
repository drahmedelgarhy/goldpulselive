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
  | 'roles_permissions'
  | 'al_sagha';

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

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  module: AdminModuleId | string;
  action: string;
  targetId?: string;
  previousValue?: any;
  newValue?: any;
  reason?: string;
  ip?: string;
  userAgent?: string;
  status: 'success' | 'denied' | 'failed';
}

export type VersionDomain =
  | 'cms'
  | 'page_builder'
  | 'design'
  | 'navigation'
  | 'seo'
  | 'translations'
  | 'system_config';

export interface VersionSnapshot<T = any> {
  id: string;
  domain: VersionDomain;
  versionNumber: number;
  createdAt: string;
  actorEmail: string;
  summary: string;
  stateHash: string;
  payload: T;
  diffSummary?: string[];
}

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

export interface CmsSourceRef {
  name: string;
  url: string;
  publishedAt?: string;
  verified?: boolean;
}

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
  sourceReferences: CmsSourceRef[];
  qualityChecks?: {
    passed: boolean;
    score: number;
    duplicateScore: number;
    issues: string[];
  };
  schemaType?: 'NewsArticle' | 'Article';
  schemaJsonLd?: Record<string, any>;
  publishingBucket?: DailyPublishingBucket;
  tenStageGate?: TenStageQualityReport;
  publicationKey?: string;
  reviewerNote?: string;
}

export interface PageSectionConfig {
  id: string;
  key: string;
  type: 'hero' | 'ticker' | 'prices_table' | 'cards' | 'banner' | 'faq' | 'news' | 'tools' | 'downloads' | 'custom';
  headingAr: string;
  headingEn: string;
  descriptionAr: string;
  descriptionEn: string;
  imageUrl?: string;
  iconName?: string;
  buttonLabelAr?: string;
  buttonLabelEn?: string;
  buttonDestination?: string;
  secondaryButtonLabelAr?: string;
  secondaryButtonDestination?: string;
  bgToken?: 'obsidian' | 'charcoal' | 'surface' | 'elevated';
  borderToken?: 'subtle' | 'silver' | 'gold-hairline';
  textToken?: 'white' | 'silver' | 'muted';
  spacing?: 'compact' | 'normal' | 'relaxed';
  alignment?: 'start' | 'center';
  visible: boolean;
  responsiveVisibility?: { desktop: boolean; tablet: boolean; mobile: boolean };
  order: number;
  scheduledAt?: string | null;
  cards?: Array<{
    id: string;
    titleAr: string;
    titleEn?: string;
    descriptionAr?: string;
    iconName?: string;
    destination?: string;
  }>;
}

export interface PageBuilderPage {
  id: string;
  pageType: string;
  routePath: string;
  titleAr: string;
  titleEn: string;
  lockedDesign?: boolean;
  sections: PageSectionConfig[];
  updatedAt: string;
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

export interface NavLinkConfig {
  id: string;
  labelAr: string;
  labelEn: string;
  destination: string;
  iconName?: string;
  visible: boolean;
  order: number;
  lockedOrder?: boolean;
  external?: boolean;
  requiredRole?: string;
  category?: string;
}

export interface NavigationConfigStore {
  headerLinks: NavLinkConfig[];
  mobileBottomNav: NavLinkConfig[];
  drawerCategories: Array<{
    id: string;
    titleAr: string;
    titleEn: string;
    order: number;
    visible: boolean;
    items: NavLinkConfig[];
  }>;
  footerGroups: Array<{
    id: string;
    titleAr: string;
    titleEn: string;
    items: NavLinkConfig[];
  }>;
  updatedAt: string;
}

export interface MediaAssetRecord {
  id: string;
  fileName: string;
  url: string;
  folder: string;
  mimeType: string;
  ext: string;
  sizeBytes: number;
  width?: number | null;
  height?: number | null;
  altAr: string;
  altEn?: string;
  captionAr?: string;
  optimized: boolean;
  previousUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TranslationEntry {
  key: string;
  namespace: string;
  sourceAr: string;
  sourceEn: string;
  translations: Record<
    string,
    {
      text: string;
      status: 'missing' | 'machine_draft' | 'reviewed' | 'approved' | 'published';
      updatedAt?: string;
    }
  >;
}

export interface NotificationTemplateRecord {
  id: string;
  channel: 'in_app' | 'web_push' | 'trading_signal' | 'price_alert' | 'editorial' | 'membership' | 'system';
  key: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  enabled: boolean;
  audience: 'all' | 'free' | 'pro' | 'royal' | 'admin';
  updatedAt: string;
}

export interface PlatformConfigStore {
  featureFlags: Record<string, boolean>;
  featureFlagAudit?: Record<string, { value: boolean; updatedAt: string; updatedBy: string }>;
  maintenanceMode: { enabled: boolean; messageAr: string; messageEn: string };
  defaultLanguage: 'ar' | 'en';
  timezone: string;
  displayLimits: {
    homepageNewsCount: number;
    signalsPreviewCount: number;
    cryptoCoinsLimit: number;
    articlesPerPage: number;
  };
  marketProviders: {
    primaryGold: string;
    primaryCrypto: string;
    fxProvider: string;
    allowMockFallback: false;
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
  branding?: {
    logoHorizontalUrl: string;
    logoIconUrl: string;
    updatedAt: string;
  };
  googleIntegrations?: {
    ga4MeasurementId: string;
    gtmContainerId: string;
    gtmEnabled: boolean;
    gscVerificationToken: string;
    updatedAt: string;
  };
  notificationTemplates: NotificationTemplateRecord[];
  updatedAt: string;
}

export interface NewsSourceRecord {
  id: string;
  name: string;
  website: string;
  endpoint: string;
  sourceKind: 'gdelt' | 'rss' | 'official_json';
  language: 'ar' | 'en';
  region: string;
  categories: string[];
  pollingMinutes: number;
  lastCheckedAt?: string | null;
  lastSuccessAt?: string | null;
  healthStatus: 'healthy' | 'degraded' | 'offline' | 'untested';
  usageRestriction: string;
  enabled: boolean;
}

export interface NewsDiscoveryCandidate {
  id: string;
  sourceId: string;
  sourceName: string;
  title: string;
  url: string;
  publishedAt: string;
  snippet: string;
  category: string;
  corroboratedBy: string[];
  verificationStatus: 'pending' | 'verified_multi_source' | 'awaiting_review' | 'duplicate' | 'rejected';
  rejectionReason?: string;
  duplicateOfId?: string | null;
  numericClaims: string[];
  conflicts: string[];
  draftArticleId?: string | null;
  createdAt: string;
}

export interface GoldPublisherConfig {
  enabled: boolean;
  autoPublishEnabled?: boolean;
  publishTimeCairo: string; // HH:mm e.g. '00:05'
  timezone: 'Africa/Cairo';
  frequency: 'daily' | 'weekly';
  unavailableDataPolicy: 'skip' | 'publish_notice';
  taxDisclaimer: string;
  countrySlugs: string[];
  targetReports: Array<{
    key: string;
    scope: 'egypt' | 'saudi-arabia' | 'uae' | 'united-states' | 'arab-countries' | 'global';
    language: 'ar' | 'en';
    titleTemplate: string;
    enabled: boolean;
  }>;
  seoKeywords: string[];
  defaultFeaturedImage: string;
}

export interface EditorialJobRecord {
  id: string;
  nameAr: string;
  nameEn: string;
  jobType:
    | 'gold_daily'
    | 'news_discovery'
    | 'daily_publishing_cycle'
    | 'weekly_review'
    | 'monthly_review'
    | 'custom_campaign';
  cadence: 'daily' | 'weekly' | 'monthly' | 'interval' | 'once';
  timeCairo?: string;
  intervalMinutes?: number;
  timezone: 'Africa/Cairo';
  windowStartHour?: number;
  windowEndHour?: number;
  skipWeekends?: boolean;
  holidaysIso?: string[];
  maxRetries: number;
  paused: boolean;
  lastRunAt?: string | null;
  lastSuccessAt?: string | null;
  nextRunAt: string;
  lastError?: string | null;
  retryCount: number;
  lastResultSummary?: string | null;
}

export interface EditorialJobRun {
  id: string;
  jobId: string;
  startedAt: string;
  finishedAt: string;
  status: 'success' | 'skipped' | 'failed';
  createdArticleIds: string[];
  skippedKeys: string[];
  error?: string | null;
}

export interface LocalAiModelConfig {
  runtimePreferences: {
    ollamaEndpoint: string;
    llamaCppEndpoint: string;
    allowPaidApis: false;
  };
  models: Array<{
    id: string;
    name: string;
    provider: 'ollama' | 'llama_cpp' | 'native_rule_engine';
    quantization?: string;
    minRamGB: number;
    minDiskGB: number;
    requiresGpu: boolean;
    status: 'available' | 'installed_offline' | 'not_installed' | 'built_in';
    capabilities: string[];
    avgLatencyMs: number;
    lastSuccessAt?: string | null;
    errorCount: number;
    lastError?: string | null;
  }>;
  taskAssignments: {
    news_discovery: string;
    arabic_writing: string;
    english_writing: string;
    editing: string;
    seo_metadata: string;
    duplicate_detection: string;
    translation: string;
    summarization: string;
  };
}

export type DailyPublishingBucket =
  | 'gold_silver_news'
  | 'market_analysis'
  | 'local_market_coverage'
  | 'educational_articles'
  | 'comparison_reports';

export type TenStageGateKey =
  | 'source_verification'
  | 'fact_verification'
  | 'originality_check'
  | 'duplicate_detection'
  | 'language_quality'
  | 'financial_accuracy'
  | 'seo_validation'
  | 'internal_link_validation'
  | 'schema_validation'
  | 'legal_and_risk_checks';

export interface TenStageGateCheck {
  stageNumber: number;
  key: TenStageGateKey;
  label: string;
  passed: boolean;
  score: number;
  details: string;
  issues: string[];
}

export interface TenStageQualityReport {
  passed: boolean;
  passedCount: number;
  totalStages: 10;
  overallScore: number;
  failedGates: TenStageGateKey[];
  reasons: string[];
  checks: TenStageGateCheck[];
  evaluatedAt: string;
}

export interface PublishingEnvironmentLockStatus {
  nodeEnv: string;
  isProduction: boolean;
  localAutoPublishEnabled: boolean;
  productionAutoPublishEnabled: boolean;
  allowProductionAutoPublishEnv: boolean;
  effectiveAutoPublishAllowed: boolean;
  targetStatusOnPass: 'published' | 'awaiting_review';
  lockReason: string;
}

export interface FailedQueueItemRecord {
  id: string;
  bucket: DailyPublishingBucket;
  dateKeyCairo: string;
  publicationKey: string;
  title: string;
  slug: string;
  stage: string;
  failedGates: TenStageGateKey[];
  reasons: string[];
  retryCount: number;
  createdAt: string;
  lastAttemptAt: string;
  payloadSnapshot: Partial<CmsArticleRecord>;
}

export interface BucketQuotaBreakdown {
  target: number;
  published: number;
  queuedForReview: number;
  failedGate: number;
  skippedUnavailableOrDuplicate: number;
  deficit: number;
  reasons: string[];
}

export interface DailyDeficitReport {
  id: string;
  dateKeyCairo: string;
  generatedAt: string;
  timezone: 'Africa/Cairo';
  target: number;
  publishedCount: number;
  queuedForReviewCount: number;
  deficitCount: number;
  deficitPolicy: 'honest_deficit_no_fabrication';
  bucketBreakdown: Record<DailyPublishingBucket, BucketQuotaBreakdown>;
  deficitReasons: string[];
}

export interface NewsroomPublishLogEntry {
  id: string;
  articleId: string;
  publicationKey: string;
  slug: string;
  title: string;
  bucket: DailyPublishingBucket;
  status: CmsArticleStatus;
  schemaType: 'NewsArticle' | 'Article';
  dateKeyCairo: string;
  cairoTimestamp: string;
  publishedAt: string;
  sourceUrls: string[];
  sourceNames: string[];
  aiModelUsed: string;
  aiProviderUsed: string;
  tenGateScorecard: {
    passed: boolean;
    passedCount: number;
    overallScore: number;
    gateResults: Record<TenStageGateKey, boolean>;
  };
  environmentMode: 'local' | 'production';
}
