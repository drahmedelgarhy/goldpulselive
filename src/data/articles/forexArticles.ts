import type { KnowledgeArticle } from './types';

const FOREX_SOURCES = [
  { name: 'Bank for International Settlements (BIS) — Triennial FX Survey', url: 'https://www.bis.org/' },
  { name: 'Federal Reserve Economic Research & Monetary Policy', url: 'https://www.federalreserve.gov/' },
  { name: 'GoldPulse Live Live Forex & Currency Hub', url: 'https://goldpulselive.com/forex' },
];

export const FOREX_KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    slug: 'what-is-forex',
    category: 'forex',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث العملات والفوركس',
    authorRoleEn: 'Foreign Exchange & Macro Research Unit',
    imageUrl: '/assets/goldprice/processed/earth-globe-clean.webp',
    imageAltAr: 'مقدمة شاملة عن سوق الفوركس وتداول العملات الأجنبية',
    imageAltEn: 'Introduction to the global Foreign Exchange (Forex) market',
    titleAr: 'ما هو الفوركس؟ دليل شامل لآلية عمل سوق العملات العالمي',
    titleEn: 'What Is Forex? How the Global Foreign Exchange Market Operates',
    metaTitleAr: 'ما هو الفوركس (Forex)؟ وكيف يعمل سوق العملات العالمي؟ | نبض الذهب مباشر',
    metaTitleEn: 'What Is Forex? Complete Guide to Currency Markets | نبض الذهب مباشر',
    metaDescriptionAr: 'تعرف على سوق الفوركس (Foreign Exchange)، أكبر أسواق العالم سيولة، أوقات جلسات التداول، المشاركين الرئيسيين، وعلاقة العملات بأسعار الذهب.',
    metaDescriptionEn: 'Clear guide explaining what Forex is, how OTC global currency sessions operate 24/5, major market participants, and how FX impacts gold.',
    introAr: 'كلمة فوركس (Forex) هي اختصار لـ Foreign Exchange أي سوق الصرف الأجنبي للعملات. يُعد الفوركس أكبر سوق مالي في العالم من حيث السيولة وحجم التداول اليومي، وهو البنية الأساسية التي تربط التجارة العالمية والبنوك المركزية وتسعير السلع ومن ضمنها الذهب.',
    introEn: 'Forex (Foreign Exchange) is the global decentralized marketplace where national currencies are exchanged. As the world’s largest and most liquid financial market, FX governs international trade, central bank reserves, and commodity parity including gold.',
    sectionsAr: [
      {
        h2: 'لماذا تتحرك أسعار العملات على مدار 24 ساعة؟',
        paragraphs: [
          'لا يملك سوق الفوركس بورصة مركزية واحدة مثل أسواق الأسهم، بل يعمل عبر شبكة بنوك ومؤسسات مالية متصلة إلكترونيًا (OTC) تتناوب فيها أربع جلسات رئيسية: سيدني، طوكيو، لندن، ونيويورك، مما يوفر تداولاً متواصلاً خمسة أيام في الأسبوع.',
          'تتحرك أسعار الصرف استجابةً لفروق أسعار الفائدة، تقارير التضخم والنمو، وتدفقات الاستيراد والتصدير والاستثمار الأجنبي.'
        ],
      },
      {
        h2: 'العلاقة الوثيقة بين الفوركس والذهب',
        paragraphs: [
          'يرتبط تسعير الذهب مباشرة بالفوركس من زاويتين: عالميًا يُسعّر الذهب أساسًا مقابل الدولار (XAU/USD)، ومحليًا يُحوّل إلى الجنيه المصري والريال واليورو بناءً على أسعار صرف USD/EGP وUSD/SAR وEUR/USD.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Four Interlocking Global Trading Sessions',
        paragraphs: [
          'Operating over-the-counter across global banking hubs—Sydney, Tokyo, London, and New York—the Forex market runs continuously 24 hours a day from Monday morning Asia to Friday close in New York.',
          'Exchange rates respond continuously to central bank interest-rate differentials, inflation prints, trade flows, and global capital allocation.'
        ],
      },
      {
        h2: 'How Forex Connects Directly to Gold Pricing',
        paragraphs: [
          'Gold trades internationally as XAU/USD and converts into every domestic currency via live FX rates such as USD/EGP, EUR/USD, and USD/SAR.'
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة أبرز جلسات سوق الفوركس العالمي',
      headers: ['الجلسة', 'التركيز الرئيسي للعملات', 'السيولة النموذجية'],
      rows: [
        ['طوكيو (الآسيوية)', 'USD/JPY وAUD/USD', 'متوسطة وهادئة نسبيًا'],
        ['لندن (الأوروبية)', 'EUR/USD وGBP/USD وUSD/CHF', 'مرتفعة جدًا'],
        ['نيويورك وتداخل لندن', 'جميع الأزواج الرئيسية وXAU/USD', 'أعلى سيولة وحركة يومية'],
      ],
    },
    tableEn: {
      caption: 'Major Global Forex Market Sessions',
      headers: ['Session', 'Primary Active Pairs', 'Typical Liquidity'],
      rows: [
        ['Tokyo (Asia)', 'USD/JPY, AUD/USD', 'Moderate'],
        ['London (Europe)', 'EUR/USD, GBP/USD, USD/CHF', 'High'],
        ['London–NY Overlap', 'All majors + XAU/USD', 'Peak daily liquidity'],
      ],
    },
    faqsAr: [
      { q: 'ما أكبر زوج عملات تداولاً في العالم؟', a: 'زوج اليورو مقابل الدولار الأمريكي EUR/USD يستحوذ على الحصة الأكبر من التداول اليومي عالميًا.' },
      { q: 'هل يعمل سوق الفوركس يومي السبت والأحد؟', a: 'لا؛ تغلق الأسواق المؤسسية الرئيسية في عطلة نهاية الأسبوع وتعود للافتتاح مساء الأحد/صباح الإثنين وفق توقيت آسيا.' },
      { q: 'هل يمكن متابعة أسعار العملات مجانًا؟', a: 'نعم، يوفر قسم الفوركس على GoldPulse Live أسعار الصرف الحية والمحول التفاعلي مجانًا.' },
    ],
    faqsEn: [
      { q: 'Which currency pair has the highest global volume?', a: 'EUR/USD accounts for the largest daily share of global FX turnover according to BIS surveys.' },
      { q: 'Is the institutional Forex market open on weekends?', a: 'No; major interbank FX closes Friday afternoon New York time and reopens Monday morning Wellington/Asia time.' },
      { q: 'Does GoldPulse Live track live FX rates?', a: 'Yes — see /forex for live major and Arab currency pairs alongside gold impact.' },
    ],
    relatedLinks: [
      { labelAr: 'أسعار الفوركس مباشر', labelEn: 'Live Forex Hub', path: '/forex' },
      { labelAr: 'كيف تعمل أزواج العملات؟', labelEn: 'How Currency Pairs Work', path: '/articles/how-currency-pairs-work' },
      { labelAr: 'سعر USD/EGP والذهب بمصر', labelEn: 'USD/EGP Live Rate', path: '/forex/usd-egp' },
    ],
    sources: FOREX_SOURCES,
  },
  {
    slug: 'how-currency-pairs-work',
    category: 'forex',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 5,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث العملات والفوركس',
    authorRoleEn: 'Foreign Exchange & Macro Research Unit',
    imageUrl: '/assets/goldprice/processed/earth-globe-clean.webp',
    imageAltAr: 'شرح عملة الأساس وعملة التسعير في أزواج العملات',
    imageAltEn: 'Base currency vs quote currency mechanics in Forex pairs',
    titleAr: 'كيف تعمل أزواج العملات في الفوركس؟ شرح عملة الأساس والتسعير',
    titleEn: 'How Currency Pairs Work: Base vs. Quote Currency Explained',
    metaTitleAr: 'كيف تعمل أزواج العملات (EUR/USD وUSD/EGP)؟ شرح الأساس والتسعير | نبض الذهب مباشر',
    metaTitleEn: 'How Currency Pairs Work: Base, Quote, Majors & Crosses | نبض الذهب مباشر',
    metaDescriptionAr: 'افهم بوضوح معنى العملة الأساسية وعملة التسعير، لماذا يرتفع الزوج أو يهبط، والفرق بين الأزواج الرئيسية والتقاطعية والناشئة.',
    metaDescriptionEn: 'Learn how base and quote currencies work inside EUR/USD, USD/EGP, and USD/JPY, plus major, minor, and regional pairs.',
    introAr: 'في سوق الفوركس لا يتم تداول عملة واحدة بمفردها، بل تُسعّر كل عملة دائمًا مقارنة بعملة أخرى ضمن زوج مكون من رمزين. إتقان قراءة هذا الزوج يزيل أي التباس عند متابعة ارتفاع الدولار أو هبوط اليورو.',
    introEn: 'Currencies are never valued in isolation; every exchange rate expresses how many units of one currency purchase a single unit of another.',
    sectionsAr: [
      {
        h2: 'العملة الأساسية (Base) وعملة التسعير (Quote)',
        paragraphs: [
          'العملة الموجودة على اليسار هي عملة الأساس وتساوي دائمًا وحدة واحدة (1)، والعملة على اليمين هي عملة التسعير. ففي زوج EUR/USD = 1.0850، يعني ذلك أن 1 يورو يساوي 1.0850 دولار أمريكي. أما في USD/EGP = 49.50، فيعني أن 1 دولار أمريكي يساوي 49.50 جنيهًا مصريًا.'
        ],
      },
      {
        h2: 'تصنيف أزواج العملات الثلاثة',
        paragraphs: [
          'الأزواج الرئيسية (Majors): تشمل الدولار مع العملات السبع الكبرى مثل EUR/USD وGBP/USD وUSD/JPY. الأزواج التقاطعية (Crosses): لا تشمل الدولار مثل EUR/GBP. الأزواج الإقليمية أو الناشئة: مثل USD/EGP وUSD/TRY.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Base vs. Quote Mechanics',
        paragraphs: [
          'The first (left) code is always the Base currency (quantity 1), and the second (right) is the Quote currency. EUR/USD = 1.0850 means 1 EUR buys 1.0850 USD; USD/EGP = 49.50 means 1 USD equals 49.50 EGP.'
        ],
      },
    ],
    tableAr: {
      caption: 'أمثلة حية لقراءة أزواج الفوركس',
      headers: ['الزوج', 'عملة الأساس', 'عملة التسعير', 'ماذا يعني صعود الرقم؟'],
      rows: [
        ['EUR/USD', 'EUR', 'USD', 'قوة اليورو أو ضعف الدولار'],
        ['USD/JPY', 'USD', 'JPY', 'قوة الدولار أو ضعف الين'],
        ['USD/EGP', 'USD', 'EGP', 'زيادة عدد الجنيهات لكل دولار'],
      ],
    },
    tableEn: {
      caption: 'Examples of Currency Pair Interpretation',
      headers: ['Pair', 'Base', 'Quote', 'Rising Rate Means...'],
      rows: [
        ['EUR/USD', 'EUR', 'USD', 'Stronger EUR / Weaker USD'],
        ['USD/JPY', 'USD', 'JPY', 'Stronger USD / Weaker JPY'],
        ['USD/EGP', 'USD', 'EGP', 'More EGP required per 1 USD'],
      ],
    },
    faqsAr: [
      { q: 'هل صعود USD/JPY يعني ضعف الين؟', a: 'نعم؛ يعني أن الدولار الواحد أصبح يشتري ينًا أكثر من ذي قبل.' },
      { q: 'ما هي الأزواج المرتبطة بالخليج ومصر؟', a: 'USD/EGP وUSD/SAR وUSD/AED وUSD/KWD، وكلها متاحة على صفحة /forex.' },
      { q: 'لماذا تشمل معظم التداولات الدولار؟', a: 'لأنه عملة التسوية والاحتياط العالمية الأولى في تسعير السلع والبنوك.' },
    ],
    faqsEn: [
      { q: 'If EUR/USD drops, which currency strengthened?', a: 'The US Dollar (USD) strengthened relative to the Euro.' },
      { q: 'Where can I convert currencies quickly?', a: 'Use the interactive converter on any /forex/:pair page.' },
      { q: 'Do gold spot quotes follow the same notation?', a: 'Yes — XAU/USD shows USD per 1 Troy Ounce of pure gold.' },
    ],
    relatedLinks: [
      { labelAr: 'سعر EUR/USD المباشر', labelEn: 'EUR/USD Live Rate', path: '/forex/eur-usd' },
      { labelAr: 'سعر GBP/USD المباشر', labelEn: 'GBP/USD Live Rate', path: '/forex/gbp-usd' },
      { labelAr: 'ما معنى النقطة (Pip)؟', labelEn: 'What Is a Pip?', path: '/articles/what-is-a-pip-in-forex' },
    ],
    sources: FOREX_SOURCES,
  },
  {
    slug: 'what-is-a-pip-in-forex',
    category: 'forex',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 5,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث العملات والفوركس',
    authorRoleEn: 'Foreign Exchange & Macro Research Unit',
    imageUrl: '/assets/goldprice/academy-calculator-models.webp',
    imageAltAr: 'حساب النقطة Pip في تداول الفوركس والعملات',
    imageAltEn: 'Understanding Pip and Pipette decimal measurement in Forex',
    titleAr: 'ما معنى Pip (النقطة) في الفوركس وكيف تحسب قيمتها؟',
    titleEn: 'What Is a Pip in Forex and How Do You Calculate Pip Value?',
    metaTitleAr: 'ما معنى Pip (النقطة) في الفوركس؟ المعادلة وأمثلة العقود | نبض الذهب مباشر',
    metaTitleEn: 'What Is a Pip in Forex? Formula, Yen Exception & Lot Size | نبض الذهب مباشر',
    metaDescriptionAr: 'شرح واضح لمعنى النقطة (Pip) والبيبيت في الفوركس، واستثناء أزواج الين الياباني، وكيفية حساب القيمة المالية لكل نقطة حسب حجم العقد.',
    metaDescriptionEn: 'Learn what a pip and pipette represent, the 2-decimal JPY exception, and exact pip dollar value across Standard, Mini, and Micro lots.',
    introAr: 'النقطة (Pip - Percentage in Point) هي وحدة القياس القياسية لأصغر تحرك سعري تقليدي في أزواج العملات. فهم قيمة النقطة هو الشرط الأول لضبط حجم الصفقة وتفادي المخاطرة الزائدة.',
    introEn: 'A Pip (Percentage in Point) is the standardized increment used to measure exchange-rate movement. Calculating exact pip dollar value is foundational to position sizing.',
    sectionsAr: [
      {
        h2: 'أين تقع خانة الـ Pip في الأرقام؟',
        paragraphs: [
          'في معظم أزواج العملات المسعرة بأربع أو خمس خانات عشرية (مثل EUR/USD = 1.0845)، تمثل الخانة العشرية الرابعة (0.0001) نقطة واحدة. إذا تحرك السعر من 1.0845 إلى 1.0855 فهذا ارتفاع قدره 10 نقاط. أما الخانة الخامسة (إن وجدت) فتُسمى بيبيت (Pipette = عُشر نقطة).',
          'الاستثناء الأشهر هو أزواج الين الياباني مثل USD/JPY؛ حيث تقع النقطة في الخانة العشرية الثانية (0.01).'
        ],
      },
      {
        h2: 'القيمة التقريبية للنقطة في أزواج تنتهي بـ USD',
        paragraphs: [
          'في اللوت القياسي (1.00 عقد = 100,000 وحدة): النقطة تساوي تقريبًا 10 دولارات. في الميني لوت (0.10 عقد = 10,000 وحدة): النقطة تساوي 1 دولار. في الميكرو لوت (0.01 عقد = 1,000 وحدة): النقطة تساوي 0.10 دولار.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Locating the Pip Decimal Place',
        paragraphs: [
          'For most pairs like EUR/USD (1.0845), 1 pip equals the 4th decimal digit (0.0001), while the 5th digit is a fractional pipette (0.1 pip). For JPY pairs like USD/JPY (154.20), 1 pip sits at the 2nd decimal digit (0.01).'
        ],
      },
    ],
    tableAr: {
      caption: 'قيمة النقطة حسب حجم العقد (أزواج مقوّمة بالدولار)',
      headers: ['نوع العقد (Lot)', 'عدد الوحدات', 'قيمة 1 Pip في EUR/USD'],
      rows: [
        ['عقد قياسي (1.00)', '100,000', '$10.00 تقريبًا'],
        ['عقد ميني (0.10)', '10,000', '$1.00 تقريبًا'],
        ['عقد ميكرو (0.01)', '1,000', '$0.10 تقريبًا'],
      ],
    },
    tableEn: {
      caption: 'Pip Monetary Value by Position Size (USD-Quoted Pairs)',
      headers: ['Lot Type', 'Units', 'Value per 1 Pip'],
      rows: [
        ['Standard (1.00)', '100,000', '~$10.00'],
        ['Mini (0.10)', '10,000', '~$1.00'],
        ['Micro (0.01)', '1,000', '~$0.10'],
      ],
    },
    faqsAr: [
      { q: 'كيف أحسب قيمة النقطة بسهولة؟', a: 'استخدم حاسبة قيمة النقطة وحجم اللوت ضمن أدوات GoldPulse Live على /tools.' },
      { q: 'ما الفرق بين Pip في اليورو دولار وفي الذهب XAU/USD؟', a: 'في الذهب يُقاس التحرك عادة بـ 0.01 أو 0.10 دولار للأونصة (النقطة التقليدية هي تغير 0.10 دولار حيث تساوي 10 دولارات في اللوت القياسي من 100 أونصة).' },
      { q: 'لماذا تهم قيمة النقطة إدارة المخاطر؟', a: 'لأنك تقسم أقصى خسارة مسموحة على عدد نقاط وقف الخسارة لتحديد حجم العقد الصحيح.' },
    ],
    faqsEn: [
      { q: 'Why does USD/JPY use the 2nd decimal place?', a: 'Because 1 Yen is much smaller per unit than 1 Dollar or Euro, so standard FX quotes show 2 decimal places for pips.' },
      { q: 'Does GoldPulse Live provide a pip and lot-size calculator?', a: 'Yes — open /tools for interactive lot-size, pip-value, and risk calculators.' },
      { q: 'Is a pipette equal to 1 pip?', a: 'No — a pipette is one-tenth (0.1) of a standard pip.' },
    ],
    relatedLinks: [
      { labelAr: 'حاسبة حجم اللوت وقيمة النقطة', labelEn: 'Lot & Pip Calculators', path: '/tools' },
      { labelAr: 'ما معنى السبريد Spread؟', labelEn: 'What Is Spread?', path: '/articles/what-is-spread-in-forex' },
      { labelAr: 'إدارة المخاطر ورأس المال', labelEn: 'Risk Management Guide', path: '/articles/risk-management-in-trading' },
    ],
    sources: FOREX_SOURCES,
  },
  {
    slug: 'what-is-spread-in-forex',
    category: 'forex',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 5,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث العملات والفوركس',
    authorRoleEn: 'Foreign Exchange & Macro Research Unit',
    imageUrl: '/assets/goldprice/academy-calculator-models.webp',
    imageAltAr: 'شرح السبريد الفارق بين سعر الشراء وسعر البيع',
    imageAltEn: 'Bid-Ask spread mechanics in Forex trading and bullion desks',
    titleAr: 'ما معنى Spread (السبريد) وكيف يؤثر على صفقات العملات والذهب؟',
    titleEn: 'What Is Spread in Forex? Bid-Ask Costs & Liquidity Effects',
    metaTitleAr: 'ما معنى السبريد (Spread) في الفوركس والذهب؟ الفرق بين Bid وAsk | نبض الذهب مباشر',
    metaTitleEn: 'What Is Spread in Forex? Fixed vs. Variable Bid-Ask Costs | نبض الذهب مباشر',
    metaDescriptionAr: 'تعرّف على مفهوم السبريد (الفارق بين سعر الشراء Ask وسعر البيع Bid)، لماذا يتسع وقت الأخبار، وكيف يؤثر على التداول.',
    metaDescriptionEn: 'Understand Bid vs. Ask spread, why spreads widen during illiquid rollovers or CPI news, and how spread impacts short-term trades.',
    introAr: 'في أي مكتب صرافة أو منصة فوركس أو متجر ذهب توجد دائمًا تسعيرتان متزامنتان: سعر الشراء وسعر البيع. الفارق بينهما هو "السبريد" (Spread)، ويمثل التكلفة الفورية التي تدفعها بمجرد دخول السوق.',
    introEn: 'Every currency desk, broker, and bullion shop quotes two simultaneous prices: a Bid (buyback) and an Ask (offer). The gap between them is the spread—an immediate transaction cost.',
    sectionsAr: [
      {
        h2: 'سعر العرض (Bid) وسعر الطلب (Ask)',
        paragraphs: [
          'السعر الأقل (Bid) هو السعر الذي يشتري به مزود السيولة منك، والسعر الأعلى (Ask) هو السعر الذي تشتري به أنت. إذا كان سعر EUR/USD = 1.0845 / 1.0846 فإن السبريد يساوي 1.0 نقطة (1 Pip).'
        ],
      },
      {
        h2: 'متى يتسع السبريد؟',
        paragraphs: [
          'في فترات السيولة العالية على الأزواج الرئيسية يكون السبريد ضيقًا جدًا؛ لكنه يتسع بوضوح قبيل صدور الأخبار الكبرى (مثل التضخم والفائدة) وعند إغلاق السوق المسائي اليومي مع تراجع عروض مزودي السيولة.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Why Spreads Widen Around News & Rollover',
        paragraphs: [
          'Liquid pairs during London/New York hours exhibit tight spreads, whereas thin rollover hours and major economic announcements temporarily reduce order-book depth and widen the Bid-Ask gap.'
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة أنواع السبريد وتأثير السيولة',
      headers: ['الظرف السوقي', 'السبريد المتوقع', 'الاحتياط المناسب'],
      rows: [
        ['تداخل لندن ونيويورك (EUR/USD)', 'ضيق جدًا (0.2 – 1.2 نقطة)', 'أفضل وقت لتكاليف التنفيذ المنخفضة'],
        ['صدور بيانات التضخم أو الفائدة', 'اتساع مؤقت حاد', 'تجنب الأوامر السوقية المتسرعة لحظة الخبر'],
        ['عملات ناشئة أو قليلة السيولة', 'أوسع بطبيعته', 'مراعاة التكلفة في حساب الهدف'],
      ],
    },
    tableEn: {
      caption: 'Spread Behavior Across Market Regimes',
      headers: ['Market Condition', 'Typical Spread', 'Practical Precaution'],
      rows: [
        ['London–NY Overlap', 'Tightest (0.2–1.2 pips)', 'Optimal execution liquidity'],
        ['CPI / Central Bank Release', 'Temporary spike', 'Avoid slippage-prone market orders'],
        ['Exotic / Illiquid Pairs', 'Naturally wider', 'Adjust target-to-cost ratio'],
      ],
    },
    faqsAr: [
      { q: 'هل للذهب أيضًا سبريد؟', a: 'نعم؛ سواء في تداول XAU/USD أو في الشراء المادي بمحلات الصاغة يوجد فارق بين سعري البيع والشراء.' },
      { q: 'هل السبريد الأقل دائمًا كافٍ للحكم على المزود؟', a: 'لا؛ يجب النظر أيضًا إلى العمولات الإضافية وسرعة التنفيذ والتنظيم الرقابي الرسمي.' },
      { q: 'كيف أحسب تكلفة السبريد بالمال؟', a: 'اضرب عدد نقاط السبريد × قيمة النقطة الواحدة لعقدك.' },
    ],
    faqsEn: [
      { q: 'How do you calculate spread cost in dollars?', a: 'Multiply Spread (in pips) × Pip Value for your lot size.' },
      { q: 'Do physical gold shops have a spread?', a: 'Yes — the difference between retail buy and sell gram rates is a physical spread.' },
      { q: 'Why do high-frequency scalpers care most about spreads?', a: 'When targeting small 8–15 pip moves, a 2-pip spread consumes a significant fraction of gross profit.' },
    ],
    relatedLinks: [
      { labelAr: 'معنى النقطة Pip', labelEn: 'What Is a Pip?', path: '/articles/what-is-a-pip-in-forex' },
      { labelAr: 'أسعار العملات الحية', labelEn: 'Live Forex Matrix', path: '/forex' },
      { labelAr: 'الرافعة المالية والهامش', labelEn: 'Leverage & Margin', path: '/articles/leverage-and-margin-explained' },
    ],
    sources: FOREX_SOURCES,
  },
  {
    slug: 'trading-vs-investing',
    category: 'forex',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث العملات والفوركس',
    authorRoleEn: 'Foreign Exchange & Macro Research Unit',
    imageUrl: '/assets/goldprice/processed/golden-bull-clean.webp',
    imageAltAr: 'مقارنة التداول قصير الأجل والاستثمار طويل الأجل',
    imageAltEn: 'Comparison between active short-term trading and long-term investing',
    titleAr: 'ما الفرق بين التداول والاستثمار؟ أيهما أنسب لك؟',
    titleEn: 'Trading vs. Investing: Time Horizons, Risk & Strategy Differences',
    metaTitleAr: 'ما الفرق بين التداول والاستثمار؟ مقارنة المدة والمخاطر والأرباح | نبض الذهب مباشر',
    metaTitleEn: 'Trading vs. Investing: Core Differences & Choosing Your Path | نبض الذهب مباشر',
    metaDescriptionAr: 'مقارنة واضحة بين التداول اليومي أو المتأرجح والاستثمار طويل الأجل في الذهب والعملات، تشمل الجهد الزمني، الأدوات، وإدارة المخاطر.',
    metaDescriptionEn: 'Clear breakdown comparing active trading and long-term investing in gold, currencies, and digital assets across horizon, cost, and risk.',
    introAr: 'الخلط بين التداول (Trading) والاستثمار (Investing) سبب شائع لاتخاذ قرارات متناقضة، مثل الدخول في سبائك مادية بهدف الربح خلال أسبوع، أو شراء عملة برافعة عالية ثم تركها دون وقف خسارة وكأنها استثمار طويل الأجل!',
    introEn: 'Confusing short-term trading with long-term investing leads to costly mismatches—such as expecting physical bullion to pay quick weekly returns or holding leveraged FX without stop losses.',
    sectionsAr: [
      {
        h2: 'الفوارق الجوهرية الأربعة',
        paragraphs: [
          'الاستثمار يركّز على التراكم خلال سنوات طويلة معتمدًا على القيمة الجوهرية للأصل والتحليل الأساسي والحماية من التضخم، بينما يركز التداول على التقاط موجات سعرية قصيرة أو متوسطة بالاعتماد على البنية الفنية والسيولة ووقف الخسارة الصارم.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Four Structural Differences',
        paragraphs: [
          'Investing prioritizes multi-year compounding and capital preservation using unleveraged assets like physical bullion or diversified portfolios. Trading seeks shorter-term price swings using technical structure, strict stop losses, and active risk caps.'
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة التداول مقابل الاستثمار',
      headers: ['المعيار', 'الاستثمار طويل الأجل', 'التداول النشط'],
      rows: [
        ['الأفق الزمني', 'سنوات (1–10+ سنوات)', 'دقائق إلى أسابيع'],
        ['الرافعة المالية', 'غالبًا 1:1 (بدون رافعة)', 'قد يستخدم هامشًا بمخاطرة عالية'],
        ['التحليل المعتمد', 'التحليل الأساسي والقيمة الكلية', 'التحليل الفني وإدارة السيولة'],
        ['ضغط المتابعة اليومي', 'منخفض جدًا', 'مرتفع ويتطلب انضباطًا يوميًا'],
      ],
    },
    tableEn: {
      caption: 'Trading vs. Investing Breakdown',
      headers: ['Dimension', 'Long-Term Investing', 'Active Trading'],
      rows: [
        ['Time Horizon', 'Years (1–10+ yrs)', 'Minutes to weeks'],
        ['Leverage', 'Unleveraged (1:1)', 'Often margined (higher risk)'],
        ['Primary Method', 'Macro & intrinsic value', 'Price action & technical risk'],
        ['Daily Time Demand', 'Low', 'High'],
      ],
    },
    faqsAr: [
      { q: 'هل يمكن الجمع بين النهجين في محفظتين منفصلتين؟', a: 'نعم، وكثير من المحترفين يخصصون الجزء الأكبر للادخار الطويل الآمن وجزءًا صغيرًا محدد المخاطر للتداول فقط.' },
      { q: 'ما خطورة تحويل صفقة تداول خاسرة إلى "استثمار إجباري"؟', a: 'خطر كبير جدًا لأن التداول بهامش مرتفع قد يؤدي لتصفية الحساب إذا هبط السعر أكثر.' },
      { q: 'أين ينتمي شراء السبائك المادية؟', a: 'ينتمي بوضوح إلى فئة الادخار والاستثمار طويل الأجل.' },
    ],
    faqsEn: [
      { q: 'Why is turning a losing short-term trade into an "investment" dangerous?', a: 'Because leveraged trading positions lack unleveraged safety and can trigger margin liquidation.' },
      { q: 'Where does physical bullion belong?', a: 'Physical 24K bullion bars firmly belong in long-term saving and wealth preservation.' },
      { q: 'Does either approach guarantee profits?', a: 'No financial approach guarantees profits; risk management determines survival.' },
    ],
    relatedLinks: [
      { labelAr: 'إدارة المخاطر ورأس المال', labelEn: 'Risk Management Guide', path: '/articles/risk-management-in-trading' },
      { labelAr: 'كيف تستثمر في الذهب؟', labelEn: 'How to Invest in Gold', path: '/articles/how-to-invest-in-gold' },
      { labelAr: 'أساسيات التحليل الأساسي', labelEn: 'Fundamental Analysis Basics', path: '/articles/fundamental-analysis-basics' },
    ],
    sources: FOREX_SOURCES,
  },
  {
    slug: 'how-to-read-currency-quotes',
    category: 'forex',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 5,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث العملات والفوركس',
    authorRoleEn: 'Foreign Exchange & Macro Research Unit',
    imageUrl: '/assets/goldprice/processed/earth-globe-clean.webp',
    imageAltAr: 'قراءة شاشة أسعار العملات وتغيرات اليوم بدقة',
    imageAltEn: 'Reading currency quote boards, bid/ask prices, and daily percent changes',
    titleAr: 'كيف تقرأ أسعار العملات وأرقام التغيّر اليومي بدقة؟',
    titleEn: 'How to Read Currency Quotes, Bid/Ask Rates & Daily % Changes',
    metaTitleAr: 'كيف تقرأ أسعار العملات ونسبة التغير اليومي في السوق؟ | نبض الذهب مباشر',
    metaTitleEn: 'How to Read Currency Quotes, Spreads & Percentage Moves | نبض الذهب مباشر',
    metaDescriptionAr: 'دليل سريع لقراءة شاشات أسعار العملات مثل USD/EGP وEUR/USD، وفهم أعلى/أدنى يومي (High/Low) ونسبة التغيّر مقارنة بالإغلاق السابق.',
    metaDescriptionEn: 'Learn to read Forex quote boards: Bid/Ask pricing, daily High/Low ranges, previous close comparison, and real-time vs. cached labels.',
    introAr: 'قراءة لوحة أسعار الصرف على المواقع والتطبيقات تتجاوز مجرد الرقم الأخير؛ فالمتابعة الواعية تتحقق من حالة التحديث الفعلي (مباشر أم مرجعي)، النطاق اليومي (High/Low)، ونسبة التغيّر مقارنة بإغلاق اليوم السابق.',
    introEn: 'Reading an FX quote board properly goes beyond the headline number—checking data freshness, Bid/Ask spread, daily High/Low range, and change versus previous close prevents misinterpretation.',
    sectionsAr: [
      {
        h2: 'العناصر الخمسة في أي بطاقة عملة على GoldPulse Live',
        paragraphs: [
          'السعر الفوري الحالي يظهر مع شارة توضح مصدره وزمن آخر تحديث. بجانبه تظهر نسبة التغير المئوية (%) الموجبة أو السالبة قياسًا بإغلاق الجلسة السابقة، ثم قمة اليوم وقاع اليوم لتقدير مدى التقلب اللحظي، قبل احتساب التحويل الفعلي لأي مبلغ أو جرام ذهب.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Five Key Fields on Every GoldPulse Live FX Quote',
        paragraphs: [
          'Each pair card displays current rate, freshness indicator (live vs. cached reference), 24h percentage change against previous close, daily High/Low range, and direct conversion math.'
        ],
      },
    ],
    tableAr: {
      caption: 'قراءة حقول لوحة الصرف',
      headers: ['المؤشر', 'المعنى العملي'],
      rows: [
        ['High / Low', 'أعلى وأدنى مستوى وصله الصرف خلال 24 ساعة'],
        ['Prev Close', 'سعر الإغلاق المرجعي الذي تُقاس عليه نسبة الصعود أو الهبوط'],
        ['Live / Cached', 'يوضح إن كان السعر متصلاً الآن بالمزود أم مرجعًا مخزنًا آخر مرة'],
      ],
    },
    tableEn: {
      caption: 'Anatomy of an FX Quote Card',
      headers: ['Field', 'Meaning'],
      rows: [
        ['High / Low', '24-hour trading range'],
        ['Prev Close', 'Baseline used for daily % change'],
        ['Live / Reference Status', 'Confirms real-time stream vs. last cached quote'],
      ],
    },
    faqsAr: [
      { q: 'كيف أحوّل رقم EUR/USD إلى دولار لكل يورو أو العكس؟', a: 'الرقم المباشر 1.0850 يعني 1 يورو = 1.0850 دولار؛ ولحساب اليورو مقابل 1 دولار تقسم 1 ÷ 1.0850 = 0.9217 يورو.' },
      { q: 'لماذا تتحرك بعض الأزواج 4 خانات عشرية وأخرى خانتين؟', a: 'تتحدد دقة العرض حسب القيمة الاسمية للعملة؛ فالدينار الكويتي واليورو يُقرأان بـ 3–4 خانات، بينما الين الياباني والجنيه المصري بخانتين.' },
      { q: 'أين أختبر تحويل المبالغ فورًا؟', a: 'داخل أي صفحة زوج عملات على /forex/usd-egp أو /forex/eur-usd.' },
    ],
    faqsEn: [
      { q: 'How do I invert a quote like EUR/USD?', a: 'Divide 1 by the EUR/USD rate (1 ÷ 1.0850 ≈ 0.9217 EUR per 1 USD).' },
      { q: 'Why does GoldPulse Live explicitly label Live vs. Reference quotes?', a: 'Transparency — users should always know when a market is actively ticking versus paused on cached fallback.' },
      { q: 'Can I convert directly into gold grams?', a: 'Yes — open /forex/usd-egp or /gold-index.' },
    ],
    relatedLinks: [
      { labelAr: 'لوحة أسعار الفوركس الكاملة', labelEn: 'Full Forex Matrix', path: '/forex' },
      { labelAr: 'سعر USD/KWD في الكويت', labelEn: 'USD/KWD Live Rate', path: '/forex/usd-kwd' },
      { labelAr: 'ما هو الفوركس؟', labelEn: 'What Is Forex?', path: '/articles/what-is-forex' },
    ],
    sources: FOREX_SOURCES,
  },
  {
    slug: 'technical-analysis-basics',
    category: 'forex',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث العملات والفوركس',
    authorRoleEn: 'Foreign Exchange & Macro Research Unit',
    imageUrl: '/assets/goldprice/processed/golden-bull-clean.webp',
    imageAltAr: 'أساسيات التحليل الفني للاتجاهات والنماذج السعرية',
    imageAltEn: 'Core technical analysis principles: trend structure, support, and RSI',
    titleAr: 'أساسيات التحليل الفني للعملات والذهب من الصفر',
    titleEn: 'Technical Analysis Basics: Market Structure, Trends & Momentum',
    metaTitleAr: 'أساسيات التحليل الفني للذهب والفوركس (الترند والدعوم والزخم) | نبض الذهب مباشر',
    metaTitleEn: 'Technical Analysis Basics: Trend, Support/Resistance & RSI | نبض الذهب مباشر',
    metaDescriptionAr: 'تعلّم ركائز التحليل الفني الموثوقة: قراءة هيكل السوق والقمم والقيعان، رسم خطوط الاتجاه، واستخدام مؤشرات الزخم دون تعقيد الشارت.',
    metaDescriptionEn: 'Learn foundational technical analysis without chart clutter: market structure, trendlines, horizontal S/R zones, and momentum confirmation.',
    introAr: 'يقوم التحليل الفني على دراسة حركة السعر التاريخية والحجم لتقدير المناطق الأكثر ترجيحًا لظهور المشترين أو البائعين مستقبلاً. هو أداة احتمالية وتنظيمية للمخاطر، وليس كرة بلورية للتنبؤ اليقيني.',
    introEn: 'Technical analysis evaluates historical price action and volume to map probable supply/demand zones. It is a probabilistic risk-management framework rather than a crystal ball.',
    sectionsAr: [
      {
        h2: 'القواعد الثلاث لبنية الاتجاه (Market Structure)',
        paragraphs: [
          '1. الاتجاه الصاعد: سلسلة من القمم الأعلى والقيعان الأعلى (Higher Highs & Higher Lows).',
          '2. الاتجاه الهابط: قمم أدنى وقيعان أدنى (Lower Highs & Lower Lows).',
          '3. النطاق العرضي (Consolidation): تذبذب بين دعم ومقاومة أفقيين لحين حدوث اختراق مؤكد بالزخم.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Reading Market Structure Before Indicators',
        paragraphs: [
          'Identify whether price is printing Higher Highs/Higher Lows (uptrend), Lower Highs/Lower Lows (downtrend), or horizontal balance. Use momentum oscillators like RSI only as secondary confluence at key structural levels.'
        ],
      },
    ],
    tableAr: {
      caption: 'أدوات التحليل الفني الأساسية ومتى تُستخدم',
      headers: ['الأداة', 'الوظيفة الرئيسية', 'تنبيه مهم'],
      rows: [
        ['هيكل السوق (HH/HL)', 'تحديد الاتجاه السائد بموضوعية', 'لا تفترض تغير الاتجاه قبل كسر قاع/قمة محورية'],
        ['الدعم والمقاومة الأفقية', 'مناطق تمركز الأوامر السابقة', 'مناطق وليست خطوطًا ملليمترية جامدة'],
        ['المتوسط المتحرك وRSI', 'تأكيد الزخم والانحراف (Divergence)', 'لا تعتمد على مؤشر منفرد عكس الترند'],
      ],
    },
    tableEn: {
      caption: 'Core Technical Tools & Role',
      headers: ['Tool', 'Role', 'Discipline Rule'],
      rows: [
        ['Market Structure (HH/HL)', 'Objective trend definition', 'Wait for confirmed structural break'],
        ['Horizontal S/R Zones', 'Supply & demand memory', 'Treat as zones, not single exact digits'],
        ['Moving Averages & RSI', 'Momentum & divergence check', 'Confirm structure; avoid indicator overload'],
      ],
    },
    faqsAr: [
      { q: 'هل ينجح التحليل الفني مع الذهب XAU/USD؟', a: 'نعم، يتميز الذهب بسيولة عالية تجعل مستويات السيولة والدعم والمقاومة واضحة نسبيًا على الإطارات المتوسطة والكبيرة.' },
      { q: 'كم مؤشرًا يكفي على الشارت؟', a: 'شارت نظيف بمناطق الدعم والمقاومة ومؤشر واحد أو اثنين على الأكثر أفضل بكثير من تكديس 8 مؤشرات متعارضة.' },
      { q: 'هل التحليل الفني يغني عن الأخبار؟', a: 'لا؛ الأخبار الاقتصادية الكبرى تحدد المحفز الأساسي بينما يحدد التحليل الفني نقاط التنفيذ وإيقاف الخسارة.' },
    ],
    faqsEn: [
      { q: 'How many indicators belong on a clean chart?', a: 'Usually price structure plus 1–2 complementary tools such as a key moving average or RSI.' },
      { q: 'Can technical analysis replace fundamental news?', a: 'No — fundamentals drive macro trends while technicals structure entries and risk limits.' },
      { q: 'Test chart reading live?', a: 'Visit /technical-analysis or /chart-analyst on GoldPulse Live.' },
    ],
    relatedLinks: [
      { labelAr: 'صفحة التحليل الفني المباشرة', labelEn: 'Technical Analysis Hub', path: '/technical-analysis' },
      { labelAr: 'محلل الشارت الذكي', labelEn: 'AI Chart Analyst', path: '/chart-analyst' },
      { labelAr: 'أساسيات التحليل الأساسي', labelEn: 'Fundamental Analysis Basics', path: '/articles/fundamental-analysis-basics' },
    ],
    sources: FOREX_SOURCES,
  },
  {
    slug: 'fundamental-analysis-basics',
    category: 'forex',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث العملات والفوركس',
    authorRoleEn: 'Foreign Exchange & Macro Research Unit',
    imageUrl: '/assets/goldprice/processed/earth-globe-clean.webp',
    imageAltAr: 'التحليل الأساسي للعملات وقرارات الفائدة والتضخم',
    imageAltEn: 'Fundamental macroeconomic drivers: central banks, CPI inflation, and jobs data',
    titleAr: 'أساسيات التحليل الأساسي: الفائدة والتضخم والبنوك المركزية',
    titleEn: 'Fundamental Analysis Basics: Interest Rates, Inflation & Central Banks',
    metaTitleAr: 'أساسيات التحليل الأساسي في الفوركس والذهب (CPI والفيدرالي) | نبض الذهب مباشر',
    metaTitleEn: 'Fundamental Analysis in Forex: Rates, Inflation & GDP Explained | نبض الذهب مباشر',
    metaDescriptionAr: 'كيف تحرك قرارات الفائدة الأمريكية والأوروبية، مؤشرات التضخم CPI، وبيانات التوظيف NFP أسعار العملات وأوقية الذهب على المدى المتوسط.',
    metaDescriptionEn: 'Understand how central bank interest rates, CPI inflation, GDP, and Non-Farm Payrolls drive multi-week trends in Forex and gold.',
    introAr: 'إذا كان التحليل الفني يجيب عن سؤال "أين ومتى ندخل؟" فإن التحليل الأساسي يجيب عن سؤال "لماذا تتحرك العملة أو الذهب أصلاً؟". فهم مؤشرات الاقتصاد الكلي يمنعك من معاكسة دورة نقدية كاملة تقودها البنوك المركزية.',
    introEn: 'While technical analysis maps entry zones, fundamental analysis explains why currencies and bullion sustain multi-month directional trends driven by monetary policy.',
    sectionsAr: [
      {
        h2: 'قانون الفارق في أسعار الفائدة (Interest Rate Differential)',
        paragraphs: [
          'تتدفق رؤوس الأموال المؤسسية نحو العملات التي تمنح عائدًا حقيقيًا أعلى مع استقرار نسبي. فعندما يرفع الاحتياطي الفيدرالي الفائدة بوتيرة أسرع من البنك المركزي الأوروبي، يتجه EUR/USD غالبًا للضغط الهبوطي.'
        ],
      },
      {
        h2: 'المفكرة الاقتصادية وأبرز 4 بيانات شهرية',
        paragraphs: [
          '1. قرارات أسعار الفائدة وبيانات السياسة النقدية (Fed / ECB / BoE / CBE).',
          '2. مؤشر أسعار المستهلكين (CPI) ومؤشر نفقات الاستهلاك الشخصي (PCE).',
          '3. تقرير الوظائف غير الزراعية الأمريكية (NFP) ومعدل البطالة.',
          '4. الناتج المحلي الإجمالي (GDP) ومؤشرات مديري المشتريات (PMI).'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Rate Differentials & The Four Must-Watch Releases',
        paragraphs: [
          'Capital gravitates toward currencies offering stronger real interest-rate differentials. Focus monthly tracking on Central Bank policy decisions, CPI/PCE inflation, Non-Farm Payrolls, and GDP/PMI releases via our Economic Calendar.'
        ],
      },
    ],
    tableAr: {
      caption: 'الأثر المعتاد للبيانات الاقتصادية القوية (أعلى من المتوقع)',
      headers: ['البيان الاقتصادي', 'التأثير المباشر على العملة المحلية', 'الآلية'],
      rows: [
        ['رفع الفائدة أو نبرة متشددة', 'دعم صعودي للعملة', 'ارتفاع العائد يجذب السيولة'],
        ['تضخم CPI أعلى من التوقعات', 'صعود محتمل للعملة مؤقتًا', 'توقع تشديد أو تثبيت الفائدة لفترة أطول'],
        ['تباطؤ حاد في التوظيف', 'ضغط هبوطي على العملة', 'توقع تيسير نقدي وخفض فائدة قادم'],
      ],
    },
    tableEn: {
      caption: 'Typical Currency Reaction to Stronger-Than-Expected Releases',
      headers: ['Release', 'Initial Currency Bias', 'Transmission Channel'],
      rows: [
        ['Hawkish Rate Hike / Guidance', 'Bullish currency', 'Widens yield advantage'],
        ['Hotter-Than-Expected CPI', 'Bullish currency (if Fed reacts hawkishly)', 'Raises odds of tighter policy'],
        ['Sharp Employment Slowdown', 'Bearish currency', 'Increases odds of earlier rate cuts'],
      ],
    },
    faqsAr: [
      { q: 'أين أتابع مواعيد هذه الأخبار؟', a: 'عبر المفكرة الاقتصادية في GoldPulse Live على /calendar بتوقيتك المحلي.' },
      { q: 'لماذا يهبط السعر أحيانًا رغم صدور خبر "إيجابي"؟', a: 'لأن السوق غالبًا ما يكون قد سعّر التوقع مسبقًا قبل صدور الرقم الرسمي ("اشترِ الشائعة وبع الخبر").' },
      { q: 'كيف يؤثر التشديد النقدي على الذهب؟', a: 'يرفع تكلفة الفرصة البديلة للحيازة فيضغط على XAU/USD مؤقتًا لحين توقف دورة الرفع.' },
    ],
    faqsEn: [
      { q: 'Where can I check upcoming release times?', a: 'Open /calendar for upcoming global macro and central bank events.' },
      { q: 'Why do prices sometimes move opposite to the headline?', a: 'Markets price consensus expectations ahead of time and trade the surprise relative to forecast.' },
      { q: 'How does real inflation differ from headline CPI?', a: 'Core CPI strips volatile food and energy to show persistent underlying price pressure tracked by central banks.' },
    ],
    relatedLinks: [
      { labelAr: 'المفكرة الاقتصادية والأخبار', labelEn: 'Economic Calendar', path: '/calendar' },
      { labelAr: 'كيف تتعامل مع تقلبات العملات؟', labelEn: 'Handling FX Volatility', path: '/articles/handling-currency-volatility' },
      { labelAr: 'العوامل المؤثرة في سعر الذهب', labelEn: 'Gold Price Drivers', path: '/articles/factors-affecting-gold-price' },
    ],
    sources: FOREX_SOURCES,
  },
  {
    slug: 'risk-management-in-trading',
    category: 'forex',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث العملات والفوركس',
    authorRoleEn: 'Foreign Exchange & Macro Research Unit',
    imageUrl: '/assets/goldprice/academy-calculator-models.webp',
    imageAltAr: 'قواعد إدارة المخاطر وحماية رأس المال في الفوركس',
    imageAltEn: 'Position sizing, 1% rule, and stop-loss risk management in trading',
    titleAr: 'إدارة المخاطر في التداول: القواعد الذهبية لحماية رأس المال',
    titleEn: 'Risk Management in Trading: Position Sizing & Capital Preservation',
    metaTitleAr: 'إدارة المخاطر في الفوركس والذهب: قاعدة 1% وحساب اللوت | نبض الذهب مباشر',
    metaTitleEn: 'Risk Management in Trading: The 1% Rule & R:R Ratio | نبض الذهب مباشر',
    metaDescriptionAr: 'كيف تحمي حسابك من الخسائر الكارثية باستخدام قاعدة المخاطرة 1%-2%، معادلة تحديد حجم اللوت، ونسبة العائد إلى المخاطرة.',
    metaDescriptionEn: 'Master capital survival with the 1% per-trade risk cap, exact position-sizing math, stop-loss placement, and asymmetric Reward-to-Risk ratios.',
    introAr: 'حتى الاستراتيجية التي تحقق نسبة نجاح 65% ستخسر في نهاية المطاف سلسلة من الصفقات المتتالية بحكم الاحتمالات. الفرق بين المتداول المستمر والمتداول المنسحب ليس في توقع الغيب، بل في مدى صغر خسائره عندما يكون مخطئًا.',
    introEn: 'Even a strong strategy inevitably encounters losing streaks. Long-term survival depends less on prediction accuracy than on strict position sizing and predefined exit discipline.',
    sectionsAr: [
      {
        h2: 'معادلة تحديد حجم العقد (Position Sizing)',
        paragraphs: [
          'افترض أن رصيد الحساب 2,000 دولار وحد المخاطرة الأقصى 1% (20 دولارًا للصفقة). إذا كان وقف الخسارة المنطقي على الرسم البياني يبعد 40 نقطة: حجم الصفقة المسموح = 20$ ÷ (40 نقطة × قيمة النقطة) = 0.05 عقد (نصف ميني لوت). بهذه الطريقة، حتى لو خسرت 5 صفقات متتالية يظل لديك أكثر من 95% من رأس المال.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Position Sizing Formula Example',
        paragraphs: [
          'On a $2,000 account with a strict 1% risk limit ($20 max loss) and a 40-pip structural stop loss on EUR/USD, Position Size = $20 ÷ (40 pips × $10/pip) = 0.05 lots. Five consecutive losses still leave over 95% of capital intact.'
        ],
      },
    ],
    tableAr: {
      caption: 'رياضيات تراجع رأس المال (Drawdown Recovery Math)',
      headers: ['نسبة خسارة الحساب', 'العائد المطلوب فقط للعودة لنقطة البداية'],
      rows: [
        ['10%', '+11.1%'],
        ['25%', '+33.3%'],
        ['50%', '+100.0%'],
        ['80%', '+400.0%'],
      ],
    },
    tableEn: {
      caption: 'Asymmetry of Drawdown Recovery',
      headers: ['Account Loss', 'Gain Needed Just to Break Even'],
      rows: [
        ['10%', '+11.1%'],
        ['25%', '+33.3%'],
        ['50%', '+100.0%'],
        ['80%', '+400.0%'],
      ],
    },
    faqsAr: [
      { q: 'ما الحد الأقصى للمخاطرة في الصفقة الواحدة؟', a: 'ينصح المحترفون بألا تتجاوز 0.5% إلى 1% (وبحد أقصى صارم 2%) من صافي الرصيد.' },
      { q: 'ما أفضل نسبة عائد إلى مخاطرة (Risk-to-Reward)؟', a: 'على الأقل 1:2 بحيث يغطي ربح صفقة ناجحة خسارتين صغيرتين منضبطتين.' },
      { q: 'هل يجوز تحريك وقف الخسارة لمسافة أبعد عند الخسارة؟', a: 'أبدًا؛ توسيع وقف الخسارة تحت الضغط العاطفي هو السبب الأول لتدمير الحسابات.' },
    ],
    faqsEn: [
      { q: 'Should I ever widen a stop loss on a losing trade?', a: 'Never. Expanding stops under emotional pressure turns controlled losses into account wipeouts.' },
      { q: 'What is a minimum healthy Reward-to-Risk target?', a: 'Typically 2:1 or better so winners comfortably outweigh small disciplined stops.' },
      { q: 'Can I compute drawdown recovery and lot sizing on GoldPulse Live?', a: 'Yes — open /tools for our Risk and Lot Size calculators.' },
    ],
    relatedLinks: [
      { labelAr: 'أدوات وحاسبات إدارة رأس المال', labelEn: 'Risk & Lot Calculators', path: '/tools' },
      { labelAr: 'أخطاء المبتدئين في الفوركس', labelEn: 'Beginner Forex Mistakes', path: '/articles/beginner-forex-mistakes' },
      { labelAr: 'الرافعة المالية والهامش', labelEn: 'Leverage & Margin Explained', path: '/articles/leverage-and-margin-explained' },
    ],
    sources: FOREX_SOURCES,
  },
  {
    slug: 'beginner-forex-mistakes',
    category: 'forex',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 5,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث العملات والفوركس',
    authorRoleEn: 'Foreign Exchange & Macro Research Unit',
    imageUrl: '/assets/goldprice/processed/golden-bull-clean.webp',
    imageAltAr: 'أشهر أخطاء المبتدئين في سوق العملات الفوركس',
    imageAltEn: 'Avoiding common beginner Forex trading mistakes and emotional overtrading',
    titleAr: 'أخطاء المبتدئين في الفوركس وكيف تتجنبها منذ اليوم الأول',
    titleEn: 'Beginner Forex Mistakes (And How to Build Discipline Early)',
    metaTitleAr: 'أخطاء المبتدئين في الفوركس وكيف تتجنب تصفير الحساب | نبض الذهب مباشر',
    metaTitleEn: 'Common Beginner Forex Mistakes & Disciplined Fixes | نبض الذهب مباشر',
    metaDescriptionAr: 'تعرف على أبرز الأخطاء السلوكية والتقنية للمبتدئين: الإفراط في الرافعة المالية، التداول الانتقامي، غياب الخطة، ومطاردة الإشاعات.',
    metaDescriptionEn: 'Avoid top beginner Forex errors: overleveraging, revenge trading after losses, skipping demo testing, and neglecting macro calendars.',
    introAr: 'يدخل معظم المبتدئين سوق العملات بحثًا عن مكاسب سريعة، فيرتكبون أخطاءً متشابهة تكاد تتكرر في كل دورة سوقية. التعرف على هذه الفخاخ مبكرًا يوفر عليك كلفة التجربة المؤلمة.',
    introEn: 'Most newcomers enter currency markets seeking fast profits and fall into the exact same behavioral traps. Recognizing these pitfalls early preserves both capital and objectivity.',
    sectionsAr: [
      {
        h2: 'الأخطاء الستة الأخطر للمبتدئ',
        paragraphs: ['احذر من الوقوع في أي من السلوكيات التالية:'],
        bullets: [
          '1. الدخول بحساب حقيقي بأموال ضرورية للمعيشة قبل التدرب الكافي على حساب تجريبي.',
          '2. التداول بدون وقف خسارة محدد مسبقًا.',
          '3. مضاعفة حجم العقد بعد خسارة ("التداول الانتقامي" لتعويض الخسارة فورًا).',
          '4. فتح 6 صفقات متزامنة مرتبطة بنفس العملة (مثل بيع EUR/USD وGBP/USD وشراء USD/CHF معًا — كلها رهان واحد على قوة الدولار!).',
          '5. تجاهل أخبار الفائدة والتضخم التي تضرب الوقف بانزلاقات حادة.',
          '6. تغيير الاستراتيجية بعد أول 3 صفقات خاسرة بدل مراجعة سجل الصفقات.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Six Critical Rookie Traps',
        paragraphs: ['Avoid these common mistakes when learning Forex:'],
        bullets: [
          'Risking essential living money before validating a process on demo.',
          'Trading without hard predefined stop-loss orders.',
          'Doubling lot sizes after a loss (revenge trading).',
          'Stacking correlated USD pairs simultaneously, multiplying hidden exposure.',
          'Ignoring scheduled Fed/CPI volatility windows.',
          'Jumping systems every few days instead of logging performance.',
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة عقلية المبتدئ مقابل العقلية الاحترافية',
      headers: ['التصرف الاندفاعي', 'النهج المنضبط'],
      rows: [
        ['كم سأربح من هذه الصفقة؟', 'كم أقصى ما قد أخسره إن فشلت الفكرة؟'],
        ['الرافعة الأعلى أفضل', 'الالتزام بحجم لوت محسوب على قاعدة 1%'],
        ['توصيات عشوائية بلا فهم', 'فهم السبب الفني والأساسي وخطة الخروج مسبقًا'],
      ],
    },
    tableEn: {
      caption: 'Rookie Mindset vs. Professional Risk Process',
      headers: ['Impulse Habit', 'Disciplined Standard'],
      rows: [
        ['Asking "How much can I make?"', 'Asking "How much do I risk if wrong?"'],
        ['Maxing out broker leverage', 'Calculating exact lot size from a 1% risk cap'],
        ['Blindly copying random signals', 'Validating structure, catalyst & exit beforehand'],
      ],
    },
    faqsAr: [
      { q: 'ما أفضل أزواج لتعلّم المبتدئ؟', a: 'الأزواج الرئيسية عالية السيولة وواضحة البنية مثل EUR/USD وGBP/USD مع أصغر عقد (0.01).' },
      { q: 'كم مدة التدريب الكافية على الحساب التجريبي؟', a: 'على الأقل 2–3 أشهر بسجل منظم يثبت الانضباط قبل المخاطرة بمال حقيقي فائض عن الحاجة.' },
      { q: 'هل سجل الصفقات (Trading Journal) مهم؟', a: 'نعم؛ مراجعة أخطائك الأسبوعية أسرع طريق لتطوير مستواك.' },
    ],
    faqsEn: [
      { q: 'Which pair is cleanest for practice?', a: 'EUR/USD offers tight spreads, deep liquidity, and clear technical behavior.' },
      { q: 'Why keep a trading journal?', a: 'Logging entry rationale and emotions reveals repeatable strengths and costly blind spots.' },
      { q: 'Are Forex profits ever guaranteed?', a: 'No — Forex carries substantial risk of loss and requires strict risk controls.' },
    ],
    relatedLinks: [
      { labelAr: 'قواعد إدارة المخاطر (قاعدة 1%)', labelEn: 'Risk Management Guide', path: '/articles/risk-management-in-trading' },
      { labelAr: 'فهم الرافعة المالية والهامش', labelEn: 'Leverage & Margin', path: '/articles/leverage-and-margin-explained' },
      { labelAr: 'المفكرة الاقتصادية', labelEn: 'Economic Calendar', path: '/calendar' },
    ],
    sources: FOREX_SOURCES,
  },
  {
    slug: 'leverage-and-margin-explained',
    category: 'forex',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث العملات والفوركس',
    authorRoleEn: 'Foreign Exchange & Macro Research Unit',
    imageUrl: '/assets/goldprice/academy-calculator-models.webp',
    imageAltAr: 'شرح الرافعة المالية والهامش المحجوز ومستوى التصفية',
    imageAltEn: 'Explaining leverage, required margin, free margin, and stop-out risk',
    titleAr: 'معنى الرافعة المالية والهامش في التداول ومخاطرهما الحقيقية',
    titleEn: 'Leverage & Margin Explained: Amplification Power & Liquidation Risk',
    metaTitleAr: 'معنى الرافعة المالية والهامش (Margin & Stop-Out) في الفوركس | نبض الذهب مباشر',
    metaTitleEn: 'Leverage & Margin in Forex: Margin Call & Effective Leverage | نبض الذهب مباشر',
    metaDescriptionAr: 'شرح مبسط بالأرقام للفرق بين الرافعة الممنوحة والرافعة الفعلية، حساب الهامش المحجوز والمتاح، وسبب التحذير الدائم من الإفراط في الرافعة.',
    metaDescriptionEn: 'Clear mathematical explanation of nominal vs. effective leverage, used/free margin, margin calls, and why over-leveraging wipes out accounts.',
    introAr: 'لأن تحركات العملات اليومية عادةً ما تكون بأجزاء صغيرة من المائة (0.4% – 1.2%)، تتيح منصات الفوركس استخدام الرافعة المالية (Leverage). لكنها سلاح ذو حدين تمامًا: تضاعف الأرباح بنفس قدر مضاعفتها الفورية للخسائر.',
    introEn: 'Because daily currency fluctuations average under 1%, Forex brokers provide leverage to control larger notional contracts with smaller collateral. Yet leverage magnifies losses identically to gains.',
    sectionsAr: [
      {
        h2: 'الفرق بين الهامش المحجوز والرافعة الفعلية',
        paragraphs: [
          'الهامش (Margin) هو مبلغ الضمان المحجوز مؤقتًا لفتح الصفقة. إذا كانت رافعة حسابك 1:100 وفتحت عقدًا بقيمة اسمية 10,000 دولار (0.10 لوت)، فالهامش المحجوز = 100 دولار فقط.',
          'لكن الانتباه الأهم هو للرافعة الفعلية = القيمة الاسمية للصفقة ÷ إجمالي رصيد الحساب. إن كان رصيدك 1,000 دولار وفتحت عقد 0.10 فقط، فرافعك الفعلي هو 1:10 وليس 1:100. المخاطرة تأتي من حجم اللوت لا من الرقم المعلن للحساب!'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Nominal Margin vs. True Effective Leverage',
        paragraphs: [
          'Effective Leverage = Total Position Notional Value ÷ Account Equity. Controlling a $10,000 mini-lot on a $1,000 account represents 10:1 true leverage—even if maximum broker capacity reads 100:1. Position size controls risk, not account max-leverage limits.'
        ],
      },
    ],
    tableAr: {
      caption: 'أثر تغيّر السعر بنسبة -2% عند استخدام رافعة فعلية مختلفة',
      headers: ['الرافعة الفعلية', 'تحرك السعر ضدك', 'نسبة الخسارة في رصيد الحساب'],
      rows: [
        ['1:1 (بدون رافعة)', '-2%', '-2%'],
        ['5:1 (منضبطة)', '-2%', '-10%'],
        ['25:1 (خطرة جدًا)', '-2%', '-50%'],
        ['50:1 (مفرطة)', '-2%', '-100% (تصفية كاملة / Stop-Out)'],
      ],
    },
    tableEn: {
      caption: 'Impact of a 2% Adverse Price Move Across Leverage Levels',
      headers: ['Effective Leverage', 'Adverse Move', 'Account Equity Loss'],
      rows: [
        ['1:1 (Unleveraged)', '-2%', '-2%'],
        ['5:1', '-2%', '-10%'],
        ['25:1', '-2%', '-50%'],
        ['50:1', '-2%', '-100% (Stop-out liquidation)'],
      ],
    },
    faqsAr: [
      { q: 'ما هو نداء الهامش (Margin Call)؟', a: 'تحذير يظهر عندما تنخفض نسبة السيولة إلى الهامش المحجوز (Margin Level) دون حد معين نتيجة الخسائر العائمة.' },
      { q: 'ما هي الرافعة المناسبة؟', a: 'تفرض الهيئات الرقابية الأوروبية والبريطانية سقفًا أقصى 1:30 للتجزئة حمايةً للمتداولين، بينما يحافظ المحترفون على رافعة فعلية غالبًا دون 1:5–1:10.' },
      { q: 'هل هناك هامش في شراء السبائك المادية؟', a: 'لا؛ شراء الذهب الفعلي يكون بنسبة 1:1 نقدًا بالكامل ولا يعرّضك للتصفية القسرية.' },
    ],
    faqsEn: [
      { q: 'What is a Margin Call vs. Stop-Out?', a: 'Margin Call warns of low equity buffer; Stop-Out automatically closes losing trades to prevent negative balance.' },
      { q: 'What effective leverage limit do regulators favor?', a: 'Top regulators (FCA, ESMA, ASIC) cap retail FX leverage at 30:1 for major pairs, and disciplined traders typically run under 10:1 effectively.' },
      { q: 'Does physical bullion use margin?', a: 'No — outright physical gold purchases are 1:1 cash-settled with zero forced liquidation.' },
    ],
    relatedLinks: [
      { labelAr: 'إدارة المخاطر وحماية رأس المال', labelEn: 'Risk Management Guide', path: '/articles/risk-management-in-trading' },
      { labelAr: 'ما معنى Pip؟', labelEn: 'What Is a Pip?', path: '/articles/what-is-a-pip-in-forex' },
      { labelAr: 'الفرق بين التداول والاستثمار', labelEn: 'Trading vs Investing', path: '/articles/trading-vs-investing' },
    ],
    sources: FOREX_SOURCES,
  },
  {
    slug: 'handling-currency-volatility',
    category: 'forex',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث العملات والفوركس',
    authorRoleEn: 'Foreign Exchange & Macro Research Unit',
    imageUrl: '/assets/goldprice/processed/earth-globe-clean.webp',
    imageAltAr: 'التعامل العملي مع تقلبات العملات وتحوط المدخرات',
    imageAltEn: 'Managing currency volatility for savers, businesses, and traders',
    titleAr: 'كيف تتعامل مع تقلبات أسعار العملات وتحمي مدخراتك؟',
    titleEn: 'How to Handle Currency Volatility & Protect Purchasing Power',
    metaTitleAr: 'كيف تتعامل مع تقلبات العملات؟ التحوط وتقليل الخسائر | نبض الذهب مباشر',
    metaTitleEn: 'Handling Currency Volatility: Hedging Strategies for Savers & Traders | نبض الذهب مباشر',
    metaDescriptionAr: 'أساليب عملية للتعامل مع فترات التذبذب الحاد في العملات (مثل USD/EGP أو EUR/USD): تنويع الأصول، تقليص حجم المخاطر، وتجنب الشائعات.',
    metaDescriptionEn: 'Practical strategies for navigating sharp FX volatility: asset diversification, sizing down during macro shocks, and verifying live bank/spot quotes.',
    introAr: 'فترات تقلب أسعار الصرف تختبر هدوء كل مستثمر وصاحب مشروع. في هذه الأوقات تتضاعف الفجوات السعرية وتنتشر التوقعات العاطفية؛ والنهج السليم يجمع بين التنويع الذكي وتقليص المخاطر لا مضاعفتها.',
    introEn: 'Periods of elevated exchange-rate volatility amplify spreads, slippage, and emotional noise. Disciplined diversification and smaller position sizing outperform reactionary speculation.',
    sectionsAr: [
      {
        h2: 'تكتيكات عملية للمتداولين والمدخرين وقت التقلبات',
        paragraphs: [
          '1. تقليص حجم الصفقات مع اتساع النطاق اليومي (ATR): عندما يتضاعف التذبذب اليومي للعملة يجب تقليص حجم العقد إلى النصف للحفاظ على ثبات مخاطرة 1%.',
          '2. التحوط بالذهب والأصول متعددة العملات للمدخرين في الأسواق الناشئة لموازنة مخاطر عملة واحدة.',
          '3. الاعتماد على القراءة اللحظية الموثقة للبنوك المركزية والبيانات الفعلية دون مطاردة الشائعات.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Volatility-Adjusted Sizing & Currency Diversification',
        paragraphs: [
          'When average daily range (ATR) doubles, cut position size in half to keep dollar risk constant. For savers in volatile domestic currencies, balancing liquid cash with unleveraged gold or major hard currencies limits single-currency shock.'
        ],
      },
    ],
    tableAr: {
      caption: 'إجراءات التكيّف مع ارتفاع تقلبات العملات',
      headers: ['الفئة', 'الخطوة الوقائية الأولى', 'ما يجب تجنبه'],
      rows: [
        ['المدخرون والأسر', 'الاحتفاظ بنقد طوارئ وتنويع باقي الفائض', 'التحويل المفاجئ بالكامل عند ذروة الذعر'],
        ['متداولو الفوركس', 'تقليص اللوت وتوسيع الوقف وفق ATR', 'الرافعة المرتفعة وقت أخبار الفائدة'],
        ['أصحاب التجارة', 'مراجعة عقود التوريد وتسعير التكلفة دوريًا', 'التأخير الكامل عن تسعير مخاطر الصرف'],
      ],
    },
    tableEn: {
      caption: 'Volatility Action Guide by Profile',
      headers: ['Profile', 'Core Adjustment', 'Avoid'],
      rows: [
        ['Household Savers', 'Keep liquid cash + diversify surplus into bullion', 'All-in panic switches at peaks'],
        ['Active FX Traders', 'Halve lot size as volatility doubles', 'High leverage before NFP/FOMC'],
        ['Importers/Businesses', 'Review FX exposure regularly against live rates', 'Unpriced multi-month FX obligations'],
      ],
    },
    faqsAr: [
      { q: 'ما أداة قياس التقلب الشائعة في التحليل؟', a: 'مؤشر متوسط المدى الحقيقي ATR ومؤشر التقلب VIX ومراقبة النطاق اليومي High-Low.' },
      { q: 'هل يزداد الارتباط بين الذهب والعملات وقت التقلبات؟', a: 'نعم، تتجه السيولة سريعًا بين الدولار والفرنك والذهب مع كل تغير مفاجئ في توقعات البنوك المركزية.' },
      { q: 'كيف أتابع أحدث أسعار العملات والذهب معًا؟', a: 'من الصفحة الرئيسية وأقسام /forex و/gold-index على GoldPulse Live.' },
    ],
    faqsEn: [
      { q: 'Which indicator measures currency volatility directly?', a: 'Average True Range (ATR) measures exact pip movement per candle across timeframes.' },
      { q: 'Should I stop trading completely during extreme macro uncertainty?', a: 'Sitting in cash during chaotic spreads is often a disciplined risk-management decision.' },
      { q: 'Can GoldPulse Live show live EUR/USD and USD/EGP together?', a: 'Yes — both are visible on our homepage Forex section and /forex.' },
    ],
    relatedLinks: [
      { labelAr: 'أسعار الفوركس الآن', labelEn: 'Live Forex Matrix', path: '/forex' },
      { labelAr: 'هل الذهب وسيلة مناسبة للادخار؟', labelEn: 'Is Gold Good for Saving?', path: '/articles/is-gold-good-for-saving' },
      { labelAr: 'سعر الدولار مقابل الجنيه USD/EGP', labelEn: 'USD/EGP Live Page', path: '/forex/usd-egp' },
    ],
    sources: FOREX_SOURCES,
  },
];
