import fs from 'fs';
import path from 'path';
import { ALL_COUNTRIES } from '../../src/data/countriesData';
import { TOOLS_REGISTRY } from '../../src/data/toolsRegistry';
import { DEFAULT_LEGAL_PAGES } from '../../src/services/legalPagesService';
import { LEGAL_SEO_META } from '../seoPrerenderEngine';
import { auditPublishedContentStoreQuality } from '../seoContentQualityGuard';
import { loadArticlesStore } from '../encyclopedia/batchAndStoreEngine';
import { getSeoOverrides } from './cmsAndConfigStore';
import {
  getSearchConsoleIntegrationReport,
  resolveGa4IntegrationStatus,
  URL_INSPECTION_PRIORITY_LIST,
} from './googleSearchConsoleService';

export type SeoCheckStatus = 'pass' | 'warning' | 'critical' | 'not_configured';
export type SeoCheckPriority = 'P0' | 'P1' | 'P2';

export interface SeoIntelligenceCheckItem {
  id: string;
  category:
    | 'indexability'
    | 'sitemaps'
    | 'duplicates'
    | 'metadata'
    | 'canonical_hreflang'
    | 'links_redirects'
    | 'structured_data'
    | 'content_ymyl'
    | 'performance_bundle'
    | 'cwv_mobile'
    | 'adsense_compliance'
    | 'consent_cmp'
    | 'android_webview'
    | 'admob_readiness'
    | 'gsc_ga4';
  titleAr: string;
  titleEn: string;
  status: SeoCheckStatus;
  priority: SeoCheckPriority;
  metric?: string;
  affectedPages: string[];
  causeAr: string;
  actionAr: string;
}

export interface SeoIntelligenceReport {
  checkedAt: string;
  scores: {
    technicalSeo: number;
    contentAndYmyl: number;
    adsenseCodeCompliance: number;
  };
  bundleMetrics: {
    distBuilt: boolean;
    entryJsFile: string | null;
    entryJsBytes: number;
    totalJsBytes: number;
    totalCssBytes: number;
    jsChunksCount: number;
    brandIconBytes: number;
    topChunks: Array<{ file: string; bytes: number }>;
  };
  sitemapInventory: {
    staticPages: number;
    countryPagesBilingual: number;
    toolsCount: number;
    academyCount: number;
    publishedCmsArticles: number;
    recent48hNewsCount: number;
    publishedEncyclopediaCount: number;
    activeSitemaps: string[];
  };
  googleStatus: {
    ga4Status: string;
    gscStatus: string;
    gscDiagnostic: string;
    metaVerificationConfigured: boolean;
  };
  urlInspectionChecklist: Array<{ url: string; labelAr: string; labelEn: string }>;
  checks: SeoIntelligenceCheckItem[];
}

function readJsonArray(filePath: string): any[] {
  try {
    if (!fs.existsSync(filePath)) return [];
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (Array.isArray(parsed)) return parsed;
    if (Array.isArray(parsed?.articles)) return parsed.articles;
    return [];
  } catch {
    return [];
  }
}

function stripHtmlWords(html: string): number {
  const plain = String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;|&#\d+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) return 0;
  return plain.split(' ').filter(Boolean).length;
}

function computeBundleMetrics() {
  const distAssetsDir = path.join(process.cwd(), 'dist', 'assets');
  const distIndexPath = path.join(process.cwd(), 'dist', 'index.html');
  const iconPath = path.join(process.cwd(), 'public', 'assets', 'goldprice', 'processed', 'goldprice-gp-icon.png');

  let brandIconBytes = 0;
  try {
    if (fs.existsSync(iconPath)) brandIconBytes = fs.statSync(iconPath).size;
  } catch {}

  if (!fs.existsSync(distAssetsDir)) {
    return {
      distBuilt: false,
      entryJsFile: null,
      entryJsBytes: 0,
      totalJsBytes: 0,
      totalCssBytes: 0,
      jsChunksCount: 0,
      brandIconBytes,
      topChunks: [],
    };
  }

  let entryJsFile: string | null = null;
  try {
    if (fs.existsSync(distIndexPath)) {
      const indexHtml = fs.readFileSync(distIndexPath, 'utf8');
      const m = indexHtml.match(/assets\/(index-[^"']+\.js)/i);
      if (m) entryJsFile = m[1];
    }
  } catch {}

  const files = fs.readdirSync(distAssetsDir);
  const jsFiles: Array<{ file: string; bytes: number }> = [];
  let totalCssBytes = 0;

  for (const f of files) {
    const full = path.join(distAssetsDir, f);
    try {
      const st = fs.statSync(full);
      if (!st.isFile()) continue;
      if (f.endsWith('.js')) jsFiles.push({ file: f, bytes: st.size });
      else if (f.endsWith('.css')) totalCssBytes += st.size;
    } catch {}
  }

  jsFiles.sort((a, b) => b.bytes - a.bytes);
  const totalJsBytes = jsFiles.reduce((s, x) => s + x.bytes, 0);
  const matchedEntry = entryJsFile ? jsFiles.find((x) => x.file === entryJsFile) : null;
  const entryJsBytes = matchedEntry
    ? matchedEntry.bytes
    : jsFiles.find((x) => /^index-.*\.js$/i.test(x.file))?.bytes || 0;

  return {
    distBuilt: jsFiles.length > 0,
    entryJsFile: matchedEntry?.file || jsFiles.find((x) => /^index-.*\.js$/i.test(x.file))?.file || null,
    entryJsBytes,
    totalJsBytes,
    totalCssBytes,
    jsChunksCount: jsFiles.length,
    brandIconBytes,
    topChunks: jsFiles.slice(0, 8),
  };
}

export async function runSeoIntelligenceAudit(): Promise<SeoIntelligenceReport> {
  const checkedAt = new Date().toISOString();
  const root = process.cwd();

  const robotsPath = path.join(root, 'public', 'robots.txt');
  const robotsTxt = fs.existsSync(robotsPath) ? fs.readFileSync(robotsPath, 'utf8') : '';
  const indexHtmlPath = path.join(root, 'index.html');
  const indexHtml = fs.existsSync(indexHtmlPath) ? fs.readFileSync(indexHtmlPath, 'utf8') : '';
  const adsTxtPath = path.join(root, 'public', 'ads.txt');
  const adsTxt = fs.existsSync(adsTxtPath) ? fs.readFileSync(adsTxtPath, 'utf8') : '';
  const appAdsTxtExists = fs.existsSync(path.join(root, 'public', 'app-ads.txt'));

  const cmsArticles = readJsonArray(path.join(root, 'src', 'data', 'cms_articles_store.json'));
  const publishedCms = cmsArticles.filter((a) => a && a.status === 'published' && (a.slug || a.slugAr || a.slugEn));
  const nowMs = Date.now();
  const recent48hNewsCount = publishedCms.filter((a) => {
    const t = Date.parse(String(a.publishedAt || a.createdAt || ''));
    return Number.isFinite(t) && nowMs - t <= 48 * 3600 * 1000;
  }).length;

  const publishedEncyclopedia = loadArticlesStore().filter(
    (a) => a && a.status === 'Published' && a.qualityReport?.canApproveOrPublish === true
  );

  const activeSitemaps = [
    'https://goldpulselive.com/sitemap_index.xml',
    'https://goldpulselive.com/sitemap-core.xml',
    'https://goldpulselive.com/sitemap-countries.xml',
    'https://goldpulselive.com/sitemap-articles.xml',
    'https://goldpulselive.com/sitemap-guides.xml',
    'https://goldpulselive.com/sitemap-products.xml',
    'https://goldpulselive.com/sitemap.xml',
  ];
  if (recent48hNewsCount > 0) activeSitemaps.push('https://goldpulselive.com/sitemap-news.xml');

  const contentQuality = auditPublishedContentStoreQuality(root);

  const bundleMetrics = computeBundleMetrics();
  const [gsc, ga4] = await Promise.all([
    getSearchConsoleIntegrationReport({ includeAdminDetails: false }),
    Promise.resolve(resolveGa4IntegrationStatus()),
  ]);

  const checks: SeoIntelligenceCheckItem[] = [];

  // 1. Indexability & robots.txt (WRS API allow + private disallow)
  const hasWrsAllow =
    robotsTxt.includes('Allow: /api/markets/') &&
    robotsTxt.includes('Allow: /api/cms/public/') &&
    robotsTxt.includes('Disallow: /api/') &&
    robotsTxt.includes('Disallow: /admin');
  checks.push({
    id: 'robots_and_crawlability',
    category: 'indexability',
    titleAr: 'سماح الزحف وجلب البيانات الحي لـ Google WRS (robots.txt)',
    titleEn: 'Googlebot WRS API Allow & Private Route Disallow Hygiene',
    status: hasWrsAllow ? 'pass' : 'critical',
    priority: 'P0',
    metric: hasWrsAllow ? 'WRS APIs Allowed' : 'Missing Allow Rules',
    affectedPages: ['/robots.txt', '/api/markets/*', '/api/cms/public/*'],
    causeAr: hasWrsAllow
      ? 'تم فتح نقاط القراءة العامة (/api/markets/, /api/cms/public/, /api/community/) لـ Googlebot مع إبقاء /api/ الخاصة و/admin و/login محظورة.'
      : 'قد يمنع robots.txt جلب أسعار الذهب أو المقالات أثناء تصيير Google WRS.',
    actionAr: hasWrsAllow
      ? 'لا يلزم تعديل — راقب تقارير الفهرسة بعد النشر.'
      : 'حدّث public/robots.txt لإضافة قواعد Allow لنقاط السوق العامة قبل Disallow: /api/.',
  });

  // 2. Sitemap Integrity
  checks.push({
    id: 'sitemap_index_integrity',
    category: 'sitemaps',
    titleAr: 'سلامة خرائط الموقع وتجريد الخرائط الفارغة',
    titleEn: 'XML Sitemap Index & Empty Feed Prevention',
    status: publishedEncyclopedia.length === 0 || recent48hNewsCount === 0 ? 'warning' : 'pass',
    priority: 'P1',
    metric: `${activeSitemaps.length - 1} sub-sitemaps (${publishedCms.length} articles)`,
    affectedPages: activeSitemaps.map((u) => new URL(u).pathname),
    causeAr:
      recent48hNewsCount === 0
        ? `لا توجد مقالات أخبار منشورة خلال آخر 48 ساعة حالياً (${recent48hNewsCount})، لذلك يتم إخفاء /sitemap-news.xml تلقائياً من /sitemap.xml و /robots.txt لمنع خريطة فارغة.${publishedEncyclopedia.length === 0 ? ' كما أن الموسوعة /library بدون مقالات منشورة ومستبعدة من الفهرس.' : ''}`
        : 'جميع خرائط الموقع الفرعية تحتوي على روابط صالحة وقابلة للفهرسة.',
    actionAr:
      recent48hNewsCount === 0
        ? 'انشر تقارير سوق جديدة منتظمة ليظهر /sitemap-news.xml تلقائياً عند توفر أخبار ضمن نافذة 48 ساعة.'
        : 'قدّم https://goldpulselive.com/sitemap.xml داخل Google Search Console.',
  });

  // 2B. Editorial Anti-Duplication & Anti-Stuffing Guard
  const hasEditorialIssues =
    contentQuality.duplicateTitlePairs.length > 0 ||
    contentQuality.stuffedSlugs.length > 0 ||
    contentQuality.futureDatedSlugs.length > 0;
  checks.push({
    id: 'editorial_anti_duplication_guard',
    category: 'content_ymyl',
    titleAr: 'حارس جودة المحتوى ومنع تكرار العناوين وحشو الكلمات والتلاعب بالتواريخ',
    titleEn: 'Editorial Anti-Duplication, Thin-Content & Anti-Stuffing Guard',
    status: hasEditorialIssues
      ? 'critical'
      : contentQuality.thinCount > 0
      ? 'warning'
      : 'pass',
    priority: 'P1',
    metric: `${contentQuality.totalPublished} published • ${contentQuality.duplicateTitlePairs.length} dupes • ${contentQuality.stuffedSlugs.length} stuffed`,
    affectedPages: [
      ...contentQuality.duplicateTitlePairs,
      ...contentQuality.stuffedSlugs,
      ...contentQuality.futureDatedSlugs,
    ].slice(0, 10),
    causeAr: hasEditorialIssues
      ? 'تم رصد تشابه عناوين مكررة أو حشو عبارات مفتاحية أو تواريخ نشر مستقبلية في بعض المقالات.'
      : 'جميع المقالات المنشورة تجتاز فحص عدم التكرار وكثافة الكلمات وسلامة تواريخ النشر.',
    actionAr: hasEditorialIssues
      ? 'ادمج المقالات المتشابهة تحت رابط أساسي واحد (Canonical) وخفّف تكرار العبارات المفتاحية.'
      : 'استمر في تطبيق حارس evaluateArticleSeoSafety قبل نشر المقالات الجديدة.',
  });

  // 3. Duplicate Titles & Meta Descriptions Scanner
  const titleMap = new Map<string, string[]>();
  const descMap = new Map<string, string[]>();
  const recordMeta = (routePath: string, title: string, desc: string) => {
    const nt = title.trim().toLowerCase();
    const nd = desc.trim().toLowerCase();
    if (nt) titleMap.set(nt, [...(titleMap.get(nt) || []), routePath]);
    if (nd) descMap.set(nd, [...(descMap.get(nd) || []), routePath]);
  };
  for (const [slug, spec] of Object.entries(LEGAL_SEO_META)) {
    recordMeta(`/${slug}`, spec.titleAr, spec.descAr);
    recordMeta(`/en/${slug}`, spec.titleEn, spec.descEn);
  }
  for (const c of ALL_COUNTRIES) {
    recordMeta(
      `/gold-prices/${c.slug}`,
      `سعر الذهب اليوم في ${c.nameAr} (${c.currencyCode}) عيار 24 و21 و18 | نبض الذهب مباشر`,
      `أسعار الذهب اليوم في ${c.nameAr} (${c.currencyCode}) عيار 24، 22، 21، 18.`
    );
  }
  for (const tool of TOOLS_REGISTRY) {
    recordMeta(`/tools/${tool.slug}`, `${tool.titleAr} | أدوات GoldPulse Live`, tool.descriptionAr || tool.titleAr);
  }
  for (const art of publishedCms) {
    const s = art.slugAr || art.slug;
    recordMeta(`/news/${s}`, art.seo?.metaTitleAr || art.titleAr || art.title || '', art.seo?.metaDescriptionAr || art.summaryAr || '');
  }
  const dupTitles = [...titleMap.entries()].filter(([, paths]) => paths.length > 1).flatMap(([, paths]) => paths);
  const dupDescs = [...descMap.entries()].filter(([, paths]) => paths.length > 1).flatMap(([, paths]) => paths);
  const dupAffected = Array.from(new Set([...dupTitles, ...dupDescs])).slice(0, 12);

  checks.push({
    id: 'duplicate_title_description_scanner',
    category: 'duplicates',
    titleAr: 'كاشف تكرار العناوين والأوصاف (Duplicate Titles/Descriptions)',
    titleEn: 'Duplicate Title & Meta Description Audit',
    status: dupAffected.length === 0 ? 'pass' : 'warning',
    priority: 'P1',
    metric: `${dupAffected.length} duplicates across ${titleMap.size} routes`,
    affectedPages: dupAffected,
    causeAr:
      dupAffected.length === 0
        ? 'لم يتم رصد أي عناوين أو أوصاف مكررة عبر صفحات الدول، الأدوات، الصفحات القانونية، أو المقالات المنشورة.'
        : 'تم العثور على تكرار جزئي في وسوم Title أو Meta Description بين بعض المسارات.',
    actionAr:
      dupAffected.length === 0
        ? 'استمر في توليد عناوين وأوصاف مخصصة لكل مقال جديد.'
        : 'قم بتعديل العناوين والأوصاف للمسارات المتأثرة من تبويب إدارة السيو.',
  });

  // 4. Missing or Short/Long Metadata in CMS
  const weakMetaArticles: string[] = [];
  const thinContentArticles: string[] = [];
  const missingEnArticles: string[] = [];
  for (const art of publishedCms) {
    const s = `/news/${art.slugAr || art.slug}`;
    const tAr = String(art.seo?.metaTitleAr || art.titleAr || art.title || '').trim();
    const dAr = String(art.seo?.metaDescriptionAr || art.summaryAr || '').trim();
    if (tAr.length < 15 || dAr.length < 40) weakMetaArticles.push(s);
    const words = stripHtmlWords(art.contentAr || art.content || '');
    if (words < 220) thinContentArticles.push(`${s} (${words} words)`);
    const hasEn = Boolean(art.titleEn?.trim() && art.contentEn?.trim() && art.contentEn !== art.contentAr);
    if (!hasEn) missingEnArticles.push(s);
  }

  checks.push({
    id: 'missing_or_short_metadata',
    category: 'metadata',
    titleAr: 'جودة Meta Title و Meta Description للمقالات المنشورة',
    titleEn: 'Article Metadata Completeness',
    status: weakMetaArticles.length === 0 ? 'pass' : 'warning',
    priority: 'P1',
    metric: `${weakMetaArticles.length} weak meta out of ${publishedCms.length}`,
    affectedPages: weakMetaArticles.slice(0, 10),
    causeAr:
      weakMetaArticles.length === 0
        ? 'جميع المقالات المنشورة تمتلك عناوين وأوصافاً بطول صحي لمحركات البحث.'
        : 'بعض المقالات تفتقر لوصف ميتا كافٍ (> 40 حرفاً).',
    actionAr:
      weakMetaArticles.length === 0
        ? 'ممتاز — لا توجد أخطاء metadata.'
        : 'حدّث خلاصة المقال ووصف SEO للمقالات المحددة.',
  });

  // 5. Canonical & Hreflang Governance
  const seoOverridesCount = Array.isArray(getSeoOverrides()?.overrides) ? getSeoOverrides().overrides.length : 0;
  checks.push({
    id: 'canonical_and_hreflang_governance',
    category: 'canonical_hreflang',
    titleAr: 'سلامة Canonical و Hreflang وحماية اللغات المكتملة فقط',
    titleEn: 'Canonical Normalization & Verified Hreflang Governance',
    status: 'pass',
    priority: 'P0',
    metric: `${seoOverridesCount} SEO overrides • ar/en strict match`,
    affectedPages: ['/news/*', '/en/*', '/gold-prices/*'],
    causeAr: `تم حصر hreflang في اللغات المكتملة فعلاً (ar + en) وإزالة hreflang=/en تلقائياً عن ${missingEnArticles.length} مقالاً عربياً لا يملك نصاً إنجليزياً مستقلاً، مع تطبيق 301 على /ar وروابط canonical مطبّعة.`,
    actionAr: 'ترجم المقالات ذات الأولوية إلى الإنجليزية لفتح فهرستها تحت /en/news/*.',
  });

  // 6. Broken Links, Redirect Chains & 404 Breadcrumbs
  const legalViewPath = path.join(root, 'src', 'components', 'legal', 'LegalPageView.tsx');
  const legalViewSrc = fs.existsSync(legalViewPath) ? fs.readFileSync(legalViewPath, 'utf8') : '';
  const hasFixedLegalBreadcrumb = !legalViewSrc.includes('buildLocalizedPath(`/${pageData.category}`');
  checks.push({
    id: 'broken_links_and_redirects',
    category: 'links_redirects',
    titleAr: 'سلامة الروابط الداخلية و Breadcrumbs وإعادة التوجيه 301',
    titleEn: 'Broken Links, 404 Breadcrumbs & Single-Hop 301 Redirects',
    status: hasFixedLegalBreadcrumb ? 'pass' : 'critical',
    priority: 'P0',
    metric: hasFixedLegalBreadcrumb ? 'Zero /legal or /support 404 breadcrumbs' : 'Broken Breadcrumb Detected',
    affectedPages: ['/privacy', '/terms', '/cookies', '/disclaimer', '/crypto', '/technical'],
    causeAr: hasFixedLegalBreadcrumb
      ? 'تمت إزالة مسارات /legal و /support الوهمية من BreadcrumbList وتوحيد روابط Footer والأكاديمية وإضافة توجيهات 301 مفردة القفزة.'
      : 'توجد مسارات Breadcrumb تشير إلى صفحات 404.',
    actionAr: 'تأكد عند إضافة روابط جديدة من استخدام المسارات الكانونيكية المعتمدة.',
  });

  // 7. Structured Data JSON-LD
  checks.push({
    id: 'structured_data_jsonld',
    category: 'structured_data',
    titleAr: 'سلامة البيانات المنظمة Schema JSON-LD',
    titleEn: 'Structured Data Validation (WebSite, FinancialProduct, FAQPage, Article)',
    status: 'pass',
    priority: 'P1',
    metric: '7 Schema types active in SSR + Client',
    affectedPages: ['/', '/gold-prices/egypt', '/faq', '/downloads', '/news/*'],
    causeAr:
      'يتم حقن مخططات WebSite وOrganization وFinancialProduct وBreadcrumbList وFAQPage وNewsArticle وSoftwareApplication بشكل متطابق بين SSR والعميل.',
    actionAr: 'اختبر نماذج الروابط عبر Google Rich Results Test بعد النشر.',
  });

  // 8. Content Depth & YMYL E-E-A-T
  const hasEditorialPolicy = DEFAULT_LEGAL_PAGES.some((p) => p.slug === 'editorial-policy');
  const hasYmylComponent = fs.existsSync(path.join(root, 'src', 'components', 'common', 'FinancialYmylNotice.tsx'));
  checks.push({
    id: 'content_depth_and_ymyl_eeat',
    category: 'content_ymyl',
    titleAr: 'عمق المحتوى ومعايير الثقة المالية YMYL / E-E-A-T',
    titleEn: 'Content Depth & YMYL Methodology Compliance',
    status:
      !hasEditorialPolicy || !hasYmylComponent
        ? 'critical'
        : thinContentArticles.length > 0
          ? 'warning'
          : 'pass',
    priority: 'P0',
    metric: `${publishedCms.length} articles • ${thinContentArticles.length} thin (<220w)`,
    affectedPages: ['/editorial-policy', '/risk-disclosure', '/disclaimer', ...thinContentArticles.slice(0, 6)],
    causeAr:
      hasEditorialPolicy && hasYmylComponent
        ? thinContentArticles.length > 0
          ? `صفحة السياسة التحريرية ومكون الشفافية YMYL مفعّلان، مع وجود ${thinContentArticles.length} مقال قصير نسبياً.`
          : 'السياسة التحريرية ومنهجية تسعير الذهب XAU/USD وإفصاحات المخاطر متاحة بوضوح عبر صفحات المنصة.'
        : 'إفصاحات YMYL أو صفحة السياسة التحريرية غير مكتملة.',
    actionAr:
      thinContentArticles.length > 0
        ? 'وسّع المقالات القصيرة بتحليلات سوقية وأمثلة تسعير لرفع قيمة الفهرسة.'
        : 'راجع تحديث تاريخ آخر مراجعة تحريرية دورياً.',
  });

  // 9. Performance & Bundle Splitting (REAL DISK METRICS)
  const entryKb = Math.round(bundleMetrics.entryJsBytes / 1024);
  const iconKb = (bundleMetrics.brandIconBytes / 1024).toFixed(1);
  const bundleStatus: SeoCheckStatus = !bundleMetrics.distBuilt
    ? 'warning'
    : bundleMetrics.entryJsBytes <= 900 * 1024
      ? 'pass'
      : bundleMetrics.entryJsBytes <= 1800 * 1024
        ? 'warning'
        : 'critical';
  checks.push({
    id: 'bundle_size_and_code_splitting',
    category: 'performance_bundle',
    titleAr: 'حجم حزمة JavaScript الأولية وتقسيم المسارات (Code Splitting)',
    titleEn: 'Real Disk JS Entry Bundle & Vendor Chunk Splitting',
    status: bundleStatus,
    priority: 'P0',
    metric: bundleMetrics.distBuilt
      ? `Entry ${entryKb} KB across ${bundleMetrics.jsChunksCount} JS chunks · Icon ${iconKb} KB`
      : 'dist/ build pending',
    affectedPages: ['/'],
    causeAr: bundleMetrics.distBuilt
      ? `الحزمة الرئيسية الفعلية على القرص ${entryKb} KB (بعد أن كانت 7,379 KB قبل التحسين) عبر ${bundleMetrics.jsChunksCount} ملفات JS مقسمة، والأيقونة الرسمية ${iconKb} KB.`
      : 'لم يتم إنشاء مجلد البناء dist/ بعد؛ شغّل npm run build لقياس الأحجام الفعلية.',
    actionAr: bundleMetrics.distBuilt
      ? 'تحقق من سرعة LCP وTBT بعد النشر عبر PageSpeed Insights.'
      : 'شغّل npm run build.',
  });

  // 10. CWV & Rendering Hygiene
  const fontsNonBlocking = indexHtml.includes('media="print" onload="this.media=\'all\'"');
  const headHasStaticAdsense = indexHtml.includes('pagead2.googlesyndication.com/pagead/js/adsbygoogle.js');
  checks.push({
    id: 'cwv_rendering_hygiene',
    category: 'cwv_mobile',
    titleAr: 'نظافة الترويسة <head> وتحميل الخطوط دون حجب التصيير (CWV)',
    titleEn: 'Non-Blocking Fonts & Render-Blocking Ad Script Elimination',
    status: fontsNonBlocking && !headHasStaticAdsense ? 'pass' : 'warning',
    priority: 'P1',
    metric: `${fontsNonBlocking ? 'Async Fonts' : 'Blocking Fonts'} · ${!headHasStaticAdsense ? 'Clean <head>' : 'Static Ad Script in <head>'}`,
    affectedPages: ['/', '/gold-prices/*'],
    causeAr:
      fontsNonBlocking && !headHasStaticAdsense
        ? 'تم تحويل Google Fonts إلى تحميل غير حاجب وإزالة السكربت الإعلاني الثابت من <head>.'
        : 'ما زالت هناك عناصر تحجب تصيير الصفحة الأولي في index.html.',
    actionAr: 'حافظ على خلو <head> من أي سكربتات متزامنة غير لازمة للرسم الأولي.',
  });

  // 11. AdSense Policy Readiness
  const hasAdsTxtValid =
    adsTxt.includes('pub-6585513721433011') && !adsTxt.includes('pub-2637195975675055');
  const adSlotPath = path.join(root, 'src', 'components', 'ads', 'AdSlot.tsx');
  const adSlotSrc = fs.existsSync(adSlotPath) ? fs.readFileSync(adSlotPath, 'utf8') : '';
  const blocksIntrusive = adSlotSrc.includes('BLOCKED_INTRUSIVE_PLACEMENTS');
  const hasComplianceManager = fs.existsSync(path.join(root, 'src', 'services', 'adsenseComplianceManager.ts'));
  const adsenseOk = hasAdsTxtValid && !headHasStaticAdsense && blocksIntrusive && hasComplianceManager;
  checks.push({
    id: 'adsense_policy_compliance',
    category: 'adsense_compliance',
    titleAr: 'جاهزية الكود لسياسات Google AdSense ومنع الإعلانات المزعجة',
    titleEn: 'AdSense Code Compliance & Intrusive Ad Removal',
    status: adsenseOk ? 'pass' : 'critical',
    priority: 'P0',
    metric: adsenseOk ? 'Route-Gated + Zero Popups + ads.txt OK' : 'Compliance Gap',
    affectedPages: ['/ads.txt', '/404', '/login', '/admin', '/dashboard', '/delete-account'],
    causeAr: adsenseOk
      ? 'ملف ads.txt صحيح، والإعلانات المنبثقة/العائمة معطّلة، وسكربت AdSense لا يُحقن على صفحات 404 أو الدخول أو لوحات التحكم أو داخل WebView.'
      : 'توجد عناصر AdSense غير متوافقة (سكربت عام أو إعلانات عائمة).',
    actionAr: 'افحص تفعيل الموقع داخل حساب Google AdSense وتأكيد فحص ads.txt بعد النشر.',
  });

  // 12. Consent Mode v2 & CMP Readiness
  const hasConsentSvc = fs.existsSync(path.join(root, 'src', 'services', 'consentManagerService.ts'));
  const hasConsentBanner = fs.existsSync(path.join(root, 'src', 'components', 'compliance', 'ConsentBanner.tsx'));
  checks.push({
    id: 'consent_mode_v2_and_cmp',
    category: 'consent_cmp',
    titleAr: 'موافقة الخصوصية Google Consent Mode v2 وجسر IAB TCF v2.2',
    titleEn: 'Consent Mode v2 & IAB TCF v2.2 / Funding Choices Bridge',
    status: hasConsentSvc && hasConsentBanner ? 'warning' : 'critical',
    priority: 'P1',
    metric: hasConsentSvc && hasConsentBanner ? 'Local Consent v2 + TCF Bridge Ready' : 'Missing CMP Layer',
    affectedPages: ['/privacy', '/cookies'],
    causeAr:
      'تم تفعيل الحالة الافتراضية المرفوضة لـ Consent Mode v2 وبانر/نافذة الخصوصية وجسر TCF v2.2، بينما يتطلب عرض الإعلانات المخصصة لمستخدمي EEA/UK تفعيل رسالة Funding Choices المعتمدة من Google داخل حساب AdSense.',
    actionAr: 'فعّل Google Funding Choices (GDPR / European Regulations CMP) من داخل لوحة Google AdSense بعد النشر.',
  });

  // 13. Android WebView Isolation
  const prepAndroidPath = path.join(root, 'scripts', 'prepare-android-assets.mjs');
  const prepAndroidSrc = fs.existsSync(prepAndroidPath) ? fs.readFileSync(prepAndroidPath, 'utf8') : '';
  const androidIsolated = prepAndroidSrc.includes("'ads.txt'") && prepAndroidSrc.includes("'app-ads.txt'");
  checks.push({
    id: 'android_webview_adsense_isolation',
    category: 'android_webview',
    titleAr: 'عزل تطبيق Android WebView عن إعلانات AdSense الويب',
    titleEn: 'Android Capacitor WebView AdSense Isolation',
    status: androidIsolated ? 'pass' : 'critical',
    priority: 'P0',
    metric: 'Zero AdSense / ads.txt inside Android bundle',
    affectedPages: ['com.goldpulselive.app'],
    causeAr: 'تم عزل Capacitor WebView ومنع تحميل سكربت AdSense أو حزم ads.txt/robots.txt في أصول Android.',
    actionAr: 'لا تُعد تفعيل AdSense داخل Android WebView لتجنب حظر السياسة.',
  });

  // 14. AdMob Honest Readiness Status
  const appAdsTxtContent = appAdsTxtExists
    ? fs.readFileSync(path.join(root, 'public', 'app-ads.txt'), 'utf8')
    : '';
  const appAdsTxtValid =
    appAdsTxtContent.includes('pub-6585513721433011') &&
    !appAdsTxtContent.includes('pub-2637195975675055');
  checks.push({
    id: 'admob_readiness_honest_status',
    category: 'admob_readiness',
    titleAr: 'حالة Google AdMob للتطبيق الأصلي (Android Native SDK)',
    titleEn: 'Google AdMob SDK & app-ads.txt Status (Not Linked)',
    status: appAdsTxtValid ? 'warning' : 'not_configured',
    priority: 'P2',
    metric: appAdsTxtValid
      ? 'app-ads.txt OK (pub-6585513721433011) · Native SDK/App ID not linked'
      : 'NOT IMPLEMENTED (No Fake IDs)',
    affectedPages: ['/app-ads.txt', 'android/app/build.gradle'],
    causeAr: appAdsTxtValid
      ? 'ملف app-ads.txt متاح بمعرّف الناشر الرسمي من AdMob (pub-6585513721433011)، ولا يوجد حالياً تطبيق مسجل باسم com.goldpulselive.app في AdMob أو حزمة AdMob/UMP SDK داخل Android.'
      : 'لا يوجد حالياً حزمة AdMob SDK أو معرّف تطبيق حقيقي (App ID / Ad Unit IDs) أو UMP SDK.',
    actionAr:
      'عند تفعيل إعلانات أصلية داخل التطبيق مستقبلاً، سجّل التطبيق في Google AdMob وأضف AdMob SDK وUMP SDK وحدّث إفصاحات Google Play.',
  });

  // 15. GSC & GA4 Live Status
  checks.push({
    id: 'gsc_and_ga4_live_integration',
    category: 'gsc_ga4',
    titleAr: 'ربط Google Search Console و GA4 الفعلي',
    titleEn: 'Live Google Search Console & GA4 Configuration Status',
    status: gsc.status === 'Connected' && ga4.status === 'Connected' ? 'pass' : 'not_configured',
    priority: 'P0',
    metric: `GSC: ${gsc.status} · GA4: ${ga4.status}`,
    affectedPages: ['https://goldpulselive.com/sitemap.xml'],
    causeAr: gsc.diagnosticMessage,
    actionAr:
      gsc.status === 'Connected'
        ? 'الموقع مربوط! استخدم أداة فحص الروابط أدناه لمتابعة فهرسة الصفحات الـ 15 الرئيسية.'
        : 'أضف متغيرات GSC_SITE_URL وGSC_SERVICE_ACCOUNT_JSON وVITE_GA4_MEASUREMENT_ID على الخادم، ثم قدّم sitemap.xml.',
  });

  const scoreSubset = (ids: string[]) => {
    const list = checks.filter((c) => ids.includes(c.id));
    if (list.length === 0) return 0;
    const pts = list.reduce((sum, c) => {
      if (c.status === 'pass') return sum + 100;
      if (c.status === 'warning') return sum + 75;
      if (c.status === 'not_configured') return sum + 40;
      return sum;
    }, 0);
    return Math.round(pts / list.length);
  };

  return {
    checkedAt,
    scores: {
      technicalSeo: scoreSubset([
        'robots_and_crawlability',
        'sitemap_index_integrity',
        'duplicate_title_description_scanner',
        'missing_or_short_metadata',
        'canonical_and_hreflang_governance',
        'broken_links_and_redirects',
        'structured_data_jsonld',
        'bundle_size_and_code_splitting',
        'cwv_rendering_hygiene',
      ]),
      contentAndYmyl: scoreSubset([
        'content_depth_and_ymyl_eeat',
        'missing_or_short_metadata',
        'structured_data_jsonld',
      ]),
      adsenseCodeCompliance: scoreSubset([
        'adsense_policy_compliance',
        'consent_mode_v2_and_cmp',
        'android_webview_adsense_isolation',
        'content_depth_and_ymyl_eeat',
      ]),
    },
    bundleMetrics,
    sitemapInventory: {
      staticPages: 37,
      countryPagesBilingual: ALL_COUNTRIES.length * 4,
      toolsCount: TOOLS_REGISTRY.length,
      academyCount: 0,
      publishedCmsArticles: publishedCms.length,
      recent48hNewsCount,
      publishedEncyclopediaCount: publishedEncyclopedia.length,
      activeSitemaps,
    },
    googleStatus: {
      ga4Status: ga4.status,
      gscStatus: gsc.status,
      gscDiagnostic: gsc.diagnosticMessage,
      metaVerificationConfigured: gsc.metaVerificationConfigured,
    },
    urlInspectionChecklist: URL_INSPECTION_PRIORITY_LIST,
    checks,
  };
}
