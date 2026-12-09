export type GoldTopicSlug =
  | 'gold-gram-price'
  | 'gold-pound-price'
  | 'gold-ounce-price'
  | 'gold-karats-guide'
  | 'how-gold-price-is-calculated'
  | 'raw-gold-vs-jewelry';

export interface GoldTopicFaq {
  qAr: string;
  aAr: string;
  qEn: string;
  aEn: string;
}

export interface GoldTopicMeta {
  slug: GoldTopicSlug;
  path: `/${GoldTopicSlug}`;
  schemaType: 'WebPage' | 'Article';
  priority: string;
  changefreq: 'hourly' | 'daily' | 'weekly';
  liveMarket: boolean;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  h1Ar: string;
  h1En: string;
  subtitleAr: string;
  subtitleEn: string;
  keywordsAr: string[];
  keywordsEn: string[];
  faqs: GoldTopicFaq[];
}

export const GOLD_SEO_TOPICS: Record<GoldTopicSlug, GoldTopicMeta> = {
  'gold-gram-price': {
    slug: 'gold-gram-price',
    path: '/gold-gram-price',
    schemaType: 'WebPage',
    priority: '0.94',
    changefreq: 'hourly',
    liveMarket: true,
    titleAr: 'سعر جرام الذهب اليوم في مصر والعالم | عيار 24 و21 و18 و14 مباشر',
    titleEn: 'Live Gold Price Per Gram Today (24K, 22K, 21K, 18K, 14K) | نبض الذهب مباشر',
    descriptionAr:
      'تابع سعر جرام الذهب اليوم لحظة بلحظة في مصر والسعودية والإمارات والدولار لجميع الأعيرة (24، 22، 21، 18، 14، 12، 9) مع جدول الأوزان من 1 جرام حتى 100 جرام.',
    descriptionEn:
      'Live gold price per gram today across 24K, 22K, 21K, 18K, 14K, 12K, and 9K in EGP, SAR, AED, KWD, and USD with multi-weight tables (1g to 100g).',
    h1Ar: 'سعر جرام الذهب اليوم مباشر لجميع العيارات',
    h1En: 'Live Gold Price Per Gram Today (All Karats)',
    subtitleAr:
      'أسعار جرام الذهب الخام المحسوبة لحظياً من الأونصة العالمية وسعر الصرف بجميع العيارات والأوزان القياسية.',
    subtitleEn:
      'Real-time raw gold price per gram derived from live XAU/USD spot and FX rates across every purity and standard weight.',
    keywordsAr: ['سعر جرام الذهب', 'سعر جرام الذهب اليوم', 'سعر الجرام عيار 21', 'سعر الجرام عيار 24', 'أسعار جرام الذهب في مصر'],
    keywordsEn: ['gold price per gram', 'gold gram price today', '21k gram price', '24k gram price', 'live gold rate per gram'],
    faqs: [
      {
        qAr: 'كيف يُحسب سعر جرام الذهب الخام من سعر الأونصة العالمية؟',
        aAr: 'يُقسم سعر أونصة الذهب الفورية (XAU/USD) على وزن الأونصة القياسي 31.1034768 جرام للحصول على سعر جرام عيار 24 بالدولار، ثم يُضرب في سعر صرف العملة المحلية وفي نسبة العيار (مثل 21 ÷ 24 لعيار 21).',
        qEn: 'How is the raw gold price per gram derived from the global troy ounce?',
        aEn: 'Divide live XAU/USD spot by 31.1034768 grams to get the 24K USD gram rate, then multiply by your local FX rate and karat purity ratio (e.g., 21/24 for 21K).',
      },
      {
        qAr: 'ما الفرق بين سعر جرام عيار 24 وجرام عيار 21 في النقاء والسعر؟',
        aAr: 'يحتوي جرام عيار 24 على 99.99% ذهب خالص بينما يحتوي جرام عيار 21 على 87.5% ذهب خالص (أي 21/24 من قيمة عيار 24)، ولذلك يقل سعر جرام عيار 21 الخام بنسبة 12.5% بالضبط عن عيار 24.',
        qEn: 'What is the exact price difference between 24K and 21K gold per gram?',
        aEn: '24K is 99.99% pure gold while 21K is 87.5% pure (21/24), so raw 21K gold per gram is exactly 12.5% lower than 24K.',
      },
      {
        qAr: 'هل يشمل جدول سعر جرام الذهب المصنعية والضريبة؟',
        aAr: 'لا؛ الجدول يعرض السعر المرجعي للذهب الخام بدون مصنعية الصائغ أو الدمغة أو ضريبة القيمة المضافة، ويمكنك حساب التكلفة النهائية للمشغولات عبر حاسبة مصنعية الذهب.',
        qEn: 'Do per-gram rates include jeweler making fees and VAT?',
        aEn: 'No. Table figures represent pure raw bullion parity without retail making fees or VAT. Use the Making Fee Calculator for full retail invoice estimates.',
      },
    ],
  },

  'gold-pound-price': {
    slug: 'gold-pound-price',
    path: '/gold-pound-price',
    schemaType: 'WebPage',
    priority: '0.93',
    changefreq: 'hourly',
    liveMarket: true,
    titleAr: 'سعر الجنيه الذهب اليوم في مصر | 8 جرام عيار 21 ونصف وربع الجنيه مباشر',
    titleEn: 'Live Gold Pound Price Today (8g 21K) — Half & Quarter Pound | نبض الذهب مباشر',
    descriptionAr:
      'سعر الجنيه الذهب اليوم في مصر (8 جرام عيار 21) وسعر نصف الجنيه (4 جم) وربع الجنيه (2 جم) مباشر، مع الفرق بين الجنيه البلدي والمغلف المعتمد (BTC) ونظام الكاش باك.',
    descriptionEn:
      'Live Gold Pound (8g 21K), Half Pound (4g), and Quarter Pound (2g) prices today in EGP, SAR, AED, and USD with raw vs. minted wrapped coin comparison.',
    h1Ar: 'سعر الجنيه الذهب اليوم في مصر مباشر (8 جرام عيار 21)',
    h1En: 'Live Gold Pound Price Today (8 Grams, 21K Gold)',
    subtitleAr:
      'رصد لحظي لسعر الجنيه الذهب القياسي ونصف وربع الجنيه الذهب مع توضيح وزن الذهب الصافي وتكلفة الجنيه المغلف والكاش باك.',
    subtitleEn:
      'Live valuation for the 8g 21K Gold Pound, Half Pound, and Quarter Pound with pure gold weight math and minted coin cashback rules.',
    keywordsAr: ['سعر الجنيه الذهب', 'سعر الجنيه الذهب اليوم', 'سعر الجنيه الذهب في مصر', 'نصف جنيه ذهب', 'ربع جنيه ذهب', 'جنيه ذهب BTC'],
    keywordsEn: ['gold pound price', 'egypt gold pound price today', '8g 21k gold coin', 'half gold pound', 'quarter gold pound'],
    faqs: [
      {
        qAr: 'كم جراماً في الجنيه الذهب وما هو عياره؟',
        aAr: 'يزن الجنيه الذهب القياسي 8 جرامات من الذهب عيار 21 (نقاء 875)، ويحتوي فعلياً على 7 جرامات من الذهب الصافي عيار 24 و1 جرام من معادن التقوية (غالباً النحاس).',
        qEn: 'What is the weight and purity of a standard Gold Pound?',
        aEn: 'A standard Gold Pound weighs 8 grams of 21K gold (87.5% purity), containing exactly 7 grams of pure 24K gold and 1 gram of strengthening alloy.',
      },
      {
        qAr: 'ما الفرق بين الجنيه الذهب البلدي والجنيه الذهب المغلف المعتمد؟',
        aAr: 'الجنيه المغلف المعتمد (مثل BTC أو سويس جولد) يصدر بختم مصلحة الدمغة والموازين وغلاف مؤمّن بسيريال ومصنعية محددة يُسترد جزء منها (كاش باك) عند البيع بالغلاف الأصلي، بينما الجنيه البلدي غير المغلف قد تكون مصنعيته أقل لكنه يحتاج فحصاً أدق عند إعادة البيع.',
        qEn: 'What is the difference between an unsealed local gold pound and a sealed minted gold pound?',
        aEn: 'Sealed minted pounds carry official assay stamps, serialized packaging, and partial cashback on making fees when resold sealed, whereas unsealed coins lack factory packaging guarantees.',
      },
      {
        qAr: 'أيهما أفضل للادخار: الجنيه الذهب أم السبيكة عيار 24؟',
        aAr: 'كلاهما ممتاز للادخار طويل الأجل، وتتميز السبيكة عيار 24 بأقل مصنعية لكل جرام عند الأوزان الأكبر (10 جم فأكثر)، بينما يتيح الجنيه الذهب (8 جم) ونصف وربع الجنيه مرونة أعلى عند الحاجة لتسييل جزء من المدخرات.',
        qEn: 'Is a Gold Pound or a 24K Gold Bar better for saving?',
        aEn: 'Both are strong savings vehicles. Larger 24K bars carry lower making fees per gram, while Gold Pounds and half/quarter coins offer convenient smaller liquidation units.',
      },
    ],
  },

  'gold-ounce-price': {
    slug: 'gold-ounce-price',
    path: '/gold-ounce-price',
    schemaType: 'WebPage',
    priority: '0.92',
    changefreq: 'hourly',
    liveMarket: true,
    titleAr: 'سعر أونصة الذهب اليوم عالمياً بالدولار والجنيه | XAU/USD مباشر',
    titleEn: 'Live Gold Ounce Price Today (XAU/USD) in USD, EGP, SAR & EUR | نبض الذهب مباشر',
    descriptionAr:
      'تابع سعر أونصة الذهب اليوم عالمياً (XAU/USD) بالدولار الأمريكي والجنيه المصري والريال والدرهم واليورو مع الرسم البياني الحي وتحويل الأونصة إلى جرام وكيلو.',
    descriptionEn:
      'Live global troy ounce gold price (XAU/USD) in USD, EGP, SAR, AED, EUR, and GBP with interactive chart, gram/kilogram conversions, and macro market drivers.',
    h1Ar: 'سعر أونصة الذهب اليوم عالمياً (XAU/USD) مباشر',
    h1En: 'Live Gold Troy Ounce Price Today (XAU/USD)',
    subtitleAr:
      'الأونصة الذهبية القياسية (31.1034768 جرام عيار 24) هي المرجع العالمي الأساسي لتسعير الذهب في جميع البورصات والأسواق العربية.',
    subtitleEn:
      'The international troy ounce (31.1034768g of 24K gold) serves as the global benchmark for pricing gold across world exchanges and local markets.',
    keywordsAr: ['سعر أونصة الذهب', 'سعر أوقية الذهب اليوم', 'سعر الذهب عالميا', 'XAU/USD', 'كم جرام في أونصة الذهب'],
    keywordsEn: ['gold ounce price', 'gold troy ounce price today', 'xau usd live', 'global spot gold price'],
    faqs: [
      {
        qAr: 'كم جراماً تساوي أونصة الذهب (الأوقية)؟',
        aAr: 'تساوي أونصة الذهب الترويسية (Troy Ounce) بالضبط 31.1034768 جراماً من الذهب الخالص عيار 24 (نقاء 999.9)، وهي تختلف عن الأونصة العادية المستخدمة في الوزن الغذائي (28.3495 جرام).',
        qEn: 'How many grams are in one troy ounce of gold?',
        aEn: 'One troy ounce equals exactly 31.1034768 grams of 24K pure gold — heavier than a standard avoirdupois ounce (28.3495 grams).',
      },
      {
        qAr: 'ما العوامل التي تحرك سعر أونصة الذهب عالمياً؟',
        aAr: 'يتأثر سعر XAU/USD أساساً بقرارات الفائدة للاحتياطي الفيدرالي الأمريكي، قوة مؤشر الدولار (DXY)، عوائد السندات الحقيقية، بيانات التضخم الأمريكية (CPI)، مشتريات البنوك المركزية، والتوترات الجيوسياسية.',
        qEn: 'What macro factors move the global gold ounce price?',
        aEn: 'Spot XAU/USD responds primarily to Federal Reserve interest-rate expectations, US Dollar Index (DXY) strength, real Treasury yields, inflation data, central-bank buying, and geopolitical risk.',
      },
      {
        qAr: 'كم أونصة في كيلو الذهب؟',
        aAr: 'يحتوي الكيلوجرام الواحد (1000 جرام) من الذهب الخالص عيار 24 على 32.1507466 أونصة ترويسية.',
        qEn: 'How many troy ounces are in one kilogram of gold?',
        aEn: 'One kilogram (1,000 grams) of 24K gold contains 32.1507466 troy ounces.',
      },
    ],
  },

  'gold-karats-guide': {
    slug: 'gold-karats-guide',
    path: '/gold-karats-guide',
    schemaType: 'Article',
    priority: '0.88',
    changefreq: 'daily',
    liveMarket: true,
    titleAr: 'دليل عيارات الذهب الشامل | الفرق بين عيار 24 و22 و21 و18 و14 والدمغة',
    titleEn: 'Complete Gold Karats Guide: 24K, 22K, 21K, 18K & 14K Purity & Hallmarks | نبض الذهب مباشر',
    descriptionAr:
      'دليل عملي موثق لجميع عيارات الذهب (24، 22، 21، 18، 14، 12، 9): نسبة النقاء بالألف، المعادن المخلوطة، رموز الدمغة الرسمية، وأي عيار يناسب الاستثمار أو الزينة مع الأسعار الحية.',
    descriptionEn:
      'Authoritative guide comparing 24K, 22K, 21K, 18K, 14K, 12K, and 9K gold purity, fineness hallmarks, alloy hardness, best use cases, and live gram pricing.',
    h1Ar: 'دليل عيارات الذهب الشامل: النقاء، الدمغة، والاختيار الصحيح',
    h1En: 'Complete Gold Karats Guide: Purity, Hallmarks & Best Use Cases',
    subtitleAr:
      'افهم التركيبة المعدنية لكل عيار، وكيف تقرأ ختم الدمغة الرسمي، وأيهما يناسب الادخار مقابل الاستخدام اليومي بأسعار اليوم الحية.',
    subtitleEn:
      'Understand alloy ratios, official assay hallmarks, durability vs. purity trade-offs, and live per-gram price differences across every gold karat.',
    keywordsAr: ['دليل عيارات الذهب', 'الفرق بين عيارات الذهب', 'عيار 21 وعيار 18', 'دمغة الذهب', 'نسبة نقاء الذهب'],
    keywordsEn: ['gold karats guide', 'gold purity chart', '24k vs 21k vs 18k', 'gold hallmarks fineness'],
    faqs: [
      {
        qAr: 'ماذا تعني أرقام 999 و875 و750 المحفورة على الذهب؟',
        aAr: 'تمثل هذه الأرقام درجة النقاء بالألف (Fineness): 999.9 تعني عيار 24 (ذهب خالص)، 875 تعني عيار 21 (87.5% ذهب)، 750 تعني عيار 18 (75% ذهب)، و585 تعني عيار 14 (58.3% ذهب).',
        qEn: 'What do stamps like 999, 875, 750, and 585 mean on gold?',
        aEn: 'They denote purity in parts per thousand: 999.9 = 24K, 875 = 21K (87.5%), 750 = 18K (75%), and 585 = 14K (58.5%).',
      },
      {
        qAr: 'لماذا لا تُصنع أغلب المشغولات اليومية من عيار 24؟',
        aAr: 'الذهب الخالص عيار 24 معدن لين جداً يسهل خدشه وتغيير شكله عند الارتداء اليومي، لذلك يُخلط بنسب مدروسة من النحاس أو الفضة لإنتاج عيار 21 و18 الأكثر صلابة وتحملاً.',
        qEn: 'Why is everyday jewelry rarely made from 24K gold?',
        aEn: 'Pure 24K gold is very soft and easily bends or scratches. Alloying it with copper, silver, or zinc produces harder 21K, 18K, and 14K gold suitable for daily wear.',
      },
      {
        qAr: 'ما هو أفضل عيار ذهب للاستثمار في مصر والدول العربية؟',
        aAr: 'عيار 24 في صورة سبائك معتمدة هو الأنسب للادخار والاستثمار لارتفاع نقائه وانخفاض مصنعيته، يليه عيار 21 في صورة الجنيه الذهب المغلف.',
        qEn: 'Which gold karat is best for investment?',
        aEn: '24K certified bullion bars are optimal for investment due to maximum purity and minimal workmanship premium, followed by 21K Gold Pounds.',
      },
    ],
  },

  'how-gold-price-is-calculated': {
    slug: 'how-gold-price-is-calculated',
    path: '/how-gold-price-is-calculated',
    schemaType: 'Article',
    priority: '0.88',
    changefreq: 'daily',
    liveMarket: true,
    titleAr: 'طريقة حساب سعر الذهب بالمعادلة الدقيقة ومثال حي بأسعار اليوم',
    titleEn: 'How Gold Price Is Calculated: Exact Formula & Live Worked Example | نبض الذهب مباشر',
    descriptionAr:
      'تعلم طريقة حساب سعر جرام الذهب عيار 24 و21 و18 من سعر الأونصة العالمية وسعر الصرف، ومعادلة حساب المصنعية والدمغة وضريبة 14% مع مثال رقمي حي بأسعار اليوم.',
    descriptionEn:
      'Step-by-step mathematical guide to calculating local gold gram prices from global XAU/USD and FX rates, plus retail making fees and VAT using today’s live quote.',
    h1Ar: 'طريقة حساب سعر الذهب: المعادلات الدقيقة مع مثال حي اليوم',
    h1En: 'How Gold Price Is Calculated: Exact Formulas & Live Example',
    subtitleAr:
      'شرح شفاف وعملي لكيفية التحويل من أونصة الذهب العالمية إلى سعر الجرام المحلي ثم الفاتورة النهائية في الصاغة.',
    subtitleEn:
      'A transparent mathematical walkthrough from global XAU/USD spot price to local gram parity and final retail jeweler invoice.',
    keywordsAr: ['طريقة حساب سعر الذهب', 'معادلة سعر الذهب', 'حساب مصنعية الذهب', 'كيف يحسب سعر جرام الذهب', 'ضريبة الذهب 14%'],
    keywordsEn: ['how gold price is calculated', 'gold price formula', 'calculate gold gram from ounce', 'gold making fee calculation'],
    faqs: [
      {
        qAr: 'ما هي المعادلة القياسية لحساب سعر جرام الذهب عيار 21؟',
        aAr: 'سعر جرام عيار 21 الخام = (سعر الأونصة بالدولار ÷ 31.1034768) × سعر صرف الدولار × (21 ÷ 24).',
        qEn: 'What is the exact formula for 21K gold per gram?',
        aEn: '21K Raw Gram Price = (XAU/USD ÷ 31.1034768) × Local USD FX Rate × (21 ÷ 24).',
      },
      {
        qAr: 'هل تُطبق ضريبة القيمة المضافة 14% على كامل سعر الذهب في مصر؟',
        aAr: 'لا؛ في مصر تُحسب ضريبة القيمة المضافة (14%) على قيمة المصنعية والدمغة فقط وليس على قيمة معدن الذهب الخام.',
        qEn: 'Is 14% VAT in Egypt applied to the full gold value?',
        aEn: 'No. In Egypt, 14% VAT applies strictly to the making fee and assay charge portion, not to the raw gold metal value.',
      },
      {
        qAr: 'لماذا يختلف سعر بعض محلات الصاغة أحياناً عن السعر المحسوب من البورصة؟',
        aAr: 'يرجع الفارق المؤقت إلى العرض والطلب المحلي داخل السوق، وتكاليف الشحن والتأمين، والفارق بين سعر الشراء والبيع لدى التاجر (Spread)، إضافة إلى المصنعية الخاصة بكل قطعة.',
        qEn: 'Why can local retail shop quotes temporarily differ from global spot parity?',
        aEn: 'Short-term local supply and demand, logistics/refining spreads, local FX liquidity, and dealer bid/ask margins create temporary variance around spot parity.',
      },
    ],
  },

  'raw-gold-vs-jewelry': {
    slug: 'raw-gold-vs-jewelry',
    path: '/raw-gold-vs-jewelry',
    schemaType: 'Article',
    priority: '0.88',
    changefreq: 'daily',
    liveMarket: true,
    titleAr: 'الفرق بين الذهب الخام والمشغولات | مقارنة المصنعية والكاش باك والادخار',
    titleEn: 'Raw Gold Bullion vs. Jewelry: Making Fees, Resale & Investment Comparison | نبض الذهب مباشر',
    descriptionAr:
      'مقارنة شاملة بالأرقام الحية بين الذهب الخام (السبائك عيار 24 والجنيه الذهب) والمشغولات الذهبية (عيار 21 و18) من حيث المصنعية والضريبة والكاش باك وخسارة إعادة البيع.',
    descriptionEn:
      'Live data comparison between raw gold bullion (24K bars & coins) and retail gold jewelry (21K & 18K) across making fees, VAT, cashback, and resale recovery.',
    h1Ar: 'الفرق بين الذهب الخام والمشغولات الذهبية: أيهما الأنسب لك؟',
    h1En: 'Raw Gold vs. Jewelry: Complete Cost, Resale & Investment Comparison',
    subtitleAr:
      'مقارنة واقعية مبنية على أسعار اليوم الحية لتعرف بدقة كم تدفع عند الشراء وكم تسترد عند إعادة البيع في الحالتين.',
    subtitleEn:
      'A transparent side-by-side breakdown using live market pricing so you know exactly what you pay upfront and what you recover upon resale.',
    keywordsAr: ['الفرق بين الذهب الخام والمشغولات', 'السبائك أم المشغولات', 'مصنعية السبائك مقابل المشغولات', 'أفضل طريقة للادخار في الذهب'],
    keywordsEn: ['raw gold vs jewelry', 'gold bullion vs gold jewelry', 'gold investment comparison', 'gold resale value'],
    faqs: [
      {
        qAr: 'ما سبب الفارق الكبير في الخسارة عند بيع المشغولات سريعاً مقارنة بالسبائك؟',
        aAr: 'لأن المشغولات تحمل مصنعية مرتفعة للتصنيع والتصميم تُخصم بالكامل عند إعادة البيع، بينما تحمل السبائك مصنعية منخفضة جداً وتسترد جزءاً منها كـ «كاش باك» عند البيع بالغلاف الأصلي.',
        qEn: 'Why does reselling jewelry quickly incur a higher loss than bullion?',
        aEn: 'Jewelry carries high craftsmanship fees that are not recovered on resale, whereas certified bullion bars carry minimal premiums plus partial cashback when returned sealed.',
      },
      {
        qAr: 'هل الذهب المستعمل (الكسر) بديل جيد لتقليل المصنعية؟',
        aAr: 'نعم، إذا كنت ترغب في مشغولات للزينة بتكلفة مصنعية أقل؛ فالذهب المستعمل يُباع بمصنعية أقل بكثير من الجديد، لكن يجب شراؤه من تاجر موثوق وفاتورة رسمية توضح العيار والوزن الصافي.',
        qEn: 'Is pre-owned jewelry a good middle ground for lower making fees?',
        aEn: 'Yes, for buyers wanting wearable jewelry at lower markup—provided weight, purity hallmark, and an official itemized receipt are verified.',
      },
      {
        qAr: 'هل يتغير سعر جرام الذهب الخام في السبيكة عنه في المشغولات من نفس العيار؟',
        aAr: 'قيمة معدن الذهب الصافي للجرام واحدة وفق العيار والنقاء؛ الفارق الوحيد عند الشراء هو المصنعية والدمغة، وعند البيع هو وجود الكاش باك للسبائك المغلفة مقابل غيابه في المشغولات.',
        qEn: 'Is the underlying metal value per gram different between bars and jewelry of the same karat?',
        aEn: 'No — pure metal value depends strictly on karat fineness and weight. The difference comes from upfront making fees and sealed bullion cashback policies.',
      },
    ],
  },
};

export const GOLD_SEO_TOPIC_LIST: GoldTopicMeta[] = Object.values(GOLD_SEO_TOPICS);

export function findGoldSeoTopicByPath(cleanPath: string): GoldTopicMeta | null {
  const normalized = (cleanPath || '').replace(/^\/+|\/+$/g, '').toLowerCase() as GoldTopicSlug;
  return GOLD_SEO_TOPICS[normalized] || null;
}
