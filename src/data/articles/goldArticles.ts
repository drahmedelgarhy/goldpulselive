import type { KnowledgeArticle } from './types';

const GP_LIVE_SOURCES = [
  { name: 'World Gold Council — Global Bullion Market Data', url: 'https://www.gold.org/' },
  { name: 'LBMA — London Precious Metals Benchmark Standards', url: 'https://www.lbma.org.uk/' },
  { name: 'منهجية التسعير الرسمية في نبض الذهب مباشر', url: 'https://goldpulselive.com/methodology' },
];

export const GOLD_KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    slug: 'how-to-invest-in-gold',
    category: 'gold',
    publishedAt: '2026-12-01',
    updatedAt: '2026-12-14',
    readingTimeMin: 7,
    authorName: 'هيئة تحرير نبض الذهب مباشر',
    authorRoleAr: 'قسم أبحاث المعادن النفيسة والأسواق العربية',
    authorRoleEn: 'GoldPulse Live Metals Research Desk',
    imageUrl: '/assets/goldprice/gold-bullion-weights.webp',
    imageAltAr: 'سبائك ذهب عيار 24 بأوزان ادخارية متعددة',
    imageAltEn: 'Assorted 24K bullion bars for structured gold saving',
    titleAr: 'دليل الادخار والاستثمار الذكي في الذهب: كيف تبني خطة متوازنة بدون هدر المصنعية؟',
    titleEn: 'Strategic Gold Saving Blueprint: Cutting Retail Markup & Managing Timing Risk',
    metaTitleAr: 'دليل الادخار والاستثمار في الذهب 2026 | خطة تقليل المصنعية | نبض الذهب مباشر',
    metaTitleEn: 'Strategic Gold Saving Blueprint & Fee Optimization | GoldPulse Live',
    metaDescriptionAr: 'خطة عملية للمستثمر العربي والمصري لشراء الذهب بأقل تكلفة ممكنة، اختيار الأوزان المثالية، قراءة الفجوة السعرية، وحساب نقطة التعادل قبل الشراء.',
    metaDescriptionEn: 'Actionable framework for physical gold accumulation covering 24K bars vs coins, staged buying tranches, local price gap monitoring, and breakeven calculation.',
    introAr: 'يميل كثير من المشترين الجدد إلى التعامل مع الذهب كصفقة سريعة لتحقيق ربح شهري، لكن القراءة الاقتصادية الدقيقة تثبت أن الدور الحقيقي للمعدن الأصفر هو حماية القوة الشرائية للمدخرات على مدى سنوات. النجاح في هذا المسار يعتمد على ثلاثة أعمدة رئيسية: خفض رسوم التصنيع إلى الحد الأدنى، الشراء على دفعات هادئة بعيداً عن موجات الذعر، ومراقبة الفجوة بين السعر المحلي والعالمي لحظة التنفيذ.',
    introEn: 'Physical gold serves primarily as a multi-year store of purchasing power rather than a rapid trading instrument. Successful savers focus on three levers: keeping dealer fabrication charges minimal, deploying cash in staged tranches instead of chasing spikes, and checking local spot parity before locking any quote.',
    sectionsAr: [
      {
        h2: 'القاعدة الأولى: طابق نوع الذهب مع المدة الزمنية لمدخراتك',
        paragraphs: [
          'قبل التوجه إلى أي تاجر صاغة أو شركة سبائك، اسأل نفسك سؤالاً مباشراً: هل أحتاج هذه الأموال خلال أقل من عام أم أرغب في تجميدها لمدة سنتين إلى خمس سنوات؟ إذا كانت المدة قصيرة فقد تلتهم فروق البيع والشراء والمصنعية أي مكسب محتمل، أما في المدى المتوسط والطويل فيستعيد الذهب تفوقه كأداة تحوّط ضد التضخم وتراجع قيمة العملات.',
          'لتقليل التوتر النفسي الناتج عن تقلب الأونصة، قسّم المبلغ المرصود للذهب إلى أربع أو ست دفعات شهرية متساوية؛ هذه الطريقة المعروفة بمتوسط التكلفة تمنعك من حبس كامل سيولتك عند قمة سعرية مفاجئة.',
        ],
        bullets: [
          'اجعل الذهب جزءاً متوازناً من أصولك مع الاحتفاظ بصندوق طوارئ نقدي يغطي التزاماتك القريبة.',
          'تجنب تماماً شراء الذهب بالديون أو بأموال مطلوبة خلال أسابيع قليلة.',
        ],
      },
      {
        h2: 'القاعدة الثانية: احسب نقطة التعادل قبل دفع الجنيه الأول',
        h3: 'مقارنة رقمية توضح أثر المصنعية على صافي العائد',
        paragraphs: [
          'عندما تشتري سبيكة معتمدة عيار 24 بوزن 20 جراماً، تكون مصنعية الجرام محدودة نسبياً كما تستعيد جزءاً منها عند بيعها بغلافها السليم؛ وبالتالي يكفي ارتفاع طفيف يتراوح بين 1.5% و2.5% لتتجاوز نقطة التعادل وتبدأ في تحقيق ربح صافٍ.',
          'على النقيض تماماً، إذا اتجهت إلى مشغولات مزخرفة مرتفعة المصنعية فقد تبدأ رحلتك الادخارية بفارق تكلفة يتراوح بين 7% و12%، ما يعني انتظار موجة صعود قوية لمجرد استرداد رأس مالك الأصلي.',
        ],
      },
      {
        h2: 'القاعدة الثالثة: راقب دولار الصاغة والفجوة السعرية في مصر',
        paragraphs: [
          'في السوق المصري لا يكفي النظر إلى شاشة الأونصة العالمية وحدها، لأن تسعير الصاغة قد يتحرك أحياناً أعلى من السعر الرسمي المحسوب بسعر صرف البنك عندما يشتد الإقبال المحلي. متابعة مؤشر الفجوة السعرية على نبض الذهب مباشر تمنحك ميزة واضحة لتفادي الشراء في لحظات التضخم المؤقت للفجوة.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Aligning Holding Horizon With the Right Bullion Format',
        paragraphs: [
          'Before buying physical metal, define whether the funds are committed for two to five years or could be needed within months. Short horizons expose buyers to dealer bid-ask spreads and making charges, while multi-year allocation lets gold fulfill its currency-hedging role.',
          'Splitting capital into scheduled monthly tranches builds an even cost basis and removes the emotional pressure of calling intraday tops or bottoms.',
        ],
        bullets: [
          'Keep liquid emergency cash outside your gold allocation to avoid forced selling during dips.',
          'Use certified 24K bars or sealed 21K sovereign coins rather than high-markup ornamental pieces.',
        ],
      },
      {
        h2: 'Understanding Breakeven Thresholds Before Checkout',
        h3: 'How Dealer Markups Reshape Net Performance',
        paragraphs: [
          'A factory-sealed 20g or 31.1g 24K bullion bar generally carries a modest net premium after sealed cashback, allowing buyers to pass breakeven on a small market gain. Ornate retail jewelry often embeds 8% to 15% non-recoverable workmanship fees that weigh heavily on resale recovery.',
        ],
      },
      {
        h2: 'Checking Local Parity & Egypt Sagha Spreads',
        paragraphs: [
          'In markets such as Egypt, domestic dealer quotes can temporarily diverge from international XAU/USD × official bank FX parity when local demand surges. Checking the live Fair Price Gap monitor on GoldPulse Live helps buyers avoid paying inflated temporary local premiums.',
        ],
      },
    ],
    tableAr: {
      caption: 'تقييم خيارات حفظ القيمة في الذهب حسب النقاء والمرونة',
      headers: ['نوع الأصل الذهبي', 'درجة النقاء', 'تكلفة المصنعية الصافية', 'الاستخدام الأنسب'],
      rows: [
        ['سبائك عيار 24 (20–100 جم)', '999.9 بالألف', 'الأقل في السوق مع كاش باك', 'الادخار التراكمي طويل الأمد'],
        ['سبائك صغيرة (1–10 جم)', '999.9 بالألف', 'متوسطة مع سيولة مرتفعة', 'الميزانيات الشهرية المرنة'],
        ['الجنيه الذهب المغلف (8 جم)', 'عيار 21 (875)', 'منخفضة ومنافسة جداً', 'الادخار مع سهولة التسييل الجزئي'],
        ['المجوهرات والمشغولات', 'عيار 21 / 18', 'مرتفعة وغير مستردة عند البيع', 'الزينة والاستخدام الشخصي'],
      ],
    },
    tableEn: {
      caption: 'Evaluating Physical Gold Vehicles by Purity & Efficiency',
      headers: ['Gold Format', 'Fineness', 'Net Fee Drag', 'Ideal Purpose'],
      rows: [
        ['Mid/Large 24K Bars (20g–100g)', '999.9 / 1000', 'Lowest net premium + cashback', 'Long-term wealth preservation'],
        ['Small 24K Bars (1g–10g)', '999.9 / 1000', 'Moderate per-gram fee', 'Monthly incremental saving'],
        ['Sealed 21K Gold Pound (8g)', '875.0 / 1000', 'Competitive low markup', 'Flexible partial liquidation'],
        ['Retail Jewelry', '21K / 18K', 'High non-recoverable workmanship', 'Personal adornment'],
      ],
    },
    faqsAr: [
      { q: 'هل الأفضل شراء سبيكة واحدة كبيرة أم تقسيم المبلغ على عدة سبائك صغيرة؟', a: 'إذا لم تكن بحاجة لتسييل جزئي قريب فالسبيكة الأكبر تقلل مصنعية كل جرام، أما إذا رغبت في بيع جزء من مدخراتك مستقبلاً فالتنويع بين جنيهات ذهبية وسبائك 10 جم يمنحك مرونة عملية.' },
      { q: 'ما الحد الأدنى للوزن الذي يمكن البدء به في ادخار الذهب؟', a: 'يمكن البدء حتى بسبيكة 1 جرام أو 2.5 جرام أو ربع جنيه ذهب (2 جرام عيار 21)، والمهم هو الاستمرارية وتجنب المصنعية المبالغ فيها.' },
      { q: 'كيف أتأكد أن السعر المعروض أمام التاجر عادل؟', a: 'افتح شاشة نبض الذهب مباشر وقارن سعر العيار الرسمي وسعر الصاغة المعلن قبل احتساب المصنعية والدمغة.' },
    ],
    faqsEn: [
      { q: 'Should I buy one large bar or multiple smaller coins?', a: 'A single larger bar lowers per-gram minting overhead, while combining coins and 10g bars makes partial cash-outs much simpler later.' },
      { q: 'Can beginners start saving in gold with small monthly amounts?', a: 'Yes—1g and 2.5g sealed bars or 2g quarter gold pounds make gradual accumulation accessible without waiting to save a large lump sum.' },
      { q: 'How do I verify a fair dealer quote before paying?', a: 'Cross-check live official parity and Al-Sagha benchmark pricing on GoldPulse Live before adding itemized workmanship charges.' },
    ],
    relatedLinks: [
      { labelAr: 'أسعار الذهب المباشرة في مصر', labelEn: 'Egypt Live Gold Rates', path: '/gold-prices/egypt' },
      { labelAr: 'جدول أسعار السبائك 1 جم حتى 1 كجم', labelEn: 'Live Bullion Weight Table', path: '/bullion' },
      { labelAr: 'حاسبة مصنعية الذهب والضريبة', labelEn: 'Making Fee & VAT Calculator', path: '/tools/gold-making-fee' },
    ],
    sources: GP_LIVE_SOURCES,
  },
  {
    slug: 'gold-bars-vs-gold-pound',
    category: 'gold',
    publishedAt: '2026-12-02',
    updatedAt: '2026-12-14',
    readingTimeMin: 6,
    authorName: 'هيئة تحرير نبض الذهب مباشر',
    authorRoleAr: 'قسم أبحاث المعادن النفيسة والأسواق العربية',
    authorRoleEn: 'GoldPulse Live Metals Research Desk',
    imageUrl: '/assets/goldprice/egyptian-gold-pound.webp',
    imageAltAr: 'مقارنة عملية بين سبيكة عيار 24 والجنيه الذهب المصري عيار 21',
    imageAltEn: 'Practical comparison of 24K gold bars and the Egyptian 21K gold pound',
    titleAr: 'السبائك عيار 24 مقابل الجنيه الذهب عيار 21: أي خيار يحقق أعلى كفاءة لمدخراتك؟',
    titleEn: '24K Bullion Bars vs 21K Gold Pounds: Comparing Purity, Fees & Cash-Out Agility',
    metaTitleAr: 'الفرق بين السبائك والجنيه الذهب في مصر 2026 | أيهما أوفر؟ | نبض الذهب مباشر',
    metaTitleEn: '24K Bars vs 21K Gold Pounds in Egypt: Complete Fee Analysis | GoldPulse Live',
    metaDescriptionAr: 'قراءة تفصيلية بالأرقام تقارن بين السبائك المغلفة عيار 24 والجنيه الذهب 8 جرام عيار 21 من زاوية النقاء، الكاش باك، السيولة، وسهولة التسييل في مصر.',
    metaDescriptionEn: 'Numeric breakdown comparing 24K sealed gold bars against 8g 21K Gold Pounds across pure gold weight, dealer cashback, and rapid resale liquidity.',
    introAr: 'في لحظة اتخاذ قرار الادخار داخل سوق الصاغة المصري، ينحصر التنافس دائماً بين نجمين رئيسيين: السبيكة الذهبية الصافية عيار 24 والجنيه الذهب التقليدي أو المغلف عيار 21. وعلى الرغم من أن كليهما يتفوق بفارق شاسع على المشغولات المزخرفة، فإن اختيار الأنسب لميزانيتك يتوقف على حجم المبلغ، خطة التسييل الجزئي، وتدرج المصنعية مع زيادة الوزن.',
    introEn: 'Egyptian gold savers almost always narrow their choices down to two efficient instruments: 999.9 fine 24K bullion bars and 8g 21K Gold Pounds. Both crush decorative jewelry on fee efficiency, yet weight tiers and cash-out flexibility decide which fits your plan better.',
    sectionsAr: [
      {
        h2: 'كمية الذهب الصافي الفعلية في كل منهما',
        paragraphs: [
          'تتألف السبيكة الاستثمارية بالكامل من ذهب نقي بنسبة 999.9 بالألف وتأتي بأوزان مرنة تبدأ من جرام واحد وتصل إلى كيلوجرام كامل. في المقابل، يحمل الجنيه الذهب المصري وزناً ثابتاً قدره 8 جرامات من عيار 21 (نقاء 87.5%)، وهو ما يساوي حسابياً 7 جرامات بالضبط من الذهب الخالص مدمجة مع جرام واحد من النحاس لمنح العملة متانة عالية.',
          'بناءً على هذه الحقيقة الحسابية، فإن قيمة الذهب الخام في الجنيه الواحد تعادل دائماً قيمة 7 جرامات من عيار 24، ولا يوجد أي أفضلية سعرية خفية في قيمة المعدن نفسه بين العيارين.',
        ],
      },
      {
        h2: 'تأثير الوزن على مصنعية الجرام ونظام الكاش باك',
        paragraphs: [
          'عند المقارنة في الفئة الوزنية المتقاربة (مثل الجنيه الذهب بوزن 8 جم مقابل سبيكة 10 جم)، تكون تكلفة المصنعية ونسبة الاسترداد عند البيع بالغلاف المغلق متقاربة للغاية لدى أغلب الشركات المعتمدة في مصر.',
          'لكن بمجرد أن تتجه لميزانيات أكبر تتيح شراء سبيكة أونصة (31.1 جم) أو 50 جراماً أو 100 جرام، تنخفض مصنعية الجرام الواحد داخل السبيكة الكبيرة بوضوح، مما يمنح السبائك الثقيلة الصدارة في كفاءة التكلفة للمحافظ الأكبر.',
        ],
        bullets: [
          'اختر الجنيه الذهب (أو النصف والربع) إذا أردت بيع قطعة صغيرة عند الحاجة لسيولة طارئة دون المساس ببقية مدخراتك.',
          'اختر سبائك 31.1 جم أو 50 جم أو 100 جم عيار 24 إذا كان هدفك التراكم بعيد المدى بأقل رسوم ممكنة.',
          'حافظ على الغلاف البلاستيكي المؤمّن والفاتورة الأصلية لضمان الحصول على قيمة الكاش باك كاملة.',
        ],
      },
      {
        h2: 'سهولة البيع داخل مصر وخارجها',
        paragraphs: [
          'يتمتع الجنيه الذهب بسيولة فورية وشعبية ساحقة داخل كل محلات الصاغة في محافظات مصر، بينما تحظى سبائك عيار 24 المعتمدة بقبول عالمي أوسع في دول الخليج وأوروبا، ما يجعلها خياراً مثالياً للمغتربين والمسافرين.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Exact Fine Gold Content Inside Bars vs Coins',
        paragraphs: [
          'Investment bars are minted at 999.9 fineness across weights from 1g to 1kg. A standard 8-gram 21K Gold Pound contains exactly 7.00 grams of pure 24K gold plus 1.00 gram of copper for durability. Mathematically, raw gold melt value per pure gram is identical across both instruments.',
        ],
      },
      {
        h2: 'How Ticket Size Shifts Fee Efficiency',
        paragraphs: [
          'Around the 8g–10g level, factory-sealed Gold Pounds and 10g 24K bars carry nearly identical upfront making charges and cashback rebates. Once capital reaches 31.1g (1 oz), 50g, or 100g, per-gram minting charges drop noticeably on single larger 24K bars.',
        ],
        bullets: [
          'Choose 8g Gold Pounds or 4g/2g fractions when modular partial selling matters.',
          'Choose 31.1g–100g 24K bullion bars when minimizing per-gram cost on larger savings.',
        ],
      },
      {
        h2: 'Domestic vs Cross-Border Liquidity',
        paragraphs: [
          'The 21K Gold Pound commands instant recognition in every local Egyptian gold shop, whereas 999.9 hallmarked 24K bars enjoy seamless cross-border recognition across Saudi Arabia, the UAE, and international bullion desks.',
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة شاملة: سبائك 24K مقابل الجنيه الذهب 21K',
      headers: ['عنصر المقارنة', 'سبيكة عيار 24 المغلفة', 'الجنيه الذهب عيار 21'],
      rows: [
        ['نسبة النقاء', '99.99% ذهب صافي', '87.5% ذهب صافي (7 جم نقي + 1 جم سبيكة)'],
        ['تدرج الأوزان', '1 / 2.5 / 5 / 10 / 20 / 31.1 / 50 / 100 جم', '8 جم كامل · 4 جم نصف · 2 جم ربع'],
        ['أفضلية التكلفة', 'الأوفر في الأوزان المتوسطة والكبيرة', 'ممتازة عند الميزانيات المتدرجة'],
        ['القبول الجغرافي', 'قبول محلي وخليجي ودولي شامل', 'الأكثر رواجاً وسرعة داخل مصر'],
      ],
    },
    tableEn: {
      caption: 'Side-by-Side Comparison: Sealed 24K Bar vs 21K Gold Pound',
      headers: ['Factor', 'Sealed 24K Gold Bar', '21K Gold Pound'],
      rows: [
        ['Fine Purity', '99.99% fine gold', '87.5% fine (7g pure + 1g alloy)'],
        ['Available Sizes', '1g up to 1,000g', '8g full, 4g half, 2g quarter'],
        ['Fee Advantage', 'Lowest per gram at 31.1g+', 'Very efficient at 4g–16g tickets'],
        ['Geographic Reach', 'Global bullion standard', 'Deepest domestic demand in Egypt'],
      ],
    },
    faqsAr: [
      { q: 'هل يؤدي فتح غلاف السبيكة أو الجنيه المغلف إلى نقص قيمته عند البيع؟', a: 'قيمة معدن الذهب تظل كاملة حسب الوزن، لكن فتح الغلاف المؤمّن يلغي ميزة استرداد جزء من المصنعية (الكاش باك) لدى الشركة المصدِرة.' },
      { q: 'أيهما يرتفع سعره بنسبة أكبر عند صعود البورصة؟', a: 'نسبة الزيادة المئوية متطابقة تماماً لأن تسعير كليهما مرتبط بشكل مباشر بحركة الأونصة العالمية وسعر الصرف.' },
    ],
    faqsEn: [
      { q: 'Does breaking the sealed plastic assay card reduce metal value?', a: 'The intrinsic gold value stays unchanged, though opening the sealed sleeve typically forfeits the issuer’s partial making-fee cashback rebate.' },
      { q: 'Which appreciates faster during a gold rally?', a: 'Both track spot gold at identical percentage rates because both derive directly from international XAU/USD and local FX parity.' },
    ],
    relatedLinks: [
      { labelAr: 'سعر الجنيه الذهب اليوم مباشر', labelEn: 'Live Gold Pound Price', path: '/gold-pound-price' },
      { labelAr: 'أسعار سبائك الذهب اليوم', labelEn: '24K Bullion Prices', path: '/bullion' },
      { labelAr: 'حاسبة تكلفة السبائك', labelEn: 'Bullion Cost Calculator', path: '/tools/bullion-cost' },
    ],
    sources: GP_LIVE_SOURCES,
  },
  {
    slug: 'global-gold-price-vs-egypt-sagha-gap',
    category: 'gold',
    publishedAt: '2026-12-03',
    updatedAt: '2026-12-14',
    readingTimeMin: 7,
    authorName: 'هيئة تحرير نبض الذهب مباشر',
    authorRoleAr: 'وحدة متابعة السوق المصري ودولار الصاغة',
    authorRoleEn: 'Egypt Market & Sagha Dollar Desk',
    imageUrl: '/assets/goldprice/gold-silver-bullion.png',
    imageAltAr: 'شرح الفجوة السعرية بين سعر الذهب العالمي وسوق الصاغة المصري',
    imageAltEn: 'Explaining the pricing gap between global spot gold and Egypt Al-Sagha',
    titleAr: 'دولار الصاغة والفجوة السعرية في مصر: كيف تفهم الفرق بين السعر الرسمي وسعر السوق المحلي؟',
    titleEn: 'Egypt Sagha Dollar & Fair Price Gap: Why Local Quotes Diverge From Spot Parity',
    metaTitleAr: 'فهم دولار الصاغة والفجوة السعرية للذهب في مصر | نبض الذهب مباشر',
    metaTitleEn: 'Understanding Egypt Sagha Dollar & Gold Price Gap | GoldPulse Live',
    metaDescriptionAr: 'شرح مبسط وموثق بالأرقام لآلية احتساب دولار الصاغة في مصر، أسباب اتساع الفجوة السعرية أو اختفائها، وكيف تستخدم مؤشر الفجوة قبل الشراء والبيع.',
    metaDescriptionEn: 'Clear explanation of how implied Sagha USD works in Egypt, what expands or compresses the local gold premium, and how to read the live gap gauge.',
    introAr: 'يلاحظ المتابع اليومي لأسعار الذهب في مصر وجود رقمين مختلفين أحياناً: «السعر الرسمي العادل» المحسوب مباشرة من شاشة البورصة العالمية وسعر صرف الدولار في البنوك المصرية، و«سعر الصاغة الفعلي» الذي يتداول به التجار في السوق المحلي. المسافة بين هذين الرقمين هي ما نرصده لحظياً باسم «الفجوة السعرية» و«دولار الصاغة».',
    introEn: 'Anyone tracking Egypt’s gold market quickly notices two distinct reference numbers: official fair parity derived from global XAU/USD and bank USD/EGP, and actual local Al-Sagha dealer quotes. The difference between them forms the Fair Price Gap and reveals the implied Sagha Dollar.',
    sectionsAr: [
      {
        h2: 'كيف يُستخرج «دولار الصاغة الضمني» رياضياً؟',
        paragraphs: [
          'لحساب سعر الدولار الذي يسعّر عليه سوق الصاغة المصري في أي لحظة، نقسم سعر جرام عيار 24 المحلي بالجنيه المصري على سعر جرام عيار 24 العالمي بالدولار الأمريكي (أي XAU/USD ÷ 31.1034768).',
          'إذا كان الناتج مساوياً لسعر الدولار في البنك الأهلي أو البنك المركزي، فهذا يعني أن الفجوة السعرية تساوي صفراً وأن السوق المحلي متوازن تماماً مع البورصة العالمية؛ أما إذا ارتفع دولار الصاغة فوق سعر البنك بجنيه أو أكثر، فالسوق يضيف علاوة طلب وتحوط محلية.',
        ],
      },
      {
        h2: 'العوامل الأربعة التي توسّع الفجوة السعرية أو تُقلصها',
        paragraphs: [
          'تتحرك علاوة الصاغة المصرية صعوداً وهبوطاً تبعاً لتوازن العرض والطلب الداخلي على السبائك والذهب الخام، ولا تظل ثابتة طوال العام.',
        ],
        bullets: [
          'موجات الإقبال الجماعي على شراء السبائك والجنيهات ترفع دولار الصاغة مؤقتاً فوق السعر الرسمي.',
          'زيادة مبيعات الأفراد لجني الأرباح تضغط على التجار وتُعيد سعر الصاغة إلى مستوى السعر الرسمي أو أقل منه أحياناً.',
          'وفرة المعروض من السبائك المستوردة وهدوء سوق الصرف البنكي يقلصان الفجوة إلى أدنى مستوياتها.',
          'أوقات إغلاق البورصة العالمية (السبت والأحد) قد تشهد اتساعاً طفيفاً في هامش التحوط تحسباً لفجوة افتتاح الاثنين.',
        ],
      },
      {
        h2: 'كيف تستفيد من مؤشر نبض الذهب مباشر في قراراتك اليومية؟',
        paragraphs: [
          'تتيح لك الشاشة الرئيسية في نبض الذهب مباشر التبديل بضغطة واحدة بين «السعر الرسمي» و«السعر في الصاغة» مع رؤية قيمة الفجوة بالجنيه والنسبة المئوية فوراً. هذا الوضوح يمنعك من الشراء بعلاوة مرتفعة غير مبررة ويساعدك على تقييم عروض التجار بموضوعية.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Calculating the Implied Sagha Dollar in Seconds',
        paragraphs: [
          'Divide local 24K gram price in EGP by global 24K gram price in USD (XAU/USD ÷ 31.1034768). When the result equals Egypt’s official bank USD/EGP rate, local gold trades at fair international parity; any positive spread signals a domestic demand or hedging premium.',
        ],
      },
      {
        h2: 'Four Drivers Behind Gap Expansion and Compression',
        paragraphs: [
          'Local premiums fluctuate dynamically throughout the year rather than remaining static.',
        ],
        bullets: [
          'Heavy domestic retail demand for bars and Gold Pounds widens the positive premium.',
          'Waves of profit-taking resale supply compress local prices back toward or slightly below official parity.',
          'Stable official bank FX liquidity and steady bullion inflows keep the gap narrow.',
          'Weekend international market closures often introduce a small precautionary hedging buffer.',
        ],
      },
      {
        h2: 'Using the Dual Official / Sagha Switcher on GoldPulse Live',
        paragraphs: [
          'GoldPulse Live lets visitors toggle instantaneously between Official Bank Parity and Live Al-Sagha Pricing right above the karat grid, surfacing exact EGP and percentage gaps before you step into a dealer shop.',
        ],
      },
    ],
    tableAr: {
      caption: 'تفسير قراءات مؤشر الفجوة السعرية في السوق المصري',
      headers: ['حالة الفجوة السعرية', 'قراءة دولار الصاغة', 'الدلالة السوقية'],
      rows: [
        ['قريبة من 0% (متوازنة)', 'مطابق تقريباً لدولار البنك', 'تسعير عادل ومتزن مع البورصة العالمية'],
        ['موجبة (+1% إلى +3%)', 'أعلى قليلاً من البنك', 'علاوة طلب وتكاليف تحوط طبيعية'],
        ['مرتفعة (أعلى من +4%)', 'فارق كبير فوق البنك', 'سخونة في الطلب المحلي تستدعي الحذر والتأني'],
        ['سالبة (تحت الصفر)', 'أقل من دولار البنك', 'وفرة معروض بيع محلي وفرصة تقييم جيدة للمشتري'],
      ],
    },
    tableEn: {
      caption: 'Interpreting Egypt’s Gold Fair Price Gap Readings',
      headers: ['Gap Regime', 'Implied Sagha USD', 'Market Interpretation'],
      rows: [
        ['Near 0% (Balanced)', 'Aligned with bank USD', 'Fair international bullion parity'],
        ['Moderate (+1% to +3%)', 'Slightly above bank FX', 'Normal domestic supply/hedging spread'],
        ['Elevated (> +4%)', 'Wide premium over bank FX', 'Heated local demand; caution advised'],
        ['Negative (< 0%)', 'Below official bank USD', 'Heavy local resale liquidity discounting quotes'],
      ],
    },
    faqsAr: [
      { q: 'هل يعني وجود فجوة موجبة أن التاجر يبالغ دائماً في السعر؟', a: 'ليس بالضرورة؛ فالتاجر يشتري ويبيع وفق تسعير الجملة اليومي في سوق الصاغة، ومؤشر الفجوة يساعدك فقط على قياس مدى قرب السعر المحلي من التكلفة العالمية العادلة.' },
      { q: 'متى تختفي الفجوة السعرية تماماً في مصر؟', a: 'تتلاشى الفجوة غالباً عندما يتوازن المعروض المحلي من الذهب مع الطلب وتستقر توقعات سعر الصرف.' },
    ],
    faqsEn: [
      { q: 'Does a positive gap always mean an individual jeweler is overcharging?', a: 'Not necessarily—retailers quote off wholesale domestic bullion benchmarks. The gap gauge simply quantifies how far domestic wholesale pricing sits from international parity.' },
      { q: 'When does the price gap typically normalize?', a: 'Premiums narrow whenever domestic supply meets retail demand and exchange-rate expectations remain calm.' },
    ],
    relatedLinks: [
      { labelAr: 'لوحة أسعار الذهب في مصر الآن', labelEn: 'Egypt Live Gold Board', path: '/gold-prices/egypt' },
      { labelAr: 'سعر الدولار مقابل الجنيه USD/EGP', labelEn: 'Live USD/EGP Rate', path: '/prices/usd-egp' },
      { labelAr: 'طريقة حساب سعر الذهب بالمعادلة', labelEn: 'Gold Pricing Formula', path: '/how-gold-price-is-calculated' },
    ],
    sources: GP_LIVE_SOURCES,
  },
  {
    slug: 'how-to-choose-gold-karat',
    category: 'gold',
    publishedAt: '2026-12-04',
    updatedAt: '2026-12-14',
    readingTimeMin: 6,
    authorName: 'هيئة تحرير نبض الذهب مباشر',
    authorRoleAr: 'قسم أبحاث المعادن النفيسة والأسواق العربية',
    authorRoleEn: 'GoldPulse Live Metals Research Desk',
    imageUrl: '/assets/goldprice/gold-bullion-weights.webp',
    imageAltAr: 'اختيار عيار الذهب المناسب بين 24 و21 و18',
    imageAltEn: 'Selecting the right gold karat among 24K, 21K, and 18K',
    titleAr: 'كيف تختار عيار الذهب المناسب لهدفك؟ دليل عيار 24 و22 و21 و18',
    titleEn: 'Choosing the Ideal Gold Karat: Matching 24K, 22K, 21K & 18K to Your Goal',
    metaTitleAr: 'كيف تختار عيار الذهب المناسب (24، 22، 21، 18)؟ | نبض الذهب مباشر',
    metaTitleEn: 'How to Pick the Best Gold Karat (24K, 22K, 21K, 18K) | GoldPulse Live',
    metaDescriptionAr: 'مقارنة تطبيقية تساعدك على حسم الاختيار بين عيارات الذهب المختلفة حسب البلد (مصر والسعودية والإمارات) والغرض بين الادخار والارتداء اليومي.',
    metaDescriptionEn: 'Practical decision matrix for selecting 24K, 22K, 21K, or 18K gold across Egyptian and Gulf markets based on investment efficiency versus durability.',
    introAr: 'لا يوجد عيار ذهب واحد يصلح لكل الاستخدامات؛ فالعيار الذي يحقق أعلى كفاءة ادخارية قد لا يتحمل الصدمات اليومية كخاتم زواج، والعيار المثالي للمجوهرات العصرية يحمل مصنعية أعلى عند التسييل. فهم طبيعة كل سبيكة يختصر عليك الكثير من الحيرة ويضمن حصولك على أفضل قيمة مقابل مالك.',
    introEn: 'No single gold karat dominates every scenario: the purest bullion bends too easily for active jewelry, while ornate modern alloys carry steep fabrication markups. Matching karat chemistry to your exact purpose maximizes both durability and financial efficiency.',
    sectionsAr: [
      {
        h2: 'توزيع تفضيلات العيارات بين مصر والخليج العربي',
        paragraphs: [
          'في مصر وبلاد الشام يحتل عيار 21 مكانة تاريخية فريدة كمعيار تسعير السوق الشعبي والزواج والجنيه الذهب، لما يجمع بين لون ذهبي دافئ ومصنعية أقل من عيار 18. أما في السعودية والإمارات والكويت فتتوزع المبيعات بكثافة بين عيار 21 وعيار 22 في المشغولات التقليدية، بينما تهيمن سبائك عيار 24 على قطاع الاستثمار الخالص.',
        ],
      },
      {
        h2: 'معيار الصلابة مقابل معيار النقاء',
        paragraphs: [
          'كلما ارتفع رقم العيار زادت نسبة الذهب الصافي ولانت القطعة، وكلما انخفض العيار زادت نسبة النحاس أو الفضة أو البلاديوم فارتفعت صلابة المعدن ومقاومته للخدش. لذلك يعتمد صاغة التصاميم الإيطالية والمجوهرات المرصعة بالألماس على عيار 18 بشكل شبه حصري.',
        ],
        bullets: [
          'للادخار الصرف: عيار 24 (سبائك 999.9) أو عيار 21 (جنيهات ذهبية مغلفة).',
          'للشبكة والمناسبات مع الحفاظ على قيمة إعادة البيع: عيار 21 بتصاميم كلاسيكية قليلة الفصوص.',
          'للاستخدام اليومي الشاق والتصاميم العصرية الدقيقة: عيار 18 لمتانته وتنوع ألوانه.',
        ],
      },
      {
        h2: 'نصيحة ذهبية حول الفصوص والأحجار المضافة',
        paragraphs: [
          'عند شراء مشغولات عيار 18 أو 21 مزودة بأحجار غير كريمة، اسأل الصائغ بوضوح هل وزن الفصوص مشمول ضمن وزن الذهب في الفاتورة أم مخصوم؛ لأن كثير من التجار يخصمون وزن الفصوص عند إعادة الشراء لاحقاً.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Regional Preferences Across Egypt & the GCC',
        paragraphs: [
          'In Egypt, 21K anchors everyday pricing, wedding jewelry, and sovereign Gold Pounds thanks to its balance of rich color and reasonable premiums. Across Saudi Arabia and the UAE, both 21K and 22K thrive in traditional jewelry while 24K dominates pure bullion investment.',
        ],
      },
      {
        h2: 'Balancing Alloy Hardness Against Fineness',
        paragraphs: [
          'Higher purity brings softer malleability; lower karats incorporate strengthening copper, silver, or palladium to resist scratches and hold delicate diamond settings securely.',
        ],
        bullets: [
          'Pure saving: 24K certified bullion bars or 21K sealed sovereign coins.',
          'Balanced adornment & value retention: classic low-stone 21K jewelry.',
          'Active everyday wear & intricate modern jewelry: resilient 18K designs.',
        ],
      },
      {
        h2: 'Checking Stone Weight Clauses on Retail Receipts',
        paragraphs: [
          'Always verify whether decorative non-precious stones are excluded from net gold weight on your invoice, since dealers routinely deduct stone weight during future trade-ins.',
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة سريعة بين أشهر أربعة عيارات في الأسواق العربية',
      headers: ['العيار', 'نسبة الذهب الصافي', 'المتانة والصلابة', 'الاستخدام الموصى به'],
      rows: [
        ['عيار 24', '99.99%', 'لين جداً', 'السبائك الاستثمارية والادخار'],
        ['عيار 22', '91.67%', 'متوسطة', 'مشغولات الخليج والعملات الذهبية'],
        ['عيار 21', '87.50%', 'جيدة جداً', 'الجنيه الذهب والمشغولات الكلاسيكية'],
        ['عيار 18', '75.00%', 'صلابة عالية', 'المجوهرات اليومية والتصاميم الحديثة'],
      ],
    },
    tableEn: {
      caption: 'Quick Comparison of the Four Leading Arab-Market Karats',
      headers: ['Karat', 'Pure Gold %', 'Hardness', 'Primary Role'],
      rows: [
        ['24K', '99.99%', 'Very soft', 'Investment bullion bars'],
        ['22K', '91.67%', 'Moderate', 'Gulf bridal sets & sovereigns'],
        ['21K', '87.50%', 'Strong', 'Gold Pounds & classic jewelry'],
        ['18K', '75.00%', 'High durability', 'Daily wear & designer pieces'],
      ],
    },
    faqsAr: [
      { q: 'هل يصدأ أو يتغير لون عيار 18 أو 21 مع مرور الوقت؟', a: 'الذهب نفسه لا يصدأ، لكن المعادن المضافة بنسب صغيرة قد تفقد جزءاً من لمعانها السطحي بفعل العطور والمنظفات، ويعود بريقها فوراً بالتنظيف البسيط.' },
    ],
    faqsEn: [
      { q: 'Does 18K or 21K gold tarnish over time?', a: 'Pure gold never rusts; slight surface dulling from soaps or perfumes on alloy metals polishes right back to full luster.' },
    ],
    relatedLinks: [
      { labelAr: 'دليل عيارات الذهب والدمغة', labelEn: 'Gold Karats & Hallmarks', path: '/gold-karats-guide' },
      { labelAr: 'أسعار الذهب في السعودية', labelEn: 'Saudi Gold Prices', path: '/gold-prices/saudi-arabia' },
      { labelAr: 'أسعار الذهب في الإمارات', labelEn: 'UAE Gold Prices', path: '/gold-prices/uae' },
    ],
    sources: GP_LIVE_SOURCES,
  },
  {
    slug: 'how-to-calculate-gold-making-fee',
    category: 'gold',
    publishedAt: '2026-12-05',
    updatedAt: '2026-12-14',
    readingTimeMin: 6,
    authorName: 'هيئة تحرير نبض الذهب مباشر',
    authorRoleAr: 'قسم الحاسبات والتحليل المالي',
    authorRoleEn: 'GoldPulse Live Financial Tools Desk',
    imageUrl: '/assets/goldprice/gold-silver-bullion.png',
    imageAltAr: 'حساب مصنعية الذهب والدمغة والضريبة بدقة قبل الشراء',
    imageAltEn: 'Calculating gold workmanship charges, assay stamp, and VAT accurately',
    titleAr: 'كيف تحسب مصنعية الذهب والدمغة وضريبة الـ 14% بدقة قبل الدفع في الصاغة؟',
    titleEn: 'How to Audit Gold Making Fees, Hallmarking & 14% VAT Before Paying',
    metaTitleAr: 'حساب مصنعية الذهب والدمغة والضريبة 2026 مع مثال رقمي | نبض الذهب مباشر',
    metaTitleEn: 'Gold Making Fee & VAT Audit Formula With Examples | GoldPulse Live',
    metaDescriptionAr: 'تعلم المعادلة الكاملة لمراجعة فاتورة محل الذهب، تمييز المصنعية العادلة لكل عيار، والتأكد من احتساب ضريبة القيمة المضافة على المصنعية فقط.',
    metaDescriptionEn: 'Verify every line item on a retail gold invoice, benchmark realistic making fees across bars and jewelry, and confirm VAT applies strictly to workmanship.',
    introAr: 'أكبر خطأ يقع فيه المشتري داخل محل المجوهرات هو قبول الرقم الإجمالي للفاتورة دون تفكيكه إلى مكوناته الثلاثة: قيمة المعدن الخام، قيمة المصنعية والدمغة لكل جرام، والضريبة المقررة على المصنعية. إتقان هذه المعادلة البسيطة خلال دقيقتين يوفر لك مئات أو آلاف الجنيهات في كل عملية شراء.',
    introEn: 'Accepting a bundled lump-sum price at a jewelry counter without separating raw gold weight, per-gram making fees, and applicable tax is the most expensive mistake buyers make. Auditing three simple figures takes under two minutes and prevents hidden markups.',
    sectionsAr: [
      {
        h2: 'المعادلة الكاملة لفاتورة الذهب السليمة',
        paragraphs: [
          'تُبنى الفاتورة الشفافة على صيغة واضحة لا تقبل اللبس: الإجمالي = (وزن القطعة بالجرام × سعر الجرام الخام للعيار وقت الشراء) + (الوزن × مصنعية الجرام شاملة الدمغة) + (14% ضريبة قيمة مضافة تُحسب على إجمالي المصنعية فقط في مصر).',
          'لاحظ أن سعر الجرام الخام يجب أن يطابق السعر المعلن على شاشات الصاغة في نفس اللحظة دون تضخيم خفي يُضاف داخل سعر الجرام.',
        ],
      },
      {
        h2: 'متوسطات المصنعية الاسترشادية في السوق المصري',
        paragraphs: [
          'تختلف المصنعية تبعاً لدرجة تعقيد التصميم والعلامة التجارية والوزن، لكن معرفة النطاقات المعتادة تحميك من المبالغة:',
        ],
        bullets: [
          'السبائك المغلفة (10 جم فأكثر): أقل تكلفة للجرام وتنخفض كلما زاد وزن السبيكة مع استرداد جزئي (كاش باك).',
          'الجنيه الذهب المغلف (8 جم): مصنعية قياسية معتدلة وموحدة تقريباً بين الشركات الكبرى.',
          'مشغولات عيار 21 الشعبية: مصنعية متوسطة تزيد في الماركات الفاخرة والتصاميم اليدوية.',
          'مشغولات عيار 18 الإيطالي والماركات العالمية: أعلى فئة مصنعية بسبب تكاليف التصميم والاستيراد.',
        ],
      },
      {
        h2: 'تأكيد البيانات الإلزامية داخل الفاتورة الضريبية',
        paragraphs: [
          'قبل مغادرة المتجر، راجع وجود اسم المحل والسجل الضريبي، تاريخ اليوم، الوزن الدقيق حتى الجزء من مائة من الجرام، نوع العيار المختوم، وسعر الجرام منفصلاً عن المصنعية، وتوقيع أو ختم المتجر.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'The Transparent Retail Invoice Formula',
        paragraphs: [
          'Every fair invoice breaks down cleanly into: Total = (Net Grams × Live Raw Karat Price) + (Net Grams × Per-Gram Workmanship & Assay Fee) + Applicable Tax on Workmanship (in Egypt, 14% VAT applies strictly to the workmanship component, never to raw metal value).',
        ],
      },
      {
        h2: 'Benchmarking Realistic Fee Tiers',
        paragraphs: [
          'Workmanship scales inversely with simplicity and weight:',
        ],
        bullets: [
          'Sealed 24K bullion bars (10g+): lowest per-gram charge plus partial sealed cashback.',
          'Sealed 8g 21K Gold Pounds: standardized modest minting charge.',
          'Traditional 21K jewelry: moderate workmanship depending on intricacy.',
          'Designer 18K & imported Italian pieces: highest craftsmanship premium.',
        ],
      },
      {
        h2: 'Mandatory Invoice Verification Checklist',
        paragraphs: [
          'Verify dealer name, tax registration, exact date, two-decimal gram weight, stamped karat, itemized spot rate, and separate workmanship line before leaving the counter.',
        ],
      },
    ],
    tableAr: {
      caption: 'مقارنة بنود التكلفة عند شراء 10 جرامات بين سبيكة ومشغول',
      headers: ['البند', 'سبيكة عيار 24 (10 جم)', 'مشغولات عيار 18 (10 جم)'],
      rows: [
        ['أساس التسعير', 'سعر جرام 24 اللحظي', 'سعر جرام 18 اللحظي'],
        ['عبء المصنعية', 'منخفض مع كاش باك عند البيع مغلفة', 'مرتفع ولا يُسترد عند البيع'],
        ['وعاء الضريبة (مصر)', 'على المصنعية والدمغة فقط', 'على المصنعية والدمغة فقط'],
        ['سرعة الوصول للتعادل', 'سريعة جداً', 'تحتاج صعوداً سعرياً أكبر'],
      ],
    },
    tableEn: {
      caption: 'Invoice Component Breakdown: 10g 24K Bar vs 10g 18K Jewelry',
      headers: ['Line Item', '10g Sealed 24K Bar', '10g 18K Designer Jewelry'],
      rows: [
        ['Base Metal', 'Live 24K gram rate', 'Live 18K gram rate'],
        ['Making Charge', 'Low + partial sealed cashback', 'High, non-recoverable on resale'],
        ['VAT Base (Egypt)', 'Applied to making fee only', 'Applied to making fee only'],
        ['Breakeven Speed', 'Fast', 'Requires sizable spot rally'],
      ],
    },
    faqsAr: [
      { q: 'هل يمكن التفاوض على المصنعية مع الصائغ؟', a: 'نعم؛ في المشغولات الذهبية تظل المصنعية قابلة للتفاوض مقارنة بين أكثر من متجر، بينما تكون مصنعية السبائك والجنيهات المغلفة شبه ثابتة وفق تسعيرة الشركة المصنّعة.' },
    ],
    faqsEn: [
      { q: 'Are gold making fees negotiable?', a: 'Retail jewelry making fees are often negotiable across competing shops, whereas factory-sealed bullion bars and sovereign coins follow published minting schedules.' },
    ],
    relatedLinks: [
      { labelAr: 'حاسبة مصنعية الذهب التفاعلية', labelEn: 'Interactive Making Fee Calculator', path: '/tools/gold-making-fee' },
      { labelAr: 'الفرق بين الذهب الخام والمشغولات', labelEn: 'Raw Bullion vs Jewelry', path: '/raw-gold-vs-jewelry' },
    ],
    sources: GP_LIVE_SOURCES,
  },
  {
    slug: 'gold-calculators-pound-making-fee-zakat-guide',
    category: 'gold',
    publishedAt: '2026-12-06',
    updatedAt: '2026-12-14',
    readingTimeMin: 6,
    authorName: 'هيئة تحرير نبض الذهب مباشر',
    authorRoleAr: 'قسم الحاسبات والأدوات الذكية',
    authorRoleEn: 'GoldPulse Live Tools & Zakat Desk',
    imageUrl: '/assets/goldprice/egyptian-gold-pound.webp',
    imageAltAr: 'دليل استخدام حاسبات الذهب والزكاة والمصنعية في نبض الذهب مباشر',
    imageAltEn: 'Guide to GoldPulse Live Zakat, Gold Pound, and making-fee calculators',
    titleAr: 'دليل حساب زكاة الذهب (نصاب 85 جرام عيار 24) وحاسبات السبائك والمصنعية',
    titleEn: 'Complete Gold Zakat Nisab (85g 24K) & Bullion Calculators Walkthrough',
    metaTitleAr: 'حساب زكاة الذهب بنصاب 85 جرام عيار 24 وحاسبات الذهب | نبض الذهب مباشر',
    metaTitleEn: 'Gold Zakat Calculation (85g 24K Nisab) & Bullion Calculators | GoldPulse Live',
    metaDescriptionAr: 'كيف تحسب نصاب زكاة الذهب لمختلف العيارات (24، 21، 18) بنسبة 2.5% بالأسعار الحية اليوم، مع شرح حاسبات السبائك والبيع والشراء.',
    metaDescriptionEn: 'Step-by-step guide to converting mixed 24K, 21K, and 18K holdings into pure gold grams to test the 85g Zakat nisab at 2.5% using today’s live spot price.',
    introAr: 'إدارة مدخراتك الذهبية باحترافية لا تقتصر على متابعة الشاشة اليومية، بل تشمل أيضاً حساب التزاماتك الشرعية مثل زكاة الذهب عند مرور الحول وبلوغ النصاب، وتقدير صافي عائد البيع والشراء بدقة. نجمع لك هنا القواعد الرياضية المعتمدة في حاسبات نبض الذهب مباشر بأسعار اليوم الحية.',
    introEn: 'Responsible gold ownership goes beyond watching spot prices—it includes accurately testing your annual Zakat obligation once holdings pass the lunar year and nisab threshold, alongside modeling real resale proceeds.',
    sectionsAr: [
      {
        h2: 'قاعدة حساب نصاب زكاة الذهب لكل العيارات بدقة',
        paragraphs: [
          'يُقدَّر النصاب الشرعي للذهب بـ **85 جراماً من الذهب الخالص عيار 24**. وإذا كنت تمتلك ذهباً من عيار 21 أو 18 أو خليطاً من عدة عيارات، فالمعيار الصحيح هو تحويل كل عيار إلى مكافئه من الذهب الصافي (عيار 24) ثم جمع الأوزان الصافية.',
          'بالمعادلة المبسطة: يعادل نصاب 85 جراماً من عيار 24 حوالي **97.14 جراماً من عيار 21**، وحوالي **113.33 جراماً من عيار 18**. فإذا بلغ مجموع الذهب الصافي 85 جراماً فأكثر وحال عليه الحول القمري، تجب الزكاة بنسبة **2.5%** من قيمته السوقية وقت الإخراج.',
        ],
        bullets: [
          'اضرب وزن عيار 21 في (21 ÷ 24) ثم اجمعه مع وزن عيار 18 مضروباً في (18 ÷ 24) ووزن عيار 24 كما هو.',
          'تُحسب القيمة النقدية للزكاة بسعر الشراء الخام يوم الإخراج دون إضافة المصنعية.',
        ],
      },
      {
        h2: 'استخدام المحفظة الذهبية الحية لمتابعة الأرباح والنصاب تلقائياً',
        paragraphs: [
          'داخل قسم المحفظة في نبض الذهب مباشر، يمكنك تسجيل كل سبيكة أو جنيه ذهبي اشتريته بتاريخ الشراء وتكلفته؛ لتتحدث القيمة السوقية وإجمالي الوزن المكافئ لعيار 24 تلقائياً مع كل حركة للسوق.',
        ],
      },
      {
        h2: 'مراجعة هامش البيع والشراء قبل تسييل الذهب',
        paragraphs: [
          'عند الرغبة في البيع، استخدم حاسبة بيع الذهب لمعرفة صافي المبلغ المتوقع وفق سعر الشراء السائد، وأضف قيمة الكاش باك المستحقة للسبائك المغلفة حتى تدخل محل الصاغة برقم دقيق مسبقاً.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: 'Converting Mixed Gold Karats to the 85g 24K Zakat Nisab',
        paragraphs: [
          'The classical gold Zakat threshold equals **85 grams of pure 24K gold** held for one lunar year. Mixed jewelry or coin holdings are converted to fine 24K equivalents: 85g of 24K equals roughly **97.14g of 21K** or **113.33g of 18K**. Once net pure weight reaches 85g or more, 2.5% of live raw market value is due.',
        ],
        bullets: [
          'Pure Equivalent = (24K grams) + (21K grams × 0.875) + (18K grams × 0.75).',
          'Base Zakat valuation on current raw resale value on the due date, excluding retail making fees.',
        ],
      },
      {
        h2: 'Tracking Net Holdings & Profit Automatically in Live Portfolio',
        paragraphs: [
          'Logging each bar or coin inside the GoldPulse Live Portfolio updates your aggregate valuation, unrealized P/L, and fine-gold weight continuously as spot rates move.',
        ],
      },
      {
        h2: 'Estimating Net Proceeds Before Selling',
        paragraphs: [
          'Run your grams through our Selling Calculator using the prevailing dealer buyback price plus sealed cashback rebates so you negotiate with exact figures in hand.',
        ],
      },
    ],
    tableAr: {
      caption: 'مكافئ نصاب زكاة الذهب (85 جرام عيار 24) في العيارات المختلفة',
      headers: ['العيار', 'الوزن المكافئ للنصاب', 'نسبة الزكاة الواجبة'],
      rows: [
        ['عيار 24 (نقاء 999.9)', '85.00 جرام', '2.5% (ربع العُشر)'],
        ['عيار 22 (نقاء 916.7)', '92.73 جرام', '2.5% (ربع العُشر)'],
        ['عيار 21 (نقاء 875.0)', '97.14 جرام', '2.5% (ربع العُشر)'],
        ['عيار 18 (نقاء 750.0)', '113.33 جرام', '2.5% (ربع العُشر)'],
      ],
    },
    tableEn: {
      caption: '85g Pure 24K Zakat Nisab Equivalents Across Major Karats',
      headers: ['Karat', 'Equivalent Threshold Weight', 'Zakat Rate'],
      rows: [
        ['24K (999.9)', '85.00 grams', '2.5%'],
        ['22K (916.7)', '92.73 grams', '2.5%'],
        ['21K (875.0)', '97.14 grams', '2.5%'],
        ['18K (750.0)', '113.33 grams', '2.5%'],
      ],
    },
    faqsAr: [
      { q: 'هل تُضم السبائك والجنيهات مع السيولة النقدية عند حساب النصاب؟', a: 'يُفتى بضم قيمة الذهب المدخر مع المدخرات النقدية لإكمال النصاب إذا لم يبلغ الذهب وحده 85 جراماً، ويُنصح بمراجعة الجهة الشرعية المختصة في حالات الحلي المخصص للاستعمال الشخصي.' },
    ],
    faqsEn: [
      { q: 'Should bullion savings be combined with cash when testing Zakat nisab?', a: 'Most scholars combine investment gold with liquid cash savings if gold alone sits below 85g; consult a qualified scholar regarding personal-use jewelry rulings.' },
    ],
    relatedLinks: [
      { labelAr: 'حاسبة زكاة الذهب الفورية', labelEn: 'Live Gold Zakat Calculator', path: '/tools/gold-zakat' },
      { labelAr: 'حاسبة بيع وشراء الذهب', labelEn: 'Gold Selling Calculator', path: '/tools/gold-selling' },
      { labelAr: 'جميع الحاسبات والأدوات', labelEn: 'All 17 Gold Tools', path: '/tools' },
    ],
    sources: GP_LIVE_SOURCES,
  },
  {
    slug: 'factors-affecting-gold-price',
    category: 'gold',
    publishedAt: '2026-12-07',
    updatedAt: '2026-12-14',
    readingTimeMin: 6,
    authorName: 'هيئة تحرير نبض الذهب مباشر',
    authorRoleAr: 'قسم الاقتصاد الكلي والمعادن النفيسة',
    authorRoleEn: 'Macroeconomics & Precious Metals Desk',
    imageUrl: '/assets/goldprice/gold-bullion-weights.webp',
    imageAltAr: 'العوامل الاقتصادية التي تحرك أسعار الذهب عالمياً ومحلياً',
    imageAltEn: 'Macroeconomic forces moving international and local gold prices',
    titleAr: 'لماذا يتغير سعر الذهب كل ثانية؟ 6 محركات عالمية ومحلية تحكم السوق',
    titleEn: 'Why Gold Moves Every Second: Six Global & Local Drivers Explained',
    metaTitleAr: 'أسباب تغير سعر الذهب اليوم عالمياً وفي مصر | 6 محركات رئيسية | نبض الذهب مباشر',
    metaTitleEn: 'Six Key Forces Driving Global & Local Gold Prices | GoldPulse Live',
    metaDescriptionAr: 'فهم مبسط للعلاقة بين أسعار الذهب وقرارات الفيدرالي الأمريكي، التضخم، عوائد السندات، مشتريات البنوك المركزية، وسعر الدولار محلياً.',
    metaDescriptionEn: 'Clear breakdown of how Federal Reserve rates, inflation prints, real yields, central-bank buying, geopolitical risk, and local FX steer gold prices.',
    introAr: 'كثيراً ما يتساءل المتابع: لماذا قفز سعر جرام عيار 21 فجأة في منتصف اليوم أو تراجع خلال دقائق؟ الإجابة لا تكمن في سبب واحد، بل في منظومة مترابطة تجمع بين شاشات التداول العالمية في لندن ونيويورك وبين معادلة الصرف والعرض والطلب داخل السوق المحلي.',
    introEn: 'Sharp intraday swings in 21K gold rarely happen in isolation. Every move reflects a tug-of-war between international institutional trading in London and New York and domestic currency and retail demand conditions.',
    sectionsAr: [
      {
        h2: '1. أسعار الفائدة الأمريكية وعوائد السندات الحقيقية',
        paragraphs: [
          'لأن الذهب لا يدفع فائدة دورية كالودائع أو السندات الحكومية، فإن توقعات خفض الفائدة من جانب الاحتياطي الفيدرالي الأمريكي تُضعف جاذبية السندات وتزيد شهية المؤسسات لشراء الأونصة، بينما تضغط المفاجآت المتشددة برفع الفائدة على الذهب في الأجل القصير.',
        ],
      },
      {
        h2: '2. التضخم العالمي ومشتريات البنوك المركزية',
        paragraphs: [
          'عندما تتسارع معدلات التضخم أو تتصاعد المخاطر الجيوسياسية، تتحرك البنوك المركزية الكبرى في آسيا والأسواق الناشئة لزيادة احتياطياتها من السبائك الذهبية لتنويع أصولها بعيداً عن العملات الورقية، مما يوفر دعماً هيكلياً طويل المدى لسعر الأونصة.',
        ],
        bullets: [
          'راقب مؤشر أسعار المستهلكين الأمريكي (CPI) ومؤشر PCE الشهري لقياس مسار التضخم.',
          'تؤثر تحركات مؤشر الدولار الأمريكي (DXY) غالباً بعلاقة عكسية مع تداولات XAU/USD.',
        ],
      },
      {
        h2: '3. سعر صرف العملة المحلية والعرض والطلب في الصاغة',
        paragraphs: [
          'في مصر، يتضاعف الأثر عندما يتحرك سعر الصرف بالتزامن مع الأونصة العالمية؛ كما تلعب مواسم الزواج والأعياد وموجات التحوط دوراً مباشراً في اتساع أو انكماش علاوة الصاغة.',
        ],
      },
    ],
    sectionsEn: [
      {
        h2: '1. Federal Reserve Policy & Real Treasury Yields',
        paragraphs: [
          'Because physical gold pays no coupon, falling real Treasury yields and Fed rate-cut expectations lower the opportunity cost of holding bullion and tend to fuel upward momentum in XAU/USD.',
        ],
      },
      {
        h2: '2. Inflation, Geopolitics & Sovereign Central-Bank Demand',
        paragraphs: [
          'Persistent inflation pressure and geopolitical shocks push sovereign central banks to expand physical gold reserves as a neutral reserve asset, creating durable structural demand under global prices.',
        ],
        bullets: [
          'Watch monthly US CPI, PCE, and Non-Farm Payroll releases for major volatility catalysts.',
          'US Dollar Index (DXY) strength typically acts as a short-term headwind for spot gold.',
        ],
      },
      {
        h2: '3. Local Exchange Rates & Seasonal Retail Demand',
        paragraphs: [
          'Locally in Egypt and Arab markets, domestic FX movements and seasonal jewelry or bullion demand multiply or offset moves in global XAU/USD.',
        ],
      },
    ],
    tableAr: {
      caption: 'ملخص تأثير المؤشرات الاقتصادية الكبرى على أسعار الذهب',
      headers: ['المؤشر الاقتصادي', 'سيناريو صعود الذهب', 'سيناريو ضغط الذهب'],
      rows: [
        ['الفائدة الأمريكية (Fed)', 'تلميحات أو قرارات خفض الفائدة', 'تشديد نقدي ورفع للفائدة'],
        ['مؤشر الدولار (DXY)', 'ضعف وهبوط مؤشر الدولار', 'قوة وصعود حاد للدولار'],
        ['عوائد سندات الخزانة الحقيقية', 'تراجع العوائد الحقيقية', 'قفزة العوائد فوق التضخم'],
        ['الطلب المحلي وسعر الصرف', 'ارتفاع الدولار محلياً وإقبال شرائي', 'استقرار الصرف وتزايد مبيعات الكسر'],
      ],
    },
    tableEn: {
      caption: 'How Key Macro Catalysts Typically Influence Gold',
      headers: ['Economic Catalyst', 'Bullish Setup for Gold', 'Bearish Pressure on Gold'],
      rows: [
        ['Fed Interest Rates', 'Dovish guidance or rate cuts', 'Hawkish surprises or rate hikes'],
        ['US Dollar Index (DXY)', 'Broad dollar softening', 'Sharp dollar rally'],
        ['Real Bond Yields', 'Declining real yields', 'Surging real yields'],
        ['Local FX & Demand', 'Domestic FX depreciation / heavy buying', 'FX stability / heavy local profit-taking'],
      ],
    },
    faqsAr: [
      { q: 'لماذا قد يرتفع الذهب في مصر رغم ثبات الأونصة عالمياً؟', a: 'يحدث ذلك عند تحرك سعر الصرف محلياً أو اتساع الفجوة السعرية نتيجة زيادة الإقبال المحلي على شراء السبائك والجنيهات.' },
    ],
    faqsEn: [
      { q: 'Why can local gold rise in Egypt while global XAU/USD stays flat?', a: 'Domestic prices respond to both local USD/EGP exchange movements and shifts in local Al-Sagha supply-demand premiums.' },
    ],
    relatedLinks: [
      { labelAr: 'سعر أونصة الذهب عالمياً XAU/USD', labelEn: 'Global XAU/USD Live', path: '/gold-ounce-price' },
      { labelAr: 'التحليل الفني المباشر للذهب', labelEn: 'Live Technical Analysis', path: '/technical-analysis' },
      { labelAr: 'أحدث الأخبار الاقتصادية والذهب', labelEn: 'Gold & Macro Newsroom', path: '/news' },
    ],
    sources: GP_LIVE_SOURCES,
  },
];
