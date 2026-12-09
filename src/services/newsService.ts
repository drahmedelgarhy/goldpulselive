import { NewsItem, NewsStatus, NewsSourceType, NewsVersion, NewsActivityLog, NewsSeoData } from '../types';
import { generateSlug } from '../utils/slugUtils';
import { NEWS_SUBCATEGORIES } from '../data/newsCategories';
import { adminService } from './adminService';

const NEWS_STORAGE_KEY = 'goldpulse_cms_news_v2';
const DEFAULT_LICENSED_COVER = '/assets/goldprice/editorial_plates/spot-gold-vault.webp';
const SECONDARY_LICENSED_COVER = '/assets/goldprice/editorial_plates/egypt-cairo-bullion.webp';
const WIRE_FALLBACK_COVER = '/assets/goldprice/editorial_plates/silver-platinum-bullion.webp';

function resolveLicensedCoverImage(rawUrl?: string, fallback = DEFAULT_LICENSED_COVER): string {
  const clean = String(rawUrl || '').trim();
  if (!clean) return fallback;
  if (/unsplash\.com/i.test(clean)) return fallback;
  if (clean.startsWith('/uploads/news_covers/') && /\.svg(\?.*)?$/i.test(clean)) {
    return clean.replace(/\.svg(\?.*)?$/i, '.webp');
  }
  if (clean.startsWith('/uploads/') || clean.startsWith('/assets/goldprice/') || clean.startsWith('/og-')) {
    return clean;
  }
  return fallback;
}

function isRelevantPreciousMetalsOrMacroWire(title: string, summary: string): boolean {
  const combined = `${title || ''} ${summary || ''}`;
  const relevant =
    /\b(gold|xau|silver|xag|platinum|palladium|bullion|precious metals?|karat|24k|21k|18k|lbma|comex|federal reserve|fomc|powell|ecb|lagarde|central bank|interest rate|inflation|cpi|pce|treasury yield|dollar|dxy|usd\/egp|usd\/sar|usd\/aed)\b|الذهب|الفضة|سبائك|أونصة|عيار|الصاغة|الفيدرالي|البنك المركزي|التضخم|الفائدة|سعر الصرف/i.test(
      combined
    );
  const offTopic =
    /\b(pet insurance|vet bills?|veterinary|godaddy|netflix|spotify|box office|nba|nfl|clinical trial)\b/i.test(
      combined
    );
  return relevant && !offTopic;
}

export interface NewsFilters {
  search?: string;
  status?: NewsStatus | 'all';
  category?: string;
  subcategory?: string;
  sourceType?: NewsSourceType | 'all';
  language?: 'ar' | 'en' | 'all';
  author?: string;
  isFeatured?: boolean;
  isUrgent?: boolean;
  includeDeleted?: boolean;
}

export class NewsService {
  private newsList: NewsItem[] = [];
  private listeners: Set<() => void> = new Set();
  private cmsSyncInFlight: Promise<number> | null = null;
  private serverSyncSettled = false;

  private initialSyncTriggered = false;

  constructor() {
    this.loadNews();
  }

  private ensureInitialServerSync() {
    if (this.initialSyncTriggered || typeof window === 'undefined') return;
    this.initialSyncTriggered = true;
    void this.refreshFromServer().catch(() => {});
  }

  public isServerSyncSettled(): boolean {
    return this.serverSyncSettled;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    this.ensureInitialServerSync();
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch (e) {
        console.error('Error in newsService listener:', e);
      }
    });
  }

  private mergeSsrHydratedArticle(list: NewsItem[]): NewsItem[] {
    try {
      const ssrInit = typeof window !== 'undefined' ? (window as any).__GP_SSR_INIT__ : null;
      if (ssrInit?.article && ssrInit.article.status === 'published') {
        const mapped = this.mapServerCmsArticle(ssrInit.article);
        const filtered = list.filter((it) => it && it.id !== mapped.id);
        return [mapped, ...filtered];
      }
    } catch {
      // Non-blocking SSR hydration
    }
    return list;
  }

  private loadNews() {
    try {
      const saved = typeof window !== 'undefined' ? localStorage.getItem(NEWS_STORAGE_KEY) : null;
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Filter out legacy demo/seed/mock/off-topic wire items and sanitize external Unsplash hotlinks
          const cleanNews = parsed
            .filter((item: any) => {
              if (!item || !item.id) return false;
              const idStr = item.id.toString();
              if (
                idStr.startsWith('seed-') ||
                idStr.startsWith('demo-') ||
                idStr.startsWith('mock-') ||
                item.sourceType === 'demo' ||
                item.sourceType === 'seed'
              ) {
                return false;
              }
              if (idStr.startsWith('rss-') || item.sourceType === 'rss_wire' || item.sourceType === 'imported') {
                return isRelevantPreciousMetalsOrMacroWire(
                  item.titleAr || item.titleEn || '',
                  item.summaryAr || item.summaryEn || ''
                );
              }
              return true;
            })
            .map((item: any) => {
              const isRawWire =
                item.id.toString().startsWith('rss-') ||
                item.sourceType === 'rss_wire' ||
                item.sourceType === 'imported';
              const safeImg = resolveLicensedCoverImage(
                item.imageUrl,
                isRawWire ? WIRE_FALLBACK_COVER : DEFAULT_LICENSED_COVER
              );
              return {
                ...item,
                imageUrl: safeImg,
                thumbnailUrl: resolveLicensedCoverImage(item.thumbnailUrl, safeImg),
                sourceType: isRawWire ? ('imported' as NewsSourceType) : item.sourceType,
                author:
                  isRawWire && (!item.author || /goldprice|goldpulse/i.test(String(item.author)))
                    ? `External Wire (${item.source || 'RSS'})`
                    : item.author,
              };
            });
          this.newsList = this.mergeSsrHydratedArticle(cleanNews);
          this.saveNews();
          return;
        }
      }
    } catch (e) {
      console.warn('⚠️ [NewsService] Failed to parse saved news:', e);
    }

    this.newsList = this.mergeSsrHydratedArticle([]);
    this.saveNews();
  }

  public saveNews() {
    try {
      localStorage.setItem(NEWS_STORAGE_KEY, JSON.stringify(this.newsList));
    } catch (e) {
      console.error('❌ [NewsService] Failed to save news to localStorage:', e);
    }
    this.notify();
  }

  private buildDefaultSeo(titleAr: string, titleEn: string, summaryAr: string, summaryEn: string, slugAr: string, imageUrl: string): NewsSeoData {
    return {
      metaTitleAr: `${titleAr} | نبض الذهب مباشر`,
      metaTitleEn: `${titleEn} | نبض الذهب مباشر`,
      metaDescriptionAr: summaryAr,
      metaDescriptionEn: summaryEn,
      keywordsAr: ['الذهب', 'أسعار الذهب', 'الفيدرالي', 'بورصة الصاغة', 'GoldPulse Live'],
      keywordsEn: ['Gold Price', 'XAUUSD', 'Federal Reserve', 'Bullion Market', 'GoldPulse Live'],
      canonicalUrl: `https://goldpulselive.com/news/${slugAr}`,
      ogTitleAr: titleAr,
      ogTitleEn: titleEn,
      ogDescriptionAr: summaryAr,
      ogDescriptionEn: summaryEn,
      ogImage: imageUrl,
      twitterCard: 'summary_large_image',
      schemaJsonLd: {
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: titleAr,
        description: summaryAr,
        image: [imageUrl],
        publisher: {
          '@type': 'Organization',
          name: 'GoldPulse Live',
          url: 'https://goldpulselive.com'
        }
      },
      sitemapIndexed: true,
      rssIncluded: true
    };
  }

  private getInitialSeedNews(): NewsItem[] {
    const now = new Date().toISOString();
    return [
      {
        id: 'editorial-pricing-formula-guide',
        slugAr: 'how-local-gold-carat-pricing-works',
        slugEn: 'how-local-gold-carat-pricing-works',
        titleAr: 'دليل تسعير الذهب المحلي: كيف تتحول الأونصة العالمية (XAU/USD) إلى سعر عيار 21 في بلدك؟',
        titleEn: 'How Global XAU/USD Spot Converts into Local 21K & 24K Gold Prices',
        summaryAr: 'توضيح تحريري مبسط لمعادلة قسمة الأونصة على 31.1035 جرام وضربها في سعر الصرف وعامل العيار وفارق المصنعية.',
        summaryEn: 'Clear editorial explainer detailing troy ounce conversion (31.1034768g), FX pass-through, karat purity, and retail spread.',
        contentAr: '<p>يُحسب السعر المرجعي الخام لعيار 24 في أي دولة بقسمة سعر أونصة الذهب الفورية بالدولار (XAU/USD) على 31.1034768 جرام ثم ضرب الناتج في سعر الصرف المحلي، بينما يُستخرج عيار 21 بضرب سعر عيار 24 في معامل النقاء (21/24 = 0.875).</p><p><strong>ملاحظة:</strong> هذا المحتوى دليل تثقيفي صادر عن قسم الأبحاث التحريرية في GoldPulse Live وليس خبراً عاجلاً.</p>',
        contentEn: '<p>Raw 24K local gold benchmark equals XAU/USD divided by 31.1034768g multiplied by the local FX rate, with 21K calculated at 87.5% purity.</p>',
        category: 'editorial-explainers',
        categoryLabelAr: 'تحليلات وتوضيحات تحريرية',
        categoryLabelEn: 'GoldPulse Live Editorial Research',
        source: 'GoldPulse Live Editorial Research',
        sourceType: 'manual',
        author: 'فريق أبحاث GoldPulse Live',
        imageUrl: DEFAULT_LICENSED_COVER,
        status: 'published',
        publishedAt: now,
        updatedAt: now,
        viewsCount: 0,
        likesCount: 0,
        isFeatured: true,
        isUrgent: false,
        tags: ['GoldPulse Live Editorial Research', 'XAU/USD', '21K Formula'],
        languageSupport: ['ar', 'en'],
        seo: {
          metaTitleAr: 'كيف تتحول الأونصة العالمية إلى سعر عيار 21 | نبض الذهب مباشر Editorial Research',
          metaTitleEn: 'How Spot XAU/USD Converts into Local Gold Karats | نبض الذهب مباشر',
          metaDescriptionAr: 'شرح معادلة تسعير الذهب عيار 24 و21 محلياً.',
          metaDescriptionEn: 'Spot gold troy ounce conversion and purity pricing methodology.',
          keywordsAr: ['تسعير الذهب', 'عيار 21', 'GoldPulse Live Editorial Research'],
          keywordsEn: ['gold pricing formula', 'troy ounce grams', '21k purity'],
          canonicalUrl: 'https://goldpulselive.com/news/how-local-gold-carat-pricing-works',
          ogTitleAr: 'دليل تسعير الذهب المحلي من الأونصة إلى العيارات',
          ogTitleEn: 'How Global Gold Converts to Local Karats',
          ogDescriptionAr: 'توضيح تحريري لمعادلة التسعير الرسمية.',
          ogDescriptionEn: 'Clear pricing formula guide by GoldPulse Live Editorial Research.',
          ogImage: 'https://goldpulselive.com/og-goldpulselive.png',
          robotsMeta: 'index, follow',
          structuredDataJson: { '@type': 'Article' },
          sitemapIndexed: true,
          rssIncluded: true,
        },
        versions: [],
      } as unknown as NewsItem,
      {
        id: 'editorial-bullion-workmanship-cashback',
        slugAr: 'bullion-bars-vs-jewelry-workmanship-cashback',
        slugEn: 'bullion-bars-vs-jewelry-workmanship-cashback',
        titleAr: 'السبائك المغلفة مقابل المشغولات والجنيهات: كيف تحسب نقطة التعادل والكاش باك؟',
        titleEn: 'Investment Bars vs Sovereign Coins & Jewelry: Workmanship & Cashback Guide',
        summaryAr: 'تحليل تحريري لآلية تسعير السبائك السويسرية والمحلية وحساب صافي التكلفة مقارنة باسترداد الكاش باك عند البيع.',
        summaryEn: 'Structured guide comparing bullion weights, packaging premiums, and buyback cashback structures.',
        contentAr: '<p>تتميز السبائك عيار 24 بكونها الأقل من حيث فاقد المصنعية عند الادخار طويل الأجل مقارنة بالمشغولات، خصوصاً عند الاستفادة من استرداد جزء من المصنعية (الكاش باك) لدى البيع بالوزن المغلف.</p>',
        contentEn: '<p>24K sealed bars carry lower per-gram spread on larger weights compared with retail jewelry.</p>',
        category: 'editorial-explainers',
        categoryLabelAr: 'تحليلات وتوضيحات تحريرية',
        categoryLabelEn: 'GoldPulse Live Editorial Research',
        source: 'GoldPulse Live Editorial Research',
        sourceType: 'manual',
        author: 'فريق أبحاث GoldPulse Live',
        imageUrl: SECONDARY_LICENSED_COVER,
        status: 'published',
        publishedAt: now,
        updatedAt: now,
        viewsCount: 0,
        likesCount: 0,
        isFeatured: false,
        isUrgent: false,
        tags: ['GoldPulse Live Editorial Research', 'Bullion', 'Cashback'],
        languageSupport: ['ar', 'en'],
        seo: {
          metaTitleAr: 'دليل السبائك والمصنعية والكاش باك | نبض الذهب مباشر Editorial Research',
          metaTitleEn: 'Bullion Workmanship & Cashback Explainer | نبض الذهب مباشر',
          metaDescriptionAr: 'كيف تختار وزن السبيكة المناسب وتقلل تكلفة المصنعية.',
          metaDescriptionEn: 'How to compare bar weights and workmanship break-even levels.',
          keywordsAr: ['سبائك الذهب', 'كاش باك السبائك', 'GoldPulse Live Editorial Research'],
          keywordsEn: ['gold bars', 'bullion cashback', 'sovereign coin'],
          canonicalUrl: 'https://goldpulselive.com/news/bullion-bars-vs-jewelry-workmanship-cashback',
          ogTitleAr: 'السبائك المغلفة مقابل المشغولات والجنيهات',
          ogTitleEn: 'Investment Bars vs Coins Guide',
          ogDescriptionAr: 'دليل تحريري لاختيار السبائك.',
          ogDescriptionEn: 'Editorial guide for bullion buyers.',
          ogImage: 'https://goldpulselive.com/og-goldpulselive.png',
          robotsMeta: 'index, follow',
          structuredDataJson: { '@type': 'Article' },
          sitemapIndexed: true,
          rssIncluded: true,
        },
        versions: [],
      } as unknown as NewsItem,
    ];
  }

  private mapServerCmsArticle(raw: any): NewsItem {
    const now = new Date().toISOString();
    const isEnOnly = raw.language === 'en' && !raw.title;
    const hasBilingual = Boolean(raw.title && raw.content && raw.titleEn && raw.contentEn);
    const titleAr = String(raw.title || raw.titleEn || 'تقرير الأسواق');
    const titleEn = String(hasBilingual || isEnOnly ? raw.titleEn || raw.title : titleAr);
    const summaryAr = String(raw.shortDescription || raw.shortDescriptionEn || titleAr);
    const summaryEn = String(hasBilingual || isEnOnly ? raw.shortDescriptionEn || raw.shortDescription : summaryAr);
    const contentAr = String(raw.content || raw.contentEn || `<p>${summaryAr}</p>`);
    const contentEn = String(hasBilingual || isEnOnly ? raw.contentEn || raw.content : contentAr);
    const slugAr = String(raw.slug || generateSlug(titleAr, 'ar'));
    const slugEn = String(raw.slug || generateSlug(titleEn, 'en'));
    const imageUrl = resolveLicensedCoverImage(raw.featuredImage, DEFAULT_LICENSED_COVER);

    const rawCat = String(raw.category || 'gold').trim();
    const matchedSub = NEWS_SUBCATEGORIES.find(
      (c) => c.id.toLowerCase() === rawCat.toLowerCase() || c.slug.toLowerCase() === rawCat.toLowerCase()
    );

    const seo = this.buildDefaultSeo(titleAr, titleEn, summaryAr, summaryEn, slugAr, imageUrl);
    if (raw.seoTitle) {
      seo.metaTitleAr = String(raw.seoTitle);
      seo.ogTitleAr = String(raw.seoTitle);
    }
    if (raw.metaDescription) {
      seo.metaDescriptionAr = String(raw.metaDescription);
      seo.ogDescriptionAr = String(raw.metaDescription);
    }
    if (raw.canonicalUrl) {
      seo.canonicalUrl = String(raw.canonicalUrl);
    }
    if (raw.schemaJsonLd && typeof raw.schemaJsonLd === 'object') {
      seo.schemaJsonLd = raw.schemaJsonLd;
    }
    if (Array.isArray(raw.tags) && raw.tags.length > 0) {
      seo.keywordsAr = raw.tags.map(String);
    }

    const languageSupport: ('ar' | 'en')[] = hasBilingual
      ? ['ar', 'en']
      : raw.language === 'en'
        ? ['en']
        : ['ar'];

    const mapped: NewsItem & { fromServerCms?: boolean } = {
      id: String(raw.id),
      slugAr,
      slugEn,
      titleAr,
      titleEn,
      summaryAr,
      summaryEn,
      contentAr,
      contentEn,
      category: matchedSub ? matchedSub.id : rawCat,
      categoryLabelAr: matchedSub ? matchedSub.nameAr : rawCat || 'أخبار الأسواق',
      categoryLabelEn: matchedSub ? matchedSub.nameEn : rawCat || 'Market News',
      subcategory: raw.subcategory ? String(raw.subcategory) : undefined,
      source: 'GoldPulse Live',
      sourceType: 'manual',
      status: 'published',
      createdAt: String(raw.createdAt || now),
      updatedAt: String(raw.updatedAt || raw.publishedAt || now),
      publishedAt: String(raw.publishedAt || raw.scheduledAt || raw.createdAt || now),
      scheduledAt: raw.scheduledAt ? String(raw.scheduledAt) : undefined,
      imageUrl,
      thumbnailUrl: imageUrl,
      isUrgent: Boolean(raw.isUrgent),
      isFeatured: Boolean(raw.isFeatured),
      author: String(raw.author || 'GoldPulse Live Editorial Desk'),
      languageSupport,
      seo,
      fromServerCms: true,
    };

    return mapped;
  }

  private lastCmsSyncAt = 0;
  private lastCmsSyncLang: string | undefined = undefined;

  public async syncServerCmsArticles(lang?: 'ar' | 'en', force = false): Promise<number> {
    if (typeof window === 'undefined') return 0;
    if (
      !force &&
      this.serverSyncSettled &&
      this.lastCmsSyncLang === lang &&
      Date.now() - this.lastCmsSyncAt < 3 * 60 * 1000
    ) {
      return this.newsList.length;
    }
    if (this.cmsSyncInFlight) return this.cmsSyncInFlight;

    this.cmsSyncInFlight = (async () => {
      try {
        const qs = lang ? `?lang=${encodeURIComponent(lang)}` : '';
        const resp = await fetch(`/api/cms/public/articles${qs}`);
        if (!resp.ok) return 0;
        const data = await resp.json().catch(() => null);
        if (!data?.success || !Array.isArray(data.articles)) return 0;
        this.lastCmsSyncAt = Date.now();
        this.lastCmsSyncLang = lang;

        const incoming = data.articles
          .filter((a: any) => a && a.id && a.status === 'published')
          .map((a: any) => this.mapServerCmsArticle(a));

        const incomingById = new Map<string, NewsItem>(incoming.map((item) => [item.id, item]));
        let changed = 0;

        const retainedManualOrImported: NewsItem[] = [];
        const updatedCmsItems: NewsItem[] = [];
        const seenIds = new Set<string>();

        for (const existing of this.newsList) {
          if (!existing?.id) continue;
          const isCmsTracked =
            Boolean((existing as any).fromServerCms) ||
            existing.id.startsWith('cms_') ||
            existing.id.startsWith('art_');
          const isRawWire = existing.id.startsWith('rss-') || existing.sourceType === 'imported';
          const serverMatch = incomingById.get(existing.id);

          if (serverMatch) {
            seenIds.add(existing.id);
            if (
              existing.updatedAt !== serverMatch.updatedAt ||
              existing.titleAr !== serverMatch.titleAr ||
              existing.contentAr !== serverMatch.contentAr ||
              existing.imageUrl !== serverMatch.imageUrl ||
              existing.status !== serverMatch.status
            ) {
              updatedCmsItems.push(serverMatch);
              changed++;
            } else {
              updatedCmsItems.push(existing);
            }
          } else if (isCmsTracked) {
            changed++;
          } else if (isRawWire && incoming.length > 0) {
            // Once verified server CMS articles are available, drop unverified raw RSS wire items
            changed++;
          } else {
            retainedManualOrImported.push(existing);
          }
        }

        const newlyAdded: NewsItem[] = [];
        for (const item of incoming) {
          if (!seenIds.has(item.id)) {
            newlyAdded.push(item);
            changed++;
          }
        }

        if (changed > 0) {
          const allVerifiedCms = [...newlyAdded, ...updatedCmsItems].sort(
            (a, b) =>
              new Date(b.publishedAt || b.updatedAt || b.createdAt).getTime() -
              new Date(a.publishedAt || a.updatedAt || a.createdAt).getTime()
          );
          this.newsList = [...allVerifiedCms, ...retainedManualOrImported];
          this.saveNews();
        }

        return incoming.length;
      } catch {
        return 0;
      } finally {
        this.cmsSyncInFlight = null;
        this.serverSyncSettled = true;
        this.notify();
      }
    })();

    return this.cmsSyncInFlight;
  }

  public async refreshFromServer(): Promise<void> {
    const cmsCount = await this.syncServerCmsArticles();
    const hasVerifiedCms =
      cmsCount > 0 || this.newsList.some((n) => Boolean((n as any).fromServerCms));
    if (!hasVerifiedCms) {
      await this.syncExternalRssFeed();
    }
  }

  public async syncExternalRssFeed(): Promise<number> {
    if (typeof window === 'undefined') return 0;
    // Prioritize verified published CMS articles whenever present
    if (this.newsList.some((n) => Boolean((n as any).fromServerCms))) {
      return 0;
    }
    try {
      const resp = await fetch('/api/news/feed');
      if (!resp.ok) return 0;
      const data = await resp.json();
      if (!data?.success || !Array.isArray(data.items) || data.items.length === 0) return 0;
      const existingIds = new Set(this.newsList.map((n) => n.id));
      let added = 0;
      for (const raw of data.items) {
        if (!raw?.id || existingIds.has(raw.id)) continue;
        const title = String(raw.titleAr || raw.titleEn || '').trim();
        const summary = String(raw.summaryAr || raw.summaryEn || '').trim();
        if (!isRelevantPreciousMetalsOrMacroWire(title, summary)) continue;

        const upstreamSource = String(raw.source || 'External RSS Feed').trim();
        const wireItem: NewsItem = {
          ...(raw as NewsItem),
          imageUrl: resolveLicensedCoverImage(raw.imageUrl, WIRE_FALLBACK_COVER),
          thumbnailUrl: resolveLicensedCoverImage(raw.thumbnailUrl || raw.imageUrl, WIRE_FALLBACK_COVER),
          source: upstreamSource,
          sourceType: 'imported',
          author: `External Wire — ${upstreamSource}`,
        };
        // Append after any GoldPulse Live-authored articles; never unshift above verified CMS items
        this.newsList.push(wireItem);
        existingIds.add(wireItem.id);
        added++;
      }
      if (added > 0) {
        this.saveNews();
      }
      return added;
    } catch {
      return 0;
    }
  }

  // Dynamic Categories API
  public getCategories(): { id: string; nameAr: string; nameEn: string }[] {
    const categoriesMap = new Map<string, { id: string; nameAr: string; nameEn: string }>();
    
    // Default categories from configuration
    NEWS_SUBCATEGORIES.forEach((cat) => {
      categoriesMap.set(cat.id, {
        id: cat.id,
        nameAr: cat.nameAr,
        nameEn: cat.nameEn
      });
    });

    // Plus custom categories existing in database
    this.newsList.forEach((item) => {
      if (item.category && !categoriesMap.has(item.category)) {
        categoriesMap.set(item.category, {
          id: item.category,
          nameAr: item.categoryLabelAr || item.category,
          nameEn: item.categoryLabelEn || item.category
        });
      }
    });

    return Array.from(categoriesMap.values());
  }

  public getSubcategories(categoryKey: string): { id: string; nameAr: string; nameEn: string }[] {
    const subcats: { id: string; nameAr: string; nameEn: string }[] = [];
    const key = categoryKey ? categoryKey.toLowerCase().trim() : '';

    if (key === 'gold') {
      subcats.push(
        { id: 'gold_spot', nameAr: 'أسعار الأونصة والعيارات', nameEn: 'Gold Spot & Karats' },
        { id: 'gold_bullion', nameAr: 'الصاغة والسبائك الاستثمارية', nameEn: 'Bullion & Coins' },
        { id: 'gold_inflation', nameAr: 'احتياطيات الذهب والتضخم', nameEn: 'Reserves & Inflation' },
        { id: 'gold_analysis', nameAr: 'تحليلات أسعار الذهب', nameEn: 'Gold Technical Analysis' }
      );
    } else if (key === 'silver') {
      subcats.push(
        { id: 'silver_spot', nameAr: 'أسعار الفضة اللحظية', nameEn: 'Silver Spot Rates' },
        { id: 'silver_bullion', nameAr: 'السبائك والاستثمار', nameEn: 'Silver Bullion' },
        { id: 'silver_industrial', nameAr: 'الطلب الصناعي', nameEn: 'Industrial Demand' }
      );
    } else if (key === 'forex') {
      subcats.push(
        { id: 'usd', nameAr: 'الدولار الأمريكي (USD)', nameEn: 'US Dollar' },
        { id: 'eur_usd', nameAr: 'اليورو مقابل الدولار (EUR/USD)', nameEn: 'EUR/USD' },
        { id: 'jpy', nameAr: 'الين الياباني (JPY)', nameEn: 'Japanese Yen' },
        { id: 'forex_market', nameAr: 'سوق الصرف الأجنبي اللحظي', nameEn: 'Live Forex Market' }
      );
    } else if (key === 'crypto') {
      subcats.push(
        { id: 'btc', nameAr: 'البيتكوين (BTC)', nameEn: 'Bitcoin' },
        { id: 'eth', nameAr: 'الإيثريوم (ETH)', nameEn: 'Ethereum' },
        { id: 'altcoins', nameAr: 'العملات المشفرة البديلة', nameEn: 'Altcoins' },
        { id: 'crypto_regulation', nameAr: 'التشريعات والتقنية', nameEn: 'Regulation & Tech' }
      );
    } else if (key === 'stocks' || key === 'egypt_stocks') {
      subcats.push(
        { id: 'us_stocks', nameAr: 'الأسهم الأمريكية', nameEn: 'US Equities' },
        { id: 'egx', nameAr: 'البورصة المصرية EGX', nameEn: 'EGX Exchange' },
        { id: 'tech_stocks', nameAr: 'شركات التكنولوجيا الكبرى', nameEn: 'Big Tech' },
        { id: 'earnings', nameAr: 'أرباح الشركات', nameEn: 'Corporate Earnings' }
      );
    } else if (key === 'central_banks' || key === 'fed') {
      subcats.push(
        { id: 'fed_rates', nameAr: 'أسعار الفائدة الفيدرالية', nameEn: 'Fed Interest Rates' },
        { id: 'central_bank_policy', nameAr: 'السياسات النقدية العالمية', nameEn: 'Monetary Policy' },
        { id: 'sovereign_gold', nameAr: 'احتياطيات الذهب السيادية', nameEn: 'Sovereign Gold Reserves' }
      );
    } else if (key === 'technical') {
      subcats.push(
        { id: 'levels', nameAr: 'مستويات الدعم والمقاومة', nameEn: 'Support & Resistance' },
        { id: 'patterns', nameAr: 'نماذج الشارت والفيبوناتشي', nameEn: 'Chart Patterns & Fib' },
        { id: 'indicators', nameAr: 'مؤشرات التداول اللحظية', nameEn: 'Trading Indicators' }
      );
    } else if (key === 'fundamental') {
      subcats.push(
        { id: 'bonds', nameAr: 'عوائد السندات والتضخم', nameEn: 'Bond Yields & CPI' },
        { id: 'macro', nameAr: 'مؤشرات النمو الكلي', nameEn: 'Macro Growth' },
        { id: 'geopolitical', nameAr: 'التطورات الجيوسياسية', nameEn: 'Geopolitical Risk' }
      );
    }

    // Include subcategories existing in database
    this.newsList.forEach((item) => {
      if (item.category && item.category.toLowerCase() === key && item.subcategory) {
        if (!subcats.some((s) => s.id === item.subcategory)) {
          subcats.push({
            id: item.subcategory,
            nameAr: item.subcategoryLabelAr || item.subcategory,
            nameEn: item.subcategoryLabelEn || item.subcategory
          });
        }
      }
    });

    return subcats;
  }

  // Filter & Search API
  public getNews(filters?: NewsFilters): NewsItem[] {
    this.ensureInitialServerSync();
    let list = [...(this.newsList || [])].sort((a, b) => {
      const aVerifiedCms = Boolean((a as any)?.fromServerCms) ? 1 : 0;
      const bVerifiedCms = Boolean((b as any)?.fromServerCms) ? 1 : 0;
      if (aVerifiedCms !== bVerifiedCms) return bVerifiedCms - aVerifiedCms;
      const tsA = new Date(a?.publishedAt || a?.updatedAt || a?.createdAt || 0).getTime();
      const tsB = new Date(b?.publishedAt || b?.updatedAt || b?.createdAt || 0).getTime();
      return tsB - tsA;
    });

    if (!filters?.includeDeleted) {
      list = list.filter((n) => n && !n.isDeleted);
    }

    if (!filters) return list;

    if (filters.search && filters.search.trim()) {
      const q = filters.search.toLowerCase().trim();
      list = list.filter((n) =>
        n && (
          (n.titleAr || '').toLowerCase().includes(q) ||
          (n.titleEn || '').toLowerCase().includes(q) ||
          (n.summaryAr || '').toLowerCase().includes(q) ||
          (n.summaryEn || '').toLowerCase().includes(q) ||
          (n.author || '').toLowerCase().includes(q) ||
          (n.category || '').toLowerCase().includes(q)
        )
      );
    }

    if (filters.status && filters.status !== 'all') {
      list = list.filter((n) => n && n.status === filters.status);
    }

    if (filters.isFeatured !== undefined) {
      list = list.filter((n) => n && !!n.isFeatured === filters.isFeatured);
    }

    if (filters.isUrgent !== undefined) {
      list = list.filter((n) => n && !!n.isUrgent === filters.isUrgent);
    }

    if (filters.subcategory && filters.subcategory !== 'all') {
      const subKey = filters.subcategory.toLowerCase();
      list = list.filter((n) => n && n.subcategory && n.subcategory.toLowerCase() === subKey);
    }

    if (filters.category && filters.category !== 'all') {
      const catKey = filters.category.toLowerCase();
      list = list.filter((n) => {
        if (!n) return false;
        const itemCat = n.category ? n.category.toLowerCase() : '';
        if (itemCat === catKey) return true;
        
        // Intelligent keyword fallback if exact category key differs
        const titleAndSummary = ((n.titleAr || '') + ' ' + (n.summaryAr || '') + ' ' + (n.categoryLabelAr || '')).toLowerCase();
        if (catKey === 'gold' && (itemCat.includes('gold') || titleAndSummary.includes('ذهب') || titleAndSummary.includes('صاغة') || titleAndSummary.includes('سبائك'))) return true;
        if (catKey === 'silver' && (itemCat.includes('silver') || titleAndSummary.includes('فضة'))) return true;
        if (catKey === 'forex' && (itemCat.includes('forex') || titleAndSummary.includes('دولار') || titleAndSummary.includes('عملات') || titleAndSummary.includes('صرف'))) return true;
        if (catKey === 'crypto' && (itemCat.includes('crypto') || titleAndSummary.includes('بيتكوين') || titleAndSummary.includes('إيثريوم') || titleAndSummary.includes('مشفرة'))) return true;
        if (catKey === 'stocks' && (itemCat.includes('stock') || titleAndSummary.includes('أسهم') || titleAndSummary.includes('تكنولوجيا'))) return true;
        if (catKey === 'egypt_stocks' && (itemCat.includes('egypt') || titleAndSummary.includes('مصر') || titleAndSummary.includes('بورصة') || titleAndSummary.includes('جنيه') || titleAndSummary.includes('egx'))) return true;
        if (catKey === 'indices' && (itemCat.includes('index') || itemCat.includes('indices') || titleAndSummary.includes('مؤشر') || titleAndSummary.includes('داو') || titleAndSummary.includes('ناسداك'))) return true;
        if (catKey === 'oil' && (itemCat.includes('oil') || titleAndSummary.includes('نفط') || titleAndSummary.includes('برنت') || titleAndSummary.includes('خام'))) return true;
        if (catKey === 'gas' && (itemCat.includes('gas') || titleAndSummary.includes('غاز'))) return true;
        if (catKey === 'central_banks' && (itemCat.includes('bank') || titleAndSummary.includes('بنوك') || titleAndSummary.includes('مركزي') || titleAndSummary.includes('احتياطيات'))) return true;
        if (catKey === 'fed' && (itemCat.includes('fed') || titleAndSummary.includes('فيدرالي') || titleAndSummary.includes('باول') || titleAndSummary.includes('فائدة'))) return true;
        if (catKey === 'economy' && (itemCat.includes('econ') || titleAndSummary.includes('اقتصاد') || titleAndSummary.includes('تضخم') || titleAndSummary.includes('نمو'))) return true;
        if (catKey === 'urgent' && (n.isUrgent || itemCat.includes('urgent') || titleAndSummary.includes('عاجل'))) return true;
        if (catKey === 'technical' && (itemCat.includes('tech') || titleAndSummary.includes('فني') || titleAndSummary.includes('شارت') || titleAndSummary.includes('دعم'))) return true;
        if (catKey === 'fundamental' && (itemCat.includes('fund') || titleAndSummary.includes('أساسي') || titleAndSummary.includes('سندات'))) return true;
        if (catKey === 'educational' && (itemCat.includes('edu') || titleAndSummary.includes('تعليم') || titleAndSummary.includes('دليل'))) return true;
        if (catKey === 'market_forecasts' && (itemCat.includes('fore') || titleAndSummary.includes('توقع') || titleAndSummary.includes('هدف'))) return true;
        if (catKey === 'interviews_reports' && (itemCat.includes('report') || titleAndSummary.includes('تقرير') || titleAndSummary.includes('مقابلة'))) return true;
        if (catKey === 'ai_analytics' && (n.sourceType === 'ai_generated' || titleAndSummary.includes('ذكاء') || titleAndSummary.includes('ai'))) return true;
        if (catKey === 'breaking-gold' && (n.isUrgent || itemCat.includes('gold') || itemCat === 'urgent' || titleAndSummary.includes('ذهب'))) return true;
        if (catKey === 'egypt-local-gold' && (titleAndSummary.includes('مصر') || titleAndSummary.includes('عيار 21') || titleAndSummary.includes('صاغة'))) return true;
        if (catKey === 'arab-markets' && (titleAndSummary.includes('سعودية') || titleAndSummary.includes('إمارات') || titleAndSummary.includes('كويت') || titleAndSummary.includes('خليج') || titleAndSummary.includes('قطر'))) return true;
        if (catKey === 'global-spot-metals' && (itemCat.includes('gold') || itemCat.includes('spot') || titleAndSummary.includes('xau') || titleAndSummary.includes('أونصة'))) return true;
        if (catKey === 'central-banks-fed' && (itemCat.includes('fed') || itemCat.includes('bank') || titleAndSummary.includes('فيدرالي') || titleAndSummary.includes('مركزي') || titleAndSummary.includes('fed'))) return true;
        if (catKey === 'inflation-and-usd' && (itemCat.includes('forex') || itemCat.includes('econ') || titleAndSummary.includes('تضخم') || titleAndSummary.includes('دولار') || titleAndSummary.includes('cpi'))) return true;
        if (catKey === 'silver-and-platinum' && (itemCat.includes('silver') || titleAndSummary.includes('فضة') || titleAndSummary.includes('بلاتين') || titleAndSummary.includes('xag'))) return true;
        if (catKey === 'mining-and-supply' && (titleAndSummary.includes('تعدين') || titleAndSummary.includes('مناجم') || titleAndSummary.includes('إنتاج') || titleAndSummary.includes('mining'))) return true;
        if (catKey === 'forecasts-and-institutional' && (itemCat.includes('forecast') || itemCat.includes('analysis') || titleAndSummary.includes('توقع') || titleAndSummary.includes('بنك') || titleAndSummary.includes('goldman') || titleAndSummary.includes('jpmorgan'))) return true;
        if (catKey === 'editorial-explainers' && (n.source === 'GoldPulse Live Editorial Research' || itemCat === 'editorial-explainers' || itemCat === 'educational')) return true;

        return false;
      });
    }

    if (filters.sourceType && filters.sourceType !== 'all') {
      list = list.filter((n) => n && n.sourceType === filters.sourceType);
    }

    if (filters.author && filters.author !== 'all') {
      list = list.filter((n) => n && n.author === filters.author);
    }

    if (filters.language && filters.language !== 'all') {
      list = list.filter((n) => n && n.languageSupport?.includes(filters.language as any));
    }

    return list;
  }

  // Find article by Slug or ID
  public getNewsBySlug(slug: string): NewsItem | undefined {
    if (!slug) return undefined;
    const clean = slug.toLowerCase().trim();

    return this.newsList.find(
      (n) =>
        !n.isDeleted &&
        (n.slugAr.toLowerCase() === clean ||
         n.slugEn.toLowerCase() === clean ||
         n.id.toLowerCase() === clean)
    );
  }

  public getNewsById(id: string): NewsItem | undefined {
    return this.newsList.find((n) => n.id === id);
  }

  // Create article (manual or AI)
  public addNews(raw: Partial<NewsItem>, userEmail: string = 'AI Agent / Admin'): NewsItem {
    const timestamp = new Date().toISOString();
    const id = raw.id || `news-${Date.now()}`;

    const titleAr = raw.titleAr || 'خبر عاجل من أسواق الذهب والمعادن';
    const titleEn = raw.titleEn || raw.titleAr || 'Breaking Gold & Financial Market News';
    const summaryAr = raw.summaryAr || 'تحليل ومتابعة حية لأحدث تحركات أسعار الذهب وبورصة الصاغة العالمية.';
    const summaryEn = raw.summaryEn || raw.summaryAr || 'Real-time analysis and live coverage of global spot gold movements.';
    const contentAr = raw.contentAr || `<p>${summaryAr}</p>`;
    const contentEn = raw.contentEn || `<p>${summaryEn}</p>`;

    const slugAr = raw.slugAr || generateSlug(titleAr, 'ar');
    const slugEn = raw.slugEn || generateSlug(titleEn, 'en');

    const imageUrl = resolveLicensedCoverImage(raw.imageUrl, DEFAULT_LICENSED_COVER);

    const newItem: NewsItem = {
      id,
      slugAr,
      slugEn,
      titleAr,
      titleEn,
      summaryAr,
      summaryEn,
      contentAr,
      contentEn,
      category: raw.category || 'gold',
      categoryLabelAr: raw.categoryLabelAr || 'أسواق الذهب',
      categoryLabelEn: raw.categoryLabelEn || 'Gold Markets',
      subcategory: raw.subcategory,
      subcategoryLabelAr: raw.subcategoryLabelAr,
      subcategoryLabelEn: raw.subcategoryLabelEn,
      source: raw.source || 'GoldPulse Live',
      sourceType: raw.sourceType || (userEmail.includes('AI') ? 'ai_generated' : 'manual'),
      status: raw.status || 'draft',
      time: 'الآن',
      createdAt: timestamp,
      updatedAt: timestamp,
      publishedAt: raw.status === 'published' ? timestamp : undefined,
      scheduledAt: raw.scheduledAt,
      imageUrl,
      thumbnailUrl: raw.thumbnailUrl || imageUrl,
      isUrgent: raw.isUrgent || false,
      isFeatured: raw.isFeatured || false,
      views: raw.views || 0,
      readTimeMinutes: raw.readTimeMinutes || 3,
      author: raw.author || 'GoldPulse Content Team',
      authorRole: raw.authorRole || 'Editor',
      authorAvatar: raw.authorAvatar,
      languageSupport: ['ar', 'en'],
      seo: raw.seo || this.buildDefaultSeo(titleAr, titleEn, summaryAr, summaryEn, slugAr, imageUrl),
      versions: [
        {
          versionNumber: 1,
          timestamp,
          editedBy: userEmail,
          titleAr,
          titleEn,
          summaryAr,
          summaryEn,
          contentAr,
          contentEn,
          changeSummaryAr: 'إنشاء السجل الأولي للمحتوى'
        }
      ],
      activityLogs: [
        {
          id: `act-${Date.now()}`,
          action: raw.sourceType === 'ai_generated' ? 'AI Generated' : 'Created',
          performedBy: userEmail,
          timestamp,
          notesAr: `تمت إضافة المقال بنجاح وتوليد الـ Slugs والـ SEO`
        }
      ]
    };

    this.newsList.unshift(newItem);
    this.saveNews();
    return newItem;
  }

  // Update existing article (creates new Version & Activity Log)
  public updateNews(id: string, updates: Partial<NewsItem>, userEmail: string = 'Admin Editor'): NewsItem {
    const index = this.newsList.findIndex((n) => n.id === id);
    if (index === -1) {
      throw new Error(`Article with ID ${id} not found.`);
    }

    const current = this.newsList[index];
    const timestamp = new Date().toISOString();

    const titleAr = updates.titleAr ?? current.titleAr;
    const titleEn = updates.titleEn ?? current.titleEn;
    const summaryAr = updates.summaryAr ?? current.summaryAr;
    const summaryEn = updates.summaryEn ?? current.summaryEn;
    const contentAr = updates.contentAr ?? current.contentAr;
    const contentEn = updates.contentEn ?? current.contentEn;

    const slugAr = updates.slugAr || (updates.titleAr && updates.titleAr !== current.titleAr ? generateSlug(titleAr, 'ar') : current.slugAr);
    const slugEn = updates.slugEn || (updates.titleEn && updates.titleEn !== current.titleEn ? generateSlug(titleEn, 'en') : current.slugEn);

    const imageUrl = updates.imageUrl ?? current.imageUrl;

    const newVersionNumber = (current.versions?.length || 0) + 1;
    const newVersion: NewsVersion = {
      versionNumber: newVersionNumber,
      timestamp,
      editedBy: userEmail,
      titleAr,
      titleEn,
      summaryAr,
      summaryEn,
      contentAr,
      contentEn,
      changeSummaryAr: `تحديث بواسطة (${userEmail})`
    };

    const newActivity: NewsActivityLog = {
      id: `act-${Date.now()}`,
      action: 'Edited',
      performedBy: userEmail,
      timestamp,
      notesAr: `تعديل المحتوى وإنشاء الإصدار رقم (${newVersionNumber})`
    };

    const updatedItem: NewsItem = {
      ...current,
      ...updates,
      titleAr,
      titleEn,
      summaryAr,
      summaryEn,
      contentAr,
      contentEn,
      slugAr,
      slugEn,
      imageUrl,
      updatedAt: timestamp,
      versions: [newVersion, ...(current.versions || [])],
      activityLogs: [newActivity, ...(current.activityLogs || [])]
    };

    this.newsList[index] = updatedItem;
    this.saveNews();
    return updatedItem;
  }

  // Change Status (Publish, Unpublish, Archive, Approve, Review)
  public changeStatus(id: string, newStatus: NewsStatus, userEmail: string = 'Admin Publisher'): NewsItem {
    const item = this.getNewsById(id);
    if (!item) throw new Error('Article not found');

    const timestamp = new Date().toISOString();
    let actionName: NewsActivityLog['action'] = 'Edited';

    if (newStatus === 'published') {
      actionName = 'Published';
    } else if (newStatus === 'archived') {
      actionName = 'Archived';
    } else if (item.status === 'published') {
      actionName = 'Unpublished';
    }

    const activity: NewsActivityLog = {
      id: `act-${Date.now()}`,
      action: actionName,
      performedBy: userEmail,
      timestamp,
      notesAr: `تغيير الحالة من (${item.status}) إلى (${newStatus})`
    };

    return this.updateNews(
      id,
      {
        status: newStatus,
        publishedAt: newStatus === 'published' ? (item.publishedAt || timestamp) : item.publishedAt,
        activityLogs: [activity, ...(item.activityLogs || [])]
      },
      userEmail
    );
  }

  // Duplicate Article as new Draft
  public duplicateNews(id: string, userEmail: string = 'Admin Editor'): NewsItem {
    const original = this.getNewsById(id);
    if (!original) throw new Error('Original article not found');

    const timestamp = Date.now();
    const newTitleAr = `${original.titleAr} (نسخة مكررة)`;
    const newTitleEn = `${original.titleEn} (Copy)`;

    return this.addNews(
      {
        ...original,
        id: `news-copy-${timestamp}`,
        titleAr: newTitleAr,
        titleEn: newTitleEn,
        slugAr: `${original.slugAr}-copy-${timestamp}`,
        slugEn: `${original.slugEn}-copy-${timestamp}`,
        status: 'draft',
        sourceType: 'manual',
        views: 0
      },
      userEmail
    );
  }

  // Soft Delete
  public softDeleteNews(id: string, userEmail: string = 'Admin'): NewsItem {
    const item = this.getNewsById(id);
    if (!item) throw new Error('Article not found');

    const activity: NewsActivityLog = {
      id: `act-${Date.now()}`,
      action: 'Deleted',
      performedBy: userEmail,
      timestamp: new Date().toISOString(),
      notesAr: 'تم إرسال المقال إلى سلة المحذوفات (Soft Delete)'
    };

    return this.updateNews(
      id,
      {
        isDeleted: true,
        status: 'archived',
        activityLogs: [activity, ...(item.activityLogs || [])]
      },
      userEmail
    );
  }

  // Restore Soft Deleted Article
  public restoreNews(id: string, userEmail: string = 'Admin'): NewsItem {
    const item = this.getNewsById(id);
    if (!item) throw new Error('Article not found');

    const activity: NewsActivityLog = {
      id: `act-${Date.now()}`,
      action: 'Restored',
      performedBy: userEmail,
      timestamp: new Date().toISOString(),
      notesAr: 'تمت استعادة المقال من سلة المحذوفات'
    };

    return this.updateNews(
      id,
      {
        isDeleted: false,
        status: 'draft',
        activityLogs: [activity, ...(item.activityLogs || [])]
      },
      userEmail
    );
  }

  // Production-Ready Permanent Delete with Server Media Storage Cleanup & Role Control
  public async deleteNewsPermanently(
    id: string,
    userRole: string = 'super_admin',
    userEmail: string = 'Admin'
  ): Promise<{ success: boolean; error?: string }> {
    // 1. Role Permission Guard
    if (userRole !== 'admin' && userRole !== 'super_admin') {
      return {
        success: false,
        error: 'عذراً، ليس لديك الصلاحية المطلوبة لحذف المقالات. هذه الصلاحية مقتصرة حصرياً على المدراء والمشرفين (Admin / Super Admin).'
      };
    }

    const item = this.newsList.find((n) => n.id === id);
    if (!item) {
      return { success: false, error: 'عذراً، المقال المطلوب غير موجود أو تم حذفه بالفعل.' };
    }

    // 2. Clean up server uploaded cover image if stored in /uploads/
    if (item.imageUrl && item.imageUrl.startsWith('/uploads/')) {
      try {
        await fetch('/api/upload/delete', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...adminService.getAuthHeaders(),
          },
          body: JSON.stringify({ url: item.imageUrl })
        });
      } catch (err) {
        console.warn('Could not delete cover image file from server:', err);
      }
    }

    // Clean up thumbnail if different and stored in /uploads/
    if (item.thumbnailUrl && item.thumbnailUrl !== item.imageUrl && item.thumbnailUrl.startsWith('/uploads/')) {
      try {
        await fetch('/api/upload/delete', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...adminService.getAuthHeaders(),
          },
          body: JSON.stringify({ url: item.thumbnailUrl })
        });
      } catch (err) {
        console.warn('Could not delete thumbnail image file from server:', err);
      }
    }

    // 3. Remove article from memory and localStorage
    this.newsList = this.newsList.filter((n) => n.id !== id);
    this.saveNews();

    return { success: true };
  }

  // Synchronous permanent delete helper fallback
  public permanentDeleteNews(id: string): void {
    const item = this.newsList.find((n) => n.id === id);
    if (item && item.imageUrl && item.imageUrl.startsWith('/uploads/')) {
      fetch('/api/upload/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminService.getAuthHeaders(),
        },
        body: JSON.stringify({ url: item.imageUrl })
      }).catch((e) => console.warn(e));
    }
    this.newsList = this.newsList.filter((n) => n.id !== id);
    this.saveNews();
  }

  // Bulk Permanent Delete
  public async bulkPermanentDelete(
    ids: string[],
    userRole: string = 'super_admin',
    userEmail: string = 'Admin'
  ): Promise<{ success: boolean; deletedCount: number; error?: string }> {
    if (userRole !== 'admin' && userRole !== 'super_admin') {
      return {
        success: false,
        deletedCount: 0,
        error: 'عذراً، ليس لديك الصلاحية المطلوبة لحذف المقالات. هذه الصلاحية مقتصرة على المدراء والمشرفين (Admin / Super Admin).'
      };
    }

    let deletedCount = 0;
    for (const id of ids) {
      const res = await this.deleteNewsPermanently(id, userRole, userEmail);
      if (res.success) {
        deletedCount++;
      }
    }

    return { success: true, deletedCount };
  }

  // Restore Version
  public restoreVersion(id: string, versionNumber: number, userEmail: string = 'Admin'): NewsItem {
    const item = this.getNewsById(id);
    if (!item) throw new Error('Article not found');

    const targetVersion = item.versions?.find((v) => v.versionNumber === versionNumber);
    if (!targetVersion) throw new Error(`Version ${versionNumber} not found.`);

    return this.updateNews(
      id,
      {
        titleAr: targetVersion.titleAr,
        titleEn: targetVersion.titleEn,
        summaryAr: targetVersion.summaryAr,
        summaryEn: targetVersion.summaryEn,
        contentAr: targetVersion.contentAr,
        contentEn: targetVersion.contentEn
      },
      `${userEmail} (استعادة النسخة #${versionNumber})`
    );
  }

  // Bulk Actions
  public bulkUpdateStatus(ids: string[], newStatus: NewsStatus, userEmail: string = 'Admin'): void {
    ids.forEach((id) => {
      try {
        this.changeStatus(id, newStatus, userEmail);
      } catch (e) {
        console.error(`Failed to change status for ${id}:`, e);
      }
    });
  }

  public bulkSoftDelete(ids: string[], userEmail: string = 'Admin'): void {
    ids.forEach((id) => {
      try {
        this.softDeleteNews(id, userEmail);
      } catch (e) {
        console.error(`Failed to soft delete ${id}:`, e);
      }
    });
  }

  public exportNewsJson(ids?: string[]): string {
    const list = ids && ids.length > 0
      ? this.newsList.filter((n) => ids.includes(n.id))
      : this.newsList;
    return JSON.stringify(list, null, 2);
  }
}

export const newsService = new NewsService();
