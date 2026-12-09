import { 
  Coins, 
  TrendingUp, 
  Percent, 
  ShieldCheck, 
  ArrowRightLeft, 
  Flame, 
  Scale, 
  Calculator,
  Award,
  DollarSign,
  Activity,
  Layers,
  LineChart,
  Globe,
  PieChart,
  ShoppingBag,
  Banknote,
  GitCompare,
  TrendingDown
} from 'lucide-react';

export type ToolCategory = 'gold' | 'zakat' | 'trading' | 'currencies' | 'investment' | 'markets' | 'technical';

export interface ToolCategoryInfo {
  id: ToolCategory;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn?: string;
  icon: any;
  color: string;
}

export const TOOL_CATEGORIES: ToolCategoryInfo[] = [
  {
    id: 'gold',
    titleAr: 'أدوات الذهب والمعادن',
    titleEn: 'Gold & Metals Tools',
    descriptionAr: 'حاسبات شراء وبيع الذهب والمصنعية والسبائك والجنيهات',
    descriptionEn: 'Gold pricing, making fees, selling, bullion bars, and gold pounds',
    icon: Coins,
    color: 'from-[#C9A24B] to-[#8C6A22]',
  },
  {
    id: 'currencies',
    titleAr: 'أدوات العملات والصرف',
    titleEn: 'Currency & FX Tools',
    descriptionAr: 'تحويل العملات الـ 170+ والتحويلات الذكية للذهب والفضة',
    descriptionEn: '170+ live currency and precious metals converters',
    icon: ArrowRightLeft,
    color: 'from-[#D4D7DE] to-[#8A8F99]',
  },
  {
    id: 'trading',
    titleAr: 'أدوات التداول والمخاطرة',
    titleEn: 'Trading & Risk Tools',
    descriptionAr: 'حساب اللوت والربح والخسارة وقيمة النقطة Pip وإدارة المخاطر',
    descriptionEn: 'Lot sizing, PnL, pip value, and risk management calculators',
    icon: TrendingUp,
    color: 'from-[#B0B5BF] to-[#8A8F99]',
  },
  {
    id: 'zakat',
    titleAr: 'أدوات الزكاة الشرعية',
    titleEn: 'Zakat Tools',
    descriptionAr: 'حساب النصاب الشرعي لزكاة الذهب والفضة والمال المدخر',
    descriptionEn: 'Gold, silver, and cash Zakat nisab calculator (85g 24K / 2.5%)',
    icon: Award,
    color: 'from-[#C9A24B] to-[#8C6A22]',
  },
  {
    id: 'investment',
    titleAr: 'أدوات الاستثمار والتحوط',
    titleEn: 'Investment & Hedging',
    descriptionAr: 'حساب متوسط الشراء والتضخم والقوة الشرائية للادخار',
    descriptionEn: 'Dollar-cost averaging, inflation, and savings goal planners',
    icon: PieChart,
    color: 'from-[#D4D7DE] to-[#8A8F99]',
  },
];

export interface ToolItem {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn?: string;
  category: ToolCategory;
  categoryLabelAr: string;
  categoryLabelEn?: string;
  icon: any;
  badge?: string;
  keywords: string[];
  usageCountAr?: string;
  illustrationHint?: string;

  // Rich details for the Information Panel
  explanationAr: string;
  explanationEn?: string;
  howToUseAr: string[];
  howToUseEn?: string[];
  notesAr: string[];
  notesEn?: string[];
  practicalExampleAr: string;
  practicalExampleEn?: string;
}

export const TOOLS_REGISTRY: ToolItem[] = [
  {
    id: 'gold-price-calculator',
    slug: 'gold-price-calculator',
    titleAr: 'حاسبة سعر الذهب اليوم بالجرام والعيار',
    titleEn: 'Live Gold Price Calculator by Karat & Weight',
    descriptionAr: 'احسب سعر الذهب اليوم فوراً حسب الوزن (جرام، جنيه ذهب، أونصة) والعيار (24، 22، 21، 18، 14، 12، 9) بالعملة المصرية أو الخليجية أو الدولار مع خيار المصنعية.',
    descriptionEn: 'Calculate live gold value instantly by weight (grams, gold pounds, troy ounces) and karat (24K–9K) across EGP, SAR, AED, KWD, and USD with optional making fees.',
    category: 'gold',
    categoryLabelAr: 'أدوات الذهب والمعادن',
    categoryLabelEn: 'Gold & Metals Tools',
    icon: Calculator,
    badge: 'أساسي',
    keywords: ['حاسبة سعر الذهب', 'حاسبة الذهب', 'حساب سعر جرام الذهب', 'عيار 21', 'عيار 24', 'عيار 18', 'gold price calculator'],
    usageCountAr: '62.4 ألف استخدام',
    illustrationHint: 'حاسبة فورية لقيمة الذهب الخام والإجمالي حسب الوزن والعيار والعملة',
    explanationAr: 'تقوم حاسبة سعر الذهب بتحويل سعر الأونصة العالمية الحي (XAU/USD) وسعر صرف العملة إلى سعر الجرام الدقيق لكل عيار، مع حساب وزن الذهب الصافي المكافئ (عيار 24) وإتاحة إضافة مصنعية اختيارية وضريبة القيمة المضافة.',
    explanationEn: 'This calculator converts live global spot gold (XAU/USD) and live FX rates into per-gram parity for every karat, displaying pure 24K gold content plus optional making fee and VAT.',
    howToUseAr: [
      'اختر العملة أو السوق (مصر، السعودية، الإمارات، الكويت، أو الدولار).',
      'حدد وحدة الوزن (جرام، جنيه ذهب 8 جم، أو أونصة 31.1035 جم) واختر العيار.',
      'أدخل الكمية والمصنعية الاختيارية لمشاهدة قيمة الخام والإجمالي فوراً.'
    ],
    howToUseEn: [
      'Choose your market currency (EGP, SAR, AED, KWD, or USD).',
      'Select weight unit (grams, 8g Gold Pound, or 31.1035g Troy Ounce) and karat.',
      'Enter quantity and optional making fee to see live raw and final totals immediately.'
    ],
    notesAr: [
      'الأسعار المحسوبة تعكس قيمة الذهب الخام المرجعية المحدثة من السوق العالمي.',
      'للمشغولات الذهبية أضف مصنعية الصائغ للجرام لتقدير الفاتورة النهائية بدقة.'
    ],
    notesEn: [
      'Base figures reflect live global spot bullion parity before retail markup.',
      'Add optional making fee per gram to estimate full retail jewelry checkout cost.'
    ],
    practicalExampleAr: 'بإدخال 10 جرام عيار 21 بالسوق المصري، تحصل فوراً على قيمة الذهب الخام الصافي وما يعادله من الذهب الخالص (8.75 جرام عيار 24) وتكلفة الفاتورة عند إضافة المصنعية.',
    practicalExampleEn: 'Entering 10 grams of 21K gold computes live raw metal value, pure 24K equivalent weight (8.75g), and optional making fee + VAT.'
  },
  {
    id: 'gold-making-fee',
    slug: 'gold-making-fee',
    titleAr: 'حاسبة مصنعية الذهب والضريبة',
    titleEn: 'Gold Making Fee & VAT Calculator',
    descriptionAr: 'حساب التكلفة الإجمالية لشراء المشغولات الذهبية شاملة سعر الخام اللحظي، المصنعية للجرام، وضريبة القيمة المضافة 14%.',
    descriptionEn: 'Calculate total retail gold jewelry cost including live raw metal value, jeweler making fee per gram, and 14% VAT applied strictly on making fees.',
    category: 'gold',
    categoryLabelAr: 'أدوات الذهب والمعادن',
    categoryLabelEn: 'Gold & Metals Tools',
    icon: Coins,
    badge: 'الأكثر طلباً',
    keywords: ['ذهب', 'مصنعية', 'حاسبة مصنعية الذهب', 'شراء الذهب', 'ضريبة', 'صاغة', 'عيار 21', 'عيار 24', 'عيار 18', 'جرام', 'فاتورة', 'سعر الذهب'],
    usageCountAr: '48.2 ألف استخدام',
    illustrationHint: 'حساب دقيق لجرامات الذهب مع ضريبة القيمة المضافة ومصنعية الصاغة المصرية والعربية',
    explanationAr: 'تُحسب الفاتورة النهائية لشراء الذهب من الصاغة بجمع سعر الذهب الخام الصافي للجرام مضروباً في الوزن، مضافاً إليه إجمالي المصنعية (وزن × مصنعية الجرام)، بالإضافة إلى ضريبة القيمة المضافة المحددة قانوناً بـ 14% من قيمة المصنعية فقط وليس من كامل الفاتورة.',
    explanationEn: 'Retail jewelry invoices sum raw metal value (weight × live gram rate), total workmanship fees (weight × fee per gram), plus 14% VAT applied solely to the workmanship fee portion.',
    howToUseAr: [
      'اختر عيار الذهب المراد شراؤه (عيار 24، 21، أو 18).',
      'أدخل الوزن الإجمالي بالجرامات.',
      'حدد قيمة المصنعية التي يتطلبها الصائغ لكل جرام (مثلاً 100 ج.م).',
      'استعرض التقسيم الدقيق للفاتورة والإجمالي الشامل النهائي.'
    ],
    howToUseEn: [
      'Select the gold karat (24K, 21K, or 18K).',
      'Enter total piece weight in grams.',
      'Input the jeweler’s making fee per gram.',
      'Review the itemized raw metal, making fee, VAT, and grand total breakdown.'
    ],
    notesAr: [
      'تطبق ضريبة القيمة المضافة (14%) على تكلفة المصنعية والدمغة فقط وليس على سعر الذهب الخام.',
      'عيار 18 تكون مصنعيته أعلى عادةً من عيار 21 لطبيعة التصميم المعقدة.',
      'تأكد دائماً من طلب فاتورة ضريبية رسمية مدون بها وزن واسم العيار وقيمة الدمغة.'
    ],
    notesEn: [
      '14% VAT applies strictly to making and assay fees—not to the raw gold value.',
      '18K jewelry typically carries higher making fees than 21K due to finer design work.',
      'Always request an itemized official receipt showing karat, net weight, and assay stamp.'
    ],
    practicalExampleAr: 'عند شراء قطعة ذهب عيار 21 بوزن 10 جرام ومصنعية 100 ج.م/جم: يُجمع السعر الخام الحي × 10 + المصنعية (1,000 ج.م) + ضريبة 14% على المصنعية (140 ج.م).',
    practicalExampleEn: 'For 10g of 21K gold with a 100 EGP/g making fee: add live raw value (10 × spot) + 1,000 EGP making fee + 140 EGP VAT (14% of making fee).'
  },
  {
    id: 'gold-selling',
    slug: 'gold-selling',
    titleAr: 'حاسبة بيع وشراء الذهب (المستعمل والكسر)',
    titleEn: 'Buy & Sell Gold Calculator (Scrap & Resale)',
    descriptionAr: 'احسب المبلغ النقدي الفعلي عند بيع ذهبك المستعمل أو قارن فوراً بين تكلفة الشراء وصافي قيمة البيع وفارق السعر بالصاغة.',
    descriptionEn: 'Calculate exact cash value when reselling used or scrap gold and compare live buy-vs-sell spread before visiting a dealer.',
    category: 'gold',
    categoryLabelAr: 'أدوات الذهب والمعادن',
    categoryLabelEn: 'Gold & Metals Tools',
    icon: Banknote,
    badge: 'كاش مباشر',
    keywords: ['حاسبة بيع وشراء الذهب', 'بيع الذهب', 'ذهب مستعمل', 'كسر الذهب', 'إعادة بيع', 'بيع الصاغة', 'سعر الشراء', 'عيار 21', 'عيار 18'],
    usageCountAr: '36.5 ألف استخدام',
    illustrationHint: 'حساب القيمة النقدية للذهب المستعمل ومقارنة البيع والشراء بالصاغة',
    explanationAr: 'عند إعادة بيع المشغولات الذهبية المستعملة للتاجر، يتم الاعتماد على «سعر الشراء» للجرام الخام الحقيقي بدون احتساب المصنعية المدفوعة سابقاً. كما تتيح الأداة مقارنة تكلفة الشراء مقابل قيمة إعادة البيع الفورية لمعرفة الفارق الحقيقي.',
    explanationEn: 'When reselling used gold jewelry, dealers price strictly by live raw buyback rate with no recovery of prior making fees. You can also compare buy cost vs. instant resale value.',
    howToUseAr: [
      'اختر عيار الذهب (عيار 24، 21، أو 18).',
      'أدخل الوزن الصافي بالجرامات بعد استبعاد وزن الفصوص غير الذهبية.',
      'قارن فوراً بين صافي مبلغ البيع الكاش وسعر الشراء الحالي لنفس الوزن.'
    ],
    howToUseEn: [
      'Select your gold karat (24K, 21K, or 18K).',
      'Enter net gold weight in grams (excluding non-gold stones).',
      'Compare instant cash resale proceeds against live purchase price for the same weight.'
    ],
    notesAr: [
      'تأكد أن الصائغ يزن الذهب على ميزان حساس معتمد.',
      'في حالة وجود فصوص غير ذهبية ولا تُرد عند البيع، يجب خصم وزنها أولاً.',
      'السبائك والجنيهات الذهبية المعتمدة يُطبق عليها نظام الكاش باك عكس المشغولات.'
    ],
    notesEn: [
      'Always confirm weight on a certified precision jeweler scale.',
      'Deduct non-gold stone weight unless stones are explicitly bought back.',
      'Sealed certified bullion bars and coins may qualify for partial making-fee cashback.'
    ],
    practicalExampleAr: 'عند امتلاك 15 جرام ذهب عيار 21، تضرب الحاسبة الوزن الصافي في سعر الشراء اللحظي للخام لتعطيك المبلغ الكاش المستحق ومقارنته بسعر الشراء الجديد.',
    practicalExampleEn: 'For 15g of 21K gold, the calculator multiplies net weight by live raw buyback price to show expected cash proceeds alongside current buy parity.'
  },
  {
    id: 'bullion-cost',
    slug: 'bullion-cost',
    titleAr: 'حاسبة تكلفة السبائك المعتمدة',
    titleEn: 'Bullion & Ingot Cost Calculator',
    descriptionAr: 'احسب التكلفة الدقيقة لشراء سبائك الذهب عيار 24 المعتمدة (BTC، سام، ملاك وبشرى) مع حساب الكاش باك المسترد عند الإعادة.',
    category: 'gold',
    categoryLabelAr: 'أدوات الذهب والمعادن',
    icon: Layers,
    badge: 'استثمار',
    keywords: ['سبائك', 'سبيكة', 'BTC', 'كاش باك', 'استثمار الذهب', 'كاشباك', 'سبائك بي تي سي', 'عيار 24', 'شراء الذهب'],
    usageCountAr: '41.1 ألف استخدام',
    illustrationHint: 'حساب أوزان السبائك المعتمدة من 1 جرام إلى 1000 جرام مع عمولات الكاشباك المستردة',
    explanationAr: 'السبائك الذهبية تُصنع من الذهب الصافي عيار 24 (نقاء 999.9). تتميز بمصنعية منخفضة مقارنة بالمشغولات، وتمنحك الشركات المنتجة نسبة استرداد نقدية (Cashback) لكل جرام عند إعادة بيع السبيكة بغلافها الأملس الأصلي.',
    howToUseAr: [
      'حدد وزن السبيكة بالجرام (1، 2.5، 5، 10، 20، 31.1، 50، 100 جرام).',
      'أدخل مصنعية السبيكة لكل جرام وفقاً للشركة المصنعة.',
      'راجع إجمالي الشراء ومبلغ الكاش باك المسترد عند البيع.'
    ],
    notesAr: [
      'يجب الحفاظ على غلاف السبيكة مغلقاً ومشفراً برقم السريال لضمان استرداد الكاش باك كاملاً.',
      'كلما زاد وزن السبيكة، انخفضت تكلفة المصنعية لكل جرام بشكل ملحوظ.',
      'تعتبر السبائك أفضل وسيلة للادخار طويل الأجل لحفظ القيمة من التضخم.'
    ],
    practicalExampleAr: 'شراء سبيكة 10 جرام عيار 24 بسعر خام 4365 ج.م ومصنعية 65 ج.م/جم وكاشباك 28 ج.م/جم: التكلفة الكلية = 44,300 ج.م. عند إعادة البيع تسترد 280 ج.م كاش باك إضافة لسعر الذهب الخام.'
  },
  {
    id: 'gold-sovereign',
    slug: 'gold-sovereign',
    titleAr: 'حاسبة الجنيه الذهب والأنصاف والأرباع',
    titleEn: 'Gold Sovereign & Fractions Calculator',
    descriptionAr: 'حساب أسعار الجنيه الذهب (8 جرام عيار 21)، النصف جنيه (4 جرام)، والربع جنيه (2 جرام) بالأسعار الحية.',
    category: 'gold',
    categoryLabelAr: 'أدوات الذهب والمعادن',
    icon: ShoppingBag,
    badge: 'شائع جداً',
    keywords: ['جنيه ذهب', 'الجنيه الذهب', 'نصف جنيه ذهب', 'ربع جنيه ذهب', 'جورج', 'BTC', 'عيار 21', '8 جرام'],
    usageCountAr: '52.9 ألف استخدام',
    illustrationHint: 'حساب وزن الجنيه الذهب 8 جرام عيار 21 مع أجزائه ومصنعية الغلاف',
    explanationAr: 'الجنيه الذهب المصري والملك جورج يزن تماماً 8 جرامات من الذهب عيار 21. النصف جنيه يزن 4 جرامات، والربع جنيه يزن جرامين. يتميز الجنيه بسهولة تداوله وسرعة تسييله.',
    howToUseAr: [
      'اختر الفئة: جنيه كامل (8 جرام)، نصف جنيه (4 جرام)، أو ربع جنيه (2 جرام).',
      'أدخل عدد القطع المراد حسابها.',
      'استعرض القيمة الإجمالية للذهب والمصنعية والمبلغ المسترد.'
    ],
    notesAr: [
      'الجنيه الذهب المغلف من الشركات المعتمدة يتضمن كاش باك عند إعادة البيع.',
      'تأكد من أن عيار الجنيه 21 نقاء 875/1000.',
      'الجنيه الذهب القديم بلدي أو مغلف يُحتسب وزنه ونقاؤه بنفس المعيار.'
    ],
    practicalExampleAr: 'الجنيه الذهب (8 جرام عيار 21 بسعر خام 3820 ج.م) = 30,560 ج.م ذهب خام + مصنعية وتغليف حوالي 400 ج.م = 30,960 ج.م إجمالي الشراء المتوقع.'
  },
  {
    id: 'gold-investment-avg',
    slug: 'gold-investment-avg',
    titleAr: 'حاسبة متوسط سعر الشراء والاستثمار (DCA)',
    titleEn: 'Dollar-Cost Averaging & Portfolio Avg Calculator',
    descriptionAr: 'احسب المتوسط الحسابي الموزون لسعر الشراء عند شراء دفعات متكررة من الذهب على فترات زمنية مختلفة.',
    category: 'investment',
    categoryLabelAr: 'أدوات الاستثمار والتحوط',
    icon: PieChart,
    keywords: ['متوسط الشراء', 'DCA', 'متوسط الذهب', 'استثمار متكرر', 'محفظة الذهب', 'تجميع الذهب', 'متوسط التكلفة'],
    usageCountAr: '21.4 ألف استخدام',
    illustrationHint: 'حساب متوسط سعر الجرام لعدة عمليات شراء بأسعار وأوزان مختلفة',
    explanationAr: 'استراتيجية التجميع التدريجي (Dollar-Cost Averaging) تحميك من تقلبات القمم والقيعان عبر الشراء المنتظم. تقوم هذه الحاسبة بحساب متوسط تكلفة الجرام لجميع مشترياتك السابقة لتحديد نقطة التعادل والربحية.',
    howToUseAr: [
      'أدخل وزن وسعر الشراء في الصفقة الأولى.',
      'أدخل وزن وسعر الشراء في الصفقة الثانية والثالثة.',
      'احصل على إجمالي الوزن المقتنى، إجمالي المبلغ المستثمر، ومتوسط سعر الجرام الحقيقي.'
    ],
    notesAr: [
      'الشراء الدوري المنتظم يقلل تأثير التقلبات السعرية المفاجئة.',
      'عندما يهبط السعر، يمكنك خفض متوسط محفظتك عبر شراء كمية إضافية.',
      'تساعدك الحاسبة في معرفة السعر الأدنى الذي تحقق عنده أرباحاً عند إعادة البيع.'
    ],
    practicalExampleAr: 'شراء 10 جرام بسعر 3500 ج.م + شراء 10 جرام بسعر 4000 ج.م = إجمالي 20 جرام بتكلفة 75,000 ج.م. متوسط سعر الجرام لمحفظتك هو 3750 ج.م.'
  },
  {
    id: 'karat-comparison',
    slug: 'karat-comparison',
    titleAr: 'حاسبة مقارنة الأعيرة ونسبة النقاء',
    titleEn: 'Karat Purity & Price Comparison Calculator',
    descriptionAr: 'قارن الفروق السعرية ونسب النقاء الحقيقية بين عيار 24، عيار 22، عيار 21، عيار 18، وعيار 14 بنقرة واحدة.',
    category: 'gold',
    categoryLabelAr: 'أدوات الذهب والمعادن',
    icon: GitCompare,
    keywords: ['مقارنة الأعيرة', 'عيار 24', 'عيار 21', 'عيار 18', 'عيار 14', 'نقاء الذهب', 'جرام الذهب'],
    usageCountAr: '18.7 ألف استخدام',
    illustrationHint: 'جدول مقارنة حية بين الأسعار المباشرة لجميع الأعيرة ونسبة الذهب الصافي بكل عيار',
    explanationAr: 'يُقاس نقاء الذهب بنسبة 24 جزءاً. عيار 24 هو ذهب خالص 99.9%، عيار 21 يحتوي على 87.5% ذهب خالص و12.5% معادن أخرى للصلابة، بينما عيار 18 يحتوي على 75% ذهب خالص.',
    howToUseAr: [
      'أدخل الوزن الصافي بالجرامات.',
      'استعرض المقارنة المباشرة لقيمة هذا الوزن بمختلف الأعيرة بنفس اللحظة.'
    ],
    notesAr: [
      'عيار 24 هو الأنسب للسبائك والادخار الصافي.',
      'عيار 21 هو الأكثر انتشاراً في مصر والخليج العربي للمشغولات والجنيهات.',
      'عيار 18 يمتلك صلابة أعلى وأشكالاً فنية أدق في المجوهرات العالمية.'
    ],
    practicalExampleAr: '10 جرام ذهب عيار 24 تعادل قيمتها تماماً 11.42 جرام من عيار 21، أو 13.33 جرام من عيار 18 بناءً على كمية الذهب الخالص.'
  },
  {
    id: 'gold-zakat',
    slug: 'gold-zakat',
    titleAr: 'حاسبة زكاة الذهب والفضة والمال',
    titleEn: 'Gold & Assets Zakat Calculator',
    descriptionAr: 'حساب زكاة المال والذهب المقتنى وفقاً للنصاب الشرعي (85 جرام ذهب عيار 24) ونسبة 2.5% سنوياً.',
    category: 'zakat',
    categoryLabelAr: 'أدوات الزكاة الشرعية',
    icon: Award,
    badge: 'شرعي',
    keywords: ['زكاة', 'زكاة الذهب', 'نصاب الزكاة', '2.5%', 'حساب الزكاة', 'زكاة المال', 'زكاة الفضة', 'الشرع', 'عيار 21', 'عيار 24'],
    usageCountAr: '54.8 ألف استخدام',
    illustrationHint: 'حساب دقيق متوافق مع الضوابط الشرعية لحساب نصاب الذهب والنقدية',
    explanationAr: 'تجب الزكاة في الذهب والفضة والأموال السائلة إذا بلغت النصاب الشرعي (ما يعادل قيمة 85 جراماً من الذهب الخالص عيار 24) وحال عليها الحول الهجري (عام كامل). ومقدار الزكاة الواجب إخراجها هو ربع العشر (2.5%).',
    howToUseAr: [
      'أدخل وزن الذهب المقتنى للادخار بالجرام (عيار 24 أو عيار 21).',
      'أدخل إجمالي الأموال والمدخرات النقدية السائلة بالجنيه أو الدولار.',
      'تحدد الحاسبة فوراً ما إذا كان مالك قد بلغ النصاب وتدلك على مقدار الزكاة الواجبة.'
    ],
    notesAr: [
      'ذهب الزينة الملبوس للنساء المعتاد فيه خلاف بين العلماء، والأحوط إخراج زكاته إذا بلغ النصاب.',
      'يُحسب النصاب بسعر الذهب الخالص عيار 24 يوم إخراج الزكاة.',
      'يمكن إخراج زكاة الذهب نقداً بقيمته السوقية الحالية أو جرامات ذهب عينية.'
    ],
    practicalExampleAr: 'إذا كنت تملك 100 جرام ذهب عيار 24 وكان سعر الجرام 4365 ج.م: إجمالي القيمة = 436,500 ج.م (تجاوزت النصاب 85 جم). الزكاة الواجبة = 436,500 × 2.5% = 10,912.5 ج.م.'
  },
  {
    id: 'currency-converter',
    slug: 'currency-converter',
    titleAr: 'محول العملات والتحويلات الذكية (170+)',
    titleEn: 'Universal Currency & Gold Converter',
    descriptionAr: 'تحويل مباشر وفوري بين أكثر من 170 عملة رسمية عالمية (USD, EGP, SAR, AED, EUR) والذهب والفضة بأسعار الصرف الحية.',
    category: 'currencies',
    categoryLabelAr: 'أدوات العملات والصرف',
    icon: ArrowRightLeft,
    badge: 'أسعار حية 100%',
    keywords: ['تحويل عملات', 'تحويل العملات', 'صرف', 'دولار', 'جنيه', 'ريال', 'درهم', 'يورو', 'سعر الصرف', 'EGP', 'USD', 'SAR', 'EUR', 'GBP', 'TRY'],
    usageCountAr: '89.6 ألف استخدام',
    illustrationHint: 'تحويل العملات، الذهب إلى العملات، الفضة إلى العملات ومقارنة أسعار الصرف الحية',
    explanationAr: 'يوفر محول العملات العالمي تحويلاً لحظياً فائق الدقة بين كافة العملات الرسمية ISO 4217 بالربط مع أسعار البنوك والسوق. كما يتضمن أدوات التحويل الذكي بين جرامات وأونصات الذهب والفضة والعملات المحلية.',
    howToUseAr: [
      'اختر تبويب التحويل المطلوب (عملة لعملة، ذهب لعملات، فضة لعملات، أو مصفوفة مقارنة).',
      'أدخل المبلغ أو الوزن.',
      'استخدم محرك البحث أو زر العكس (Swap) للتبديل الفوري بين العملات.'
    ],
    notesAr: [
      'الأسعار مُحدثة تلقائياً بنسبة 100% بدون حاجة لإعادة تحميل الصفحة.',
      'تدعم الحاسبة كلاً من سعر الصرف الرسمي وسعر السوق الموازي EGP_BLACK للتجار.',
      'يمكنك بنقرة واحدة نسخ نتيجة التحويل أو مشاركتها مع العميل.'
    ],
    practicalExampleAr: 'تحويل 1000 دولار أمريكي (USD) يعطي حوالي 48,950 جنيه مصري (EGP) أو 3,750 ريال سعودي (SAR) بأسعار الصرف الحية.'
  },
  {
    id: 'profit-loss',
    slug: 'profit-loss',
    titleAr: 'حاسبة الربح والخسارة والتداول',
    titleEn: 'Trade Profit & Loss Calculator',
    descriptionAr: 'احسب صافي الأرباح أو الخسائر المتوقعة لصفقات الذهب، العملات، والأسهم بناءً على نقاط الدخول والخروج وحجم العقود.',
    category: 'trading',
    categoryLabelAr: 'أدوات التداول والمخاطرة',
    icon: TrendingUp,
    badge: 'مباشر',
    keywords: ['ربح', 'خسارة', 'Profit', 'صفقة', 'تداول', 'عقود', 'نقاط', 'PnL', 'تداول الذهب'],
    usageCountAr: '28.3 ألف استخدام',
    illustrationHint: 'محاكاة دقيقة لأرباح أو خسائر العقود الآجلة والفورية بالبورصة العالمية',
    explanationAr: 'تساعدك هذه الحاسبة في تحديد النتيجة المالية بالدولار لصفقتك قبل تنفيذها أو بعد إغلاقها عبر حساب الفارق السري بين نقطة الدخول والخروج مضروباً في حجم العقد (Lot Size).',
    howToUseAr: [
      'حدد نوع الصفقة: شراء (BUY) أو بيع (SELL).',
      'أدخل سعر الدخول وسعر الخروج التقديري.',
      'حدد حجم العقد باللوت (مثلاً 0.10 Lot).'
    ],
    notesAr: [
      'عقد الذهب القياسي (1.00 Lot) يعادل 100 أونصة ذهب.',
      'كل 1 دولار تحرك في سعر أونصة الذهب يساوي 100$ أرباح/خسائر للعقد القياسي الكامل.',
      'احرص دائماً على تطبيق إدارة مخاطر محكمة قبل خوض التداول.'
    ],
    practicalExampleAr: 'شراء 0.10 لوت ذهب عند 2730$ وإغلاق الصفقة عند 2745$ (صعود 15 دولار): الربح الفعلي = 15 × (0.10 × 100) = +150 دولار أمريكي.'
  },
  {
    id: 'lot-size',
    slug: 'lot-size',
    titleAr: 'حاسبة حجم اللوت واللواط (Lot Size)',
    titleEn: 'Position & Lot Size Calculator',
    descriptionAr: 'احسب حجم العقود (Lot Size) المناسب لرأس مالك بناءً على نسبة المخاطرة المئوية وعدد نقاط وقف الخسارة SL.',
    category: 'trading',
    categoryLabelAr: 'أدوات التداول والمخاطرة',
    icon: Percent,
    badge: 'إدارة مخاطر',
    keywords: ['لوت', 'Lot Size', 'إدارة مخاطر', 'Risk', 'إيقاف الخسارة', 'SL', 'عقد قياسي', 'ميكرو لوت'],
    usageCountAr: '39.2 ألف استخدام',
    illustrationHint: 'تحديد الحجم الآمن للعقد بحسب نسبة المخاطرة المئوية لعدم المرجنة',
    explanationAr: 'أهم أداة لحماية محفظة التداول من النداء على الهامش (Margin Call). تحسب لك بالضبط اللوت الذي يجب أن تفتح به الصفقة بحيث لا تتجاوز خسارتك نسبة محددة (مثل 1% أو 2%) إذا ضربت الصفقة أمر وقف الخسارة.',
    howToUseAr: [
      'أدخل إجمالي رصيد محفظتك بالدولار.',
      'حدد نسبة المخاطرة المئوية المسموح بها في الصفقة الواحدة (مثلاً 2%).',
      'أدخل مسافة أمر وقف الخسارة (SL) بالنقاط Pips.'
    ],
    notesAr: [
      'لا تخاطر بأكثر من 1% إلى 2% من رأس مالك في صفقة واحدة.',
      'الالتزام بحجم اللوت المحسوب يضمن بقاء حسابك حياً واستمراريته في السوق.',
      'تتغير قيمة البيب باختلاف الزوج أو المعدن المداول.'
    ],
    practicalExampleAr: 'حساب بقيمة 5000$ بمخاطرة 2% ($100) وأمر وقف خسارة 50 نقطة في الذهب: اللوت الآمن الموصى بفتحه هو 0.20 Lot.'
  },
  {
    id: 'capital-risk',
    slug: 'capital-risk',
    titleAr: 'حاسبة إدارة رأس المال وتأمين المحفظة',
    titleEn: 'Capital Risk Management Calculator',
    descriptionAr: 'حدد أقصى حجم هبوط مسموح (Drawdown) وتوزع المخاطر لحماية محفظتك من الانعكاسات الحادة.',
    category: 'trading',
    categoryLabelAr: 'أدوات التداول والمخاطرة',
    icon: ShieldCheck,
    keywords: ['رأس المال', 'Risk', 'تأمين المحفظة', 'Drawdown', 'مخاطرة', 'حماية', 'إدارة مالية'],
    usageCountAr: '19.8 ألف استخدام',
    illustrationHint: 'رسم مستويات الأمان والتحذير عند اقتراب المحفظة من هبوط التراجع',
    explanationAr: 'تحسب هذه الأداة حد التراجع الأقصى المسموح به (Maximum Drawdown) والرصيد الحراني المطلوب إبقاؤه في الحساب لمنع الخسائر الممتدة وضمان استقرار المحفظة المالية.',
    howToUseAr: [
      'أدخل حجم رأس المال الحالي.',
      'حدد نسبة التراجع الأقصى المسموح بها (Drawdown Limit %).',
      'استعرض خط الدفاع المالي ومستوى إيقاف التداول الإجباري.'
    ],
    notesAr: [
      'إذا بلغت محفظتك مستوى الهبوط الأقصى، توقف فوراً عن التداول وأعد مراجعة استراتيجيتك.',
      'حافظ دائماً على هامش متاح لا يقل عن 70% من القيمة الكلية للحساب.',
      'تساعدك الأداة في توزيع صفقاتك على عدة أصول دون تركيز Risk متضخم في أصل واحد.'
    ],
    practicalExampleAr: 'رأس مال 10,000$ بنسبة تراجع أقصى 15%: الحد الأقصى للخسارة هو 1,500$، ومستوى حماية الحساب الواجب عدم كسره هو 8,500$.'
  },
  {
    id: 'pip-value',
    slug: 'pip-value',
    titleAr: 'حاسبة قيمة النقطة (Pip Value)',
    titleEn: 'Pip Value Calculator',
    descriptionAr: 'احسب القيمة المادية بالدولار والعملات الأخرى لكل نقطة تحرك في صفقات الذهب XAUUSD والفوركس.',
    category: 'trading',
    categoryLabelAr: 'أدوات التداول والمخاطرة',
    icon: Activity,
    keywords: ['نقطة', 'Pip', 'قيمة النقطة', 'نقطة الذهب', 'حساب Pip', 'بيبس'],
    usageCountAr: '22.5 ألف استخدام',
    illustrationHint: 'حساب القيمة المالية الدقيقة لكل بيب بناءً على نوع الزوج واللوت',
    explanationAr: 'تحسب قيمة النقطة الواحدة (Pip Value) القيمة المادية بالدولار التي يربحها أو يخسرها التداول عند تحرك السعر بمقدار نقطة واحدة، مما يساعدك في قياس حساسيات عقودك المالية.',
    howToUseAr: [
      'اختر الأصل المالي (الذهب XAU/USD، اليورو EUR/USD، الباوند GBP/USD).',
      'أدخل حجم العقد باللوت القياسي (Standard Lots).',
      'احصل فوراً على قيمة النقطة بالدولار الأمريكي.'
    ],
    notesAr: [
      'في الذهب (XAUUSD)، تحرك السعر بمقدار $0.10 يُعتبر 1 Pip.',
      'في أزواج العملات المباشرة مثل EURUSD، تحرك الرقم الرابع بعد الفاصلة العشري يُعتبر 1 Pip.',
      'تزيد قيمة النقطة طردياً مع زيادة حجم اللوت.'
    ],
    practicalExampleAr: 'في عقد 1.00 Lot قياسي في الذهب: تحرك السعر بمقدار 1.00$ يعادل 10 Pips بقيمة $100، أي أن قيمة الـ Pip الواحدة تساوي $10.'
  },
  {
    id: 'gold-silver-ratio',
    slug: 'gold-silver-ratio',
    titleAr: 'حاسبة ومحلل نسبة الذهب إلى الفضة (XAU/XAG)',
    titleEn: 'Gold-to-Silver Ratio & Mean Analyzer',
    descriptionAr: 'قياس نسبة سعر أونصة الذهب إلى الفضة تاريخياً ولحظياً لتحديد التقييم النسبي بين المعدنين.',
    category: 'investment',
    categoryLabelAr: 'أدوات الاستثمار والتحوط',
    icon: Scale,
    badge: 'تحليل تاريخي',
    keywords: ['نسبة الذهب والفضة', 'gold silver ratio', 'XAU/XAG', 'فضة', 'تحوط'],
    usageCountAr: '18.6 ألف استخدام',
    illustrationHint: 'مقارنة النسبة اللحظية XAU/XAG مع المتوسط التاريخي عبر البيانات الحقيقية',
    explanationAr: 'تقيس نسبة الذهب إلى الفضة (Gold-to-Silver Ratio) عدد أونصات الفضة المطلوبة لشراء أونصة ذهب واحدة بناءً على الأسعار الفورية والتاريخية المسجلة.',
    howToUseAr: [
      'اختر الإطار الزمني التاريخي للمقارنة (شهر، 6 أشهر، سنة).',
      'أدخل عدد أونصات أو جرامات الذهب لمعرفة مكافئها من الفضة بالسعر الحي.',
    ],
    notesAr: [
      'ترتفع النسبة عندما يتفوق أداء الذهب أو تتراجع الفضة صناعياً.',
      'تعتمد الأداة على السلاسل السعرية الحقيقية من /api/markets/history.',
    ],
    practicalExampleAr: 'إذا كان سعر أونصة الذهب 2740$ والفضة 31.5$ فإن النسبة تساوي 86.98 أونصة فضة لكل أونصة ذهب.'
  },
  {
    id: 'savings-goal',
    slug: 'savings-goal',
    titleAr: 'حاسبة خطة الادخار المستهدفة بالذهب',
    titleEn: 'Gold Savings Goal Planner',
    descriptionAr: 'خطط لهدفك الادخاري بالجرامات أو الجنيهات الذهبية واعرف التكلفة الشهرية المطلوبة بالأسعار الحية.',
    category: 'investment',
    categoryLabelAr: 'أدوات الاستثمار والتحوط',
    icon: Layers,
    keywords: ['ادخار الذهب', 'خطة ادخار', 'هدف ذهب', 'شراء شهري'],
    usageCountAr: '21.1 ألف استخدام',
    illustrationHint: 'تحويل الميزانية الشهرية إلى أهداف وزنية محددة من الذهب الخالص',
    explanationAr: 'تساعدك الحاسبة على تقدير عدد الأشهر والميزانية الشهرية المطلوبة لبلوغ وزن مستهدف من السبائك أو الجنيهات الذهبية وفق السعر اللحظي.',
    howToUseAr: [
      'حدد وزن الذهب المستهدف بالجرام.',
      'أدخل قيمة الادخار الشهري المخططة.',
    ],
    notesAr: [
      'المدد الزمنية تقديرية على أساس السعر الحالي وتختلف بتحرك السوق.',
    ],
    practicalExampleAr: 'ادخار 10,000 ج.م شهرياً لشراء 20 جرام ذهب عيار 24 يوضح التكلفة والمدة التقديرية.'
  },
  {
    id: 'inflation-rate',
    slug: 'inflation-rate',
    titleAr: 'حاسبة التضخم والقوة الشرائية',
    titleEn: 'Inflation & Purchasing Power Calculator',
    descriptionAr: 'احسب تآكل القوة الشرائية لمدخراتك بفعل معدلات التضخم السنوية ومقدار ما تحتاجه للتحوط بالذهب.',
    category: 'investment',
    categoryLabelAr: 'أدوات الاستثمار والتحوط',
    icon: Flame,
    keywords: ['تضخم', 'قوة شرائية', 'ادخار', 'تآكل العملة', 'تحوط', 'أسعار الاستهلاك', 'Inflation'],
    usageCountAr: '27.4 ألف استخدام',
    illustrationHint: 'قياس انخفاض قيمة القوة الشرائية وتكلفة التحوط في الذهب بمرور السنوات',
    explanationAr: 'التضخم هو الخطر الخفي الذي يلتهم القوة الشرائية للمدخرات النقدية الورقية. تحسب هذه الأداة الق القيمة الفعلية المتبقية لمدخراتك بعد مرور عدد من السنوات تحت تأثير نسبة التضخم المحددة.',
    howToUseAr: [
      'أدخل مبلغ المدخرات النقدي الحالي.',
      'حدد معدل التضخم السنوي المتوقع (%).',
      'حدد عدد السنوات المستقبلية.'
    ],
    notesAr: [
      'الذهب يمتلك تاريخياً قدرة فائقة على حفظ القوة الشرائية على المدى الطويل.',
      'ترك الأموال النقدية مركونة دون استثمار يسبب خسارة سالبة القيمة الحقيقية سنوياً.',
      'تساعدك الحاسبة في اتخاذ قرار التحوط بالذهب أو الأصول العينية الحقيقية.'
    ],
    practicalExampleAr: 'مبلغ 100,000 ج.م نقدية بعد 3 سنوات بمعدل تضخم 25% سنوياً ستصبح قوته الشرائية الفعالة تعادل فقط حوالي 51,200 ج.م بأسعار اليوم.'
  }
];
