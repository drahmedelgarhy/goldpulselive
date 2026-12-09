import type { KnowledgeArticle } from './types';

const GOLD_SOURCES = [
  { name: 'World Gold Council — Gold Demand & Valuation Methodology', url: 'https://www.gold.org/' },
  { name: 'LBMA — London Bullion Market Precious Metals Standards', url: 'https://www.lbma.org.uk/' },
  { name: 'GoldPulse Live Editorial & Spot Parity Methodology', url: 'https://goldpulselive.com/editorial-policy' },
];

export const GOLD_KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    slug: 'how-to-invest-in-gold',
    category: 'gold',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث المعادن الثمينة والأسواق',
    authorRoleEn: 'Precious Metals & Market Research Unit',
    imageUrl: '/assets/goldprice/gold-bullion-weights.webp',
    imageAltAr: 'سبائك الذهب الاستثمارية عيار 24 بأوزان متعددة',
    imageAltEn: '24K investment gold bullion bars in multiple standard weights',
    titleAr: 'كيف تستثمر في الذهب بطريقة صحيحة وآمنة؟',
    titleEn: 'How to Invest in Gold: Core Vehicles, Costs & Risk Discipline',
    metaTitleAr: 'كيف تستثمر في الذهب؟ دليل السبائك والصناديق وتقليل المصنعية | نبض الذهب مباشر',
    metaTitleEn: 'How to Invest in Gold: Physical Bullion, Coins & Cost Guide | نبض الذهب مباشر',
    metaDescriptionAr: 'دليل عملي يوضح كيف تستثمر في الذهب عبر السبائك عيار 24 والجنيهات والبدائل الرقمية، مع معادلات حساب المصنعية ونقطة التعادل وإدارة المخاطر.',
    metaDescriptionEn: 'Practical guide to investing in gold via 24K bullion bars, sovereign coins, and gold funds with breakeven and cost calculation examples.',
    introAr: 'الاستثمار في الذهب لا يعني شراء أي مشغول ذهبي والانتظار دون حساب؛ بل يبدأ بفهم الهدف الزمني، اختيار الشكل الأقل تكلفة في المصنعية والفروق السعرية، ومتابعة تكافؤ الأونصة العالمية مع سعر الصرف المحلي لحظة الشراء.',
    introEn: 'Effective gold investing starts by matching the right instrument to your holding horizon, minimizing dealer spreads and making fees, and verifying local gram parity against global XAU/USD spot.',
    sectionsAr: [
      {
        h2: 'تحديد الغرض قبل الشراء: ادخار طويل الأجل أم تسييل مرن؟',
        paragraphs: [
          'ينجح المستثمر في الذهب عندما يفرّق بوضوح بين الاحتفاظ بقيمة المدخرات لسنوات طويلة وبين المضاربة القصيرة التي قد تلتهم أرباحها تكاليف المصنعية والدمغة. تاريخيًا، يؤدي الذهب دور أداة تحوّط ضد تآكل القوة الشرائية للعملات المحلية وارتفاع التضخم، لكنه لا يدر عائدًا دوريًا كالفوائد البنكية أو توزيعات الأسهم.',
          'إذا كان أفقك يمتد من 18 إلى 36 شهرًا فأكثر، تمثل السبائك المغلفة عيار 24 أو الجنيهات الذهبية عيار 21 الخيار الأكثر كفاءة لأن مصنعيتها منخفضة مقارنة بالمشغولات.'
        ],
        bullets: [
          'خصص نسبة متوازنة من إجمالي محفظتك (عادة 10% إلى 20% حسب تقبّل المخاطر) للذهب بدل وضع السيولة كلها في أصل واحد.',
          'اشترِ على دفعات زمنية متباعدة (متوسط التكلفة) لتقليل أثر التقلبات الحادة عند القمم السعرية.',
        ],
      },
      {
        h2: 'مثال عملي: حساب نقطة التعادل بين السبيكة والمشغولات',
        h3: 'كيف تؤثر المصنعية على قرار الشراء؟',
        paragraphs: [
          'افترض أن سعر جرام الذهب عيار 24 الخام يساوي 4,200 ج.م، ومصنعية سبيكة وزن 10 جرامات تبلغ 65 ج.م للجرام (مع استرداد جزئي نحو 30 ج.م عند البيع بغلافها). هنا تبلغ التكلفة الصافية غير المستردة نحو 35 ج.م/جم فقط (أقل من 1%).',
          'في المقابل، إذا اشتريت مشغولات عيار 18 بمصنعية 220 ج.م للجرام، فأنت تبدأ بخسارة تكلفة فورية تتجاوز 6% قبل أن يتحرك السعر صعودًا.'
        ],
      },
      {
        h2: 'خطوات التحقق والتوثيق وقت الشراء',
        paragraphs: [
          'احرص دائمًا على مقارنة سعر الجرام المعلن في متجر الصاغة بالسعر المرجعي الفوري على مؤشر GoldPulse Live قبل التفاوض على المصنعية، وتأكد من استلام فاتورة ضريبية معتمدة توضح الوزن الدقيق والعيار والقيمة الإجمالية.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Matching Gold Instruments to Your Holding Horizon',
        paragraphs: [
          'Gold performs best as a multi-year store of purchasing power and currency hedge rather than a short-term trading vehicle with physical retail premiums. Because bullion pays no interest or dividends, entry cost control is critical.',
          'For multi-year preservation, sealed 24K bullion bars or recognized 21K/22K sovereign coins keep making charges to a minimum compared with decorative jewelry.'
        ],
        bullets: [
          'Spread purchases across staged tranches to reduce single-entry timing risk.',
          'Verify raw gram parity via XAU/USD × local FX ÷ 31.1035g before paying dealer premiums.',
        ],
      },
      {
        h2: 'Practical Breakeven Example: Bar vs. Jewelry',
        h3: 'Why Workmanship Fees Dictate Your Net Return',
        paragraphs: [
          'If raw 24K gold parity equals $88.00/g and a certified 10g bar carries a 2.5% total premium, a modest 2.5% market rise brings you to breakeven. Retail jewelry with a 15% making markup requires far larger spot appreciation simply to recover initial fees.'
        ],
      },
      {
        h2: 'Essential Documentation Before Checkout',
        paragraphs: [
          'Always purchase from hallmark-verified dealers and retain an itemized tax invoice specifying net gram weight, purity fineness, serial number on sealed Assay cards, and separated workmanship fees.'
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة أبرز أدوات الاستثمار في الذهب من حيث النقاء والتكلفة والسيولة',
      headers: ['أداة الاستثمار', 'العيار الشائع', 'تكلفة المصنعية', 'ملاءمة الاستثمار'],
      rows: [
        ['السبائك المغلفة', '24K (999.9)', 'منخفضة (مع استرداد جزئي للغلاف)', 'ممتازة للادخار الطويل'],
        ['الجنيه الذهب', '21K (875.0)', 'منخفضة إلى متوسطة', 'ممتازة للتسييل المرن'],
        ['المشغولات الذهبية', '21K / 18K', 'مرتفعة غير مستردة', 'مناسبة للزينة لا للادخار البحت'],
        ['صناديق/أصول مرتبطة بالسبائك', 'معادل 24K', 'رسوم إدارة وساطة سنوية', 'مناسبة للمحافظ الاستثمارية المنظمة'],
      ],
    },
    tableEn: {
      caption: 'Comparison of Common Gold Investment Vehicles by Purity & Cost',
      headers: ['Vehicle', 'Typical Purity', 'Premium / Cost', 'Best Use Case'],
      rows: [
        ['Sealed Bullion Bars', '24K (999.9)', 'Low (1%–4%)', 'Long-term wealth preservation'],
        ['Gold Sovereign Coins', '21K / 22K', 'Low–Moderate', 'Flexible partial liquidity'],
        ['Retail Jewelry', '21K / 18K / 14K', 'High non-recoverable fees', 'Wearable use, not pure investment'],
        ['Allocated Bullion Funds', '995+ LBMA Good Delivery', 'Annual expense ratio + spread', 'Portfolio diversification'],
      ],
    },
    faqsAr: [
      { q: 'ما أفضل عيار للاستثمار في الذهب؟', a: 'عيار 24 (سبائك 999.9) وعيار 21 (الجنيه الذهب المغلف) هما الأفضل استثماريًا لانخفاض مصنعيتهما وسهولة تسييلهما.' },
      { q: 'متى يكون الاستثمار في الذهب مناسبًا؟', a: 'عند الرغبة في حفظ القوة الشرائية لمدخرات طويلة الأجل وليس عند الحاجة لأموال قد تُصرف خلال أسابيع قليلة.' },
      { q: 'هل السعر المعلن على الموقع يشمل المصنعية؟', a: 'لا؛ يعرض GoldPulse Live السعر الخام النقي ويمكنك احتساب المصنعية والضريبة عبر حاسبة المصنعية.' },
    ],
    faqsEn: [
      { q: 'Which karat is best for pure gold investment?', a: '24K (999.9) sealed bullion bars and standard 21K/22K sovereign coins offer the lowest unrecoverable fee drag.' },
      { q: 'How long should I hold physical gold?', a: 'Typically 18–36+ months so normal dealer buy/sell spreads and making fees do not erode short-term returns.' },
      { q: 'Does GoldPulse Live spot rate include retail making charges?', a: 'No. Displayed gram values reflect pure metal parity; use the Making Fee Calculator for full retail estimates.' },
    ],
    relatedLinks: [
      { labelAr: 'أسعار الذهب اليوم في مصر', labelEn: 'Egypt Live Gold Prices', path: '/gold-prices/egypt' },
      { labelAr: 'مركز السبائك والأوزان', labelEn: 'Gold Bullion Center', path: '/bullion' },
      { labelAr: 'حاسبة مصنعية الذهب', labelEn: 'Making Fee Calculator', path: '/tools/gold-making-fee' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'gold-bars-vs-gold-pound',
    category: 'gold',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث المعادن الثمينة والأسواق',
    authorRoleEn: 'Precious Metals & Market Research Unit',
    imageUrl: '/assets/goldprice/egyptian-gold-pound.webp',
    imageAltAr: 'مقارنة الجنيه الذهب عيار 21 مع سبائك الذهب عيار 24',
    imageAltEn: 'Comparison between 21K gold pound coin and 24K gold bullion bars',
    titleAr: 'الفرق بين السبائك الذهبية والجنيه الذهب: أيهما أفضل لك؟',
    titleEn: 'Gold Bullion Bars vs. Gold Pound Coins: Which Suits Your Strategy?',
    metaTitleAr: 'الفرق بين السبائك والجنيه الذهب من حيث العيار والمصنعية وإعادة البيع | نبض الذهب مباشر',
    metaTitleEn: 'Gold Bars vs. 21K Gold Pound: Purity, Fees & Liquidity | نبض الذهب مباشر',
    metaDescriptionAr: 'مقارنة دقيقة بالأرقام بين سبائك الذهب عيار 24 والجنيه الذهب 8 جرام عيار 21 من حيث درجة النقاء، المصنعية، الكاش باك، وسهولة التسييل.',
    metaDescriptionEn: 'Side-by-side comparison of 24K bullion bars and 8g 21K Gold Pound coins covering purity, making fees, cashback, and liquidity.',
    introAr: 'يحتار كثير من المدخرين في مصر والعالم العربي بين شراء سبائك الذهب عيار 24 أو شراء الجنيه الذهب عيار 21. كلاهما أداة ادخارية ممتازة مقارنة بالمشغولات، لكن الفارق يكمن في درجة النقاء، تكلفة الجرام الواحد عند الأوزان الصغيرة مقابل الكبيرة، ومرونة البيع الجزئي.',
    introEn: 'Investors frequently weigh 24K bullion bars against the 8g 21K Gold Pound. Both outperform jewelry for savings, yet differ in purity, fee efficiency by weight tier, and partial resale flexibility.',
    sectionsAr: [
      {
        h2: 'النقاء والوزن القياسي لكل من السبيكة والجنيه الذهب',
        paragraphs: [
          'السبيكة الذهبية الاستثمارية تُصك من عيار 24 بنقاء 999.9 بالألف وتتوافر بأوزان متدرجة من 1 جرام حتى 1 كيلوجرام. أما الجنيه الذهب القياسي في مصر فيزن 8 جرامات من عيار 21 بنقاء 875 بالألف (أي يحتوي على 7 جرامات من الذهب الخالص و1 جرام من النحاس والفضة لصلابة السبيكة).',
          'بسبب اختلاف العيار، فإن سعر الجنيه الذهب يعادل دائمًا 8 × سعر جرام عيار 21 + مصنعية الجنيه المعلنة.'
        ],
      },
      {
        h2: 'مقارنة عملية للمصنعية واسترداد الغلاف (الكاش باك)',
        paragraphs: [
          'عند شراء وزن 8 إلى 10 جرامات، تتقارب تكلفة المصنعية الإجمالية بين الجنيه الذهب المغلف وسبيكة 10 جرامات عيار 24 في أغلب العلامات التجارية المعتمدة بمصر. أما إذا تجاوز المبلغ ميزانية 31.1 جرامًا (أونصة) أو 50 و100 جرام، فإن مصنعية الجرام داخل السبيكة الواحدة الأكبر حجمًا تصبح أقل بكثير من شراء عدة جنيهات ذهبية متفرقة.'
        ],
        bullets: [
          'للميزانيات الصغيرة أو التي قد تحتاج لتسييل جزء محدد (نحو قيمة 8 جم 21): الجنيه الذهب أو نصف الجنيه (4 جم) عملي جدًا.',
          'للمبالغ الكبيرة والأفق الطويل: سبائك 31.1 جم و50 جم و100 جم عيار 24 تخفّض تكلفة الجرام إلى الحد الأدنى.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Purity & Weight Standards Compared',
        paragraphs: [
          'Investment gold bars are struck from 24K (999.9) pure gold in weights from 1g up to 1kg. The benchmark Egyptian Gold Pound weighs 8 grams of 21K gold (875 fineness — containing 7.00g of pure gold plus alloying copper/silver for durability).',
          'Accordingly, the raw Gold Pound rate always equals 8 × live 21K gram parity before sealed packaging and minting charges.'
        ],
      },
      {
        h2: 'Workmanship Scaling & Resale Liquidity',
        paragraphs: [
          'At smaller 8g–10g ticket sizes, sealed 21K Gold Pounds and 10g 24K bars carry nearly identical per-gram fees with partial cashback when kept sealed. Above 31.1g (1 troy ounce) or 50g+, single larger 24K bars offer measurably lower per-gram overhead.'
        ],
        bullets: [
          'Choose 8g 21K coins or 10g bars if you want modular cash-out flexibility.',
          'Choose 31.1g–100g 24K bars to minimize per-gram manufacturing cost on larger savings.',
        ],
      },
    ],
    tableAr: {
      caption: 'جدول مقارنة: سبيكة عيار 24 مقابل الجنيه الذهب عيار 21',
      headers: ['المعيار', 'السبيكة الذهبية', 'الجنيه الذهب'],
      rows: [
        ['العيار والنقاء', 'عيار 24 (999.9)', 'عيار 21 (875.0)'],
        ['الأوزان المتاحة', '1 جم – 1000 جم', '8 جم (وهناك نصف 4 جم وربع 2 جم)'],
        ['مصنعية الجرام', 'الأقل في الأوزان الكبيرة (31.1+ جم)', 'متقاربة مع سبيكة 10 جم عند الشراء المغلف'],
        ['الإعفاء/الضريبة', 'الأقرب لمعايير السبائك الاستثمارية', 'تُضاف مصنعية ودمغة الجنيه القياسي'],
      ],
    },
    tableEn: {
      caption: '24K Bullion Bars vs. 8g 21K Gold Pound',
      headers: ['Metric', '24K Gold Bar', '21K Gold Pound'],
      rows: [
        ['Purity', '999.9 / 1000 (24K)', '875.0 / 1000 (21K)'],
        ['Standard Weights', '1g to 1,000g', '8g (plus 4g half & 2g quarter)'],
        ['Per-Gram Cost', 'Lowest at 31.1g–100g+ sizes', 'Competitive at ~8g–16g tickets'],
        ['Liquidity', 'High across global & local dealers', 'Exceptionally high in Egyptian Al-Sagha'],
      ],
    },
    faqsAr: [
      { q: 'هل أخسر جزءًا من وزن الجنيه عند فتح الغلاف؟', a: 'وزن الذهب لا يتغير، لكن فتح الغلاف البلاستيكي الموثّق قد يضيع جزءًا من استرداد المصنعية (الكاش باك) لدى الشركة المصنّعة.' },
      { q: 'كم يساوي وزن الذهب الخالص في الجنيه الذهب؟', a: 'يحتوي الجنيه الذهب عيار 21 بوزن 8 جم على 7 جرامات من الذهب الخالص الصافي عيار 24.' },
      { q: 'أيهما أسرع في البيع بمصر؟', a: 'كلاهما يتمتع بسيولة فورية مرتفعة في محلات الصاغة طالما كان مدموغًا وبفاتورة رسمية.' },
    ],
    faqsEn: [
      { q: 'Does breaking a sealed package change the gold value?', a: 'The pure gold weight remains identical, though opening a manufacturer-sealed Assay card can forfeit partial cashback on the making fee.' },
      { q: 'How much pure 24K gold is inside an 8g 21K Gold Pound?', a: 'An 8g 21K (875) coin contains exactly 7.00g of pure fine gold (8 × 21 / 24).' },
      { q: 'Which resells faster in local markets?', a: 'Both enjoy immediate dealer liquidity when hallmarked and accompanied by an official invoice.' },
    ],
    relatedLinks: [
      { labelAr: 'أسعار السبائك والجنيه الذهب', labelEn: 'Bullion & Gold Pound Rates', path: '/bullion' },
      { labelAr: 'مؤشر الذهب في مصر', labelEn: 'Egypt Gold Index', path: '/gold-index' },
      { labelAr: 'دليل اختيار العيار المناسب', labelEn: 'Choosing the Right Karat', path: '/articles/how-to-choose-gold-karat' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'how-to-choose-gold-karat',
    category: 'gold',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 5,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث المعادن الثمينة والأسواق',
    authorRoleEn: 'Precious Metals & Market Research Unit',
    imageUrl: '/assets/goldprice/gold-silver-bullion.webp',
    imageAltAr: 'اختيار عيار الذهب المناسب حسب النقاء والصلابة والاستخدام',
    imageAltEn: 'Selecting the optimal gold karat based on purity, hardness, and goal',
    titleAr: 'كيف تختار عيار الذهب المناسب لهدفك؟',
    titleEn: 'How to Choose the Right Gold Karat for Investment or Jewelry',
    metaTitleAr: 'كيف تختار عيار الذهب المناسب للادخار أو الزينة؟ | نبض الذهب مباشر',
    metaTitleEn: 'How to Choose the Right Gold Karat (24K, 22K, 21K, 18K, 14K) | نبض الذهب مباشر',
    metaDescriptionAr: 'معايير اختيار عيار الذهب المناسب بين 24 و22 و21 و18 و14 تبعًا للاستخدام اليومي أو السبائك أو الهدايا مع جدول مقارنة النقاء والصلابة.',
    metaDescriptionEn: 'Clear decision criteria for choosing 24K, 22K, 21K, 18K, or 14K gold based on durability, purity, cultural market norms, and budget.',
    introAr: 'يعبّر مصطلح "العيار" (Karat) عن نسبة الذهب الخالص في السبيكة من أصل 24 جزءًا. اختيار العيار الصحيح يعتمد على ما إذا كنت تشتري ذهبًا للحفظ المالي البحت أم قطعة مجوهرات يومية تحتاج إلى صلابة وتصميم دقيق.',
    introEn: 'Karat measures gold purity out of 24 parts. Choosing the ideal karat depends on whether you are locking away pure savings or buying daily-wear jewelry that requires structural hardness.',
    sectionsAr: [
      {
        h2: 'قواعد سريعة لاختيار العيار الأمثل',
        paragraphs: [
          'الذهب عيار 24 شديد النعومة ولا يتحمل الصدمات والخدوش إذا صيغ في خواتم أو سلاسل رفيعة، لذا يُخصص للسبائك. أما إضافة النحاس والفضة بنسب دقيقة في عيارات 21 و18 فتمنح القطعة متانة عملية دون التضحية بالقيمة المعدنية الواضحة.'
        ],
        bullets: [
          'للادخار بالسبائك: عيار 24 (نقاء 99.99%).',
          'للجنيهات والشبكة والادخار الشائع بمصر والخليج: عيار 21 (87.5%) أو 22 (91.67%).',
          'للمجوهرات الحديثة والأحجار الكريمة والذهب الأبيض والروز: عيار 18 (75%) أو عيار 14 في أمريكا وأوروبا.',
        ],
      },
      {
        h2: 'الارتباط الجغرافي وثقافة السوق المحلية',
        paragraphs: [
          'من الذكاء اختيار العيار الأكثر رواجًا في بلد إقامتك ليسهل بيعه بأقل فارق سعر لاحقًا: عيار 21 متسيد في مصر والأردن والكويت والسعودية، وعيار 22 منتشر بقوة في الإمارات والهند والمملكة المتحدة، بينما يسود عيار 18 و14 في أوروبا والولايات المتحدة.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Quick Decision Framework by Purpose',
        paragraphs: [
          'Pure 24K gold is naturally malleable and prone to bending in everyday rings or clasps. Alloying with copper, silver, or palladium yields the mechanical strength required for jewelry while keeping transparent bullion parity.'
        ],
        bullets: [
          'Pure savings & bars: 24K (99.99% fine gold).',
          'Middle East bridal jewelry & sovereign coins: 21K (87.5%) or 22K (91.67%).',
          'Fine gemstone settings & modern daily wear: 18K (75%) or 14K (58.5%).',
        ],
      },
      {
        h2: 'Why Regional Liquidity Matters',
        paragraphs: [
          'Buying the benchmark karat of your local market avoids wide dealer discounts on resale: 21K leads Egypt, Saudi Arabia, and Kuwait; 22K leads the UAE and India; 18K and 14K dominate Europe and North America.'
        ],
      },
    ],
    tableAr: {
      caption: 'مصفوفة اختيار العيار المناسب حسب الاستخدام',
      headers: ['العيار', 'نسبة الذهب', 'الصلابة', 'أفضل استخدام'],
      rows: [
        ['24K', '99.99%', 'منخفضة (مرن)', 'سبائك الاستثمار والتحوط طويل الأجل'],
        ['22K', '91.67%', 'متوسطة', 'المصوغات الهندية والخليجية والعملات'],
        ['21K', '87.50%', 'جيدة', 'الجنيه الذهب والشبكة التقليدية بمصر والشرق الأوسط'],
        ['18K', '75.00%', 'مرتفعة', 'المجوهرات الإيطالية الحديثة وترصيع الألماس'],
      ],
    },
    tableEn: {
      caption: 'Gold Karat Selection Guide',
      headers: ['Karat', 'Purity', 'Hardness', 'Ideal Use'],
      rows: [
        ['24K', '99.99%', 'Soft', 'Investment bars and pure bullion holdings'],
        ['22K', '91.67%', 'Moderate', 'Gulf & South Asian jewelry and sovereign coins'],
        ['21K', '87.50%', 'Balanced', 'Egyptian & Arab bridal gold and 8g coins'],
        ['18K', '75.00%', 'High', 'Daily designer pieces and gemstone settings'],
      ],
    },
    faqsAr: [
      { q: 'هل الذهب عيار 18 يصدأ أو يتغير لونه؟', a: 'الذهب نفسه لا يصدأ، لكن النسبة الأكبر من المعادن المضافة في الأعيرة الأقل (مثل 14 و18) قد تتطلب تلميعًا دوريًا بسيطًا للحفاظ على اللمعان.' },
      { q: 'ما معيار دمغة عيار 21 في مصر؟', a: 'يحمل الرقم القياسي 875 بجانب ختم مصلحة دمغ المصوغات والموازين.' },
      { q: 'هل تختلف قيمة الجرام حسب اللون (الأصفر أم الأبيض)؟', a: 'القيمة الجوهرية للذهب تعتمد على العيار والوزن، لكن الطلاء بالروديوم للذهب الأبيض قد يرفع تكلفة المصنعية قليلًا.' },
    ],
    faqsEn: [
      { q: 'Does 18K gold lose value compared to 24K?', a: 'Per gram it contains 75% pure gold instead of 99.9%, priced proportionally at exactly 18/24 of the 24K spot price.' },
      { q: 'What stamp identifies 21K gold?', a: 'Look for the 875 purity hallmark alongside the national assay mark.' },
      { q: 'Are white gold and yellow gold of the same karat worth the same metal value?', a: 'Yes — both contain identical pure gold weight for the same karat, differing only in alloy metals and surface plating.' },
    ],
    relatedLinks: [
      { labelAr: 'ما الفرق بين عيار 18 و21 و24؟', labelEn: '18K vs 21K vs 24K Explained', path: '/articles/difference-between-18k-21k-24k-gold' },
      { labelAr: 'أسعار الذهب عيار 21 و24 في مصر', labelEn: 'Live Egypt 21K & 24K Rates', path: '/gold-prices/egypt' },
      { labelAr: 'أسعار الذهب في ألمانيا وأوروبا', labelEn: 'Gold Prices in Germany & Europe', path: '/gold-prices/germany' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'difference-between-18k-21k-24k-gold',
    category: 'gold',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث المعادن الثمينة والأسواق',
    authorRoleEn: 'Precious Metals & Market Research Unit',
    imageUrl: '/assets/goldprice/processed/golden-bull-clean.webp',
    imageAltAr: 'الفروق الدقيقة بين عيار 18 وعيار 21 وعيار 24 في الذهب',
    imageAltEn: 'Detailed comparison of 18K, 21K, and 24K gold purity and pricing',
    titleAr: 'ما الفرق بين الذهب عيار 18 و21 و24 بالأرقام والدمغة؟',
    titleEn: 'Difference Between 18K, 21K, and 24K Gold: Math, Purity & Pricing',
    metaTitleAr: 'ما الفرق بين عيار 18 و21 و24؟ النسبة والمعادلة واللون والدمغة | نبض الذهب مباشر',
    metaTitleEn: '18K vs 21K vs 24K Gold: Purity Ratios, Math & Hallmarks | نبض الذهب مباشر',
    metaDescriptionAr: 'شرح مبسط بالمعادلات الرياضية للفرق بين عيار 24 و21 و18 من حيث نسبة النقاء (999، 875، 750)، السعر، المتانة، والاستخدام الأمثل.',
    metaDescriptionEn: 'Mathematical breakdown of 24K (999), 21K (875), and 18K (750) gold: how each gram price is derived from spot bullion.',
    introAr: 'يمثل كل عيار نسبة مئوية ثابتة من الذهب الخالص داخل كل جرام. فهم هذه النسب يمكّنك من التحقق بنفسك خلال ثوانٍ مما إذا كان السعر المعروض في أي محل أو منصة متطابقًا حسابيًا مع عيار 24 العالمي.',
    introEn: 'Every gold karat corresponds to an exact mathematical fraction of fine gold per gram. Understanding these ratios lets you verify local 21K and 18K quotes directly from 24K spot rates in seconds.',
    sectionsAr: [
      {
        h2: 'المعادلة الرياضية لاحتساب كل عيار',
        paragraphs: [
          'سعر جرام عيار 24 الخام يُشتق من الأونصة العالمية عبر (XAU/USD × سعر الصرف ÷ 31.1034768). بعد ذلك يُحسب عيار 21 بضرب سعر عيار 24 × (21 ÷ 24) = 0.875، ويُحسب عيار 18 بضرب سعر عيار 24 × (18 ÷ 24) = 0.750.',
          'على سبيل المثال، إذا بلغ عيار 24 الخام 4,000 جنيه، فإن السعر المرجعي الخالص لعيار 21 يساوي 3,500 جنيه، ولعيار 18 يساوي 3,000 جنيه.'
        ],
      },
      {
        h2: 'اللون والدمغة والمصنعية',
        paragraphs: [
          'كلما ارتفع العيار مال اللون إلى الأصفر الدافئ الغني وانخفضت الصلابة؛ لذلك تحمل مشغولات عيار 18 تصاميم هندسية أكثر دقة مع مصنعية أعلى نسبيًا مقارنة بعيار 21 التقليدي أو سبائك 24.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Exact Formula Linking 24K, 21K, and 18K Prices',
        paragraphs: [
          'Once 24K gram parity is established via (XAU/USD × Local FX ÷ 31.1034768), 21K equals 24K × 0.875 and 18K equals 24K × 0.750.',
          'For instance, at a 24K benchmark of $100.00/g, pure metal parity for 21K is exactly $87.50/g and 18K is $75.00/g before retail workmanship.'
        ],
      },
      {
        h2: 'Alloy Composition, Color & Hallmark Stamps',
        paragraphs: [
          'Higher gold concentration gives 24K and 21K a richer deep yellow hue and softer texture, whereas 25% alloy metals in 18K create superior scratch resistance and allow white or rose gold finishes.'
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة عيار 18 و21 و24 عند سعر افتراضي 4,000 جم/عيار 24',
      headers: ['العيار', 'الكسر الحسابي', 'رقم الدمغة', 'القيمة المثاليه لـ 1 جرام'],
      rows: [
        ['عيار 24', '24 / 24 (100%)', '999 / 999.9', '4,000'],
        ['عيار 21', '21 / 24 (87.5%)', '875', '3,500'],
        ['عيار 18', '18 / 24 (75.0%)', '750', '3,000'],
      ],
    },
    tableEn: {
      caption: 'Numeric Comparison at an Illustrative $100/g 24K Benchmark',
      headers: ['Karat', 'Purity Ratio', 'Assay Stamp', 'Metal Parity / Gram'],
      rows: [
        ['24K', '24 / 24 (100%)', '999 / 999.9', '$100.00'],
        ['21K', '21 / 24 (87.5%)', '875', '$87.50'],
        ['18K', '18 / 24 (75.0%)', '750', '$75.00'],
      ],
    },
    faqsAr: [
      { q: 'كم يساوي عيار 21 بالنسبة لعيار 24؟', a: 'يعادل 87.5% من قيمة جرام عيار 24.' },
      { q: 'هل يختلف سعر بيع عيار 18 وعيار 21 عند الصائغ؟', a: 'يُباع كل عيار وفق نسبة الذهب الخالص الفعلية فيه مع خصم هامش التداول المعتاد (Spread) دون خسارة في قيمة المعدن نفسه.' },
      { q: 'ما أعلى عيار شائع للسبائك؟', a: 'عيار 24 بنقاء 999.9 بالألف هو المعيار الاستثماري الأعلى للسبائك.' },
    ],
    faqsEn: [
      { q: 'Does 18K contain 75% gold everywhere globally?', a: 'Yes. 18/24 = 75.0% pure gold is a universal metallurgical standard (stamp 750).' },
      { q: 'Is 21K better than 18K for resale?', a: 'In MENA markets 21K is the most liquid retail standard, though both retain exact proportional value of their fine gold content.' },
      { q: 'Why does 24K cost more per gram?', a: 'Because each gram of 24K contains 14.3% more pure gold than 21K and 33.3% more than 18K.' },
    ],
    relatedLinks: [
      { labelAr: 'أسعار الذهب عيار 21 و18 و24 اليوم', labelEn: 'Live 24K/21K/18K Rates', path: '/gold-prices/egypt' },
      { labelAr: 'حاسبة تحويل العيارات والوزن', labelEn: 'Gold Karat Calculator', path: '/tools' },
      { labelAr: 'كيف تحسب مصنعية الذهب؟', labelEn: 'Making Fee Guide', path: '/articles/how-to-calculate-gold-making-fee' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'how-to-calculate-gold-making-fee',
    category: 'gold',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث المعادن الثمينة والأسواق',
    authorRoleEn: 'Precious Metals & Market Research Unit',
    imageUrl: '/assets/goldprice/academy-calculator-models.webp',
    imageAltAr: 'حساب مصنعية الذهب والدمغة والضريبة خطوة بخطوة',
    imageAltEn: 'Step-by-step calculation of gold workmanship fees, stamping, and VAT',
    titleAr: 'كيف تحسب مصنعية الذهب والدمغة والضريبة بدقة قبل الشراء؟',
    titleEn: 'How to Calculate Gold Making Fees, Stamping & VAT Accurately',
    metaTitleAr: 'كيف تحسب مصنعية الذهب والدمغة والضريبة؟ المعادلة وأمثلة عملية | نبض الذهب مباشر',
    metaTitleEn: 'How to Calculate Gold Making Fees & VAT Before Buying | نبض الذهب مباشر',
    metaDescriptionAr: 'تعلّم معادلة حساب مصنعية الذهب والدمغة والضريبة على الجرام والقطعة الكاملة لتجنب دفع تكاليف خفية عند الشراء من الصاغة.',
    metaDescriptionEn: 'Learn the exact formula for computing per-gram gold workmanship fees, assay stamps, and VAT so you never overpay at retail jewelers.',
    introAr: 'المصنعية هي الأجرة التي يتقاضاها المصنع والتاجر نظير تحويل الذهب الخام إلى سبيكة مدموغة أو قطعة مجوهرات جاهزة. معرفتك لكيفية فصل السعر الخام عن المصنعية والضريبة تحميك من التقديرات المبهمة وتجعلك تتفاوض على أساس واضح.',
    introEn: 'Making fees compensate manufacturers and retailers for refining, assaying, and crafting raw bullion into finished bars or jewelry. Knowing how to separate raw metal value from fees keeps retail pricing transparent.',
    sectionsAr: [
      {
        h2: 'المعادلة الكاملة لإجمالي فاتورة الشراء',
        paragraphs: [
          'تُحسب الفاتورة العادلة وفق الصيغة: الإجمالي = الوزن بالجرام × (سعر الجرام الخام للعيار المختار + المصنعية لكل جرام + رسوم الدمغة والضريبة المطبقة على المصنعية).',
          'على سبيل المثال، عند شراء قطعة عيار 21 بوزن 12 جرامًا وكان سعر الجرام الخام 3,600 ج.م والمصنعية الشاملة للدمغة والضريبة 160 ج.م/جم: تكلفة الذهب الخام = 43,200 ج.م، والمصنعية الإجمالية = 1,920 ج.م، ليصبح الإجمالي العادل 45,120 ج.م.'
        ],
      },
      {
        h2: 'أين يمكنك فحص المصنعية تلقائيًا؟',
        paragraphs: [
          'استخدم حاسبة مصنعية الذهب داخل GoldPulse Live التي تجلب أحدث سعر جرام خام وتتيح لك إدخال وزن القطعة ومصنعيتها لتظهر لك نسبة المصنعية المئوية وفترة التعادل التقديرية.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Complete Retail Invoice Formula',
        paragraphs: [
          'Total Invoice = Gram Weight × (Live Raw Gram Parity for Chosen Karat + Per-Gram Making Charge + Hallmarking & Applicable Tax on Workmanship).',
          'For example, buying a 12g 21K piece at $78.00/g metal parity plus $5.00/g total workmanship/stamp yields $936.00 gold value + $60.00 fee = $996.00 fair total.'
        ],
      },
      {
        h2: 'Using the Interactive Making-Fee Calculator',
        paragraphs: [
          'GoldPulse Live pulls real-time spot parity into the Making Fee Calculator so you can audit dealer quotes instantly and verify what percentage premium you are paying over pure gold.'
        ],
      },
    ],
    tableAr: {
      caption: 'مثال تطبيقي لفصل السعر الخام عن المصنعية (وزن 10 جم)',
      headers: ['نوع القطعة', 'السعر الخام', 'المصنعية والدمغة التقديرية', 'النسبة المئوية للرسوم'],
      rows: [
        ['سبيكة 10 جم عيار 24', '42,000 ج.م', '650 – 850 ج.م', '1.5% – 2.0%'],
        ['مشغولات بسيطة عيار 21', '36,750 ج.م', '1,200 – 1,800 ج.م', '3.3% – 4.9%'],
        ['مشغولات فاخرة عيار 18', '31,500 ج.م', '2,000 – 3,000 ج.م', '6.3% – 9.5%'],
      ],
    },
    tableEn: {
      caption: 'Fee Drag Comparison on an Illustrative 10g Purchase',
      headers: ['Item Type', 'Premium Range (%)', 'Recoverability on Resale', 'Cost Efficiency'],
      rows: [
        ['10g Sealed 24K Bar', '1.5% – 2.5%', 'Partial Cashback if Sealed', 'High'],
        ['Classic 21K Jewelry', '3.5% – 5.5%', 'Unrecoverable', 'Moderate'],
        ['Designer 18K Jewelry', '7.0% – 15.0%+', 'Unrecoverable', 'Low (Wearable luxury)'],
      ],
    },
    faqsAr: [
      { q: 'هل تُحسب ضريبة القيمة المضافة في مصر على قيمة الذهب أم المصنعية؟', a: 'تُطبق الضريبة وفق التشريع المعمول به على قيمة المصنعية وليس على قيمة الذهب الخام نفسه.' },
      { q: 'هل تعود المصنعية عند البيع؟', a: 'مصنعية المشغولات لا تُسترد عند البيع، بينما ترد شركات السبائك المعتمدة جزءًا من مصنعية السبيكة (الكاش باك) بشرط بقاء الغلاف سليمًا.' },
      { q: 'كيف أعرف أن التاجر يبالغ في السعر؟', a: 'اطرح (السعر الخام المعلن في GoldPulse Live × الوزن) من إجمالي عرض السعر لتظهر لك قيمة المصنعية الصافية للجرام فورًا.' },
    ],
    faqsEn: [
      { q: 'How can I verify if a dealer is overcharging on making fees?', a: 'Multiply the GoldPulse Live live gram parity by exact net weight, subtract that from the total retail quote, and divide by weight to inspect true making fee per gram.' },
      { q: 'Are making charges refunded when reselling gold?', a: 'Usually no for jewelry; sealed Assay bullion bars may qualify for partial manufacturer cashback if unopened.' },
      { q: 'Should I pay making fees on used scrap gold?', a: 'Used gold typically carries lower or zero making premium, making spot parity inspection even more important.' },
    ],
    relatedLinks: [
      { labelAr: 'جرّب حاسبة مصنعية الذهب الآن', labelEn: 'Open Making Fee Calculator', path: '/tools/gold-making-fee' },
      { labelAr: 'الفرق بين عيار 18 و21 و24', labelEn: '18K vs 21K vs 24K Guide', path: '/articles/difference-between-18k-21k-24k-gold' },
      { labelAr: 'أخطاء شائعة عند شراء الذهب', labelEn: 'Common Gold Buying Mistakes', path: '/articles/common-mistakes-buying-gold' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'how-to-buy-gold-safely',
    category: 'gold',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 5,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث المعادن الثمينة والأسواق',
    authorRoleEn: 'Precious Metals & Market Research Unit',
    imageUrl: '/assets/goldprice/gold-bullion-weights.webp',
    imageAltAr: 'شراء الذهب بأمان مع التحقق من الدمغة والفاتورة',
    imageAltEn: 'Safe gold purchasing checklist verifying assay hallmarks and invoices',
    titleAr: 'كيف تشتري الذهب بأمان؟ قائمة الفحص قبل الدفع',
    titleEn: 'How to Buy Gold Safely: Hallmarks, Assay Seals & Dealer Checks',
    metaTitleAr: 'كيف تشتري الذهب بأمان؟ فحص الدمغة والفاتورة والسبائك | نبض الذهب مباشر',
    metaTitleEn: 'How to Buy Gold Safely: Essential Verification Checklist | نبض الذهب مباشر',
    metaDescriptionAr: 'خطوات عملية لفحص دمغة مصلحة الموازين، التأكد من الرقم التسلسلي للسبائك المغلفة، وضمان الحصول على فاتورة قانونية معتمدة.',
    metaDescriptionEn: 'Step-by-step safety checklist for verifying official hallmarks, Assay card serial numbers, calibrated weights, and legal dealer invoices.',
    introAr: 'شراء الذهب صفقة مالية عالية القيمة تتطلب انضباطًا بسيطًا يحميك من الغش التجاري أو صعوبات إعادة البيع لاحقًا. الاعتماد على السمع أو الصفقات العشوائية عبر أشخاص غير مرخصين أكبر مخاطرة يمكن تجنبها بقائمة فحص من 5 نقاط.',
    introEn: 'Buying physical gold demands straightforward due diligence to protect against counterfeit bars, unhallmarked scrap, and future resale disputes.',
    sectionsAr: [
      {
        h2: 'قائمة الفحص الخماسية في متجر الصاغة',
        paragraphs: ['قبل تسليم المبلغ المالي، تحقق من العناصر الخمسة التالية أمام البائع دون حرج:'],
        bullets: [
          '1. اختيار تاجر مرخص وموثوق السجل التجاري (يمكنك استعراض متاجر الصاغة المعتمدة في دليل المنصة).',
          '2. فحص الدمغة الرسمية بالعين المكبرة (مثل دمغة مصلحة الدمغ والموازين في مصر أو رقم العيار 999.9/875/750).',
          '3. للسبائك: مطابقة الرقم التسلسلي على السبيكة مع الرقم المطبوع على بطاقة الفحص (Assay Card) وسلامة التغليف ضد العبث.',
          '4. الوزن على ميزان رقمي معاير خالٍ من وزن العلبة أو الفصوص المستقلة إن كانت غير مشمولة بالاتفاق.',
          '5. استلام فاتورة رسمية تحتوي على: اسم المحل، الرقم الضريبي، التاريخ، الوزن الصافي، العيار، سعر الجرام والمصنعية، وختم التاجر.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Five-Point In-Store Verification Checklist',
        paragraphs: ['Always complete these five objective checks before settling payment:'],
        bullets: [
          'Buy exclusively from licensed bullion dealers or verified retail stores.',
          'Inspect assay hallmarks (999.9, 916, 875, 750) and manufacturer mint stamps.',
          'Match bar serial numbers with tamper-evident Assay certificates.',
          'Verify net weight on a calibrated digital scale excluding packaging.',
          'Secure an itemized invoice showing dealer tax ID, date, weight, purity, and fee breakdown.',
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة علامات الأمان للسبائك والمشغولات',
      headers: ['عنصر الفحص', 'ما يجب التأكد منه', 'المخاطرة عند الإهمال'],
      rows: [
        ['الدمغة الرسمية', 'وضوح رقم العيار (999/875/750) وختم الجهة الرقابية', 'رفض أو خصم كبير عند البيع'],
        ['التغليف والرقم التسلسلي', 'تطابق الرقم وسلامة حواف الكارت الحراري', 'فقدان الكاش باك والحاجة لفحص فني'],
        ['الفاتورة الرسمية', 'بيان السجل والوزن والمبلغ تفصيلاً', 'مشاكل قانونية وصعوبة البيع لاحقًا'],
      ],
    },
    tableEn: {
      caption: 'Gold Safety Verification Matrix',
      headers: ['Checkpoint', 'What to Verify', 'Risk if Skipped'],
      rows: [
        ['Official Hallmark', 'Clear purity stamp (999/875/750) + assay seal', 'Heavy resale haircut'],
        ['Tamper Seal', 'Matching serial number & intact blister pack', 'Loss of buyback guarantee'],
        ['Tax Invoice', 'Dealer registration, net grams, exact karat', 'Refusal by regulated buyers'],
      ],
    },
    faqsAr: [
      { q: 'هل يكفي التحويل الإلكتروني بديلًا عن الفاتورة؟', a: 'التحويل يثبت الدفع، لكنه لا يثبت الوزن والعيار والدمغة؛ لذا الفاتورة الورقية أو الإلكترونية التفصيلية ضرورية.' },
      { q: 'هل يمكن اختبار السبيكة دون فتح غلافها؟', a: 'تستخدم محلات الصاغة الكبرى أجهزة التحليل الطيفي XRF والموجات فوق الصوتية للفحص دون إتلاف الغلاف.' },
      { q: 'هل شراء الذهب أونلاين آمن؟', a: 'فقط من المنصات والشركات المعتمدة ذات السجل التجاري الواضح والشحن المؤمّن بالكامل.' },
    ],
    faqsEn: [
      { q: 'Can sealed bars be tested without breaking packaging?', a: 'Yes, reputable bullion desks use non-destructive ultrasonic and XRF analyzers through sealed Assay cards.' },
      { q: 'Is bank transfer proof enough without a paper invoice?', a: 'No — payment proof does not document net weight or purity; always keep the itemized receipt.' },
      { q: 'What is the safest entry format for first-time buyers?', a: 'Sealed 5g or 10g 24K bars or 8g 21K coins from established commercial dealers.' },
    ],
    relatedLinks: [
      { labelAr: 'متاجر الصاغة المعتمدة في مصر', labelEn: 'Verified Gold Stores Directory', path: '/al-sagha/stores' },
      { labelAr: 'كيفية تخزين السبائك وحفظها', labelEn: 'How to Store Bullion Safely', path: '/articles/how-to-store-gold-bullion' },
      { labelAr: 'تطبيق نبض الذهب مباشر للأسعار المباشرة', labelEn: 'Download GoldPulse Live App', path: '/app' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'is-gold-good-for-saving',
    category: 'gold',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث المعادن الثمينة والأسواق',
    authorRoleEn: 'Precious Metals & Market Research Unit',
    imageUrl: '/assets/goldprice/processed/earth-globe-clean.webp',
    imageAltAr: 'دور الذهب في حفظ القوة الشرائية ومواجهة التضخم',
    imageAltEn: 'Gold as a long-term savings hedge against inflation and FX erosion',
    titleAr: 'هل الذهب وسيلة مناسبة للادخار وحفظ القيمة؟',
    titleEn: 'Is Gold a Good Vehicle for Long-Term Saving & Purchasing Power?',
    metaTitleAr: 'هل الذهب مناسب للادخار؟ المزايا والعيوب ومتى يكون خيارًا صحيحًا | نبض الذهب مباشر',
    metaTitleEn: 'Is Gold Good for Saving? Pros, Risks & Horizon Analysis | نبض الذهب مباشر',
    metaDescriptionAr: 'تحليل موضوعي لدور الذهب في الادخار ومواجهة التضخم وتقلبات العملة مقابل النقد والشهادات، دون وعود مضللة بالأرباح.',
    metaDescriptionEn: 'Balanced assessment of gold for household savings: inflation protection vs. short-term volatility and zero yield.',
    introAr: 'يُنظر إلى الذهب تقليديًا باعتباره درعًا ضد تآكل قيمة العملة الورقية؛ لكن التقييم المالي الرشيد يقتضي النظر إلى الجانبين معًا: متى ينجح الذهب في حفظ الثروة، ومتى قد لا يناسب احتياجاتك النقدية القريبة.',
    introEn: 'Gold has historically functioned as a store of purchasing power against currency debasement, yet rational saving requires examining both its hedging strengths and its short-term limitations.',
    sectionsAr: [
      {
        h2: 'نقاط قوة الذهب كوعاء ادخاري',
        paragraphs: [
          'على عكس العملات الورقية التي تتعرض لطباعة نقدية وتضخم مستمر، يتميز المعروض السنوي من الذهب بنمو بطيء ومكلف تعدينيًا، مما يحفظ قدرته الشرائية على المدى المتوسط والطويل ويوفر سيولة عالمية عالية يمكن تحويلها لأي عملة في العالم.'
        ],
      },
      {
        h2: 'الحدود والتحديات التي يجب معرفتها',
        paragraphs: [
          'الذهب ليس استثمارًا خاليًا من التذبذب؛ قد يتراجع سعره بالدولار لعدة أشهر عند رفع أسعار الفائدة الحقيقية الأمريكية. كما أن البيع السريع خلال شهور قليلة يُعرّض المدخر لخسارة فرق البيع والشراء والمصنعية. إضافة إلى ذلك، لا يمنح الذهب فوائد شهرية لمن يعتمد على الدخل الدوري.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Why Savers Use Gold',
        paragraphs: [
          'Finite geological supply and universal acceptance make physical gold resilient against long-term currency depreciation and geopolitical shocks.'
        ],
      },
      {
        h2: 'Key Limitations to Keep in Mind',
        paragraphs: [
          'Gold pays no cash yield and fluctuates in USD terms when real interest rates rise. Treat gold as a multi-year reserve alongside an emergency cash buffer rather than short-term spending money.'
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة موضوعية بين الادخار في الذهب والنقد والعقار',
      headers: ['أداة الادخار', 'الحماية من التضخم', 'عائد دوري', 'سرعة التسييل'],
      rows: [
        ['الذهب (سبائك/جنيه)', 'قوية على المدى الطويل', 'لا يوجد (عائد سعري فقط)', 'سريعة جدًا'],
        ['الودائع النقدية', 'متفاوتة حسب الفائدة الحقيقية', 'فائدة دورية ثابتة', 'فورية'],
        ['العقار', 'قوية تاريخيًا', 'عائد إيجاري', 'بطيئة وتتطلب سيولة مرتفعة'],
      ],
    },
    tableEn: {
      caption: 'Objective Savings Role Comparison',
      headers: ['Asset', 'Inflation Hedge', 'Cash Yield', 'Liquidity'],
      rows: [
        ['Physical Gold', 'Strong multi-year record', 'None', 'Very high'],
        ['Cash / Deposits', 'Depends on real rate spread', 'Interest income', 'Immediate'],
        ['Real Estate', 'Strong long-term', 'Rental yield', 'Slow'],
      ],
    },
    faqsAr: [
      { q: 'ما الحد الأدنى للمدة المناسبة للادخار في الذهب؟', a: 'يُفضل التخطيط للاحتفاظ به لمدة لا تقل عن 1 إلى 3 سنوات لتجاوز أثر المصنعية والتذبذب القصير.' },
      { q: 'هل تحجب زكاة الذهب عن المدخرات؟', a: 'تجب الزكاة بنسبة 2.5% عند بلوغ النصاب (ما يعادل 85 جرام ذهب خالص عيار 24) وحولان الحول القمري للذهب المدخر، ويمكنك حسابها عبر حاسبة زكاة الذهب.' },
      { q: 'هل أضع كل مدخراتي في الذهب؟', a: 'التنويع هو القاعدة الأهم؛ احتفظ بصندوق طوارئ نقدي أولًا ثم وزع الفائض الاستثماري وفق أهدافك.' },
    ],
    faqsEn: [
      { q: 'Should emergency funds be held in gold?', a: 'Keep immediate 3–6 month living expenses in liquid cash so you are never forced to sell gold during a dip.' },
      { q: 'Does Gold Zakat apply to saved bullion?', a: 'Yes, once total pure gold equivalent reaches 85g of 24K and completes one lunar year (2.5% due).' },
      { q: 'Can gold prices fall after buying?', a: 'Yes. Spot gold fluctuates daily with US dollar yields and macro news, so staged accumulation helps.' },
    ],
    relatedLinks: [
      { labelAr: 'حاسبة زكاة الذهب الشرعية (نصاب 85 جم)', labelEn: 'Gold Zakat Calculator', path: '/tools/gold-zakat' },
      { labelAr: 'ما العوامل المؤثرة في سعر الذهب؟', labelEn: 'Factors Affecting Gold Price', path: '/articles/factors-affecting-gold-price' },
      { labelAr: 'أسعار الذهب في السعودية والكويت ومصر', labelEn: 'Regional Gold Markets', path: '/gold-prices' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'factors-affecting-gold-price',
    category: 'gold',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث المعادن الثمينة والأسواق',
    authorRoleEn: 'Precious Metals & Market Research Unit',
    imageUrl: '/assets/goldprice/processed/earth-globe-clean.webp',
    imageAltAr: 'العوامل الاقتصادية التي تحرك أسعار الذهب عالميًا ومحليًا',
    imageAltEn: 'Macroeconomic factors driving global and local gold prices',
    titleAr: 'ما العوامل التي تؤثر على سعر الذهب عالميًا ومحليًا؟',
    titleEn: 'What Factors Affect Gold Prices Globally and Locally?',
    metaTitleAr: 'العوامل المؤثرة في سعر الذهب عالميًا ومحليًا (الفائدة والدولار والتضخم) | نبض الذهب مباشر',
    metaTitleEn: 'Key Drivers of Gold Prices: Real Yields, Fed Policy & FX | نبض الذهب مباشر',
    metaDescriptionAr: 'تحليل المحركات الرئيسية لأسعار الذهب: الفيدرالي الأمريكي، العوائد الحقيقية، مؤشر الدولار DXY، احتياطيات البنوك المركزية، وسعر الصرف المحلي.',
    metaDescriptionEn: 'Understand what moves XAU/USD and local gold rates: Federal Reserve real rates, DXY dollar strength, central bank buying, and domestic FX.',
    introAr: 'لا يتحرك سعر الذهب عشوائيًا؛ فالسعر المحلي في بلدك هو حاصل ضرب متغيرين واضحين: سعر الأونصة العالمي (XAU/USD) × سعر صرف عملتك أمام الدولار، إضافة لتوازن العرض والطلب المحلي. فهم محركات كل متغير يمنحك رؤية شاملة للسوق.',
    introEn: 'Gold prices reflect two clear equations: international XAU/USD spot drivers plus your local USD exchange rate and physical dealer spreads.',
    sectionsAr: [
      {
        h2: '1. أسعار الفائدة الحقيقية وسياسة الفيدرالي الأمريكي',
        paragraphs: [
          'العامل الاقتصادي الأقوى تاريخيًا لحركة XAU/USD هو العائد الحقيقي على سندات الخزانة الأمريكية (العائد الاسمي مطروحًا منه توقعات التضخم). عندما تنخفض العوائد الحقيقية أو تتجه البنوك المركزية لخفض الفائدة، تقل تكلفة الفرصة البديلة للحيازة فيتحسن طلب الذهب.'
        ],
      },
      {
        h2: '2. مؤشر الدولار DXY والبنوك المركزية وسعر الصرف المحلي',
        paragraphs: [
          'يرتبط الدولار القوي بضغط هبوطي نسبي على الذهب المقوم بالدولار، بينما تدعم مشتريات البنوك المركزية القياسية الطلب الهيكلي. أما محليًا في دول مثل مصر، فقد يرتفع سعر الذهب المحلي حتى مع ثبات الأونصة عالميًا إذا ارتفع سعر صرف USD/EGP.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Real Yields, DXY & Central Bank Reserve Diversification',
        paragraphs: [
          'Lower real US Treasury yields reduce the opportunity cost of holding non-yielding bullion, supporting XAU/USD. Simultaneously, central bank gold accumulation provides long-term structural demand.'
        ],
      },
      {
        h2: 'Local FX Impact on Domestic Gram Rates',
        paragraphs: [
          'Even if international XAU/USD stays flat, any shift in USD/EGP, EUR/USD, or local monetary policy immediately reprices local gold karats.'
        ],
      },
    ],
    tableAr: {
      caption: 'تأثير المتغيرات الرئيسية على حركة الذهب',
      headers: ['المتغير الاقتصادي', 'الاتجاه المرجح لـ XAU/USD عند الصعود', 'التفسير الاقتصادي'],
      rows: [
        ['عوائد السندات الحقيقية', 'ضغط هبوطي نسبي', 'زيادة جاذبية العوائد النقدية على حساب الذهب'],
        ['التوترات الجيوسياسية والتضخم', 'دعم صعودي', 'زيادة الطلب التحوطي على الملاذات الآمنة'],
        ['سعر صرف الدولار محليًا', 'ارتفاع مباشر بالسعر المحلي', 'نفس الأونصة تساوي وحدات عملة محلية أكثر'],
      ],
    },
    tableEn: {
      caption: 'Macro Drivers & Typical Directional Relationship',
      headers: ['Driver', 'When Rising, Gold Often...', 'Reason'],
      rows: [
        ['US Real Interest Rates', 'Faces downward pressure', 'Higher opportunity cost of zero-yield bullion'],
        ['Inflation / Geopolitical Risk', 'Finds safe-haven demand', 'Capital rotates toward hard stores of value'],
        ['Local USD Exchange Rate', 'Rises in local currency', 'Same USD ounce converts into more local units'],
      ],
    },
    faqsAr: [
      { q: 'لماذا يرتفع الذهب في مصر أحيانًا رغم ثبات السعر العالمي؟', a: 'بسبب تحرك سعر صرف الدولار مقابل الجنيه أو تغير توازنات العرض والطلب بالصاغة المحلية.' },
      { q: 'ما أهم خبر أمريكي يحرك أوقية الذهب؟', a: 'قرارات الفيدرالي الأمريكي ومؤشر التضخم CPI وتقرير الوظائف NFP وعوائد السندات.' },
      { q: 'هل مشتريات البنوك المركزية مؤثرة فعلاً؟', a: 'نعم، تشير تقارير مجلس الذهب العالمي إلى أن طلب البنوك المركزية أصبح دعامة أساسية للسوق العالمي.' },
    ],
    faqsEn: [
      { q: 'Why can local gold rise even when global gold dips slightly?', a: 'A larger percentage weakening in the local currency against USD can outweigh a small dip in XAU/USD.' },
      { q: 'Which US releases move XAU/USD most?', a: 'Federal Reserve FOMC policy statements, US CPI inflation, and Non-Farm Payrolls (NFP).' },
      { q: 'Where can I track both XAU/USD and USD/EGP together?', a: 'Directly on GoldPulse Live Home, /gold-index, and /forex/usd-egp.' },
    ],
    relatedLinks: [
      { labelAr: 'سعر الدولار وتأثيره على الذهب (USD/EGP)', labelEn: 'USD/EGP Gold Parity', path: '/forex/usd-egp' },
      { labelAr: 'مؤشر الذهب ومؤشر الدولار DXY', labelEn: 'Gold Index & DXY', path: '/gold-index' },
      { labelAr: 'الفرق بين الذهب المحلي والعالمي', labelEn: 'Local vs. Global Gold Price', path: '/articles/local-vs-global-gold-price' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'how-to-read-gold-index',
    category: 'gold',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 5,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث المعادن الثمينة والأسواق',
    authorRoleEn: 'Precious Metals & Market Research Unit',
    imageUrl: '/assets/goldprice/processed/earth-globe-clean.webp',
    imageAltAr: 'شرح مؤشر الذهب العالمي ومؤشر الذهب في مصر',
    imageAltEn: 'How to interpret the global and Egyptian Gold Index effectively',
    titleAr: 'كيف تقرأ مؤشر الذهب وتفهم اتجاه السوق؟',
    titleEn: 'How to Read the Gold Index & Multi-Currency Benchmarks',
    metaTitleAr: 'كيف تقرأ مؤشر الذهب؟ شرح XAU/USD ومؤشر الذهب في مصر | نبض الذهب مباشر',
    metaTitleEn: 'How to Read the Gold Index (XAU/USD, DXY & Local Parity) | نبض الذهب مباشر',
    metaDescriptionAr: 'تعرف على قراءة مؤشر الذهب العالمي ومؤشر الذهب في مصر، وكيفية مقارنة أداء الذهب أمام الدولار واليورو والجنيه المصري قبل اتخاذ أي قرار.',
    metaDescriptionEn: 'Learn to read GoldPulse Live’s Gold Index across USD, EUR, EGP, SAR, and KWD, plus how DXY and momentum readings fit together.',
    introAr: 'قراءة مؤشر الذهب تساعدك على الخروج من النظرة الضيقة بسعر الجرام اليوم فقط إلى فهم الصورة الكاملة: هل الصعود ناتج عن قوة عالمية حقيقية في المعدن الأصفر أم عن ضعف في عملة بعينها فقط؟',
    introEn: 'Reading a multi-currency Gold Index clarifies whether a local rally reflects true global bullion strength or purely local currency depreciation.',
    sectionsAr: [
      {
        h2: 'ثلاث ركائز داخل صفحة مؤشر الذهب',
        paragraphs: [
          '1. السعر المرجعي للأونصة XAU/USD: يقيس الطلب العالمي الصافي على المعدن بالدولار الأمريكي.',
          '2. جدول التكافؤ بالعملات (USD، EUR، GBP، EGP، SAR، AED، KWD): يوضح إن كان الذهب يصعد عالميًا أمام جميع العملات معًا أم أمام عملة واحدة فقط.',
          '3. علاقة XAU/USD مع مؤشر الدولار DXY ونبض الزخم اللحظي لقياس حرارة الاتجاه.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Three Signals Inside the Gold Index',
        paragraphs: [
          'Compare XAU/USD spot, multi-currency gram equivalents (EUR, GBP, EGP, SAR, KWD), and the DXY Dollar Index together. Broad simultaneous gains across USD, EUR, and GBP signal genuine global bullion demand.'
        ],
      },
    ],
    tableAr: {
      caption: 'دليل تفسير إشارات مؤشر الذهب',
      headers: ['السيناريو على المؤشر', 'الدلالة التحليلية'],
      rows: [
        ['صعود XAU/USD بالتزامن مع صعود السعر باليورو والإسترليني والجنيه', 'اتجاه صعودي عالمي أصيل للذهب'],
        ['استقرار XAU/USD مع صعود الجرام بعملة محلية واحدة فقط', 'تغيّر محركه سعر الصرف المحلي لا المعدن العالمي'],
        ['صعود قوي في DXY مع تراجع XAU/USD', 'ضغط نقدي من الدولار الأمريكي على الأوقية'],
      ],
    },
    tableEn: {
      caption: 'Interpreting Gold Index Cross-Currency Signals',
      headers: ['Index Pattern', 'Analytical Meaning'],
      rows: [
        ['XAU/USD + XAU/EUR + XAU/EGP all rising', 'Genuine global bullion rally'],
        ['XAU/USD flat while local EGP gram rises', 'Driven by domestic FX movement'],
        ['DXY surging while XAU/USD pulls back', 'Strong USD yield/currency headwind'],
      ],
    },
    faqsAr: [
      { q: 'أين أتابع مؤشر الذهب مباشرًا؟', a: 'عبر صفحة مؤشر الذهب المخصصة /gold-index على موقع وتطبيق نبض الذهب مباشر.' },
      { q: 'ما علاقة مؤشر الدوﻻر DXY بمؤشر الذهب؟', a: 'علاقة عكسية في أغلب الدورات الاقتصادية؛ ضعف الدولار يدعم تسعير الأونصة أعلى بالدولار.' },
      { q: 'هل يكفي مؤشر الذهب وحده للشراء؟', a: 'لا بد من دمج قراءة المؤشر مع خطة الادخار والمصنعية وإدارة السيولة الشخصية.' },
    ],
    faqsEn: [
      { q: 'Where can I view live GoldPulse Live Gold Index metrics?', a: 'Open /gold-index anytime on web or inside the mobile app.' },
      { q: 'Does a high Gold Index guarantee further gains?', a: 'No market indicator guarantees future prices; always combine valuation context with prudent sizing.' },
      { q: 'Why include Europe EUR and Kuwait KWD in the Gold Index?', a: 'Watching multiple strong and pegged currencies highlights pure metal strength vs. regional FX shifts.' },
    ],
    relatedLinks: [
      { labelAr: 'صفحة مؤشر الذهب المباشرة', labelEn: 'Open Live Gold Index', path: '/gold-index' },
      { labelAr: 'أسعار الفوركس وأثرها على الذهب', labelEn: 'Live Forex Hub', path: '/forex' },
      { labelAr: 'كيف تفهم الشارت؟', labelEn: 'Understanding Price Charts', path: '/articles/how-to-understand-price-charts' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'how-to-understand-price-charts',
    category: 'gold',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث المعادن الثمينة والأسواق',
    authorRoleEn: 'Precious Metals & Market Research Unit',
    imageUrl: '/assets/goldprice/processed/golden-bull-clean.webp',
    imageAltAr: 'فهم الرسوم البيانية والشموع اليابانية والدعم والمقاومة',
    imageAltEn: 'Understanding candlestick charts, timeframes, and support/resistance zones',
    titleAr: 'كيف تفهم الشارت والرسوم البيانية لحركة الذهب والعملات؟',
    titleEn: 'How to Understand Price Charts: Candlesticks, Timeframes & Structure',
    metaTitleAr: 'كيف تفهم الشارت؟ دليل قراءة الشموع اليابانية والدعم والمقاومة | نبض الذهب مباشر',
    metaTitleEn: 'How to Read Price Charts: Candlesticks, Trend & Support Zones | نبض الذهب مباشر',
    metaDescriptionAr: 'شرح مبسط لقراءة الشموع اليابانية، الإطارات الزمنية، الاتجاه العام، مناطق الدعم والمقاومة على شارت الذهب والعملات.',
    metaDescriptionEn: 'Clear beginner-friendly guide to reading candlestick bars, higher vs. lower timeframes, trend structure, and support/resistance.',
    introAr: 'الرسم البياني (الشارت) هو لغة السوق المرئية؛ فهو يلخص صراع المشترين والبائعين في كل ساعة ويوم. بمجرد تعلم عناصره الأساسية ستتمكن من التمييز بين الاتجاه الصاعد الصحي وبين الارتدادات المؤقتة.',
    introEn: 'A price chart translates continuous buyer-seller activity into visual structure, helping you distinguish sustainable trends from temporary pullbacks.',
    sectionsAr: [
      {
        h2: 'مكونات الشمعة اليابانية الأربعة',
        paragraphs: [
          'كل شمعة على الشارت تكشف أربع نقاط سعرية خلال الإطار الزمني المختار: الافتتاح (Open)، الإغلاق (Close)، أعلى سعر (High)، وأدنى سعر (Low). جسم الشمعة يُظهر المسافة بين الافتتاح والإغلاق، بينما تُظهر الذيول (Wicks) محاولات السعر التي تم صدّها.'
        ],
      },
      {
        h2: 'الدعم والمقاومة والإطارات الزمنية',
        paragraphs: [
          'الدعم هو منطقة سعرية سبق أن تدخل فيها المشترون بقوة لوقف الهبوط، والمقاومة هي مستوى يظهر فيه البائعون بكثافة. ابدأ دائمًا بالإطارات الأكبر (اليومي والأسبوعي) لفهم الاتجاه الرئيسي قبل النزول لإطار الساعة.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Four Data Points Inside Every Candlestick',
        paragraphs: [
          'Every candlestick captures Open, High, Low, and Close for its selected timeframe. Long lower wicks near support often hint at buying absorption, while upper rejections near resistance warn of supply.'
        ],
      },
      {
        h2: 'Multi-Timeframe Discipline',
        paragraphs: [
          'Start on Daily or Weekly charts to identify dominant trend and key structural levels before inspecting 1-hour or 15-minute execution detail.'
        ],
      },
    ],
    tableAr: {
      caption: 'الإطارات الزمنية واستخداماتها العملية',
      headers: ['الإطار الزمني', 'الأهمية التحليلية', 'لمن يناسب؟'],
      rows: [
        ['أسبوعي / يومي (1W / 1D)', 'تحديد الاتجاه الهيكلي الكلي', 'المستثمرون ومدخرو السبائك'],
        ['4 ساعات / ساعة (4H / 1H)', 'تحديد نقاط الارتكاز والمقاومات الوسيطة', 'المتداولون المتأرجحون واليوميون'],
        ['15 دقيقة / 5 دقائق', 'دقة توقيت الدخول اللحظي', 'التداول قصير الأجل فقط مع إدارة مخاطر صارمة'],
      ],
    },
    tableEn: {
      caption: 'Chart Timeframes by Analytical Objective',
      headers: ['Timeframe', 'Primary Signal', 'Best Audience'],
      rows: [
        ['Weekly / Daily', 'Major trend & macro levels', 'Investors & long-term savers'],
        ['4H / 1H', 'Swing zones & intraday structure', 'Swing & active analysts'],
        ['15m / 5m', 'Micro execution timing', 'Experienced short-term traders'],
      ],
    },
    faqsAr: [
      { q: 'ما أسهل مؤشر للبداية مع الشارت؟', a: 'ركز أولاً على قراءة حركة السعر نفسها (القمم والقيعان ومناطق الدعم والمقاومة) قبل إضافة مؤشرات الزخم مثل RSI.' },
      { q: 'هل يوفر GoldPulse Live تحليلاً تلقائياً للشارت؟', a: 'نعم، تتيح أداة محلل الشارت /chart-analyst رفع صورة الشارت لقراءة البنية والدعوم والمقاومات بوضوح.' },
      { q: 'لماذا تفشل بعض الاختراقات السعرية؟', a: 'بسبب ضعف السيولة أو الخداع السعري المؤقت عند القمم قبل إغلاق الشمعة الرسمية أعلى المقاومة.' },
    ],
    faqsEn: [
      { q: 'Can GoldPulse Live analyze uploaded chart screenshots?', a: 'Yes — use /chart-analyst for structured multi-stage pattern, liquidity, and support/resistance breakdowns.' },
      { q: 'Should I trade purely off 5-minute charts?', a: 'No. Always anchor bias on Daily and 4-Hour structure first.' },
      { q: 'What confirms a genuine resistance breakout?', a: 'A decisive candle body close beyond the zone rather than a fleeting wick spike.' },
    ],
    relatedLinks: [
      { labelAr: 'محلل الشارت بالذكاء الاصطناعي', labelEn: 'AI Chart Analyst', path: '/chart-analyst' },
      { labelAr: 'أساسيات التحليل الفني', labelEn: 'Technical Analysis Basics', path: '/articles/technical-analysis-basics' },
      { labelAr: 'سعر أونصة الذهب والشارت المباشر', labelEn: 'XAU/USD Live Chart', path: '/prices/gold-spot' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'local-vs-global-gold-price',
    category: 'gold',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث المعادن الثمينة والأسواق',
    authorRoleEn: 'Precious Metals & Market Research Unit',
    imageUrl: '/assets/goldprice/egyptian-gold-pound.webp',
    imageAltAr: 'مقارنة السعر العالمي للذهب مع سعر الصاغة المحلي',
    imageAltEn: 'Comparing international XAU/USD bullion price vs domestic retail gold pricing',
    titleAr: 'ما الفرق بين سعر الذهب العالمي وسعر الذهب المحلي؟',
    titleEn: 'Local vs. Global Gold Prices: Understanding Parity, FX & Spreads',
    metaTitleAr: 'الفرق بين سعر الذهب المحلي والعالمي: لماذا قد يختلف السعران؟ | نبض الذهب مباشر',
    metaTitleEn: 'Local vs. Global Gold Price Explained: FX, Tariffs & Spreads | نبض الذهب مباشر',
    metaDescriptionAr: 'شرح علمي للفجوة أو التقارب بين سعر الأونصة العالمي بالدولار وسعر جرام الذهب المحلي في مصر والدول العربية وتأثير العرض والطلب وسعر الصرف.',
    metaDescriptionEn: 'Clear explanation of why domestic gold prices sometimes carry premiums or discounts relative to international XAU/USD spot parity.',
    introAr: 'كثيرًا ما يتساءل المتابعون: لماذا لا يتطابق سعر الجرام في السوق المحلي أحيانًا بنسبة 100% مع حساب الأونصة العالمية مضروبًا في سعر الصرف الرسمي؟ الإجابة تكمن في علاوة السوق المحلية، تكاليف الاستيراد والشحن، العرض والطلب الفعلي، وآليات تسعير العملة.',
    introEn: 'Observers frequently ask why retail local gold quotes can diverge slightly from pure theoretical XAU/USD × official FX parity. Local physical supply tightness, import logistics, taxes, and liquidity spreads account for the gap.',
    sectionsAr: [
      {
        h2: 'مكونات الفارق بين السعر الحسابي النظري وسعر الصاغة الفعلي',
        paragraphs: [
          'السعر المرجعي الفوري يفترض سيولة عالمية بلا قيود وتكلفة شحن أو جمارك صفرية. أما السعر المحلي فيتأثر بتكلفة توفير السبائك الخام، وحالة العرض والطلب، ووجود قيود مؤقتة على الاستيراد أو فجوة بين العرض والطلب على العملة الأجنبية.',
          'متى ارتفع الطلب المحلي فجأة دون استيراد مماثل، يظهر "برميم" (علاوة سعرية محلية) فوق السعر العالمي؛ ومتى توافر العرض وتراجعت السيولة الشرائية، يقترب السعر تمامًا من التكافؤ العالمي أو يهبط دونه قليلاً.'
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'What Creates a Local Bullion Premium?',
        paragraphs: [
          'Spot parity assumes frictionless wholesale LBMA delivery. Domestic physical markets price in import/refining logistics, dealer bid/ask inventory risk, and sudden surges in local retail demand.'
        ],
      },
    ],
    tableAr: {
      caption: 'السعر العالمي المرجعي مقابل التسعيرة المحلية',
      headers: ['نوع السعر', 'المرجع الأساسي', 'هل يتضمن علاوة محلية ومصنعية؟'],
      rows: [
        ['السعر العالمي المرجعي (GoldPulse Live)', 'XAU/USD × سعر الصرف الحي ÷ 31.1035', 'سعر معدن خام قياسي فقط'],
        ['سعر التاجر/الصاغة المحلي', 'المعادن المتاحة محليًا + سيولة الصرف', 'يشمل سبريد التاجر والمصنعية عند الشراء'],
        ['العقود الآجلة وصناديق الذهب (ETF)', 'توقعات السيولة وأسعار الفائدة العالمية', 'تتضمن تكلفة الحيازة أو التمديد بدون مصنعية صاغة'],
      ],
    },
    tableEn: {
      caption: 'Spot Parity Reference vs. Domestic Dealer Quotes',
      headers: ['Quote Type', 'Primary Anchor', 'Includes Local Premium & Making Fee?'],
      rows: [
        ['Global Spot Parity (GoldPulse Live)', 'XAU/USD × Live FX ÷ 31.1035', 'Pure metal benchmark only'],
        ['Local Retail Quote', 'Physical inventory + local FX liquidity', 'Includes dealer spread and workmanship'],
        ['COMEX Futures & Gold ETFs', 'Global USD funding rates & institutional flows', 'Carries custody/roll basis without retail fabrication fees'],
      ],
    },
    faqsAr: [
      { q: 'ما هو "دولار الصاغة" في مصر؟', a: 'هو السعر الضمني للدولار المحسوب بقسمة سعر جرام عيار 24 المحلي المتداول على سعر الجرام العالمي بالدولار.' },
      { q: 'هل يختفي الفارق عادة مع استقرار الاستيراد والبنوك؟', a: 'نعم، تتقلص الفجوة إلى أقل مستوى ممكن عندما يتوافر النقد الأجنبي وتتوازن تدفقات السبائك.' },
      { q: 'أيهما أتابع أولًا قبل الشراء؟', a: 'راقب السعر المرجعي على GoldPulse Live أولًا لتحديد القيمة العادلة ثم قارنها بعرض التاجر.' },
    ],
    faqsEn: [
      { q: 'How do analysts compute implied local bullion FX?', a: 'By dividing the local retail 24K gram price by the international USD gram price (XAU/USD ÷ 31.1035).' },
      { q: 'Does a large local premium carry risk?', a: 'Yes — paying an unusually high local premium above global parity exposes buyers if physical supply normalizes.' },
      { q: 'Where can I check USD/EGP vs global gold parity?', a: 'See our dedicated USD/EGP Gold Parity hub at /forex/usd-egp.' },
    ],
    relatedLinks: [
      { labelAr: 'سعر USD/EGP وأثره على الذهب بمصر', labelEn: 'USD/EGP Gold Parity', path: '/forex/usd-egp' },
      { labelAr: 'أسعار الذهب في الإمارات والسعودية', labelEn: 'UAE & Saudi Gold Rates', path: '/gold-prices/uae' },
      { labelAr: 'السياسة التحريرية ومنهجية التسعير', labelEn: 'Pricing Methodology', path: '/editorial-policy' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'tips-before-selling-gold',
    category: 'gold',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 5,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث المعادن الثمينة والأسواق',
    authorRoleEn: 'Precious Metals & Market Research Unit',
    imageUrl: '/assets/goldprice/gold-bullion-weights.webp',
    imageAltAr: 'نصائح مهمة قبل بيع الذهب لتجنب الخسارة غير المبررة',
    imageAltEn: 'Essential tips before selling physical gold jewelry or bullion bars',
    titleAr: 'نصائح ذهبية قبل بيع الذهب لتحقيق أفضل سعر ممكن',
    titleEn: 'Essential Tips Before Selling Gold: Maximizing Net Resale Value',
    metaTitleAr: 'نصائح قبل بيع الذهب: كيف تبيع بأعلى سعر وتتفادى الخسارة؟ | نبض الذهب مباشر',
    metaTitleEn: 'Tips Before Selling Gold: Weight, Spreads & Assay Checks | نبض الذهب مباشر',
    metaDescriptionAr: 'إرشادات عملية قبل بيع سبائكك أو مشغولاتك الذهبية: معرفة سعر الشراء اللحظي، التعامل مع الفصوص، استرداد كاش باك السبائك، والمقارنة بين أكثر من تاجر.',
    metaDescriptionEn: 'Practical checklist before selling gold: verify live buyback parity, separate gemstone deductions, claim Assay cashback, and compare dealer bids.',
    introAr: 'كما يحتاج شراء الذهب إلى تخطيط، فإن بيع الذهب بعجلة قد يكلفك مبالغ ملحوظة. تحضير قطعك وفواتيرك ومراجعة سعر الشراء المباشر قبل دخول السوق يضعك في موقع تفاوض قوي.',
    introEn: 'Selling gold hastily without checking live buyback parity and dealer spreads can cost substantial value. A few minutes of preparation protects your net payout.',
    sectionsAr: [
      {
        h2: '6 خطوات عملية قبل إتمام عملية البيع',
        paragraphs: ['اتبع الخطوات التالية عندما تقرر تحويل جزء من ذهبك إلى سيولة نقدية:'],
        bullets: [
          '1. تحقق من "سعر الشراء" الحالي للعيار داخل GoldPulse Live (لاحظ أن المحل يشتري منك بسعر الشراء الأقل قليلاً من سعر البيع).',
          '2. احصل على تسعيرة من 2 إلى 3 متاجر معتمدة لمقارنة الفارق السعري وخصومات الكسر.',
          '3. للسبائك المغلفة: بعها دون فتح الغلاف واحرص على طلب استرداد الكاش باك المتفق عليه مع الفاتورة الأصلية.',
          '4. للمشغولات ذات الفصوص غير الذهبية: اعرف مسبقًا الوزن الصافي للذهب بعد خصم الفصوص وفق الفاتورة الأصلية.',
          '5. بع فقط القدر الذي تحتاجه فعليًا؛ إن كنت تحتاج ربع المبلغ فلا تبع السبيكة الكبيرة كلها.',
          '6. تأكد من استلام المقابل النقدي أو التحويل البنكي المؤكد قبل التنازل عن القطعة.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Six Steps to Protect Your Resale Proceeds',
        paragraphs: ['Apply these practical checks before selling physical bullion or jewelry:'],
        bullets: [
          'Check live buyback metal parity on GoldPulse Live for your exact karat.',
          'Collect quotes from 2–3 licensed dealers to compare bid spreads.',
          'Keep sealed Assay bars intact to preserve manufacturer buyback rebates.',
          'Present the original purchase invoice and confirm gemstone weight deductions upfront.',
          'Liquidate only the portion needed rather than cashing out your entire holding unnecessarily.',
          'Confirm cleared cash or verified bank settlement before handing over assets.',
        ],
      },
    ],
    tableAr: {
      caption: 'الأخطاء المكلفة عند بيع الذهب وتصحيحها',
      headers: ['الخطأ الشائع', 'الأثر المالي', 'التصرف الصحيح'],
      rows: [
        ['البيع في ذروة الهبوط العاطفي', 'تثبيت الخسارة دون حاجة ملحة', 'التقييم الهادئ وفق السيولة المطلوبة'],
        ['نزع غلاف السبيكة قبل البيع', 'فقدان ميزة الكاش باك', 'تسليم السبيكة مغلفة مع فاتورتها'],
        ['القبول بأول سعر دون مراجعة', 'خصم زائد من قيمة الجرام', 'مراجعة السعر المباشر والمقارنة بين تاجرين'],
      ],
    },
    tableEn: {
      caption: 'Common Selling Pitfalls vs. Best Practice',
      headers: ['Pitfall', 'Impact', 'Best Practice'],
      rows: [
        ['Panic selling on dips', 'Locks in temporary drawdown', 'Review cash need & spot benchmark calmly'],
        ['Opening sealed bar card', 'Forfeits dealer rebate', 'Present factory-sealed Assay card + receipt'],
        ['Accepting first bid blindly', 'Unnecessary spread loss', 'Verify metal parity & compare bids'],
      ],
    },
    faqsAr: [
      { q: 'هل يُخصم من وزن الذهب المستعمل عند البيع؟', a: 'الذهب الخالص المدموغ لا يخصم من وزنه ما لم تكن هناك فصوص أو شوائب غير ذهبية، لكن المحل يطبق سعر "الشراء" المعلن مع هامش تداول بسيط.' },
      { q: 'هل أستطيع بيع السبيكة بدون فاتورة؟', a: 'تطلب أغلب المتاجر الملتزمة قانونيًا إثبات الهوية والفاتورة الأصلية لتجنب الشبهات أو لتطبيق الفحص الفني.' },
      { q: 'متى يبيع المستثمر ذهبه عادة؟', a: 'عند تحقق الهدف المالي الذي اشترى الذهب لأجله (شراء عقار، تمويل مشروع، أو إعادة توازن المحفظة).' },
    ],
    faqsEn: [
      { q: 'Can dealers deduct weight on plain 21K/24K gold?', a: 'Plain hallmarked gold retains its exact weight; deductions apply only to non-gold stones or solder.' },
      { q: 'Why does a dealer quote slightly below retail sell price?', a: 'The difference between buy and sell quotes is the dealer bid-ask spread.' },
      { q: 'Use GoldPulse Live resale calculator first?', a: 'Yes — inspect /tools/gold-selling-calculator (or our calculators hub) to preview expected cash value.' },
    ],
    relatedLinks: [
      { labelAr: 'أدوات وحاسبات بيع الذهب', labelEn: 'Gold Selling Calculators', path: '/tools' },
      { labelAr: 'أسعار الذهب اليوم في مصر', labelEn: 'Live Egypt Gold Prices', path: '/gold-prices/egypt' },
      { labelAr: 'الفرق بين السبائك والجنيه الذهب', labelEn: 'Bars vs. Gold Pound', path: '/articles/gold-bars-vs-gold-pound' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'how-to-store-gold-bullion',
    category: 'gold',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 5,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث المعادن الثمينة والأسواق',
    authorRoleEn: 'Precious Metals & Market Research Unit',
    imageUrl: '/assets/goldprice/gold-silver-bullion.webp',
    imageAltAr: 'حفظ وتخزين السبائك الذهبية بأمان بعيدًا عن المخاطر',
    imageAltEn: 'Best practices for securing and storing physical gold bullion safely',
    titleAr: 'كيفية تخزين السبائك الذهبية وحفظها بأمان تام',
    titleEn: 'How to Store Gold Bullion Safely: Home Safes vs. Bank Vaults',
    metaTitleAr: 'كيفية تخزين سبائك الذهب وحفظها بأمان (الخزائن والبنوك والغلاف) | نبض الذهب مباشر',
    metaTitleEn: 'How to Store Gold Bullion: Security, Packaging & Vaults | نبض الذهب مباشر',
    metaDescriptionAr: 'قواعد عملية لحماية السبائك الذهبية والعملات من السرقة أو تلف التغليف: مقارنة الخزائن المنزلية المعتمدة بخزائن البنوك مع حفظ الفواتير.',
    metaDescriptionEn: 'Practical security standards for physical bullion: preserving Assay cards, bank safe deposit boxes vs. anchored home safes, and record keeping.',
    introAr: 'حماية الذهب المادي لا تقل أهمية عن اختيار توقيت الشراء. سواء كنت تحتفظ بعدد محدود من الجنيهات أو بمحفظة سبائك أكبر، فإن الجمع بين الحفاظ على سلامة التغليف وأمن مكان التخزين والفصل عن الفواتير يحمي أصولك فعليًا.',
    introEn: 'Securing physical gold is just as vital as buying at fair parity. Protecting tamper-evident packaging, choosing appropriate vaulting, and separating ownership paperwork safeguard your wealth.',
    sectionsAr: [
      {
        h2: 'مقارنة خيارات التخزين: المنزل أم خزائن البنوك؟',
        paragraphs: [
          'للكميات الصغيرة يكتفي البعض بخزينة منزلية ثقيلة مثبتة جداريًا أو أرضيًا في موقع غير ظاهر ومقاوم للحريق. أما مع تراكم الأوزان ذات القيمة العالية، فتظل خزائن الأمانات المصرفية المؤجرة لدى البنوك الكبرى خيارًا أكثر أمانًا ضد السرقة والكوارث المنزلية.'
        ],
        bullets: [
          'لا تثنِ غلاف السبيكة البلاستيكي ولا تحفظها تحت ضغط حاد يسبب تشقق البطاقة الحرارية.',
          'احتفظ بنسخة ورقية ورقمية مشفرة من الفواتير وصور الأرقام التسلسلية في مكان منفصل عن الذهب نفسه.',
          'تجنب التباهي أو مشاركة تفاصيل امتلاك الذهب المادي مع أطراف غير ضرورية.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Home Safes vs. Bank Safe Deposit Boxes',
        paragraphs: [
          'Small holdings can reside in a discreet, fire-rated, bolted home safe, while substantial bullion holdings are generally better protected inside a bank safe deposit vault.'
        ],
        bullets: [
          'Never bend or crack sealed Assay packaging cards.',
          'Store invoices and serial-number records separately from physical bullion.',
          'Maintain strict discretion regarding personal precious-metals storage.',
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة طرق حفظ الذهب المادي',
      headers: ['الطريقة', 'مستوى الأمان', 'التكلفة', 'ملاحظة مهمة'],
      rows: [
        ['خزينة منزلية مثبتة ومقاومة للحريق', 'جيد للمبالغ الصغيرة', 'شراء مرة واحدة', 'تثبيت مخفي بعيدًا عن غرف النوم الواضحة'],
        ['خزانة أمانات بنكية', 'مرتفع جدًا', 'رسوم إيجار سنوية', 'مراجعة مواعيد الدخول وسعة الخزينة'],
        ['الحفظ دون تنظيم أو تغليف', 'ضعيف', 'صفر', 'خطر فقدان الكاش باك أو التعرض للضياع'],
      ],
    },
    tableEn: {
      caption: 'Bullion Storage Comparison',
      headers: ['Method', 'Security Level', 'Cost', 'Key Tip'],
      rows: [
        ['Anchored Fire-Rated Home Safe', 'Good for modest holdings', 'One-time purchase', 'Bolt discreetly to concrete wall/floor'],
        ['Bank Safe Deposit Box', 'Very high', 'Annual rental fee', 'Verify access hours & vault coverage'],
        ['Casual Unsecured Hiding', 'Low', 'None', 'High loss and packaging-damage risk'],
      ],
    },
    faqsAr: [
      { q: 'هل يتأثر الذهب بالرطوبة؟', a: 'الذهب النقي عيار 24 خامل كيميائيًا لا يصدأ ولا يتأكسد، لكن الرطوبة العالية قد تتلف الفواتير الورقية المرفقة معه.' },
      { q: 'هل تغطي خزينة البنك سرقة المحتويات؟', a: 'تراجع شروط التأمين والعقد الخاص بالبنك أو بوليصة التأمين الشخصية المستقلة دائمًا قبل الإيداع.' },
      { q: 'لماذا أفصل الفواتير عن السبائك؟', a: 'حتى تظل لديك أدلة ملكية وأرقام تسلسلية واضحة في حال الحاجة للمتابعة أو التأمين.' },
    ],
    faqsEn: [
      { q: 'Can pure gold tarnish or rust in storage?', a: 'No — 24K fine gold is chemically inert, though lower-karat alloys can develop minor surface toning easily polished away.' },
      { q: 'Why keep receipts separate from bars?', a: 'Separate digital and paper invoices prove legal ownership and serial numbers in an emergency.' },
      { q: 'Should silica gel packs be placed near bullion boxes?', a: 'Yes, desiccant packs keep invoices and outer boxes moisture-free.' },
    ],
    relatedLinks: [
      { labelAr: 'كيف تشتري الذهب بأمان؟', labelEn: 'How to Buy Gold Safely', path: '/articles/how-to-buy-gold-safely' },
      { labelAr: 'نصائح قبل بيع الذهب', labelEn: 'Tips Before Selling Gold', path: '/articles/tips-before-selling-gold' },
      { labelAr: 'مركز السبائك والأوزان', labelEn: 'Bullion Center', path: '/bullion' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'common-mistakes-buying-gold',
    category: 'gold',
    publishedAt: '2026-11-20',
    updatedAt: '2026-11-26',
    readingTimeMin: 6,
    authorName: 'GoldPulse Live Financial Research Desk',
    authorRoleAr: 'وحدة أبحاث المعادن الثمينة والأسواق',
    authorRoleEn: 'Precious Metals & Market Research Unit',
    imageUrl: '/assets/goldprice/academy-calculator-models.webp',
    imageAltAr: 'تجنب الأخطاء الشائعة عند شراء الذهب والمجوهرات والسبائك',
    imageAltEn: 'Avoiding costly common mistakes when purchasing gold bullion or jewelry',
    titleAr: 'أخطاء شائعة عند شراء الذهب يقع فيها المبتدئون (وكيف تتجنبها)',
    titleEn: 'Common Mistakes When Buying Gold (And How to Avoid Them)',
    metaTitleAr: 'أخطاء شائعة عند شراء الذهب وكيف تتفاداها لحماية أموالك | نبض الذهب مباشر',
    metaTitleEn: 'Common Gold Buying Mistakes & How to Protect Your Budget | نبض الذهب مباشر',
    metaDescriptionAr: 'رصد عملي لأكثر 7 أخطاء مكلفة عند شراء الذهب مثل الشراء للزينة بنية الادخار أو الاندفاع أثناء الذروة أو إهمال الفاتورة والمصنعية.',
    metaDescriptionEn: 'Seven costly gold-buying mistakes—including high-markup jewelry for savings, FOMO chasing, and skipping live spot checks—and how to avoid them.',
    introAr: 'أغلب خسائر مشتري الذهب الجدد لا تأتي من هبوط المعدن نفسه، بل من قرارات شراء خاطئة في اختيار النوع أو التوقيت أو احتساب التكاليف. تفادي هذه الأخطاء يرفع كفاءة استثمارك من اليوم الأول.',
    introEn: 'Most early losses in gold happen not because gold failed as a store of value, but from preventable buying errors around format choice, retail markups, and emotional timing.',
    sectionsAr: [
      {
        h2: 'الأخطاء السبعة الأكثر تكلفة في سوق الذهب',
        paragraphs: ['راجع القائمة التالية قبل أي عملية شراء جديدة:'],
        bullets: [
          '1. شراء مشغولات كثيرة الفصوص بنية الادخار: الفصوص الصناعية تُحسب ضمن الوزن أحيانًا أو تفقد قيمتها بالكامل عند البيع.',
          '2. الشراء الجماعي بدافع الخوف (FOMO) عند القمم الإعلامية ثم البيع بذعر عند أول تصحيح.',
          '3. السؤال عن إجمالي السعر فقط دون معرفة سعر الجرام الخام والمصنعية منفصلين.',
          '4. إهمال متابعة سعر الصرف المحلي مقابل الأونصة العالمية XAU/USD.',
          '5. إتلاف تغليف السبيكة أو إهمال الفاتورة الضريبية.',
          '6. الشراء بسيولة مطلوبة للإنفاق خلال شهر أو شهرين قادمين.',
          '7. التعامل مع بائعين مجهولين على وسائل التواصل دون متجر مرخص ودمغة موثوقة.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Seven Costly Mistakes to Eliminate Immediately',
        paragraphs: ['Check off these seven pitfalls before placing any bullion order:'],
        bullets: [
          'Buying heavy-stone decorative jewelry when your goal is wealth preservation.',
          'Chasing parabolic media headlines (FOMO) and panic-selling on normal pullbacks.',
          'Accepting an all-in verbal price without separating metal value from making fees.',
          'Ignoring local FX parity relative to international XAU/USD.',
          'Breaking sealed Assay cards or misplacing official dealer invoices.',
          'Investing emergency short-term cash needed within weeks.',
          'Buying unverified gold from anonymous social-media sellers.',
        ],
      },
    ],
    tableAr: {
      caption: 'الخطأ والبديل المالي السليم',
      headers: ['الخطأ الشائع', 'البديل الصحيح'],
      rows: [
        ['الادخار بمجوهرات فاخرة عالية المصنعية', 'الاعتماد على السبائك المغلفة 24K أو الجنيه 21K'],
        ['ضخ رأس المال دفعة واحدة عند الذروة', 'الشراء التدريجي على مراحل متباعدة'],
        ['تجاهل حساب المصنعية', 'فحص الفاتورة مسبقًا عبر حاسبة GoldPulse Live'],
      ],
    },
    tableEn: {
      caption: 'Common Error vs. Disciplined Practice',
      headers: ['Mistake', 'Smart Alternative'],
      rows: [
        ['Saving via high-markup fashion jewelry', 'Buy sealed 24K bullion bars or standard sovereign coins'],
        ['All-in lump sum at hype peaks', 'Stage purchases across calm market pullbacks'],
        ['Skipping invoice fee separation', 'Audit gram parity + fee % before checkout'],
      ],
    },
    faqsAr: [
      { q: 'هل شراء سبائك صغيرة (1 جرام) دائمًا الأفضل؟', a: 'مناسب للميزانيات الصغيرة، لكن مصنعية الجرام في سبيكة 10 جم أو 31.1 جم أقل نسبيًا، لذا تجميع المبلغ لأوزان متوسطة أوفر في المصنعية.' },
      { q: 'هل التفاوض على المصنعية ممكن؟', a: 'نعم، غالبًا ما توجد مساحة تفاوض خاصة عند شراء أكثر من قطعة أو أوزان أكبر.' },
      { q: 'كيف أتأكد من نزاهة التاجر؟', a: 'قارن السعر المعروض بمؤشر GoldPulse Live الحي واطلب فاتورة ضريبية رسمية بدمغة واضحة.' },
    ],
    faqsEn: [
      { q: 'Are 1g bars always better than 10g bars?', a: '1g bars offer affordability, yet per-gram manufacturing cost drops sharply at 10g, 31.1g (1 oz), and 50g sizes.' },
      { q: 'Should I negotiate making fees?', a: 'Yes — polite comparison using real spot parity often secures lower dealer spreads on larger orders.' },
      { q: 'Can GoldPulse Live alert me to target price zones?', a: 'Yes — set price alerts in your account and review live charts anytime.' },
    ],
    relatedLinks: [
      { labelAr: 'حاسبة مصنعية الذهب الفورية', labelEn: 'Gold Making Fee Calculator', path: '/tools/gold-making-fee' },
      { labelAr: 'كيف تستثمر في الذهب؟', labelEn: 'How to Invest in Gold', path: '/articles/how-to-invest-in-gold' },
      { labelAr: 'أسعار الذهب في السعودية والإمارات ومصر', labelEn: 'Global & Arab Gold Prices', path: '/gold-prices' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'what-is-gold-price-platform-trusted-guide',
    category: 'gold',
    publishedAt: '2026-12-01',
    updatedAt: '2026-12-01',
    readingTimeMin: 6,
    authorName: 'فريق تحرير منصة أسعار الذهب — نبض الذهب مباشر',
    authorRoleAr: 'تحليل أسواق الذهب والمعادن الثمينة',
    authorRoleEn: 'Gold & Precious Metals Editorial Desk',
    imageUrl: '/assets/goldprice/gold-silver-bullion.webp',
    imageAltAr: 'منصة أسعار الذهب المباشرة للذهب والفضة والسبائك في مصر والعالم',
    imageAltEn: 'Live gold and silver bullion pricing platform for Egypt and global markets',
    titleAr: 'ما هي منصة أسعار الذهب وكيف تختار المنصة الموثوقة لمتابعة السوق؟',
    titleEn: 'What Is a Gold Price Platform and How Do You Choose a Trusted One?',
    metaTitleAr: 'ما هي منصة أسعار الذهب وكيف تختار المنصة الموثوقة لمتابعة السوق؟ | GoldPulse Live',
    metaTitleEn: 'How to Choose a Trusted Gold Price Platform in Egypt & Globally | GoldPulse Live',
    metaDescriptionAr: 'تعرف على المعايير العملية لاختيار منصة أسعار الذهب الموثوقة لمتابعة سعر الذهب اليوم في مصر والعالم، وفهم الفرق بين السعر العالمي وسعر الصاغة وشفافية التحديث.',
    metaDescriptionEn: 'Learn the practical criteria for selecting a reliable gold price platform for Egypt and global XAU/USD tracking, source transparency, and fee separation.',
    introAr: 'منصة أسعار الذهب الموثوقة هي خدمة رقمية متخصصة تعرض أسعار جرام الذهب لجميع العيارات (24، 21، 18، 14) والأونصة العالمية (XAU/USD) مع الإفصاح الواضح عن مصدر التسعير، وقت آخر تحديث، والفصل الدقيق بين سعر الذهب الخام والمصنعية والدمغة والفجوة السعرية المحلية.',
    introEn: 'A trustworthy gold price platform tracks live 24K, 21K, 18K, and 14K gram rates alongside global XAU/USD spot while transparently disclosing its pricing source, last update timestamp, and the separation between raw metal value, local market premiums, and retail making fees.',
    sectionsAr: [
      {
        h2: 'لماذا تختلف أسعار الذهب بين موقع وآخر؟',
        paragraphs: [
          'كثيرًا ما يلاحظ المتابع في مصر تفاوتًا بين سعر جرام الذهب عيار 21 المعروض على المواقع الإخبارية مقابل ما يُتداول فعليًا داخل محلات الصاغة. يرجع هذا التفاوت إلى اعتماد بعض المنصات على السعر العالمي المحوّل بسعر الصرف البنكي فقط، بينما تضيف بعض أسواق التجزئة فجوة سعرية محلية (Local Premium) تتأثر بالعرض والطلب والسيولة وتكاليف الاستيراد.',
          'المنصة الموثوقة لا تُخفي هذا الفارق ولا تدمج المصنعية داخل السعر الخام دون إعلان، بل تفصل بوضوح بين المرجع العالمي المستقل وأي سعر محلي معتمد مع توضيح تاريخ وساعة التحديث.',
        ],
      },
      {
        h2: '6 معايير عملية لتقييم أي منصة أسعار ذهب قبل الاعتماد عليها',
        h3: 'وضوح المصدر والشفافية الحسابية قبل اتخاذ قرار الشراء أو البيع',
        paragraphs: [
          'تحقق دائمًا من وجود طابع زمني حقيقي لآخر تحديث ومن تسمية مصدر السعر بدقة، سواء كان سعر الأونصة الفوري العالمي مضروبًا في سعر الصرف الحي أو تسعيرة محلية موثقة. تجنب الصفحات التي تضع أرقامًا ثابتة دون وقت تحديث أو دون شرح لآلية التحويل.',
        ],
        bullets: [
          '1. عرض سعر البيع وسعر الشراء بوضوح وتفريق هامش التاجر عن المصنعية.',
          '2. توثيق مصدر البيانات وزمن آخر تحديث لحظيًا دون أرقام مجمدة.',
          '3. دعم جميع العيارات المتداولة (24، 21، 18، 14) بالإضافة إلى الجنيه الذهب والأونصة.',
          '4. توفير أدوات عملية مدمجة مثل حاسبة المصنعية والزكاة وتحويل العملات.',
          '5. الجمع بين متابعة الذهب والفضة وأسعار الصرف العالمية في لوحة واحدة لفهم المحركات الكلية.',
          '6. الالتزام بالتوعية وعدم تقديم وعود استثمارية مضللة أو أرقام غير موثقة.',
        ],
      },
      {
        h2: 'كيف تستخدم منصة نبض الذهب مباشر (GoldPulse Live) في قرارك اليومي؟',
        paragraphs: [
          'تتيح لك منصة نبض الذهب مباشر متابعة سعر الأونصة العالمية XAU/USD، وأسعار الذهب في مصر و64 دولة أخرى، مع إمكانية التبديل الفوري بين الذهب والفضة والفوركس من لوحة واحدة، وحساب التكلفة النهائية للمشغولات أو السبائك عبر حاسبة المصنعية والزكاة قبل الشراء أو البيع.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Why Gold Prices Differ Across Websites and Apps',
        paragraphs: [
          'Buyers in Egypt frequently notice a gap between online gold tickers and physical Sagha shop quotes. Some platforms display pure international XAU/USD parity converted at official bank FX rates, while local retail markets may include a supply-demand premium.',
          'A credible platform never hides this distinction — it clearly labels whether a figure is an international reference or an approved local market feed and separates raw metal parity from workmanship charges.',
        ],
      },
      {
        h2: 'Six Practical Criteria for Evaluating a Gold Price Platform',
        paragraphs: [
          'Always verify that the platform provides real timestamps, transparent calculation logic, and clean separation between raw gram prices and retail making charges.',
        ],
        bullets: [
          'Clear buy/sell spread display separate from workmanship fees.',
          'Visible pricing source label and live update timestamp.',
          'Full coverage of 24K, 21K, 18K, 14K, Gold Pound, and XAU/USD spot.',
          'Integrated calculators for making fees, bullion weights, and Zakat.',
          'Unified market switching across Gold, Silver, and major Forex pairs.',
          'Editorial transparency with zero fabricated local quotes.',
        ],
      },
      {
        h2: 'Using GoldPulse Live (GoldPulse Live) in Your Daily Workflow',
        paragraphs: [
          'GoldPulse Live brings together live XAU/USD spot, Egypt and 64+ country parity tables, Silver and Forex switching on one dashboard, and instant making-fee and Zakat calculators.',
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة بين المنصة الموثوقة والمواقع غير الشفافة في عرض أسعار الذهب',
      headers: ['معيار التقييم', 'منصة أسعار الذهب الموثوقة', 'المواقع الإخبارية التقليدية'],
      rows: [
        ['مصدر السعر وتوقيت التحديث', 'معلن بوضوح مع طابع زمني حي', 'أرقام منقولة دون مصدر أو تحديث متأخر'],
        ['الفصل بين السعر الخام والمصنعية', 'فصل تام مع حاسبة مستقلة للمصنعية والدمغة', 'خلط متكرر يسبب ارتباكًا عند الشراء'],
        ['تغطية الأسواق المرتبطة', 'ذهب + فضة + فوركس (USD/EGP وXAU/USD)', 'جدول ثابت للذهب فقط دون سياق الصرف'],
      ],
    },
    tableEn: {
      caption: 'Trusted Gold Price Platform vs. Generic News Tickers',
      headers: ['Criterion', 'Trusted Gold Platform', 'Generic News Ticker'],
      rows: [
        ['Source & Timestamp', 'Disclosed source with real live timestamps', 'Delayed or unsourced static figures'],
        ['Fee Separation', 'Raw gram rate separated from making fee calculator', 'Unclear mix of metal value and markup'],
        ['Cross-Market Context', 'Unified Gold, Silver, and Forex dashboard', 'Isolated gold table without FX parity'],
      ],
    },
    faqsAr: [
      { q: 'هل تغني منصة أسعار الذهب عن السؤال عن المصنعية في المتجر؟', a: 'المنصة تمنحك السعر الخام المرجعي بدقة لتعرف القيمة الحقيقية للذهب، ثم تتفق مع التاجر على المصنعية والدمغة بوضوح اعتمادًا على نوع القطعة أو السبيكة.' },
      { q: 'لماذا تعرض GoldPulse Live الفضة والفوركس بجانب الذهب؟', a: 'لأن سعر الصرف (مثل USD/EGP) وحركة الدولار العالمي والفضة هي المحركات المباشرة لتكلفة الذهب محليًا وعالميًا.' },
      { q: 'هل البيانات المعروضة محدثة على مدار اليوم؟', a: 'نعم، تتحدث الأسعار العالمية وأسعار الصرف والأسواق تلقائيًا مع توثيق وقت آخر تحديث في الواجهة.' },
    ],
    faqsEn: [
      { q: 'Does a gold price platform replace checking making fees at the jeweler?', a: 'It gives you exact pure-metal reference parity so you can transparently evaluate and negotiate making fees per piece or bar.' },
      { q: 'Why does GoldPulse Live include Silver and Forex alongside Gold?', a: 'Because exchange rates like USD/EGP and global XAG/USD trends directly shape local precious-metal pricing.' },
      { q: 'Are prices updated continuously?', a: 'Yes — spot metals and FX parity refresh live with clear update indicators.' },
    ],
    relatedLinks: [
      { labelAr: 'منصة أسعار الذهب المباشرة', labelEn: 'Live Gold Price Platform', path: '/' },
      { labelAr: 'أسعار الذهب اليوم في مصر', labelEn: 'Egypt Gold Prices Today', path: '/gold-prices/egypt' },
      { labelAr: 'مؤشر الذهب العالمي XAU/USD', labelEn: 'Global Gold Index XAU/USD', path: '/gold-index' },
      { labelAr: 'حاسبة مصنعية الذهب والدمغة', labelEn: 'Gold Making Fee Calculator', path: '/tools/gold-making-fee' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'global-gold-price-vs-egypt-sagha-gap',
    category: 'gold',
    publishedAt: '2026-12-01',
    updatedAt: '2026-12-01',
    readingTimeMin: 6,
    authorName: 'فريق تحرير منصة أسعار الذهب — نبض الذهب مباشر',
    authorRoleAr: 'تحليل أسواق الذهب والمعادن الثمينة',
    authorRoleEn: 'Gold & Precious Metals Editorial Desk',
    imageUrl: '/assets/goldprice/pyramids-sphinx.webp',
    imageAltAr: 'شرح الفرق بين سعر الذهب العالمي وسعر سوق الصاغة في مصر والفجوة السعرية',
    imageAltEn: 'Explaining the gap between global gold parity and Egypt Sagha local market pricing',
    titleAr: 'الفرق بين السعر العالمي للذهب وسعر الصاغة في مصر: لماذا تظهر الفجوة السعرية؟',
    titleEn: 'Global Gold Price vs. Egypt Sagha Price: Understanding the Local Pricing Gap',
    metaTitleAr: 'الفرق بين السعر العالمي للذهب وسعر الصاغة في مصر: شرح الفجوة السعرية | GoldPulse Live',
    metaTitleEn: 'Global XAU/USD vs. Egypt Sagha Gold Price & Local Premium Explained | GoldPulse Live',
    metaDescriptionAr: 'شرح عملي بالأرقام لمعادلة تحويل أونصة الذهب العالمية XAU/USD إلى الجنيه المصري، ولماذا يختلف سعر الصاغة المحلي عن السعر العالمي النظري دون خلط مع المصنعية.',
    metaDescriptionEn: 'Step-by-step formula converting international XAU/USD gold spot into EGP and why Egypt Sagha local rates diverge from global parity without confusing making fees.',
    introAr: 'يُحسب السعر العالمي النظري لجرام الذهب عيار 24 بقسمة سعر الأونصة العالمية (XAU/USD) على 31.1034768 جرامًا ثم ضرب الناتج في سعر الدولار البنكي، أما سعر الصاغة المحلي فقد يزيد أو ينقص عن هذا المرجع نتيجة علاوة العرض والطلب المحلي والسيولة (الفجوة السعرية)، وهو عامل منفصل تمامًا عن المصنعية والدمغة والضريبة.',
    introEn: 'Theoretical global 24K gold parity in EGP equals (XAU/USD ÷ 31.1034768) × bank USD/EGP. Actual retail Sagha pricing in Egypt may trade above or below this benchmark due to domestic supply, demand, and liquidity premiums — completely separate from workmanship fees and taxes.',
    sectionsAr: [
      {
        h2: 'معادلة حساب السعر العالمي النظري في مصر خطوة بخطوة',
        paragraphs: [
          'للحصول على القيمة العالمية الصافية لجرام الذهب عيار 24 بالجنيه المصري تُستخدم المعادلة القياسية: (سعر الأونصة XAU/USD ÷ 31.1034768) × سعر صرف الدولار البنكي USD/EGP.',
          'ومن سعر عيار 24 تُشتق بقية العيارات بدقة حسب نسبة نقاء الذهب الخالص: عيار 21 يساوي (21 ÷ 24) أي 87.5% من عيار 24، وعيار 18 يساوي (18 ÷ 24) أي 75%، وعيار 14 يساوي (14 ÷ 24) أي 58.33%.',
        ],
      },
      {
        h2: 'ما أسباب الفجوة السعرية في سوق الصاغة المصري؟',
        paragraphs: [
          'تتكون الفجوة السعرية المحلية من توازن العرض والطلب داخل السوق المصري، وحجم المعروض من الذهب الخام، وتوقعات المستثمرين لحركة الدولار والتضخم، بالإضافة إلى تكاليف التحوط والتمويل لدى كبار التجار.',
          'عندما يرتفع الطلب المحلي بشدة فوق المعروض تتسع الفجوة الإيجابية فوق السعر العالمي، وعندما تهدأ السوق أو يزداد المعروض تضيق الفجوة مقتربة من السعر العالمي النظري أو قد تهبط تحته مؤقتًا في فترات البيع المكثف.',
        ],
      },
      {
        h2: 'الفصل الضروري بين الفجوة السعرية وهامش التاجر والمصنعية',
        paragraphs: [
          'لتقييم أي عرض شراء أو بيع بموضوعية، افصل دائمًا بين أربعة مكونات مستقلة لا يجوز دمجها في رقم واحد:',
        ],
        bullets: [
          '1. الفجوة السعرية المحلية (Local Premium): الفارق بين تسعير الجرام الخام في الصاغة والسعر العالمي النظري.',
          '2. هامش التاجر (Buy/Sell Spread): الفارق بين سعر البيع للمستهلك وسعر الشراء من المستهلك للذهب الخام.',
          '3. المصنعية (Workmanship / Making Fee): تكلفة التصنيع والتصميم، وتكون منخفضة للسبائك والجنيهات ومرتفعة للمشغولات.',
          '4. الدمغة والضريبة: الرسوم التنظيمية وضريبة القيمة المضافة المطبقة على قيمة المصنعية.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Step-by-Step Global Parity Formula for Egypt',
        paragraphs: [
          'International 24K gram parity in Egyptian Pounds is calculated as: (XAU/USD Spot ÷ 31.1034768) × Official Bank USD/EGP. Lower karats scale strictly by gold purity: 21K = 87.5%, 18K = 75.0%, and 14K = 58.33%.',
        ],
      },
      {
        h2: 'What Drives the Local Pricing Gap in the Sagha Market?',
        paragraphs: [
          'Domestic retail premiums expand when local buying demand outpaces physical bullion supply or hedging costs rise, and compress toward global parity when retail liquidity normalizes.',
        ],
      },
      {
        h2: 'Separating Local Premium, Dealer Spread, Making Fees, and Taxes',
        paragraphs: [
          'Always distinguish these four components when auditing a purchase quote:',
        ],
        bullets: [
          'Local Premium: Difference between local raw gram price and global theoretical parity.',
          'Dealer Spread: Gap between shop sell price and buyback price for raw gold.',
          'Making Fee: Fabrication cost (lowest for sealed 24K bars and 21K coins).',
          'Hallmark & VAT: Statutory fees applied to the workmanship portion.',
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة المكونات الأربعة لتسعير الذهب في مصر',
      headers: ['المكون السعري', 'تعريفه', 'هل يدخل في السعر الخام؟'],
      rows: [
        ['السعر العالمي النظري', 'تحويل XAU/USD بسعر الصرف البنكي', 'نعم — المرجع الأساسي'],
        ['الفجوة السعرية (Premium)', 'علاوة أو خصم العرض والطلب المحلي', 'تظهر في السعر المحلي الخام عند توفره'],
        ['هامش التاجر (Spread)', 'الفرق بين سعر البيع وسعر الشراء', 'نعم — بين عمودَي البيع والشراء'],
        ['المصنعية والدمغة والضريبة', 'تكلفة التصنيع والدمغة على القطعة', 'لا — تُحسب منفصلة في الفاتورة'],
      ],
    },
    tableEn: {
      caption: 'Four Distinct Components of Egyptian Gold Pricing',
      headers: ['Component', 'Definition', 'Included in Raw Gram Quote?'],
      rows: [
        ['Global Theoretical Parity', 'XAU/USD converted at official USD/EGP', 'Yes — Baseline Reference'],
        ['Local Market Premium', 'Domestic supply/demand adjustment', 'Only in verified local feed'],
        ['Dealer Spread', 'Retail sell vs. buyback difference', 'Yes — Shown as Sell/Buy'],
        ['Making Fee & Hallmark', 'Fabrication & statutory stamp/VAT', 'No — Billed separately'],
      ],
    },
    faqsAr: [
      { q: 'هل الفجوة السعرية تعني أن السعر المحلي خاطئ؟', a: 'لا؛ الفجوة تعكس ظروف العرض والطلب والسيولة داخل السوق المحلي، لكن معرفتها تساعدك على تحديد ما إذا كان توقيت الشراء مناسبًا مقارنة بالمرجع العالمي.' },
      { q: 'متى يظهر مؤشر دولار الصاغة الضمني؟', a: 'يُحسب دولار الصاغة الضمني فقط عند وجود تسعيرة سوق محلي مصرية موثقة ومحدثة، ولا يُفترض أبدًا من السعر العالمي وحده.' },
      { q: 'كيف أتابع السعر العالمي وسعر الصرف معًا؟', a: 'يمكنك متابعة XAU/USD وUSD/EGP مباشرة من لوحة الأسواق الرئيسية في GoldPulse Live وصفحة أسعار الذهب في مصر.' },
    ],
    faqsEn: [
      { q: 'Does a local premium mean the local market price is incorrect?', a: 'No — it reflects real domestic supply-demand balance, and measuring it helps buyers evaluate entry timing relative to global parity.' },
      { q: 'When should implied Sagha USD/EGP be displayed?', a: 'Only when a verified, non-expired local Egyptian market quote is active; it is never fabricated from global parity alone.' },
      { q: 'Where can I compare XAU/USD and USD/EGP live?', a: 'Both are tracked live inside the GoldPulse Live homepage market switcher and the Egypt Gold Prices page.' },
    ],
    relatedLinks: [
      { labelAr: 'أسعار الذهب في مصر اليوم', labelEn: 'Egypt Gold Prices Today', path: '/gold-prices/egypt' },
      { labelAr: 'سعر الدولار مقابل الجنيه USD/EGP', labelEn: 'USD/EGP Live Rate', path: '/forex/usd-egp' },
      { labelAr: 'مقارنة أسعار الذهب بين الدول', labelEn: 'Compare Gold Prices Worldwide', path: '/gold-prices/compare' },
      { labelAr: 'منصة أسعار الذهب الرئيسية', labelEn: 'GoldPulse Live Home', path: '/' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'how-to-read-gold-buy-sell-prices-spread',
    category: 'gold',
    publishedAt: '2026-12-01',
    updatedAt: '2026-12-01',
    readingTimeMin: 5,
    authorName: 'فريق تحرير منصة أسعار الذهب — نبض الذهب مباشر',
    authorRoleAr: 'تحليل أسواق الذهب والمعادن الثمينة',
    authorRoleEn: 'Gold & Precious Metals Editorial Desk',
    imageUrl: '/assets/goldprice/gold-bullion-weights.webp',
    imageAltAr: 'دليل قراءة سعر البيع وسعر الشراء للذهب وفهم هامش التاجر والمصنعية',
    imageAltEn: 'Guide to reading gold buy and sell prices and understanding dealer spreads',
    titleAr: 'كيف تقرأ أسعار شراء وبيع الذهب وتفهم هامش التاجر والمصنعية؟',
    titleEn: 'How to Read Gold Buy & Sell Prices and Understand Dealer Spreads',
    metaTitleAr: 'كيف تقرأ أسعار شراء وبيع الذهب وتفهم هامش التاجر قبل الذهاب للصاغة؟ | GoldPulse Live',
    metaTitleEn: 'Gold Buy vs. Sell Price & Dealer Spread Explained Simply | GoldPulse Live',
    metaDescriptionAr: 'دليل مبسط لفهم الفرق بين سعر البيع للمستهلك وسعر الشراء من المستهلك في لوحات أسعار الذهب، وكيف تحسب تكلفة الفاتورة الحقيقية وتتفادى الأخطاء الشائعة.',
    metaDescriptionEn: 'Clear guide to reading gold sell vs. buyback quotes, calculating your real total invoice with making fees, and avoiding common retail spread mistakes.',
    introAr: 'في لوحات أسعار الذهب الموجهة للمستهلك يمثل «سعر البيع» السعر الذي يبيع به التاجر الجرام الخام لك عند الشراء (وهو الأعلى)، بينما يمثل «سعر الشراء» السعر الذي يشتري به التاجر الذهب منك عند البيع (وهو الأقل)، والفرق بينهما يُسمى هامش التاجر (Spread).',
    introEn: 'On consumer gold price boards, the "Sell" price is the higher raw-gram rate at which the dealer sells gold to you, while the "Buy" (Buyback) price is the lower rate at which the dealer buys gold back from you. The difference is the dealer spread.',
    sectionsAr: [
      {
        h2: 'الفرق العملي بين سعر البيع وسعر الشراء من منظورك كمستهلك',
        paragraphs: [
          'القاعدة السهلة التي تمنع أي التباس عند قراءة لوحة الأسعار: السعر الأعلى هو ما تدفعه عند شراء الذهب الخام (قبل المصنعية والدمغة)، والسعر الأقل هو ما تحصل عليه عند بيع ذهبك للتاجر.',
          'كلما كان الفارق (السبريد) بين سعر البيع وسعر الشراء أضيق دلّ ذلك على استقرار السوق وارتفاع السيولة، بينما يتسع الفارق عادة في ساعات التقلب الحاد أو عند تذبذب الأونصة العالمية بسرعة.',
        ],
      },
      {
        h2: 'لماذا قد يخصم التاجر نسبة إضافية عند بيع المشغولات المستعملة؟',
        paragraphs: [
          'عند بيع السبائك المغلفة المعتمدة يلتزم التاجر عادة بسعر الشراء المعلن مع إمكانية استرداد جزء من الكاش باك وفق شروط الشركة المصنعة، بشرط بقاء الغلاف سليمًا مع الفاتورة.',
          'أما عند بيع المشغولات المستعملة أو الكسر فقد يخصم بعض التجار نسبة تتراوح غالبًا بين 1% و2% من سعر الشراء مقابل إعادة التكرير أو إزالة الفصوص غير الذهبية، ولذلك من المهم السؤال عن سياسة الاسترداد مسبقًا.',
        ],
      },
      {
        h2: 'كيف تراجع فاتورة شراء الذهب في 3 خطوات سريعة؟',
        paragraphs: [
          'قبل الدفع في متجر الصاغة، تأكد من تطابق بنود الفاتورة مع القاعدة الحسابية التالية:',
        ],
        bullets: [
          '1. اضرب الوزن الصافي بالجرام في سعر البيع المعلن للعيار في لحظة الشراء.',
          '2. أضف المصنعية والدمغة المتفق عليها لكل جرام (أو للقطعة كاملة حسب الاتفاق).',
          '3. تحقق من إدراج العيار والوزن والختم وتفصيل المصنعية بوضوح في فاتورة رسمية.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Sell vs. Buy Price from the Consumer Perspective',
        paragraphs: [
          'Remember one simple rule: the higher quote is what you pay per raw gram when buying (before making fees), and the lower quote is what you receive when selling gold back to a shop.',
          'Narrow spreads indicate calm, liquid markets, whereas wider spreads typically appear during sharp XAU/USD or FX volatility.',
        ],
      },
      {
        h2: 'Why Used Jewelry May Carry an Extra Buyback Deduction',
        paragraphs: [
          'Sealed investment bullion bars generally fetch the published buyback rate (plus partial cashback if unopened with invoice), whereas worn retail jewelry may incur a 1%–2% refining or stone-removal deduction.',
        ],
      },
      {
        h2: 'Auditing Your Gold Invoice in Three Steps',
        paragraphs: ['Verify three numbers before paying at any shop:'],
        bullets: [
          'Multiply net gram weight by the live Sell rate for the exact karat.',
          'Add the agreed making fee and hallmark charge separately.',
          'Confirm net weight, fineness, and itemized fees appear on the official receipt.',
        ],
      },
    ],
    tableAr: {
      caption: 'ملخص سريع لقراءة أسعار البيع والشراء في لوحة GoldPulse Live',
      headers: ['نوع العملية التي تقوم بها', 'العمود الذي تنظر إليه', 'هل تُضاف مصنعية؟'],
      rows: [
        ['أنت تشتري ذهبًا من التاجر', 'سعر البيع (الأعلى)', 'نعم — حسب نوع السبيكة أو المشغولات'],
        ['أنت تبيع ذهبًا للتاجر', 'سعر الشراء (الأقل)', 'لا — وقد يُرد كاش باك للسبائك المغلفة'],
      ],
    },
    tableEn: {
      caption: 'Quick Reference: Reading Gold Sell & Buy Quotes',
      headers: ['Your Action', 'Column to Check', 'Making Fee Applied?'],
      rows: [
        ['Buying gold from a shop', 'Sell Price (Higher)', 'Yes — varies by bar vs. jewelry'],
        ['Selling gold back to a shop', 'Buy Price (Lower)', 'No — sealed bars may earn partial cashback'],
      ],
    },
    faqsAr: [
      { q: 'لماذا يظهر سعر البيع أعلى من سعر الشراء؟', a: 'لأن اللوحة مكتوبة من منظور المتجر/السوق: المتجر يبيع للمستهلك بالسعر الأعلى ويشتري منه بالسعر الأقل، والفرق هو هامش التاجر.' },
      { q: 'هل أسترد المصنعية عند بيع الذهب؟', a: 'في المشغولات لا تُسترد المصنعية عند البيع، أما في السبائك والجنيهات المغلفة المعتمدة فيُسترد جزء منها ككاش باك إذا ظلت داخل غلافها السليم.' },
    ],
    faqsEn: [
      { q: 'Why is the Sell quote higher than the Buy quote?', a: 'Quotes are framed from the dealer side: the dealer sells to you at the higher rate and buys back from you at the lower rate.' },
      { q: 'Can making fees be recovered on resale?', a: 'Jewelry making fees are non-recoverable, while unopened certified bullion bars often qualify for partial cashback.' },
    ],
    relatedLinks: [
      { labelAr: 'جدول أسعار الذهب المباشر في مصر', labelEn: 'Egypt Live Gold Table', path: '/gold-prices/egypt' },
      { labelAr: 'حاسبة مصنعية الذهب', labelEn: 'Gold Making Fee Calculator', path: '/tools/gold-making-fee' },
      { labelAr: 'أسعار سبائك الذهب والجنيهات', labelEn: 'Bullion & Gold Pounds', path: '/bullion' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'track-21k-gold-gram-price-egypt-guide',
    category: 'gold',
    publishedAt: '2026-12-01',
    updatedAt: '2026-12-01',
    readingTimeMin: 5,
    authorName: 'فريق تحرير منصة أسعار الذهب — نبض الذهب مباشر',
    authorRoleAr: 'تحليل أسواق الذهب والمعادن الثمينة',
    authorRoleEn: 'Gold & Precious Metals Editorial Desk',
    imageUrl: '/assets/goldprice/egyptian-gold-pound.webp',
    imageAltAr: 'متابعة سعر جرام الذهب عيار 21 والجنيه الذهب لحظة بلحظة في مصر',
    imageAltEn: 'Tracking live 21K gold gram price and Egyptian Gold Pound daily',
    titleAr: 'كيف تتابع سعر جرام الذهب عيار 21 لحظة بلحظة في مصر؟',
    titleEn: 'How to Track the 21K Gold Gram Price Live in Egypt',
    metaTitleAr: 'كيف تتابع سعر جرام الذهب عيار 21 لحظة بلحظة في مصر والعالم؟ | GoldPulse Live',
    metaTitleEn: 'How to Track Live 21K Gold Price in Egypt & Gold Pound Parity | GoldPulse Live',
    metaDescriptionAr: 'تعرف على سبب تصدر عيار 21 لسوق الذهب في مصر، وكيفية متابعة حركته لحظة بلحظة وعلاقته بالجنيه الذهب وسعر الأونصة العالمية والدولار.',
    metaDescriptionEn: 'Learn why 21K gold benchmarks the Egyptian market, how it links to the 8g Gold Pound, and the best daily routine to track live XAU/USD and USD/EGP drivers.',
    introAr: 'يُعد عيار 21 (نقاء 875 — أي 87.5% ذهبًا خالصًا) المعيار الرئيسي لتسعير السوق المصري وأساس حساب الجنيه الذهب (8 جرامات من عيار 21)، وتتحرك قيمته يوميًا استجابة لثلاثة عوامل رئيسية: سعر الأونصة العالمية XAU/USD، سعر صرف USD/EGP، وحجم العرض والطلب المحلي.',
    introEn: '21K gold (87.5% pure gold, hallmark 875) is the benchmark karat of the Egyptian market and the basis of the 8-gram Egyptian Gold Pound. Its daily price responds to three drivers: global XAU/USD spot, USD/EGP exchange rates, and local supply-demand balance.',
    sectionsAr: [
      {
        h2: 'لماذا عيار 21 هو المؤشر الأهم في السوق المصري؟',
        paragraphs: [
          'يجمع عيار 21 بين نسبة نقاء مرتفعة (87.5%) وصلابة مناسبة لتشكيل المشغولات التقليدية والجنيهات الذهبية، كما يتميز بأعلى سيولة وأوسع انتشار عند إعادة البيع في جميع محافظات مصر مقارنة ببقية العيارات.',
          'بمجرد معرفة سعر جرام عيار 21 الخام، يمكنك استنتاج سعر الجنيه الذهب الخام بضربه في 8، وسعر عيار 24 بقسمته على 0.875، وسعر عيار 18 بضربه في (18 ÷ 21).',
        ],
      },
      {
        h2: 'أفضل روتين يومي لمتابعة تغيرات عيار 21 دون تشتت',
        paragraphs: [
          'بدل متابعة شائعات عشوائية على وسائل التواصل، راقب ثلاث إشارات منظمة على منصة نبض الذهب مباشر:',
        ],
        bullets: [
          '1. اتجاه الأونصة العالمية XAU/USD عند افتتاح جلسات لندن ونيويورك وصدور البيانات الاقتصادية الأمريكية.',
          '2. حركة زوج USD/EGP والعملات الرئيسية في قسم الفوركس داخل لوحة الأسواق الرئيسية.',
          '3. مراجعة الرسوم البيانية الحية ومؤشرات التحليل الفني قبل اتخاذ قرار الشراء التدريجي.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Why 21K Gold Is Egypt’s Primary Benchmark',
        paragraphs: [
          '21K balances high gold purity (87.5%) with durability for coins and jewelry, delivering the deepest resale liquidity nationwide. Knowing raw 21K immediately lets you derive the 8g Gold Pound (21K × 8) and other karats.',
        ],
      },
      {
        h2: 'A Disciplined Daily Routine for Tracking 21K Moves',
        paragraphs: ['Monitor three objective signals on GoldPulse Live rather than social-media rumors:'],
        bullets: [
          'Global XAU/USD direction across London and New York trading sessions.',
          'Live USD/EGP movements in the Homepage Forex switcher.',
          'Interactive charts and technical levels to pace staged purchases.',
        ],
      },
    ],
    tableAr: {
      caption: 'علاقة عيار 21 بباقي العيارات والجنيه الذهب',
      headers: ['العيار / الوحدة', 'نسبة النقاء', 'المعادلة المرجعية من عيار 21'],
      rows: [
        ['عيار 21', '87.5% (875)', 'السعر الأساسي المرجعي'],
        ['الجنيه الذهب (8 جم)', '87.5% (عيار 21)', 'سعر جرام عيار 21 × 8 (قبل مصنعية السك)'],
        ['عيار 24', '99.99% (999.9)', 'سعر عيار 21 ÷ 0.875'],
        ['عيار 18', '75.0% (750)', 'سعر عيار 21 × (18 ÷ 21)'],
      ],
    },
    tableEn: {
      caption: 'How 21K Relates to Other Karats & the Gold Pound',
      headers: ['Karat / Unit', 'Purity', 'Formula from 21K'],
      rows: [
        ['21K Gold', '87.5% (875)', 'Base Reference'],
        ['Egyptian Gold Pound (8g)', '87.5% (21K)', '21K Gram Rate × 8 (before minting fee)'],
        ['24K Gold', '99.99% (999.9)', '21K ÷ 0.875'],
        ['18K Gold', '75.0% (750)', '21K × (18 ÷ 21)'],
      ],
    },
    faqsAr: [
      { q: 'كم جرامًا يزن الجنيه الذهب في مصر؟', a: 'يزن الجنيه الذهب القياسي 8 جرامات من الذهب عيار 21 (أي يحتوي على 7 جرامات من الذهب الخالص عيار 24).' },
      { q: 'أيهما أفضل للادخار: عيار 21 أم سبائك عيار 24؟', a: 'كلاهما ممتاز للادخار؛ السبائك عيار 24 توفر أقل مصنعية في الأوزان المتوسطة والكبيرة، بينما يوفر الجنيه الذهب عيار 21 مرونة عالية عند التسييل.' },
    ],
    faqsEn: [
      { q: 'How much does the Egyptian Gold Pound weigh?', a: 'A standard Egyptian Gold Pound weighs exactly 8 grams of 21K gold (containing 7 grams of pure 24K gold).' },
      { q: 'Should savers choose 21K coins or 24K bars?', a: 'Both are strong savings vehicles: 24K bars minimize per-gram fees on larger weights, while 21K sovereign coins offer convenient partial liquidity.' },
    ],
    relatedLinks: [
      { labelAr: 'سعر جرام الذهب عيار 21 الآن في مصر', labelEn: 'Live 21K Gold in Egypt', path: '/gold-prices/egypt' },
      { labelAr: 'التحليل الفني للذهب XAU/USD', labelEn: 'Gold Technical Analysis', path: '/technical-analysis' },
      { labelAr: 'منصة أسعار الذهب — الرئيسية', labelEn: 'GoldPulse Live Home', path: '/' },
    ],
    sources: GOLD_SOURCES,
  },
  {
    slug: 'gold-calculators-pound-making-fee-zakat-guide',
    category: 'gold',
    publishedAt: '2026-12-01',
    updatedAt: '2026-12-01',
    readingTimeMin: 6,
    authorName: 'فريق تحرير منصة أسعار الذهب — نبض الذهب مباشر',
    authorRoleAr: 'تحليل أسواق الذهب والمعادن الثمينة',
    authorRoleEn: 'Gold & Precious Metals Editorial Desk',
    imageUrl: '/assets/goldprice/academy-calculator-models.webp',
    imageAltAr: 'دليل أدوات وحاسبات قيمة الذهب والجنيه الذهب والمصنعية والزكاة',
    imageAltEn: 'Guide to gold value, Gold Pound, making fee, and Zakat calculators',
    titleAr: 'دليل أدوات حساب قيمة الذهب والجنيه الذهب والمصنعية والزكاة',
    titleEn: 'Complete Guide to Gold Value, Gold Pound, Making Fee & Zakat Calculators',
    metaTitleAr: 'دليل أدوات حساب قيمة الذهب والجنيه الذهب والمصنعية والزكاة بدقة | GoldPulse Live',
    metaTitleEn: 'Gold Value, Making Fee & Gold Zakat Calculator Guide | GoldPulse Live',
    metaDescriptionAr: 'استخدم أدوات وحاسبات منصة أسعار الذهب لحساب تكلفة الجنيه الذهب والسبائك والمشغولات بالمصنعية والدمغة، وحساب نصاب وزكاة الذهب (85 جرام عيار 24) بدقة فورية.',
    metaDescriptionEn: 'Use GoldPulse Live calculators to compute Gold Pound, bullion bar, and jewelry totals with making fees, plus accurate Gold Zakat based on the 85g 24K Nisab.',
    introAr: 'تُمكّنك أدوات حساب الذهب الدقيقة من تحويل السعر الخام للجرام إلى التكلفة النهائية الحقيقية قبل الشراء أو البيع، عبر إدخال الوزن والعيار والمصنعية والدمغة، كما تحسب تلقائيًا قيمة الجنيه الذهب (8 جرام عيار 21) ونصاب زكاة الذهب (85 جرامًا من عيار 24 بنسبة 2.5%).',
    introEn: 'Accurate gold calculators turn raw gram quotes into your real out-of-pocket total by factoring weight, karat, making fees, and hallmark charges — and automatically compute Gold Pound value (8g of 21K) and Gold Zakat (2.5% above the 85g 24K Nisab).',
    sectionsAr: [
      {
        h2: 'كيف تحسب سعر الجنيه الذهب والسبائك بدقة؟',
        paragraphs: [
          'السعر الخام للجنيه الذهب يساوي ببساطة (سعر جرام عيار 21 × 8)، ثم تُضاف مصنعية السك والتغليف المقررة على الجنيه. أما السبائك الخالصة (عيار 24 نقاء 999.9) فتُحسب بضرب سعر جرام عيار 24 في وزن السبيكة (من 1 جرام حتى 1 كيلوجرام) مع إضافة مصنعية السبيكة التي تقل تدريجيًا كلما زاد الوزن.',
          'بإدخال هذه الأرقام في حاسبة GoldPulse Live تحصل فورًا على التكلفة الإجمالية ونسبة المصنعية إلى سعر الذهب الخام، مما يسهل مقارنة أكثر من وزن قبل الشراء.',
        ],
      },
      {
        h2: 'كيف تعمل حاسبة زكاة الذهب لعيارات 24 و21 و18؟',
        paragraphs: [
          'يُقاس نصاب زكاة الذهب بما يعادل 85 جرامًا من الذهب الخالص عيار 24 (أي ما يعادل تقريبًا 97.14 جرامًا من عيار 21 أو 113.33 جرامًا من عيار 18).',
          'وبمجرد بلوغ مجموع ما تملكه من الذهب الخالص هذا النصاب وحولان الحول الهجري، تحسب حاسبة زكاة الذهب مقدار الـ 2.5% بالجرام وبالقيمة النقدية الجارية وفق السعر الحي فورًا.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Calculating Gold Pound & Bullion Bar Totals',
        paragraphs: [
          'Raw Gold Pound value equals (21K gram price × 8) plus minting/packaging fee. Pure 24K bars equal (24K gram price × weight in grams) plus per-gram fabrication fee, which drops steadily at higher bar weights.',
        ],
      },
      {
        h2: 'How the Gold Zakat Calculator Handles 24K, 21K, and 18K',
        paragraphs: [
          'The Gold Zakat Nisab is 85 grams of pure 24K gold — equivalent to roughly 97.14 grams of 21K or 113.33 grams of 18K. Once held above Nisab for one lunar year, the calculator computes the exact 2.5% obligation at live market value.',
        ],
      },
    ],
    tableAr: {
      caption: 'نصاب زكاة الذهب المكافئ حسب العيار (ما يعادل 85 جرام عيار 24)',
      headers: ['العيار', 'نسبة الذهب الخالص', 'الوزن المكافئ للنصاب بالجرام', 'نسبة الزكاة'],
      rows: [
        ['عيار 24', '100% (999.9)', '85.00 جرام', '2.5%'],
        ['عيار 21', '87.5% (875)', '97.14 جرام', '2.5%'],
        ['عيار 18', '75.0% (750)', '113.33 جرام', '2.5%'],
      ],
    },
    tableEn: {
      caption: 'Gold Zakat Nisab Weight Equivalent by Karat (85g Pure 24K)',
      headers: ['Karat', 'Pure Gold %', 'Equivalent Nisab Weight', 'Zakat Rate'],
      rows: [
        ['24K', '100% (999.9)', '85.00 g', '2.5%'],
        ['21K', '87.5% (875)', '97.14 g', '2.5%'],
        ['18K', '75.0% (750)', '113.33 g', '2.5%'],
      ],
    },
    faqsAr: [
      { q: 'هل تُحسب زكاة الذهب على السعر بالمصنعية أم السعر الخام؟', a: 'تُقيّم زكاة الذهب على قيمة الذهب الخام وفق سعر الشراء الجاري في السوق يوم إخراج الزكاة دون إضافة المصنعية.' },
      { q: 'كيف أحسب تكلفة سبيكة 10 جرام عيار 24؟', a: 'اضرب سعر جرام عيار 24 الحي في 10 ثم أضف مصنعية السبيكة (وهي أقل بكثير للجرام مقارنة بسبيكة 1 جرام)، أو استخدم حاسبة المصنعية مباشرة.' },
    ],
    faqsEn: [
      { q: 'Is Gold Zakat calculated on raw metal value or including making fees?', a: 'Gold Zakat is evaluated on the pure gold resale value at current market rates without retail workmanship fees.' },
      { q: 'How do I calculate a 10g 24K bar total?', a: 'Multiply live 24K gram price by 10 and add the sealed bar making fee, or enter it directly into the GoldPulse Live Making Fee Calculator.' },
    ],
    relatedLinks: [
      { labelAr: 'جميع حاسبات الذهب والمال', labelEn: 'All Gold & Finance Calculators', path: '/tools' },
      { labelAr: 'حاسبة المصنعية والدمغة', labelEn: 'Gold Making Fee Calculator', path: '/tools/gold-making-fee' },
      { labelAr: 'حاسبة زكاة الذهب الشرعية', labelEn: 'Gold Zakat Calculator', path: '/tools/gold-zakat' },
      { labelAr: 'أسعار الذهب اليوم في مصر', labelEn: 'Egypt Live Gold Prices', path: '/gold-prices/egypt' },
    ],
    sources: GOLD_SOURCES,
  },
];
