import type { KnowledgeArticle } from './types';

const FX_SOURCES = [
  { name: 'Bank for International Settlements (BIS) — FX Markets', url: 'https://www.bis.org/' },
  { name: 'بوابة أسعار العملات والفوركس — نبض الذهب مباشر', url: 'https://goldpulselive.com/forex' },
];

export const FOREX_KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    slug: 'what-is-forex',
    category: 'forex',
    publishedAt: '2026-12-05',
    updatedAt: '2026-12-14',
    readingTimeMin: 6,
    authorName: 'هيئة تحرير نبض الذهب مباشر',
    authorRoleAr: 'قسم العملات الأجنبية والاقتصاد الكلي',
    authorRoleEn: 'Foreign Exchange & Macro Desk',
    imageUrl: '/assets/goldprice/gold-silver-bullion.png',
    imageAltAr: 'فهم سوق العملات الأجنبية الفوركس وعلاقته بأسعار الذهب',
    imageAltEn: 'Understanding the foreign exchange market and its link to gold prices',
    titleAr: 'سوق العملات الأجنبية (الفوركس) وعلاقته المباشرة بأسعار الذهب في مصر والعالم',
    titleEn: 'Foreign Exchange Markets & How Currency Swings Drive Local Gold Pricing',
    metaTitleAr: 'سوق العملات الأجنبية الفوركس وعلاقته بالذهب | نبض الذهب مباشر',
    metaTitleEn: 'Forex Markets & Their Impact on Gold Prices | GoldPulse Live',
    metaDescriptionAr: 'مقدمة واضحة تشرح آلية عمل سوق العملات العالمي، أوقات الجلسات الكبرى، وكيف ينعكس تحرك الدولار واليورو مباشرة على تسعير الذهب محلياً.',
    metaDescriptionEn: 'Clear overview of global foreign exchange sessions, major currency pairs, and why USD movements steer both XAU/USD and local bullion rates.',
    introAr: 'يمثل سوق الصرف الأجنبي (الفوركس) أكبر سوق مالي من حيث السيولة اليومية على مستوى العالم، وهو ليس مجرد ساحة لتداول أزواج العملات فحسب، بل المحرك الخفي الذي يحدد تكلفة استيراد السلع وسعر جرام الذهب في كل دولة عربية.',
    introEn: 'Foreign exchange is the deepest financial market on earth—and beyond currency trading, FX pricing directly determines imported commodity costs and local gold gram rates in every country.',
    sectionsAr: [
      {
        h2: 'لماذا يتابع مستثمر الذهب شاشة العملات يومياً؟',
        paragraphs: [
          'تُسعّر أونصة الذهب عالمياً بالدولار الأمريكي (XAU/USD)، وبالتالي فإن أي هبوط واسع للدولار أمام اليورو والإسترليني والين يجعل الذهب أرخص للمشترين بعملات أخرى ويرفع الطلب العالمي عليه. وعلى المستوى المحلي، يتحول سعر الدولار أمام الجنيه أو الريال أو الدرهم إلى عامل ضرب مباشر داخل معادلة جرام الذهب.',
        ],
      },
      {
        h2: 'جلسات السيولة الكبرى على مدار 24 ساعة',
        paragraphs: [
          'تبدأ الحركة اليومية من آسيا (طوكيو وسنغافورة)، ثم تتسارع مع افتتاح بورصة لندن، وتبلغ ذروة التقلب والسيولة خلال الساعات المشتركة بين لندن ونيويورك حيث تصدر أهم البيانات الاقتصادية الأمريكية وتُنفّذ كبرى أوامر تسعير المعادن النفيسة.',
        ],
        bullets: [
          'أزواج العملات المرتبطة بالدولار مثل EUR/USD وGBP/USD تحدد اتجاه مؤشر الدولار DXY.',
          'العملات الخليجية المرتبطة بالدولار (الريال والدرهم) تجعل أسعار الذهب في السعودية والإمارات مرآة مباشرة للأونصة العالمية.',
        ],
      },
      {
        h2: 'الوعي بمخاطر الرافعة المالية وتقلبات الأخبار',
        paragraphs: [
          'رغم أهمية متابعة أسعار الصرف للتخطيط المالي والادخار، فإن التداول بالرافعة المالية المرتفعة في أسواق العملات ينطوي على مخاطر مرتفعة لخسارة رأس المال، وتقتصر تغطية نبض الذهب مباشر على البيانات المعلوماتية والرسوم التفاعلية المحايدة.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Why Every Gold Tracker Monitors Live Currency Pairs',
        paragraphs: [
          'Global gold is quoted in US dollars (XAU/USD). Broad dollar weakness makes bullion more affordable for non-US buyers, while local USD exchange rates directly scale domestic gram rates in Egypt, Europe, and emerging markets.',
        ],
      },
      {
        h2: 'Global 24-Hour Liquidity Windows',
        paragraphs: [
          'Currency liquidity rotates from Tokyo to London before peaking during the London–New York overlap when major US macro data hits markets and bullion fixings settle.',
        ],
        bullets: [
          'Major pairs such as EUR/USD and USD/JPY steer the US Dollar Index (DXY).',
          'Pegged Gulf currencies (SAR and AED) keep Saudi and UAE gold prices tightly linked to global spot XAU/USD.',
        ],
      },
      {
        h2: 'Managing Macro Volatility & Leverage Risk',
        paragraphs: [
          'Leveraged currency trading carries substantial risk of capital loss during economic releases. GoldPulse Live publishes currency feeds strictly for transparent market monitoring and educational reference.',
        ],
      },
    ],
    tableAr: {
      caption: 'أهم أزواج العملات المؤثرة على متابع الذهب العربي',
      headers: ['الزوج', 'الدور السوقي', 'الأثر على الذهب'],
      rows: [
        ['USD/EGP', 'سعر الدولار مقابل الجنيه المصري', 'يضرب مباشرة في معادلة سعر الجرام بمصر'],
        ['EUR/USD', 'أكبر مكون في مؤشر الدولار DXY', 'صعود اليورو غالباً يدعم ارتفاع الأونصة'],
        ['USD/SAR & USD/AED', 'عملات خليجية مرتبطة بالدولار', 'استقرار الصرف يعكس حركة XAU/USD بدقة'],
      ],
    },
    tableEn: {
      caption: 'Core Currency Pairs Monitored by Gold Investors',
      headers: ['Pair', 'Market Role', 'Gold Pricing Link'],
      rows: [
        ['USD/EGP', 'US Dollar vs Egyptian Pound', 'Direct multiplier in Egypt gram formula'],
        ['EUR/USD', 'Largest weight in US Dollar Index', 'Euro strength often supports XAU/USD'],
        ['USD/SAR & USD/AED', 'Dollar-pegged Gulf currencies', 'Keeps Gulf bullion closely aligned with spot'],
      ],
    },
    faqsAr: [
      { q: 'هل تغلق أسواق العملات والذهب في عطلة نهاية الأسبوع؟', a: 'نعم؛ تتوقف التداولات الفورية العالمية للذهب والفوركس مساء الجمعة وتستأنف مساء الأحد بتوقيت القاهرة.' },
    ],
    faqsEn: [
      { q: 'Do global FX and gold spot markets close on weekends?', a: 'Yes—interbank spot FX and gold markets close Friday evening and reopen Sunday evening.' },
    ],
    relatedLinks: [
      { labelAr: 'أسعار العملات والفوركس المباشرة', labelEn: 'Live Forex Matrix', path: '/forex' },
      { labelAr: 'سعر الدولار اليوم في مصر', labelEn: 'Live USD/EGP Rate', path: '/prices/usd-egp' },
    ],
    sources: FX_SOURCES,
  },
  {
    slug: 'how-currency-pairs-work',
    category: 'forex',
    publishedAt: '2026-12-06',
    updatedAt: '2026-12-14',
    readingTimeMin: 5,
    authorName: 'هيئة تحرير نبض الذهب مباشر',
    authorRoleAr: 'قسم العملات الأجنبية والاقتصاد الكلي',
    authorRoleEn: 'Foreign Exchange & Macro Desk',
    imageUrl: '/assets/goldprice/gold-silver-bullion.png',
    imageAltAr: 'شرح قراءة أزواج العملات والفرق بين سعر الشراء والبيع',
    imageAltEn: 'Reading currency pairs, base vs quote currency, and bid-ask spreads',
    titleAr: 'كيف تقرأ أزواج العملات وسعر الشراء والبيع (السبريد) بدقة؟',
    titleEn: 'Reading Currency Pairs, Base vs Quote Rates & Bid-Ask Spreads',
    metaTitleAr: 'كيف تقرأ أزواج العملات وسعر البيع والشراء؟ | نبض الذهب مباشر',
    metaTitleEn: 'How Currency Pairs & Bid-Ask Spreads Work | GoldPulse Live',
    metaDescriptionAr: 'دليل سريع ومبسط لفهم العملة الأساسية وعملة التسعير، معنى النقطة (Pip)، وأسباب اتساع الفارق بين سعر الشراء والبيع وقت الأخبار.',
    metaDescriptionEn: 'Concise explanation of base vs quote currencies, pip measurement, and why bid-ask spreads expand during major economic announcements.',
    introAr: 'عندما تشاهد على شاشة نبض الذهب مباشر زوجاً مثل EUR/USD أو USD/EGP، فإنك تقرأ علاقة نسبية بين عملتين في نفس اللحظة. استيعاب هيكل الزوج والفارق بين سعر الشراء وسعر البيع يساعدك في تحويل أموالك ومقارنة الأسعار عبر الدول دون أخطاء.',
    introEn: 'Every currency quote such as EUR/USD or USD/EGP expresses the exact value of one unit of the base currency in terms of the quote currency. Mastering bid/ask spreads helps travelers, savers, and analysts interpret live conversion tables accurately.',
    sectionsAr: [
      {
        h2: 'العملة الأساسية (Base) وعملة التسعير (Quote)',
        paragraphs: [
          'العملة الأولى على اليسار هي العملة الأساسية التي نُقوّم وحدة واحدة منها، أما العملة الثانية على اليمين فهي عملة التسعير. فإذا أشار زوج USD/EGP إلى 50.00، فهذا يعني أن دولاراً أمريكياً واحداً يساوي 50 جنيهاً مصرياً.',
        ],
      },
      {
        h2: 'لماذا يوجد دائماً سعران: شراء (Bid) وبيع (Ask)؟',
        paragraphs: [
          'يمثل الفارق بين السعرين هامش السيولة (Spread) لدى البنوك ومزودي الأسعار. يضيق هذا الفارق جداً في الأزواج الرئيسية وقت ذروة التداول الأوروبي والأمريكي، ويتسع مؤقتاً قبيل قرارات البنوك المركزية أو في الساعات الهادئة ليلاً.',
        ],
      },
      {
        h2: 'ربط أسعار الصرف بمحول العملات والذهب',
        paragraphs: [
          'تتيح لك حاسبة التحويل في نبض الذهب مباشر اختبار أي مبلغ بعملات مصر والسعودية والإمارات وأوروبا وأمريكا ومقارنته فوراً بقيمته المكافئة بالذهب عيار 24 أو 21.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Base Currency vs Quote Currency',
        paragraphs: [
          'The first ticker on the left is the base currency (1 unit), while the second ticker shows how many units of the quote currency are needed to buy it.',
        ],
      },
      {
        h2: 'Understanding Bid-Ask Spreads',
        paragraphs: [
          'The spread between bid and ask reflects market liquidity. Major pairs stay razor-tight during peak London–New York hours and widen temporarily around major news announcements.',
        ],
      },
      {
        h2: 'Applying FX Quotes to Multi-Country Gold Comparisons',
        paragraphs: [
          'Use GoldPulse Live’s currency converter to translate EGP, SAR, AED, EUR, and USD amounts directly into real-time gold gram equivalents.',
        ],
      },
    ],
    tableAr: {
      caption: 'توضيح عملي لقراءة أزواج العملات',
      headers: ['المصطلح', 'المعنى العملي', 'مثال تطبيقي'],
      rows: [
        ['العملة الأساسية', 'الوحدة المقاسة (يسار الزوج)', 'الدولار في USD/EGP'],
        ['عملة التسعير', 'السعر المدفوع (يمين الزوج)', 'الجنيه في USD/EGP'],
        ['السبريد (Spread)', 'الفرق بين سعر البيع والشراء', 'يتسع وقت الأخبار القوية'],
      ],
    },
    tableEn: {
      caption: 'Quick Reference for Currency Quote Mechanics',
      headers: ['Term', 'Meaning', 'Example'],
      rows: [
        ['Base Currency', 'Single unit being priced (left)', 'USD in USD/EGP'],
        ['Quote Currency', 'Counter currency paid (right)', 'EGP in USD/EGP'],
        ['Bid-Ask Spread', 'Gap between buy and sell quote', 'Tightest during peak liquidity'],
      ],
    },
    faqsAr: [
      { q: 'ما سبب اختلاف سعر الصرف على الشاشة عن سعر الصرافة المحلي؟', a: 'تعرض الشاشات المالية السعر المرجعي بين البنوك (Interbank)، بينما تضيف شركات الصرافة والبنوك هامشاً تشغيلياً صغيراً عند التحويل النقدي.' },
    ],
    faqsEn: [
      { q: 'Why do live online FX quotes differ slightly from retail exchange kiosks?', a: 'Live feeds show institutional interbank midpoint rates, whereas physical exchange counters include a retail cash-handling spread.' },
    ],
    relatedLinks: [
      { labelAr: 'محول العملات والذهب الشامل', labelEn: 'Currency & Gold Converter', path: '/tools/currency-converter' },
      { labelAr: 'شاشة الفوركس المباشرة', labelEn: 'Live Forex Rates', path: '/forex' },
    ],
    sources: FX_SOURCES,
  },
];
