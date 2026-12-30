import fs from 'fs';
import path from 'path';
import {
  ALL_COUNTRIES,
  TAX_STAMP_DISCLAIMER_AR,
  TAX_STAMP_DISCLAIMER_EN,
  TROY_OUNCE_GRAMS,
  buildCountryFaqs,
  formatCountryGoldPrice,
  getCountryLocalGoldUnits,
  getCountryMarketMeta,
} from '../src/data/countriesData';
import { TOOLS_REGISTRY } from '../src/data/toolsRegistry';
import { DEFAULT_LEGAL_PAGES } from '../src/services/legalPagesService';
import { loadArticlesStore } from './encyclopedia/batchAndStoreEngine';
import { ALL_KNOWLEDGE_ARTICLES, findKnowledgeArticleBySlug } from '../src/data/articles';
import { findGoldSeoTopicByPath, GOLD_SEO_TOPIC_LIST } from '../src/data/arabicGoldTopicsData';
import { getAppLandingFaqs } from '../src/data/appLandingFaqs';

export interface LegalSeoMetaSpec {
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  h1Ar: string;
  h1En: string;
  robots?: string;
}

export const LEGAL_SEO_META: Record<string, LegalSeoMetaSpec> = {
  privacy: {
    titleAr: 'سياسة الخصوصية وحماية البيانات | نبض الذهب مباشر',
    titleEn: 'Privacy Policy & Data Protection | نبض الذهب مباشر',
    descAr:
      'السياسة الرسمية لحماية البيانات والخصوصية في GoldPulse Live وتفاصيل الحساب والمحفظة الذهبية وحذف البيانات.',
    descEn:
      'Official GoldPulse Live Privacy Policy detailing optional account data, security, personal gold portfolio syncing, and instant account deletion.',
    h1Ar: 'سياسة الخصوصية وحماية البيانات',
    h1En: 'Privacy Policy & Data Protection',
  },
  terms: {
    titleAr: 'شروط وبنود الاستخدام الرسمية | نبض الذهب مباشر',
    titleEn: 'Terms of Service | نبض الذهب مباشر',
    descAr:
      'الشروط القانونية المنظمة لاستخدام منصة نبض الذهب مباشر لأسعار الذهب والعملات والمحفظة الذهبية وتنبيهات الأسعار.',
    descEn:
      'Official legal Terms of Service governing account usage, live gold prices, and personal gold portfolio on GoldPulse Live.',
    h1Ar: 'شروط وبنود الاستخدام',
    h1En: 'Terms of Service',
  },
  cookies: {
    titleAr: 'سياسة ملفات تعريف الارتباط (Cookies) | نبض الذهب مباشر',
    titleEn: 'Cookie Policy | نبض الذهب مباشر',
    descAr:
      'توضيح شفاف لأنواع ملفات تعريف الارتباط والتخزين المحلي المستخدمة في GoldPulse Live لحفظ اللغة والمظهر وجلسة الحساب.',
    descEn:
      'Transparent overview of essential cookies and local storage used on GoldPulse Live for sessions and display preferences.',
    h1Ar: 'سياسة ملفات تعريف الارتباط (Cookies)',
    h1En: 'Cookie Policy',
  },
  disclaimer: {
    titleAr: 'إخلاء المسؤولية المالي والتكنولوجي | نبض الذهب مباشر',
    titleEn: 'Financial & Technological Disclaimer | نبض الذهب مباشر',
    descAr:
      'بيان إخلاء المسؤولية المالي الرسمي بأن GoldPulse Live منصة معلوماتية لأسعار الذهب والفضة والتحليل التعليمي وليست وسيطاً مالياً أو مستشاراً استثمارياً.',
    descEn:
      'Official GoldPulse Live financial disclaimer confirming informational market pricing and educational analytics with zero regulated investment advice.',
    h1Ar: 'إخلاء المسؤولية المالي والتكنولوجي',
    h1En: 'Financial & Technological Disclaimer',
  },
  'risk-disclosure': {
    titleAr: 'الإفصاح عن المخاطر المالية وتقلبات الذهب والعملات | نبض الذهب مباشر',
    titleEn: 'Financial Risk Disclosure Statement | نبض الذهب مباشر',
    descAr:
      'تحذير مفصل حول مخاطر التداول في الذهب والفضة والعملات والرافعة المالية وإدارة رأس المال قبل اتخاذ أي قرارات استثمارية.',
    descEn:
      'Detailed disclosure covering precious metals market volatility, FX leverage risk, execution latency, and capital risk management guidelines.',
    h1Ar: 'الإفصاح عن المخاطر المالية',
    h1En: 'Risk Disclosure Statement',
  },
  'refund-policy': {
    titleAr: 'سياسة الخدمات المجانية والإلغاء | نبض الذهب مباشر',
    titleEn: 'Free Services & Cancellation Policy | نبض الذهب مباشر',
    descAr:
      'جميع خدمات وأدوات وحاسبات منصة نبض الذهب مباشر متاحة مجاناً بالكامل لجميع المستخدمين.',
    descEn:
      'All live prices, charts, gold portfolio tools, and calculators on GoldPulse Live are completely free to use.',
    h1Ar: 'سياسة الاسترداد والإلغاء',
    h1En: 'Refund & Cancellation Policy',
  },
  'editorial-policy': {
    titleAr: 'السياسة التحريرية ومنهجية تسعير الذهب | نبض الذهب مباشر',
    titleEn: 'Editorial Policy & Gold Pricing Methodology | نبض الذهب مباشر',
    descAr:
      'منهجية GoldPulse Live في احتساب أسعار الذهب من الأونصة العالمية XAU/USD وسعر الصرف، الفصل بين السعر الخام والمصنعية، ومعايير التحرير المالي YMYL.',
    descEn:
      'Editorial governance and transparent XAU/USD bullion pricing methodology detailing karat fineness conversion, workmanship separation, and YMYL standards.',
    h1Ar: 'السياسة التحريرية ومنهجية تسعير الذهب',
    h1En: 'Editorial Policy & Gold Pricing Methodology',
  },
  'delete-account': {
    titleAr: 'طلب حذف الحساب والبيانات نهائياً | نبض الذهب مباشر',
    titleEn: 'Account & Data Deletion Request | نبض الذهب مباشر',
    descAr:
      'بوابة حذف الحساب والبيانات الشخصية لمستخدمي GoldPulse Live وفق متطلبات الخصوصية ومتاجر التطبيقات.',
    descEn:
      'Self-service portal for permanently deleting your GoldPulse Live account and personal data.',
    h1Ar: 'طلب حذف الحساب والبيانات',
    h1En: 'Account & Data Deletion Request',
    robots: 'noindex, follow',
  },
  about: {
    titleAr: 'عن منصة نبض الذهب مباشر | الرؤية ومنهجية متابعة أسعار الذهب',
    titleEn: 'About GoldPulse Live | Real-Time Gold Data & Market Methodology',
    descAr:
      'تعرّف على منصة نبض الذهب مباشر، رسالتها في رصد أسعار الذهب والفضة في مصر والسعودية والإمارات و63 دولة، أدوات التحليل، ومعايير الموثوقية.',
    descEn:
      'Learn about GoldPulse Live, our mission delivering real-time gold and silver spot benchmarks across 63 countries, financial calculators, and editorial governance.',
    h1Ar: 'عن منصة نبض الذهب مباشر',
    h1En: 'About GoldPulse Live',
  },
  contact: {
    titleAr: 'اتصل بنا وقنوات الدعم الرسمية | نبض الذهب مباشر',
    titleEn: 'Contact Us & Official Support | نبض الذهب مباشر',
    descAr:
      'تواصل مع فريق دعم GoldPulse Live للاستفسارات التقنية، تصحيح البيانات التحريرية، وشؤون الخصوصية والبيانات.',
    descEn:
      'Reach the GoldPulse Live team for technical support, editorial corrections, and privacy inquiries.',
    h1Ar: 'اتصل بنا والدعم الفني',
    h1En: 'Contact Us & Official Support',
  },
  faq: {
    titleAr: 'الأسئلة الشائعة حول أسعار الذهب والمنصة | نبض الذهب مباشر',
    titleEn: 'Frequently Asked Questions | نبض الذهب مباشر',
    descAr:
      'إجابات مباشرة لأهم الأسئلة حول تسعير عيارات الذهب، الفجوة السعرية، المحفظة الذهبية، الحاسبات المالية، وتطبيق الهاتف في GoldPulse Live.',
    descEn:
      'Direct answers to common questions covering gold pricing methodology, calculators, live portfolio, accounts, and mobile access on GoldPulse Live.',
    h1Ar: 'الأسئلة الشائعة والإجابات',
    h1En: 'Frequently Asked Questions',
  },
  'help-center': {
    titleAr: 'مركز المساعدة ودليل استخدام أدوات GoldPulse Live',
    titleEn: 'Help Center & Platform Guide | نبض الذهب مباشر',
    descAr:
      'دليل استخدام متكامل لشرح متابعة أسعار الذهب المباشرة، حاسبات المصنعية والزكاة، التحليل الفني، والمحفظة الذهبية في GoldPulse Live.',
    descEn:
      'Complete usage guide explaining GoldPulse Live (نبض الذهب مباشر) real-time gold rates in Egypt, Saudi Arabia & UAE, calculators, live technical analysis, and gold portfolio.',
    h1Ar: 'مركز المساعدة ودليل استخدام المنصة',
    h1En: 'Help Center & Platform Guide',
  },
  methodology: {
    titleAr: 'منهجية احتساب أسعار الذهب ودولار الصاغة والفجوة السعرية | نبض الذهب مباشر',
    titleEn: 'Gold Pricing Methodology, Sagha Dollar & Data Sources | نبض الذهب مباشر',
    descAr:
      'منهجية نبض الذهب مباشر الشفافة لحساب أسعار جرام الذهب من الأونصة العالمية XAU/USD، معادلة دولار الصاغة والفجوة السعرية في مصر، وفصل السعر الخام عن المصنعية والضريبة.',
    descEn:
      'Transparent disclosure of GoldPulse Live’s live XAU/USD spot parity formula, Egypt Implied Sagha Dollar & Fair Price Gap calculation, upstream data feeds, and raw-vs-jewelry separation.',
    h1Ar: 'منهجية احتساب أسعار الذهب ودولار الصاغة ومصادر البيانات',
    h1En: 'Gold Pricing Methodology, Sagha Dollar & Data Sources',
  },
  'corrections-policy': {
    titleAr: 'سياسة تصحيح الأخطاء والمراجعة التحريرية | نبض الذهب مباشر',
    titleEn: 'Corrections Policy & Editorial Review | نبض الذهب مباشر',
    descAr:
      'التزام GoldPulse Live بدقة البيانات والمحتوى التحريري المالي، معايير المراجعة، وآلية الإبلاغ عن أي خطأ رقمي أو تحريري وتصحيحه بشفافية.',
    descEn:
      'GoldPulse Live’s commitment to financial accuracy, editorial review accountability, and transparent correction turnaround procedures.',
    h1Ar: 'سياسة تصحيح الأخطاء والمراجعة التحريرية',
    h1En: 'Corrections Policy & Editorial Review',
  },
};

function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function mdToSafeHtml(md: string): string {
  const lines = String(md || '').split(/\r?\n/);
  const out: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
  };

  const inlineFmt = (raw: string) =>
    esc(raw)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>');

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }
    if (line.startsWith('### ')) {
      closeList();
      out.push(`<h3>${inlineFmt(line.slice(4))}</h3>`);
    } else if (line.startsWith('## ')) {
      closeList();
      out.push(`<h2>${inlineFmt(line.slice(3))}</h2>`);
    } else if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${inlineFmt(line.replace(/^([-*]|\d+\.)\s+/, ''))}</li>`);
    } else {
      closeList();
      out.push(`<p>${inlineFmt(line)}</p>`);
    }
  }
  closeList();
  return out.join('\n');
}

function stripScriptTags(html: string): string {
  return String(html || '')
    .replace(/<(script|iframe|object|embed|applet|base|meta|form)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|iframe|object|embed|applet|base|meta|form)\b[^>]*\/?>/gi, '')
    .replace(/\son[a-z0-9_-]+\s*=\s*(['"])[\s\S]*?\1/gi, '')
    .replace(/\son[a-z0-9_-]+\s*=\s*[^\s>]+/gi, '')
    .replace(/\b(href|src|xlink:href|action|formaction)\s*=\s*(['"]?)\s*(javascript|vbscript|data\s*:\s*text\/html)[^'">\s]*\2/gi, '$1="#"');
}

function readPublishedCmsArticles(limit = 30): any[] {
  try {
    const p = path.join(process.cwd(), 'src', 'data', 'cms_articles_store.json');
    if (!fs.existsSync(p)) return [];
    const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
    const list = Array.isArray(parsed?.articles) ? parsed.articles : Array.isArray(parsed) ? parsed : [];
    return list
      .filter((a: any) => a && a.status === 'published' && (a.slug || a.slugAr))
      .sort(
        (a: any, b: any) =>
          Date.parse(String(b.publishedAt || b.createdAt || 0)) -
          Date.parse(String(a.publishedAt || a.createdAt || 0))
      )
      .slice(0, limit);
  } catch {
    return [];
  }
}

export function getBullionHubFaqs(isEn: boolean): Array<{ q: string; a: string }> {
  if (isEn) {
    return [
      {
        q: 'Which gold karat is used for certified investment bullion bars?',
        a: 'Investment gold bullion bars are minted from pure 24K fine gold (999.9 parts per thousand), offering the lowest making-fee percentage and highest resale liquidity.',
      },
      {
        q: 'How is the raw value of a gold bar (1g to 1kg) calculated?',
        a: 'Raw bar value equals the live 24K gram spot price ((XAU/USD ÷ 31.1034768) × local FX rate) multiplied by the exact bar weight in grams before minting/packaging fees.',
      },
      {
        q: 'What is bullion cashback when reselling a sealed bar?',
        a: 'Certified bullion brands typically refund a portion of the upfront making/packaging charge (cashback) when the bar is resold in its intact tamper-evident assay card.',
      },
    ];
  }
  return [
    {
      q: 'من أي عيار تُصنع سبائك الذهب الاستثمارية المعتمدة؟',
      a: 'تُصنع سبائك الذهب الاستثمارية القياسية من الذهب الخالص عيار 24 بدرجة نقاء 999.9 بالألف، وهو العيار الأقل مصنعية والأعلى سيولة عند إعادة البيع.',
    },
    {
      q: 'كيف يُحسب السعر الخام لسبيكة الذهب من 1 جرام حتى 1 كيلو؟',
      a: 'يُحسب السعر الخام للسبيكة بضرب سعر جرام الذهب عيار 24 الفوري ((الأونصة XAU/USD ÷ 31.1034768) × سعر الصرف) في وزن السبيكة بالجرام قبل إضافة مصنعية التغليف والدمغة.',
    },
    {
      q: 'ما المقصود بالكاش باك عند بيع سبيكة الذهب المغلفة؟',
      a: 'تتيح الشركات المعتمدة استرداد جزء من قيمة المصنعية المدفوعة عند الشراء (الكاش باك) بشرط إعادة بيع السبيكة بغلافها المؤمّن السليم وفاتورتها الرسمية.',
    },
  ];
}

export function getDownloadCenterFaqs(isEn: boolean): Array<{ q: string; a: string }> {
  if (isEn) {
    return [
      {
        q: 'How do I download the official GoldPulse Live app on iPhone, iPad, or Android?',
        a: 'Install the official free Gold Pulse Live app on iPhone & iPad from the Apple App Store at https://apps.apple.com/app/gold-pulse-live-gold-price/id6845749095 or on Android from Google Play at https://play.google.com/store/apps/details?id=com.goldpulselive.live (Bundle/Package ID: com.goldpulselive.live).',
      },
      {
        q: 'What features are included in GoldPulse Live for Egypt and global markets?',
        a: 'GoldPulse Live (نبض الذهب مباشر) tracks live 24K, 22K, 21K, 18K, 14K, 12K, and 9K gold prices in Egypt, Saudi Arabia, UAE and 60+ global markets, Gold Pound (8g 21K), silver karats, bullion bars, Egypt Fair Price Gap, live Gold Portfolio, calculators, and technical analysis.',
      },
      {
        q: 'Do displayed gold prices include making fees (workmanship) and tax?',
        a: 'No. Reference spot gram rates reflect pure bullion parity derived from global XAU/USD and live FX rates without jeweler making fees or VAT unless calculated explicitly inside the Making Fee Calculator.',
      },
      {
        q: 'Is GoldPulse Live free to use on web and mobile?',
        a: 'Yes. Live gold, silver, forex & Bitcoin prices, 17 calculators, live Gold Portfolio, and official mobile apps are available completely free of charge.',
      },
    ];
  }
  return [
    {
      q: 'كيف أحمّل تطبيق نبض الذهب مباشر الرسمي للآيفون والأندرويد؟',
      a: 'يمكنك تحميل تطبيق نبض الذهب مباشر الرسمي مجاناً لأجهزة الآيفون والآيباد من متجر Apple App Store عبر الرابط https://apps.apple.com/app/gold-pulse-live-gold-price/id6845749095 ولأجهزة الأندرويد من متجر Google Play عبر الرابط https://play.google.com/store/apps/details?id=com.goldpulselive.live (معرف التطبيق com.goldpulselive.live).',
    },
    {
      q: 'ما المميزات المتوفرة في تطبيق وموقع نبض الذهب مباشر لأسعار الذهب في مصر والعالم؟',
      a: 'يقدم GoldPulse Live متابعة لحظية لأسعار الذهب (عيار 24، 22، 21، 18، 14، 12، 9) والجنيه الذهب (8 جرام عيار 21) والفضة والسبائك ودولار الصاغة والفجوة السعرية في مصر و63 دولة، بالإضافة إلى حاسبات المصنعية وزكاة الذهب (نصاب 85 جرام عيار 24 بنسبة 2.5%)، والمحفظة الذهبية الحية، وتنبيهات الأسعار الفورية، والتحليل الفني المباشر.',
    },
    {
      q: 'هل الأسعار المعروضة في GoldPulse Live تشمل المصنعية والدمغة والضريبة؟',
      a: 'لا؛ الأسعار المرجعية تمثل قيمة الذهب الخام القياسية المحسوبة من أونصة الذهب الفورية XAU/USD وسعر الصرف الحي بدون مصنعية أو ضريبة، ويمكن حساب التكلفة الشاملة عبر حاسبة مصنعية الذهب.',
    },
    {
      q: 'هل استخدام تطبيق نبض الذهب مباشر والموقع مجاني؟',
      a: 'نعم؛ متابعة أسعار الذهب والفضة والعملات والبيتكوين، حاسبات الذهب والزكاة والمصنعية، والمحفظة الذهبية الحية متاحة مجاناً بالكامل عبر الموقع والتطبيقات الرسمية.',
    },
  ];
}

export function isRouteAdsenseEligible(opts: {
  statusCode: 200 | 404;
  cleanPath: string;
  robots?: string;
  lang: string;
}): boolean {
  if (opts.statusCode !== 200) return false;
  if (opts.robots && /noindex/i.test(opts.robots)) return false;
  if (opts.lang !== 'ar' && opts.lang !== 'en') return false;

  const clean = opts.cleanPath || '/';
  const blockedPrefixes = [
    '/admin',
    '/dashboard',
    '/profile',
    '/settings',
    '/checkout',
    '/preview/',
    '/login',
    '/register',
    '/forgot-password',
    '/reset-password',
    '/buy-tokens',
    '/tokens',
    '/buy-credits',
    '/delete-account',
    '/watchlist',
    '/portfolio',
    '/app',
    '/al-sagha',
    '/affiliate',
    '/chart-analyst',
  ];
  if (blockedPrefixes.some((p) => clean === p || clean.startsWith(p))) {
    return false;
  }
  if (clean === '/library' || clean.startsWith('/library/')) {
    try {
      const articles = loadArticlesStore();
      const published = Array.isArray(articles)
        ? articles.filter((a: any) => a && String(a.status || '').toLowerCase() === 'published')
        : [];
      if (published.length === 0) return false;
    } catch {
      return false;
    }
  }
  if (clean.startsWith('/al-sagha/')) {
    const seg = clean.slice('/al-sagha/'.length).split('/')[0]?.toLowerCase() || '';
    const saghaBlocked = new Set([
      'sell',
      'my-account',
      'edit-listing',
      'register-shop',
      'search',
      'workspace',
      'subscribe',
      'my-listings',
      'merchant',
      'dashboard',
      'admin',
      'onboarding',
      'auth',
      'upgrade',
    ]);
    if (saghaBlocked.has(seg)) return false;
  }
  return true;
}

export function renderRouteSemanticHtml(params: {
  statusCode: 200 | 404;
  lang: string;
  cleanPath: string;
  title: string;
  description: string;
  h1Summary: string;
  robots?: string;
  cmsArticle?: any | null;
  cryptoSlugs?: string[];
  liveMarket?: {
    xauUsd: number;
    xagUsd: number;
    fxRates: Record<string, number>;
    updatedAt: string;
    source: string;
    egyptSagha?: {
      mode: string;
      modeLabelAr: string;
      modeLabelEn: string;
      sourceLabelAr: string;
      sourceLabelEn: string;
      isLiveLocal: boolean;
      k24Sell: number;
      k24Buy: number;
      k22Sell: number;
      k22Buy: number;
      k21Sell: number;
      k21Buy: number;
      k18Sell: number;
      k18Buy: number;
      k14Sell: number;
      k14Buy: number;
      goldPoundSell: number;
      goldPoundBuy: number;
      officialK24: number;
      officialK21: number;
      officialK18: number;
      officialGoldPound: number;
      bankUsdEgp: number;
      saghaUsdEgp: number | null;
      saghaDollarDeltaEgp: number | null;
      gap21Egp: number | null;
      gap24Egp: number | null;
      gapPercent: number | null;
      updatedAt: string;
    } | null;
  } | null;
}): { bodyHtml: string; initPayload: Record<string, any> } {
  const { statusCode, lang, cleanPath, description, h1Summary, robots, cmsArticle, liveMarket } = params;
  const isEn = lang === 'en';
  const dir = isEn ? 'ltr' : 'rtl';
  const pfx = isEn ? '/en' : '';
  const lp = (p: string) => (p === '/' ? (isEn ? '/en' : '/') : `${pfx}${p}`);

  const eligibleForAds = isRouteAdsenseEligible({
    statusCode,
    cleanPath,
    robots,
    lang,
  });

  const navHtml = `
    <header style="border-bottom:1px solid #E8D59E;background:#FFFFFF;padding:14px 20px;">
      <nav aria-label="Primary Navigation" style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;font-size:14px;">
        <a href="${lp('/')}" style="color:#B8860B;font-weight:800;text-decoration:none;">${isEn ? 'GoldPulse Live | نبض الذهب مباشر' : 'نبض الذهب مباشر | GoldPulse Live'}</a>
        <a href="${lp('/gold-prices/egypt')}" style="color:#141416;text-decoration:none;">${isEn ? 'Gold Prices in Egypt' : 'أسعار الذهب في مصر'}</a>
        <a href="${lp('/gold-prices/saudi-arabia')}" style="color:#141416;text-decoration:none;">${isEn ? 'Gold Prices in Saudi Arabia' : 'أسعار الذهب في السعودية'}</a>
        <a href="${lp('/gold-prices/uae')}" style="color:#141416;text-decoration:none;">${isEn ? 'Gold Prices in UAE' : 'أسعار الذهب في الإمارات'}</a>
        <a href="${lp('/technical-analysis')}" style="color:#141416;text-decoration:none;">${isEn ? 'Live Technical Analysis' : 'التحليل الفني المباشر'}</a>
        <a href="${lp('/crypto')}" style="color:#141416;text-decoration:none;">${isEn ? 'Bitcoin & Crypto' : 'البيتكوين'}</a>
        <a href="${lp('/portfolio')}" style="color:#141416;text-decoration:none;">${isEn ? 'Gold Portfolio' : 'محفظة الذهب'}</a>
        <a href="${lp('/gold-prices')}" style="color:#4B505C;text-decoration:none;">${isEn ? 'Global Gold Prices' : 'أسعار الذهب عالميًا'}</a>
        <a href="${lp('/tools')}" style="color:#4B505C;text-decoration:none;">${isEn ? 'Calculators & Tools' : 'الحاسبات والأدوات'}</a>
        <a href="${lp('/news')}" style="color:#4B505C;text-decoration:none;">${isEn ? 'News & Analysis' : 'الأخبار والتحليلات'}</a>
        <a href="${lp('/bullion')}" style="color:#4B505C;text-decoration:none;">${isEn ? 'Gold Bullion' : 'السبائك'}</a>
        <a href="${lp('/silver-prices')}" style="color:#4B505C;text-decoration:none;">${isEn ? 'Silver' : 'الفضة'}</a>
        <a href="${isEn ? (cleanPath === '/' ? '/' : cleanPath) : (cleanPath === '/' ? '/en' : `/en${cleanPath}`)}" hreflang="${isEn ? 'ar' : 'en'}" style="color:#B8860B;font-weight:800;text-decoration:none;">${isEn ? 'العربية' : 'English'}</a>
      </nav>
    </header>
  `;

  const footerHtml = `
    <footer style="border-top:1px solid rgba(255,255,255,0.1);padding:20px;margin-top:28px;font-size:13px;color:#8A8F99;">
      <p>${
        isEn
          ? 'Financial Disclosure: Reference rates reflect XAU/USD & XAG/USD spot parity converted via live FX rates and exclude jeweler workmanship/VAT unless stated. Content is strictly informational and not financial advice.'
          : 'إفصاح مالي: الأسعار المرجعية محسوبة من أونصة الذهب الفورية XAU/USD وسعر الصرف الحي ولا تشمل المصنعية والضريبة ما لم يُذكر خلاف ذلك. المحتوى معلوماتي وتحليلي ولا يعد توصية استثمارية.'
      }</p>
      <nav aria-label="Footer Links" style="display:flex;flex-wrap:wrap;gap:12px;margin-top:10px;">
        <a href="${lp('/about')}" style="color:#D4D7DE;">${isEn ? 'About Us' : 'عن المنصة'}</a>
        <a href="${lp('/methodology')}" style="color:#D4D7DE;">${isEn ? 'Pricing Methodology' : 'منهجية التسعير ومصادر البيانات'}</a>
        <a href="${lp('/corrections-policy')}" style="color:#D4D7DE;">${isEn ? 'Corrections Policy' : 'سياسة تصحيح الأخطاء'}</a>
        <a href="${lp('/contact')}" style="color:#D4D7DE;">${isEn ? 'Contact Us' : 'اتصل بنا'}</a>
        <a href="${lp('/editorial-policy')}" style="color:#D4D7DE;">${isEn ? 'Editorial Policy' : 'السياسة التحريرية'}</a>
        <a href="${lp('/privacy')}" style="color:#D4D7DE;">${isEn ? 'Privacy Policy' : 'سياسة الخصوصية'}</a>
        <a href="${lp('/cookies')}" style="color:#D4D7DE;">${isEn ? 'Cookie Policy' : 'سياسة الكوكيز'}</a>
        <a href="${lp('/terms')}" style="color:#D4D7DE;">${isEn ? 'Terms' : 'شروط الاستخدام'}</a>
        <a href="${lp('/disclaimer')}" style="color:#D4D7DE;">${isEn ? 'Disclaimer' : 'إخلاء المسؤولية'}</a>
        <a href="${lp('/risk-disclosure')}" style="color:#D4D7DE;">${isEn ? 'Risk Disclosure' : 'الإفصاح عن المخاطر'}</a>
        <a href="${lp('/refund-policy')}" style="color:#D4D7DE;">${isEn ? 'Refund Policy' : 'سياسة الاسترداد'}</a>
        <a href="${lp('/faq')}" style="color:#D4D7DE;">${isEn ? 'FAQ' : 'الأسئلة الشائعة'}</a>
        <a href="${lp('/help-center')}" style="color:#D4D7DE;">${isEn ? 'Help Center' : 'مركز المساعدة'}</a>
        <a href="${lp('/delete-account')}" style="color:#D4D7DE;">${isEn ? 'Delete Account' : 'حذف الحساب'}</a>
        <a href="${lp('/downloads')}" style="color:#D4D7DE;">${isEn ? 'Download Center' : 'مركز التحميل'}</a>
      </nav>
    </footer>
  `;

  let mainInner = '';
  let initArticlePayload: any = null;

  if (statusCode === 404) {
    mainInner = `
      <section>
        <h1>${esc(h1Summary)}</h1>
        <p>${esc(description)}</p>
        <ul>
          <li><a href="${lp('/')}">${isEn ? 'Return to GoldPulse Live Home' : 'العودة إلى الرئيسية'}</a></li>
          <li><a href="${lp('/gold-prices/egypt')}">${isEn ? 'Egypt Gold Prices' : 'أسعار الذهب اليوم في مصر'}</a></li>
          <li><a href="${lp('/tools')}">${isEn ? 'Gold Calculators' : 'حاسبات الذهب والمصنعية والزكاة'}</a></li>
          <li><a href="${lp('/news')}">${isEn ? 'Gold Market News' : 'أخبار وتحليلات الذهب'}</a></li>
        </ul>
      </section>
    `;
  } else if (robots && /noindex/i.test(robots) && (cleanPath === '/login' || cleanPath === '/register' || cleanPath.startsWith('/admin') || cleanPath.startsWith('/dashboard') || cleanPath.startsWith('/checkout'))) {
    mainInner = `
      <section>
        <h1>${esc(h1Summary)}</h1>
        <p>${esc(description)}</p>
        <p><a href="${lp('/')}">${isEn ? 'Back to GoldPulse Live' : 'العودة إلى GoldPulse Live'}</a></p>
      </section>
    `;
  } else if (cleanPath.startsWith('/news/') && cmsArticle) {
    const titleVal = isEn ? cmsArticle.titleEn || cmsArticle.title : cmsArticle.title;
    const summaryVal = isEn
      ? cmsArticle.shortDescriptionEn || cmsArticle.shortDescription || description
      : cmsArticle.shortDescription || description;
    const rawBody = isEn ? cmsArticle.contentEn || cmsArticle.content : cmsArticle.content;
    const cleanBody = stripScriptTags(String(rawBody || ''));
    const pubDate = cmsArticle.publishedAt || cmsArticle.createdAt || '';
    const modDate = cmsArticle.updatedAt || pubDate;
    const related = readPublishedCmsArticles(6).filter((a) => a.slug !== cmsArticle.slug).slice(0, 4);

    initArticlePayload = {
      id: cmsArticle.id,
      slug: cmsArticle.slug,
      slugAr: cmsArticle.slugAr || cmsArticle.slug,
      slugEn: cmsArticle.slugEn || cmsArticle.slug,
      title: cmsArticle.title,
      titleEn: cmsArticle.titleEn,
      shortDescription: cmsArticle.shortDescription,
      shortDescriptionEn: cmsArticle.shortDescriptionEn,
      content: cmsArticle.content,
      contentEn: cmsArticle.contentEn,
      featuredImage: cmsArticle.featuredImage,
      category: cmsArticle.category,
      format: cmsArticle.format,
      tags: cmsArticle.tags,
      author: cmsArticle.author,
      authorRole: cmsArticle.authorRole,
      language: cmsArticle.language,
      status: cmsArticle.status,
      publishedAt: cmsArticle.publishedAt,
      updatedAt: cmsArticle.updatedAt,
      createdAt: cmsArticle.createdAt,
      seoTitle: cmsArticle.seoTitle,
      seoTitleEn: cmsArticle.seoTitleEn,
      metaDescription: cmsArticle.metaDescription,
      metaDescriptionEn: cmsArticle.metaDescriptionEn,
      canonicalUrl: cmsArticle.canonicalUrl,
      schemaType: cmsArticle.schemaType,
      schemaJsonLd: cmsArticle.schemaJsonLd,
    };

    mainInner = `
      <article>
        <h1>${esc(titleVal)}</h1>
        <p><strong>${esc(summaryVal)}</strong></p>
        <div style="font-size:13px;color:#B0B5BF;margin:10px 0;">
          <span>${esc(cmsArticle.author || 'GoldPulse Live Editorial Desk')}</span>
          ${pubDate ? ` • <time datetime="${esc(pubDate)}">${esc(String(pubDate).slice(0, 10))}</time>` : ''}
          ${modDate && modDate !== pubDate ? ` (${isEn ? 'Updated' : 'محدّث'}: <time datetime="${esc(modDate)}">${esc(String(modDate).slice(0, 10))}</time>)` : ''}
        </div>
        <div>${cleanBody}</div>
        <aside style="margin-top:16px;padding:12px;border:1px solid rgba(201,162,75,0.35);border-radius:12px;">
          <p>${
            isEn
              ? 'Editorial Note: Spot figures reference global XAU/USD and live FX feeds. Read our Editorial Policy & Risk Disclosure before making market decisions.'
              : 'ملاحظة تحريرية: تستند الأرقام المرجعية إلى سعر الأونصة العالمي XAU/USD وأسعار الصرف الحية. راجع السياسة التحريرية وإخلاء المسؤولية المالي.'
          }</p>
        </aside>
        <section style="margin-top:16px;">
          <h2>${isEn ? 'Related Market Reports & Price Hubs' : 'تقارير ذات صلة ومراكز الأسعار'}</h2>
          <ul>
            <li><a href="${lp('/gold-prices/egypt')}">${isEn ? 'Live Gold Price in Egypt' : 'أسعار الذهب اليوم في مصر'}</a></li>
            <li><a href="${lp('/gold-prices/saudi-arabia')}">${isEn ? 'Live Gold Price in Saudi Arabia' : 'أسعار الذهب في السعودية'}</a></li>
            <li><a href="${lp('/tools/gold-making-fee')}">${isEn ? 'Gold Making Fee Calculator' : 'حاسبة مصنعية الذهب'}</a></li>
            ${related
              .map(
                (r) =>
                  `<li><a href="${lp(`/news/${r.slug}`)}">${esc(isEn ? r.titleEn || r.title : r.title)}</a></li>`
              )
              .join('\n')}
          </ul>
        </section>
      </article>
    `;
  } else if (cleanPath === '/' || findGoldSeoTopicByPath(cleanPath) || cleanPath === '/bullion') {
    const hasSnap = Boolean(liveMarket && liveMarket.xauUsd > 0);
    const fxEgp = Number(liveMarket?.fxRates?.EGP || 0);
    const fxSar = Number(liveMarket?.fxRates?.SAR || 3.75);
    const fxAed = Number(liveMarket?.fxRates?.AED || 3.6725);
    const g24Usd = hasSnap ? liveMarket!.xauUsd / 31.1034768 : 0;
    const g24Egp = hasSnap && fxEgp > 0 ? g24Usd * fxEgp : 0;
    const g21Egp = g24Egp * (21 / 24);
    const fmtEgp = (v: number) => (v > 0 ? `${Math.round(v).toLocaleString('en-US')} ${isEn ? 'EGP' : 'ج.م'}` : '—');
    const fmtUsd = (v: number) => (v > 0 ? `$${v.toFixed(2)}` : '—');
    const topic = findGoldSeoTopicByPath(cleanPath);

    if (topic) {
      const tH1 = isEn ? topic.h1En : topic.h1Ar;
      const tSub = isEn ? topic.subtitleEn : topic.subtitleAr;
      mainInner = `
        <article>
          <nav aria-label="Breadcrumb"><a href="${lp('/')}">${isEn ? 'Gold Price Today' : 'سعر الذهب اليوم'}</a> / <a href="${lp('/gold-prices')}">${isEn ? 'Gold Prices' : 'أسعار الذهب'}</a> / <span>${esc(tH1)}</span></nav>
          <h1>${esc(tH1)}</h1>
          <p>${esc(tSub)}</p>
          ${
            hasSnap && g24Egp > 0
              ? `<section>
                  <h2>${isEn ? 'Live Verified Gold Reference Rates Today' : 'أسعار الذهب المرجعية الحية الآن'}</h2>
                  <p><small>${isEn ? 'Source' : 'مصدر البيانات'}: ${esc(liveMarket!.source)} · XAU/USD = ${fmtUsd(liveMarket!.xauUsd)} · ${isEn ? 'Updated' : 'آخر تحديث'}: <time datetime="${esc(liveMarket!.updatedAt)}">${esc(liveMarket!.updatedAt)}</time></small></p>
                  <table>
                    <thead><tr><th>${isEn ? 'Unit / Karat' : 'العيار / الوحدة'}</th><th>${isEn ? 'Egypt (EGP)' : 'مصر (ج.م)'}</th><th>${isEn ? 'Saudi (SAR)' : 'السعودية (ر.س)'}</th><th>${isEn ? 'UAE (AED)' : 'الإمارات (د.إ)'}</th><th>USD</th></tr></thead>
                    <tbody>
                      <tr><td><a href="${lp('/gold-prices/24k')}">${isEn ? '24K Gram (999.9)' : 'جرام عيار 24'}</a></td><td>${esc(fmtEgp(g24Egp))}</td><td>${(g24Usd * fxSar).toFixed(2)} SAR</td><td>${(g24Usd * fxAed).toFixed(2)} AED</td><td>${fmtUsd(g24Usd)}</td></tr>
                      <tr><td><a href="${lp('/gold-prices/22k')}">${isEn ? '22K Gram (916.7)' : 'جرام عيار 22'}</a></td><td>${esc(fmtEgp(g24Egp * (22 / 24)))}</td><td>${(g24Usd * fxSar * (22 / 24)).toFixed(2)} SAR</td><td>${(g24Usd * fxAed * (22 / 24)).toFixed(2)} AED</td><td>${fmtUsd(g24Usd * (22 / 24))}</td></tr>
                      <tr><td><a href="${lp('/gold-prices/21k')}">${isEn ? '21K Gram (875.0)' : 'جرام عيار 21'}</a></td><td>${esc(fmtEgp(g21Egp))}</td><td>${(g24Usd * fxSar * (21 / 24)).toFixed(2)} SAR</td><td>${(g24Usd * fxAed * (21 / 24)).toFixed(2)} AED</td><td>${fmtUsd(g24Usd * (21 / 24))}</td></tr>
                      <tr><td><a href="${lp('/gold-prices/18k')}">${isEn ? '18K Gram (750.0)' : 'جرام عيار 18'}</a></td><td>${esc(fmtEgp(g24Egp * (18 / 24)))}</td><td>${(g24Usd * fxSar * (18 / 24)).toFixed(2)} SAR</td><td>${(g24Usd * fxAed * (18 / 24)).toFixed(2)} AED</td><td>${fmtUsd(g24Usd * (18 / 24))}</td></tr>
                      <tr><td><a href="${lp('/gold-prices/14k')}">${isEn ? '14K Gram (583.3)' : 'جرام عيار 14'}</a></td><td>${esc(fmtEgp(g24Egp * (14 / 24)))}</td><td>${(g24Usd * fxSar * (14 / 24)).toFixed(2)} SAR</td><td>${(g24Usd * fxAed * (14 / 24)).toFixed(2)} AED</td><td>${fmtUsd(g24Usd * (14 / 24))}</td></tr>
                      <tr><td><a href="${lp('/gold-pound-price')}">${isEn ? 'Gold Pound (8g 21K)' : 'الجنيه الذهب (8 جم عيار 21)'}</a></td><td>${esc(fmtEgp(g21Egp * 8))}</td><td>${(g24Usd * fxSar * 7).toFixed(2)} SAR</td><td>${(g24Usd * fxAed * 7).toFixed(2)} AED</td><td>${fmtUsd(g24Usd * 7)}</td></tr>
                      <tr><td><a href="${lp('/gold-ounce-price')}">${isEn ? 'Troy Ounce (31.1035g)' : 'أونصة الذهب العالمية'}</a></td><td>${esc(fmtEgp(liveMarket!.xauUsd * fxEgp))}</td><td>${(liveMarket!.xauUsd * fxSar).toFixed(2)} SAR</td><td>${(liveMarket!.xauUsd * fxAed).toFixed(2)} AED</td><td>${fmtUsd(liveMarket!.xauUsd)}</td></tr>
                    </tbody>
                  </table>
                </section>`
              : ''
          }
          <section>
            <h2>${isEn ? 'Frequently Asked Questions' : 'الأسئلة الشائعة'}</h2>
            ${topic.faqs
              .map((fq) => `<h3>${esc(isEn ? fq.qEn : fq.qAr)}</h3><p>${esc(isEn ? fq.aEn : fq.aAr)}</p>`)
              .join('\n')}
          </section>
          <nav>
            ${GOLD_SEO_TOPIC_LIST.map(
              (t) => `<a href="${lp(t.path)}">${esc(isEn ? t.h1En : t.h1Ar)}</a>`
            ).join(' | ')} |
            <a href="${lp('/tools/gold-price-calculator')}">${isEn ? 'Gold Price Calculator' : 'حاسبة سعر الذهب'}</a> |
            <a href="${lp('/tools/gold-making-fee')}">${isEn ? 'Making Fee Calculator' : 'حاسبة مصنعية الذهب'}</a> |
            <a href="${lp('/tools/gold-zakat')}">${isEn ? 'Gold Zakat Calculator' : 'حاسبة زكاة الذهب'}</a> |
            <a href="${lp('/methodology')}">${isEn ? 'Methodology' : 'منهجية التسعير'}</a>
          </nav>
        </article>
      `;
    } else if (cleanPath === '/bullion') {
      mainInner = `
        <article>
          <h1>${esc(isEn ? 'Live Gold Bullion Bars Prices Today (1g to 1kg 24K)' : 'أسعار سبائك الذهب اليوم عيار 24 (من 1 جرام حتى 1 كجم)')}</h1>
          <p>${esc(description)}</p>
          ${
            hasSnap && g24Egp > 0
              ? `<section>
                  <h2>${isEn ? '24K Pure Bullion Weight Table (Live Spot Parity)' : 'جدول أسعار سبائك الذهب عيار 24 (نقاء 999.9) اليوم في مصر'}</h2>
                  <table>
                    <thead><tr><th>${isEn ? 'Bar Weight' : 'وزن السبيكة'}</th><th>${isEn ? 'Raw Value (EGP)' : 'القيمة الخام (ج.م)'}</th><th>${isEn ? 'USD Spot' : 'السعر بالدولار'}</th></tr></thead>
                    <tbody>
                      ${[1, 2.5, 5, 10, 20, 31.1035, 50, 100, 250, 500, 1000]
                        .map(
                          (w) =>
                            `<tr><td>${w === 31.1035 ? (isEn ? '1 Troy Ounce (31.1g)' : 'أونصة ذهب (31.1 جم)') : `${w} ${isEn ? 'g' : 'جرام'}`}</td><td>${esc(fmtEgp(g24Egp * w))}</td><td>${fmtUsd(g24Usd * w)}</td></tr>`
                        )
                        .join('\n')}
                    </tbody>
                  </table>
                </section>`
              : ''
          }
          <nav>
            <a href="${lp('/gold-prices/24k')}">${isEn ? '24K Gold Price' : 'سعر الذهب عيار 24'}</a> |
            <a href="${lp('/gold-pound-price')}">${isEn ? 'Gold Pound Price' : 'سعر الجنيه الذهب'}</a> |
            <a href="${lp('/raw-gold-vs-jewelry')}">${isEn ? 'Raw Gold vs Jewelry' : 'الفرق بين الذهب الخام والمشغولات'}</a> |
            <a href="${lp('/tools/bullion-cost')}">${isEn ? 'Bullion Cost Calculator' : 'حاسبة تكلفة السبائك'}</a>
          </nav>
        </article>
      `;
    } else {
      // Dedicated Arabic-First / Bilingual Homepage Semantic SSR (AEO Direct Answer + Egypt Sagha Table + Multi-Country Table + News + FAQs)
      const latestNewsForHome = readPublishedCmsArticles(10);
      const egHome = liveMarket?.egyptSagha || null;
      const homeK21Sagha = egHome && egHome.k21Sell > 0 ? Math.round(egHome.k21Sell) : Math.round(g21Egp);
      const homeK21Buy = egHome && egHome.k21Buy > 0 ? Math.round(egHome.k21Buy) : Math.round(g21Egp);
      const homeK24Sagha = egHome && egHome.k24Sell > 0 ? Math.round(egHome.k24Sell) : Math.round(g24Egp);
      const homePoundSagha = egHome && egHome.goldPoundSell > 0 ? Math.round(egHome.goldPoundSell) : Math.round(g21Egp * 8);
      const homeSaghaUsd =
        egHome && egHome.saghaUsdEgp && egHome.saghaUsdEgp > 0
          ? egHome.saghaUsdEgp
          : fxEgp;
      const homeGap21 =
        egHome && egHome.gap21Egp !== null && egHome.gap21Egp !== undefined
          ? Math.round(egHome.gap21Egp)
          : Math.round(homeK21Sagha - g21Egp);
      const homeGapSign = homeGap21 > 0 ? '+' : '';

      mainInner = `
        <article>
          <h1>${esc(isEn ? 'GoldPulse Live — Per-Second Gold Prices in Egypt, Saudi Arabia & UAE' : 'نبض الذهب مباشر — سعر الذهب بالثانية في مصر والسعودية والإمارات')}</h1>
          <section class="gp-aeo-direct-answer" aria-label="${isEn ? 'Direct Live Gold Price Answer' : 'الإجابة المباشرة لسعر الذهب الآن'}">
            <p><strong>${isEn ? 'Live Gold Price Snapshot Right Now:' : 'كم سعر الذهب الآن؟ (ملخص فوري مباشر):'}</strong> ${
              hasSnap && g24Egp > 0
                ? isEn
                  ? `Global spot gold (XAU/USD) trades at ${fmtUsd(liveMarket!.xauUsd)}/oz. In Egypt, 21K Sagha gold is ${homeK21Sagha.toLocaleString('en-US')} EGP/g sell (${homeK21Buy.toLocaleString('en-US')} EGP buy), 24K is ${homeK24Sagha.toLocaleString('en-US')} EGP/g, and the 8g Gold Pound is ${homePoundSagha.toLocaleString('en-US')} EGP (Sagha USD: ${homeSaghaUsd.toFixed(2)} EGP | Gap: ${homeGapSign}${homeGap21} EGP). Saudi 21K is ${(g24Usd * fxSar * (21 / 24)).toFixed(2)} SAR/g and UAE 21K is ${(g24Usd * fxAed * (21 / 24)).toFixed(2)} AED/g.`
                  : `سجلت أونصة الذهب العالمية الآن ${fmtUsd(liveMarket!.xauUsd)}؛ وبلغ سعر جرام الذهب عيار 21 في الصاغة المصرية ${homeK21Sagha.toLocaleString('en-US')} ج.م للبيع (${homeK21Buy.toLocaleString('en-US')} ج.م للشراء)، وعيار 24 نحو ${homeK24Sagha.toLocaleString('en-US')} ج.م، والجنيه الذهب ${homePoundSagha.toLocaleString('en-US')} ج.م (دولار الصاغة ${homeSaghaUsd.toFixed(2)} ج.م | الفجوة ${homeGapSign}${homeGap21} ج.م)، بينما سجل عيار 21 في السعودية ${(g24Usd * fxSar * (21 / 24)).toFixed(2)} ر.س وفي الإمارات ${(g24Usd * fxAed * (21 / 24)).toFixed(2)} د.إ.`
                : esc(
                    isEn
                      ? 'Real-time gold, silver, forex, and Bitcoin dashboard featuring Egypt Official Parity vs Al-Sagha Dollar spreads, 24K/21K/18K gram benchmarks, Gold Pound coins, and calculators.'
                      : 'بوابة نبض الذهب مباشر لمتابعة أسعار الذهب والفضة والعملات والبيتكوين بالثانية في مصر والسعودية والإمارات والعالم مع مقارنة السعر الرسمي وسعر الصاغة ودولار الصاغة والفجوة السعرية.'
                  )
            }</p>
          </section>
          ${
            egHome && egHome.k21Sell > 0
              ? `<section>
                  <h2>${isEn ? 'Egypt Al-Sagha Gold Prices vs. Official Bank Parity & Sagha Dollar Gap' : 'جدول سعر الذهب في الصاغة المصرية مقابل السعر الرسمي ودولار الصاغة الآن'}</h2>
                  <p><small>${isEn ? 'Sagha USD' : 'دولار الصاغة'}: <strong>${homeSaghaUsd.toFixed(2)} EGP</strong> · ${isEn ? 'Official Bank USD/EGP' : 'دولار البنك الرسمي'}: <strong>${egHome.bankUsdEgp.toFixed(2)} EGP</strong> · ${isEn ? '21K Price Gap' : 'الفجوة السعرية لعيار 21'}: <strong>${homeGapSign}${homeGap21} ${isEn ? 'EGP/g' : 'ج.م/جم'}</strong></small></p>
                  <table>
                    <thead><tr><th>${isEn ? 'Karat / Coin' : 'العيار / المسكوك'}</th><th>${isEn ? 'Sagha Sell (EGP)' : 'سعر البيع بالصاغة'}</th><th>${isEn ? 'Sagha Buy (EGP)' : 'سعر الشراء بالصاغة'}</th><th>${isEn ? 'Official Parity (EGP)' : 'السعر الرسمي العالمي'}</th></tr></thead>
                    <tbody>
                      <tr><td><a href="${lp('/gold-prices/egypt/24k')}">${isEn ? '24K Gold (999.9)' : 'ذهب عيار 24 (سبائك)'}</a></td><td>${esc(fmtEgp(egHome.k24Sell))}</td><td>${esc(fmtEgp(egHome.k24Buy))}</td><td>${esc(fmtEgp(egHome.officialK24 || g24Egp))}</td></tr>
                      <tr><td><a href="${lp('/gold-prices/egypt')}">${isEn ? '22K Gold (916.7)' : 'ذهب عيار 22'}</a></td><td>${esc(fmtEgp(egHome.k22Sell))}</td><td>${esc(fmtEgp(egHome.k22Buy))}</td><td>${esc(fmtEgp((egHome.officialK24 || g24Egp) * (22 / 24)))}</td></tr>
                      <tr><td><a href="${lp('/gold-prices/egypt/21k')}">${isEn ? '21K Gold (875.0)' : 'ذهب عيار 21 (الأكثر تداولاً)'}</a></td><td>${esc(fmtEgp(egHome.k21Sell))}</td><td>${esc(fmtEgp(egHome.k21Buy))}</td><td>${esc(fmtEgp(egHome.officialK21 || g21Egp))}</td></tr>
                      <tr><td><a href="${lp('/gold-prices/egypt/18k')}">${isEn ? '18K Gold (750.0)' : 'ذهب عيار 18'}</a></td><td>${esc(fmtEgp(egHome.k18Sell))}</td><td>${esc(fmtEgp(egHome.k18Buy))}</td><td>${esc(fmtEgp(egHome.officialK18 || g24Egp * (18 / 24)))}</td></tr>
                      <tr><td><a href="${lp('/gold-prices/egypt')}">${isEn ? '14K Gold (585.0)' : 'ذهب عيار 14'}</a></td><td>${esc(fmtEgp(egHome.k14Sell))}</td><td>${esc(fmtEgp(egHome.k14Buy))}</td><td>${esc(fmtEgp((egHome.officialK24 || g24Egp) * (14 / 24)))}</td></tr>
                      <tr><td><a href="${lp('/gold-pound-price')}">${isEn ? 'Gold Pound (8g 21K)' : 'الجنيه الذهب (8 جرام عيار 21)'}</a></td><td>${esc(fmtEgp(egHome.goldPoundSell))}</td><td>${esc(fmtEgp(egHome.goldPoundBuy))}</td><td>${esc(fmtEgp(egHome.officialGoldPound || g21Egp * 8))}</td></tr>
                    </tbody>
                  </table>
                </section>`
              : ''
          }
          ${
            hasSnap && g24Egp > 0
              ? `<section>
                  <h2>${isEn ? 'Live Gold Price Per Gram Today (Egypt, Saudi Arabia, UAE & USD)' : 'جدول أسعار الذهب اليوم بالثانية (مصر، السعودية، الإمارات، والعالم)'}</h2>
                  <p><small>${isEn ? 'Verified Feed' : 'مصدر البث'}: ${esc(liveMarket!.source)} · XAU/USD = ${fmtUsd(liveMarket!.xauUsd)} · ${isEn ? 'Updated' : 'آخر تحديث'}: <time datetime="${esc(liveMarket!.updatedAt)}">${esc(liveMarket!.updatedAt)}</time></small></p>
                  <table>
                    <thead><tr><th>${isEn ? 'Karat / Unit' : 'العيار / الوحدة'}</th><th>${isEn ? 'Fineness' : 'النقاء'}</th><th>${isEn ? 'Egypt (EGP)' : 'مصر (ج.م)'}</th><th>${isEn ? 'Saudi (SAR)' : 'السعودية (ر.س)'}</th><th>${isEn ? 'UAE (AED)' : 'الإمارات (د.إ)'}</th><th>USD</th></tr></thead>
                    <tbody>
                      <tr><td><a href="${lp('/gold-prices/24k')}">${isEn ? '24K Gold Gram' : 'سعر الذهب عيار 24'}</a></td><td>999.9</td><td>${esc(fmtEgp(g24Egp))}</td><td>${(g24Usd * fxSar).toFixed(2)} SAR</td><td>${(g24Usd * fxAed).toFixed(2)} AED</td><td>${fmtUsd(g24Usd)}</td></tr>
                      <tr><td><a href="${lp('/gold-prices/22k')}">${isEn ? '22K Gold Gram' : 'سعر الذهب عيار 22'}</a></td><td>916.7</td><td>${esc(fmtEgp(g24Egp * (22 / 24)))}</td><td>${(g24Usd * fxSar * (22 / 24)).toFixed(2)} SAR</td><td>${(g24Usd * fxAed * (22 / 24)).toFixed(2)} AED</td><td>${fmtUsd(g24Usd * (22 / 24))}</td></tr>
                      <tr><td><a href="${lp('/gold-prices/21k')}">${isEn ? '21K Gold Gram' : 'سعر الذهب عيار 21'}</a></td><td>875.0</td><td>${esc(fmtEgp(g21Egp))}</td><td>${(g24Usd * fxSar * (21 / 24)).toFixed(2)} SAR</td><td>${(g24Usd * fxAed * (21 / 24)).toFixed(2)} AED</td><td>${fmtUsd(g24Usd * (21 / 24))}</td></tr>
                      <tr><td><a href="${lp('/gold-prices/18k')}">${isEn ? '18K Gold Gram' : 'سعر الذهب عيار 18'}</a></td><td>750.0</td><td>${esc(fmtEgp(g24Egp * (18 / 24)))}</td><td>${(g24Usd * fxSar * (18 / 24)).toFixed(2)} SAR</td><td>${(g24Usd * fxAed * (18 / 24)).toFixed(2)} AED</td><td>${fmtUsd(g24Usd * (18 / 24))}</td></tr>
                      <tr><td><a href="${lp('/gold-prices/14k')}">${isEn ? '14K Gold Gram' : 'سعر الذهب عيار 14'}</a></td><td>583.3</td><td>${esc(fmtEgp(g24Egp * (14 / 24)))}</td><td>${(g24Usd * fxSar * (14 / 24)).toFixed(2)} SAR</td><td>${(g24Usd * fxAed * (14 / 24)).toFixed(2)} AED</td><td>${fmtUsd(g24Usd * (14 / 24))}</td></tr>
                      <tr><td><a href="${lp('/gold-pound-price')}">${isEn ? 'Gold Pound (8g 21K)' : 'سعر الجنيه الذهب (8 جم عيار 21)'}</a></td><td>875.0</td><td>${esc(fmtEgp(g21Egp * 8))}</td><td>${(g24Usd * fxSar * 7).toFixed(2)} SAR</td><td>${(g24Usd * fxAed * 7).toFixed(2)} AED</td><td>${fmtUsd(g24Usd * 7)}</td></tr>
                      <tr><td><a href="${lp('/gold-ounce-price')}">${isEn ? 'Troy Ounce (XAU/USD)' : 'أونصة الذهب العالمية (XAU/USD)'}</a></td><td>999.9</td><td>${esc(fmtEgp(liveMarket!.xauUsd * fxEgp))}</td><td>${(liveMarket!.xauUsd * fxSar).toFixed(2)} SAR</td><td>${(liveMarket!.xauUsd * fxAed).toFixed(2)} AED</td><td>${fmtUsd(liveMarket!.xauUsd)}</td></tr>
                    </tbody>
                  </table>
                </section>`
              : ''
          }
          ${
            latestNewsForHome.length > 0
              ? `<section>
                  <h2>${isEn ? 'Latest Gold Market News & Economic Reports' : 'أحدث الأخبار الاقتصادية وتقارير سوق الذهب اليوم'}</h2>
                  <ul>
                    ${latestNewsForHome
                      .map((a) => {
                        const titleTxt = isEn ? a.titleEn || a.title : a.title;
                        const descTxt = isEn ? a.shortDescriptionEn || a.shortDescription : a.shortDescription;
                        return `<li><a href="${lp(`/news/${a.slug}`)}"><strong>${esc(titleTxt)}</strong></a> — ${esc(descTxt)}</li>`;
                      })
                      .join('\n')}
                  </ul>
                </section>`
              : ''
          }
          <section>
            <h2>${isEn ? 'How Live Gold Prices Form in Egypt, Saudi Arabia & UAE' : 'كيف يُسعَّر جرام الذهب لحظياً في مصر والسعودية والإمارات؟'}</h2>
            <p>${
              isEn
                ? 'Every local gram quote across Egypt and the GCC starts from international XAU/USD spot divided by 31.1034768 grams (one troy ounce) to isolate pure 24K gram value in US dollars, then scaled by each country’s active USD exchange rate and karat fineness.'
                : 'ينطلق تسعير الذهب في جميع العواصم العربية من نقطة مرجعية واحدة هي سعر أونصة الذهب الفوري في البورصات العالمية (XAU/USD)، حيث تزن الأونصة الترويسية القياسية 31.1034768 جراماً من الذهب الخالص عيار 24. وبقسمة سعر الأونصة على هذا الوزن نستخرج فوراً تكلفة الجرام الصافي بالدولار ثم نضربه في سعر الصرف المحلي ونسبة العيار.'
            }</p>
            <p>${
              isEn
                ? 'In Saudi Arabia and the UAE, pegged exchange rates transmit global spot moves cleanly into local 24K, 22K, and 21K rates, with qualifying 999.9 bullion bars zero-rated for VAT. In Egypt, GoldPulse Live separates Official Bank Parity from local Al-Sagha quotes so savers see the exact implied Sagha Dollar and Fair Price Gap in real time.'
                : 'في السعودية والإمارات يضمن ارتباط الريال والدرهم بالدولار انتقال حركة الأونصة العالمية بشفافية كاملة إلى عيارات 24 و22 و21 مع إعفاء السبائك الاستثمارية المؤهلة عيار 24 من ضريبة القيمة المضافة. أما في مصر فتوفر منصة نبض الذهب مباشر وضعين منفصلين: «السعر الرسمي» المحسوب بدولار البنك و«السعر في الصاغة» المحسوب بدولار الصاغة مع كشف الفجوة السعرية بالجنيه والنسبة المئوية لحظياً.'
            }</p>
          </section>
          <section>
            <h2>${isEn ? 'Five Macro Drivers Steering Global Gold & Local Al-Sagha' : 'أهم المحركات الاقتصادية التي تتحكم في أسعار الذهب اليوم'}</h2>
            <p>${
              isEn
                ? 'Gold prices respond continuously to Federal Reserve interest-rate expectations, real 10-year US Treasury yields, monthly US inflation reports (CPI and PCE), Non-Farm Payrolls, US Dollar Index (DXY) direction, crude oil energy shocks, and sovereign central-bank gold reserve accumulation.'
                : 'لا يتحرك سوق الذهب عشوائياً بل يستجيب بالثانية لحزمة من البيانات والمؤشرات الاقتصادية العالمية، وفي طليعتها قرارات مجلس الاحتياطي الفيدرالي الأمريكي بشأن أسعار الفائدة، وحركة عوائد سندات الخزانة الأمريكية الحقيقية، وبيانات التضخم الشهري (CPI وPCE)، وتقرير الوظائف غير الزراعية (NFP)، واتجاه مؤشر الدولار (DXY)، ومشتريات البنوك المركزية من السبائك.'
            }</p>
            <p>${
              isEn
                ? 'Domestically in Egypt, surges in retail demand for bullion bars and 8g Gold Pounds can temporarily widen the implied Sagha Dollar spread above official bank FX, whereas waves of profit-taking resale supply compress local prices back toward global parity.'
                : 'ومحلياً في مصر تلعب موجات الإقبال الشرائي على السبائك والجنيهات الذهبية أو موجات جني الأرباح والبيع دوراً مباشراً في توسيع أو تقليص الفجوة السعرية بين الصاغة والسعر الرسمي العالمي، وهو ما تتابعه غرفتنا التحريرية يومياً.'
            }</p>
          </section>
          <section>
            <h2>${isEn ? 'Comparing 24K Bars, 21K Gold Pounds & Retail Jewelry' : 'المقارنة العملية بين سبائك عيار 24 والجنيه الذهب والمشغولات'}</h2>
            <p>${
              isEn
                ? 'For multi-year wealth preservation, factory-sealed 24K (999.9) bars from 10g to 100g offer the lowest per-gram minting overhead plus partial cashback upon intact resale. Standard 8-gram 21K Gold Pounds (containing 7.00g pure gold) offer rapid partial liquidity across Egypt, while 18K and 21K jewelry carry higher non-recoverable workmanship fees suited primarily to personal wear.'
                : 'للادخار طويل الأمد تتفوق سبائك الذهب المغلفة عيار 24 (نقاء 999.9) بدءاً من 10 جرامات حتى 100 جرام وكيلو بأقل مصنعية للجرام مع استرداد جزئي (كاش باك) عند إعادتها بغلافها السليم. ويوفر الجنيه الذهب عيار 21 (وزن 8 جرامات يحتوي على 7 جرامات ذهب صافي) مرونة ممتازة عند الحاجة للتسييل الجزئي، بينما تحمل المشغولات المزخرفة مصنعية أعلى مخصصة للزينة ولا تُسترد عند البيع.'
            }</p>
          </section>
          <section>
            <h2>${isEn ? 'Specialized Markets, Calculators & Editorial Guides' : 'أهم صفحات العيارات والدول والحاسبات والأدلة التحريرية'}</h2>
            <ul>
              <li><a href="${lp('/gold-prices/egypt')}">${isEn ? 'Live Gold Prices in Egypt' : 'أسعار الذهب اليوم في مصر (الرسمي والصاغة)'}</a></li>
              <li><a href="${lp('/gold-prices/saudi-arabia')}">${isEn ? 'Live Gold Prices in Saudi Arabia' : 'أسعار الذهب اليوم في السعودية بالريال'}</a></li>
              <li><a href="${lp('/gold-prices/uae')}">${isEn ? 'Live Gold Prices in UAE' : 'أسعار الذهب اليوم في الإمارات بالدرهم'}</a></li>
              <li><a href="${lp('/gold-prices/kuwait')}">${isEn ? 'Live Gold Prices in Kuwait' : 'أسعار الذهب اليوم في الكويت بالدينار'}</a></li>
              <li><a href="${lp('/gold-gram-price')}">${isEn ? 'Gold Price Per Gram' : 'سعر جرام الذهب بالثانية'}</a></li>
              <li><a href="${lp('/gold-pound-price')}">${isEn ? 'Gold Pound Price (8g 21K)' : 'سعر الجنيه الذهب (الكامل والنصف والربع)'}</a></li>
              <li><a href="${lp('/gold-ounce-price')}">${isEn ? 'Global Gold Ounce (XAU/USD)' : 'سعر أونصة الذهب العالمية XAU/USD'}</a></li>
              <li><a href="${lp('/bullion')}">${isEn ? '24K Bullion Bars (1g–1kg)' : 'أسعار سبائك الذهب عيار 24'}</a></li>
              <li><a href="${lp('/tools/gold-making-fee')}">${isEn ? 'Gold Making Fee & VAT Calculator' : 'حاسبة مصنعية الذهب والضريبة 14%'}</a></li>
              <li><a href="${lp('/tools/gold-zakat')}">${isEn ? 'Gold Zakat Calculator (85g 24K)' : 'حاسبة زكاة الذهب الشرعية (نصاب 85 جم)'}</a></li>
              <li><a href="${lp('/gold-karats-guide')}">${isEn ? 'Gold Karats & Hallmarks Guide' : 'دليل عيارات الذهب والأختام الرسمية'}</a></li>
              <li><a href="${lp('/how-gold-price-is-calculated')}">${isEn ? 'How Gold Prices Are Calculated' : 'معادلة تسعير الذهب ودولار الصاغة'}</a></li>
              <li><a href="${lp('/raw-gold-vs-jewelry')}">${isEn ? 'Raw Bullion vs Jewelry' : 'السبائك الخام مقابل المشغولات'}</a></li>
              <li><a href="${lp('/news')}">${isEn ? 'Gold & Economic Newsroom' : 'غرفة أخبار الذهب والاقتصاد'}</a></li>
              <li><a href="${lp('/methodology')}">${isEn ? 'Pricing Methodology' : 'منهجية التسعير ومصادر البيانات'}</a></li>
              <li><a href="${lp('/about')}">${isEn ? 'About GoldPulse Live' : 'عن نبض الذهب مباشر'}</a></li>
            </ul>
          </section>
          <section>
            <h2>${isEn ? 'Frequently Asked Questions — GoldPulse Live' : 'الأسئلة الشائعة حول سعر الذهب اليوم في مصر والخليج'}</h2>
            <h3>${isEn ? 'Why do Egypt Al-Sagha prices differ from official bank parity?' : 'لماذا يختلف سعر الذهب في الصاغة المصرية أحياناً عن السعر الرسمي؟'}</h3>
            <p>${isEn ? 'Official parity uses live bank USD/EGP, while Al-Sagha incorporates domestic bullion demand and hedging spreads measured by the implied Sagha Dollar.' : 'السعر الرسمي يعتمد على دولار البنك الحي مع الأونصة العالمية، بينما يعكس سعر الصاغة معادلة العرض والطلب المحلي ودولار الصاغة الضمني الظاهر لحظياً في مؤشر الفجوة.'}</p>
            <h3>${isEn ? 'Do displayed gram tables include retail making fees or VAT?' : 'هل تشمل الجداول المصنعية والدمغة والضريبة؟'}</h3>
            <p>${isEn ? 'No. Displayed quotes measure pure raw metal value; add making fees and applicable VAT inside our dedicated Making Fee Calculator.' : 'الجداول تعرض السعر المرجعي للذهب الخام فقط بدون مصنعية أو دمغة، ويمكن حساب الفاتورة الشاملة وضريبة الـ 14% على المصنعية عبر حاسبة المصنعية.'}</p>
            <h3>${isEn ? 'How much pure gold is inside a standard 8g 21K Gold Pound?' : 'كم جراماً من الذهب الخالص داخل الجنيه الذهب؟'}</h3>
            <p>${isEn ? 'An 8g 21K Gold Pound holds exactly 7.00 grams of fine 24K gold blended with 1.00 gram of copper for durability.' : 'يحتوي الجنيه الذهب عيار 21 بوزن 8 جرامات على 7 جرامات بالضبط من الذهب الصافي عيار 24 مضافاً إليها جرام واحد من النحاس للصلابة.'}</p>
            <h3>${isEn ? 'What is the Gold Zakat nisab threshold for 24K, 21K, and 18K?' : 'ما هو نصاب زكاة الذهب لعيارات 24 و21 و18؟'}</h3>
            <p>${isEn ? '85 grams of pure 24K gold held for one lunar year—equivalent to ~97.14g of 21K or ~113.33g of 18K—subject to 2.5% Zakat on raw resale value.' : 'النصاب الشرعي 85 جراماً من الذهب الصافي عيار 24 بعد تمام الحول القمري، ويعادل نحو 97.14 جراماً من عيار 21 أو 113.33 جراماً من عيار 18، وتجب فيه نسبة 2.5%.'}</p>
          </section>
        </article>
      `;
    }
  } else if (cleanPath === '/app') {
    const appFaqs = getAppLandingFaqs(isEn);
    mainInner = `
      <article>
        <h1>${esc(h1Summary)}</h1>
        <p>${esc(description)}</p>
        <section>
          <h2>${isEn ? 'Official Download & Installation Options' : 'طرق تحميل وتثبيت تطبيق نبض الذهب مباشر الرسمية'}</h2>
          <ul>
            <li><a href="https://play.google.com/store/apps/details?id=com.goldpulselive.live" rel="noopener noreferrer">${isEn ? 'Android App on Google Play (com.goldpulselive.live)' : 'تطبيق الأندرويد الرسمي على Google Play (com.goldpulselive.live)'}</a></li>
            <li>${isEn ? 'Windows Desktop Web App (Chrome / Edge PWA) — Install directly from your browser in standalone window mode.' : 'تطبيق سطح المكتب لنظام Windows (Chrome / Edge PWA) — التثبيت كنافذة مستقلة مباشرة من المتصفح.'}</li>
            <li>${isEn ? 'iPhone & iPad Web App (Safari) — Tap Share → Add to Home Screen.' : 'تطبيق iPhone وiPad عبر متصفح Safari — زر المشاركة ← إضافة إلى الشاشة الرئيسية.'}</li>
          </ul>
        </section>
        <section>
          <h2>${isEn ? 'Frequently Asked Questions' : 'الأسئلة الشائعة حول التطبيق'}</h2>
          ${appFaqs.map((fq) => `<h3>${esc(fq.q)}</h3><p>${esc(fq.a)}</p>`).join('\n')}
        </section>
        <nav>
          <a href="${lp('/gold-prices/egypt')}">${isEn ? 'Egypt Gold Prices' : 'أسعار الذهب اليوم في مصر'}</a> |
          <a href="${lp('/forex')}">${isEn ? 'Live Forex Rates' : 'أسعار الفوركس'}</a> |
          <a href="${lp('/gold-index')}">${isEn ? 'Gold Index' : 'مؤشر الذهب'}</a> |
          <a href="${lp('/articles')}">${isEn ? 'Articles Library' : 'مكتبة المقالات'}</a>
        </nav>
      </article>
    `;
  } else if (cleanPath === '/gold-index') {
    mainInner = `
      <article>
        <h1>${esc(h1Summary)}</h1>
        <p>${esc(description)}</p>
        <h2>${isEn ? 'Multi-Currency Gold Benchmark & DXY Inverse Tracking' : 'قياس مؤشر الذهب مقابل سلة العملات ومؤشر الدولار DXY'}</h2>
        <p>${
          isEn
            ? 'The GoldPulse Live Gold Index compares global XAU/USD troy ounce parity against USD, EUR, EGP, SAR, AED, KWD, and GBP alongside US Dollar Index (DXY) momentum.'
            : 'يقيس مؤشر الذهب من GoldPulse Live أداء الأوقية العالمية XAU/USD مقابل الجنيه المصري والريال السعودي والدرهم الإماراتي والدينار الكويتي واليورو والإسترليني مع متابعة مؤشر الدولار DXY.'
        }</p>
        <nav>
          <a href="${lp('/gold-prices/egypt')}">${isEn ? 'Egypt Gold Index' : 'مؤشر الذهب في مصر'}</a> |
          <a href="${lp('/gold-prices/europe')}">${isEn ? 'Europe Gold (EUR)' : 'سعر الذهب في أوروبا'}</a> |
          <a href="${lp('/forex')}">${isEn ? 'Live Forex Rates' : 'أسعار الفوركس'}</a>
        </nav>
      </article>
    `;
  } else if (cleanPath === '/forex' || cleanPath.startsWith('/forex/')) {
    const pairSlug = cleanPath.startsWith('/forex/') ? cleanPath.replace('/forex/', '').replace(/\/+$/, '') : '';
    mainInner = `
      <article>
        <h1>${esc(h1Summary)}</h1>
        <p>${esc(description)}</p>
        <h2>${isEn ? 'Covered Major & Regional Currency Pairs' : 'أزواج العملات الأساسية والعربية المشمولة'}</h2>
        <ul>
          <li><a href="${lp('/forex/usd-egp')}">USD/EGP — ${isEn ? 'US Dollar / Egyptian Pound' : 'الدولار مقابل الجنيه المصري'}</a></li>
          <li><a href="${lp('/forex/eur-usd')}">EUR/USD — ${isEn ? 'Euro / US Dollar' : 'اليورو مقابل الدولار'}</a></li>
          <li><a href="${lp('/forex/gbp-usd')}">GBP/USD — ${isEn ? 'British Pound / US Dollar' : 'الإسترليني مقابل الدولار'}</a></li>
          <li><a href="${lp('/forex/usd-sar')}">USD/SAR — ${isEn ? 'US Dollar / Saudi Riyal' : 'الدولار مقابل الريال السعودي'}</a></li>
          <li><a href="${lp('/forex/usd-aed')}">USD/AED — ${isEn ? 'US Dollar / UAE Dirham' : 'الدولار مقابل الدرهم الإماراتي'}</a></li>
          <li><a href="${lp('/forex/usd-kwd')}">USD/KWD — ${isEn ? 'US Dollar / Kuwaiti Dinar' : 'الدولار مقابل الدينار الكويتي'}</a></li>
          <li><a href="${lp('/forex/usd-jpy')}">USD/JPY — ${isEn ? 'US Dollar / Japanese Yen' : 'الدولار مقابل الين الياباني'}</a></li>
          <li><a href="${lp('/forex/usd-chf')}">USD/CHF — ${isEn ? 'US Dollar / Swiss Franc' : 'الدولار مقابل الفرنك السويسري'}</a></li>
        </ul>
        <p>${pairSlug ? `${esc(pairSlug.toUpperCase())} • ` : ''}<a href="${lp('/tools/currency-converter')}">${isEn ? 'Currency & Gold Ounce Converter' : 'محول العملات والذهب الشامل'}</a></p>
      </article>
    `;
  } else if (cleanPath === '/articles') {
    mainInner = `
      <section>
        <h1>${esc(h1Summary)}</h1>
        <p>${esc(description)}</p>
        <h2>${isEn ? 'Featured Guides (Gold, Forex & Crypto)' : 'جميع المقالات التعليمية الشاملة (ذهب • فوركس • عملات رقمية)'}</h2>
        <ul>
          ${ALL_KNOWLEDGE_ARTICLES.map(
            (a) =>
              `<li><a href="${lp(`/articles/${a.slug}`)}"><strong>${esc(isEn ? a.titleEn : a.titleAr)}</strong></a> — ${esc(isEn ? a.metaDescriptionEn : a.metaDescriptionAr)}</li>`
          ).join('\n')}
        </ul>
      </section>
    `;
  } else if (cleanPath.startsWith('/articles/')) {
    const artSlug = cleanPath.replace('/articles/', '').replace(/\/+$/, '');
    const kArt = findKnowledgeArticleBySlug(artSlug);
    if (kArt) {
      const kTitle = isEn ? kArt.titleEn : kArt.titleAr;
      const kIntro = isEn ? kArt.introEn : kArt.introAr;
      const kSections = isEn ? kArt.sectionsEn : kArt.sectionsAr;
      const kTable = isEn ? kArt.tableEn : kArt.tableAr;
      const kFaqs = isEn ? kArt.faqsEn : kArt.faqsAr;
      mainInner = `
        <article>
          <h1>${esc(kTitle)}</h1>
          <p><strong>${esc(kIntro)}</strong></p>
          ${kSections
            .map(
              (sec) => `<section>
                <h2>${esc(sec.h2)}</h2>
                ${sec.h3 ? `<h3>${esc(sec.h3)}</h3>` : ''}
                ${sec.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('\n')}
                ${sec.bullets && sec.bullets.length > 0 ? `<ul>${sec.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
              </section>`
            )
            .join('\n')}
          <section>
            <h2>${esc(kTable.caption)}</h2>
            <table>
              <thead><tr>${kTable.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
              <tbody>${kTable.rows.map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('\n')}</tbody>
            </table>
          </section>
          <section>
            <h2>${isEn ? 'Frequently Asked Questions' : 'الأسئلة الشائعة'}</h2>
            ${kFaqs.map((fq) => `<h3>${esc(fq.q)}</h3><p>${esc(fq.a)}</p>`).join('\n')}
          </section>
          <section>
            <h2>${isEn ? 'Related Guides & References' : 'روابط ومصادر موثوقة'}</h2>
            <ul>
              ${kArt.relatedLinks.map((lnk) => `<li><a href="${lp(lnk.path)}">${esc(isEn ? lnk.labelEn : lnk.labelAr)}</a></li>`).join('\n')}
              ${kArt.sources.map((src) => `<li><a href="${esc(src.url)}" rel="noopener noreferrer">${esc(src.name)}</a></li>`).join('\n')}
            </ul>
          </section>
        </article>
      `;
    }
  } else if (cleanPath === '/news' || cleanPath.startsWith('/news/')) {
    const allPublished = readPublishedCmsArticles(40);
    const catSlug = cleanPath.startsWith('/news/') ? cleanPath.slice('/news/'.length).replace(/\/+$/, '').toLowerCase() : '';
    const filtered = catSlug
      ? allPublished.filter((a) => String(a.category || '').toLowerCase() === catSlug)
      : allPublished;
    const displayList = filtered.length > 0 ? filtered : allPublished;
    mainInner = `
      <section>
        <h1>${esc(h1Summary)}</h1>
        <p>${esc(description)}</p>
        <h2>${isEn ? `Latest Published Reports (${displayList.length})` : `أحدث التقارير والتحليلات الاقتصادية (${displayList.length} تقريراً)`}</h2>
        <ul>
          ${displayList
            .map((a) => {
              const t = isEn ? a.titleEn || a.title : a.title;
              const d = isEn ? a.shortDescriptionEn || a.shortDescription : a.shortDescription;
              const dt = String(a.publishedAt || a.createdAt || '').slice(0, 10);
              return `<li><article><h3><a href="${lp(`/news/${a.slug}`)}">${esc(t)}</a></h3>${dt ? `<small><time datetime="${esc(dt)}">${esc(dt)}</time> · ${esc(isEn ? a.categoryLabelEn || a.category : a.categoryLabel || a.category)}</small>` : ''}<p>${esc(d)}</p></article></li>`;
            })
            .join('\n')}
        </ul>
      </section>
    `;
  } else if (cleanPath.startsWith('/gold-prices/') && !cleanPath.endsWith('/history') && cleanPath !== '/gold-prices/compare') {
    const rawRest = cleanPath.replace('/gold-prices/', '').toLowerCase();
    const parts = rawRest.split('/').filter(Boolean);
    const karatMatch = parts.length === 1 && /^(24k|22k|21k|18k|14k)$/.test(parts[0]) ? parts[0] : parts.length === 2 && /^(24k|22k|21k|18k|14k)$/.test(parts[1]) ? parts[1] : '';
    const slug = parts.length === 1 && !karatMatch ? parts[0] : parts.length === 2 ? parts[0] : '';
    const country = slug ? ALL_COUNTRIES.find((c) => c.slug.toLowerCase() === slug) : null;

    if (karatMatch && !country) {
      const kUpper = karatMatch.toUpperCase();
      const kNum = Number(karatMatch.replace('k', ''));
      const hasSnap = Boolean(liveMarket && liveMarket.xauUsd > 0);
      const gUsd = hasSnap ? ((liveMarket!.xauUsd / 31.1034768) * (kNum / 24)).toFixed(2) : null;
      mainInner = `
        <article>
          <h1>${esc(h1Summary)}</h1>
          <p>${esc(description)}</p>
          ${
            hasSnap
              ? `<section>
                  <h2>${isEn ? `Verified Live ${kUpper} Gold Gram Benchmark` : `السعر الفوري الموثق لجرام الذهب عيار ${kNum} عالمياً وبالعملات العربية`}</h2>
                  <dl>
                    <dt>${isEn ? 'Global Spot Ounce (XAU/USD)' : 'سعر أونصة الذهب الفوري (XAU/USD)'}</dt>
                    <dd>$${liveMarket!.xauUsd.toFixed(2)}</dd>
                    <dt>${isEn ? `${kUpper} Gold per Gram (USD)` : `سعر جرام الذهب عيار ${kNum} بالدولار`}</dt>
                    <dd>$${gUsd}</dd>
                    <dt>${isEn ? 'Source & Timestamp' : 'المصدر وتوقيت التحديث'}</dt>
                    <dd>${esc(liveMarket!.source)} — <time datetime="${esc(liveMarket!.updatedAt)}">${esc(liveMarket!.updatedAt)}</time></dd>
                  </dl>
                </section>`
              : ''
          }
          <h2>${isEn ? `${kUpper} Gold Price by Country` : `سعر الذهب عيار ${kNum} اليوم حسب الدولة`}</h2>
          <ul>
            ${ALL_COUNTRIES.slice(0, 16)
              .map(
                (c) =>
                  `<li><a href="${lp(`/gold-prices/${c.slug}/${karatMatch}`)}">${esc(
                    isEn
                      ? `${kUpper} Gold Price in ${c.nameEn} (${c.currencyCode})`
                      : `سعر جرام الذهب عيار ${kNum} في ${c.nameAr} (${c.currencyCode})`
                  )}</a></li>`
              )
              .join('\n')}
          </ul>
        </article>
      `;
    } else if (country) {
      const name = isEn ? country.nameEn : country.nameAr;
      const cur = `${isEn ? country.currencyNameEn : country.currencyNameAr} (${country.currencyCode})`;
      const marketMeta = getCountryMarketMeta(country);
      const localUnits = getCountryLocalGoldUnits(country);
      const hasSnap = Boolean(liveMarket && liveMarket.xauUsd > 0);
      const fx =
        country.currencyCode === 'USD'
          ? 1
          : Number(liveMarket?.fxRates?.[country.currencyCode] || country.defaultExchangeRate || 1);
      const dec = marketMeta.currencyDecimals;
      const g24Local = hasSnap ? (liveMarket!.xauUsd / TROY_OUNCE_GRAMS) * fx : 0;
      const g21Local = g24Local * (21 / 24);
      const fmtVal = (val: number) =>
        hasSnap && val > 0 ? `${formatCountryGoldPrice(val, country.currencyCode, dec)} ${country.currencyCode}` : cur;
      const fmtLocal = (ratio: number) => fmtVal(g24Local * ratio);
      const kLabelNum = karatMatch ? karatMatch.replace('k', '') : '';

      const ssrFaqs = buildCountryFaqs({
        country,
        metalType: 'gold',
        gramPriceLocal: g24Local,
        secondaryGramPriceLocal: g21Local,
        isAr: !isEn,
      });

      const neighborList = (country.neighbors || ['egypt', 'saudi-arabia', 'uae', 'kuwait', 'jordan'])
        .map((nSlug) => ALL_COUNTRIES.find((x) => x.slug === nSlug))
        .filter(Boolean)
        .slice(0, 6);

      const barWeights = [
        { g: 1, ar: 'سبيكة 1 جرام عيار 24', en: '1g 24K Gold Bar' },
        { g: 2.5, ar: 'سبيكة 2.5 جرام عيار 24', en: '2.5g 24K Gold Bar' },
        { g: 5, ar: 'سبيكة 5 جرام عيار 24', en: '5g 24K Gold Bar' },
        { g: 10, ar: 'سبيكة 10 جرام عيار 24', en: '10g 24K Gold Bar' },
        { g: 20, ar: 'سبيكة 20 جرام عيار 24', en: '20g 24K Gold Bar' },
        { g: TROY_OUNCE_GRAMS, ar: 'سبيكة أونصة (31.1035 جرام) عيار 24', en: '1 oz (31.1035g) 24K Gold Bar' },
        { g: 50, ar: 'سبيكة 50 جرام عيار 24', en: '50g 24K Gold Bar' },
        { g: 100, ar: 'سبيكة 100 جرام عيار 24', en: '100g 24K Gold Bar' },
        { g: 1000, ar: 'سبيكة 1 كيلوجرام (1000g) عيار 24', en: '1 kg (1000g) 24K Gold Bar' },
      ];

      const isEgyptRoute = country.slug.toLowerCase() === 'egypt';
      const egSnap = isEgyptRoute ? liveMarket?.egyptSagha || null : null;
      const egSaghaUsd =
        egSnap && egSnap.saghaUsdEgp && egSnap.saghaUsdEgp > 0
          ? egSnap.saghaUsdEgp
          : fx;
      const egGap21 =
        egSnap && egSnap.gap21Egp !== null && egSnap.gap21Egp !== undefined
          ? Math.round(egSnap.gap21Egp)
          : egSnap && g21Local > 0
            ? Math.round(egSnap.k21Sell - g21Local)
            : 0;
      const egGapPct =
        egSnap && egSnap.gapPercent !== null && egSnap.gapPercent !== undefined
          ? egSnap.gapPercent
          : egSnap && g21Local > 0
            ? Number((((egSnap.k21Sell - g21Local) / g21Local) * 100).toFixed(2))
            : 0;
      const egGapSign = egGap21 > 0 ? '+' : '';

      mainInner = `
        <article>
          <h1>${
            karatMatch
              ? isEn
                ? `Live ${karatMatch.toUpperCase()} Gold Price Today in ${name} (${country.currencyCode})`
                : `سعر جرام الذهب عيار ${kLabelNum} اليوم في ${name} (${country.currencyCode})`
              : isEn
              ? `Live Gold Price Today in ${name} (${country.currencyCode})`
              : `سعر الذهب اليوم في ${name} (${country.currencyCode})`
          }</h1>
          <p>${esc(description)}</p>
          <section class="gp-aeo-direct-answer" aria-label="${isEn ? 'Direct Market Summary' : 'الإجابة المباشرة لسعر الذهب اليوم'}">
            <p><strong>${
              isEn
                ? `Direct Answer — Gold Price Today in ${name} (${country.currencyCode}):`
                : `كم سعر الذهب اليوم في ${name} الآن؟`
            }</strong> ${
              isEgyptRoute && egSnap && egSnap.k21Sell > 0
                ? isEn
                  ? `In Egypt Al-Sagha today, 21K gold sells at ${Math.round(egSnap.k21Sell).toLocaleString('en-US')} EGP/g (buys at ${Math.round(egSnap.k21Buy).toLocaleString('en-US')} EGP/g), 24K is ${Math.round(egSnap.k24Sell).toLocaleString('en-US')} EGP/g, 18K is ${Math.round(egSnap.k18Sell).toLocaleString('en-US')} EGP/g, and the 8g Gold Pound is ${Math.round(egSnap.goldPoundSell).toLocaleString('en-US')} EGP. Official global 21K parity is ${Math.round(egSnap.officialK21 || g21Local).toLocaleString('en-US')} EGP/g (Implied Sagha USD: ${egSaghaUsd.toFixed(2)} EGP vs. Bank USD ${egSnap.bankUsdEgp.toFixed(2)} EGP; Price Gap: ${egGapSign}${egGap21} EGP / ${egGapSign}${egGapPct.toFixed(2)}%).`
                  : `سجل سعر جرام الذهب عيار 21 اليوم في الصاغة المصرية ${Math.round(egSnap.k21Sell).toLocaleString('en-US')} ج.م للبيع و${Math.round(egSnap.k21Buy).toLocaleString('en-US')} ج.م للشراء، وعيار 24 نحو ${Math.round(egSnap.k24Sell).toLocaleString('en-US')} ج.م، وعيار 18 نحو ${Math.round(egSnap.k18Sell).toLocaleString('en-US')} ج.م، والجنيه الذهب ${Math.round(egSnap.goldPoundSell).toLocaleString('en-US')} ج.م؛ مقابل سعر رسمي عالمي لعيار 21 يبلغ ${Math.round(egSnap.officialK21 || g21Local).toLocaleString('en-US')} ج.م (دولار الصاغة ${egSaghaUsd.toFixed(2)} ج.م مقابل دولار البنك ${egSnap.bankUsdEgp.toFixed(2)} ج.م بفجوة سعرية ${egGapSign}${egGap21} ج.م / ${egGapSign}${egGapPct.toFixed(2)}%).`
                : hasSnap
                  ? isEn
                    ? `24K pure gold = ${fmtLocal(1)}/g, 22K = ${fmtLocal(22 / 24)}/g, 21K = ${fmtLocal(21 / 24)}/g, 18K = ${fmtLocal(18 / 24)}/g, and Troy Ounce = ${fmtVal(liveMarket!.xauUsd * fx)} (derived from global spot XAU/USD $${liveMarket!.xauUsd.toFixed(2)} at 1 USD = ${fx < 2 ? fx.toFixed(4) : fx.toFixed(2)} ${country.currencyCode}). ${TAX_STAMP_DISCLAIMER_EN}`
                    : `سعر جرام الذهب عيار 24 الخام = ${fmtLocal(1)}، عيار 22 = ${fmtLocal(22 / 24)}، عيار 21 = ${fmtLocal(21 / 24)}، عيار 18 = ${fmtLocal(18 / 24)}، وسعر الأونصة = ${fmtVal(liveMarket!.xauUsd * fx)} (وفق أونصة البورصة العالمية $${liveMarket!.xauUsd.toFixed(2)} وسعر صرف 1 دولار = ${fx < 2 ? fx.toFixed(4) : fx.toFixed(2)} ${country.currencyCode}). ${TAX_STAMP_DISCLAIMER_AR}`
                  : esc(isEn ? TAX_STAMP_DISCLAIMER_EN : TAX_STAMP_DISCLAIMER_AR)
            }</p>
            ${
              hasSnap
                ? `<p><small>${isEn ? 'Verified Market Source' : 'مصدر التسعير الموثق'}: ${esc(liveMarket!.source)} • Timezone: ${esc(marketMeta.timezone)} • <time datetime="${esc(liveMarket!.updatedAt)}">${esc(liveMarket!.updatedAt)}</time></small></p>`
                : ''
            }
          </section>

          ${
            isEgyptRoute && egSnap && egSnap.k21Sell > 0
              ? `<section>
                  <h2>${isEn ? 'Egypt Local Al-Sagha Prices (Sell & Buy) vs. Official Global Parity' : 'جدول أسعار الذهب في الصاغة المصرية (بيع وشراء) مقابل السعر الرسمي ومؤشر دولار الصاغة'}</h2>
                  <table>
                    <thead><tr><th>${isEn ? 'Karat / Unit' : 'العيار / المسكوك'}</th><th>${isEn ? 'Sagha Sell (EGP)' : 'سعر البيع في الصاغة'}</th><th>${isEn ? 'Sagha Buy (EGP)' : 'سعر الشراء من المستهلك'}</th><th>${isEn ? 'Official Parity (EGP)' : 'السعر الرسمي العالمي'}</th><th>${isEn ? 'Gap (EGP)' : 'الفجوة السعرية'}</th></tr></thead>
                    <tbody>
                      <tr><td><a href="${lp('/gold-prices/egypt/24k')}">${isEn ? '24K Pure Gold' : 'ذهب عيار 24 (سبائك)'}</a></td><td>${Math.round(egSnap.k24Sell).toLocaleString('en-US')} EGP</td><td>${Math.round(egSnap.k24Buy).toLocaleString('en-US')} EGP</td><td>${Math.round(egSnap.officialK24 || g24Local).toLocaleString('en-US')} EGP</td><td>${egSnap.k24Sell - (egSnap.officialK24 || g24Local) >= 0 ? '+' : ''}${Math.round(egSnap.k24Sell - (egSnap.officialK24 || g24Local))} EGP</td></tr>
                      <tr><td>${isEn ? '22K Gold' : 'ذهب عيار 22'}</td><td>${Math.round(egSnap.k22Sell).toLocaleString('en-US')} EGP</td><td>${Math.round(egSnap.k22Buy).toLocaleString('en-US')} EGP</td><td>${Math.round((egSnap.officialK24 || g24Local) * (22 / 24)).toLocaleString('en-US')} EGP</td><td>${egSnap.k22Sell - (egSnap.officialK24 || g24Local) * (22 / 24) >= 0 ? '+' : ''}${Math.round(egSnap.k22Sell - (egSnap.officialK24 || g24Local) * (22 / 24))} EGP</td></tr>
                      <tr><td><a href="${lp('/gold-prices/egypt/21k')}">${isEn ? '21K Gold (Benchmark)' : 'ذهب عيار 21 (الرئيسي)'}</a></td><td>${Math.round(egSnap.k21Sell).toLocaleString('en-US')} EGP</td><td>${Math.round(egSnap.k21Buy).toLocaleString('en-US')} EGP</td><td>${Math.round(egSnap.officialK21 || g21Local).toLocaleString('en-US')} EGP</td><td>${egGapSign}${egGap21} EGP (${egGapSign}${egGapPct.toFixed(2)}%)</td></tr>
                      <tr><td><a href="${lp('/gold-prices/egypt/18k')}">${isEn ? '18K Gold' : 'ذهب عيار 18'}</a></td><td>${Math.round(egSnap.k18Sell).toLocaleString('en-US')} EGP</td><td>${Math.round(egSnap.k18Buy).toLocaleString('en-US')} EGP</td><td>${Math.round(egSnap.officialK18 || g24Local * (18 / 24)).toLocaleString('en-US')} EGP</td><td>${egSnap.k18Sell - (egSnap.officialK18 || g24Local * (18 / 24)) >= 0 ? '+' : ''}${Math.round(egSnap.k18Sell - (egSnap.officialK18 || g24Local * (18 / 24)))} EGP</td></tr>
                      <tr><td><a href="${lp('/gold-prices/egypt/14k')}">${isEn ? '14K Gold' : 'ذهب عيار 14'}</a></td><td>${Math.round(egSnap.k14Sell).toLocaleString('en-US')} EGP</td><td>${Math.round(egSnap.k14Buy).toLocaleString('en-US')} EGP</td><td>${Math.round((egSnap.officialK24 || g24Local) * (14 / 24)).toLocaleString('en-US')} EGP</td><td>${egSnap.k14Sell - (egSnap.officialK24 || g24Local) * (14 / 24) >= 0 ? '+' : ''}${Math.round(egSnap.k14Sell - (egSnap.officialK24 || g24Local) * (14 / 24))} EGP</td></tr>
                      <tr><td><a href="${lp('/gold-pound-price')}">${isEn ? 'Gold Pound (8g 21K)' : 'الجنيه الذهب (8 جم عيار 21)'}</a></td><td>${Math.round(egSnap.goldPoundSell).toLocaleString('en-US')} EGP</td><td>${Math.round(egSnap.goldPoundBuy).toLocaleString('en-US')} EGP</td><td>${Math.round(egSnap.officialGoldPound || g21Local * 8).toLocaleString('en-US')} EGP</td><td>${egSnap.goldPoundSell - (egSnap.officialGoldPound || g21Local * 8) >= 0 ? '+' : ''}${Math.round(egSnap.goldPoundSell - (egSnap.officialGoldPound || g21Local * 8))} EGP</td></tr>
                      <tr><td><strong>${isEn ? 'USD/EGP Implied Rate' : 'سعر صرف الدولار المرجعي'}</strong></td><td colspan="2"><strong>${isEn ? 'Sagha USD' : 'دولار الصاغة'}: ${egSaghaUsd.toFixed(2)} EGP</strong></td><td><strong>${isEn ? 'Bank USD' : 'دولار البنك'}: ${egSnap.bankUsdEgp.toFixed(2)} EGP</strong></td><td><strong>${egSaghaUsd - egSnap.bankUsdEgp >= 0 ? '+' : ''}${(egSaghaUsd - egSnap.bankUsdEgp).toFixed(2)} EGP</strong></td></tr>
                    </tbody>
                  </table>
                </section>`
              : ''
          }

          <h2>${isEn ? `Standard Gold Karats & Live Reference Rates in ${name}` : `جدول أسعار عيارات الذهب القياسية ونسب النقاء في ${name}`}</h2>
          <table>
            <thead><tr><th>${isEn ? 'Karat' : 'العيار'}</th><th>${isEn ? 'Purity' : 'درجة النقاء'}</th><th>${isEn ? 'Live Reference Gram Price' : 'السعر المرجعي للجرام'}</th></tr></thead>
            <tbody>
              <tr><td><a href="${lp(`/gold-prices/${country.slug}/24k`)}">${isEn ? '24K Pure Gold' : 'ذهب عيار 24'}</a></td><td>999.9 / 1000</td><td>${esc(fmtLocal(1))}</td></tr>
              <tr><td><a href="${lp(`/gold-prices/${country.slug}/22k`)}">${isEn ? '22K Gold' : 'ذهب عيار 22'}</a></td><td>916.7 / 1000</td><td>${esc(fmtLocal(22 / 24))}</td></tr>
              <tr><td><a href="${lp(`/gold-prices/${country.slug}/21k`)}">${isEn ? '21K Gold' : 'ذهب عيار 21'}</a></td><td>875.0 / 1000</td><td>${esc(fmtLocal(21 / 24))}</td></tr>
              <tr><td><a href="${lp(`/gold-prices/${country.slug}/18k`)}">${isEn ? '18K Gold' : 'ذهب عيار 18'}</a></td><td>750.0 / 1000</td><td>${esc(fmtLocal(18 / 24))}</td></tr>
              <tr><td><a href="${lp(`/gold-prices/${country.slug}/14k`)}">${isEn ? '14K Gold' : 'ذهب عيار 14'}</a></td><td>585.0 / 1000</td><td>${esc(fmtLocal(14 / 24))}</td></tr>
            </tbody>
          </table>

          <section>
            <h2>${isEn ? `Local Gold Coins & Traditional Units in ${name}` : `أسعار المسكوكات والوحدات الذهبية المتداولة في ${name}`}</h2>
            <table>
              <thead><tr><th>${isEn ? 'Coin / Unit' : 'المسكوك / الوحدة المحلية'}</th><th>${isEn ? 'Standard Purity' : 'العيار والنقاء'}</th><th>${isEn ? 'Raw Metal Value' : 'القيمة المرجعية الخام'}</th></tr></thead>
              <tbody>
                ${localUnits
                  .map(
                    (u) =>
                      `<tr><td>${esc(isEn ? u.labelEn : u.labelAr)}<br/><small>${esc(isEn ? u.noteEn : u.noteAr)}</small></td><td>${esc(isEn ? u.karatBadgeEn : u.karatBadgeAr)}</td><td>${esc(fmtVal(g24Local * u.purityRatio * u.grams))}</td></tr>`
                  )
                  .join('\n')}
              </tbody>
            </table>
          </section>

          <section>
            <h2>${isEn ? `24K Gold Bullion Bar Prices in ${name} (1g to 1kg)` : `أسعار سبائك الذهب عيار 24 في ${name} (من 1 جرام حتى 1 كيلو)`}</h2>
            <table>
              <thead><tr><th>${isEn ? 'Bullion Weight' : 'وزن السبيكة'}</th><th>${isEn ? 'Raw 24K Value' : 'السعر الخام (عيار 24)'}</th></tr></thead>
              <tbody>
                ${barWeights
                  .map((b) => `<tr><td>${esc(isEn ? b.en : b.ar)}</td><td>${esc(fmtVal(g24Local * b.g))}</td></tr>`)
                  .join('\n')}
              </tbody>
            </table>
          </section>

          <section>
            <h2>${isEn ? `Local Gold Market, Workmanship & Tax Context in ${name}` : `دليل سوق الذهب والمصنعية والضريبة في ${name}`}</h2>
            <p><strong>${isEn ? 'Primary Bullion Hubs & Standard Karat:' : 'المراكز الرئيسية والعيار الأكثر سيولة:'}</strong> ${esc(isEn ? marketMeta.marketHubEn : marketMeta.marketHubAr)} (${esc(marketMeta.popularKarat)}).</p>
            <p>${esc(isEn ? marketMeta.localMarketNoteEn : marketMeta.localMarketNoteAr)}</p>
            <p><strong>${isEn ? 'Workmanship & Taxes:' : 'المصنعية والضرائب والدمغة:'}</strong> ${esc(isEn ? marketMeta.workmanshipRangeEn : marketMeta.workmanshipRangeAr)} ${esc(isEn ? marketMeta.taxContextEn : marketMeta.taxContextAr)}</p>
            <p><strong>${isEn ? 'Exact Calculation Formula:' : 'معادلة الحساب الدقيقة:'}</strong> ${
              isEn
                ? `Local Gram Price (${country.currencyCode}) = (XAU/USD ÷ 31.1034768) × Live USD/${country.currencyCode} Rate × (Karat ÷ 24).`
                : `سعر الجرام الخام (${country.currencyCode}) = (سعر الأونصة بالدولار XAU/USD ÷ 31.1034768) × سعر صرف الدولار مقابل ${country.currencyNameAr} × (العيار ÷ 24).`
            }</p>
          </section>

          ${
            country.slug.toLowerCase() === 'egypt'
              ? `<section>
                  <h2>${isEn ? 'Official GoldPulse Live Egypt App & Fair Price Gap' : 'تطبيق نبض الذهب مباشر الرسمي ومؤشر الفجوة السعرية في مصر'}</h2>
                  <p>${
                    isEn
                      ? 'Follow live Egypt 21K, 24K, and 18K gram prices, the Egyptian Gold Pound (8g 21K), bullion bars, Egypt Fair Price Gap, making-fee & Zakat calculators, and your live Gold Portfolio.'
                      : 'تابع أسعار الذهب اليوم في مصر لحظة بلحظة، الجنيه الذهب والسبائك، مؤشر الفجوة السعرية ودولار الصاغة، حاسبة المصنعية والزكاة، ومحفظتك الذهبية الحية عبر الموقع والتطبيق الرسمي.'
                  }</p>
                  <p><a href="${lp('/downloads')}">${
                    isEn
                      ? 'Download GoldPulse Live Mobile Apps'
                      : 'حمّل تطبيق نبض الذهب مباشر الرسمي'
                  }</a></p>
                </section>`
              : ''
          }

          <section>
            <h2>${isEn ? `Frequently Asked Questions — ${name}` : `الأسئلة الشائعة حول أسعار الذهب في ${name}`}</h2>
            ${ssrFaqs.map((fq) => `<h3>${esc(fq.q)}</h3><p>${esc(fq.a)}</p>`).join('\n')}
          </section>

          <nav aria-label="${isEn ? 'Related Country & Calculator Links' : 'روابط ذات صلة وحاسبات الذهب'}">
            <p>
              <a href="${lp(`/silver-prices/${country.slug}`)}">${isEn ? `Silver Price in ${name}` : `سعر الفضة في ${name}`}</a> |
              <a href="${lp(`/gold-prices/${country.slug}/history`)}">${isEn ? `${name} Gold Price History` : `تاريخ أسعار الذهب في ${name}`}</a> |
              <a href="${lp('/gold-gram-price')}">${isEn ? 'Gold Gram Price Guide' : 'سعر جرام الذهب اليوم'}</a> |
              <a href="${lp('/gold-pound-price')}">${isEn ? 'Gold Pound Guide' : 'سعر الجنيه الذهب'}</a> |
              <a href="${lp('/bullion')}">${isEn ? 'Gold Bullion Bars' : 'سبائك الذهب'}</a> |
              <a href="${lp('/gold-prices/compare')}">${isEn ? 'Compare Countries' : 'مقارنة أسعار الذهب بين الدول'}</a> |
              <a href="${lp('/tools/gold-making-fee')}">${isEn ? 'Gold Making Fee Calculator' : 'حاسبة مصنعية الذهب'}</a> |
              <a href="${lp('/tools/gold-zakat')}">${isEn ? 'Gold Zakat Calculator' : 'حاسبة زكاة الذهب'}</a>
            </p>
            ${
              neighborList.length > 0
                ? `<p><strong>${isEn ? 'Regional Markets:' : 'أسعار الذهب في الدول المجاورة:'}</strong> ${neighborList
                    .map(
                      (nb) =>
                        `<a href="${lp(`/gold-prices/${nb!.slug}`)}">${esc(isEn ? `Gold in ${nb!.nameEn}` : `سعر الذهب في ${nb!.nameAr}`)}</a>`
                    )
                    .join(' • ')}</p>`
                : ''
            }
          </nav>
        </article>
      `;
    }
  } else if (cleanPath === '/gold-prices') {
    const arabCountries = ALL_COUNTRIES.filter((c) => c.region === 'arab');
    const globalCountries = ALL_COUNTRIES.filter((c) => c.region !== 'arab');
    mainInner = `
      <article>
        <h1>${esc(h1Summary)}</h1>
        <p>${esc(description)}</p>
        <section>
          <h2>${isEn ? 'Live Gold Prices Across All 22 Arab Countries' : 'أسعار الذهب اليوم في جميع الدول العربية (22 سوقاً عربياً)'}</h2>
          <ul>
            ${arabCountries
              .map(
                (c) =>
                  `<li><a href="${lp(`/gold-prices/${c.slug}`)}"><strong>${esc(isEn ? `Gold Price Today in ${c.nameEn} (${c.currencyCode})` : `سعر الذهب اليوم في ${c.nameAr} (${c.currencyCode})`)}</strong></a> — ${esc(isEn ? c.currencyNameEn : c.currencyNameAr)}</li>`
              )
              .join('\n')}
          </ul>
        </section>
        <section>
          <h2>${isEn ? 'Global Gold Markets (Europe, Americas, Asia & Africa)' : 'أسعار الذهب في الأسواق العالمية (أوروبا وأمريكا وآسيا)'}</h2>
          <ul>
            ${globalCountries
              .map(
                (c) =>
                  `<li><a href="${lp(`/gold-prices/${c.slug}`)}">${esc(isEn ? `Gold Price in ${c.nameEn} (${c.currencyCode})` : `سعر الذهب في ${c.nameAr} (${c.currencyCode})`)}</a></li>`
              )
              .join('\n')}
          </ul>
        </section>
        <nav>
          <a href="${lp('/bullion')}">${isEn ? 'Gold Bullion Bars (1g–1kg)' : 'أسعار سبائك الذهب'}</a> |
          <a href="${lp('/gold-prices/compare')}">${isEn ? 'Compare Gold Across Countries' : 'مقارنة أسعار الذهب بين الدول'}</a> |
          <a href="${lp('/gold-prices/history')}">${isEn ? 'Historical Gold Archive' : 'الأرشيف التاريخي للذهب'}</a> |
          <a href="${lp('/tools/gold-making-fee')}">${isEn ? 'Making Fee Calculator' : 'حاسبة المصنعية'}</a>
        </nav>
      </article>
    `;
  } else if (cleanPath === '/bullion') {
    const hasSnap = Boolean(liveMarket && liveMarket.xauUsd > 0);
    const g24Usd = hasSnap ? liveMarket!.xauUsd / TROY_OUNCE_GRAMS : 0;
    const bullionFaqs = getBullionHubFaqs(isEn);
    const weights = [1, 2.5, 5, 10, 20, TROY_OUNCE_GRAMS, 50, 100, 250, 500, 1000];
    mainInner = `
      <article>
        <h1>${esc(h1Summary)}</h1>
        <p>${esc(description)}</p>
        <section>
          <h2>${isEn ? '24K Fine Gold Bullion Bar Reference Prices (999.9)' : 'جدول أسعار سبائك الذهب عيار 24 النقي (999.9) من 1 جرام إلى 1 كجم'}</h2>
          <table>
            <thead><tr><th>${isEn ? 'Bar Weight' : 'وزن السبيكة'}</th><th>${isEn ? 'Raw USD Spot Value' : 'القيمة الخام بالدولار (USD)'}</th></tr></thead>
            <tbody>
              ${weights
                .map((w) => {
                  const label =
                    w === TROY_OUNCE_GRAMS
                      ? isEn
                        ? '1 Troy Ounce (31.1035g)'
                        : 'سبيكة أونصة (31.1035 جرام)'
                      : w === 1000
                      ? isEn
                        ? '1 Kilogram (1000g)'
                        : 'سبيكة 1 كيلوجرام (1000 جرام)'
                      : isEn
                      ? `${w}g 24K Gold Bar`
                      : `سبيكة ذهب ${w} جرام عيار 24`;
                  return `<tr><td>${esc(label)}</td><td>${hasSnap ? `$${(g24Usd * w).toFixed(2)} USD` : 'Live XAU/USD'}</td></tr>`;
                })
                .join('\n')}
            </tbody>
          </table>
          <p><small>${esc(isEn ? TAX_STAMP_DISCLAIMER_EN : TAX_STAMP_DISCLAIMER_AR)}</small></p>
        </section>
        <section>
          <h2>${isEn ? 'Frequently Asked Questions — Gold Bullion' : 'الأسئلة الشائعة حول سبائك الذهب الاستثمارية'}</h2>
          ${bullionFaqs.map((fq) => `<h3>${esc(fq.q)}</h3><p>${esc(fq.a)}</p>`).join('\n')}
        </section>
        <nav>
          <a href="${lp('/gold-pound-price')}">${isEn ? 'Gold Pound Price (8g 21K)' : 'سعر الجنيه الذهب'}</a> |
          <a href="${lp('/raw-gold-vs-jewelry')}">${isEn ? 'Raw Bullion vs Jewelry' : 'الفرق بين الذهب الخام والمشغولات'}</a> |
          <a href="${lp('/tools/bullion-cost')}">${isEn ? 'Bullion Cost Calculator' : 'حاسبة تكلفة السبائك'}</a> |
          <a href="${lp('/gold-prices/egypt')}">${isEn ? 'Egypt Gold Prices' : 'أسعار الذهب في مصر'}</a> |
          <a href="${lp('/gold-prices/saudi-arabia')}">${isEn ? 'Saudi Gold Prices' : 'أسعار الذهب في السعودية'}</a> |
          <a href="${lp('/gold-prices/uae')}">${isEn ? 'UAE Gold Prices' : 'أسعار الذهب في الإمارات'}</a>
        </nav>
      </article>
    `;
  } else if (cleanPath.startsWith('/silver-prices/')) {
    const sSlug = cleanPath.replace('/silver-prices/', '').toLowerCase();
    const sCountry = ALL_COUNTRIES.find((c) => c.slug.toLowerCase() === sSlug);
    if (sCountry) {
      const sName = isEn ? sCountry.nameEn : sCountry.nameAr;
      const hasSilver = Boolean(liveMarket && liveMarket.xagUsd > 0);
      const fx =
        sCountry.currencyCode === 'USD'
          ? 1
          : Number(liveMarket?.fxRates?.[sCountry.currencyCode] || sCountry.defaultExchangeRate || 1);
      const s999Local = hasSilver ? (liveMarket!.xagUsd / TROY_OUNCE_GRAMS) * fx : 0;
      const s925Local = s999Local * 0.925;
      const sFaqs = buildCountryFaqs({
        country: sCountry,
        metalType: 'silver',
        gramPriceLocal: s999Local,
        secondaryGramPriceLocal: s925Local,
        isAr: !isEn,
      });
      mainInner = `
        <article>
          <h1>${esc(h1Summary)}</h1>
          <p>${esc(description)}</p>
          <table>
            <thead><tr><th>${isEn ? 'Silver Grade' : 'عيار الفضة'}</th><th>${isEn ? 'Fineness' : 'النقاء'}</th><th>${isEn ? 'Spot Gram Value' : 'السعر الخام للجرام'}</th></tr></thead>
            <tbody>
              <tr><td>${isEn ? '999 Fine Silver' : 'فضة نقية عيار 999'}</td><td>99.9%</td><td>${hasSilver ? `${s999Local.toFixed(2)} ${sCountry.currencyCode}` : sCountry.currencyCode}</td></tr>
              <tr><td>${isEn ? '958 Britannia Silver' : 'فضة بريتانيا عيار 958'}</td><td>95.8%</td><td>${hasSilver ? `${(s999Local * 0.958).toFixed(2)} ${sCountry.currencyCode}` : sCountry.currencyCode}</td></tr>
              <tr><td>${isEn ? '925 Sterling Silver' : 'فضة إسترليني عيار 925'}</td><td>92.5%</td><td>${hasSilver ? `${s925Local.toFixed(2)} ${sCountry.currencyCode}` : sCountry.currencyCode}</td></tr>
              <tr><td>${isEn ? '900 Coin Silver' : 'فضة عملات عيار 900'}</td><td>90.0%</td><td>${hasSilver ? `${(s999Local * 0.9).toFixed(2)} ${sCountry.currencyCode}` : sCountry.currencyCode}</td></tr>
              <tr><td>${isEn ? '800 Silver' : 'فضة عيار 800'}</td><td>80.0%</td><td>${hasSilver ? `${(s999Local * 0.8).toFixed(2)} ${sCountry.currencyCode}` : sCountry.currencyCode}</td></tr>
            </tbody>
          </table>
          <section>
            <h2>${isEn ? `Silver FAQs — ${sName}` : `الأسئلة الشائعة حول الفضة في ${sName}`}</h2>
            ${sFaqs.map((fq) => `<h3>${esc(fq.q)}</h3><p>${esc(fq.a)}</p>`).join('\n')}
          </section>
          <nav>
            <a href="${lp(`/gold-prices/${sCountry.slug}`)}">${isEn ? `Gold Prices in ${sName}` : `أسعار الذهب في ${sName}`}</a> |
            <a href="${lp('/silver-prices')}">${isEn ? 'Global Silver Hub' : 'أسعار الفضة عالمياً'}</a>
          </nav>
        </article>
      `;
    }
  } else if (cleanPath === '/downloads' || cleanPath === '/download-center' || cleanPath === '/download') {
    const dlFaqs = getDownloadCenterFaqs(isEn);
    mainInner = `
      <article>
        <h1>${esc(h1Summary)}</h1>
        <p>${esc(description)}</p>
        <section>
          <h2>${isEn ? 'Official GoldPulse Live Mobile Applications' : 'تطبيق نبض الذهب مباشر الرسمي للهواتف'}</h2>
          <p>${
            isEn
              ? 'Follow live gold, silver, forex & Bitcoin prices across Egypt and 63 global markets, calculate bullion & making fees, check Zakat nisab, and track your personal Gold Portfolio seamlessly.'
              : 'تابع أسعار الذهب والفضة والفوركس والبيتكوين في مصر و63 دولة لحظة بلحظة، واحسب المصنعية وزكاة الذهب والسبائك، وتابع محفظتك الذهبية الحية مباشرة عبر تطبيق نبض الذهب مباشر الرسمي.'
          }</p>
          <p><a href="https://apps.apple.com/app/gold-pulse-live-gold-price/id6845749095" rel="noopener noreferrer"><strong>${
            isEn
              ? 'Download Gold Pulse Live on the Apple App Store (iPhone & iPad)'
              : 'تحميل تطبيق نبض الذهب مباشر الرسمي للآيفون من Apple App Store'
          }</strong></a> | <a href="https://play.google.com/store/apps/details?id=com.goldpulselive.live" rel="noopener noreferrer"><strong>${
            isEn
              ? 'Get GoldPulse Live on Google Play (com.goldpulselive.live)'
              : 'تحميل تطبيق نبض الذهب مباشر الرسمي للأندرويد من Google Play'
          }</strong></a></p>
        </section>
        <section>
          <h2>${isEn ? 'Core App & Platform Capabilities' : 'أبرز مميزات تطبيق ومنصة نبض الذهب مباشر'}</h2>
          <ul>
            <li>${isEn ? 'Live 24K, 22K, 21K, 18K, 14K, 12K, 9K gold & Gold Pound prices in EGP and 63 currencies' : 'أسعار الذهب مباشر لجميع الأعيرة (24، 22، 21، 18، 14، 12، 9) والجنيه الذهب في مصر و63 دولة'}</li>
            <li>${isEn ? 'Real-time Silver (999, 925, 900, 800), Spot XAU/USD, Spot XAG/USD, Bitcoin & FX rates' : 'أسعار الفضة الفورية (999 و925 و800) والأونصة العالمية XAU/USD وXAG/USD والبيتكوين وأسعار الصرف'}</li>
            <li>${isEn ? '17 Specialized Gold Calculators: Making Fees, Stamp, VAT, Zakat (85g 24K / 2.5%), and Bullion Profit' : '17 حاسبة متخصصة: حاسبة المصنعية والدمغة، حاسبة زكاة الذهب (نصاب 85 جرام عيار 24)، وحاسبة أرباح السبائك'}</li>
            <li>${isEn ? 'Live Personal Gold Portfolio & Egypt Fair Price Gap Monitor' : 'محفظة الذهب الحية ومؤشر الفجوة السعرية في مصر'}</li>
          </ul>
        </section>
        <section>
          <h2>${isEn ? 'Frequently Asked Questions' : 'أسئلة شائعة حول تطبيق نبض الذهب مباشر'}</h2>
          ${dlFaqs
            .map((fq) => `<h3>${esc(fq.q)}</h3><p>${esc(fq.a)}</p>`)
            .join('\n')}
        </section>
        <nav>
          <a href="${lp('/gold-prices/egypt')}">${isEn ? 'Live Egypt Gold Prices' : 'أسعار الذهب اليوم في مصر'}</a> |
          <a href="${lp('/prices')}">${isEn ? 'Gold & Silver Spot Markets' : 'أسعار الذهب والفضة مباشر'}</a> |
          <a href="${lp('/tools')}">${isEn ? 'Gold Calculators' : 'حاسبات الذهب'}</a> |
          <a href="${lp('/portfolio')}">${isEn ? 'Live Gold Portfolio' : 'محفظة الذهب الحية'}</a> |
          <a href="${lp('/technical-analysis')}">${isEn ? 'Live Technical Analysis' : 'التحليل الفني المباشر'}</a>
        </nav>
      </article>
    `;
  } else if (cleanPath.startsWith('/tools/') || cleanPath === '/tools') {
    const tSlug = cleanPath.startsWith('/tools/') ? cleanPath.slice('/tools/'.length).toLowerCase() : '';
    const tool = TOOLS_REGISTRY.find((t) => t.slug.toLowerCase() === tSlug);
    if (tool) {
      const tTitle = isEn ? tool.titleEn : tool.titleAr;
      const tDesc = isEn ? tool.descriptionEn || `${tool.titleEn} — live precious metals and financial calculator on GoldPulse Live.` : tool.descriptionAr;
      const tExp = isEn ? tool.explanationEn || tDesc : tool.explanationAr;
      const tSteps = isEn ? (tool.howToUseEn || ['Select karat or asset', 'Enter weight or amount', 'Review live calculated breakdown']) : tool.howToUseAr;
      const tNotes = isEn ? (tool.notesEn || ['Base quotes reflect live XAU/USD spot parity and live FX feeds.']) : tool.notesAr;
      const tEx = isEn ? (tool.practicalExampleEn || tDesc) : tool.practicalExampleAr;
      mainInner = `
        <article>
          <h1>${esc(tTitle)}</h1>
          <p>${esc(tDesc)}</p>
          <h2>${isEn ? 'Methodology & Guide' : 'شرح آلية الحساب والاستخدام'}</h2>
          <p>${esc(tExp)}</p>
          <ul>${tSteps.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
          <h3>${isEn ? 'Practical Example' : 'مثال عملي'}</h3>
          <p>${esc(tEx)}</p>
          <h3>${isEn ? 'Important Notes' : 'ملاحظات مهمة'}</h3>
          <ul>${tNotes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
          <nav>
            <a href="${lp('/tools')}">${isEn ? 'All Gold Calculators' : 'جميع حاسبات الذهب'}</a> |
            <a href="${lp('/gold-gram-price')}">${isEn ? 'Gold Gram Price' : 'سعر جرام الذهب'}</a> |
            <a href="${lp('/gold-prices/egypt')}">${isEn ? 'Egypt Gold Prices' : 'أسعار الذهب في مصر'}</a>
          </nav>
        </article>
      `;
    } else {
      mainInner = `
        <section>
          <h1>${esc(h1Summary)}</h1>
          <p>${esc(description)}</p>
          <ul>
            ${TOOLS_REGISTRY.map(
              (t) =>
                `<li><a href="${lp(`/tools/${t.slug}`)}"><strong>${esc(isEn ? t.titleEn : t.titleAr)}</strong></a> — ${esc(isEn ? t.descriptionEn || t.titleEn : t.descriptionAr)}</li>`
            ).join('\n')}
          </ul>
        </section>
      `;
    }
  } else {
    const legalSlug = cleanPath.replace(/^\//, '').toLowerCase();
    const legalDoc = DEFAULT_LEGAL_PAGES.find((p) => p.slug === legalSlug);
    if (legalDoc) {
      const bodyMd = isEn ? legalDoc.contentEn : legalDoc.contentAr;
      const bodyMarkup = mdToSafeHtml(bodyMd);
      const faqMarkup =
        legalDoc.slug === 'faq' && Array.isArray(legalDoc.faqItems)
          ? `<section><h2>${isEn ? 'Questions & Answers' : 'الأسئلة الشائعة'}</h2>${legalDoc.faqItems
              .map(
                (fq) =>
                  `<h3>${esc(isEn ? fq.questionEn : fq.questionAr)}</h3><p>${esc(isEn ? fq.answerEn : fq.answerAr)}</p>`
              )
              .join('\n')}</section>`
          : '';
      const helpMarkup =
        legalDoc.slug === 'help-center' && Array.isArray(legalDoc.helpGuideSections)
          ? legalDoc.helpGuideSections
              .map(
                (sec) =>
                  `<section><h2>${esc(isEn ? sec.titleEn : sec.titleAr)}</h2><p>${esc(isEn ? sec.contentEn : sec.contentAr)}</p></section>`
              )
              .join('\n')
          : '';
      mainInner = `
        <article>
          <h1>${esc(isEn ? legalDoc.titleEn : legalDoc.titleAr)}</h1>
          <p>${esc(isEn ? legalDoc.subtitleEn : legalDoc.subtitleAr)}</p>
          ${bodyMarkup}
          ${faqMarkup}
          ${helpMarkup}
        </article>
      `;
    }
  }

  if (!mainInner) {
    const recentArticles = readPublishedCmsArticles(6);
    const popularCountries = ALL_COUNTRIES.slice(0, 12);
    mainInner = `
      <section>
        <h1>${esc(h1Summary)}</h1>
        <p>${esc(description)}</p>
        <h2>${isEn ? 'Live Gold & Silver Markets by Country' : 'أسعار الذهب والفضة في الدول العربية والعالم'}</h2>
        <ul>
          ${popularCountries
            .map(
              (c) =>
                `<li><a href="${lp(`/gold-prices/${c.slug}`)}">${esc(isEn ? `Gold Price in ${c.nameEn} (${c.currencyCode})` : `سعر الذهب اليوم في ${c.nameAr} (${c.currencyCode})`)}</a></li>`
            )
            .join('\n')}
        </ul>
        <h2>${isEn ? 'Live Spot Metals, FX Benchmarks & Gold Archive' : 'الأسعار الفورية وأزواج العملات وأرشيف الذهب'}</h2>
        <ul>
          <li><a href="${lp('/prices')}">${isEn ? 'Global Gold, Silver & FX Live Markets' : 'أسعار الذهب والفضة والعملات العالمية مباشر'}</a></li>
          <li><a href="${lp('/prices/gold-spot')}">${isEn ? 'Live Gold Spot Price (XAU/USD)' : 'سعر أونصة الذهب الفوري (XAU/USD)'}</a></li>
          <li><a href="${lp('/prices/silver-spot')}">${isEn ? 'Live Silver Spot Price (XAG/USD)' : 'سعر أونصة الفضة الفوري (XAG/USD)'}</a></li>
          <li><a href="${lp('/prices/usd-egp')}">${isEn ? 'USD to EGP Exchange Rate & Gold Parity' : 'سعر الدولار مقابل الجنيه المصري (USD/EGP)'}</a></li>
          <li><a href="${lp('/prices/usd-sar')}">${isEn ? 'USD to SAR Exchange Rate' : 'سعر الدولار مقابل الريال السعودي (USD/SAR)'}</a></li>
          <li><a href="${lp('/prices/usd-aed')}">${isEn ? 'USD to AED Exchange Rate' : 'سعر الدولار مقابل الدرهم الإماراتي (USD/AED)'}</a></li>
          <li><a href="${lp('/prices/eurusd')}">${isEn ? 'EUR/USD Live Forex Rate' : 'سعر اليورو مقابل الدولار (EUR/USD)'}</a></li>
          <li><a href="${lp('/prices/gbpusd')}">${isEn ? 'GBP/USD Live Forex Rate' : 'سعر الجنيه الإسترليني مقابل الدولار (GBP/USD)'}</a></li>
          <li><a href="${lp('/gold-prices/history')}">${isEn ? 'Historical Gold Prices Archive' : 'أرشيف وتاريخ أسعار الذهب'}</a></li>
          <li><a href="${lp('/gold-prices/compare')}">${isEn ? 'Multi-Country Gold Price Comparison' : 'مقارنة أسعار الذهب بين الدول'}</a></li>
        </ul>
        <h2>${isEn ? 'Live Technical Analysis, Gold Portfolio & Market Intelligence' : 'التحليل الفني المباشر والمحفظة الذهبية الحية'}</h2>
        <ul>
          <li><a href="${lp('/technical-analysis')}">${isEn ? 'Gold & Metals Live Technical Analysis' : 'التحليل الفني المباشر للذهب والمعادن'}</a></li>
          <li><a href="${lp('/portfolio')}">${isEn ? 'Live Personal Gold Portfolio' : 'محفظة الذهب الحية'}</a></li>
          <li><a href="${lp('/crypto')}">${isEn ? 'Live Bitcoin & Digital Assets Prices' : 'أسعار وتحرك البيتكوين والعملات الرقمية'}</a></li>
          <li><a href="${lp('/calendar')}">${isEn ? 'Economic & Gold Market Calendar' : 'المفكرة الاقتصادية وأجندة سوق الذهب'}</a></li>
          <li><a href="${lp('/stocks')}">${isEn ? 'Global Stocks & Mining Benchmarks' : 'الأسهم العالمية ومؤشرات الأسواق'}</a></li>
          <li><a href="${lp('/library')}">${isEn ? 'GoldPulse Live Encyclopedia & Knowledge Hub' : 'موسوعة نبض الذهب مباشر ومكتبة المعرفة'}</a></li>
        </ul>
        <h2>${isEn ? 'Financial Calculators & Gold Tools' : 'أدوات وحاسبات الذهب والمال'}</h2>
        <ul>
          ${TOOLS_REGISTRY.slice(0, 6)
            .map((t) => `<li><a href="${lp(`/tools/${t.slug}`)}">${esc(isEn ? t.titleEn : t.titleAr)}</a></li>`)
            .join('\n')}
        </ul>
        ${
          recentArticles.length > 0
            ? `<h2>${isEn ? 'Latest Gold News & Market Analysis' : 'أحدث تقارير وأخبار سوق الذهب'}</h2><ul>${recentArticles
                .map((a) => `<li><a href="${lp(`/news/${a.slug}`)}">${esc(isEn ? a.titleEn || a.title : a.title)}</a></li>`)
                .join('\n')}</ul>`
            : ''
        }
        <h2>${isEn ? 'Official GoldPulse Live Apps, Forex, Europe Gold & Knowledge Hub' : 'تطبيق نبض الذهب مباشر والفوركس وأسعار الذهب في أوروبا ومكتبة المقالات'}</h2>
        <ul>
          <li><a href="${lp('/app')}">${isEn ? 'Official GoldPulse Live Mobile Apps' : 'تطبيق نبض الذهب مباشر الرسمي للهواتف'}</a></li>
          <li><a href="${lp('/forex')}">${isEn ? 'Live Forex Rates (USD/EGP, EUR/USD, GBP/USD, SAR, AED, KWD)' : 'أسعار الفوركس وأزواج العملات الحية'}</a></li>
          <li><a href="${lp('/gold-index')}">${isEn ? 'Global & Egypt Live Gold Index' : 'مؤشر الذهب العالمي ومصر'}</a></li>
          <li><a href="${lp('/gold-prices/germany')}">${isEn ? 'Live Gold Price Today in Germany (EUR)' : 'سعر الذهب اليوم في ألمانيا باليورو'}</a></li>
          <li><a href="${lp('/gold-prices/europe')}">${isEn ? 'Live Gold Price Today in Europe (EUR)' : 'سعر الذهب اليوم في أوروبا باليورو'}</a></li>
          <li><a href="${lp('/articles')}">${isEn ? 'Financial Knowledge Hub' : 'مكتبة المقالات المالية الشاملة'}</a></li>
        </ul>
        <section>
          <h2>${isEn ? 'Official GoldPulse Live Mobile Apps & Data Methodology' : 'تطبيق نبض الذهب مباشر الرسمي ومنهجية تسعير الذهب'}</h2>
          <p>${
            isEn
              ? 'Follow live gold, silver, forex & Bitcoin prices across Egypt, Saudi Arabia, UAE and 63 countries, gold bullion weights, Egypt Fair Price Gap, making-fee & Zakat calculators, and your live Gold Portfolio. Reference gram rates derive from live XAU/USD troy ounce spot (31.1034768g) multiplied by local currency FX rates and karat purity before retail making fees.'
              : 'يمكنك متابعة أسعار الذهب والفضة والفوركس والبيتكوين لحظة بلحظة في مصر والسعودية والإمارات و63 دولة عبر موقع وتطبيق نبض الذهب مباشر الرسمي، مع مؤشر الفجوة السعرية، وحاسبات المصنعية وزكاة الذهب (نصاب 85 جرام عيار 24 بنسبة 2.5%)، والمحفظة الذهبية الحية. تعتمد الأسعار المرجعية على أونصة الذهب الفورية XAU/USD وأسعار الصرف الحية مع الفصل عن المصنعية والدمغة.'
          }</p>
          <p><a href="${lp('/downloads')}">${isEn ? 'App & Download Hub' : 'صفحة تفاصيل التطبيق والتحميل'}</a></p>
        </section>
      </section>
    `;
  }

  const ssrFont = isEn
    ? "'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif"
    : "'Cairo',system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif";
  const ssrStyle = `<style>.gp-ssr-shell h1{font-weight:700;line-height:1.3}.gp-ssr-shell h2,.gp-ssr-shell h3{font-weight:600;line-height:1.4}.gp-ssr-shell td:not(:first-child){font-family:'Roboto','Cairo',sans-serif;font-weight:500;font-variant-numeric:tabular-nums}</style>`;
  const bodyHtml = `${ssrStyle}<div class="gp-ssr-shell" dir="${dir}" style="max-width:1280px;margin:0 auto;padding:16px;color:#F5F6F8;background:#050506;font-family:${ssrFont};font-weight:400;line-height:1.72;">${navHtml}<main style="padding:16px 20px;">${mainInner}</main>${footerHtml}</div>`;

  return {
    bodyHtml,
    initPayload: {
      statusCode,
      cleanPath,
      lang,
      eligibleForAds,
      ...(liveMarket && liveMarket.xauUsd > 0 ? { liveMarket } : {}),
      ...(initArticlePayload ? { article: initArticlePayload } : {}),
    },
  };
}
