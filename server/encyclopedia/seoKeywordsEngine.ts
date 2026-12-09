import fs from 'fs';
import path from 'path';
import { ENCYCLOPEDIA_CATEGORIES_14 } from './taxonomyAndTopics';

export type SeoKeywordIntent = 'informational' | 'commercial' | 'transactional' | 'navigational';

export interface SeoKeywordEntry {
  id: string;
  keyword: string;
  language: 'ar' | 'en';
  categoryId: string;
  categorySlug: string;
  clusterId: string;
  intent: SeoKeywordIntent;
  targetRoute: string;
  priority: 'high' | 'medium' | 'long_tail';
}

export interface SeoKeywordDatabaseStore {
  version: number;
  generatedAt: string;
  totalCount: number;
  byLanguage: { ar: number; en: number };
  byIntent: Record<SeoKeywordIntent, number>;
  byCategory: Record<string, number>;
  keywords: SeoKeywordEntry[];
}

const DATA_DIR = path.join(process.cwd(), 'src', 'data');
export const SEO_KEYWORDS_DB_PATH = path.join(DATA_DIR, 'seo_keyword_database.json');

const AR_COUNTRY_BASES = [
  { slug: 'egypt', ar: 'مصر', en: 'Egypt', cur: 'بالجنيه المصري' },
  { slug: 'saudi-arabia', ar: 'السعودية', en: 'Saudi Arabia', cur: 'بالريال السعودي' },
  { slug: 'uae', ar: 'الإمارات', en: 'UAE', cur: 'بالدرهم الإماراتي' },
  { slug: 'kuwait', ar: 'الكويت', en: 'Kuwait', cur: 'بالدينار الكويتي' },
  { slug: 'qatar', ar: 'قطر', en: 'Qatar', cur: 'بالريال القطري' },
  { slug: 'bahrain', ar: 'البحرين', en: 'Bahrain', cur: 'بالدينار البحريني' },
  { slug: 'oman', ar: 'عمان', en: 'Oman', cur: 'بالريال العماني' },
  { slug: 'jordan', ar: 'الأردن', en: 'Jordan', cur: 'بالدينار الأردني' },
  { slug: 'iraq', ar: 'العراق', en: 'Iraq', cur: 'بالدينار العراقي' },
  { slug: 'morocco', ar: 'المغرب', en: 'Morocco', cur: 'بالدرهم المغربي' },
  { slug: 'algeria', ar: 'الجزائر', en: 'Algeria', cur: 'بالدينار الجزائري' },
  { slug: 'tunisia', ar: 'تونس', en: 'Tunisia', cur: 'بالدينار التونسي' },
  { slug: 'turkey', ar: 'تركيا', en: 'Turkey', cur: 'بالليرة التركية' },
  { slug: 'uk', ar: 'بريطانيا', en: 'UK', cur: 'بالجنيه الإسترليني' },
  { slug: 'usa', ar: 'أمريكا', en: 'USA', cur: 'بالدولار الأمريكي' },
];

const AR_KARATS = ['عيار 24', 'عيار 22', 'عيار 21', 'عيار 18', 'عيار 14', 'عيار 12'];
const EN_KARATS = ['24K Gold', '22K Gold', '21K Gold', '18K Gold', '14K Gold'];

const AR_WEIGHTS = ['1 جرام', '2.5 جرام', '5 جرام', '10 جرام', '20 جرام', '31.1 جرام أونصة', '50 جرام', '100 جرام', '250 جرام', '500 جرام', '1 كيلو'];
const EN_WEIGHTS = ['1g', '2.5g', '5g', '10g', '20g', '1 oz', '50g', '100g', '250g', '500g', '1kg'];

const AR_MODIFIERS = [
  { text: 'اليوم مباشر', intent: 'navigational' as SeoKeywordIntent },
  { text: 'سعر البيع والشراء', intent: 'commercial' as SeoKeywordIntent },
  { text: 'بالمصنعية والدمغة', intent: 'commercial' as SeoKeywordIntent },
  { text: 'بدون مصنعية', intent: 'informational' as SeoKeywordIntent },
  { text: 'تحليل السعر وتوقعات', intent: 'informational' as SeoKeywordIntent },
  { text: 'حاسبة السعر الدقيقة', intent: 'transactional' as SeoKeywordIntent },
  { text: 'مقارنة الأسعار الرسمية', intent: 'commercial' as SeoKeywordIntent },
  { text: 'سعر الاسترداد والكاش باك', intent: 'informational' as SeoKeywordIntent },
];

const EN_MODIFIERS = [
  { text: 'live price today', intent: 'navigational' as SeoKeywordIntent },
  { text: 'per gram price chart', intent: 'informational' as SeoKeywordIntent },
  { text: 'making charges guide', intent: 'informational' as SeoKeywordIntent },
  { text: 'buy and sell rate', intent: 'commercial' as SeoKeywordIntent },
  { text: 'calculator and converter', intent: 'transactional' as SeoKeywordIntent },
  { text: 'bullion purity check', intent: 'informational' as SeoKeywordIntent },
];

const FINANCIAL_TOPICS_AR = [
  'حساب زكاة الذهب 85 جرام',
  'حساب زكاة الفضة 595 جرام',
  'أداة متابعة محفظة الذهب',
  'تحويل أوقية الذهب إلى جرام',
  'الفرق بين الذهب الفوري والعقود الآجلة',
  'تحليل شارت الذهب بالذكاء الاصطناعي',
  'إشارات تداول الذهب اليومية XAUUSD',
  'إشارات تداول الفضة XAGUSD',
  'تأثير الفيدرالي الأمريكي على الذهب',
  'علاقة الدولار الأمريكي بأسعار الذهب',
  'الاستثمار في سبائك الذهب BTC',
  'أسعار الجنيه الذهب البلدي والمغلف',
  'مؤشر الخوف والتضخم وعلاقته بالمعادن',
  'نسبة الذهب إلى الفضة Gold Silver Ratio',
  'أسعار البلاتين والبالاديوم العالمية',
  'دليل الصاغة لشراء السبائك الآمن',
  'كيف تحسب مصنعية الجرام عيار 21',
  'كشف الذهب الأصلي من المغشوش',
  'سيولة سوق السبائك في لندن LBMA',
  'التقويم الاقتصادي وتأثير الفائدة',
];

const FINANCIAL_INTENTS_AR = [
  { prefix: 'دليل شامل عن', intent: 'informational' as SeoKeywordIntent },
  { prefix: 'شرح مبسط لـ', intent: 'informational' as SeoKeywordIntent },
  { prefix: 'أفضل طريقة لـ', intent: 'commercial' as SeoKeywordIntent },
  { prefix: 'حاسبة وأداة', intent: 'transactional' as SeoKeywordIntent },
  { prefix: 'مقارنة احترافية حول', intent: 'commercial' as SeoKeywordIntent },
  { prefix: 'أخطاء شائعة في', intent: 'informational' as SeoKeywordIntent },
  { prefix: 'مخاطر ومزايا', intent: 'informational' as SeoKeywordIntent },
  { prefix: 'استراتيجية', intent: 'informational' as SeoKeywordIntent },
  { prefix: 'تحديث يومي لـ', intent: 'navigational' as SeoKeywordIntent },
  { prefix: 'معايير فحص', intent: 'informational' as SeoKeywordIntent },
  { prefix: 'قواعد احتساب', intent: 'informational' as SeoKeywordIntent },
  { prefix: 'متابعة لحظية لـ', intent: 'navigational' as SeoKeywordIntent },
];

export function buildCategorizedSeoKeywordsDatabase(): SeoKeywordDatabaseStore {
  const seen = new Set<string>();
  const keywords: SeoKeywordEntry[] = [];

  const pushKeyword = (
    rawKeyword: string,
    opts: Omit<SeoKeywordEntry, 'id' | 'keyword'>
  ) => {
    const clean = rawKeyword.replace(/\s+/g, ' ').trim();
    const dedupe = `${opts.language}::${clean.toLowerCase()}`;
    if (!clean || seen.has(dedupe)) return;
    seen.add(dedupe);
    keywords.push({
      id: `kw_${keywords.length + 1}`,
      keyword: clean,
      ...opts,
    });
  };

  // 1. Country x Karat x Modifier (Arabic: 15 * 6 * 8 = 720+)
  for (const c of AR_COUNTRY_BASES) {
    for (const k of AR_KARATS) {
      for (const m of AR_MODIFIERS) {
        pushKeyword(`سعر الذهب ${k} في ${c.ar} ${m.text}`, {
          language: 'ar',
          categoryId: 'precious-metals',
          categorySlug: 'precious-metals',
          clusterId: `country-${c.slug}-gold`,
          intent: m.intent,
          targetRoute: `/gold-prices/${c.slug}`,
          priority: m.intent === 'navigational' ? 'high' : 'medium',
        });
      }
    }
  }

  // 2. Country x Bullion Weight x Modifier (Arabic: 15 * 11 * 6 = 990)
  for (const c of AR_COUNTRY_BASES) {
    for (const w of AR_WEIGHTS) {
      for (const m of AR_MODIFIERS.slice(0, 6)) {
        pushKeyword(`سعر سبيكة ذهب ${w} في ${c.ar} ${m.text}`, {
          language: 'ar',
          categoryId: 'bullion-bars',
          categorySlug: 'bullion-bars',
          clusterId: `bullion-${c.slug}`,
          intent: m.intent,
          targetRoute: `/bullion`,
          priority: w === '10 جرام' || w === '100 جرام' ? 'high' : 'long_tail',
        });
      }
    }
  }

  // 3. Country x Silver purity x Modifier (Arabic: 15 * 4 * 6 = 360)
  for (const c of AR_COUNTRY_BASES) {
    for (const purity of ['فضة نقي 999', 'فضة إيطالي 925', 'سبيكة فضة', 'فضة 958']) {
      for (const m of AR_MODIFIERS.slice(0, 6)) {
        pushKeyword(`سعر جرام ${purity} في ${c.ar} ${m.text}`, {
          language: 'ar',
          categoryId: 'silver-industrial-metals',
          categorySlug: 'silver-industrial-metals',
          clusterId: `silver-${c.slug}`,
          intent: m.intent,
          targetRoute: `/silver-prices/${c.slug}`,
          priority: 'medium',
        });
      }
    }
  }

  // 4. English Country x Karat/Weight/Silver x Modifier (15 * 20 * 6 = 1,800)
  for (const c of AR_COUNTRY_BASES) {
    for (const kw of [
      ...EN_KARATS,
      ...EN_WEIGHTS.map((w) => `${w} Gold Bar`),
      '999 Silver Gram',
      '925 Sterling Silver',
      'Platinum Gram',
      'Palladium Gram',
    ]) {
      for (const m of EN_MODIFIERS) {
        pushKeyword(`${kw} ${c.en} ${m.text}`, {
          language: 'en',
          categoryId: kw.includes('Bar')
            ? 'bullion-bars'
            : kw.includes('Silver') || kw.includes('Platinum') || kw.includes('Palladium')
              ? 'silver-industrial-metals'
              : 'precious-metals',
          categorySlug: kw.includes('Bar') ? 'bullion-bars' : 'precious-metals',
          clusterId: `en-${c.slug}`,
          intent: m.intent,
          targetRoute: `/en/gold-prices/${c.slug}`,
          priority: m.intent === 'navigational' ? 'high' : 'medium',
        });
      }
    }
  }

  // 5. All 14 Encyclopedia Categories x Arabic Subcategories & Financial Topics (14 * ~100 = 1,400+)
  for (const cat of ENCYCLOPEDIA_CATEGORIES_14) {
    for (const sub of cat.subCategories) {
      for (const prefix of FINANCIAL_INTENTS_AR) {
        pushKeyword(`${prefix.prefix} ${sub.nameAr} في ${cat.nameAr}`, {
          language: 'ar',
          categoryId: cat.id,
          categorySlug: cat.slug,
          clusterId: `enc-${cat.id}-${sub.id}`,
          intent: prefix.intent,
          targetRoute: `/library/category/${cat.slug}`,
          priority: 'long_tail',
        });
      }
    }

    for (const topic of FINANCIAL_TOPICS_AR.slice(0, 12)) {
      pushKeyword(`${topic} - ${cat.nameAr}`, {
        language: 'ar',
        categoryId: cat.id,
        categorySlug: cat.slug,
        clusterId: `enc-topic-${cat.id}`,
        intent: 'informational',
        targetRoute: `/library/category/${cat.slug}`,
        priority: 'medium',
      });
    }
  }

  // 6. Portfolio, Zakat, Signals & Chart Analyst Specialized Keywords (~600+)
  const domainAnglesAr = [
    'المقارنة الحسابية الدقيقة',
    'تحليل المخاطر والعوائد',
    'الربط مع الأسعار العالمية',
    'تحديثات الجلسات اليومية',
    'تأثير التضخم وسعر الصرف',
    'قواعد الحساب الاحترافي',
    'معايير الدقة والجودة',
    'تفسير البيانات الرسمية',
    'التطبيق العملي للمستثمر',
    'نصائح التحقق قبل التنفيذ',
    'مؤشرات السيولة والفارق السعري',
    'المتابعة الفورية عبر المنصة',
    'التاريخ السعري طويل الأجل',
    'أدوات القياس والتقييم الرقمي',
    'الحساب بالعملات المحلية والعالمية',
    'الأخطاء الشائعة وطرق تفاديها',
    'ضوابط الحفظ والتقييم المالي',
    'الفرق بين السعر الفوري والآجل',
    'حاسبة المصنعية وضريبة القيمة',
    'مقارنة البنوك والصاغة المحلية',
  ];

  for (const topic of FINANCIAL_TOPICS_AR) {
    for (const angle of domainAnglesAr) {
      pushKeyword(`${topic}: ${angle}`, {
        language: 'ar',
        categoryId: 'trading-mechanics',
        categorySlug: 'trading-mechanics',
        clusterId: 'core-tools-signals',
        intent: 'informational',
        targetRoute: '/tools',
        priority: 'high',
      });
    }
  }

  const enCoreTopics = [
    'Gold Price Per Gram Calculator',
    'Live Spot Gold XAUUSD Chart',
    'Gold Zakat 85 Grams Nisab Calculator',
    'Silver Zakat 595 Grams Nisab Guide',
    'Precious Metals Portfolio Tracker',
    'Gold Spot vs COMEX Futures Spread',
    'AI Chart Pattern Recognition Gold',
    'Institutional XAUUSD Trading Signals',
    'Platinum and Palladium Spot Valuation',
    'Gold Making Fee and Workmanship Guide',
  ];
  const enAngles = [
    'Real Time Dashboard',
    'Step by Step Formula',
    'Free Online Tool',
    'Market Analysis Today',
    'Risk Management Rules',
    'Multi Currency Converter',
    'Daily Update',
    'Complete Reference',
  ];
  for (const topic of enCoreTopics) {
    for (const angle of enAngles) {
      pushKeyword(`${topic} ${angle}`, {
        language: 'en',
        categoryId: 'trading-mechanics',
        categorySlug: 'trading-mechanics',
        clusterId: 'en-core-tools',
        intent: 'commercial',
        targetRoute: '/en/tools',
        priority: 'medium',
      });
    }
  }

  const byLanguage = { ar: 0, en: 0 };
  const byIntent: Record<SeoKeywordIntent, number> = {
    informational: 0,
    commercial: 0,
    transactional: 0,
    navigational: 0,
  };
  const byCategory: Record<string, number> = {};

  for (const k of keywords) {
    byLanguage[k.language] += 1;
    byIntent[k.intent] += 1;
    byCategory[k.categoryId] = (byCategory[k.categoryId] || 0) + 1;
  }

  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    totalCount: keywords.length,
    byLanguage,
    byIntent,
    byCategory,
    keywords,
  };
}

export function ensureSeoKeywordDatabase(forceRebuild = false): SeoKeywordDatabaseStore {
  if (!forceRebuild && fs.existsSync(SEO_KEYWORDS_DB_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(SEO_KEYWORDS_DB_PATH, 'utf-8'));
      if (parsed && Array.isArray(parsed.keywords) && parsed.keywords.length >= 5000) {
        return parsed as SeoKeywordDatabaseStore;
      }
    } catch {
      // rebuild cleanly below
    }
  }
  const db = buildCategorizedSeoKeywordsDatabase();
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmp = `${SEO_KEYWORDS_DB_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmp, SEO_KEYWORDS_DB_PATH);
  return db;
}

export function getSeoKeywordsStats() {
  const db = ensureSeoKeywordDatabase(false);
  return {
    totalCount: db.totalCount,
    byLanguage: db.byLanguage,
    byIntent: db.byIntent,
    byCategory: db.byCategory,
    generatedAt: db.generatedAt,
    filePath: 'src/data/seo_keyword_database.json',
  };
}
