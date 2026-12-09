/**
 * GoldPulse Live — Global Arabic SEO & GEO Keyword Architecture
 * Covers all 22 Arab League markets across all 15 precious-metals search intent clusters.
 *
 * STRICT DATA INTEGRITY POLICY:
 * - Zero fabricated monthly search volumes, synthetic Keyword Difficulty (KD) numbers, or invented competitor rankings.
 * - Priority tiers (P0 / P1 / P2) and cannibalization controls are derived strictly from verified market liquidity,
 *   local currency/karat/coin standards, and canonical URL intent separation on https://goldpulselive.com.
 */

export type KeywordSearchIntent =
  | 'Informational'
  | 'Commercial'
  | 'Transactional / Utility'
  | 'Navigational';

export type KeywordPageStatus =
  | 'Existing'
  | 'Existing — Upgraded'
  | 'New Country Page'
  | 'Editorial Target';

export type CannibalizationRiskLevel =
  | 'None — Unique Canonical Intent'
  | 'Low — Differentiated by Karat/Unit'
  | 'Managed — Canonicalized to Hub';

export type KeywordPriorityTier = 'P0' | 'P1' | 'P2';

export interface ArabicKeywordMapEntry {
  id: string;
  keyword: string;
  country: string;
  countrySlug: string;
  currencyCode: string;
  clusterId: string;
  clusterNameAr: string;
  searchIntent: KeywordSearchIntent;
  targetUrl: string;
  pageType: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  relatedQuestions: string[];
  existingOrNewPage: KeywordPageStatus;
  cannibalizationRisk: CannibalizationRiskLevel;
  priority: KeywordPriorityTier;
}

export interface ArabMarketSeoProfile {
  slug: string;
  nameAr: string;
  nameEn: string;
  demonymAr: string;
  currencyCode: string;
  currencyAr: string;
  dominantKarats: string[];
  localCoinLabelAr: string;
  localCoinSecondaryAr: string;
  tier: KeywordPriorityTier;
  isNewCountryPage?: boolean;
}

export const ARAB_MARKET_SEO_PROFILES: ArabMarketSeoProfile[] = [
  {
    slug: 'egypt',
    nameAr: 'مصر',
    nameEn: 'Egypt',
    demonymAr: 'المصري',
    currencyCode: 'EGP',
    currencyAr: 'الجنيه المصري',
    dominantKarats: ['21', '24', '18', '14'],
    localCoinLabelAr: 'سعر الجنيه الذهب اليوم في مصر (8 جرام عيار 21)',
    localCoinSecondaryAr: 'نصف جنيه ذهب 4 جرام وربع جنيه ذهب 2 جرام BTC',
    tier: 'P0',
  },
  {
    slug: 'saudi-arabia',
    nameAr: 'السعودية',
    nameEn: 'Saudi Arabia',
    demonymAr: 'السعودي',
    currencyCode: 'SAR',
    currencyAr: 'الريال السعودي',
    dominantKarats: ['21', '24', '22', '18'],
    localCoinLabelAr: 'سعر الجنيه الذهب السعودي اليوم (8 جرام عيار 21)',
    localCoinSecondaryAr: 'سبائك الذهب في السعودية المعفاة من ضريبة 15%',
    tier: 'P0',
  },
  {
    slug: 'uae',
    nameAr: 'الإمارات',
    nameEn: 'UAE',
    demonymAr: 'الإماراتي',
    currencyCode: 'AED',
    currencyAr: 'الدرهم الإماراتي',
    dominantKarats: ['22', '24', '21', '18'],
    localCoinLabelAr: 'سعر الجنيه الذهب والسبائك في دبي والإمارات',
    localCoinSecondaryAr: 'عيار 22 في سوق الذهب بديرة دبي بالدرهم',
    tier: 'P0',
  },
  {
    slug: 'kuwait',
    nameAr: 'الكويت',
    nameEn: 'Kuwait',
    demonymAr: 'الكويتي',
    currencyCode: 'KWD',
    currencyAr: 'الدينار الكويتي',
    dominantKarats: ['21', '22', '24', '18'],
    localCoinLabelAr: 'سعر الجنيه الذهب والليرة في الكويت بالدينار',
    localCoinSecondaryAr: 'تسعير وزارة التجارة الكويتية للذهب المدموغ',
    tier: 'P0',
  },
  {
    slug: 'qatar',
    nameAr: 'قطر',
    nameEn: 'Qatar',
    demonymAr: 'القطري',
    currencyCode: 'QAR',
    currencyAr: 'الريال القطري',
    dominantKarats: ['22', '21', '24', '18'],
    localCoinLabelAr: 'سعر الجنيه الذهب والسبائك في قطر بالريال',
    localCoinSecondaryAr: 'أسعار الذهب في سوق واقف والدوحة',
    tier: 'P0',
  },
  {
    slug: 'bahrain',
    nameAr: 'البحرين',
    nameEn: 'Bahrain',
    demonymAr: 'البحريني',
    currencyCode: 'BHD',
    currencyAr: 'الدينار البحريني',
    dominantKarats: ['21', '22', '24', '18'],
    localCoinLabelAr: 'سعر الجنيه الذهب البحريني والسبائك بالدينار',
    localCoinSecondaryAr: 'ذهب عيار 21 وعيار 22 بدمغة البحرين الرسمية',
    tier: 'P1',
  },
  {
    slug: 'oman',
    nameAr: 'سلطنة عُمان',
    nameEn: 'Oman',
    demonymAr: 'العُماني',
    currencyCode: 'OMR',
    currencyAr: 'الريال العُماني',
    dominantKarats: ['21', '22', '24', '18'],
    localCoinLabelAr: 'سعر الجنيه الذهب والسبائك في سلطنة عُمان بالريال',
    localCoinSecondaryAr: 'أسعار الذهب في سوق مطرح ومسقط',
    tier: 'P1',
  },
  {
    slug: 'jordan',
    nameAr: 'الأردن',
    nameEn: 'Jordan',
    demonymAr: 'الأردني',
    currencyCode: 'JOD',
    currencyAr: 'الدينار الأردني',
    dominantKarats: ['21', '24', '18', '14'],
    localCoinLabelAr: 'سعر الليرة الرشادي (7 جرام) والليرة الإنجليزي (8 جرام) في الأردن',
    localCoinSecondaryAr: 'التسعيرة اليومية لنقابة أصحاب محلات الحلي والمجوهرات الأردنية',
    tier: 'P0',
  },
  {
    slug: 'iraq',
    nameAr: 'العراق',
    nameEn: 'Iraq',
    demonymAr: 'العراقي',
    currencyCode: 'IQD',
    currencyAr: 'الدينار العراقي',
    dominantKarats: ['21', '24', '18'],
    localCoinLabelAr: 'سعر مثقال الذهب اليوم في العراق عيار 21 (5 جرام)',
    localCoinSecondaryAr: 'الذهب الخليجي والعراقي والتركي في بغداد وأربيل',
    tier: 'P0',
  },
  {
    slug: 'lebanon',
    nameAr: 'لبنان',
    nameEn: 'Lebanon',
    demonymAr: 'اللبناني',
    currencyCode: 'LBP',
    currencyAr: 'الليرة اللبنانية والدولار',
    dominantKarats: ['21', '24', '18'],
    localCoinLabelAr: 'سعر الليرة الإنجليزي والرشادي وأونصة الذهب في لبنان بالدولار',
    localCoinSecondaryAr: 'أسعار الذهب في برج حمود وبيروت بالدولار والليرة',
    tier: 'P1',
  },
  {
    slug: 'palestine',
    nameAr: 'فلسطين',
    nameEn: 'Palestine',
    demonymAr: 'الفلسطيني',
    currencyCode: 'ILS',
    currencyAr: 'الشيكل والدينار الأردني',
    dominantKarats: ['21', '24', '18'],
    localCoinLabelAr: 'سعر الليرة الذهبية الرشادي والإنجليزي في فلسطين بالدينار والشيكل',
    localCoinSecondaryAr: 'أسعار الذهب في القدس ورام الله ونابلس والخليل وغزة',
    tier: 'P1',
  },
  {
    slug: 'syria',
    nameAr: 'سوريا',
    nameEn: 'Syria',
    demonymAr: 'السوري',
    currencyCode: 'SYP',
    currencyAr: 'الليرة السورية',
    dominantKarats: ['21', '18', '24'],
    localCoinLabelAr: 'سعر الليرة الذهبية السورية والأونصة الذهبية اليوم',
    localCoinSecondaryAr: 'تسعيرة جمعية الصاغة في دمشق وحلب لعيار 21',
    tier: 'P1',
  },
  {
    slug: 'yemen',
    nameAr: 'اليمن',
    nameEn: 'Yemen',
    demonymAr: 'اليمني',
    currencyCode: 'YER',
    currencyAr: 'الريال اليمني',
    dominantKarats: ['21', '24', '18'],
    localCoinLabelAr: 'سعر الجنيه الذهب اليوم في اليمن (صنعاء وعدن)',
    localCoinSecondaryAr: 'فارق سعر جرام الذهب عيار 21 بين صنعاء وعدن',
    tier: 'P1',
  },
  {
    slug: 'libya',
    nameAr: 'ليبيا',
    nameEn: 'Libya',
    demonymAr: 'الليبي',
    currencyCode: 'LYD',
    currencyAr: 'الدينار الليبي',
    dominantKarats: ['21', '18', '24'],
    localCoinLabelAr: 'سعر الليرة والجنيه الذهب والكسر عيار 21 في ليبيا',
    localCoinSecondaryAr: 'سوق المشير بطرابلس وبنغازي للذهب المستعمل والجديد',
    tier: 'P1',
  },
  {
    slug: 'tunisia',
    nameAr: 'تونس',
    nameEn: 'Tunisia',
    demonymAr: 'التونسي',
    currencyCode: 'TND',
    currencyAr: 'الدينار التونسي',
    dominantKarats: ['18', '24', '21'],
    localCoinLabelAr: 'سعر جرام الذهب عيار 18 المطبوع (750) والسبائك في تونس',
    localCoinSecondaryAr: 'سوق البركة بتونس العاصمة وطابع الضمان الرسمي',
    tier: 'P1',
  },
  {
    slug: 'algeria',
    nameAr: 'الجزائر',
    nameEn: 'Algeria',
    demonymAr: 'الجزائري',
    currencyCode: 'DZD',
    currencyAr: 'الدينار الجزائري',
    dominantKarats: ['18', '24', '21'],
    localCoinLabelAr: 'سعر غرام الذهب عيار 18 المحلي والمستورد واللويز في الجزائر',
    localCoinSecondaryAr: 'الفرق بين السعر البنكي وسوق السكوار للذهب الكسر',
    tier: 'P0',
  },
  {
    slug: 'morocco',
    nameAr: 'المغرب',
    nameEn: 'Morocco',
    demonymAr: 'المغربي',
    currencyCode: 'MAD',
    currencyAr: 'الدرهم المغربي',
    dominantKarats: ['18', '24', '21'],
    localCoinLabelAr: 'سعر غرام الذهب عيار 18 (دمغة رأس الكبش 750) واللويز في المغرب',
    localCoinSecondaryAr: 'أسعار الذهب بالدار البيضاء والرباط وفاس بالدرهم',
    tier: 'P0',
  },
  {
    slug: 'sudan',
    nameAr: 'السودان',
    nameEn: 'Sudan',
    demonymAr: 'السوداني',
    currencyCode: 'SDG',
    currencyAr: 'الجنيه السوداني',
    dominantKarats: ['21', '24', '18'],
    localCoinLabelAr: 'سعر جرام الذهب عيار 21 والذهب الخام في السودان',
    localCoinSecondaryAr: 'تسعير الذهب الخام والمشغول بالجنيه السوداني والدولار',
    tier: 'P1',
  },
  {
    slug: 'mauritania',
    nameAr: 'موريتانيا',
    nameEn: 'Mauritania',
    demonymAr: 'الموريتاني',
    currencyCode: 'MRU',
    currencyAr: 'الأوقية الموريتانية',
    dominantKarats: ['21', '18', '24'],
    localCoinLabelAr: 'سعر غرام الذهب عيار 21 و18 بالأوقية الموريتانية في نواكشوط',
    localCoinSecondaryAr: 'سوق الذهب المركزي في نواكشوط ونواذيبو',
    tier: 'P2',
  },
  {
    slug: 'somalia',
    nameAr: 'الصومال',
    nameEn: 'Somalia',
    demonymAr: 'الصومالي',
    currencyCode: 'SOS',
    currencyAr: 'الشلن الصومالي والدولار',
    dominantKarats: ['21', '22', '24'],
    localCoinLabelAr: 'سعر جرام الذهب عيار 21 و22 في مقديشو والصومال',
    localCoinSecondaryAr: 'سوق بكارة في مقديشو والتسعير بالدولار والشلن الصومالي',
    tier: 'P2',
  },
  {
    slug: 'djibouti',
    nameAr: 'جيبوتي',
    nameEn: 'Djibouti',
    demonymAr: 'الجيبوتي',
    currencyCode: 'DJF',
    currencyAr: 'الفرنك الجيبوتي',
    dominantKarats: ['21', '22', '24', '18'],
    localCoinLabelAr: 'سعر جرام الذهب عيار 21 و24 في جيبوتي بالفرنك الجيبوتي',
    localCoinSecondaryAr: 'ارتباط الفرنك الجيبوتي بالدولار الأمريكي (177.72 DJF/USD)',
    tier: 'P2',
    isNewCountryPage: true,
  },
  {
    slug: 'comoros',
    nameAr: 'جزر القمر',
    nameEn: 'Comoros',
    demonymAr: 'القمري',
    currencyCode: 'KMF',
    currencyAr: 'الفرنك القمري',
    dominantKarats: ['18', '21', '24'],
    localCoinLabelAr: 'سعر جرام الذهب عيار 18 و21 في جزر القمر بالفرنك القمري',
    localCoinSecondaryAr: 'ارتباط الفرنك القمري باليورو (491.97 KMF/EUR) في موروني',
    tier: 'P2',
    isNewCountryPage: true,
  },
];

export const ARABIC_SEO_CLUSTERS_15: Array<{
  id: string;
  nameAr: string;
  nameEn: string;
  defaultIntent: KeywordSearchIntent;
  canonicalHubUrl: string;
}> = [
  { id: 'cluster-01-live-prices', nameAr: 'أسعار الذهب اليوم', nameEn: 'Live Gold Prices Today', defaultIntent: 'Navigational', canonicalHubUrl: '/gold-prices' },
  { id: 'cluster-02-karat-gram', nameAr: 'سعر جرام الذهب حسب العيار', nameEn: 'Gold Gram Price by Karat', defaultIntent: 'Informational', canonicalHubUrl: '/gold-gram-price' },
  { id: 'cluster-03-pound-lira', nameAr: 'سعر الجنيه والليرة الذهبية', nameEn: 'Gold Pound, Sovereign Lira & Mithqal', defaultIntent: 'Commercial', canonicalHubUrl: '/gold-pound-price' },
  { id: 'cluster-04-bullion-bars', nameAr: 'أسعار سبائك الذهب وأوزانها', nameEn: 'Gold Bullion Bars & Weights (1g–1kg)', defaultIntent: 'Commercial', canonicalHubUrl: '/bullion' },
  { id: 'cluster-05-used-scrap-gold', nameAr: 'الذهب المستعمل', nameEn: 'Used & Scrap Gold (Kasr)', defaultIntent: 'Commercial', canonicalHubUrl: '/al-sagha/used-gold' },
  { id: 'cluster-06-making-tax-stamp', nameAr: 'المصنعية والضريبة والدمغة', nameEn: 'Workmanship, VAT & Hallmarking', defaultIntent: 'Informational', canonicalHubUrl: '/tools/gold-making-fee' },
  { id: 'cluster-07-buy-sell-spread', nameAr: 'سعر الشراء والبيع', nameEn: 'Dealer Buy vs Sell Spread', defaultIntent: 'Commercial', canonicalHubUrl: '/how-gold-price-is-calculated' },
  { id: 'cluster-08-global-ounce', nameAr: 'سعر الأونصة العالمية', nameEn: 'Global Gold Troy Ounce Price', defaultIntent: 'Informational', canonicalHubUrl: '/gold-ounce-price' },
  { id: 'cluster-09-xau-usd', nameAr: 'XAU/USD', nameEn: 'XAU/USD Live Spot & Index', defaultIntent: 'Transactional / Utility', canonicalHubUrl: '/prices/gold-spot' },
  { id: 'cluster-10-forecast-ta', nameAr: 'توقعات الذهب والتحليل الفني', nameEn: 'Gold Forecast & Technical Analysis', defaultIntent: 'Informational', canonicalHubUrl: '/technical-analysis' },
  { id: 'cluster-11-news-macro', nameAr: 'أخبار الذهب وتأثير الاقتصاد', nameEn: 'Gold News & Central Bank Macro Impact', defaultIntent: 'Informational', canonicalHubUrl: '/news' },
  { id: 'cluster-12-country-compare', nameAr: 'مقارنة أسعار الذهب بين الدول', nameEn: 'Cross-Country Gold Price Comparison', defaultIntent: 'Commercial', canonicalHubUrl: '/gold-prices/compare' },
  { id: 'cluster-13-calculators-zakat', nameAr: 'حاسبات الذهب والزكاة والمصنعية', nameEn: 'Gold, Making-Fee & Zakat Calculators', defaultIntent: 'Transactional / Utility', canonicalHubUrl: '/tools' },
  { id: 'cluster-14-investment-saving', nameAr: 'الاستثمار والادخار في الذهب', nameEn: 'Gold Investment & Long-Term Saving', defaultIntent: 'Informational', canonicalHubUrl: '/raw-gold-vs-jewelry' },
  { id: 'cluster-15-silver-metals', nameAr: 'الفضة والمعادن الثمينة', nameEn: 'Silver & Precious Metals (999 / 925)', defaultIntent: 'Informational', canonicalHubUrl: '/silver-prices' },
];

export function buildVerifiedArabicKeywordMap(): ArabicKeywordMapEntry[] {
  const entries: ArabicKeywordMapEntry[] = [];
  let seq = 1;
  const nextId = () => `ar_kw_${String(seq++).padStart(4, '0')}`;

  // Part A: Cross-Regional / Pan-Arab Pillar Keywords across all 15 Clusters
  const panArabPillars: Array<Omit<ArabicKeywordMapEntry, 'id'>> = [
    {
      keyword: 'سعر الذهب اليوم مباشر لحظة بلحظة',
      country: 'العالم العربي (عام)',
      countrySlug: 'pan-arab',
      currencyCode: 'USD',
      clusterId: 'cluster-01-live-prices',
      clusterNameAr: 'أسعار الذهب اليوم',
      searchIntent: 'Navigational',
      targetUrl: 'https://goldpulselive.com/',
      pageType: 'Homepage Live Dashboard',
      primaryKeyword: 'سعر الذهب اليوم',
      secondaryKeywords: ['أسعار الذهب اليوم في مصر والعالم', 'بورصة الذهب مباشر', 'تحديث سعر الذهب لحظة بلحظة'],
      relatedQuestions: [
        'كم سعر الذهب اليوم في مصر والدول العربية؟',
        'متى تتحدث أسعار الذهب على مدار اليوم؟',
      ],
      existingOrNewPage: 'Existing — Upgraded',
      cannibalizationRisk: 'None — Unique Canonical Intent',
      priority: 'P0',
    },
    {
      keyword: 'سعر جرام الذهب اليوم عيار 24 و21 و18',
      country: 'العالم العربي (عام)',
      countrySlug: 'pan-arab',
      currencyCode: 'USD',
      clusterId: 'cluster-02-karat-gram',
      clusterNameAr: 'سعر جرام الذهب حسب العيار',
      searchIntent: 'Informational',
      targetUrl: 'https://goldpulselive.com/gold-gram-price',
      pageType: 'Topical Pillar Hub',
      primaryKeyword: 'سعر جرام الذهب اليوم',
      secondaryKeywords: ['سعر جرام الذهب عيار 21', 'سعر جرام الذهب عيار 24', 'سعر جرام الذهب عيار 18', 'الفرق بين عيارات الذهب'],
      relatedQuestions: [
        'كيف يُحسب سعر جرام الذهب عيار 21 من عيار 24؟',
        'أي عيار ذهب أقل مصنعية عند الشراء؟',
      ],
      existingOrNewPage: 'Existing',
      cannibalizationRisk: 'Low — Differentiated by Karat/Unit',
      priority: 'P0',
    },
    {
      keyword: 'سعر الجنيه الذهب اليوم عيار 21 وزن 8 جرام',
      country: 'مصر والعالم العربي',
      countrySlug: 'pan-arab',
      currencyCode: 'EGP',
      clusterId: 'cluster-03-pound-lira',
      clusterNameAr: 'سعر الجنيه والليرة الذهبية',
      searchIntent: 'Commercial',
      targetUrl: 'https://goldpulselive.com/gold-pound-price',
      pageType: 'Topical Pillar Hub',
      primaryKeyword: 'سعر الجنيه الذهب اليوم',
      secondaryKeywords: ['كم وزن الجنيه الذهب', 'سعر نصف الجنيه الذهب', 'سعر ربع الجنيه الذهب', 'الجنيه الذهب المغلف BTC'],
      relatedQuestions: [
        'كم جراماً يزن الجنيه الذهب ومن أي عيار يُصنع؟',
        'أيهما أفضل للادخار: الجنيه الذهب أم السبيكة؟',
      ],
      existingOrNewPage: 'Existing',
      cannibalizationRisk: 'None — Unique Canonical Intent',
      priority: 'P0',
    },
    {
      keyword: 'أسعار سبائك الذهب اليوم عيار 24 من 1 جرام إلى 1 كيلو',
      country: 'العالم العربي (عام)',
      countrySlug: 'pan-arab',
      currencyCode: 'USD',
      clusterId: 'cluster-04-bullion-bars',
      clusterNameAr: 'أسعار سبائك الذهب وأوزانها',
      searchIntent: 'Commercial',
      targetUrl: 'https://goldpulselive.com/bullion',
      pageType: 'Bullion & Coins Center',
      primaryKeyword: 'أسعار سبائك الذهب اليوم',
      secondaryKeywords: ['سعر سبيكة الذهب 5 جرام', 'سعر سبيكة الذهب 10 جرام', 'سعر سبيكة الذهب 31.1 جرام أونصة', 'سعر كيلو الذهب اليوم'],
      relatedQuestions: [
        'كم مصنعية سبيكة الذهب 10 جرام و50 جرام؟',
        'كيف يُحتسب الكاش باك عند إعادة بيع السبيكة المغلفة؟',
      ],
      existingOrNewPage: 'Existing — Upgraded',
      cannibalizationRisk: 'None — Unique Canonical Intent',
      priority: 'P0',
    },
    {
      keyword: 'سوق الذهب المستعمل والكسر بدون مصنعية',
      country: 'مصر',
      countrySlug: 'egypt',
      currencyCode: 'EGP',
      clusterId: 'cluster-05-used-scrap-gold',
      clusterNameAr: 'الذهب المستعمل',
      searchIntent: 'Commercial',
      targetUrl: 'https://goldpulselive.com/al-sagha/used-gold',
      pageType: 'Al-Sagha Used Gold Marketplace',
      primaryKeyword: 'سعر الذهب المستعمل اليوم',
      secondaryKeywords: ['شراء ذهب مستعمل بدون مصنعية', 'حساب بيع الذهب الكسر', 'سوق الصاغة للذهب المستعمل'],
      relatedQuestions: [
        'كيف يُحسب سعر بيع الذهب المستعمل عند الصائغ؟',
        'ما الشروط الضرورية عند شراء ذهب مستعمل بفاتورة؟',
      ],
      existingOrNewPage: 'Existing',
      cannibalizationRisk: 'None — Unique Canonical Intent',
      priority: 'P0',
    },
    {
      keyword: 'حاسبة مصنعية الذهب والدمغة وضريبة القيمة المضافة',
      country: 'العالم العربي (عام)',
      countrySlug: 'pan-arab',
      currencyCode: 'EGP',
      clusterId: 'cluster-06-making-tax-stamp',
      clusterNameAr: 'المصنعية والضريبة والدمغة',
      searchIntent: 'Transactional / Utility',
      targetUrl: 'https://goldpulselive.com/tools/gold-making-fee',
      pageType: 'Interactive Calculator Tool',
      primaryKeyword: 'حساب مصنعية الذهب',
      secondaryKeywords: ['حاسبة سعر الذهب بالمصنعية', 'ضريبة الذهب والدمغة', 'كيف اعرف مصنعية جرام الذهب'],
      relatedQuestions: [
        'كيف أعرف قيمة مصنعية الجرام الواحد قبل الدفع للصائغ؟',
        'هل تُحسب الضريبة على الذهب الخام أم المصنعية؟',
      ],
      existingOrNewPage: 'Existing',
      cannibalizationRisk: 'None — Unique Canonical Intent',
      priority: 'P0',
    },
    {
      keyword: 'طريقة حساب سعر الذهب والفرق بين سعر الشراء والبيع',
      country: 'العالم العربي (عام)',
      countrySlug: 'pan-arab',
      currencyCode: 'USD',
      clusterId: 'cluster-07-buy-sell-spread',
      clusterNameAr: 'سعر الشراء والبيع',
      searchIntent: 'Informational',
      targetUrl: 'https://goldpulselive.com/how-gold-price-is-calculated',
      pageType: 'Topical Methodology Guide',
      primaryKeyword: 'طريقة حساب سعر الذهب',
      secondaryKeywords: ['الفرق بين سعر بيع وشراء الذهب', 'معادلة تسعير الذهب من الأونصة', 'هامش الصائغ في الذهب'],
      relatedQuestions: [
        'أيهما أشتري به من الصائغ: سعر البيع أم سعر الشراء؟',
        'ما المعادلة الرياضية لتحويل أونصة الذهب إلى جرام عيار 21؟',
      ],
      existingOrNewPage: 'Existing',
      cannibalizationRisk: 'None — Unique Canonical Intent',
      priority: 'P0',
    },
    {
      keyword: 'سعر أونصة الذهب اليوم عالمياً بالدولار',
      country: 'العالم العربي (عام)',
      countrySlug: 'pan-arab',
      currencyCode: 'USD',
      clusterId: 'cluster-08-global-ounce',
      clusterNameAr: 'سعر الأونصة العالمية',
      searchIntent: 'Informational',
      targetUrl: 'https://goldpulselive.com/gold-ounce-price',
      pageType: 'Topical Pillar Hub',
      primaryKeyword: 'سعر أونصة الذهب اليوم',
      secondaryKeywords: ['سعر أوقية الذهب عالميا', 'كم جرام في أونصة الذهب', 'الشاشة العالمية للذهب'],
      relatedQuestions: [
        'كم تساوي أونصة الذهب بالجرام بدقة؟',
        'ما الفرق بين الأونصة الترويسية (31.1035 جم) والأوقية العادية؟',
      ],
      existingOrNewPage: 'Existing',
      cannibalizationRisk: 'Low — Differentiated by Karat/Unit',
      priority: 'P0',
    },
    {
      keyword: 'سعر XAU/USD مباشر والشارت اللحظي للذهب',
      country: 'العالم العربي (عام)',
      countrySlug: 'pan-arab',
      currencyCode: 'USD',
      clusterId: 'cluster-09-xau-usd',
      clusterNameAr: 'XAU/USD',
      searchIntent: 'Transactional / Utility',
      targetUrl: 'https://goldpulselive.com/prices/gold-spot',
      pageType: 'Spot Instrument & Live Chart',
      primaryKeyword: 'XAU/USD مباشر',
      secondaryKeywords: ['شارت الذهب الحي XAUUSD', 'مؤشر الذهب العالمي مقابل الدولار', 'تحركات الذهب الفوري'],
      relatedQuestions: [
        'ماذا يعني رمز XAU/USD في البورصة العالمية؟',
        'كيف تتأثر أونصة XAU/USD بمؤشر الدولار DXY؟',
      ],
      existingOrNewPage: 'Existing',
      cannibalizationRisk: 'Low — Differentiated by Karat/Unit',
      priority: 'P0',
    },
    {
      keyword: 'توقعات أسعار الذهب اليوم والتحليل الفني ومستويات الدعم والمقاومة',
      country: 'العالم العربي (عام)',
      countrySlug: 'pan-arab',
      currencyCode: 'USD',
      clusterId: 'cluster-10-forecast-ta',
      clusterNameAr: 'توقعات الذهب والتحليل الفني',
      searchIntent: 'Informational',
      targetUrl: 'https://goldpulselive.com/technical-analysis',
      pageType: 'Technical Analysis Hub',
      primaryKeyword: 'التحليل الفني للذهب اليوم',
      secondaryKeywords: ['توقعات الذهب الأيام القادمة', 'نقاط الدعم والمقاومة للذهب XAU/USD', 'اتجاه الذهب اليوم صاعد أم هابط'],
      relatedQuestions: [
        'ما أهم مستويات الدعم والمقاومة الفنية لأونصة الذهب اليوم؟',
        'هل الوقت مناسب للشراء وفق المؤشرات الفنية؟',
      ],
      existingOrNewPage: 'Existing',
      cannibalizationRisk: 'None — Unique Canonical Intent',
      priority: 'P0',
    },
    {
      keyword: 'أخبار الذهب اليوم وقرارات الفيدرالي والتضخم',
      country: 'العالم العربي (عام)',
      countrySlug: 'pan-arab',
      currencyCode: 'USD',
      clusterId: 'cluster-11-news-macro',
      clusterNameAr: 'أخبار الذهب وتأثير الاقتصاد',
      searchIntent: 'Informational',
      targetUrl: 'https://goldpulselive.com/news',
      pageType: 'Editorial News Hub',
      primaryKeyword: 'أخبار الذهب اليوم',
      secondaryKeywords: ['تأثير قرار الفيدرالي على الذهب', 'بيانات التضخم الأمريكية والذهب', 'تقارير مجلس الذهب العالمي'],
      relatedQuestions: [
        'كيف يؤثر خفض أو رفع الفائدة الأمريكية على أسعار الذهب؟',
        'متى تصدر بيانات التضخم والوظائف المؤثرة على الذهب؟',
      ],
      existingOrNewPage: 'Existing',
      cannibalizationRisk: 'None — Unique Canonical Intent',
      priority: 'P0',
    },
    {
      keyword: 'مقارنة أسعار الذهب بين الدول العربية بالعملة المحلية والدولار',
      country: 'العالم العربي (عام)',
      countrySlug: 'pan-arab',
      currencyCode: 'USD',
      clusterId: 'cluster-12-country-compare',
      clusterNameAr: 'مقارنة أسعار الذهب بين الدول',
      searchIntent: 'Commercial',
      targetUrl: 'https://goldpulselive.com/gold-prices/compare',
      pageType: 'Multi-Country Comparison Tool',
      primaryKeyword: 'مقارنة أسعار الذهب بين الدول',
      secondaryKeywords: ['أرخص دولة لشراء الذهب', 'مقارنة سعر الذهب في مصر والسعودية والإمارات', 'فارق سعر الذهب بالدولار بين الدول'],
      relatedQuestions: [
        'لماذا يختلف سعر جرام الذهب معادلاً بالدولار بين مصر والخليج؟',
        'ما الرسوم الجمركية والضريبية عند شراء الذهب من الخارج؟',
      ],
      existingOrNewPage: 'Existing',
      cannibalizationRisk: 'None — Unique Canonical Intent',
      priority: 'P1',
    },
    {
      keyword: 'حاسبة زكاة الذهب عيار 21 و24 ونصاب 85 جرام',
      country: 'العالم العربي (عام)',
      countrySlug: 'pan-arab',
      currencyCode: 'USD',
      clusterId: 'cluster-13-calculators-zakat',
      clusterNameAr: 'حاسبات الذهب والزكاة والمصنعية',
      searchIntent: 'Transactional / Utility',
      targetUrl: 'https://goldpulselive.com/tools/gold-zakat',
      pageType: 'Interactive Zakat Calculator',
      primaryKeyword: 'حاسبة زكاة الذهب',
      secondaryKeywords: ['نصاب زكاة الذهب عيار 21', 'طريقة حساب زكاة الذهب بالمال', 'كم زكاة الذهب عيار 18 و21'],
      relatedQuestions: [
        'كم يبلغ نصاب زكاة الذهب بالجرام لعيار 24 وعيار 21؟',
        'كيف تُحسب نسبة 2.5% لزكاة الذهب المقتنى للادخار؟',
      ],
      existingOrNewPage: 'Existing',
      cannibalizationRisk: 'None — Unique Canonical Intent',
      priority: 'P0',
    },
    {
      keyword: 'أفضل طريقة للاستثمار والادخار في الذهب: السبائك أم الجنيه أم المشغولات',
      country: 'العالم العربي (عام)',
      countrySlug: 'pan-arab',
      currencyCode: 'USD',
      clusterId: 'cluster-14-investment-saving',
      clusterNameAr: 'الاستثمار والادخار في الذهب',
      searchIntent: 'Informational',
      targetUrl: 'https://goldpulselive.com/raw-gold-vs-jewelry',
      pageType: 'Investment Comparison Guide',
      primaryKeyword: 'الفرق بين الذهب الخام والمشغولات',
      secondaryKeywords: ['الاستثمار في سبائك الذهب', 'الادخار في الذهب للمبتدئين', 'أفضل وزن سبيكة للادخار الشهري'],
      relatedQuestions: [
        'هل شراء السبائك الصغيرة أفضل أم الجنيه الذهب للادخار؟',
        'متى يحقق الادخار في الذهب عائداً حقيقياً بعد المصنعية؟',
      ],
      existingOrNewPage: 'Existing',
      cannibalizationRisk: 'None — Unique Canonical Intent',
      priority: 'P0',
    },
    {
      keyword: 'سعر جرام الفضة اليوم عيار 999 و925 وسبائك الفضة',
      country: 'العالم العربي (عام)',
      countrySlug: 'pan-arab',
      currencyCode: 'USD',
      clusterId: 'cluster-15-silver-metals',
      clusterNameAr: 'الفضة والمعادن الثمينة',
      searchIntent: 'Informational',
      targetUrl: 'https://goldpulselive.com/silver-prices',
      pageType: 'Global Silver Hub',
      primaryKeyword: 'سعر الفضة اليوم',
      secondaryKeywords: ['سعر جرام الفضة عيار 925', 'سعر سبيكة الفضة 1 كيلو عيار 999', 'سعر أونصة الفضة XAG/USD'],
      relatedQuestions: [
        'ما الفرق بين الفضة السويسرية عيار 999 والفضة الإسترليني عيار 925؟',
        'هل تصلح سبائك الفضة 500 جرام و1 كيلو للادخار؟',
      ],
      existingOrNewPage: 'Existing',
      cannibalizationRisk: 'None — Unique Canonical Intent',
      priority: 'P1',
    },
  ];

  for (const item of panArabPillars) {
    entries.push({ id: nextId(), ...item });
  }

  // Part B: Localized Keyword Matrix Across All 22 Arab Countries
  for (const m of ARAB_MARKET_SEO_PROFILES) {
    const primaryKarat = m.dominantKarats[0] || '21';
    const secondaryKarat = m.dominantKarats[1] || '24';
    const pageStatus: KeywordPageStatus = m.isNewCountryPage ? 'New Country Page' : 'Existing — Upgraded';

    // 1. Country Main Live Gold Hub (Cluster 1 + 3 + 4 + 6 + 7 consolidated on strong canonical hub to prevent doorway cannibalization)
    entries.push({
      id: nextId(),
      keyword: `أسعار الذهب اليوم في ${m.nameAr} بعملة ${m.currencyAr}`,
      country: m.nameAr,
      countrySlug: m.slug,
      currencyCode: m.currencyCode,
      clusterId: 'cluster-01-live-prices',
      clusterNameAr: 'أسعار الذهب اليوم',
      searchIntent: 'Navigational',
      targetUrl: `https://goldpulselive.com/gold-prices/${m.slug}`,
      pageType: 'Country Gold Landing Page',
      primaryKeyword: `سعر الذهب اليوم في ${m.nameAr}`,
      secondaryKeywords: [
        `أسعار الذهب في ${m.nameAr} تحديث مباشر`,
        `سعر الذهب اليوم في ${m.nameAr} بيع وشراء بدون مصنعية`,
        m.localCoinLabelAr,
        m.localCoinSecondaryAr,
      ],
      relatedQuestions: [
        `كم سعر جرام الذهب عيار ${primaryKarat} وعيار 24 اليوم في ${m.nameAr}؟`,
        `كيف يُحسب سعر الذهب في ${m.nameAr} (${m.currencyCode}) من الأونصة العالمية؟`,
        `ما مقدار المصنعية والضريبة المطبقة على الذهب في ${m.nameAr}؟`,
      ],
      existingOrNewPage: pageStatus,
      cannibalizationRisk: 'None — Unique Canonical Intent',
      priority: m.tier,
    });

    // 2. Dominant Karat Dedicated Page (Cluster 2: e.g., /gold-prices/egypt/21k, /gold-prices/morocco/18k, /gold-prices/uae/22k)
    entries.push({
      id: nextId(),
      keyword: `سعر جرام الذهب عيار ${primaryKarat} اليوم في ${m.nameAr}`,
      country: m.nameAr,
      countrySlug: m.slug,
      currencyCode: m.currencyCode,
      clusterId: 'cluster-02-karat-gram',
      clusterNameAr: 'سعر جرام الذهب حسب العيار',
      searchIntent: 'Commercial',
      targetUrl: `https://goldpulselive.com/gold-prices/${m.slug}/${primaryKarat}k`,
      pageType: 'Country Specific Karat Page',
      primaryKeyword: `سعر الذهب عيار ${primaryKarat} في ${m.nameAr}`,
      secondaryKeywords: [
        `كم سعر جرام الذهب عيار ${primaryKarat} في ${m.nameAr} بالمصنعية`,
        `جرام عيار ${primaryKarat} اليوم بـ ${m.currencyAr}`,
      ],
      relatedQuestions: [
        `لماذا يُعد عيار ${primaryKarat} الأكثر تداولاً في سوق الذهب في ${m.nameAr}؟`,
        `كم تضاف مصنعية على جرام عيار ${primaryKarat} في ${m.nameAr}؟`,
      ],
      existingOrNewPage: pageStatus,
      cannibalizationRisk: 'Low — Differentiated by Karat/Unit',
      priority: m.tier,
    });

    // 3. Pure 24K / Bullion Karat Page (Cluster 4: /gold-prices/:country/24k)
    const bullionKarat = secondaryKarat === primaryKarat ? '24' : secondaryKarat;
    entries.push({
      id: nextId(),
      keyword: `سعر جرام الذهب عيار ${bullionKarat} والسبائك اليوم في ${m.nameAr}`,
      country: m.nameAr,
      countrySlug: m.slug,
      currencyCode: m.currencyCode,
      clusterId: 'cluster-04-bullion-bars',
      clusterNameAr: 'أسعار سبائك الذهب وأوزانها',
      searchIntent: 'Commercial',
      targetUrl: `https://goldpulselive.com/gold-prices/${m.slug}/${bullionKarat}k`,
      pageType: 'Country Bullion & Karat Page',
      primaryKeyword: `سعر الذهب عيار ${bullionKarat} في ${m.nameAr}`,
      secondaryKeywords: [
        `أسعار سبائك الذهب عيار 24 في ${m.nameAr}`,
        `سعر أونصة وكيلو الذهب في ${m.nameAr} (${m.currencyCode})`,
      ],
      relatedQuestions: [
        `هل تخضع سبائك الذهب عيار 24 للضريبة في ${m.nameAr}؟`,
        `كم سعر سبيكة 10 جرام و31.1 جرام اليوم في ${m.nameAr}؟`,
      ],
      existingOrNewPage: pageStatus,
      cannibalizationRisk: 'Low — Differentiated by Karat/Unit',
      priority: m.tier === 'P0' ? 'P0' : 'P1',
    });

    // 4. Local Coin / Mithqal / Lira Cluster Mapping (Cluster 3 — consolidated on Country Hub to avoid thin doorway pages!)
    entries.push({
      id: nextId(),
      keyword: m.localCoinLabelAr,
      country: m.nameAr,
      countrySlug: m.slug,
      currencyCode: m.currencyCode,
      clusterId: 'cluster-03-pound-lira',
      clusterNameAr: 'سعر الجنيه والليرة الذهبية',
      searchIntent: 'Commercial',
      targetUrl:
        m.slug === 'egypt'
          ? 'https://goldpulselive.com/gold-pound-price'
          : `https://goldpulselive.com/gold-prices/${m.slug}`,
      pageType: m.slug === 'egypt' ? 'Dedicated Gold Pound Pillar' : 'Country Hub — Local Coin Section',
      primaryKeyword: m.localCoinLabelAr,
      secondaryKeywords: [m.localCoinSecondaryAr, `وزن وعيار المسكوكات الذهبية في ${m.nameAr}`],
      relatedQuestions: [
        `كم يزن المسكوك الذهبي المتداول في ${m.nameAr} وكيف يُحسب سعره الخام؟`,
      ],
      existingOrNewPage: pageStatus,
      cannibalizationRisk: 'Managed — Canonicalized to Hub',
      priority: m.tier,
    });

    // 5. Country Silver Page (Cluster 15: /silver-prices/:country)
    entries.push({
      id: nextId(),
      keyword: `سعر الفضة اليوم في ${m.nameAr} عيار 999 وعيار 925`,
      country: m.nameAr,
      countrySlug: m.slug,
      currencyCode: m.currencyCode,
      clusterId: 'cluster-15-silver-metals',
      clusterNameAr: 'الفضة والمعادن الثمينة',
      searchIntent: 'Informational',
      targetUrl: `https://goldpulselive.com/silver-prices/${m.slug}`,
      pageType: 'Country Silver Landing Page',
      primaryKeyword: `سعر الفضة اليوم في ${m.nameAr}`,
      secondaryKeywords: [
        `سعر جرام الفضة 925 في ${m.nameAr}`,
        `سبائك الفضة عيار 999 في ${m.nameAr} (${m.currencyCode})`,
      ],
      relatedQuestions: [
        `كم سعر جرام الفضة النقية 999 والإسترليني 925 اليوم في ${m.nameAr}؟`,
      ],
      existingOrNewPage: pageStatus,
      cannibalizationRisk: 'None — Unique Canonical Intent',
      priority: m.tier === 'P0' ? 'P1' : 'P2',
    });

    // 6. Country Annual Historical Gold Archive (Cluster 14: /gold-prices/:country/history)
    entries.push({
      id: nextId(),
      keyword: `تاريخ أسعار الذهب في ${m.nameAr} عبر السنوات (${m.currencyCode})`,
      country: m.nameAr,
      countrySlug: m.slug,
      currencyCode: m.currencyCode,
      clusterId: 'cluster-14-investment-saving',
      clusterNameAr: 'الاستثمار والادخار في الذهب',
      searchIntent: 'Informational',
      targetUrl: `https://goldpulselive.com/gold-prices/${m.slug}/history`,
      pageType: 'Country Historical Archive',
      primaryKeyword: `تاريخ أسعار الذهب في ${m.nameAr}`,
      secondaryKeywords: [
        `تطور سعر جرام الذهب في ${m.nameAr} سنوياً`,
        `عائد الادخار في الذهب بـ ${m.currencyAr}`,
      ],
      relatedQuestions: [
        `كيف تغير سعر الذهب في ${m.nameAr} خلال السنوات الماضية؟`,
      ],
      existingOrNewPage: pageStatus,
      cannibalizationRisk: 'None — Unique Canonical Intent',
      priority: m.tier === 'P0' ? 'P1' : 'P2',
    });
  }

  return entries;
}
