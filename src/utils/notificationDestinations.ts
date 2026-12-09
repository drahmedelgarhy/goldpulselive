/**
 * Shared Breaking Push Notification Destinations & Safe Deep-Link Sanitizer
 * -------------------------------------------------------------------------
 * Used identically on BOTH server (validation & payload construction) and
 * client/WebView/Service Worker (safe tap navigation across foreground,
 * background, and terminated cold-start states).
 */

export interface NotificationDestinationOption {
  id: string;
  path: string;
  labelAr: string;
  labelEn: string;
  descriptionAr: string;
  category: 'core' | 'markets' | 'tools' | 'community';
  isDefault?: boolean;
}

export const DEFAULT_NOTIFICATION_DESTINATION = '/';

export const BREAKING_NOTIFICATION_DESTINATIONS: NotificationDestinationOption[] = [
  {
    id: 'home',
    path: '/',
    labelAr: 'الصفحة الرئيسية للتطبيق (الافتراضي)',
    labelEn: 'App Homepage (Default)',
    descriptionAr: 'فتح تطبيق نبض الذهب مباشر مباشرة على لوحة الأسواق الرئيسية',
    category: 'core',
    isDefault: true,
  },
  {
    id: 'gold_egypt',
    path: '/gold-prices/egypt',
    labelAr: 'أسعار الذهب في مصر',
    labelEn: 'Gold Prices (Egypt)',
    descriptionAr: 'جدول عيار 24 و21 و18 و14 والجنيه الذهب في مصر لحظيًا',
    category: 'markets',
  },
  {
    id: 'gold_global',
    path: '/gold-prices',
    labelAr: 'أسعار الذهب عالميًا (64+ دولة)',
    labelEn: 'Global Gold Prices',
    descriptionAr: 'أسعار الذهب في مصر والسعودية والإمارات والعالم',
    category: 'markets',
  },
  {
    id: 'silver',
    path: '/silver-prices',
    labelAr: 'أسعار الفضة',
    labelEn: 'Silver Prices',
    descriptionAr: 'أسعار الفضة عيار 999 و925 والسبائك وأونصة XAG/USD',
    category: 'markets',
  },
  {
    id: 'forex',
    path: '/forex',
    labelAr: 'أسعار الفوركس والعملات',
    labelEn: 'Forex & Currencies',
    descriptionAr: 'سعر الدولار USD/EGP وأزواج العملات العالمية الحية',
    category: 'markets',
  },
  {
    id: 'gold_index',
    path: '/gold-index',
    labelAr: 'مؤشر الذهب العالمي XAU/USD',
    labelEn: 'Global Gold Index (XAU/USD)',
    descriptionAr: 'مؤشر الأونصة العالمية والرسوم البيانية المباشرة',
    category: 'markets',
  },
  {
    id: 'bullion',
    path: '/bullion',
    labelAr: 'السبائك والجنيه الذهب',
    labelEn: 'Bullion & Gold Pound',
    descriptionAr: 'أسعار سبائك الذهب عيار 24 والجنيه الذهب',
    category: 'markets',
  },
  {
    id: 'technical_analysis',
    path: '/technical-analysis',
    labelAr: 'التحليل الفني واتجاه الذهب',
    labelEn: 'Technical Analysis & Gold Direction',
    descriptionAr: 'مؤشرات التحليل الفني وتوقعات اتجاه الذهب',
    category: 'tools',
  },
  {
    id: 'tools',
    path: '/tools',
    labelAr: 'حاسبات الذهب والمصنعية والزكاة',
    labelEn: 'Gold Calculators',
    descriptionAr: 'حاسبة المصنعية والدمغة وزكاة الذهب ومحول العملات',
    category: 'tools',
  },
  {
    id: 'signals',
    path: '/signals',
    labelAr: 'إشارات وتوصيات التداول',
    labelEn: 'Trading Signals',
    descriptionAr: 'صفحة إشارات التداول المباشرة',
    category: 'tools',
  },
  {
    id: 'chart_analyst',
    path: '/chart-analyst',
    labelAr: 'محلل الشارت بالذكاء الاصطناعي',
    labelEn: 'AI Chart Analyst',
    descriptionAr: 'تحليل الشارت والرسوم البيانية بالذكاء الاصطناعي',
    category: 'tools',
  },
  {
    id: 'news',
    path: '/news',
    labelAr: 'الأخبار الاقتصادية والسوق',
    labelEn: 'Market News',
    descriptionAr: 'أحدث أخبار الذهب والاقتصاد العالمي',
    category: 'community',
  },
  {
    id: 'community',
    path: '/community',
    labelAr: 'مجتمع نبض الذهب مباشر',
    labelEn: 'GoldPulse Live Community',
    descriptionAr: 'مناقشات وآراء المتداولين في المجتمع',
    category: 'community',
  },
  {
    id: 'al_sagha_stores',
    path: '/al-sagha/stores',
    labelAr: 'دليل متاجر الصاغة',
    labelEn: 'Al-Sagha Stores',
    descriptionAr: 'تصفح متاجر الصاغة المعتمدة والعروض',
    category: 'community',
  },
];

const ALLOWED_EXACT_ROUTES = new Set<string>(
  BREAKING_NOTIFICATION_DESTINATIONS.map((d) => d.path)
);

const ALLOWED_ROUTE_PREFIXES: string[] = [
  '/gold-prices/',
  '/silver-prices/',
  '/forex/',
  '/news/',
  '/articles/',
  '/tools/',
  '/community/',
  '/al-sagha/',
  '/crypto/',
  '/markets/',
  '/prices/',
  '/academy/',
  '/encyclopedia/',
];

/**
 * Sanitizes any notification tap destination into a safe internal GoldPulse Live path.
 * - Rejects external origins, javascript:/data: schemes, protocol-relative // URLs,
 *   whitespace/control chars, path traversal (..), and unknown garbage routes.
 * - Always safely falls back to '/' (App Homepage).
 */
export function sanitizeNotificationDestination(raw?: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_NOTIFICATION_DESTINATION;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 300) return DEFAULT_NOTIFICATION_DESTINATION;
  // Block control chars, backslashes, javascript/data/vbscript schemes, and protocol-relative URLs
  if (/[\u0000-\u001F\u007F\\]/.test(trimmed)) return DEFAULT_NOTIFICATION_DESTINATION;
  if (/^(javascript|data|vbscript|file|blob):/i.test(trimmed)) return DEFAULT_NOTIFICATION_DESTINATION;
  if (trimmed.startsWith('//')) return DEFAULT_NOTIFICATION_DESTINATION;

  let candidate = trimmed;
  if (/^https?:\/\//i.test(candidate)) {
    try {
      const parsed = new URL(candidate);
      const host = parsed.hostname.toLowerCase();
      const isTrustedHost =
        host === 'goldpulselive.com' ||
        host.endsWith('.goldpulselive.com') ||
        host === 'localhost' ||
        host === '127.0.0.1';
      if (!isTrustedHost) return DEFAULT_NOTIFICATION_DESTINATION;
      candidate = `${parsed.pathname || '/'}${parsed.search || ''}`;
    } catch {
      return DEFAULT_NOTIFICATION_DESTINATION;
    }
  }

  if (!candidate.startsWith('/')) {
    candidate = `/${candidate}`;
  }

  // Separate path & optional safe query string (strip hash/fragments)
  const hashIdx = candidate.indexOf('#');
  if (hashIdx >= 0) candidate = candidate.slice(0, hashIdx);
  const qIdx = candidate.indexOf('?');
  const rawPath = qIdx >= 0 ? candidate.slice(0, qIdx) : candidate;
  const rawSearch = qIdx >= 0 ? candidate.slice(qIdx) : '';

  // Reject path traversal or double slashes
  if (rawPath.includes('..') || rawPath.includes('//')) {
    return DEFAULT_NOTIFICATION_DESTINATION;
  }

  // Normalize trailing slash (except root '/')
  const normalizedPath =
    rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : '/';

  const lowerPath = normalizedPath.toLowerCase();
  const isAllowed =
    ALLOWED_EXACT_ROUTES.has(lowerPath) ||
    ALLOWED_ROUTE_PREFIXES.some((prefix) => lowerPath.startsWith(prefix) && lowerPath.length > prefix.length);

  if (!isAllowed) {
    return DEFAULT_NOTIFICATION_DESTINATION;
  }

  // Allow safe query strings without angle brackets or quotes
  const safeSearch =
    rawSearch && !/[<>"'`]/.test(rawSearch) && rawSearch.length <= 140 ? rawSearch : '';

  return `${normalizedPath}${safeSearch}`;
}

/**
 * Extracts and sanitizes the tap destination from any FCM / Web Push / Capacitor notification payload.
 * Never requires an articleId. Defaults to '/' (App Homepage).
 */
export function extractDestinationFromNotificationPayload(payload: any): string {
  if (!payload || typeof payload !== 'object') {
    return DEFAULT_NOTIFICATION_DESTINATION;
  }
  const nested = payload.data && typeof payload.data === 'object' ? payload.data : {};
  const notifNested =
    payload.notification?.data && typeof payload.notification.data === 'object'
      ? payload.notification.data
      : {};

  const candidates = [
    payload.destination,
    payload.route,
    payload.link,
    payload.url,
    nested.destination,
    nested.route,
    nested.link,
    nested.url,
    notifNested.destination,
    notifNested.route,
    notifNested.link,
    notifNested.url,
  ];

  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) {
      return sanitizeNotificationDestination(c);
    }
  }
  return DEFAULT_NOTIFICATION_DESTINATION;
}

export function getNotificationDestinationLabel(path: string, lang: 'ar' | 'en' = 'ar'): string {
  const clean = sanitizeNotificationDestination(path);
  const basePath = clean.split('?')[0].toLowerCase();
  const found = BREAKING_NOTIFICATION_DESTINATIONS.find((d) => d.path === basePath);
  if (found) return lang === 'en' ? found.labelEn : found.labelAr;
  return clean;
}
