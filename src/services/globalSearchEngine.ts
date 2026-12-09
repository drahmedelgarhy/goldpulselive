import { MASTER_MARKET_ASSETS, DetailedMarketAsset } from '../data/marketsData';
import { ALL_COUNTRIES } from '../data/countriesData';
import { TOOLS_REGISTRY, ToolItem } from '../data/toolsRegistry';
const EGYPT_GOLD_KARATS_LIST = [
  { karat: '24', nameAr: 'عيار 24' },
  { karat: '21', nameAr: 'عيار 21' },
  { karat: '18', nameAr: 'عيار 18' },
  { karat: '14', nameAr: 'عيار 14' },
  { karat: 'pound', nameAr: 'الجنيه الذهب' },
];

export type SearchCategoryType = 'all' | 'tools' | 'markets' | 'academy' | 'technical' | 'countries';

export interface SearchResultItem {
  id: string;
  type: 'page' | 'tool' | 'asset' | 'karat' | 'article' | 'country' | 'indicator';
  categoryType: SearchCategoryType;
  titleAr: string;
  titleEn?: string;
  descriptionAr: string;
  url: string;
  tabId?: string;
  articleSlug?: string;
  assetId?: string;
  countrySlug?: string;
  toolSlug?: string;
  iconType: 'tool' | 'gold' | 'silver' | 'crypto' | 'stock' | 'forex' | 'academy' | 'technical' | 'country';
  badge?: string;
  keywords?: string[];
  score?: number;
  highlightSnippets?: {
    title: string;
    description: string;
  };
  extraData?: any;
}

/**
 * Arabic text normalization helper
 * Standardizes Arabic characters (أ,إ,آ -> ا), (ة -> ه), (ى -> ي), and strips Tashkeel/Diacritics
 */
export function normalizeArabicText(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // Remove tashkeel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\w\s\u0600-\u06FF]/g, ' ') // Remove special symbols
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Global Site Search Engine - Dynamically indexes all pages, assets, karats, tools, articles, countries & indicators
 */
export class GlobalSearchEngine {
  private static staticIndex: SearchResultItem[] = [];
  private static isIndexed = false;

  public static buildIndex(liveAssets: DetailedMarketAsset[] = []): SearchResultItem[] {
    const items: SearchResultItem[] = [];

    // 1. Primary Pages & Landing Pages
    items.push(
      {
        id: 'page_home',
        type: 'page',
        categoryType: 'all',
        titleAr: 'الرئيسية - منصة GoldPulse Live',
        titleEn: 'Home Page',
        descriptionAr: 'الصفحة الرئيسية لمنصة GoldPulse لمتابعة أسعار الذهب، المعادن الثمينة، والأسواق المباشرة.',
        url: '/',
        tabId: 'home',
        iconType: 'gold',
        badge: 'رئيسي',
      },
      {
        id: 'page_prices',
        type: 'page',
        categoryType: 'markets',
        titleAr: 'مركز الأسواق والأسعار المباشرة',
        titleEn: 'Markets & Prices Hub',
        descriptionAr: 'مركز تتبع أسعار الذهب العالمي، الفضة، العملات الأجنبية، البورصة الأمريكية، والعملات الرقمية.',
        url: '/prices',
        tabId: 'prices',
        iconType: 'gold',
        badge: 'مركز أسعار',
      },
      {
        id: 'page_crypto',
        type: 'page',
        categoryType: 'markets',
        titleAr: 'سوق العملات الرقمية والمشفرة',
        titleEn: 'Crypto Market Hub',
        descriptionAr: 'تتبع المباشر لأسعار البيتكوين، الإيثيريوم والعملات المشفرة مع رسوم بيانية تفاعلية.',
        url: '/crypto',
        tabId: 'prices',
        iconType: 'crypto',
        badge: 'أسواق',
      },
      {
        id: 'page_stocks',
        type: 'page',
        categoryType: 'markets',
        titleAr: 'سوق الأسهم العالمية والشركات الكبرى',
        titleEn: 'Global Stocks Hub',
        descriptionAr: 'أسعار أسهم أبل، مايكروسوفت، إنفيديا، تسلا، وأكبر شركات التكنولوجيا والمؤشرات.',
        url: '/stocks',
        tabId: 'prices',
        iconType: 'stock',
        badge: 'أسهم',
      },
      {
        id: 'page_technical',
        type: 'page',
        categoryType: 'technical',
        titleAr: 'التحليل الفني المباشر للذهب والعملات',
        titleEn: 'Live Technical Analysis',
        descriptionAr: 'تحليلات فنية احترافية لحظية للذهب والعملات والمؤشرات مع مستويات الدعم والمقاومة ومؤشرات RSI وMACD.',
        url: '/technical-analysis',
        tabId: 'technical',
        iconType: 'technical',
        badge: 'تحليل فني',
      },
      {
        id: 'page_bitcoin_crypto',
        type: 'page',
        categoryType: 'markets',
        titleAr: 'البيتكوين والعملات الرقمية (مباشر)',
        titleEn: 'Live Bitcoin & Crypto Hub',
        descriptionAr: 'تابع سعر وتحرك البيتكوين BTC/USD والعملات الرقمية الكبرى لحظة بلحظة.',
        url: '/crypto',
        tabId: 'crypto-hub',
        iconType: 'crypto',
        badge: 'البيتكوين',
      },
      {
        id: 'page_community',
        type: 'page',
        categoryType: 'all',
        titleAr: 'مجتمع نبض الذهب مباشر',
        titleEn: 'GoldPulse Live Community',
        descriptionAr: 'تفاعل مع مجتمع مستثمري ومتابعي أسعار الذهب في مصر والسعودية والإمارات.',
        url: '/community',
        tabId: 'community',
        iconType: 'gold',
        badge: 'المجتمع',
      },
      {
        id: 'page_tools',
        type: 'page',
        categoryType: 'tools',
        titleAr: 'أدوات وحاسبات GoldPulse المالية',
        titleEn: 'GoldPulse Tools & Calculators',
        descriptionAr: 'الصفحة المرجعية الشاملة لجميع حاسبات الذهب بالمصنعية، الزكاة، إدارة المخاطرة، واللوت.',
        url: '/tools',
        tabId: 'tools',
        iconType: 'tool',
        badge: 'مرجع الأدوات',
      }
    );

    // 2. All GoldPulse Tools from Registry
    TOOLS_REGISTRY.forEach((tool) => {
      items.push({
        id: `tool_${tool.id}`,
        type: 'tool',
        categoryType: 'tools',
        titleAr: tool.titleAr,
        titleEn: tool.titleEn,
        descriptionAr: tool.descriptionAr,
        url: `/tools?tool=${tool.slug}`,
        tabId: 'tools',
        toolSlug: tool.slug,
        iconType: 'tool',
        badge: tool.badge || 'أداة',
        keywords: tool.keywords,
      });
    });

    // 3. Karats & Gold Units (عيار 24, 21, 18, 14, الجنيه الذهب)
    EGYPT_GOLD_KARATS_LIST.forEach((karat) => {
      items.push({
        id: `karat_${karat.karat}`,
        type: 'karat',
        categoryType: 'markets',
        titleAr: `${karat.nameAr} - سعر الذهب اليوم`,
        descriptionAr: `سعر جرام الذهب ${karat.nameAr} خام بدون مصنعية وفي محلات الصاغة اليوم.`,
        url: `/gold-prices/egypt`,
        tabId: 'egypt-gold',
        countrySlug: 'egypt',
        iconType: 'gold',
        badge: 'سوق الصاغة',
        extraData: karat,
      });
    });

    // 4. Market Assets (Spot Gold, Silver, BTC, AAPL, DXY, USD/EGP...)
    const mergedAssets = liveAssets.length > 0 ? liveAssets : MASTER_MARKET_ASSETS;
    mergedAssets.forEach((asset) => {
      let icon: any = 'gold';
      if (asset.category === 'silver') icon = 'silver';
      else if (asset.category === 'crypto') icon = 'crypto';
      else if (asset.category === 'stocks') icon = 'stock';
      else if (asset.category === 'forex') icon = 'forex';

      items.push({
        id: `asset_${asset.id}`,
        type: 'asset',
        categoryType: 'markets',
        titleAr: `${asset.nameAr} (${asset.symbol})`,
        titleEn: `${asset.nameEn} (${asset.ticker})`,
        descriptionAr: asset.descriptionAr || `أسعار حية ومباشرة لـ ${asset.nameAr} مع مؤشرات التحليل الفني والرسوم التفاعلية.`,
        url: asset.category === 'crypto' ? `/crypto/${asset.slug}` : asset.category === 'stocks' ? `/stocks/${asset.slug}` : `/prices/${asset.slug}`,
        tabId: 'prices',
        assetId: asset.slug || asset.id,
        iconType: icon,
        badge: asset.ticker,
        extraData: asset,
      });
    });

    // 5. Country Gold & Silver Pages
    ALL_COUNTRIES.forEach((c) => {
      items.push({
        id: `country_gold_${c.slug}`,
        type: 'country',
        categoryType: 'countries',
        titleAr: `أسعار الذهب اليوم في ${c.nameAr}`,
        titleEn: `Gold Prices in ${c.nameEn}`,
        descriptionAr: `أسعار جرام الذهب لجميع الأعيرة (24، 21، 18)، السبائك والجنيه الذهب بعملة ${c.currencyNameAr} (${c.currencyCode}).`,
        url: `/gold-prices/${c.slug}`,
        tabId: c.slug === 'egypt' ? 'egypt-gold' : 'prices',
        countrySlug: c.slug,
        iconType: 'country',
        badge: c.currencyCode,
        extraData: c,
      });

      items.push({
        id: `country_silver_${c.slug}`,
        type: 'country',
        categoryType: 'countries',
        titleAr: `أسعار الفضة اليوم في ${c.nameAr}`,
        titleEn: `Silver Prices in ${c.nameEn}`,
        descriptionAr: `أسعار أونصة الفضة والجرام عيار 999 و925 والسبائك في ${c.nameAr} بعملة ${c.currencyCode}.`,
        url: `/silver-prices/${c.slug}`,
        tabId: 'prices',
        countrySlug: c.slug,
        iconType: 'silver',
        badge: `فضة ${c.currencyCode}`,
        extraData: c,
      });
    });

    this.staticIndex = items;
    this.isIndexed = true;
    return items;
  }

  /**
   * Performs real fuzzy & relevance-based search across all indexed items
   */
  public static search(
    query: string,
    liveAssets: DetailedMarketAsset[] = [],
    activeCategory: SearchCategoryType = 'all',
    limit = 20
  ): SearchResultItem[] {
    if (!this.isIndexed || liveAssets.length > 0) {
      this.buildIndex(liveAssets);
    }

    const rawQuery = query.trim();
    if (!rawQuery) {
      // Return top featured tools and primary pages when query is empty
      return this.staticIndex
        .filter((item) => activeCategory === 'all' || item.categoryType === activeCategory)
        .slice(0, limit);
    }

    const normQuery = normalizeArabicText(rawQuery);
    const queryTokens = normQuery.split(' ').filter(Boolean);

    const scoredResults: SearchResultItem[] = [];

    for (const item of this.staticIndex) {
      // Category filter match
      if (activeCategory !== 'all' && item.categoryType !== activeCategory) {
        continue;
      }

      const normTitle = normalizeArabicText(item.titleAr);
      const normTitleEn = normalizeArabicText(item.titleEn || '');
      const normDesc = normalizeArabicText(item.descriptionAr);
      const normBadge = normalizeArabicText(item.badge || '');
      const normKeywords = (item.keywords || []).map(normalizeArabicText);

      let score = 0;

      // 1. Exact Match
      if (normTitle === normQuery || normTitleEn === normQuery) {
        score += 200;
      }

      // 2. Starts with query
      if (normTitle.startsWith(normQuery) || normTitleEn.startsWith(normQuery)) {
        score += 120;
      }

      // 3. Keyword Match Boost for Tools
      for (const kw of normKeywords) {
        if (kw === normQuery) {
          score += 150;
        } else if (kw.includes(normQuery) || normQuery.includes(kw)) {
          score += 60;
        }
      }

      // 4. Multi-token match across Title, Desc, Badge, Keywords
      let matchedTokenCount = 0;
      for (const token of queryTokens) {
        let tokenFound = false;
        if (normTitle.includes(token) || normTitleEn.includes(token)) {
          score += 40;
          tokenFound = true;
        }
        if (normDesc.includes(token)) {
          score += 15;
          tokenFound = true;
        }
        if (normBadge.includes(token)) {
          score += 25;
          tokenFound = true;
        }
        if (normKeywords.some((kw) => kw.includes(token))) {
          score += 35;
          tokenFound = true;
        }
        if (tokenFound) matchedTokenCount++;
      }

      // Require matching all search tokens if multi-word query
      if (queryTokens.length > 1 && matchedTokenCount < Math.ceil(queryTokens.length * 0.7)) {
        continue;
      }

      if (score > 0) {
        scoredResults.push({
          ...item,
          score,
          highlightSnippets: {
            title: item.titleAr,
            description: item.descriptionAr,
          },
        });
      }
    }

    // Sort by relevance score descending
    return scoredResults.sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, limit);
  }
}
