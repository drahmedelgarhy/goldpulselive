import { 
  FullSeoStore, 
  PageSeoSetting, 
  RedirectRule, 
  SeoAuditReport, 
  SeoAuditItem 
} from '../types/seo';
import { authService } from './authService';

const SEO_LOCAL_STORAGE_KEY = 'goldpulse_seo_store_cache';

// Helper to slugify Arabic and English strings
export function slugifyText(text: string): string {
  if (!text) return '';
  
  let slug = text.trim().toLowerCase();
  
  // Replace Arabic spaces and special symbols
  slug = slug
    .replace(/[^\w\u0600-\u06FF\s-]/g, '') // Keep alphanumeric, Arabic chars, spaces, hyphens
    .replace(/\s+/g, '-')                 // Replace whitespace with hyphen
    .replace(/-+/g, '-');                 // Collapse multiple hyphens

  return slug || `page-${Date.now()}`;
}

class SeoService {
  private store: FullSeoStore | null = null;
  private listeners: (() => void)[] = [];

  constructor() {
    this.loadFromCache();
  }

  private loadFromCache() {
    try {
      const saved = localStorage.getItem(SEO_LOCAL_STORAGE_KEY);
      if (saved) {
        this.store = JSON.parse(saved);
      }
    } catch (e) {
      console.warn('Could not read cached SEO store from localStorage', e);
    }
  }

  private saveToCache(data: FullSeoStore) {
    this.store = data;
    try {
      localStorage.setItem(SEO_LOCAL_STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.warn('Could not save SEO store to localStorage cache', e);
    }
    this.notifyListeners();
  }

  public subscribe(listener: () => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach((l) => l());
  }

  // API Call to fetch from server
  public async fetchSeoConfig(): Promise<FullSeoStore | null> {
    try {
      const res = await fetch('/api/seo');
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.seo) {
          this.saveToCache(data.seo);
          return data.seo;
        }
      }
    } catch (err) {
      console.error('Error fetching SEO config from server:', err);
    }
    return this.store;
  }

  // API Call to save full or partial SEO config
  public async saveSeoConfig(updatedStore: FullSeoStore): Promise<boolean> {
    this.saveToCache(updatedStore);
    this.applyCurrentPageMeta('/'); // re-apply head meta

    try {
      const res = await fetch('/api/seo', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authService.getAuthHeaders(),
        },
        body: JSON.stringify(updatedStore),
      });
      if (res.ok) {
        const data = await res.json();
        return data.success === true;
      }
    } catch (err) {
      console.error('Error saving SEO config to server:', err);
    }
    return true;
  }

  public getStore(): FullSeoStore | null {
    return this.store;
  }

  // Dynamically apply meta tags, Canonical, OG, Twitter, and JSON-LD to DOM <head>
  public applyCurrentPageMeta(currentRoute: string, overridePageData?: Partial<PageSeoSetting>) {
    if (typeof window === 'undefined' || !document.head) return;

    const store = this.store;
    const global = store?.globalSettings;
    const page = store?.pageSettings.find((p) => p.route === currentRoute || p.slug === currentRoute);

    const title = overridePageData?.titleAr || page?.titleAr || global?.defaultMetaTitle || global?.siteTitle || 'GoldPulse Live';
    const description = overridePageData?.descriptionAr || page?.descriptionAr || global?.defaultMetaDescription || global?.siteDescription || '';
    const keywords = overridePageData?.keywordsAr?.join(', ') || page?.keywordsAr?.join(', ') || global?.defaultKeywords?.join(', ') || '';
    const canonical = overridePageData?.canonicalUrl || page?.canonicalUrl || `${global?.canonicalUrl || 'https://goldpulselive.com'}${currentRoute}`;
    const ogImage = overridePageData?.ogImage || page?.ogImage || global?.defaultOgImage || '';
    const robots = overridePageData?.robotsMeta || page?.robotsMeta || global?.robotsMeta || 'index, follow';

    // 1. Title
    document.title = title;

    // Helper to update or create meta tags
    const setMetaTag = (attrName: string, attrVal: string, content: string) => {
      if (!content) return;
      let el = document.querySelector(`meta[${attrName}="${attrVal}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrVal);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    // 2. Standard Meta
    setMetaTag('name', 'description', description);
    setMetaTag('name', 'keywords', keywords);
    setMetaTag('name', 'robots', robots);
    if (global?.themeColor) {
      setMetaTag('name', 'theme-color', global.themeColor);
    }

    // Favicon dynamically
    if (global?.siteFavicon) {
      let iconEl = document.querySelector('link[rel="icon"]');
      if (!iconEl) {
        iconEl = document.createElement('link');
        iconEl.setAttribute('rel', 'icon');
        document.head.appendChild(iconEl);
      }
      iconEl.setAttribute('href', global.siteFavicon);

      let appleIconEl = document.querySelector('link[rel="apple-touch-icon"]');
      if (!appleIconEl) {
        appleIconEl = document.createElement('link');
        appleIconEl.setAttribute('rel', 'apple-touch-icon');
        document.head.appendChild(appleIconEl);
      }
      appleIconEl.setAttribute('href', global.siteFavicon);
    }

    // 3. Open Graph Tags
    setMetaTag('property', 'og:site_name', global?.siteName || 'GoldPulse Live');
    setMetaTag('property', 'og:title', global?.defaultOgTitle || title);
    setMetaTag('property', 'og:description', global?.defaultOgDescription || description);
    setMetaTag('property', 'og:image', ogImage);
    setMetaTag('property', 'og:url', canonical);
    setMetaTag('property', 'og:type', 'website');

    // 4. Twitter Tags
    setMetaTag('name', 'twitter:card', global?.twitterCard || 'summary_large_image');
    setMetaTag('name', 'twitter:title', global?.twitterTitle || title);
    setMetaTag('name', 'twitter:description', global?.twitterDescription || description);
    setMetaTag('name', 'twitter:image', global?.twitterImage || ogImage);
    if (global?.twitterHandle) {
      setMetaTag('name', 'twitter:site', global.twitterHandle);
      setMetaTag('name', 'twitter:creator', global.twitterCreator || global.twitterHandle);
    }

    // 5. Verification Tags
    if (store?.googleIntegrations) {
      const gi = store.googleIntegrations;
      if (gi.bingVerificationToken) setMetaTag('name', 'msvalidate.01', gi.bingVerificationToken);
      if (gi.yandexVerificationToken) setMetaTag('name', 'yandex-verification', gi.yandexVerificationToken);
      if (gi.facebookDomainVerification) setMetaTag('name', 'facebook-domain-verification', gi.facebookDomainVerification);
      if (gi.metaVerificationToken) setMetaTag('name', 'meta-site-verification', gi.metaVerificationToken);
    }

    // 6. Canonical Link & Hreflang Tags
    let canonicalEl = document.querySelector('link[rel="canonical"]');
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.setAttribute('href', canonical);

    (['ar', 'en', 'x-default'] as const).forEach((langCode) => {
      let altEl = document.querySelector(`link[rel="alternate"][hreflang="${langCode}"]`);
      if (!altEl) {
        altEl = document.createElement('link');
        altEl.setAttribute('rel', 'alternate');
        altEl.setAttribute('hreflang', langCode);
        document.head.appendChild(altEl);
      }
      altEl.setAttribute('href', canonical);
    });

    // 7. Inject JSON-LD Schema
    this.injectJsonLdSchema(currentRoute, title, description, canonical, ogImage);
  }

  // Inject JSON-LD Schema Script Tag
  private injectJsonLdSchema(
    currentRoute: string, 
    title: string, 
    description: string, 
    url: string, 
    image: string
  ) {
    const store = this.store;
    if (!store?.structuredData) return;

    const sd = store.structuredData;
    const schemas: any[] = [];

    // Organization Schema
    if (sd.organization?.enabled) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'Organization',
        'name': sd.organization.name,
        'legalName': sd.organization.legalName,
        'url': sd.organization.url,
        'logo': sd.organization.logoUrl,
        'email': sd.organization.contactEmail,
        'telephone': sd.organization.contactPhone,
        'sameAs': sd.organization.sameAs || [],
      });
    }

    // WebSite & SearchAction Schema
    if (sd.website?.enabled) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        'name': sd.website.name,
        'url': sd.website.url,
        'potentialAction': {
          '@type': 'SearchAction',
          'target': sd.website.searchUrlTemplate,
          'query-input': 'required name=search_term_string',
        },
      });
    }

    // FinancialService Schema
    if (sd.financialService?.enabled) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'FinancialService',
        'name': sd.financialService.name,
        'description': sd.financialService.description,
        'priceRange': sd.financialService.priceRange,
        'currenciesAccepted': sd.financialService.currenciesAccepted,
        'url': url,
        'image': image,
      });
    }

    // BreadcrumbList Schema
    if (sd.breadcrumbDefaults?.enabled) {
      const parts = currentRoute.split('/').filter(Boolean);
      const itemListElement = [
        {
          '@type': 'ListItem',
          'position': 1,
          'name': 'الرئيسية',
          'item': store.globalSettings?.canonicalUrl || 'https://goldpulselive.com',
        },
      ];

      let currentPath = '';
      parts.forEach((part, index) => {
        currentPath += `/${part}`;
        itemListElement.push({
          '@type': 'ListItem',
          'position': index + 2,
          'name': part.toUpperCase(),
          'item': `${store.globalSettings?.canonicalUrl || 'https://goldpulselive.com'}${currentPath}`,
        });
      });

      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        'itemListElement': itemListElement,
      });
    }

    // Inject into single <script type="application/ld+json" id="goldpulse-jsonld">
    let scriptEl = document.getElementById('goldpulse-jsonld');
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.setAttribute('type', 'application/ld+json');
      scriptEl.setAttribute('id', 'goldpulse-jsonld');
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(schemas, null, 2);
  }

  // Full Real-time SEO Audit Engine
  public runSeoAudit(): SeoAuditReport {
    const store = this.store;
    const items: SeoAuditItem[] = [];

    let passedCount = 0;
    let warningCount = 0;
    let criticalCount = 0;

    const global = store?.globalSettings;
    const pages = store?.pageSettings || [];
    const redirects = store?.redirects || [];

    // 1. Global Checks
    if (global?.siteTitle && global.siteTitle.length >= 20 && global.siteTitle.length <= 70) {
      passedCount++;
      items.push({
        id: 'global_title_ok',
        category: 'meta',
        severity: 'passed',
        title: 'عنوان الموقع الرئيسي ممتاذ (Title Optimal)',
        description: `عنوان الموقع الرئيسي محدد بشكل صحيح (${global.siteTitle.length} حرفاً).`,
        recommendation: 'لا يحتاج تغيير.',
      });
    } else {
      warningCount++;
      items.push({
        id: 'global_title_warn',
        category: 'meta',
        severity: 'warning',
        title: 'طول عنوان الموقع الرئيسي بحاجة إلى تحسين',
        description: `العنوان الحالي يتكون من ${global?.siteTitle?.length || 0} حرفاً. الطول الموصى به بين 30 و 60 حرفاً.`,
        recommendation: 'اضبط عنوان الموقع ليكون بين 30 و 60 حرفاً شاملة اسم المنصة.',
      });
    }

    if (global?.siteDescription && global.siteDescription.length >= 70 && global.siteDescription.length <= 160) {
      passedCount++;
      items.push({
        id: 'global_desc_ok',
        category: 'meta',
        severity: 'passed',
        title: 'الوصف الوصفي للموقع (Meta Description Optimal)',
        description: `الوصف الرئيسي ممتاز ويتوافق مع معايير جوجل (${global.siteDescription.length} حرفاً).`,
        recommendation: 'ممتاز.',
      });
    } else {
      warningCount++;
      items.push({
        id: 'global_desc_warn',
        category: 'meta',
        severity: 'warning',
        title: 'الوصف الوصفي بحاجة إلى تعديل الطول',
        description: `الوصف الحالي (${global?.siteDescription?.length || 0} حرفاً). الموصى به بين 80 و 160 حرفاً.`,
        recommendation: 'اكتب وصفاً جذاباً يتضمن الكلمات المفتاحية الرئيسية بحدود 150 حرفاً.',
      });
    }

    // 2. Canonical Check
    if (global?.canonicalUrl && global.canonicalUrl.startsWith('https://')) {
      passedCount++;
      items.push({
        id: 'canonical_global_ok',
        category: 'canonical',
        severity: 'passed',
        title: 'الرابط الموحد (Canonical URL) مفعّل وآمن',
        description: `تم تعيين Canonical الرئيسي إلى ${global.canonicalUrl} ببروتوكول آمن HTTPS.`,
        recommendation: 'ممتاز.',
      });
    } else {
      criticalCount++;
      items.push({
        id: 'canonical_global_crit',
        category: 'canonical',
        severity: 'critical',
        title: 'الرابط الموحد Canonical مفقود أو غير آمن',
        description: 'عدم وجود رابط Canonical مخصص قد يسبب مشكلة محتوى مكرر (Duplicate Content) لدى جوجل.',
        recommendation: 'أضف رابط النطاق الموحد بصيغة HTTPS.',
      });
    }

    // 3. OpenGraph Image Check
    if (global?.defaultOgImage) {
      passedCount++;
      items.push({
        id: 'og_image_ok',
        category: 'meta',
        severity: 'passed',
        title: 'صورة المشاركة الافتراضية (Open Graph Image) موجودة',
        description: 'يتم استخدام صورة عالية الجودة لمشاركات التواصل الاجتماعي.',
        recommendation: 'ممتاز.',
      });
    } else {
      warningCount++;
      items.push({
        id: 'og_image_warn',
        category: 'meta',
        severity: 'warning',
        title: 'صورة Open Graph الافتراضية مفقودة',
        description: 'المشاركات عبر الفيسبوك والواتساب وتلغرام لن تعرض صورة بارزة.',
        recommendation: 'ارفع صورة بأبعاد 1200x630 بكسل.',
      });
    }

    // 4. Per Page Meta & Slug Audits
    pages.forEach((page) => {
      if (!page.titleAr || page.titleAr.length < 15) {
        warningCount++;
        items.push({
          id: `page_title_${page.id}`,
          category: 'meta',
          severity: 'warning',
          title: `عنوان قصير أو مفقود لصفحة: ${page.pageName}`,
          description: `الصفحة (${page.route}) تتضمن عنوان ميتا قصير جداً (${page.titleAr?.length || 0} حرفاً).`,
          recommendation: 'أضف عنواناً تفصيلياً مع الكلمة المفتاحية الرئيسية.',
          pageRoute: page.route,
        });
      } else {
        passedCount++;
      }

      if (!page.descriptionAr || page.descriptionAr.length < 50) {
        warningCount++;
        items.push({
          id: `page_desc_${page.id}`,
          category: 'meta',
          severity: 'warning',
          title: `وصف Meta قصيرة جداً لصفحة: ${page.pageName}`,
          description: `الصفحة (${page.route}) تحتوي على وصف قصير لا يساعد في رفع نسبة النقر CTR.`,
          recommendation: 'وسع الوصف ليكون بين 80 إلى 150 حرفاً.',
          pageRoute: page.route,
        });
      } else {
        passedCount++;
      }

      if (page.robotsMeta?.includes('noindex')) {
        warningCount++;
        items.push({
          id: `page_noindex_${page.id}`,
          category: 'indexability',
          severity: 'warning',
          title: `الصفحة محجوبة عن الفهرسة (Noindex): ${page.pageName}`,
          description: `تم تعيين وسم noindex لصفحة ${page.route}. لن تظهر هذه الصفحة في نتائج البحث.`,
          recommendation: 'تأكد ما إذا كان حجب هذه الصفحة مقصوداً.',
          pageRoute: page.route,
        });
      }
    });

    // 5. Schema & Structured Data Audit
    if (store?.structuredData?.organization?.enabled && store?.structuredData?.website?.enabled) {
      passedCount++;
      items.push({
        id: 'schema_ok',
        category: 'schema',
        severity: 'passed',
        title: 'البيانات الهيكلية Schema.org مكتملة (Organization & WebSite)',
        description: 'يتم توليد كود JSON-LD المعتمد رسمياً من محركات البحث تلقائياً.',
        recommendation: 'ممتاز.',
      });
    } else {
      warningCount++;
      items.push({
        id: 'schema_warn',
        category: 'schema',
        severity: 'warning',
        title: 'مخطط Schema.org بحاجة لربط كامل',
        description: 'تأكد من تفعيل Organization و WebSite للحصول على Rich Snippets في محرك البحث.',
        recommendation: 'قم بتفعيل البيانات الهيكلية من تبويب البيانات الهيكلية.',
      });
    }

    // 6. Redirects Audit
    if (redirects.length > 0) {
      passedCount++;
      items.push({
        id: 'redirects_ok',
        category: 'links',
        severity: 'passed',
        title: `إدارة التوجيهات 301 Redirects نشطة (${redirects.length} توجيهات)`,
        description: 'تمنحك الحماية من روابط 404 وتضمن انتقال قوة السيو للروابط الجديدة.',
        recommendation: 'ممتاز.',
      });
    }

    // Calculate Overall Score (0 - 100)
    const total = passedCount + warningCount + criticalCount;
    const score = total > 0 ? Math.round(((passedCount + warningCount * 0.5) / total) * 100) : 100;

    return {
      overallScore: Math.min(100, Math.max(0, score)),
      totalChecks: total,
      passedCount,
      warningCount,
      criticalCount,
      scannedAt: new Date().toISOString(),
      items,
    };
  }
}

export const seoService = new SeoService();
