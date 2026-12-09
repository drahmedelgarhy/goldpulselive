import { safeSetLocalStorage } from '../utils/safeStorage';
import { newsService } from './newsService';
import { academyService } from './academyService';
import { ALL_COUNTRIES } from '../data/countriesData';
import { TOOLS_REGISTRY } from '../data/toolsRegistry';
import { masterApiFetch } from '../components/admin/master/masterApiClient';

export interface SitemapCounts {
  totalPages: number;
  staticPages: number;
  dynamicPages: number;
  postsCount: number;
  newsCount: number;
  analysisCount: number;
  academyCount: number;
  communityCount?: number;
  toolsCount: number;
  countriesCount: number;
  usersCount: number;
}

export interface SitemapConfigStore {
  domain: string;
  lastGeneratedAt: string;
  autoUpdateOnContentChange: boolean;
  pingGoogleOnUpdate: boolean;
  pingBingOnUpdate: boolean;
  robotsTxtContent: string;
  counts: SitemapCounts;
}

export type ServerSitemapKey =
  | 'index'
  | 'pages'
  | 'countries'
  | 'crypto'
  | 'tools'
  | 'academy'
  | 'articles'
  | 'sagha'
  | 'sitemap-news'
  | 'library'
  | 'news'
  | 'analysis'
  | 'posts'
  | 'users';

const STORAGE_KEY = 'goldpulse_sitemap_config_v3';
const BASE_DOMAIN = 'https://goldpulselive.com';

const DEFAULT_ROBOTS_TXT = `User-agent: *
Allow: /
Allow: /en/
Allow: /assets/
Allow: /brand/
Allow: /uploads/
Allow: /api/markets/
Allow: /api/market-history
Allow: /api/cms/public/
Allow: /api/news/feed
Allow: /api/encyclopedia/
Allow: /api/sagha/
Allow: /api/platform/runtime-config
Allow: /api/signals
Allow: /api/chart-analyst/demo-showcase
Disallow: /api/
Disallow: /admin
Disallow: /dashboard
Disallow: /profile
Disallow: /settings
Disallow: /checkout
Disallow: /login
Disallow: /register
Disallow: /forgot-password
Disallow: /reset-password
Disallow: /buy-tokens
Disallow: /tokens
Disallow: /buy-credits
Disallow: /delete-account
Disallow: /preview/
Disallow: /al-sagha/sell
Disallow: /al-sagha/edit-listing
Disallow: /al-sagha/register-shop
Disallow: /al-sagha/my-account
Disallow: /al-sagha/search

Sitemap: ${BASE_DOMAIN}/sitemap.xml
`;

const STATIC_ROUTES = [
  { path: '/', priority: '1.0', changefreq: 'hourly', nameAr: 'الصفحة الرئيسية' },
  { path: '/gold-prices', priority: '0.9', changefreq: 'hourly', nameAr: 'أسعار الذهب اليوم' },
  { path: '/gold-prices/egypt', priority: '1.0', changefreq: 'hourly', nameAr: 'أسعار الذهب في مصر' },
  { path: '/bullion', priority: '0.8', changefreq: 'daily', nameAr: 'مركز السبائك والمسكوكات الذهبية' },
  { path: '/gold-prices/compare', priority: '0.8', changefreq: 'hourly', nameAr: 'مقارنة أسعار الذهب بين الدول' },
  { path: '/gold-prices/history', priority: '0.85', changefreq: 'daily', nameAr: 'الأرشيف التاريخي لأسعار الذهب' },
  { path: '/silver-prices', priority: '0.8', changefreq: 'hourly', nameAr: 'أسعار الفضة' },
  { path: '/prices', priority: '0.9', changefreq: 'hourly', nameAr: 'الأسواق والعملات العالمية' },
  { path: '/cryptocurrencies', priority: '0.9', changefreq: 'hourly', nameAr: 'أسعار العملات الرقمية' },
  { path: '/signals', priority: '0.9', changefreq: 'hourly', nameAr: 'إشارات التداول' },
  { path: '/chart-analyst', priority: '0.8', changefreq: 'daily', nameAr: 'محلل الشارت الكمي' },
  { path: '/technical-analysis', priority: '0.7', changefreq: 'hourly', nameAr: 'التحليل الفني' },
  { path: '/calendar', priority: '0.7', changefreq: 'daily', nameAr: 'التقويم الاقتصادي للذهب' },
  { path: '/al-sagha', priority: '0.9', changefreq: 'hourly', nameAr: 'سوق الصاغة في مصر' },
  { path: '/news', priority: '0.8', changefreq: 'hourly', nameAr: 'الأخبار والتحليلات' },
  { path: '/academy', priority: '0.7', changefreq: 'weekly', nameAr: 'الأكاديمية التعليمية' },
  { path: '/downloads', priority: '0.6', changefreq: 'weekly', nameAr: 'مركز التحميلات' },
  { path: '/editorial-policy', priority: '0.5', changefreq: 'monthly', nameAr: 'السياسة التحريرية ومنهجية التسعير' },
  { path: '/about', priority: '0.5', changefreq: 'monthly', nameAr: 'عن منصة نبض الذهب مباشر' },
  { path: '/contact', priority: '0.5', changefreq: 'monthly', nameAr: 'تواصل معنا' },
  { path: '/faq', priority: '0.5', changefreq: 'monthly', nameAr: 'الأسئلة الشائعة' },
  { path: '/help-center', priority: '0.5', changefreq: 'monthly', nameAr: 'مركز المساعدة' },
  { path: '/privacy', priority: '0.4', changefreq: 'yearly', nameAr: 'سياسة الخصوصية وحماية البيانات' },
  { path: '/terms', priority: '0.4', changefreq: 'yearly', nameAr: 'شروط وبنود الاستخدام' },
  { path: '/cookies', priority: '0.4', changefreq: 'yearly', nameAr: 'سياسة ملفات تعريف الارتباط' },
  { path: '/disclaimer', priority: '0.4', changefreq: 'yearly', nameAr: 'إخلاء المسؤولية المالي' },
  { path: '/risk-disclosure', priority: '0.4', changefreq: 'yearly', nameAr: 'الإفصاح عن المخاطر المالية' },
  { path: '/refund-policy', priority: '0.4', changefreq: 'yearly', nameAr: 'سياسة الاسترداد والإلغاء' },
];

const TOOL_ROUTES = [
  { path: '/tools', priority: '0.8', changefreq: 'weekly', nameAr: 'أدوات وحاسبات الذهب والمال' },
  ...TOOLS_REGISTRY.map((t) => ({
    path: `/tools/${t.slug}`,
    priority: '0.75',
    changefreq: 'monthly',
    nameAr: t.titleAr,
  })),
];

type Listener = () => void;
const listeners: Set<Listener> = new Set();

class SitemapService {
  private config: SitemapConfigStore;

  constructor() {
    this.config = this.loadConfig();
    this.rebuildAllSitemaps();
  }

  private loadConfig(): SitemapConfigStore {
    try {
      const stored = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed to load sitemap configuration', e);
    }
    return {
      domain: BASE_DOMAIN,
      lastGeneratedAt: new Date().toISOString(),
      autoUpdateOnContentChange: true,
      pingGoogleOnUpdate: false,
      pingBingOnUpdate: false,
      robotsTxtContent: DEFAULT_ROBOTS_TXT,
      counts: {
        totalPages: 0,
        staticPages: STATIC_ROUTES.length,
        dynamicPages: 0,
        postsCount: 0,
        newsCount: 0,
        analysisCount: 0,
        academyCount: 0,
        communityCount: 0,
        toolsCount: TOOL_ROUTES.length,
        countriesCount: ALL_COUNTRIES.length * 4,
        usersCount: 0,
      },
    };
  }

  public saveConfig(newConfig: Partial<SitemapConfigStore>): SitemapConfigStore {
    this.config = { ...this.config, ...newConfig };
    try {
      safeSetLocalStorage(STORAGE_KEY, JSON.stringify(this.config));
    } catch (e) {
      console.error('Failed to save sitemap config', e);
    }
    this.notify();
    return this.config;
  }

  public subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  private notify(): void {
    listeners.forEach((fn) => fn());
  }

  public getConfig(): SitemapConfigStore {
    return { ...this.config, counts: { ...this.config.counts } };
  }

  public getDomain(): string {
    return BASE_DOMAIN;
  }

  public generateSitemapXml(type: ServerSitemapKey): string {
    const domain = BASE_DOMAIN;
    const nowIso = new Date().toISOString();

    if (type === 'index') {
      return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${domain}/pages-sitemap.xml</loc>
    <lastmod>${nowIso}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${domain}/countries-sitemap.xml</loc>
    <lastmod>${nowIso}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${domain}/crypto-sitemap.xml</loc>
    <lastmod>${nowIso}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${domain}/tools-sitemap.xml</loc>
    <lastmod>${nowIso}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${domain}/academy-sitemap.xml</loc>
    <lastmod>${nowIso}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${domain}/articles-sitemap.xml</loc>
    <lastmod>${nowIso}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${domain}/sagha-sitemap.xml</loc>
    <lastmod>${nowIso}</lastmod>
  </sitemap>
</sitemapindex>`;
    }

    let urlItems: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [];

    if (type === 'pages') {
      urlItems = STATIC_ROUTES.map((r) => ({
        loc: `${domain}${r.path}`,
        lastmod: nowIso,
        changefreq: r.changefreq,
        priority: r.priority,
      }));
    } else if (type === 'countries') {
      urlItems = ALL_COUNTRIES.flatMap((c) => [
        {
          loc: `${domain}/gold-prices/${c.slug}`,
          lastmod: nowIso,
          changefreq: 'hourly',
          priority: c.region === 'arab' ? '0.9' : '0.85',
        },
        {
          loc: `${domain}/silver-prices/${c.slug}`,
          lastmod: nowIso,
          changefreq: 'hourly',
          priority: '0.75',
        },
      ]);
    } else if (type === 'tools') {
      urlItems = TOOL_ROUTES.map((r) => ({
        loc: `${domain}${r.path}`,
        lastmod: nowIso,
        changefreq: r.changefreq,
        priority: r.priority,
      }));
    } else if (type === 'articles' || type === 'news' || type === 'sitemap-news' || type === 'analysis' || type === 'posts') {
      try {
        const news = newsService.getNews({ status: 'published' });
        urlItems = news.map((item) => ({
          loc: `${domain}/news/${item.slugAr || item.id}`,
          lastmod: item.updatedAt || item.publishedAt ? new Date(item.updatedAt || item.publishedAt!).toISOString() : nowIso,
          changefreq: 'daily',
          priority: '0.85',
        }));
      } catch {
        urlItems = [];
      }
    } else if (type === 'academy') {
      try {
        const articles = academyService.getAllPages();
        urlItems = articles.map((art) => ({
          loc: `${domain}/academy/${art.slug || art.id}`,
          lastmod: art.createdAt ? new Date(art.createdAt).toISOString() : nowIso,
          changefreq: 'weekly',
          priority: '0.75',
        }));
      } catch {
        urlItems = [];
      }
    } else if (type === 'sagha') {
      urlItems = [
        { loc: `${domain}/al-sagha`, lastmod: nowIso, changefreq: 'hourly', priority: '0.9' },
        { loc: `${domain}/al-sagha/shops`, lastmod: nowIso, changefreq: 'daily', priority: '0.85' },
        { loc: `${domain}/al-sagha/used-gold`, lastmod: nowIso, changefreq: 'hourly', priority: '0.85' },
        { loc: `${domain}/al-sagha/bullion`, lastmod: nowIso, changefreq: 'daily', priority: '0.85' },
      ];
    } else if (type === 'users') {
      urlItems = [];
    }

    const xmlLines = urlItems.map(
      (item) => `  <url>
    <loc>${item.loc}</loc>
    <lastmod>${item.lastmod}</lastmod>
    <changefreq>${item.changefreq}</changefreq>
    <priority>${item.priority}</priority>
  </url>`
    );

    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${xmlLines.join('\n')}
</urlset>`;
  }

  public rebuildAllSitemaps(): SitemapCounts {
    let newsCount = 0;
    let analysisCount = 0;
    let postsCount = 0;
    let academyCount = 0;

    try {
      const news = newsService.getNews({ status: 'published' });
      newsCount = news.length;
      analysisCount = news.filter((n) => n.category === 'analysis' || n.category === 'technical').length;
      postsCount = news.filter((n) => n.category === 'general' || n.category === 'gold').length;
    } catch {}

    try {
      academyCount = academyService.getAllPages().length;
    } catch {}

    const staticPages = STATIC_ROUTES.length;
    const toolsCount = TOOL_ROUTES.length;
    const countriesCount = ALL_COUNTRIES.length * 4;
    const usersCount = 0;

    const dynamicPages = newsCount + academyCount + countriesCount;
    const totalPages = staticPages + toolsCount + dynamicPages;

    const counts: SitemapCounts = {
      totalPages,
      staticPages,
      dynamicPages,
      postsCount,
      newsCount,
      analysisCount,
      academyCount,
      communityCount: 0,
      toolsCount,
      countriesCount,
      usersCount,
    };

    const nowIso = new Date().toISOString();
    this.saveConfig({
      lastGeneratedAt: nowIso,
      counts,
    });

    return counts;
  }

  /**
   * Submits sitemap to Google Search Console via authentic server-side Webmasters v3 API.
   * Note: Google & Bing removed legacy anonymous /ping endpoints in 2023.
   */
  public async pingSearchEngines(): Promise<{ google: boolean; bing: boolean; message: string }> {
    const sitemapUrl = `${BASE_DOMAIN}/sitemap.xml`;
    try {
      const res = await masterApiFetch<{
        success: boolean;
        result?: { ok: boolean; status?: string; message?: string };
      }>('/seo/submit-sitemap', {
        method: 'POST',
        body: { sitemapUrl },
      });

      const ok = Boolean(res?.result?.ok);
      const message =
        res?.result?.message ||
        (ok
          ? `تم تقديم خريطة الموقع (${sitemapUrl}) بنجاح إلى Google Search Console API.`
          : 'لم يكتمل تقديم Sitemap عبر GSC API — تحقق من متغيرات GSC_SITE_URL و GSC_SERVICE_ACCOUNT_JSON على الخادم.');
      return {
        google: ok,
        bing: false,
        message,
      };
    } catch (err: any) {
      return {
        google: false,
        bing: false,
        message:
          err?.message ||
          `أوقفت Google خدمة /ping التقليدية عام 2023. يتطلب التقديم الآلي ضبط حساب خدمة Search Console بصلاحية Full على الخادم أو الإرسال اليدوي من لوحة Search Console لـ ${sitemapUrl}.`,
      };
    }
  }

  public getRobotsTxt(): string {
    return this.config.robotsTxtContent || DEFAULT_ROBOTS_TXT;
  }

  public updateRobotsTxt(content: string): void {
    this.saveConfig({ robotsTxtContent: content });
  }

  public triggerAutoUpdate(): void {
    if (this.config.autoUpdateOnContentChange) {
      this.rebuildAllSitemaps();
    }
  }
}

export const sitemapService = new SitemapService();
