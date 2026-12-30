import type { KnowledgeArticle } from './types';

const CRYPTO_SOURCES = [
  { name: 'Bitcoin Whitepaper — Peer-to-Peer Electronic Cash System', url: 'https://bitcoin.org/bitcoin.pdf' },
  { name: 'قسم البيتكوين والعملات الرقمية — نبض الذهب مباشر', url: 'https://goldpulselive.com/cryptocurrencies' },
];

export const CRYPTO_KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    slug: 'what-is-bitcoin',
    category: 'crypto',
    publishedAt: '2026-12-06',
    updatedAt: '2026-12-14',
    readingTimeMin: 6,
    authorName: 'هيئة تحرير نبض الذهب مباشر',
    authorRoleAr: 'قسم الأصول الرقمية والبيتكوين',
    authorRoleEn: 'Digital Assets & Bitcoin Desk',
    imageUrl: '/assets/goldprice/gold-silver-bullion.png',
    imageAltAr: 'مقارنة البيتكوين بالذهب ودوره كأصل رقمي متداول على مدار الساعة',
    imageAltEn: 'Comparing Bitcoin and gold as global liquidity-sensitive assets',
    titleAr: 'البيتكوين مقابل الذهب: لماذا يُلقّب بالذهب الرقمي وما أوجه الاختلاف الحقيقية؟',
    titleEn: 'Bitcoin vs Physical Gold: Scarcity, Volatility & Portfolio Role Compared',
    metaTitleAr: 'البيتكوين مقابل الذهب | أوجه التشابه والاختلاف والمخاطر | نبض الذهب مباشر',
    metaTitleEn: 'Bitcoin vs Gold: Comparing Volatility, Supply Cap & Liquidity | GoldPulse Live',
    metaDescriptionAr: 'قراءة موضوعية تقارن بين البيتكوين (BTC) والذهب المادي من حيث المعروض المحدود، سرعة التقلب اليومي، أوقات التداول، ومخاطر الحفظ والسيولة.',
    metaDescriptionEn: 'Objective analysis comparing Bitcoin’s 21M supply cap and 24/7 market volatility against physical gold’s multi-century defensive track record.',
    introAr: 'اعتاد المستثمرون متابعة سعر البيتكوين جنباً إلى جنب مع أونصة الذهب عالمياً؛ فكلاهما يتمتع بندرة في المعروض ولا يخضع للطباعة غير المحدودة من بنك مركزي واحد. ومع ذلك فإن الفارق بينهما في درجة التقلب السعري والتاريخ الاستثماري جوهري للغاية ويجب فهمه بدقة قبل المقارنة.',
    introEn: 'Investors increasingly watch Bitcoin right next to spot gold because both assets derive appeal from verifiable scarcity outside any single central bank. Yet their historical volatility profiles, market maturity, and risk characteristics remain worlds apart.',
    sectionsAr: [
      {
        h2: 'الندرة الرقمية (21 مليون وحدة) مقابل الندرة الجيولوجية',
        paragraphs: [
          'يعتمد بروتوكول البيتكوين على سقف برمجي ثابت قدره 21 مليون عملة فقط تتباطأ وتيرة إصدارها كل أربع سنوات عبر آلية التنصيف (Halving)، بينما يعتمد الذهب على صعوبة التعدين الجيولوجي وتاريخ يتجاوز آلاف السنين كمخزن قيمة ملموس ومعتمد لدى البنوك المركزية حول العالم.',
        ],
      },
      {
        h2: 'فارق التقلب السعري وساعات التداول',
        paragraphs: [
          'يتداول البيتكوين دون توقف 24 ساعة يومياً طوال أيام الأسبوع بما فيها العطلات الرسمية، وتشهد حركته تذبذبات حادة قد تتجاوز 5% إلى 10% في جلسة واحدة؛ في حين يتميز الذهب بحركة أكثر هدوءاً واتزاناً وتوقف منظم في عطلة نهاية الأسبوع.',
        ],
        bullets: [
          'الذهب أصل دفاعي تقليدي أقل تقلباً وأعلى قبولاً في حالات الطوارئ المصرفية.',
          'البيتكوين أصل عالي المخاطرة والتقلب يتأثر بسرعة بسيولة الأسواق العالمية وأسهم التكنولوجيا.',
        ],
      },
      {
        h2: 'متابعة البيتكوين والذهب معاً على شاشة واحدة',
        paragraphs: [
          'في الصفحة الرئيسية لمنصة نبض الذهب مباشر، يمكنك التبديل الفوري على الشارت التفاعلي بين XAU/USD وXAG/USD وBTC/USD لمراقبة حركة السيولة العالمية في الوقت الحقيقي.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Programmatic Scarcity (21M Cap) vs Geological Scarcity',
        paragraphs: [
          'Bitcoin enforces a hardcoded 21-million coin ceiling with quadrennial supply halvings, whereas gold relies on physical mining scarcity and millennia of sovereign central-bank trust.',
        ],
      },
      {
        h2: 'Volatility & 24/7 Market Structure',
        paragraphs: [
          'Bitcoin trades non-stop 365 days a year and regularly sees multi-percent single-session swings, whereas gold exhibits far lower drawdowns and acts as a seasoned defensive ballast.',
        ],
        bullets: [
          'Physical gold provides lower volatility and tangible offline ownership.',
          'Bitcoin tracks global risk liquidity closely and demands strict risk sizing.',
        ],
      },
      {
        h2: 'Tracking Both Assets Side by Side',
        paragraphs: [
          'Switch seamlessly between XAU/USD, XAG/USD, and BTC/USD inside GoldPulse Live’s interactive chart to compare real-time capital flows.',
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة موضوعية بين الذهب المادي والبيتكوين',
      headers: ['المعيار', 'الذهب المادي (XAU)', 'البيتكوين (BTC)'],
      rows: [
        ['طبيعة الأصل', 'معدن نفيس ملموس', 'أصل رقمي لا مركزي'],
        ['درجة التقلب', 'منخفضة إلى متوسطة', 'مرتفعة جداً'],
        ['ساعات التداول', '5 أيام بالأسبوع عالمياً', '24/7 بدون توقف'],
        ['تبنّي البنوك المركزية', 'احتياطي رسمي عالمي رئيسي', 'أصل رقمي حديث التنظيم'],
      ],
    },
    tableEn: {
      caption: 'Objective Comparison: Physical Gold vs Bitcoin',
      headers: ['Attribute', 'Physical Gold (XAU)', 'Bitcoin (BTC)'],
      rows: [
        ['Asset Form', 'Tangible precious metal', 'Decentralized digital asset'],
        ['Volatility Profile', 'Low to moderate', 'High'],
        ['Market Hours', 'Global 24/5 trading', 'Continuous 24/7'],
        ['Central-Bank Role', 'Core official reserve asset', 'Emerging digital instrument'],
      ],
    },
    faqsAr: [
      { q: 'هل يحل البيتكوين محل الذهب في حفظ مدخرات الأسرة؟', a: 'يفضّل معظم الخبراء عدم استبدال الملاذ الآمن منخفض التقلب كالذهب بأصل مرتفع التذبذب، بل فهم طبيعة ومخاطر كل منهما بشكل مستقل.' },
    ],
    faqsEn: [
      { q: 'Does Bitcoin replace physical gold as a defensive hedge?', a: 'Because Bitcoin experiences far deeper drawdowns than bullion, institutional analysts view them as distinct risk buckets rather than direct substitutes.' },
    ],
    relatedLinks: [
      { labelAr: 'أسعار وتحرك البيتكوين المباشر', labelEn: 'Live Bitcoin & Crypto Hub', path: '/cryptocurrencies' },
      { labelAr: 'سعر الذهب العالمي الآن', labelEn: 'Live Global Gold Price', path: '/gold-ounce-price' },
    ],
    sources: CRYPTO_SOURCES,
  },
  {
    slug: 'volatility-and-liquidity-in-crypto',
    category: 'crypto',
    publishedAt: '2026-12-07',
    updatedAt: '2026-12-14',
    readingTimeMin: 5,
    authorName: 'هيئة تحرير نبض الذهب مباشر',
    authorRoleAr: 'قسم الأصول الرقمية والبيتكوين',
    authorRoleEn: 'Digital Assets & Bitcoin Desk',
    imageUrl: '/assets/goldprice/gold-silver-bullion.png',
    imageAltAr: 'فهم السيولة والتقلب السعري في أسواق البيتكوين والأصول الرقمية',
    imageAltEn: 'Understanding liquidity depth and volatility cycles in digital assets',
    titleAr: 'فهم التقلب السعري والسيولة في سوق البيتكوين: كيف تقرأ الشموع والاتجاه بأمان؟',
    titleEn: 'Bitcoin Volatility & Market Liquidity: Reading 24/7 Price Action Responsibly',
    metaTitleAr: 'فهم التقلب والسيولة في سوق البيتكوين | نبض الذهب مباشر',
    metaTitleEn: 'Bitcoin Volatility & Liquidity Cycles Explained | GoldPulse Live',
    metaDescriptionAr: 'شرح عملي لطبيعة التقلبات اليومية في أسعار البيتكوين، دور أحجام التداول والسيولة، ولماذا تزداد التذبذبات خلال عطلة نهاية الأسبوع.',
    metaDescriptionEn: 'Practical breakdown of Bitcoin intraday swings, order-book depth, weekend liquidity thinning, and prudent risk management.',
    introAr: 'يمتاز سوق البيتكوين بحركة سريعة قد تدهش المتابع القادم من سوق الذهب أو العملات؛ وفهم العلاقة بين عمق السيولة وتوقيت الجلسات يفسر لك لماذا تحدث القفزات أو التراجعات المفاجئة في ساعات محددة.',
    introEn: 'Visitors accustomed to gold pricing are often surprised by how rapidly Bitcoin reprices. Understanding order-book depth and session liquidity reveals why abrupt spikes frequently cluster in thin trading hours.',
    sectionsAr: [
      {
        h2: 'لماذا تشتد تقلبات البيتكوين في عطلة نهاية الأسبوع؟',
        paragraphs: [
          'تتراجع مشاركة الصناديق والمؤسسات التقليدية يومي السبت والأحد، مما يقلل عمق دفاتر الأوامر ويجعل الصفقات المتوسطة قادرة على تحريك السعر بنسبة أكبر مقارنة بجلسات منتصف الأسبوع.',
        ],
      },
      {
        h2: 'قراءة الاتجاه عبر الإطارات الزمنية الأكبر',
        paragraphs: [
          'مراقبة الشموع اليومية والأسبوعية على الشارت التفاعلي تمنح صورة أوضح بكثير من تتبع تقلبات الدقائق الخمس التي تمتلئ بالضوضاء السعرية المؤقتة.',
        ],
      },
      {
        h2: 'أولوية الحماية والأمان المعلوماتي',
        paragraphs: [
          'سواء كنت تتابع الأسعار للمعرفة أو التخطيط المالي، احرص دائماً على التحقق من المصادر الموثوقة وتفعيل المصادقة الثنائية وتجنب الانسياق وراء الشائعات والوعود الوهمية بالربح السريع.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Why Weekend Moves Often Look Sharper',
        paragraphs: [
          'Institutional market makers step back on Saturdays and Sundays, thinning order-book depth and amplifying price reactions to moderate order flow.',
        ],
      },
      {
        h2: 'Filtering Noise With Higher Timeframes',
        paragraphs: [
          'Reviewing 4H and Daily candles inside an interactive chart provides far cleaner structural context than chasing five-minute fluctuations.',
        ],
      },
      {
        h2: 'Digital Hygiene & Objective Tracking',
        paragraphs: [
          'Rely on verified market data, enforce two-factor authentication, and ignore guaranteed-return claims circulating on social channels.',
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة ظروف السيولة في سوق البيتكوين',
      headers: ['التوقيت', 'مستوى السيولة', 'طبيعة الحركة السعرية'],
      rows: [
        ['تداخل لندن ونيويورك', 'مرتفع جداً', 'استجابة قوية لبيانات التضخم والفيدرالي'],
        ['الجلسة الآسيوية', 'متوسط إلى مرتفع', 'تحركات فنية تدريجية'],
        ['السبت والأحد', 'منخفض نسبياً', 'حساسية أعلى للأوامر المفاجئة'],
      ],
    },
    tableEn: {
      caption: 'Liquidity Regimes Across Bitcoin Market Sessions',
      headers: ['Window', 'Liquidity Depth', 'Typical Behavior'],
      rows: [
        ['London–NY Overlap', 'Highest', 'Sharp reaction to US macro prints'],
        ['Asian Session', 'Moderate–High', 'Steady technical follow-through'],
        ['Weekends', 'Thinner', 'Higher sensitivity to sudden swings'],
      ],
    },
    faqsAr: [
      { q: 'ما أفضل إطار زمني لمتابعة حركة البيتكوين بدون تشتيت؟', a: 'يوفر إطار الأربع ساعات (4H) والإطار اليومي (1D) توازناً ممتازاً لقراءة الاتجاه العام ومناطق الدعم والمقاومة.' },
    ],
    faqsEn: [
      { q: 'Which chart timeframe filters out intraday noise best?', a: 'The 4-hour (4H) and Daily (1D) timeframes give much cleaner visibility into prevailing trend structure.' },
    ],
    relatedLinks: [
      { labelAr: 'أسعار البيتكوين مباشر', labelEn: 'Live Bitcoin Prices', path: '/cryptocurrencies' },
      { labelAr: 'دليل البيتكوين مقابل الذهب', labelEn: 'Bitcoin vs Gold Guide', path: '/articles/what-is-bitcoin' },
    ],
    sources: CRYPTO_SOURCES,
  },
];
