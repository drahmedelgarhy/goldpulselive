import { adminService } from '../../../services/adminService';
import { authService } from '../../../services/authService';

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

export interface MasterApiError extends Error {
  status?: number;
  payload?: any;
}

export function getMasterAdminToken(): string | null {
  return authService.getAuthToken() || adminService.getAdminAuthToken();
}

export async function masterApiFetch<T = any>(
  path: string,
  opts?: { method?: string; body?: any; confirm?: boolean }
): Promise<T> {
  const token = getMasterAdminToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (opts?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (opts?.confirm) {
    headers['X-Admin-Confirm'] = 'CONFIRM';
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const res = await fetch(`/api/admin/master${normalizedPath}`, {
    method: opts?.method || 'GET',
    headers,
    body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok || (data && data.success === false)) {
    const err = new Error(
      data?.error || data?.message || `فشل الطلب (${res.status})`
    ) as MasterApiError;
    err.status = res.status;
    err.payload = data;
    throw err;
  }

  return data as T;
}

const ACCEPTED_ADMIN_ROLE_TOKENS = new Set([
  'super admin',
  'super_admin',
  'superadmin',
  'admin',
  'editor-in-chief',
  'editor_in_chief',
  'editor in chief',
  'chief editor',
  'editor',
  'content editor',
  'publisher',
  'moderator',
  'journalist',
  'writer',
  'reporter',
  'seo manager',
  'seo_manager',
  'seo',
  'marketing manager',
  'marketing_manager',
  'marketing',
  'affiliate manager',
  'affiliate_manager',
  'customer support',
  'customer_support',
  'support agent',
  'support',
  'analyst',
  'read-only auditor',
  'read_only_auditor',
  'readonly auditor',
  'auditor',
]);

export function isMasterAdminRoleUser(user: any): boolean {
  if (!user || typeof user !== 'object') return false;
  if (user.status === 'suspended' || user.status === 'banned') return false;
  if (user.isAdmin === true) return true;
  if (authService.isAdminUser(user)) return true;
  const norm = String(user.role || '').toLowerCase().replace(/\s+/g, ' ').trim();
  return ACCEPTED_ADMIN_ROLE_TOKENS.has(norm);
}

export const ALL_11_ROLES: { id: AdminRoleName; labelAr: string; descriptionAr: string }[] = [
  { id: 'Super Admin', labelAr: 'المالك الأعلى (Super Admin)', descriptionAr: 'صلاحيات كاملة غير قابلة للتعديل أو الإضعاف' },
  { id: 'Admin', labelAr: 'مدير النظام (Admin)', descriptionAr: 'إدارة شاملة للمحتوى والعمليات دون تعديل مصفوفة الصلاحيات' },
  { id: 'Editor-in-Chief', labelAr: 'رئيس التحرير', descriptionAr: 'اعتماد ونشر المحتوى وغرفة الأخبار ونشر الذهب' },
  { id: 'Editor', labelAr: 'محرر محتوى', descriptionAr: 'إنشاء وتعديل ومراجعة المسودات والوسائط' },
  { id: 'Journalist', labelAr: 'صحفي / كاتب', descriptionAr: 'إعداد المسودات ورفع الوسائط دون النشر النهائي' },
  { id: 'SEO Manager', labelAr: 'مدير السيو (SEO)', descriptionAr: 'البيانات الوصفية والروابط والترجمة والوصف' },
  { id: 'Marketing Manager', labelAr: 'مدير التسويق', descriptionAr: 'الإعلانات والإشعارات والتطبيقات والتحليلات' },
  { id: 'Affiliate Manager', labelAr: 'مدير التسويق بالعمولة', descriptionAr: 'شركاء العمولة والطلبات والتحليلات' },
  { id: 'Customer Support', labelAr: 'الدعم الفني', descriptionAr: 'متابعة حسابات الأعضاء والمدفوعات والتذاكر' },
  { id: 'Analyst', labelAr: 'محلل الأسواق والإشارات', descriptionAr: 'متابعة الإشارات ومحلل الشارت ومزودي السوق' },
  { id: 'Read-only Auditor', labelAr: 'مراقب تدقيق (للقراءة فقط)', descriptionAr: 'عرض وتصدير السجلات والتقارير فقط دون أي تعديل' },
];

export interface MasterModuleDefinition {
  num: number;
  moduleId: AdminModuleId;
  viewKey: string;
  group: 'command' | 'editorial' | 'design_seo' | 'commerce' | 'markets' | 'governance';
  labelAr: string;
  labelEn: string;
  tipAr: string;
}

export const MASTER_MODULES_26: MasterModuleDefinition[] = [
  { num: 1, moduleId: 'overview', viewKey: 'overview', group: 'command', labelAr: 'النظرة التنفيذية الشاملة', labelEn: 'Executive Overview', tipAr: 'مؤشرات المنصة الحية الصادقة من الخادم وحالة الأتمتة والذكاء المحلي.' },
  { num: 2, moduleId: 'website_content', viewKey: 'website-content', group: 'design_seo', labelAr: 'محتوى صفحات الموقع (17)', labelEn: 'Website Content', tipAr: 'تحرير نصوص وعناوين وأزرار كافة صفحات المنصة الـ 17 مع حماية الصفحة الرئيسية.' },
  { num: 3, moduleId: 'page_builder', viewKey: 'page-builder', group: 'design_seo', labelAr: 'منشئ الصفحات المرئي', labelEn: 'Page Builder', tipAr: 'ترتيب الأقسام بالسحب والإفلات، المعاينة عبر الأجهزة، وجدولة الأقسام واستعادة الإصدارات.' },
  { num: 4, moduleId: 'design_theme', viewKey: 'design-theme', group: 'design_seo', labelAr: 'مدير التصميم والسمات', labelEn: 'Design & Theme', tipAr: 'التحكم في رموز الألوان المعتمدة (الأسود، الفضي، الأبيض، الذهبي المعدني) مع الفحص الصارم.' },
  { num: 5, moduleId: 'navigation', viewKey: 'navigation', group: 'design_seo', labelAr: 'مدير القوائم والتنقل', labelEn: 'Navigation Manager', tipAr: 'تعديل قوائم الرأس وشريط الجوال (مع تثبيت الرئيسية في المنتصف) وقائمة الأقسام والفوتر.' },
  { num: 6, moduleId: 'media_library', viewKey: 'media-library', group: 'design_seo', labelAr: 'مكتبة الوسائط والأصول', labelEn: 'Media Library', tipAr: 'رفع صور WebP/PNG/JPG وملفات SVG المعقمة، استبدال آمن، وكشف التعارضات قبل الحذف.' },
  { num: 7, moduleId: 'cms_articles', viewKey: 'cms-articles', group: 'editorial', labelAr: 'نظام المقالات والأخبار (CMS)', labelEn: 'Articles & News CMS', tipAr: 'إدارة المقالات والتقارير والدروس عبر 7 حالات نشر وبوابة الجودة ذات الـ 11 معياراً.' },
  { num: 8, moduleId: 'automated_newsroom', viewKey: 'automated-newsroom', group: 'editorial', labelAr: 'غرفة الأخبار الآلية', labelEn: 'Automated Newsroom', tipAr: 'إدارة مصادر GDELT وRSS، المسح الدوري، التحقق ذو الـ 10 خطوات، والصياغة لـ 11 قالباً.' },
  { num: 9, moduleId: 'gold_publishing', viewKey: 'gold-publishing', group: 'editorial', labelAr: 'محرك نشر أسعار الذهب', labelEn: 'Gold Price Publisher', tipAr: 'النشر اليومي الساعة 12:05 ص بتوقيت القاهرة لـ 6 نطاقات مع منع التكرار وإقرار الضريبة.' },
  { num: 10, moduleId: 'seo', viewKey: 'seo-manager', group: 'design_seo', labelAr: 'إدارة السيو (SEO)', labelEn: 'SEO Management', tipAr: 'تخصيص العناوين الوصفية، Canonical، Robots، OpenGraph، والبيانات المنظمة لكل مسار.' },
  { num: 11, moduleId: 'translations', viewKey: 'translations', group: 'design_seo', labelAr: 'إدارة الترجمة (14 لغة)', labelEn: 'Translation Manager', tipAr: 'مقارنة النصوص العربية والإنجليزية واللغات الـ 14 ومنع نشر المسودات الآلية قبل المراجعة.' },
  { num: 12, moduleId: 'users', viewKey: 'users', group: 'commerce', labelAr: 'الأعضاء والمستخدمون', labelEn: 'Users Management', tipAr: 'عرض وإدارة حسابات الأعضاء، الحالة، والأدوار المعتمدة.' },
  { num: 13, moduleId: 'memberships', viewKey: 'memberships', group: 'commerce', labelAr: 'العضويات والاشتراكات', labelEn: 'Memberships & Plans', tipAr: 'إدارة باقات العضوية، الكوبونات، وحالة الاشتراكات الفعالة.' },
  { num: 14, moduleId: 'payments', viewKey: 'payments', group: 'commerce', labelAr: 'المدفوعات والتوكنز', labelEn: 'Payments & Tokens', tipAr: 'مراجعة طلبات الدفع وطلبات USDT وتوكنز الأعضاء.' },
  { num: 15, moduleId: 'affiliate', viewKey: 'affiliate', group: 'commerce', labelAr: 'التسويق بالعمولة', labelEn: 'Affiliate Program', tipAr: 'متابعة النقرات والعمولات وطلبات السحب للشركاء.' },
  { num: 16, moduleId: 'signals', viewKey: 'signals-control-center', group: 'markets', labelAr: 'إشارات التداول والتحكم', labelEn: 'Trading Signals', tipAr: 'إدارة ومراجعة إشارات التداول مع إبقاء النشر العام التلقائي مغلقاً للأمان.' },
  { num: 17, moduleId: 'chart_analyst', viewKey: 'ai-chart-analyst', group: 'markets', labelAr: 'محلل الشارت الفني', labelEn: 'Chart Analyst', tipAr: 'مراقبة تشغيل أداة تحليل الشارت وسجل الاستهلاك والتكوين.' },
  { num: 18, moduleId: 'market_providers', viewKey: 'market-providers', group: 'markets', labelAr: 'مزودو السوق وسلامة الإشارات', labelEn: 'Market Providers & Safety', tipAr: 'فحص صحة مزودي الذهب والفضة والعملات وإيقاف الطوارئ للإشارات (Paper Mode).' },
  { num: 19, moduleId: 'notifications', viewKey: 'notifications-center', group: 'governance', labelAr: 'مركز الإشعارات (7 قنوات)', labelEn: 'Notifications Center', tipAr: 'تعديل قوالب الإشعارات العربية والإنجليزية عبر القنوات السبع وفحص مفاتيح Push.' },
  { num: 20, moduleId: 'app_downloads', viewKey: 'app-downloads', group: 'governance', labelAr: 'مركز تحميل التطبيقات', labelEn: 'App Downloads', tipAr: 'تحديث روابط وإصدارات تطبيقات ويندوز وماك وأندرويد وiOS.' },
  { num: 21, moduleId: 'ads', viewKey: 'ads-center', group: 'governance', labelAr: 'إدارة الإعلانات والبنرات', labelEn: 'Ads & Banners', tipAr: 'التحكم في المساحات الإعلانية والبنرات المرتبطة بتكوين التشغيل الحي.' },
  { num: 22, moduleId: 'analytics', viewKey: 'master-analytics', group: 'command', labelAr: 'التحليلات والتقارير الصادقة', labelEn: 'Analytics & Reports', tipAr: 'تقارير الأداء الحقيقية من الخادم مع توضيح حالة اتصال GA4 و Search Console.' },
  { num: 23, moduleId: 'system_config', viewKey: 'system-config', group: 'governance', labelAr: 'إعدادات النظام والمفاتيح', labelEn: 'System Config & Secrets', tipAr: 'أعلام الميزات، وضع الصيانة، حدود العرض، وحالة المفاتيح السرية المقنّعة (Boolean).' },
  { num: 24, moduleId: 'audit_logs', viewKey: 'audit-logs', group: 'governance', labelAr: 'سجل التدقيق والإصدارات', labelEn: 'Audit Logs & Versions', tipAr: 'متابعة سجل التدقيق الكامل، مقارنة الفروقات، والتراجع عن الإصدارات السابقة.' },
  { num: 25, moduleId: 'backup_restore', viewKey: 'backup-restore', group: 'governance', labelAr: 'النسخ الاحتياطي المشفر', labelEn: 'Encrypted Backups', tipAr: 'إنشاء نسخ AES-256-GCM مشفرة ومعاينة الفروقات واستعادة إعدادات المحتوى بأمان.' },
  { num: 26, moduleId: 'roles_permissions', viewKey: 'roles-permissions', group: 'governance', labelAr: 'الأدوار والصلاحيات (RBAC)', labelEn: 'Roles & Permissions', tipAr: 'إدارة مصفوفة الصلاحيات عبر 11 دوراً و27 وحدة مع حماية دور Super Admin.' },
  { num: 27, moduleId: 'al_sagha', viewKey: 'al-sagha', group: 'commerce', labelAr: 'سوق الصاغة ودليل المحلات', labelEn: 'Al-Sagha Marketplace', tipAr: 'إدارة ومراجعة إعلانات الذهب المستعمل، توثيق المحلات والمستندات الخاصة، باقات المتاجر (99 ج.م/شهر)، والبلاغات.' },
  { num: 29, moduleId: 'analytics', viewKey: 'article-analytics', group: 'command', labelAr: 'تحليلات المقالات المتقدمة', labelEn: 'Article Analytics', tipAr: 'تحليل شامل لمشاهدات المقالات حسب الموقع وAndroid وiOS وحملات Push ومصادر الزيارات ومدة القراءة النشطة.' },
];

export const SUPPORTED_LANGUAGES_14: { code: string; nameAr: string; native: string }[] = [
  { code: 'ar', nameAr: 'العربية', native: 'العربية' },
  { code: 'en', nameAr: 'الإنجليزية', native: 'English' },
  { code: 'fr', nameAr: 'الفرنسية', native: 'Français' },
  { code: 'de', nameAr: 'الألمانية', native: 'Deutsch' },
  { code: 'es', nameAr: 'الإسبانية', native: 'Español' },
  { code: 'pt', nameAr: 'البرتغالية', native: 'Português' },
  { code: 'it', nameAr: 'الإيطالية', native: 'Italiano' },
  { code: 'tr', nameAr: 'التركية', native: 'Türkçe' },
  { code: 'ru', nameAr: 'الروسية', native: 'Русский' },
  { code: 'zh', nameAr: 'الصينية', native: '中文' },
  { code: 'ja', nameAr: 'اليابانية', native: '日本語' },
  { code: 'ko', nameAr: 'الكورية', native: '한국어' },
  { code: 'hi', nameAr: 'الهندية', native: 'हिन्दी' },
  { code: 'id', nameAr: 'الإندونيسية', native: 'Bahasa Indonesia' },
];

export const EDITORIAL_FORMATS_META: { id: EditorialFormat; labelAr: string; labelEn: string }[] = [
  { id: 'breaking_news', labelAr: 'خبر عاجل', labelEn: 'Breaking News' },
  { id: 'daily_market_news', labelAr: 'خبر سوق يومي', labelEn: 'Daily Market News' },
  { id: 'gold_analysis', labelAr: 'تحليل الذهب', labelEn: 'Gold Analysis' },
  { id: 'silver_analysis', labelAr: 'تحليل الفضة', labelEn: 'Silver Analysis' },
  { id: 'currency_report', labelAr: 'تقرير العملات', labelEn: 'Currency Report' },
  { id: 'stock_market_report', labelAr: 'تقرير الأسهم', labelEn: 'Stock Market Report' },
  { id: 'global_economic_report', labelAr: 'تقرير الاقتصاد الكلي', labelEn: 'Global Economic Report' },
  { id: 'weekly_review', labelAr: 'الحصاد الأسبوعي', labelEn: 'Weekly Review' },
  { id: 'monthly_review', labelAr: 'التقرير الشهري', labelEn: 'Monthly Review' },
  { id: 'country_gold_report', labelAr: 'تقرير ذهب دولة', labelEn: 'Country Gold Report' },
  { id: 'crypto_market_report', labelAr: 'تقرير العملات الرقمية', labelEn: 'Crypto Market Report' },
  { id: 'academy_lesson', labelAr: 'درس أكاديمي', labelEn: 'Academy Lesson' },
  { id: 'landing_page', labelAr: 'صفحة هبوط', labelEn: 'Landing Page' },
];

export const CMS_STATUS_META: Record<CmsArticleStatus, { labelAr: string; badgeClass: string }> = {
  draft: { labelAr: 'مسودة', badgeClass: 'bg-[#17171D] border-white/15 text-[#D4D7DE]' },
  awaiting_review: { labelAr: 'بانتظار المراجعة', badgeClass: 'bg-[#17171D] border-[#C9A24B]/35 text-[#F5F6F8]' },
  approved: { labelAr: 'معتمد', badgeClass: 'bg-[#17171D] border-[#D4D7DE]/40 text-[#F5F6F8]' },
  scheduled: { labelAr: 'مجدول', badgeClass: 'bg-[#17171D] border-[#C9A24B]/40 text-[#F5F6F8]' },
  published: { labelAr: 'منشور', badgeClass: 'bg-[#C9A24B]/15 border-[#C9A24B]/45 text-[#F5F6F8]' },
  archived: { labelAr: 'مؤرشف', badgeClass: 'bg-[#0A0A0D] border-white/10 text-[#8A8F99]' },
  rejected: { labelAr: 'مرفوض', badgeClass: 'bg-[#0A0A0D] border-[#8A8F99]/40 text-[#B0B5BF]' },
};

export const MASTER_UI = {
  card: 'bg-[#0A0A0D] border border-white/10 rounded-2xl',
  cardGoldBorder: 'bg-[#0A0A0D] border border-[#C9A24B]/35 rounded-2xl',
  surface: 'bg-[#111115] border border-white/10 rounded-xl',
  elevated: 'bg-[#17171D] border border-white/15 rounded-xl',
  input:
    'w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-[#F5F6F8] placeholder-[#8A8F99] focus:outline-none focus:border-[#C9A24B] transition-colors',
  btnGold:
    'px-4 py-2 rounded-xl bg-[#C9A24B] hover:brightness-110 text-[#050506] font-black text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50',
  btnSecondary:
    'px-3.5 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 hover:border-[#C9A24B]/35 text-[#F5F6F8] font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50',
  btnSubtle:
    'px-3 py-1.5 rounded-lg bg-[#17171D] hover:bg-[#1E1E26] border border-white/10 text-[#D4D7DE] hover:text-[#F5F6F8] font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50',
  pillActive:
    'bg-[#C9A24B]/15 border border-[#C9A24B]/45 text-[#F5F6F8]',
  pillInactive:
    'bg-[#111115] border border-white/10 text-[#B0B5BF] hover:text-[#F5F6F8] hover:border-white/20',
};
