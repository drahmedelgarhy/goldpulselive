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
    titleAr: 'سعر جرام الذهب بالثانية في مصر والخليج | جدول العيارات والأوزان | نبض الذهب مباشر',
    titleEn: 'Per-Second Gold Price Per Gram in Egypt & Gulf Markets | GoldPulse Live',
    descriptionAr:
      'رصد فوري لقيمة جرام الذهب عيار 24 و21 و18 و14 في مصر والسعودية والإمارات مع تسعير الأوزان المتداولة ومقارنة السعر الرسمي بسوق الصاغة.',
    descriptionEn:
      'Instant gram-level valuation for 24K, 22K, 21K, 18K, and 14K gold across Egypt, Saudi Arabia, UAE, and global USD benchmarks with multi-weight conversions.',
    h1Ar: 'رصد سعر جرام الذهب لحظياً لكل العيارات والأوزان',
    h1En: 'Real-Time Gold Gram Valuation Across Every Karat',
    subtitleAr:
      'شاشة تسعير دقيقة تعكس القيمة الحقيقية لمعدن الذهب الصافي بالجرام في القاهرة والرياض ودبي وفق أحدث تداولات البورصة الدولية.',
    subtitleEn:
      'Precision pricing feed mapping live international bullion quotes directly to per-gram local benchmarks across Cairo, Riyadh, and Dubai.',
    keywordsAr: ['سعر جرام الذهب بالثانية', 'جرام عيار 21 اليوم', 'جرام عيار 24 مصر', 'تسعير جرام الذهب الصاغة'],
    keywordsEn: ['live gold gram rate', '21k gram egypt', '24k gram saudi uae', 'per gram bullion benchmark'],
    faqs: [
      {
        qAr: 'ما الطريقة الدقيقة لتحويل تداول الأونصة العالمية إلى قيمة جرام واحد محلياً؟',
        aAr: 'تبدأ العملية بقسمة السعر الفوري لأونصة الذهب في البورصة العالمية على 31.1034768 لاستخراج تكلفة جرام الذهب النقي بالدولار، يلي ذلك ضرب الناتج في سعر الصرف المحلي ثم التعديل حسب نسبة النقاء المطلوبة لكل عيار.',
        qEn: 'How does an international troy ounce quote translate into one domestic gram?',
        aEn: 'Divide the spot XAU/USD quote by 31.1034768 to isolate one pure 24K gram in dollars, multiply by the active domestic USD rate, and scale by the alloy fraction (for example 21/24 for 21K).',
      },
      {
        qAr: 'لماذا ينخفض سعر جرام عيار 21 عن عيار 24 بنسبة ثابتة؟',
        aAr: 'تبلغ نسبة الذهب النقي في عيار 21 حوالي 87.5% مقابل 99.99% في عيار 24، ولذلك يظل الفارق الحسابي بين العيارين ثابتاً دائماً عند 12.5% مهما ارتفعت الأونصة أو تحرك سعر الصرف.',
        qEn: 'Why does 21K consistently trade at a fixed discount below 24K?',
        aEn: 'Because 21K contains 87.5% pure gold compared to 99.99% in 24K bullion, raw metal value per gram stays locked at an exact 12.5% ratio gap regardless of market swings.',
      },
      {
        qAr: 'هل تعكس أرقام الجرام في هذه الصفحة قيمة فاتورة محل المجوهرات بالكامل؟',
        aAr: 'الأرقام الموضحة تقيس قيمة المعدن الصافي فقط قبل احتساب أجرة التصنيع أو دمغة الموازين أو ضريبة المصنعية؛ لمعرفة التكلفة الشاملة للفاتورة استخدم حاسبة المصنعية التفاعلية داخل المنصة.',
        qEn: 'Do these gram figures represent a final retail jewelry store receipt?',
        aEn: 'They measure underlying bullion value before retailer fabrication fees, hallmarking charges, or VAT on workmanship. Use our dedicated Making Fee tool for total invoice estimates.',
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
    titleAr: 'سعر الجنيه الذهب اليوم في الصاغة المصرية | 8 جرام ونصف وربع جنيه | نبض الذهب مباشر',
    titleEn: 'Egypt Gold Pound Price Live (8g 21K) — Half & Quarter Coins | GoldPulse Live',
    descriptionAr:
      'تابع تسعير الجنيه الذهب (8 جرام عيار 21) ونصف الجنيه وربع الجنيه اليوم في مصر لحظة بلحظة مع مقارنة الجنيه المغلف والبلدي وقيمة الكاش باك.',
    descriptionEn:
      'Track live 8g 21K Gold Pound, 4g Half Pound, and 2g Quarter Pound prices in Egypt alongside sealed vs unsealed coin fee structure and cashback rules.',
    h1Ar: 'تسعير الجنيه الذهب اليوم في مصر (الكامل والنصف والربع)',
    h1En: 'Live Gold Pound Coin Pricing (Full 8g, Half 4g & Quarter 2g)',
    subtitleAr:
      'متابعة آنية لأكثر العملات الذهبية تداولاً بين المدخرين في السوق المصري مع توضيح الوزن الصافي وتكاليف الصك والاسترداد.',
    subtitleEn:
      'Continuous pricing for Egypt’s benchmark 21K gold coin denominations, explaining fine gold weight, minting charges, and resale cashback.',
    keywordsAr: ['سعر الجنيه الذهب مصر', 'جنيه ذهب 8 جرام', 'نصف جنيه ذهب اليوم', 'ربع جنيه ذهب مغلف'],
    keywordsEn: ['egypt gold pound live', '8g 21k sovereign coin', 'half gold pound price', 'sealed gold pound cashback'],
    faqs: [
      {
        qAr: 'ما الوزن الدقيق للذهب الخالص الموجود داخل الجنيه الذهب عيار 21؟',
        aAr: 'يبلغ الوزن الكلي للجنيه الذهب القياسي 8 جرامات من سبيكة عيار 21، وهو ما يعادل حسابياً 7 جرامات بالضبط من الذهب النقي عيار 24 مضافاً إليها جرام واحد من النحاس لمنح العملة صلابة تقاوم التآكل.',
        qEn: 'How much pure gold sits inside an 8-gram 21K Gold Pound?',
        aEn: 'An 8g 21K coin holds exactly 7.00 grams of fine 24K gold blended with 1.00 gram of copper alloy for structural hardness during handling.',
      },
      {
        qAr: 'ما أوجه الاختلاف بين الجنيه الذهب المغلف بشهادة والجنيه البلدي السائب؟',
        aAr: 'يُطرح الجنيه المغلف من شركات معتمدة داخل بطاقة مؤمّنة تحمل رقماً تسلسلياً وختم الدمغة مع إمكانية استرداد جزء من مصنعيته عند إعادته سليماً، بينما يُباع الجنيه البلدي بدون غلاف شركة وغالباً بمصنعية أقل لكنه يخضع لفحص الصائغ عند البيع.',
        qEn: 'How do factory-sealed Gold Pounds compare with loose traditional coins?',
        aEn: 'Factory-sealed coins feature tamper-evident cards, official hallmark certification, and partial making-fee rebates upon intact return; loose coins cost slightly less upfront but require jeweler verification at liquidation.',
      },
      {
        qAr: 'متى يفضّل المدخر اختيار الجنيه الذهب بدلاً من سبيكة عيار 24؟',
        aAr: 'يناسب الجنيه الذهب وفئاته الأصغر (4 جم و2 جم) من يرغب في مرونة عالية لتسييل جزء محدود من مدخراته عند الحاجة دون بيع سبيكة كبيرة دفعة واحدة، بينما تتفوق السبائك الثقيلة (50 و100 جم) في تقليل مصنعية الجرام الواحد.',
        qEn: 'When is a Gold Pound more practical than a 24K bullion bar?',
        aEn: 'Gold Pounds and half/quarter coins shine when you want modular cash-out flexibility in smaller chunks, whereas larger 31.1g–100g 24K bars deliver lower fabrication fees per gram.',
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
    titleAr: 'سعر أونصة الذهب عالمياً الآن بالدولار XAU/USD | البورصة الحية | نبض الذهب مباشر',
    titleEn: 'Global Spot Gold Ounce (XAU/USD) Real-Time Feed | GoldPulse Live',
    descriptionAr:
      'تابع تداول أونصة الذهب العالمية (XAU/USD) بالثانية بالدولار والجنيه والريال والدرهم مع تحليل محركات الفيدرالي والتضخم وتحويل الأونصة إلى جرام وكيلو.',
    descriptionEn:
      'Monitor global XAU/USD spot gold ounce movements in real time across USD, EGP, SAR, and AED with macro drivers and instant ounce-to-gram conversions.',
    h1Ar: 'تداول أونصة الذهب العالمية الآن (XAU/USD) لحظة بلحظة',
    h1En: 'Live International Gold Ounce Benchmark (XAU/USD)',
    subtitleAr:
      'المقياس المرجعي الأول للذهب في بورصات لندن ونيويورك، والذي تتفرع منه تسعيرات الصاغة في مصر ودول الخليج لحظياً.',
    subtitleEn:
      'The primary international precious-metals benchmark traded across London and New York that anchors local gold pricing worldwide.',
    keywordsAr: ['سعر أونصة الذهب الآن', 'تداول XAU USD مباشر', 'أوقية الذهب عالمياً', 'وزن أونصة الذهب بالجرام'],
    keywordsEn: ['xau usd live spot', 'global troy ounce gold', 'spot gold ounce today', 'grams per troy ounce'],
    faqs: [
      {
        qAr: 'ما الفرق بين الأونصة الترويسية للذهب والأونصة التجارية العادية؟',
        aAr: 'تزن الأونصة الترويسية المعتمدة في تسعير المعادن النفيسة 31.1034768 جراماً بالضبط، وهي أثقل بنحو 9.7% من الأونصة العادية المستخدمة في السلع الغذائية (28.35 جراماً).',
        qEn: 'How does a precious-metals troy ounce differ from a regular commercial ounce?',
        aEn: 'Bullion markets exclusively use the troy ounce at 31.1034768 grams—nearly 10% heavier than the 28.35-gram avoirdupois ounce used for retail goods.',
      },
      {
        qAr: 'ما أبرز البيانات الاقتصادية التي تدفع الأونصة للصعود أو الهبوط الحاد؟',
        aAr: 'تستجيب الأونصة بسرعة فائقة لقرارات أسعار الفائدة الأمريكية، بيانات التضخم الشهري (CPI وPCE)، تقارير الوظائف الأمريكية، تحركات عوائد سندات الخزانة لأجل 10 سنوات، واتجاهات شراء البنوك المركزية.',
        qEn: 'Which economic releases trigger the sharpest moves in XAU/USD?',
        aEn: 'Spot gold reacts most forcefully to Federal Reserve rate guidance, US inflation prints (CPI/PCE), Non-Farm Payrolls, 10-year real Treasury yields, and sovereign central-bank reserve purchases.',
      },
      {
        qAr: 'كم أونصة ترويسية يحتوي عليها كيلوجرام الذهب الخالص؟',
        aAr: 'يضم كل كيلوجرام واحد من الذهب النقي عيار 24 بالضبط 32.1507466 أونصة ترويسية.',
        qEn: 'How many troy ounces equal one kilogram of fine gold?',
        aEn: 'One kilogram of pure 24K bullion equals exactly 32.1507466 troy ounces.',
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
    titleAr: 'دليل عيارات الذهب والأختام الرسمية (24، 22، 21، 18، 14) | نبض الذهب مباشر',
    titleEn: 'Gold Karat Purity, Hallmarks & Alloy Guide (24K–14K) | GoldPulse Live',
    descriptionAr:
      'مرجع تحريري شامل يشرح الفوارق الجوهرية بين عيارات الذهب من حيث نسبة النقاء بالألف، صلابة المعدن، قراءة أختام الدمغة، واختيار العيار المناسب للادخار أو الزينة.',
    descriptionEn:
      'Editorial reference explaining gold purity scales in parts per thousand, durability trade-offs, official assay stamps, and optimal karats for saving vs daily wear.',
    h1Ar: 'الدليل المرجعي لفهم عيارات الذهب وقراءة أختام الدمغة',
    h1En: 'Reference Guide to Gold Karats, Fineness Stamps & Selection',
    subtitleAr:
      'تعرف على تكوين كل سبيكة ذهبية، سر تفضيل عيار 21 في مصر وعيار 22 في الخليج، وكيف تتحقق من ختم العيار الصحيح قبل الشراء.',
    subtitleEn:
      'Explore alloy composition, regional market preferences across Egypt and the Gulf, and how to inspect official fineness hallmarks with confidence.',
    keywordsAr: ['فروق عيارات الذهب', 'أختام دمغة الذهب', 'نقاء عيار 21 و18 و24', 'اختيار عيار الذهب للادخار'],
    keywordsEn: ['gold fineness hallmarks', '24k 22k 21k 18k comparison', 'gold alloy durability', 'best karat for bullion'],
    faqs: [
      {
        qAr: 'كيف تقرأ الأرقام الدقيقة المحفورة داخل الخاتم أو السبيكة مثل 999 و875 و750؟',
        aAr: 'تعبر هذه الأرقام عن نسبة الذهب الصافي في كل 1000 جزء من القطعة: فالرقم 999.9 يثبت أن السبيكة عيار 24 خالص، والرقم 875 يشير إلى عيار 21 (87.5% ذهب)، والرقم 750 يمثل عيار 18 (75% ذهب)، بينما يدل 585 على عيار 14.',
        qEn: 'How should buyers interpret stamped fineness codes like 999.9, 875, and 750?',
        aEn: 'Hallmark digits measure parts of fine gold per thousand: 999.9 confirms 24K bullion, 875 denotes 21K (87.5%), 750 marks 18K (75%), and 585 identifies 14K.',
      },
      {
        qAr: 'ما سبب انتشار عيار 18 في المجوهرات الحديثة والمرصعة بالأحجار مقارنة بعيار 24؟',
        aAr: 'يمتاز الذهب النقي عيار 24 بمرونة عالية تجعله عرضة للانحناء والخدش السريع، بينما تمنح المعادن المضافة في عيار 18 صلابة مثالية تثبّت الفصوص وتسمح بتشكيل تصاميم دقيقة تتحمل الاستخدام اليومي.',
        qEn: 'Why do contemporary jewelers rely on 18K rather than 24K for intricate designs?',
        aEn: 'Pure 24K bends and scuffs too easily for active daily wear. Blending 25% strengthening metals into 18K locks gemstones firmly and supports detailed modern craftsmanship.',
      },
      {
        qAr: 'أي عيار يحافظ على أكبر قدر من قيمة المال عند الرغبة في الادخار؟',
        aAr: 'تتصدر سبائك عيار 24 المغلفة ثم الجنيهات الذهبية عيار 21 قائمة الخيارات الادخارية، لأنها تحقق أعلى نقاء ممكن وأقل فاقد في تكلفة التصنيع عند إعادة البيع لاحقاً.',
        qEn: 'Which gold karat preserves purchasing power most efficiently over time?',
        aEn: 'Certified 24K bullion bars and standard 21K sovereign coins retain the highest share of capital because they combine high fineness with minimal unrecoverable retail markups.',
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
    titleAr: 'كيف يُحسب سعر الذهب في مصر والعالم؟ المعادلة الرسمية ودولار الصاغة | نبض الذهب مباشر',
    titleEn: 'How Local & Global Gold Prices Are Calculated — Official & Sagha Math | GoldPulse Live',
    descriptionAr:
      'شرح عملي واضح لمعادلة تسعير الذهب من البورصة العالمية إلى شاشات الصاغة المحلية، مع توضيح أثر دولار الصاغة والفجوة السعرية وحساب ضريبة 14% على المصنعية.',
    descriptionEn:
      'Clear mathematical breakdown showing how international XAU/USD converts into local retail rates, explaining Egypt’s Sagha dollar gap and 14% VAT on workmanship.',
    h1Ar: 'معادلة تسعير الذهب خطوة بخطوة: من البورصة العالمية إلى فاتورة الصاغة',
    h1En: 'Step-by-Step Gold Pricing Formulas: Spot Parity to Retail Invoice',
    subtitleAr:
      'افهم بدقة كيف يتكوّن سعر الجرام أمامك، وما الفرق بين السعر الرسمي المحسوب بدولار البنك وتسعير السوق المحلي في مصر.',
    subtitleEn:
      'See every input behind daily gold quotes, including official bank-rate parity, domestic supply spreads, and making-fee taxation.',
    keywordsAr: ['معادلة حساب جرام الذهب', 'حساب دولار الصاغة', 'الفجوة السعرية للذهب مصر', 'حساب ضريبة مصنعية الذهب'],
    keywordsEn: ['gold gram calculation formula', 'egypt sagha dollar math', 'gold vat workmanship calculation', 'bullion parity formula'],
    faqs: [
      {
        qAr: 'كيف تحسب السعر العادل لجرام عيار 21 في مصر خلال ثوانٍ؟',
        aAr: 'اقسم سعر الأونصة العالمية بالدولار على 31.1034768، ثم اضرب الرقم الناتج في سعر صرف الدولار مقابل الجنيه، ثم اضرب في 0.875 (أي 21 مقسومة على 24) لتصل فوراً إلى السعر الخام لعيار 21.',
        qEn: 'What is the quickest formula to verify fair 21K gold parity in Egypt?',
        aEn: 'Divide live XAU/USD by 31.1034768, multiply by the active USD/EGP exchange rate, and multiply by 0.875 (21 ÷ 24) to get exact raw 21K gram parity.',
      },
      {
        qAr: 'كيف تُحتسب ضريبة القيمة المضافة على الذهب في السوق المصري؟',
        aAr: 'لا تُفرض ضريبة الـ 14% على كامل ثمن القطعة الذهبية، بل تُطبق قانونياً على قيمة المصنعية والدمغة فقط، ولذلك يظل أثرها محدوداً جداً على السبائك مقارنة بالمشغولات مرتفعة المصنعية.',
        qEn: 'Does Egypt’s 14% VAT apply to the entire price of a gold purchase?',
        aEn: 'No—14% VAT is assessed solely on the making-fee and assay-duty component rather than the underlying metal value, keeping tax impact tiny on low-fee bullion.',
      },
      {
        qAr: 'ما الذي يصنع «الفجوة السعرية» بين سعر الصاغة المحلي والسعر الرسمي العالمي؟',
        aAr: 'عندما يرتفع الطلب المحلي على الشراء أو تنخفض المعروضات من السبائك الخام، يقوم التجار بتسعير الذهب على «دولار تحوطي» يُعرف بدولار الصاغة يزيد عن سعر البنك؛ ويكشف مؤشر الفجوة في نبض الذهب مباشر هذا الفارق لحظياً.',
        qEn: 'What causes the Fair Price Gap between Egypt’s Al-Sagha quotes and global spot parity?',
        aEn: 'Surges in domestic bullion demand or tight local supply prompt dealers to price gold using a higher implied “Sagha USD” hedging rate above official bank FX—tracked live on GoldPulse Live.',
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
    titleAr: 'السبائك الخام أم المشغولات الذهبية؟ مقارنة الأرقام والمصنعية وإعادة البيع | نبض الذهب مباشر',
    titleEn: 'Investment Bullion vs Retail Jewelry: Full Cost & Resale Analysis | GoldPulse Live',
    descriptionAr:
      'تحليل عملي يوازن بين شراء السبائك المغلفة والجنيهات الذهبية مقابل المشغولات المزخرفة، مع كشف الفارق الحقيقي في المصنعية والكاش باك ونقطة التعادل.',
    descriptionEn:
      'Objective numeric comparison of sealed 24K bars and sovereign coins versus crafted jewelry across upfront fabrication charges, cashback rebates, and breakeven horizons.',
    h1Ar: 'المقارنة الحاسمة بين الذهب الخام (السبائك) والمشغولات الذهبية',
    h1En: 'Raw Bullion Bars vs Crafted Gold Jewelry: Complete Breakdown',
    subtitleAr:
      'احسب الفارق المالي الحقيقي قبل التوجه لمحل الصاغة: أين تذهب تكلفة المصنعية وكيف تختار الشكل الأنسب لهدفك؟',
    subtitleEn:
      'Understand upfront fabrication markups, sealed cashback recovery, and how to match your purchase format to saving versus personal adornment.',
    keywordsAr: ['سبائك الذهب مقابل المشغولات', 'خسارة بيع المشغولات', 'كاش باك سبائك الذهب', 'الادخار بالذهب الخام'],
    keywordsEn: ['bullion bars vs jewelry', 'gold jewelry resale spread', 'sealed bar cashback', 'saving in raw gold'],
    faqs: [
      {
        qAr: 'لماذا تكون خسارة البيع السريع في المشغولات أعلى بكثير من السبائك؟',
        aAr: 'عند بيع المشغولات يُقيّم الصائغ القطعة على أساس وزن الذهب الصافي فقط وتُهدر كامل أجرة التصنيع المدفوعة عند الشراء، في حين تحمل السبائك مصنعية منخفضة يُعاد جزء منها كـ «كاش باك» عند بقاء الغلاف مختوماً.',
        qEn: 'Why does short-term resale lose far more on jewelry than on bullion bars?',
        aEn: 'Dealers repurchase jewelry strictly on melt weight, wiping out high craftsmanship charges, whereas certified bullion carries low upfront premiums plus partial cashback when returned sealed.',
      },
      {
        qAr: 'هل يمثل شراء الذهب المستعمل حلاً وسطاً لمن يريد الزينة بتكلفة منخفضة؟',
        aAr: 'بالفعل؛ يتيح الذهب المستعمل الحصول على مشغولات قابلة للارتداء بمصنعية محدودة للغاية مقارنة بالجديد، شريطة الشراء من تاجر حسن السمعة والحصول على فاتورة مفصّلة تثبت العيار والوزن بدقة.',
        qEn: 'Can pre-owned jewelry bridge the gap between adornment and lower fees?',
        aEn: 'Yes—pre-owned pieces dramatically cut fabrication markups for buyers seeking wearable pieces, provided authenticity hallmarks and exact gram weight are recorded on an official receipt.',
      },
      {
        qAr: 'هل تختلف قيمة جرام المعدن الخالص داخل السبيكة عن مثيله في المشغولات من ذات العيار؟',
        aAr: 'لا يوجد أي فرق في قيمة المعدن الصافي نفسه طالما تساوى العيار والوزن؛ الاختلاف كله ينبع من رسوم التصنيع المدفوعة مقدماً وميزة استرداد جزء منها في السبائك المغلفة المعتمدة.',
        qEn: 'Is pure metal melt value higher in a bar than in jewelry of identical karat?',
        aEn: 'Pure gold content carries identical intrinsic value at equal karat and weight; the entire economic gap lies in upfront fabrication costs and sealed bullion cashback.',
      },
    ],
  },
};

export const GOLD_SEO_TOPIC_LIST: GoldTopicMeta[] = Object.values(GOLD_SEO_TOPICS);

export function findGoldSeoTopicByPath(cleanPath: string): GoldTopicMeta | null {
  const normalized = (cleanPath || '').replace(/^\/+|\/+$/g, '').toLowerCase() as GoldTopicSlug;
  return GOLD_SEO_TOPICS[normalized] || null;
}
