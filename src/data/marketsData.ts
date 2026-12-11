export interface AssetGuideContent {
  overviewAr: string;
  howItWorksAr: string;
  fundamentalFactorsAr: string[];
  howToTradeAr: string[];
  bestTradingTimesAr: string[];
  risksAr: string[];
  prosAr: string[];
  consAr: string[];
  commonMistakesAr: string[];
  faqs: { question: string; answer: string }[];
}

export interface DetailedMarketAsset {
  id: string; // Internal ID e.g. 'gold_spot', 'crypto_bitcoin', 'stock_apple'
  slug: string; // Clean URL slug e.g. 'gold-spot', 'bitcoin', 'apple'
  ticker: string; // Ticker symbol e.g. 'XAUUSD', 'BTC', 'AAPL'
  providerSymbol: string; // Provider symbol e.g. 'XAUUSD', 'BTCUSDT', 'AAPL'
  category: 'gold' | 'silver' | 'forex' | 'crypto' | 'indices' | 'stocks' | 'commodities';
  type: 'spot_metal' | 'country_metal' | 'currency_pair' | 'crypto' | 'index' | 'stock' | 'commodity';
  tvSymbol: string; // TradingView symbol e.g. 'OANDA:XAUUSD', 'BINANCE:BTCUSDT', 'NASDAQ:AAPL'
  symbol: string; // Display symbol e.g. 'XAU/USD', 'BTC/USD', 'AAPL'
  nameAr: string;
  nameEn: string;
  price: number;
  change: number;
  changePercent: number;
  open: number;
  high: number;
  low: number;
  prevClose: number;
  volume: string;
  marketCap?: string;
  unit: string;
  currency: string;
  descriptionAr: string;
  isFeatured?: boolean;
  isTrending?: boolean;
  isMostTraded?: boolean;
  isMostViewed?: boolean;
  displayOrder: number;
  updatedAt?: string;
  guide: AssetGuideContent;
}

export const MARKET_CATEGORIES = [
  { id: 'gold', nameAr: 'الذهب', nameEn: 'Gold', icon: '🥇', desc: 'أسعار الذهب العالمية والمحلية والأونصة والأعيرة', descEn: 'Global & local gold prices, spot ounce, and karats' },
  { id: 'silver', nameAr: 'الفضة', nameEn: 'Silver', icon: '🥈', desc: 'أسعار أونصة الفضة والسبائك والفضة في مصر', descEn: 'Silver spot ounce, bullion, and local prices' },
  { id: 'forex', nameAr: 'الفوركس', nameEn: 'Forex', icon: '💱', desc: 'أزواج العملات الأجنبية الرئيسية والفرعية', descEn: 'Major and minor foreign currency exchange pairs' },
  { id: 'crypto', nameAr: 'العملات الرقمية', nameEn: 'Crypto', icon: '₿', desc: 'البيتكوين، الإيثيريوم والعملات المشفّرة القيادية', descEn: 'Bitcoin, Ethereum, and major cryptocurrencies' },
  { id: 'indices', nameAr: 'المؤشرات العالمية', nameEn: 'Indices', icon: '📈', desc: 'ناسداك، داو جونز، ستاندارد آند بورز والمؤشرات الكبرى', descEn: 'Nasdaq, Dow Jones, S&P 500, and major indices' },
  { id: 'stocks', nameAr: 'الأسهم العالمية', nameEn: 'Stocks', icon: '🏢', desc: 'أكبر الشركات الأمريكية والعالمية المباشرة', descEn: 'Top US and global company stocks live' },
  { id: 'commodities', nameAr: 'السلع', nameEn: 'Commodities', icon: '🛢', desc: 'النفط الخام، الغاز الطبيعي، النحاس والبلاتين', descEn: 'Crude oil, natural gas, copper, and platinum' },
] as const;

export const MASTER_MARKET_ASSETS: DetailedMarketAsset[] = [
  // 1. GOLD ASSETS
  {
    id: 'gold_spot',
    slug: 'gold-spot',
    ticker: 'XAUUSD',
    providerSymbol: 'XAUUSD',
    category: 'gold',
    type: 'spot_metal',
    tvSymbol: 'OANDA:XAUUSD',
    symbol: 'XAU/USD',
    nameAr: 'الذهب العالمي (Gold Spot)',
    nameEn: 'Gold Spot / US Dollar',
    price: 2742.80,
    change: 18.40,
    changePercent: 0.68,
    open: 2724.40,
    high: 2748.10,
    low: 2721.00,
    prevClose: 2724.40,
    volume: '142.8K أونصة',
    unit: '$ / أونصة',
    currency: 'USD',
    descriptionAr: 'السعر المباشر لأونصة الذهب في سوق الفوركس والبورصات العالمية مقابل الدولار الأمريكي.',
    isFeatured: true,
    isTrending: true,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 1,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'يعتبر الذهب الملاذ الآمن الأول في العالم والأداة التحوطية الأكثر موثوقية ضد التضخم وتقلبات العملات. يتم تداول الذهب عالمياً بالرمز XAU/USD حيث يعبر عن سعر أونصة الذهب الواحدة (31.1035 جرام بنقاوة 999.9) مقومة بالدولار الأمريكي.',
      howItWorksAr: 'يتأثر سوق الذهب العالمي بآليات العرض والطلب الفيزيائي، إضافة إلى عقود العقود الآجلة (COMEX) والتداول بالهامش عبر أزواج الفوركس. يرتبط الذهب بعلاقة عكسية قوية مع قوة الدولار الأمريكي وعوائد سندات الخزانة الأمريكية.',
      fundamentalFactorsAr: [
        'قرارات الفائدة الصادرة عن الفيدرالي الأمريكي (US Fed Interest Rates).',
        'معدلات التضخم العالمية ومؤشر أسعار المستهلكين (CPI).',
        'التوترات الجيوسياسية والنزاعات المسلحة والتحوط ضد المخاطر.',
        'مشتريات البنوك المركزية العالمية واحتياطيات الذهب السيادية.',
        'حركة مؤشر الدولار الأمريكي (DXY) وعوائد السندات الحقيقية.'
      ],
      howToTradeAr: [
        'تداول العقود مقابل الفروقات (CFDs) عبر وسيط ترخيص موثوق.',
        'شراء وتداول عقود الذهب الآجلة (Gold Futures) في بورصة COMEX.',
        'استثمار طويل الأجل عبر صناديق المؤشرات المتداولة (Gold ETFs) مثل GLD.',
        'التداول عبر التحليل الفني باستهداف مستويات الدعم والمقاومة ومؤشر RSI.'
      ],
      bestTradingTimesAr: [
        'جلسة نيويورك (1:30 مساءً - 9:00 مساءً بتوقيت غرينتش) نظراً للسيولة العالية.',
        'فترة التداخل بين الجلسة الأوروبية وجلسة نيويورك (1:30 مساءً - 4:00 مساءً GMT).',
        'مواعيد صدور التقارير الاقتصادية الأمريكية الكبرى مثل الوظائف غير الزراعية NFP.'
      ],
      risksAr: [
        'التقلبات السعرية الحادة والتذبذب المرتفع أثناء صدور البيانات الاقتصادية.',
        'الرافعة المالية العالية في تداول العقود مقابل الفروقات والتي تتطلب إدارة مخاطر صارمة.',
        'تكاليف التثبيت (Swap Rate) عند الاحتفاظ بالصفقات لفترات طويلة.'
      ],
      prosAr: [
        'سيولة هائلة وسهولة في فتح وإغلاق الصفقات بأسعار فورية.',
        'أداة تحوط قوية ضد انخفاض القوة الشرائية للعملات الورقية.',
        'تحليل فني ممتاز يستجيب بوضوح للنماذج السعرية والدعوم والمقاومات.'
      ],
      consAr: [
        'لا يدر عائداً ثابتاً مثل أرباح الأسهم أو فوائد السندات.',
        'يتطلب انضباطاً صارماً في إدارة رأس المال لمنع تصفية الحساب.'
      ],
      commonMistakesAr: [
        'التداول بدون وضع أمر إيقاف الخسارة (Stop Loss).',
        'الدخول بحجم لوت كبير لا يتناسب مع حجم الحساب (Overleveraging).',
        'التداول أثناء صدور أخبار الفيدرالي دون انتظار هدوء التذبذب.'
      ],
      faqs: [
        { question: 'ما هو رمز الذهب في منصات التداول العالمية؟', answer: 'رمز الذهب العالمي هو XAU/USD حيث يعبر XAU عن عنصر الذهب وUSD عن الدولار الأمريكي.' },
        { question: 'كم جرام يوجد في أونصة الذهب العالمية؟', answer: 'أونصة الذهب العالمية (Troy Ounce) تساوي بالضبط 31.1034768 جرام بنقاوة 24 قراط (999.9).' },
        { question: 'ما العلاقة بين الذهب والدولار الأمريكي؟', answer: 'العلاقة تاريخياً عكسية في أغلب الأوقات؛ ارتفاع الدولار يضغط على الذهب هبوطاً، وانخفاض الدولار يدعم صعود الذهب.' }
      ]
    }
  },
  {
    id: 'gold_egypt',
    slug: 'egypt',
    ticker: 'EGP',
    providerSymbol: 'USDEGP',
    category: 'gold',
    type: 'country_metal',
    tvSymbol: 'FX_IDC:USDEGP',
    symbol: 'GOLD/EGP',
    nameAr: 'الذهب في مصر (أسعار العيارات والسبائك)',
    nameEn: 'Gold Prices in Egypt',
    price: 3750.00,
    change: 25.00,
    changePercent: 0.67,
    open: 3725.00,
    high: 3765.00,
    low: 3720.00,
    prevClose: 3725.00,
    volume: 'سوق الصاغة المصرية',
    unit: 'ج.م / جرام عيار 21',
    currency: 'EGP',
    descriptionAr: 'تحديث مباشر لأسعار الذهب في الصاغة المصرية لعيار 21، 24، 18، الجنيه الذهب والسبائك مع حساب المصنعية.',
    isFeatured: true,
    isTrending: true,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 2,
    updatedAt: 'تحديث الصاغة اللحظي',
    guide: {
      overviewAr: 'يعتبر الذهب في مصر من أهم وسائل الحفاظ على القوة الشرائية للادخار والاستثمار العائلي. يتأثر سوق الصاغة المصري بسعر البورصة العالمية (XAU/USD)، وسعر صرف الدولار مقابل الجنيه، وقوى العرض والطلب المحلية.',
      howItWorksAr: 'يتم تسعير جرام الذهب في مصر بناءً على صيغة: (سعر الأونصة عالمياً بالدولار × سعر الدولار في مصر) ÷ 31.1035 × (معامل نقاوة العيار). يُضاف إلى هذا السعر هامش المصنعية والدمغة حسب نوع المشغول أو السبيكة.',
      fundamentalFactorsAr: [
        'سعر أونصة الذهب في البورصة العالمية (COMEX / Forex).',
        'سعر صرف الدولار مقابل الجنيه المصري (USD/EGP).',
        'حجم العرض والطلب المحلي ومسارات الشراء والبيع في سوق الصاغة.',
        'معدلات التضخم المحلية وأسعار الفائدة لدى البنك المركزي المصري.'
      ],
      howToTradeAr: [
        'شراء السبائك الذهبية المغلفة (BTC, Sam, Master Gold) لتقليل تكلفة المصنعية.',
        'الاستثمار في الجنيه الذهب المغلف (وزن 8 جرامات عيار 21).',
        'الاستثمار في صناديق استثمار الذهب المصرية المعتمدة من الهيئة العامة للرقابة المالية.'
      ],
      bestTradingTimesAr: [
        'الشراء أثناء فترات استقرار سعر الصرف والتراجع التصحيحي للبورصة العالمية.',
        'متابعة أسعار فتح وإغلاق البورصة العالمية طوال أيام العمل من الاثنين إلى الجمعة.'
      ],
      risksAr: [
        'فروق أسعار الشراء والبيع (Spread) عند الشراء والبيع السريع.',
        'خسارة جزء من قيمة المصنعية عند بيع المشغولات الذهبية الزخرفية.'
      ],
      prosAr: [
        'ملاذ ممتاز لحفظ قيمة الجنيه ضد التضخم وانخفاض القوة الشرائية.',
        'سهولة التسييل السريع في أي وقت عبر متاجر الصاغة بالمملكة ومصر.'
      ],
      consAr: [
        'حجم المصنعية المرتفع على المشغولات مقارنة بالسبائك.',
        'خطر التخزين المنزلي دون وسائل حماية كافية.'
      ],
      commonMistakesAr: [
        'شراء مشغولات ذهبية ذات فصوص كثيرة لغرض الاستثمار بدلاً من السبائك.',
        'عدم طلب فاتورة ضريبية مميكنة وموضحة للوزن والعيار وقيمة المصنعية.'
      ],
      faqs: [
        { question: 'ما هو العيار الأكثر تداولاً في مصر؟', answer: 'عيار 21 هو الأكثر انتشاراً وتداولاً في محافظات مصر، بينما يفضل عيار 24 للسبائك والادخار النقي.' },
        { question: 'كم وزن الجنيه الذهب المصري؟', answer: 'وزن الجنيه الذهب 8 جرامات من عيار 21 بنقاوة 875.' },
        { question: 'كيف تُحسب قيمة المصنعية والدمغة؟', answer: 'تتراوح المصنعية على السبائك عادة بين 60 إلى 90 جنيهاً للجرام، بينما تتراوح على المشغولات بين 120 إلى 250 جنيهاً للجرام.' }
      ]
    }
  },
  {
    id: 'gold_saudi',
    slug: 'saudi-arabia',
    ticker: 'SAR',
    providerSymbol: 'USDSAR',
    category: 'gold',
    type: 'country_metal',
    tvSymbol: 'FX_IDC:USDSAR',
    symbol: 'GOLD/SAR',
    nameAr: 'الذهب في السعودية (أسعار العيارات والسبائك)',
    nameEn: 'Gold Prices in Saudi Arabia',
    price: 331.00,
    change: 2.10,
    changePercent: 0.64,
    open: 328.90,
    high: 332.50,
    low: 328.50,
    prevClose: 328.90,
    volume: 'سوق الذهب السعودي',
    unit: 'ر.س / جرام عيار 24',
    currency: 'SAR',
    descriptionAr: 'تحديث لحظي لأسعار جرام الذهب بالريال السعودي لعيار 24، 22، 21، 18 والأونصة في المملكة العربية السعودية.',
    isFeatured: true,
    isTrending: false,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 3,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'يتميز أسواق الذهب في المملكة العربية السعودية بالربط المباشر مع أسعار البورصة العالمية واستقرار سعر صرف الريال مقابل الدولار (3.75 ريال).',
      howItWorksAr: 'تنعكس تحركات أونصة الذهب العالمية فورياً على سعر الجرام بالريال السعودي.',
      fundamentalFactorsAr: [
        'سعر أونصة الذهب العالمية XAU/USD.',
        'مواسم الحج والعمرة والطلب الاستهلاكي المحلي.'
      ],
      howToTradeAr: ['شراء سبائك الذهب عيار 24 من الشركات السعودية المعتمدة مثل مصنع سويس جولد وbtc.'],
      bestTradingTimesAr: ['أوقات عمل البورصات العالمية.'],
      risksAr: ['التغيرات الفجائية في الأونصة العالمية.'],
      prosAr: ['استقرار كامل لأسعار الصرف الرسمية.'],
      consAr: ['ضريبة القيمة المضافة 15% على المشغولات (تُعفى السبائك الاستثمارية ذات نقاوة 99% فأكثر).'],
      commonMistakesAr: ['عدم التمييز بين المعفى والغير معفى من ضريبة القيمة المضافة.'],
      faqs: [{ question: 'هل السبائك معفاة من ضريبة القيمة المضافة في السعودية؟', answer: 'نعم، سبائك الذهب النقي بنقاوة 99% فأكثر معفاة من ضريبة القيمة المضافة.' }]
    }
  },

  // 2. SILVER ASSETS
  {
    id: 'silver_spot',
    slug: 'silver-spot',
    ticker: 'XAGUSD',
    providerSymbol: 'XAGUSD',
    category: 'silver',
    type: 'spot_metal',
    tvSymbol: 'OANDA:XAGUSD',
    symbol: 'XAG/USD',
    nameAr: 'الفضة العالمية (Silver Spot)',
    nameEn: 'Silver Spot / US Dollar',
    price: 31.85,
    change: 0.42,
    changePercent: 1.34,
    open: 31.43,
    high: 32.10,
    low: 31.35,
    prevClose: 31.43,
    volume: '88.2K أونصة',
    unit: '$ / أونصة',
    currency: 'USD',
    descriptionAr: 'سعر الفضة المباشر عالمياً مقابل الدولار الأمريكي مع تحليل متقدم للاستخدامات الصناعية والادخار.',
    isFeatured: true,
    isTrending: false,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 4,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'الفضة معدن ثنائي الطبيعة؛ يجمع بين كونه معدناً ثميناً للادخار ومادة خاماً رئيسية في الصناعات الحديثة وخاصة الطاقة الشمسية، الإلكترونيات، والسيارات الكهربائية.',
      howItWorksAr: 'تتأثر الفضة بالطلب الصناعي العالمي جنباً إلى جنب مع تحركات المعدن الشقيق (الذهب). يتميز تداول الفضة بنسبة تقلب أعلى مقارنة بالذهب مما يتيح فرصة لتحقيق أرباح أسرع بمخاطرة أعلى.',
      fundamentalFactorsAr: [
        'الطلب الصناعي في قطاعات الطاقة المتجددة والألواح الشمسية.',
        'حركة أونصة الذهب ونسبة الذهب إلى الفضة (Gold/Silver Ratio).',
        'مؤشرات النمو الاقتصادي العالمي والإنتاج الصناعي.'
      ],
      howToTradeAr: [
        'تداول صفقات XAG/USD عبر منصات التداول العالمية.',
        'شراء سبائك الفضة النقية عيار 999 للادخار طويل الأجل.'
      ],
      bestTradingTimesAr: [
        'جلسات التداول الأوربية والأمريكية المزدوجة.'
      ],
      risksAr: [
        'نسبة التذبذب المرتفعة السريعة مقارنة بالذهب.'
      ],
      prosAr: [
        'رخص سعر الأونصة مما يسهل الدخول برأس مال صغير.',
        'فرص نمو هائلة مع التوسع في صناعات الطاقة النظيفة.'
      ],
      consAr: [
        'تأثره بالركود الاقتصادي وانخفاض الطلب الصناعي.'
      ],
      commonMistakesAr: [
        'تطبيق نفس حجم اللوت الخاص بالذهب على الفضة دون مراعاة فرق قيمة النقطة.'
      ],
      faqs: [
        { question: 'ما هو رمز الفضة العالمي؟', answer: 'رمز الفضة العالمي في المنصات هو XAG/USD.' },
        { question: 'ما هي نسبة الذهب إلى الفضة؟', answer: 'تعبر عن عدد أونصات الفضة اللازمة لشراء أونصة ذهب واحدة، وتستعمل لتحديد أي المعدنين مقوّم بأقل من قيمته.' }
      ]
    }
  },

  // 3. FOREX PAIRS
  {
    id: 'forex_eurusd',
    slug: 'eurusd',
    ticker: 'EURUSD',
    providerSymbol: 'EURUSD',
    category: 'forex',
    type: 'currency_pair',
    tvSymbol: 'FX:EURUSD',
    symbol: 'EUR/USD',
    nameAr: 'اليورو / الدولار الأمريكي',
    nameEn: 'Euro / US Dollar',
    price: 1.0845,
    change: 0.0028,
    changePercent: 0.26,
    open: 1.0817,
    high: 1.0862,
    low: 1.0810,
    prevClose: 1.0817,
    volume: '3.2M عقد',
    unit: 'سعر الصرف',
    currency: 'USD',
    descriptionAr: 'الزوج الأكثر تداولاً وسيولة في سوق العملات الأجنبية (الفوركس) عالمياً.',
    isFeatured: true,
    isTrending: true,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 5,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'زوج EUR/USD يعكس قوة الاقتصاد الأوروبي مقابل الاقتصاد الأمريكي. يمثل أكبر حجم تداول يومي في سوق الفوركس بحجم يتجاوز 1.5 تريليون دولار يومياً.',
      howItWorksAr: 'يعبر السعر عن عدد الدولارات الأمريكية اللازمة لشراء يورو واحد. يرتفع السعر عند قوة الاقتصاد الأوروبي أو ضعف الدولار والعكس صحيح.',
      fundamentalFactorsAr: [
        'فروق أسعار الفائدة بين البنك المركزي الأوروبي (ECB) والفيدرالي الأمريكي (Fed).',
        'مؤشرات التضخم والنمو الاقتصادي في منطقة اليورو والولايات المتحدة.',
        'البيانات الاقتصادية الشهرية مثل NFP والـ CPI.'
      ],
      howToTradeAr: [
        'استراتيجيات التداول اليومي (Intraday) والتداول السريع (Scalping).',
        'التداول مع اتجاه الترند العام بناءً على التحليل الفني والأساسي.'
      ],
      bestTradingTimesAr: [
        'الفترة الممتدة من 8:00 صباحاً حتى 5:00 مساءً بتوقيت غرينتش (جلسة لندن ونيويورك).'
      ],
      risksAr: [
        'الانزلاقات السعرية أثناء البيانات المفاجئة.'
      ],
      prosAr: [
        'سبريد منخفض جداً وسيرة عالية جداً تمنع التلاعب.'
      ],
      consAr: [
        'حركات وهمية متكررة خلال فترات ضعف السيولة.'
      ],
      commonMistakesAr: [
        'الدخول عكس اتجاه الموجه العامة للزوج.'
      ],
      faqs: [
        { question: 'لماذا يعتبر EUR/USD الزوج الأفضل للمبتدئين؟', answer: 'نظراً لانخفاض السبريد وتوفر تحليلات وأخبار هائلة عنه وسلوكه الفني المنظم.' }
      ]
    }
  },
  {
    id: 'forex_gbpusd',
    slug: 'gbpusd',
    ticker: 'GBPUSD',
    providerSymbol: 'GBPUSD',
    category: 'forex',
    type: 'currency_pair',
    tvSymbol: 'FX:GBPUSD',
    symbol: 'GBP/USD',
    nameAr: 'الجنيه الإسترليني / الدولار الأمريكي',
    nameEn: 'British Pound / US Dollar',
    price: 1.2960,
    change: -0.0035,
    changePercent: -0.27,
    open: 1.2995,
    high: 1.3010,
    low: 1.2942,
    prevClose: 1.2995,
    volume: '2.1M عقد',
    unit: 'سعر الصرف',
    currency: 'USD',
    descriptionAr: 'زوج الكابل (Cable) الشهير بسيولته العالية ونطاق حركته اليومي الواسع.',
    isFeatured: true,
    isTrending: false,
    isMostTraded: true,
    isMostViewed: false,
    displayOrder: 6,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'زوج GBP/USD من أعرق أزواج العملات في التاريخ ويُطلق عليه اسم "الكابل". يشتهر بمدى زمني حركي أكبر يومياً مقارنة برفيقه اليورو.',
      howItWorksAr: 'يتأثر بقرارات بنك إنجلترا المركزي (BoE) والسياسات المالية البريطانية والبيانات الاقتصادية الأمريكية.',
      fundamentalFactorsAr: [
        'قرارات الفائدة الصادرة عن بنك إنجلترا (BoE).',
        'بيانات التضخم ومبيعات التجزئة في المملكة المتحدة.'
      ],
      howToTradeAr: ['تداول اختراق المستويات الهيكلية والاستراتيجيات الاتجاهية.'],
      bestTradingTimesAr: ['الجلسة اللندنية وجلسة نيويورك.'],
      risksAr: ['التقلبات السريعة الحادة.'],
      prosAr: ['فرص أرباح وفيرة بفضل النطاق اليومي الواسع.'],
      consAr: ['يحتاج لإدارة مخاطر دقيقة لعدم ضرب وقف الخسارة.'],
      commonMistakesAr: ['استخدام وقف خسارة قريب جداً في ذروة تداول لندن.'],
      faqs: [{ question: 'لماذا يُسمى GBP/USD باسم الكابل؟', answer: 'نسبة إلى الكابل البحري الذي تم مدّه عبر المحيط الأطلسي عام 1858 لربط البورصتين.' }]
    }
  },
  {
    id: 'forex_usdjpy',
    slug: 'usdjpy',
    ticker: 'USDJPY',
    providerSymbol: 'USDJPY',
    category: 'forex',
    type: 'currency_pair',
    tvSymbol: 'FX:USDJPY',
    symbol: 'USD/JPY',
    nameAr: 'الدولار الأمريكي / الين الياباني',
    nameEn: 'US Dollar / Japanese Yen',
    price: 154.20,
    change: 0.85,
    changePercent: 0.55,
    open: 153.35,
    high: 154.50,
    low: 153.20,
    prevClose: 153.35,
    volume: '2.8M عقد',
    unit: 'ين ياباني',
    currency: 'JPY',
    descriptionAr: 'زوج الدولار / الين ويعكس حركة رؤوس الأموال بين الاقتصاد الأمريكي والآسيوي.',
    isFeatured: true,
    isTrending: true,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 7,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'زوج USD/JPY من أهم أزواج العملات العالمية، حيث يعتبر الين الياباني عملة تمويل وملاذ آمن آسيوياً.',
      howItWorksAr: 'يرتبط الزوج بشكل وثيق وعالي جداً بعوائد سندات الخزانة الأمريكية لأجل 10 سنوات (US10Y).',
      fundamentalFactorsAr: ['سياسات بنك اليابان المركزي (BOJ) وتدخلاته لمنع انهيار الين.', 'عوائد السندات الأمريكية.'],
      howToTradeAr: ['تداول صفقات الحمل (Carry Trade) ومتابعة اتجاه السندات.'],
      bestTradingTimesAr: ['الجلسة الآسيوية وجلسة نيويورك.'],
      risksAr: ['التدخلات المباشرة المفاجئة لبنك اليابان في السوق.'],
      prosAr: ['ترندات صريحة ومستمرة لفترات طويلة.'],
      consAr: ['تأثره الشديد بتغيرات عوائد السندات.'],
      commonMistakesAr: ['البيع المعاكس لترند صاعد قوي دون إشارات انعكاس مؤكدة.'],
      faqs: [{ question: 'ما العلاقة بين USD/JPY وعوائد السندات؟', answer: 'علاقة طردية قوية جداً؛ ارتفاع عوائد السندات الأمريكية يرفع الزوج.' }]
    }
  },
  {
    id: 'forex_usdegp',
    slug: 'usd-egp',
    ticker: 'USDEGP',
    providerSymbol: 'USDEGP',
    category: 'forex',
    type: 'currency_pair',
    tvSymbol: 'FX_IDC:USDEGP',
    symbol: 'USD/EGP',
    nameAr: 'الدولار الأمريكي / الجنيه المصري والذهب في مصر',
    nameEn: 'USD/EGP Exchange Rate & Egypt Gold Impact',
    price: 49.50,
    change: 0.0,
    changePercent: 0.0,
    open: 49.50,
    high: 49.65,
    low: 49.35,
    prevClose: 49.50,
    volume: 'تسعير مرن لحظي',
    unit: 'جنيه مصري لكل دولار',
    currency: 'EGP',
    descriptionAr: 'سعر الدولار الأمريكي مقابل الجنيه المصري لحظة بلحظة مع أثر الصرف الفوري على عيار 24 و21 والجنيه الذهب في مصر.',
    isFeatured: true,
    isTrending: true,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 8,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'يمثل زوج USD/EGP حجر الأساس المزدوج لتسعير الذهب والفضة في السوق المصرية إلى جانب سعر الأوقية العالمية XAU/USD.',
      howItWorksAr: 'يتم احتساب تكافؤ جرام عيار 24 في مصر بضرب سعر الأوقية العالمية بالدولار ÷ 31.1034768 × سعر صرف USD/EGP، ثم تشتق عيارات 21 و18 والجنيه الذهب 8 جرامات دون مصنعية أو ضريبة.',
      fundamentalFactorsAr: [
        'قرارات السياسة النقدية وأسعار الفائدة للبنك المركزي المصري (CBE).',
        'حركة مؤشر الدولار الأمريكي وتدفقات النقد الأجنبي.',
        'الطلب المحلي على السبائك الذهبية والجنيه الذهب عيار 21.'
      ],
      howToTradeAr: ['مقارنة التغير المزدوج بين الأوقية XAU/USD وسعر الصرف USD/EGP قبل التسعير.'],
      bestTradingTimesAr: ['ساعات عمل البنوك المصرية والجلسة الأوروبية والأمريكية للذهب.'],
      risksAr: ['اتساع الفارق بين السعر المصرفي وتكلفة التنفيذ عند ذروة التقلبات.'],
      prosAr: ['وضوح المعادلة الرياضية المباشرة بين الدولار وسعر جرام الذهب المحلي.'],
      consAr: ['حساسية الذهب المحلي لأي تحرك متزامن في الدولار والأوقية.'],
      commonMistakesAr: ['إهمال احتساب أثر سعر الصرف ومقارنة عيار 21 بمصر عبر أوقية الدولار فقط.'],
      faqs: [
        {
          question: 'كيف يؤثر تغير USD/EGP بنسبة 1% على سعر الذهب في مصر؟',
          answer: 'بافتراض ثبات أوقية الذهب العالمية، يؤدي تغير USD/EGP بنسبة 1% إلى تغير يقارب 1% في السعر المكافئ لعيارات 24 و21 و18 والجنيه الذهب.'
        }
      ]
    }
  },
  {
    id: 'forex_usdsar',
    slug: 'usd-sar',
    ticker: 'USDSAR',
    providerSymbol: 'USDSAR',
    category: 'forex',
    type: 'currency_pair',
    tvSymbol: 'FX_IDC:USDSAR',
    symbol: 'USD/SAR',
    nameAr: 'الدولار الأمريكي / الريال السعودي والذهب في السعودية',
    nameEn: 'USD/SAR Exchange Rate & Saudi Gold Impact',
    price: 3.75,
    change: 0.0,
    changePercent: 0.0,
    open: 3.75,
    high: 3.755,
    low: 3.745,
    prevClose: 3.75,
    volume: 'ربط رسمي مستقر',
    unit: 'ريال سعودي لكل دولار',
    currency: 'SAR',
    descriptionAr: 'سعر صرف الدولار مقابل الريال السعودي وربطه المباشر بتسعير جرام الذهب عيار 24 و21 والسبائك في المملكة العربية السعودية.',
    isFeatured: true,
    isTrending: false,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 9,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'يحافظ الريال السعودي على ربط رسمي مستقر بالدولار الأمريكي (~3.75 ريال)، ما يجعل تسعير الذهب في السعودية شديد الارتباط بالسعر العالمي للأوقية.',
      howItWorksAr: 'عند ضرب سعر الجرام العالمي بالدولار في سعر الصرف USD/SAR نحصل على التكافؤ الصافي بالريال لعيارات 24 و21 و18 قبل المصنعية وضريبة القيمة المضافة.',
      fundamentalFactorsAr: [
        'الربط الرسمي للريال السعودي مع الدولار الأمريكي تحت إشراف ساما (SAMA).',
        'اتجاه أسعار الفائدة الأمريكية وتوجهات الفيدرالي.',
        'الطلب الموسمي على السبائك والمشغولات الذهبية داخل المملكة.'
      ],
      howToTradeAr: ['التركيز على اتجاه XAU/USD وعوائد السندات الأمريكية لتقدير اتجاه الذهب بالريال.'],
      bestTradingTimesAr: ['فترتا لندن ونيويورك ذات السيولة الأعلى للذهب العالمي.'],
      risksAr: ['الفوارق السعرية الناتجة عن المصنعية والضرائب المحلية على المجوهرات.'],
      prosAr: ['استقرار العملة يزيل مخاطر تقلب الصرف الكبيرة عند تقييم الذهب بالريال.'],
      consAr: ['الالتصاق المباشر بتقلبات الفيدرالي الأمريكي والدولار.'],
      commonMistakesAr: ['الخلط بين السعر الخام بالريال والسعر النهائي شامل المصنعية والضريبة.'],
      faqs: [
        {
          question: 'لماذا يتطابق مسار الذهب في السعودية مع الأونصة بالدولار؟',
          answer: 'بسبب استقرار ربط الريال السعودي بالدولار الأمريكي عند مستوى يقارب 3.75 ريال، مما ينقل حركة XAU/USD مباشرة إلى السوق السعودية.'
        }
      ]
    }
  },
  {
    id: 'forex_usdaed',
    slug: 'usd-aed',
    ticker: 'USDAED',
    providerSymbol: 'USDAED',
    category: 'forex',
    type: 'currency_pair',
    tvSymbol: 'FX_IDC:USDAED',
    symbol: 'USD/AED',
    nameAr: 'الدولار الأمريكي / الدرهم الإماراتي والذهب في دبي والإمارات',
    nameEn: 'USD/AED Exchange Rate & UAE Dubai Gold Impact',
    price: 3.6725,
    change: 0.0,
    changePercent: 0.0,
    open: 3.6725,
    high: 3.674,
    low: 3.671,
    prevClose: 3.6725,
    volume: 'ربط رسمي مستقر',
    unit: 'درهم إماراتي لكل دولار',
    currency: 'AED',
    descriptionAr: 'سعر صرف الدولار مقابل الدرهم الإماراتي وانعكاسه الفوري على تسعير الذهب والسبائك في دبي والإمارات.',
    isFeatured: true,
    isTrending: false,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 10,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'يرتبط الدرهم الإماراتي رسميًا بالدولار عند ~3.6725 درهم، ما يجعل سوق الذهب في دبي مرآة شفافة لتحركات XAU/USD العالمية.',
      howItWorksAr: 'سعر الجرام الخام بالدرهم يُشتق مباشرة عبر (XAU/USD ÷ 31.1034768) × USD/AED، ويبقى الفارق الحقيقي بين التجار في المصنعية وعمولة السبائك.',
      fundamentalFactorsAr: [
        'سياسة الربط النقدي للدرهم الإماراتي بإشراف المصرف المركزي الإماراتي (CBUAE).',
        'حركة الأونصة العالمية XAU/USD ونشاط مركز دبي للسلع (DMCC).',
        'تكاليف التصنيع وسبريد التداول الفعلي في أسواق الذهب.'
      ],
      howToTradeAr: ['مراقبة المستويات الفنية لـ XAU/USD لانتقاء نقاط شراء السبائك الاستثمارية بالدرهم.'],
      bestTradingTimesAr: ['تداولات جلسة لندن ونيويورك.'],
      risksAr: ['الاعتماد الكامل على اتجاه الذهب العالمي وعوائد الدولار.'],
      prosAr: ['شفافية عالية وسبريد تنافسي في سوق الذهب الإماراتي للسبائك الخالصة.'],
      consAr: ['ارتفاع تكلفة المصنعية في المشغولات المزخرفة مقارنة بالسبائك.'],
      commonMistakesAr: ['عدم التمييز بين تسعير السبائك الاستثمارية عيار 24 والمجوهرات المصنعة.'],
      faqs: [
        {
          question: 'كم يبلغ معامل الربط التقريبي بين الدولار والدرهم الإماراتي؟',
          answer: 'يرتبط الدرهم الإماراتي رسميًا بالدولار الأمريكي عند نحو 3.6725 درهم للدولار الواحد.'
        }
      ]
    }
  },
  {
    id: 'forex_usdkwd',
    slug: 'usd-kwd',
    ticker: 'USDKWD',
    providerSymbol: 'USDKWD',
    category: 'forex',
    type: 'currency_pair',
    tvSymbol: 'FX_IDC:USDKWD',
    symbol: 'USD/KWD',
    nameAr: 'الدولار الأمريكي / الدينار الكويتي والذهب في الكويت',
    nameEn: 'USD/KWD Exchange Rate & Kuwait Gold Impact',
    price: 0.307,
    change: 0.0,
    changePercent: 0.0,
    open: 0.307,
    high: 0.3075,
    low: 0.3065,
    prevClose: 0.307,
    volume: 'سلة عملات مرجحة',
    unit: 'دينار كويتي لكل دولار',
    currency: 'KWD',
    descriptionAr: 'سعر صرف الدولار الأمريكي مقابل الدينار الكويتي لحظة بلحظة وأثره على تسعير الذهب عيار 24 و21 و18 في الكويت.',
    isFeatured: true,
    isTrending: false,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 11,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'يمتاز الدينار الكويتي بربطه بسلة عملات يديرها بنك الكويت المركزي، ويعد الأعلى قيمة عالميًا مع دقة تسعير عالية في سوق الذهب الكويتي.',
      howItWorksAr: 'يُحتسب جرام عيار 24 بالكويت عبر (XAU/USD ÷ 31.1034768) × USD/KWD بدقة ثلاث خانات عشرية.',
      fundamentalFactorsAr: [
        'إدارة سلة العملات في بنك الكويت المركزي (CBK).',
        'حركة أونصة الذهب العالمية XAU/USD وعوائد الدولار الأمريكي.'
      ],
      howToTradeAr: ['متابعة سعر الصرف بدقة 3–4 خانات عشرية مع مستويات الأونصة العالمية.'],
      bestTradingTimesAr: ['فترتا لندن ونيويورك.'],
      risksAr: ['تغيرات المصنعية والفروق التجارية بين السبائك والمشغولات.'],
      prosAr: ['قوة شرائية مستقرة ودمغة وزارة التجارة والصناعة الإلزامية بالكويت.'],
      consAr: ['تأثر مباشر بتحركات XAU/USD وسلة العملات.'],
      commonMistakesAr: ['إهمال الخانات العشرية الثالثة في الدينار عند حساب السبائك الكبيرة.'],
      faqs: [
        {
          question: 'لماذا يُسعّر الذهب في الكويت بثلاث خانات عشرية؟',
          answer: 'لأن الدينار الكويتي مقسم إلى 1000 فلس وتفرض قيمته المرتفعة دقة التسعير إلى أقرب فلس.'
        }
      ]
    }
  },

  // 4. CRYPTO ASSETS
  {
    id: 'crypto_bitcoin',
    slug: 'bitcoin',
    ticker: 'BTC',
    providerSymbol: 'BTCUSDT',
    category: 'crypto',
    type: 'crypto',
    tvSymbol: 'BINANCE:BTCUSDT',
    symbol: 'BTC/USD',
    nameAr: 'البيتكوين (Bitcoin)',
    nameEn: 'Bitcoin / US Dollar',
    price: 94850.00,
    change: 2150.00,
    changePercent: 2.32,
    open: 92700.00,
    high: 95400.00,
    low: 92400.00,
    prevClose: 92700.00,
    volume: '$38.4B',
    marketCap: '$1.86T',
    unit: '$ / BTC',
    currency: 'USD',
    descriptionAr: 'العملة الرقمية الأولى والأكبر في العالم من حيث القيمة السوقية والانتشار.',
    isFeatured: true,
    isTrending: true,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 8,
    updatedAt: 'تحديث مباشر 24/7',
    guide: {
      overviewAr: 'البيتكوين هو الذهب الرقمي والعملة المشفرة الرائدة التي أسسها ساتوشي ناكاموتو عام 2009. يعتمد على شبكة اللامركزية وتكنولوجيا البلوكشين بسقف محدد 21 مليون حبة.',
      howItWorksAr: 'يعمل عبر آلية إثبات العمل (Proof of Work) وتقسيم المكافأة (Halving) كل 4 سنوات مما يقلل العرض المتاح ويرفع قيمته التاريخية.',
      fundamentalFactorsAr: [
        'دورات التنصيف (Bitcoin Halving Events).',
        'تدفقات صناديق البيتكوين الاستثمارية المتداولة (Spot BTC ETFs).',
        'التبني المؤسسي وتنظيمات الهيئات المالية الكبرى.',
        'مستويات السيولة العالمية وسياسات الفيدرالي.'
      ],
      howToTradeAr: ['الاستثمار والادخار طويل الأجل (HODL).', 'تداول العقود الآجلة بالمشتقات المباشرة.'],
      bestTradingTimesAr: ['سوق مفتوح 24/7 طوال أيام الأسبوع.'],
      risksAr: ['التقلبات السعرية المرتفعة جداً.'],
      prosAr: ['عرض محدود ومقاومة للتضخم.', 'مستقبل النظام المالي الرقمي.'],
      consAr: ['حساسية عالية تجاه الأخبار التنظيمية.'],
      commonMistakesAr: ['التداول برافعة مالية مفرطة (Over-leverage).'],
      faqs: [{ question: 'كم عدد حبات البيتكوين الكلي؟', answer: '21 مليون بيتكوين فقط ولن يتم تعدين أكثر من ذلك أبداً.' }]
    }
  },
  {
    id: 'crypto_ethereum',
    slug: 'ethereum',
    ticker: 'ETH',
    providerSymbol: 'ETHUSDT',
    category: 'crypto',
    type: 'crypto',
    tvSymbol: 'BINANCE:ETHUSDT',
    symbol: 'ETH/USD',
    nameAr: 'الإيثيريوم (Ethereum)',
    nameEn: 'Ethereum / US Dollar',
    price: 3420.50,
    change: 112.30,
    changePercent: 3.39,
    open: 3308.20,
    high: 3450.00,
    low: 3290.00,
    prevClose: 3308.20,
    volume: '$19.2B',
    marketCap: '$412B',
    unit: '$ / ETH',
    currency: 'USD',
    descriptionAr: 'منصة العقود الذكية والتطبيقات اللامركزية (DeFi) الأولى عالمياً.',
    isFeatured: true,
    isTrending: true,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 9,
    updatedAt: 'تحديث مباشر 24/7',
    guide: {
      overviewAr: 'الإيثيريوم هو العمود الفقري لإنترنت المستقبل واللامركزية المالية (DeFi) والتطبيقات الملموسة.',
      howItWorksAr: 'يعمل بنظام إثبات الحصة (Proof of Stake) وآلية حرق الرسوم مما يجعله عملة ذات انكماش طبيعي.',
      fundamentalFactorsAr: ['نمو التطبيقات المدمجة والـ Layer 2.', 'تدفقات الـ Spot ETH ETFs.'],
      howToTradeAr: ['التخزين الذكي (Staking) والتداول على المنصات.'],
      bestTradingTimesAr: ['تداول مستمر على مدار الساعة.'],
      risksAr: ['منافسة شبكات الطبقة الأولى السريعة.'],
      prosAr: ['الشبكة الأكثر أماناً واعتماداً للتطبيقات المالية.'],
      consAr: ['رسوم الغاز عالية أحياناً أثناء الازدحام.'],
      commonMistakesAr: ['تجاهل التقلبات السعرية العالية وإدارة المخاطر.'],
      faqs: [{ question: 'ما الفرق بين البيتكوين والإيثيريوم؟', answer: 'البيتكوين مخزن قيمة وتدفق مالي، بينما الإيثيريوم منصة تشغيل تطبيقات ذكية كاملة.' }]
    }
  },
  {
    id: 'crypto_solana',
    slug: 'solana',
    ticker: 'SOL',
    providerSymbol: 'SOLUSDT',
    category: 'crypto',
    type: 'crypto',
    tvSymbol: 'BINANCE:SOLUSDT',
    symbol: 'SOL/USD',
    nameAr: 'سولانا (Solana)',
    nameEn: 'Solana / US Dollar',
    price: 198.40,
    change: 10.65,
    changePercent: 5.68,
    open: 187.75,
    high: 201.20,
    low: 186.50,
    prevClose: 187.75,
    volume: '$8.4B',
    marketCap: '$93.5B',
    unit: '$ / SOL',
    currency: 'USD',
    descriptionAr: 'شبكة بلوكشين فائقة السرعة من الطبقة الأولى ذات رسوم تداول شبه معدومة.',
    isFeatured: true,
    isTrending: true,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 10,
    updatedAt: 'تحديث مباشر 24/7',
    guide: {
      overviewAr: 'سولانا هي الشبكة الأسرع في معالجة المعاملات المالية والتطبيقات اللا مركزية مع دعم متفوق للألعاب والـ NFTs.',
      howItWorksAr: 'تعتمد على آلية إثبات التاريخ (Proof of History) للوصول لسرعة 65,000 معاملة في الثانية.',
      fundamentalFactorsAr: ['نمو بيئة الميم كوينز وتطبيقات الـ DeFi.', 'اعتماد الشركات المالية الكبرى.'],
      howToTradeAr: ['التداول المباشر عبر منصات بينانس وباي بيت.'],
      bestTradingTimesAr: ['24/7'],
      risksAr: ['توقفات الشبكة النادرة أثناء الضغط الهائل.'],
      prosAr: ['سرعة خارقة ورسوم شبه مجانية.'],
      consAr: ['متطلبات تشغيل العقد عالية نسبياً.'],
      commonMistakesAr: ['إهمال حماية المفاتيح الخاصة في المحافظ الساخنة.'],
      faqs: [{ question: 'ما هي سرعة شبكة سولانا؟', answer: 'تستطيع معالجة أكثر من 50,000 معاملة في الثانية بشرائح زمنية ضئيلة جداً.' }]
    }
  },
  {
    id: 'crypto_bnb',
    slug: 'bnb',
    ticker: 'BNB',
    providerSymbol: 'BNBUSDT',
    category: 'crypto',
    type: 'crypto',
    tvSymbol: 'BINANCE:BNBUSDT',
    symbol: 'BNB/USD',
    nameAr: 'بي إن بي (BNB)',
    nameEn: 'BNB / US Dollar',
    price: 645.20,
    change: 7.35,
    changePercent: 1.15,
    open: 637.85,
    high: 652.00,
    low: 636.00,
    prevClose: 637.85,
    volume: '$1.8B',
    marketCap: '$94.1B',
    unit: '$ / BNB',
    currency: 'USD',
    descriptionAr: 'العملة الرقمية المعتمدة لشبكة BNB Chain ومنصة بينانس العالمية.',
    isFeatured: true,
    isTrending: false,
    isMostTraded: true,
    isMostViewed: false,
    displayOrder: 11,
    updatedAt: 'تحديث مباشر 24/7',
    guide: {
      overviewAr: 'عملة BNB هي الوقود الأساسي لمنظومة بينانس وشبكة BNB Smart Chain للتطبيقات اللامركزية.',
      howItWorksAr: 'تتميز ببرنامج حرق دوري (Quarterly Auto-Burn) يقلل العرض الكلي إلى 100 مليون حبة.',
      fundamentalFactorsAr: ['أحجام التداول في بينانس المشاريع الجديدة على Launchpool.'],
      howToTradeAr: ['المشاركة في الـ Staking والـ Launchpool.'],
      bestTradingTimesAr: ['24/7'],
      risksAr: ['الأخبار التنظيمية المتعلقة بالمنصات المركزية.'],
      prosAr: ['استخدامات حقيقية متعددة وحرق دوري مكثف.'],
      consAr: ['ارتباط حركتها بقوة منصة بينانس.'],
      commonMistakesAr: ['عدم الاستفادة من خصومات الرسوم المتاحة حاملي العملة.'],
      faqs: [{ question: 'ما فائدة احتفاظ BNB؟', answer: 'خصم على رسوم التداول وفرصة المشاركة الحصرية في الاكتتابات الجديدة.' }]
    }
  },

  // 5. STOCKS
  {
    id: 'stock_nvidia',
    slug: 'nvidia',
    ticker: 'NVDA',
    providerSymbol: 'NVDA',
    category: 'stocks',
    type: 'stock',
    tvSymbol: 'NASDAQ:NVDA',
    symbol: 'NVDA',
    nameAr: 'سهم نيفيديا (Nvidia)',
    nameEn: 'Nvidia Corporation',
    price: 142.80,
    change: 4.15,
    changePercent: 2.99,
    open: 138.65,
    high: 143.50,
    low: 138.20,
    prevClose: 138.65,
    volume: '48.2M سهم',
    marketCap: '$3.52T',
    unit: '$ / سهم',
    currency: 'USD',
    descriptionAr: 'الشركة الرائدة عالمياً في معالجات الذكاء الاصطناعي وبطاقات الجرافيكس.',
    isFeatured: true,
    isTrending: true,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 12,
    updatedAt: 'تحديث الجلسة',
    guide: {
      overviewAr: 'نيفيديا هي المحرك الرئيسي لثورة الذكاء الاصطناعي الاصطناعي (AI Supercomputing) ومزود رقائق مراكز البيانات الأول عالمياً.',
      howItWorksAr: 'تستحوذ على أكثر من 80% من سوق رقائق معالجة الذكاء الاصطناعي التوليدي.',
      fundamentalFactorsAr: ['إنفاق شركات التكنولوجيا الكبرى على مراكز البيانات.', 'سلسلة التوريد لدى TSMC.'],
      howToTradeAr: ['الاستثمار المباشر في الأسهم وتداول العقود مقابل الفروقات.'],
      bestTradingTimesAr: ['جلسة وول ستريت الرسمية.'],
      risksAr: ['قيود التصدير وارتفاع التقييمات السعرية.'],
      prosAr: ['نمو أرباح وإيرادات استثنائي غير مسبوق.'],
      consAr: ['حساسية مرتفعة لتوقعات نتائج الأرباح.'],
      commonMistakesAr: ['الشراء في قمم متطرفة دون وجود تصحيح مناسب.'],
      faqs: [{ question: 'لماذا تعتبر نيفيديا قائدة الذكاء الاصطناعي؟', answer: 'بفضل معالجات H100 وBlackwell وبيئة برمجة CUDA المتفوقة.' }]
    }
  },
  {
    id: 'stock_apple',
    slug: 'apple',
    ticker: 'AAPL',
    providerSymbol: 'AAPL',
    category: 'stocks',
    type: 'stock',
    tvSymbol: 'NASDAQ:AAPL',
    symbol: 'AAPL',
    nameAr: 'سهم أبل (Apple)',
    nameEn: 'Apple Inc.',
    price: 232.50,
    change: 1.20,
    changePercent: 0.52,
    open: 231.30,
    high: 233.80,
    low: 230.90,
    prevClose: 231.30,
    volume: '32.1M سهم',
    marketCap: '$3.55T',
    unit: '$ / سهم',
    currency: 'USD',
    descriptionAr: 'أكبر شركة إلكترونيات واستهلاك تكنولوجي في العالم ومصنعة الآيفون.',
    isFeatured: true,
    isTrending: false,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 13,
    updatedAt: 'تحديث الجلسة',
    guide: {
      overviewAr: 'أبل هي القلعة الحصينة للتكنولوجيا الاستهلاكية وبطلة إعادة شراء الأسهم الأسطورية.',
      howItWorksAr: 'تعتمد على مبيعات الآيفون، الأجهزة الذكية، ونمو قطاع الخدمات والاشتراكات الدوري.',
      fundamentalFactorsAr: ['مبيعات الآيفون وموسم الأعياد.', 'إعادة شراء الأسهم وتوزيع الأرباح.'],
      howToTradeAr: ['الاستثمار الادخاري طويل الأجل.'],
      bestTradingTimesAr: ['تداول جلسة نيويورك.'],
      risksAr: ['المنافسة في السوق الصيني.'],
      prosAr: ['تدفقات نقدية هائلة وولاء غير مسبوق من المستخدمين.'],
      consAr: ['تباطؤ معدلات النمو المباشر.'],
      commonMistakesAr: ['تجاهل متابعة مواعيد المؤتمرات السنوية للكشف عن المنتجات.'],
      faqs: [{ question: 'هل توزيعات أرباح أبل منتظمة؟', answer: 'نعم، أبل توزيع أرباحاً نقدية ربع سنوية بانتظام.' }]
    }
  },
  {
    id: 'stock_microsoft',
    slug: 'microsoft',
    ticker: 'MSFT',
    providerSymbol: 'MSFT',
    category: 'stocks',
    type: 'stock',
    tvSymbol: 'NASDAQ:MSFT',
    symbol: 'MSFT',
    nameAr: 'سهم مايكروسوفت (Microsoft)',
    nameEn: 'Microsoft Corporation',
    price: 428.10,
    change: 6.00,
    changePercent: 1.42,
    open: 422.10,
    high: 430.00,
    low: 421.50,
    prevClose: 422.10,
    volume: '21.4M سهم',
    marketCap: '$3.18T',
    unit: '$ / سهم',
    currency: 'USD',
    descriptionAr: 'شركة البرمجيات وحوسبة أزور السحابية والشريكة الرئيسية لـ OpenAI.',
    isFeatured: true,
    isTrending: true,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 14,
    updatedAt: 'تحديث الجلسة',
    guide: {
      overviewAr: 'مايكروسوفت عملاق البرمجيات وخدمات الحوسبة السحابية (Azure) والقائد المؤسسي لاستخدامات الذكاء الاصطناعي Copilot.',
      howItWorksAr: 'تحقق إيرادات متكررة مستقرة من اشتراكات الشركات والأفراد في أوفيس 365 والسحابة.',
      fundamentalFactorsAr: ['نمو إيرادات سحابة Azure.', 'دمج أدوات الذكاء الاصطناعي.'],
      howToTradeAr: ['الاستثمار المؤسسي طويل الأجل.'],
      bestTradingTimesAr: ['جلسة وول ستريت.'],
      risksAr: ['المنافسة الشديدة مع AWS وجوجل كلاود.'],
      prosAr: ['تنوع مصادر الدخل ونمو سحابي قوي.'],
      consAr: ['ارتفاع النفقات الرأسمالية للذكاء الاصطناعي.'],
      commonMistakesAr: ['إهمال متابعة تقارير نتائج الأعمال الربع سنوية.'],
      faqs: [{ question: 'ما هو دور سحابة Azure في نمو مايكروسوفت؟', answer: 'تعتبر المحرك الأساسي لأكثر من 50% من النمو السنوي للشركة.' }]
    }
  },
  {
    id: 'stock_tesla',
    slug: 'tesla',
    ticker: 'TSLA',
    providerSymbol: 'TSLA',
    category: 'stocks',
    type: 'stock',
    tvSymbol: 'NASDAQ:TSLA',
    symbol: 'TSLA',
    nameAr: 'سهم تسلا (Tesla)',
    nameEn: 'Tesla Inc.',
    price: 248.60,
    change: 8.40,
    changePercent: 3.50,
    open: 240.20,
    high: 251.00,
    low: 239.50,
    prevClose: 240.20,
    volume: '65.3M سهم',
    marketCap: '$792B',
    unit: '$ / سهم',
    currency: 'USD',
    descriptionAr: 'الشركة القائدة للسيارات الكهربائية، القيادة الذاتية والطاقة النظيفة بقيادة إيلون ماسك.',
    isFeatured: true,
    isTrending: true,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 15,
    updatedAt: 'تحديث الجلسة',
    guide: {
      overviewAr: 'تسلا ليست مجرد شركة صانعة سيارات بل شركة تكنولوجيا طاقة وذكاء اصطناعي وبرمجيات قيادة ذاتية (FSD) وروبوتات.',
      howItWorksAr: 'تعتمد على حجم التسليمات الربيعة، هوامش الربح الإجمالية، ونمو قطاع تخزين الطاقة Megapack.',
      fundamentalFactorsAr: ['أرقام التسليمات الفصلية (Deliveries).', 'تطورات برمجيات FSD والـ Robotaxi.'],
      howToTradeAr: ['التداول اليومي والمضاربة على الاختراقات السعرية.'],
      bestTradingTimesAr: ['جلسة وول ستريت.'],
      risksAr: ['حرب الأسعار والمنافسة الشديدة من الشركات الصينية.'],
      prosAr: ['ابتكار متواصل وقيادة تكنولوجية راسخة.'],
      consAr: ['تقلبات سعرية حادة جداً.'],
      commonMistakesAr: ['التداول بدون تحديد نقاط وقف خسارة محددة.'],
      faqs: [{ question: 'ما الذي يحرك سهم تسلا؟', answer: 'أرقام التسليمات الفصلية، هوامش الربحية، وأخبار إيلون ماسك والتكنولوجيا.' }]
    }
  },

  // 6. INDICES
  {
    id: 'index_nas100',
    slug: 'nas100',
    ticker: 'NAS100',
    providerSymbol: 'US100',
    category: 'indices',
    type: 'index',
    tvSymbol: 'CAPITALCOM:US100',
    symbol: 'NAS100',
    nameAr: 'مؤشر ناسداك 100 (Nasdaq 100)',
    nameEn: 'Nasdaq 100 Index',
    price: 21150.80,
    change: 185.40,
    changePercent: 0.88,
    open: 20965.40,
    high: 21210.00,
    low: 20940.00,
    prevClose: 20965.40,
    volume: '540K عقد',
    unit: 'نقطة',
    currency: 'USD',
    descriptionAr: 'المؤشر القائد لقطاع التكنولوجيا والذكاء الاصطناعي ويضم أكبر 100 شركة غير مالية في أمريكا.',
    isFeatured: true,
    isTrending: true,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 16,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'مؤشر ناسداك 100 يمثل نبض الابتكار والتكنولوجيا الحديثة، حيث يستحوذ عمالقة التكنولوجيا مثل أبل، نيفيديا، مايكروسوفت، وجوجل على الوزن الأكبر فيه.',
      howItWorksAr: 'يتتبع القيمة السوقية المرجحة لأكبر 100 شركة غير مالية مدرجة في بورصة Nasdaq.',
      fundamentalFactorsAr: ['نتائج أرباح شركات التكنولوجيا الكبرى (Big Tech Earnings).', 'أسعار الفائدة والتضخم.'],
      howToTradeAr: ['تداول العقود مقابل الفروقات وعقود Micro E-mini Futures.'],
      bestTradingTimesAr: ['افتتاح بورصة وول ستريت (2:30 مساءً - 9:00 مساءً GMT).'],
      risksAr: ['التقلب المرتفع جداً عند إعلانات أرباح الشركات.'],
      prosAr: ['عائدات نمو تاريخية هائلة للقطاع التكنولوجي.'],
      consAr: ['حساسية عالية تجاه ارتفاع أسعار الفائدة.'],
      commonMistakesAr: ['التداول أثناء دقيقة الافتتاح المفاجئة بدون خطة.'],
      faqs: [{ question: 'ما الفرق بين Nasdaq 100 و S&P 500؟', answer: 'ناسداك يركز 100% على التكنولوجيا والنمو، بينما S&P 500 ينوع عبر 500 شركة في كل القطاعات.' }]
    }
  },
  {
    id: 'index_us30',
    slug: 'us30',
    ticker: 'US30',
    providerSymbol: 'US30',
    category: 'indices',
    type: 'index',
    tvSymbol: 'CAPITALCOM:US30',
    symbol: 'US30',
    nameAr: 'مؤشر داو جونز (Dow Jones 30)',
    nameEn: 'Dow Jones Industrial Average',
    price: 43850.20,
    change: -120.50,
    changePercent: -0.27,
    open: 43970.70,
    high: 44050.00,
    low: 43780.00,
    prevClose: 43970.70,
    volume: '380K عقد',
    unit: 'نقطة',
    currency: 'USD',
    descriptionAr: 'المؤشر الصناعي الأمريكي الأعرق والمكون من 30 شركة قيادية عمالقة.',
    isFeatured: true,
    isTrending: false,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 17,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'مؤشر داو جونز يعبر عن سلامة الاقتصاد التقليدي والصناعي في الولايات المتحدة الأمريكية.',
      howItWorksAr: 'يعتمد على وزن الأسعار (Price-Weighted) بدلاً من القيمة السوقية.',
      fundamentalFactorsAr: ['صحة القطاع الصناعي والمالي والاستهلاكي الأمريكي.'],
      howToTradeAr: ['التداول مع اتجاه الترند العام باستهداف المستويات الهيكلية.'],
      bestTradingTimesAr: ['فترة الجلسة الأمريكية المباشرة.'],
      risksAr: ['تأثره المفاجئ بأرباح البنوك والشركات الصناعية.'],
      prosAr: ['استقرار نسبي وتحركات فنية واضحة.'],
      consAr: ['تركيز محدود في 30 شركة فقط.'],
      commonMistakesAr: ['إهمال متابعة تقارير نتائج البنوك الكبرى.'],
      faqs: [{ question: 'كم شركة يضم مؤشر الداو جونز؟', answer: 'يضم 30 شركة أمريكية قيادية ضخمة.' }]
    }
  },

  // 7. COMMODITIES
  {
    id: 'commodity_wti',
    slug: 'wti',
    ticker: 'WTI',
    providerSymbol: 'USOIL',
    category: 'commodities',
    type: 'commodity',
    tvSymbol: 'TVC:USOIL',
    symbol: 'WTI Oil',
    nameAr: 'النفط الخام الأمريكي (WTI Crude)',
    nameEn: 'WTI Crude Oil',
    price: 71.40,
    change: -0.85,
    changePercent: -1.18,
    open: 72.25,
    high: 72.80,
    low: 70.90,
    prevClose: 72.25,
    volume: '210K عقد',
    unit: '$ / برميل',
    currency: 'USD',
    descriptionAr: 'النفط الخام الخفيف القياسي للتسعير والاستهلاك في أمريكا الشمالية والعالم.',
    isFeatured: true,
    isTrending: true,
    isMostTraded: true,
    isMostViewed: true,
    displayOrder: 18,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'النفط الخام هو شريان الطاقة والنمو الاقتصادي العالمي ومقياس التضخم الأول.',
      howItWorksAr: 'يتأثر بقرارات تحالف أوبك بلس (OPEC+)، مخزونات النفط الأمريكية الأسبوعية (EIA)، ومعدلات النمو.',
      fundamentalFactorsAr: ['قرارات حصص الإنتاج من تحالف أوبك+.', 'تقرير المخزونات الأمريكية الأسبوعي EIA.'],
      howToTradeAr: ['تداول عقود النفط الآجلة والعقود مقابل الفروقات.'],
      bestTradingTimesAr: ['جلسة نيويورك وتوقيت صدور تقرير مخزونات EIA يوم الأربعاء.'],
      risksAr: ['القرارات المفاجئة للدول المنتجة والتغيرات الجيوسياسية.'],
      prosAr: ['سيولة ضخمة وفرص تداول يومية متكررة.'],
      consAr: ['تقلبات سريعة مفاجئة.'],
      commonMistakesAr: ['التداول قبيل تقرير المخزونات الأمريكية دون إدارة مخاطر.'],
      faqs: [{ question: 'ما الفرق بين WTI و Brent؟', answer: 'WTI خام أمريكي خفيف، بينما Brent هو القياسي العالمي المستخرج من البحر الشمالي.' }]
    }
  },
  {
    id: 'commodity_brent',
    slug: 'brent',
    ticker: 'BRENT',
    providerSymbol: 'UKOIL',
    category: 'commodities',
    type: 'commodity',
    tvSymbol: 'TVC:UKOIL',
    symbol: 'Brent Oil',
    nameAr: 'نفط خام برنت (Brent Crude)',
    nameEn: 'Brent Crude Oil',
    price: 75.20,
    change: -0.70,
    changePercent: -0.92,
    open: 75.90,
    high: 76.40,
    low: 74.80,
    prevClose: 75.90,
    volume: '180K عقد',
    unit: '$ / برميل',
    currency: 'USD',
    descriptionAr: 'المعيار العالمي لتسعير نحو 60% من مبيعات النفط الخام الدولي.',
    isFeatured: true,
    isTrending: false,
    isMostTraded: true,
    isMostViewed: false,
    displayOrder: 19,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'خام برنت هو المرجع القياسي العالمي المسعر للأسواق الأوربية والعربية والآسيوية.',
      howItWorksAr: 'يتأثر بحركة التجارة البحرية والطلب الآسيوي والأوروبي المباشر.',
      fundamentalFactorsAr: ['طلب المصافي العالمية والتوترات في الشرق الأوسط.'],
      howToTradeAr: ['التداول المباشر عبر العقود المستقبلية.'],
      bestTradingTimesAr: ['الجلسات الأوروبية والأمريكية.'],
      risksAr: ['مخاطر الشحن البحري والخطوط الملاحية.'],
      prosAr: ['مقياس استراتيجياً ممتاز للاقتصاد العالمي.'],
      consAr: ['تأثره المباشر بالأزمات الجيوسياسية.'],
      commonMistakesAr: ['تجاهل متابعة بيانات النمو الاقتصادي الصيني.'],
      faqs: [{ question: 'لماذا يتداول خام برنت بسعر أعلى عادة من WTI؟', answer: 'بسبب فروق تكاليف النقل البحري وجودة واستخراج النفط.' }]
    }
  },
  {
    id: 'commodity_natgas',
    slug: 'natgas',
    ticker: 'NATGAS',
    providerSymbol: 'NG1!',
    category: 'commodities',
    type: 'commodity',
    tvSymbol: 'TVC:NG1!',
    symbol: 'Natural Gas',
    nameAr: 'الغاز الطبيعي (Natural Gas)',
    nameEn: 'Natural Gas',
    price: 3.12,
    change: 0.15,
    changePercent: 5.05,
    open: 2.97,
    high: 3.20,
    low: 2.95,
    prevClose: 2.97,
    volume: '95K عقد',
    unit: '$ / MMBtu',
    currency: 'USD',
    descriptionAr: 'مصدر الطاقة للتدفئة والكهرباء والمعروف بتقلباته الموسمية العالية.',
    isFeatured: false,
    isTrending: true,
    isMostTraded: false,
    isMostViewed: true,
    displayOrder: 20,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'الغاز الطبيعي سلعة طاقة شديدة الحساسية للتغيرات المناخية وفصول السنة (التدفئة شتاءً والتبريد صيفاً).',
      howItWorksAr: 'يعتمد بشكل رئيسي على التنبؤات الجوية ومخزونات الغاز في المستودعات الأمريكية.',
      fundamentalFactorsAr: ['عواصف الشتاء وموجات الحر الصيفية.', 'تقرير التخزين الأسبوعي.'],
      howToTradeAr: ['تداول الفجوات والتغيرات الموسمية.'],
      bestTradingTimesAr: ['جلسة نيويورك وتوقيت تقرير التخزين الخميس.'],
      risksAr: ['تذبذبات حادة جداً وفجوات سعرية (Gaps).'],
      prosAr: ['حركات سعرية سريعة تتيح فرصاً عالية.'],
      consAr: ['خطورة الارتفاع والانخفاض المباشر بمستويات كبيرة.'],
      commonMistakesAr: ['ترك الصفقات مفتوحة خلال عطلة نهاية الأسبوع.'],
      faqs: [{ question: 'لماذا يعتبر الغاز الطبيعي شديد التذبذب؟', answer: 'بسبب صعوبة تخزينه ومرونة العرض المحدودة مقابل القفزات المناخية المفاجئة.' }]
    }
  },
  {
    id: 'platinum_spot',
    slug: 'platinum',
    ticker: 'XPTUSD',
    providerSymbol: 'XPTUSD',
    category: 'commodities',
    type: 'spot_metal',
    tvSymbol: 'TVC:PLATINUM',
    symbol: 'XPT/USD',
    nameAr: 'البلاتين الفوري (Platinum)',
    nameEn: 'Platinum Spot / US Dollar',
    price: 985.40,
    change: 12.30,
    changePercent: 1.26,
    open: 973.10,
    high: 991.00,
    low: 971.20,
    prevClose: 973.10,
    volume: 'سوق المعادن العالمي',
    unit: '$ / أونصة',
    currency: 'USD',
    descriptionAr: 'السعر الفوري لأونصة البلاتين العالمية مقابل الدولار الأمريكي المستخدم في الصناعات الدقيقة والمجوهرات.',
    isFeatured: false,
    isTrending: true,
    isMostTraded: false,
    isMostViewed: true,
    displayOrder: 21,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'البلاتين معدن ثمين نادر يجمع بين الاستخدام الصناعي في المحولات الحفازة وصناعة المجوهرات الفاخرة.',
      howItWorksAr: 'يتداول عالمياً بالرمز XPT/USD ويتأثر بإنتاج جنوب أفريقيا وروسيا ومؤشرات الإنتاج الصناعي العالمي.',
      fundamentalFactorsAr: ['طلب قطاع السيارات والطاقة الهيدروجينية.', 'حجم الإمدادات التعدينية من جنوب أفريقيا.'],
      howToTradeAr: ['متابعة نسبة السعر بين الذهب والبلاتين ومراقبة مستويات الدعم الصناعية.'],
      bestTradingTimesAr: ['الجلسة الأوروبية والأمريكية.'],
      risksAr: ['حساسية عالية للدورات الاقتصادية الصناعية مقارنة بالذهب.'],
      prosAr: ['تنويع المحفظة داخل سلة المعادن الثمينة.'],
      consAr: ['سيولة أقل نسبياً من الذهب والفضة.'],
      commonMistakesAr: ['معاملة البلاتين كبديل متطابق تماماً للذهب دون مراعاة الطلب الصناعي.'],
      faqs: [{ question: 'ما هو رمز البلاتين في الأسواق العالمية؟', answer: 'يُتداول البلاتين مقابل الدولار الأمريكي بالرمز XPT/USD.' }]
    }
  },
  {
    id: 'palladium_spot',
    slug: 'palladium',
    ticker: 'XPDUSD',
    providerSymbol: 'XPDUSD',
    category: 'commodities',
    type: 'spot_metal',
    tvSymbol: 'TVC:PALLADIUM',
    symbol: 'XPD/USD',
    nameAr: 'البلاديوم الفوري (Palladium)',
    nameEn: 'Palladium Spot / US Dollar',
    price: 1042.00,
    change: -8.50,
    changePercent: -0.81,
    open: 1050.50,
    high: 1055.00,
    low: 1038.00,
    prevClose: 1050.50,
    volume: 'سوق المعادن العالمي',
    unit: '$ / أونصة',
    currency: 'USD',
    descriptionAr: 'السعر الفوري لأونصة البلاديوم العالمية مقابل الدولار الأمريكي.',
    isFeatured: false,
    isTrending: false,
    isMostTraded: false,
    isMostViewed: false,
    displayOrder: 22,
    updatedAt: 'تحديث مباشر',
    guide: {
      overviewAr: 'البلاديوم من معادن مجموعة البلاتين الأساسية ويتميز بحساسية عالية للعرض التعديني وصناعة الإلكترونيات.',
      howItWorksAr: 'يرمز له بالرمز XPD/USD ويُسعر بالدولار للأونصة في الأسواق الفورية والعقود الآجلة.',
      fundamentalFactorsAr: ['إمدادات التعدين العالمية.', 'الطلب في الصناعات الإلكترونية ومحركات الاحتراق.'],
      howToTradeAr: ['إدارة حجم الصفقة بعناية نظراً لاتساع التذبذب اليومي.'],
      bestTradingTimesAr: ['الجلسة الأوروبية وجلسة نيويورك.'],
      risksAr: ['تذبذبات سعرية سريعة عند تغيّر توقعات الإمدادات.'],
      prosAr: ['تحركات واضحة في فترات التوجه الاتجاهي.'],
      consAr: ['فروق سعرية أوسع من الأصول الرئيسية في بعض المنصات.'],
      commonMistakesAr: ['الدخول برافعة مالية مرتفعة دون أوامر وقف خسارة.'],
      faqs: [{ question: 'ما هو رمز البلاديوم العالمي؟', answer: 'الرمز القياسي للبلاديوم مقابل الدولار هو XPD/USD.' }]
    }
  }
];

export const INITIAL_MARKET_ASSETS = MASTER_MARKET_ASSETS;

/**
 * Universal Asset Lookup Engine
 * Resolves any input query (Internal ID, URL Slug, Ticker, Provider Symbol, or Alias)
 * to its exact canonical DetailedMarketAsset object.
 */
export function findAssetByIdOrSlug(query: string | undefined | null): DetailedMarketAsset | null {
  if (!query) return null;
  const clean = String(query).trim().toLowerCase().replace(/^\/+|\/+$/g, '');

  // 1. Direct match on Internal ID
  let found = MASTER_MARKET_ASSETS.find((a) => a.id.toLowerCase() === clean);
  if (found) return found;

  // 2. Direct match on Slug
  found = MASTER_MARKET_ASSETS.find((a) => a.slug.toLowerCase() === clean);
  if (found) return found;

  // 3. Match on Ticker
  found = MASTER_MARKET_ASSETS.find((a) => a.ticker.toLowerCase() === clean);
  if (found) return found;

  // 4. Match on Provider Symbol
  found = MASTER_MARKET_ASSETS.find((a) => a.providerSymbol.toLowerCase() === clean);
  if (found) return found;

  // 5. Match on Display Symbol (e.g. 'XAU/USD', 'BTC/USD', 'EUR/USD')
  found = MASTER_MARKET_ASSETS.find((a) => a.symbol.toLowerCase().replace('/', '') === clean || a.symbol.toLowerCase() === clean);
  if (found) return found;

  // 6. Comprehensive Aliases Map
  const aliasMap: Record<string, string> = {
    // Crypto
    'bitcoin': 'crypto_bitcoin',
    'btcusd': 'crypto_bitcoin',
    'btc': 'crypto_bitcoin',
    'ethereum': 'crypto_ethereum',
    'ethusd': 'crypto_ethereum',
    'eth': 'crypto_ethereum',
    'solana': 'crypto_solana',
    'solusd': 'crypto_solana',
    'sol': 'crypto_solana',
    'bnb': 'crypto_bnb',
    'bnbusd': 'crypto_bnb',
    'xrp': 'crypto_xrp',
    'xrpusd': 'crypto_xrp',
    'cardano': 'crypto_cardano',
    'adausd': 'crypto_cardano',
    'ada': 'crypto_cardano',

    // Stocks
    'apple': 'stock_apple',
    'aapl': 'stock_apple',
    'nvidia': 'stock_nvidia',
    'nvda': 'stock_nvidia',
    'microsoft': 'stock_microsoft',
    'msft': 'stock_microsoft',
    'tesla': 'stock_tesla',
    'tsla': 'stock_tesla',

    // Metals
    'gold-spot': 'gold_spot',
    'gold_spot': 'gold_spot',
    'xauusd': 'gold_spot',
    'global': 'gold_spot',
    'gold-egypt': 'gold_egypt',
    'egypt': 'gold_egypt',
    'gold-saudi': 'gold_saudi',
    'saudi-arabia': 'gold_saudi',
    'saudi': 'gold_saudi',
    'silver-spot': 'silver_spot',
    'xagusd': 'silver_spot',
    'platinum': 'platinum_spot',
    'xptusd': 'platinum_spot',
    'xpt': 'platinum_spot',
    'palladium': 'palladium_spot',
    'xpdusd': 'palladium_spot',
    'xpd': 'palladium_spot',

    // Forex & Commodities
    'eurusd': 'forex_eurusd',
    'gbpusd': 'forex_gbpusd',
    'usdjpy': 'forex_usdjpy',
    'usd-egp': 'forex_usdegp',
    'usdegp': 'forex_usdegp',
    'usd-sar': 'forex_usdsar',
    'usdsar': 'forex_usdsar',
    'usd-aed': 'forex_usdaed',
    'usdaed': 'forex_usdaed',
    'nas100': 'index_nas100',
    'us30': 'index_us30',
    'wti': 'commodity_wti',
    'brent': 'commodity_brent',
    'natgas': 'commodity_natgas',
  };

  const targetId = aliasMap[clean];
  if (targetId) {
    return MASTER_MARKET_ASSETS.find((a) => a.id === targetId) || null;
  }

  return null;
}

/**
 * Merges a base market asset with live real-time values from Market Data Service / PriceService.
 */
export function mergeLiveAssetData<T extends { symbol?: string; ticker?: string; providerSymbol?: string; id?: string; slug?: string; price?: number; change?: number; changePercent?: number; open?: number; high?: number; low?: number; prevClose?: number; volume?: string; marketCap?: string; isLive?: boolean }>(
  asset: T,
  liveAssets: Record<string, any>
): T {
  if (!asset || !liveAssets) return asset;

  const symbol = asset.symbol || '';
  const ticker = asset.ticker || '';
  const id = asset.id || '';
  const slug = asset.slug || '';
  const providerSymbol = asset.providerSymbol || '';

  // Look up matching live asset in liveAssets map
  const match =
    liveAssets[symbol] ||
    liveAssets[ticker] ||
    liveAssets[`${ticker}/USD`] ||
    liveAssets[symbol.replace('/', '')] ||
    liveAssets[id] ||
    liveAssets[slug] ||
    liveAssets[providerSymbol] ||
    Object.values(liveAssets).find(
      (a: any) =>
        a &&
        ((a.symbol && (a.symbol === symbol || a.symbol === ticker || a.symbol.replace('/', '') === symbol.replace('/', ''))) ||
         (a.id && a.id.toLowerCase() === id.toLowerCase()) ||
         (a.ticker && a.ticker.toLowerCase() === ticker.toLowerCase()))
    );

  if (!match) return asset;

  return {
    ...asset,
    price: typeof match.price === 'number' && match.price > 0 ? match.price : asset.price,
    change: typeof match.change === 'number' ? match.change : asset.change,
    changePercent: typeof match.changePercent === 'number' ? match.changePercent : asset.changePercent,
    open: match.open !== undefined ? match.open : asset.open,
    high: match.high !== undefined ? match.high : asset.high,
    low: match.low !== undefined ? match.low : asset.low,
    prevClose: match.prevClose !== undefined ? match.prevClose : asset.prevClose,
    volume: match.volume !== undefined ? match.volume : asset.volume,
    marketCap: match.marketCap !== undefined ? match.marketCap : asset.marketCap,
    isLive: match.isLive ?? false,
    dataStatus: match.dataStatus || 'cached',
    lastTickEpochMs: match.lastTickEpochMs,
  };
}
