export type CountryRegion =
  | 'arab'
  | 'europe'
  | 'asia'
  | 'africa'
  | 'north-america'
  | 'south-america'
  | 'oceania'
  | 'rest-of-world';

export interface CountryInfo {
  slug: string;
  nameAr: string;
  nameEn: string;
  flag: string;
  region: CountryRegion;
  currencyCode: string;
  currencyNameAr: string;
  currencyNameEn: string;
  symbolNative: string;
  defaultExchangeRate: number; // Exchange rate against 1 USD
  popular?: boolean;
  neighbors?: string[]; // Slugs of neighboring countries
  // Authentic local market metadata (optional to preserve full backward compatibility)
  popularKarat?: '24K' | '22K' | '21K' | '18K';
  currencyDecimals?: number;
  timezone?: string;
  marketHubAr?: string;
  marketHubEn?: string;
  marketHub?: string;
  workmanshipRangeAr?: string;
  workmanshipRangeEn?: string;
  workmanshipRange?: string;
  taxContextAr?: string;
  taxContextEn?: string;
  taxContext?: string;
  localMarketNoteAr?: string;
  localMarketNoteEn?: string;
  localMarketNote?: string;
}

export type CountryData = CountryInfo;

export const TROY_OUNCE_GRAMS = 31.1034768;
export const TAX_STAMP_DISCLAIMER_AR = 'الأسعار غير شاملة الضريبة والدمغة والمصنعية.';
export const TAX_STAMP_DISCLAIMER_EN =
  'Displayed spot rates exclude retail making fees, hallmarking stamps, and local taxes.';

/**
 * Mandatory priority order for top Arab gold markets:
 * 1. Egypt, 2. UAE, 3. Saudi Arabia, 4. Jordan, 5. Kuwait, 6. Qatar, 7. Bahrain, 8. Oman
 */
export const PRIORITY_COUNTRY_SLUGS: readonly string[] = [
  'egypt',
  'uae',
  'saudi-arabia',
  'jordan',
  'kuwait',
  'qatar',
  'bahrain',
  'oman',
] as const;

export const REGION_NAMES_AR: Record<CountryRegion, string> = {
  arab: 'الدول العربية',
  europe: 'أوروبا',
  asia: 'آسيا',
  africa: 'أفريقيا',
  'north-america': 'أمريكا الشمالية',
  'south-america': 'أمريكا الجنوبية',
  oceania: 'أوقيانوسيا',
  'rest-of-world': 'باقي دول العالم',
};

export const REGION_NAMES_EN: Record<CountryRegion, string> = {
  arab: 'Arab Countries',
  europe: 'Europe',
  asia: 'Asia',
  africa: 'Africa',
  'north-america': 'North America',
  'south-america': 'South America',
  oceania: 'Oceania',
  'rest-of-world': 'Rest of World',
};

export const ALL_COUNTRIES: CountryInfo[] = [
  // ==========================================
  // 1. Priority Top 8 Arab Countries (الترتيب الرسمي المعتمد)
  // 1. مصر، 2. الإمارات، 3. السعودية، 4. الأردن، 5. الكويت، 6. قطر، 7. البحرين، 8. عُمان
  // ==========================================
  {
    slug: 'egypt',
    nameAr: 'مصر',
    nameEn: 'Egypt',
    flag: '🇪🇬',
    region: 'arab',
    currencyCode: 'EGP',
    currencyNameAr: 'جنيه مصري',
    currencyNameEn: 'Egyptian Pound',
    symbolNative: 'ج.م',
    defaultExchangeRate: 48.65,
    popular: true,
    neighbors: ['saudi-arabia', 'sudan', 'libya', 'palestine', 'jordan'],
    popularKarat: '21K',
    currencyDecimals: 0,
    timezone: 'Africa/Cairo',
    marketHubAr: 'سوق الصاغة (القاهرة والإسكندرية)',
    marketHubEn: 'El-Sagha Gold Market (Cairo & Alexandria)',
    workmanshipRangeAr: 'تتراوح المصنعية غالباً بين 80 إلى 220 ج.م للجرام في المشغولات، وتنخفض في السبائك مع استرداد جزئي (كاش باك).',
    workmanshipRangeEn: 'Workmanship typically ranges from 80 to 220 EGP/g on jewelry, with lower premiums and partial cashback on certified bars.',
    taxContextAr: 'تُضاف رسوم الدمغة المقررة وضريبة القيمة المضافة على قيمة المصنعية فقط عند الشراء الفعلي من محلات الصاغة.',
    taxContextEn: 'Official hallmarking fees and VAT apply to the workmanship fee upon retail purchase.',
    localMarketNoteAr: 'يُعد عيار 21 والجنيه الذهب (8 جرام عيار 21) المعيار الأكثر سيولة وتداولاً في السوق المصري، بينما يتركز عيار 18 في المشغولات الحديثة وعيار 24 في السبائك.',
    localMarketNoteEn: '21K gold and the 8g 21K Gold Pound are the primary liquidity benchmarks in Egypt, alongside 24K investment bullion.',
  },
  {
    slug: 'uae',
    nameAr: 'الإمارات',
    nameEn: 'United Arab Emirates',
    flag: '🇦🇪',
    region: 'arab',
    currencyCode: 'AED',
    currencyNameAr: 'درهم إماراتي',
    currencyNameEn: 'UAE Dirham',
    symbolNative: 'د.إ',
    defaultExchangeRate: 3.6725,
    popular: true,
    neighbors: ['saudi-arabia', 'oman', 'qatar', 'kuwait', 'bahrain'],
    popularKarat: '22K',
    currencyDecimals: 2,
    timezone: 'Asia/Dubai',
    marketHubAr: 'سوق الذهب بدبي (ديرة) ومركز دبي للسلع المتعددة',
    marketHubEn: 'Dubai Gold Souk (Deira) & DMCC',
    workmanshipRangeAr: 'مصنعية تنافسية تتراوح عادة بين 15 إلى 45 د.إ للجرام حسب دقة التصميم والمنشأ.',
    workmanshipRangeEn: 'Competitive making charges typically between 15 and 45 AED/g depending on design complexity.',
    taxContextAr: 'الذهب الاستثماري النقي (نقاء 99% فأعلى) معفى من ضريبة القيمة المضافة، بينما تخضع المشغولات الذهبية لضريبة 5% مع إمكانية الاسترداد للسياح.',
    taxContextEn: 'Investment bullion (99%+ purity) is 0% VAT-exempt; retail jewelry carries 5% VAT with tourist refund eligibility.',
    localMarketNoteAr: 'ترتبط التسعيرات في دبي وأبوظبي مباشرة ببورصة الذهب العالمية (XAU/USD) وسعر الصرف المثبت للدرهم أمام الدولار (3.6725).',
    localMarketNoteEn: 'UAE retail gold benchmarks track international XAU/USD spot directly via the pegged AED/USD rate (3.6725).',
  },
  {
    slug: 'saudi-arabia',
    nameAr: 'السعودية',
    nameEn: 'Saudi Arabia',
    flag: '🇸🇦',
    region: 'arab',
    currencyCode: 'SAR',
    currencyNameAr: 'ريال سعودي',
    currencyNameEn: 'Saudi Riyal',
    symbolNative: 'ر.س',
    defaultExchangeRate: 3.75,
    popular: true,
    neighbors: ['uae', 'qatar', 'kuwait', 'bahrain', 'oman', 'egypt', 'jordan'],
    popularKarat: '21K',
    currencyDecimals: 2,
    timezone: 'Asia/Riyadh',
    marketHubAr: 'أسواق طيبة والبطحاء (الرياض) وسوق البلد (جدة)',
    marketHubEn: 'Taibah & Batha Souks (Riyadh) & Al-Balad (Jeddah)',
    workmanshipRangeAr: 'تبدأ مصنعية المشغولات المحلية من 20 إلى 60 ر.س للجرام، وتنخفض في السبائك المعتمدة.',
    workmanshipRangeEn: 'Jewelry workmanship generally ranges from 20 to 60 SAR/g, with tight spreads on investment bars.',
    taxContextAr: 'سبائك الذهب الاستثمارية بنقاء 99% فأكثر معفاة من ضريبة القيمة المضافة، بينما تخضع المشغولات لضريبة القيمة المضافة 15%.',
    taxContextEn: 'Investment gold bars of 99%+ purity are exempt from VAT, while retail gold jewelry is subject to 15% VAT.',
    localMarketNoteAr: 'يستحوذ عيار 21 على الحصة الأكبر من مبيعات الادخار والزينة في المملكة، يليه عيار 18 وعيار 24 للسبائك.',
    localMarketNoteEn: '21K dominates household savings and bridal jewelry across Saudi Arabia, alongside 24K bullion bars.',
  },
  {
    slug: 'jordan',
    nameAr: 'الأردن',
    nameEn: 'Jordan',
    flag: '🇯🇴',
    region: 'arab',
    currencyCode: 'JOD',
    currencyNameAr: 'دينار أردني',
    currencyNameEn: 'Jordanian Dinar',
    symbolNative: 'د.أ',
    defaultExchangeRate: 0.709,
    popular: true,
    neighbors: ['saudi-arabia', 'palestine', 'syria', 'iraq', 'egypt'],
    popularKarat: '21K',
    currencyDecimals: 2,
    timezone: 'Asia/Amman',
    marketHubAr: 'سوق الذهب بوسط البلد والصويفية (عمّان)',
    marketHubEn: 'Downtown Amman & Sweifieh Gold Markets',
    workmanshipRangeAr: 'تتراوح المصنعية غالباً بين 3 إلى 8 دنانير أردنية للجرام وفق فئة المشغولات محلياً أو مستورداً.',
    workmanshipRangeEn: 'Workmanship generally ranges between 3 and 8 JOD/g depending on local vs. imported craftsmanship.',
    taxContextAr: 'تُصدر النقابة العامة لأصحاب محلات تجارة وصياغة الحلي والمجوهرات التسعيرة الإرشادية يومياً غير شاملة المصنعية والدمغة.',
    taxContextEn: 'Daily indicative bullion rates exclude retail workmanship and official hallmarking fees.',
    localMarketNoteAr: 'يُعد عيار 21 والليرة الرشادي والإنجليزي الأكثر طلباً للادخار والمناسبات في السوق الأردني.',
    localMarketNoteEn: '21K gold along with Rashadi and English gold sovereign coins are the most traded instruments in Jordan.',
  },
  {
    slug: 'kuwait',
    nameAr: 'الكويت',
    nameEn: 'Kuwait',
    flag: '🇰🇼',
    region: 'arab',
    currencyCode: 'KWD',
    currencyNameAr: 'دينار كويتي',
    currencyNameEn: 'Kuwaiti Dinar',
    symbolNative: 'د.ك',
    defaultExchangeRate: 0.306,
    popular: true,
    neighbors: ['saudi-arabia', 'iraq', 'bahrain', 'qatar', 'uae'],
    popularKarat: '21K',
    currencyDecimals: 3,
    timezone: 'Asia/Kuwait',
    marketHubAr: 'سوق المباركية المركزي للذهب (مدينة الكويت)',
    marketHubEn: 'Souk Al-Mubarakiya Central Gold Market',
    workmanshipRangeAr: 'تتراوح المصنعية غالباً بين 1.500 إلى 4.500 د.ك للجرام مع رقابة صارمة من وزارة التجارة والصناعة.',
    workmanshipRangeEn: 'Workmanship typically ranges from 1.500 to 4.500 KWD/g under Ministry of Commerce hallmark supervision.',
    taxContextAr: 'لا تُفرض ضريبة قيمة مضافة عامة على الذهب في الكويت، وتُحتسب رسوم فحص ودمغ رمزية للقطع المشغولة.',
    taxContextEn: 'Kuwait imposes no VAT on retail gold; nominal official assay and hallmarking charges apply.',
    localMarketNoteAr: 'تتميز سوق الكويت بدمغة رسمية دقيقة لجميع العيارات (24، 22، 21، 18) وتُسعر بثلاث خانات عشرية للدينار الكويتي.',
    localMarketNoteEn: 'All retail gold in Kuwait carries official Ministry hallmark stamps and is quoted to 3 decimal places in KWD.',
  },
  {
    slug: 'qatar',
    nameAr: 'قطر',
    nameEn: 'Qatar',
    flag: '🇶🇦',
    region: 'arab',
    currencyCode: 'QAR',
    currencyNameAr: 'ريال قطري',
    currencyNameEn: 'Qatari Riyal',
    symbolNative: 'ر.ق',
    defaultExchangeRate: 3.64,
    popular: true,
    neighbors: ['saudi-arabia', 'uae', 'bahrain', 'kuwait'],
    popularKarat: '22K',
    currencyDecimals: 2,
    timezone: 'Asia/Qatar',
    marketHubAr: 'سوق الذهب في سوق واقف والنجادة (الدوحة)',
    marketHubEn: 'Souq Waqif & Al Najada Gold Souqs (Doha)',
    workmanshipRangeAr: 'مصنعية معتدلة تتراوح بين 18 إلى 50 ر.ق للجرام تبعاً لنوع المشغولات.',
    workmanshipRangeEn: 'Making charges typically span 18 to 50 QAR/g depending on jewelry craftsmanship.',
    taxContextAr: 'الذهب المبيع في السوق القطرية معفى من ضريبة القيمة المضافة، وتُضاف المصنعية فقط عند شراء المشغولات.',
    taxContextEn: 'Gold purchases in Qatar have no VAT; retail buyers pay spot metal value plus making charges.',
    localMarketNoteAr: 'يشهد السوق القطري طلباً قوياً على عياري 22 و21 للمجوهرات، وعيار 24 للسبائك الاستثمارية المدموغة.',
    localMarketNoteEn: '22K and 21K lead jewelry demand in Doha, while 24K certified bars lead investment demand.',
  },
  {
    slug: 'bahrain',
    nameAr: 'البحرين',
    nameEn: 'Bahrain',
    flag: '🇧🇭',
    region: 'arab',
    currencyCode: 'BHD',
    currencyNameAr: 'دينار بحريني',
    currencyNameEn: 'Bahraini Dinar',
    symbolNative: 'د.ب',
    defaultExchangeRate: 0.376,
    popular: true,
    neighbors: ['saudi-arabia', 'qatar', 'kuwait', 'uae'],
    popularKarat: '21K',
    currencyDecimals: 3,
    timezone: 'Asia/Bahrain',
    marketHubAr: 'مدينة الذهب وسوق المنامة القديم',
    marketHubEn: 'Gold City & Manama Souq',
    workmanshipRangeAr: 'تتراوح المصنعية عادة بين 1.800 إلى 5.000 د.ب للجرام للذهب البحريني المشهور بنقائه.',
    workmanshipRangeEn: 'Making charges generally range from 1.800 to 5.000 BHD/g for hallmark-certified Bahraini gold.',
    taxContextAr: 'الذهب الاستثماري واللؤلؤ المشمولان بنسبة الصفر في ضريبة القيمة المضافة وفق الضوابط الرسمية، بينما تخضع المصنعية للضريبة المقررة.',
    taxContextEn: 'Qualifying investment gold is zero-rated, while retail making fees carry applicable local VAT.',
    localMarketNoteAr: 'يشتهر الذهب البحريني (عيار 21 وعيار 22) بفحص الدمغة الحكومي الإلزامي لجميع المشغولات المعروضة.',
    localMarketNoteEn: 'Bahraini 21K and 22K gold are renowned across the Gulf for mandatory government assaying on every piece.',
  },
  {
    slug: 'oman',
    nameAr: 'عُمان',
    nameEn: 'Oman',
    flag: '🇴🇲',
    region: 'arab',
    currencyCode: 'OMR',
    currencyNameAr: 'ريال عماني',
    currencyNameEn: 'Omani Rial',
    symbolNative: 'ر.ع',
    defaultExchangeRate: 0.385,
    popular: true,
    neighbors: ['uae', 'saudi-arabia', 'yemen'],
    popularKarat: '21K',
    currencyDecimals: 3,
    timezone: 'Asia/Muscat',
    marketHubAr: 'سوق مطرح للذهب والسيب (مسقط)',
    marketHubEn: 'Muttrah Gold Souq & Seeb (Muscat)',
    workmanshipRangeAr: 'تتراوح المصنعية بين 2.000 إلى 6.000 ر.ع للجرام وتزداد في الحلي العُمانية التراثية المتقنة.',
    workmanshipRangeEn: 'Making charges range from 2.000 to 6.000 OMR/g, higher for traditional handcrafted Omani designs.',
    taxContextAr: 'الذهب الاستثماري المؤهل يخضع لنسبة صفر بالمائة، وتطبق ضريبة القيمة المضافة 5% على المشغولات والمصنعية.',
    taxContextEn: 'Qualifying investment bullion is zero-rated; retail jewelry and making fees carry 5% VAT.',
    localMarketNoteAr: 'يتصدر عيارا 21 و22 تداولات الأفراد في سلطنة عُمان مع ارتباط مباشر بسعر الأونصة العالمي.',
    localMarketNoteEn: '21K and 22K gold anchor retail trading in Oman, priced directly off international spot.',
  },

  // ==========================================
  // 1B. Remaining Arab Countries (باقي الدول العربية)
  // ==========================================
  {
    slug: 'iraq',
    nameAr: 'العراق',
    nameEn: 'Iraq',
    flag: '🇮🇶',
    region: 'arab',
    currencyCode: 'IQD',
    currencyNameAr: 'دينار عراقي',
    currencyNameEn: 'Iraqi Dinar',
    symbolNative: 'د.ع',
    defaultExchangeRate: 1310,
    popular: true,
    neighbors: ['kuwait', 'saudi-arabia', 'jordan', 'syria', 'turkey'],
    popularKarat: '21K',
    currencyDecimals: 0,
    timezone: 'Asia/Baghdad',
    marketHubAr: 'سوق الشورجة والكاظمية والمنصور (بغداد) وسوق القلعة (أربيل)',
    marketHubEn: 'Shorja, Kadhimiya & Mansour Markets (Baghdad) & Erbil Gold Souk',
    workmanshipRangeAr: 'تختلف أجور الصياغة في العراق بحسب المنشأ (ذهب عراقي محلي أم مستورد خليجي وتركي) وتُسعر غالباً على الجرام أو المثقال (5 جرامات).',
    workmanshipRangeEn: 'Making charges in Iraq vary between locally crafted Iraqi pieces and imported Gulf or Turkish jewelry, quoted per gram or per 5g Mithqal.',
    taxContextAr: 'تخضع المشغولات المستوردة والمحلية لفحص ووسم الجهاز المركزي للتقييس والسيطرة النوعية، والأسعار المعروضة خام بدون أجور صياغة.',
    taxContextEn: 'Retail jewelry is subject to Central Organization for Standardization and Quality Control assay hallmarking; spot quotes exclude making fees.',
    localMarketNoteAr: 'يُتداول الذهب في العراق أساساً بعيار 21 ويُقاس بالمثقال (5 جرامات عيار 21) بجانب الجرام؛ وقد تختلف تسعيرة محلات الصاغة عن السعر المحسوب بالصرف الرسمي تبعاً لسعر صرف الدولار في السوق المحلي.',
    localMarketNoteEn: '21K is the primary standard in Iraq, quoted per Mithqal (5g of 21K) and per gram; retail bullion quotes reflect local market IQD/USD settlement which may diverge from official central bank FX.',
  },
  {
    slug: 'morocco',
    nameAr: 'المغرب',
    nameEn: 'Morocco',
    flag: '🇲🇦',
    region: 'arab',
    currencyCode: 'MAD',
    currencyNameAr: 'درهم مغربي',
    currencyNameEn: 'Moroccan Dirham',
    symbolNative: 'د.م',
    defaultExchangeRate: 9.85,
    popular: true,
    neighbors: ['algeria', 'spain', 'mauritania', 'tunisia'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'Africa/Casablanca',
    marketHubAr: 'قيسارية الحفاري والحبوس (الدار البيضاء) وأسواق فاس ومراكش وطنجة',
    marketHubEn: 'Haffari & Habous Markets (Casablanca), Fez, Marrakech & Tangier',
    workmanshipRangeAr: 'تُضاف مصنعية الحلي التقليدية والعصرية (من 50 إلى 180 د.م للجرام تقريباً حسب دقة الصياغة) فوق القيمة الخام للذهب.',
    workmanshipRangeEn: 'Retail craftsmanship fees (typically 50 to 180 MAD/g depending on traditional vs. modern design) apply above raw bullion value.',
    taxContextAr: 'تخضع المصوغات لرقابة ودمغة إدارة الجمارك والضرائب غير المباشرة الإلزامية والضرائب المطبقة على المشغولات.',
    taxContextEn: 'Jewelry is subject to mandatory Moroccan Customs & Indirect Tax Administration assay hallmarking and applicable local taxes.',
    localMarketNoteAr: 'يُعد عيار 18 (نقاء 750 بالألف - دمغة رأس الكبش) المعيار الرسمي السائد في تجارة المجوهرات بالمغرب، بينما يُستخدم عيار 24 للسبائك المرجعية.',
    localMarketNoteEn: '18K (750 fineness carrying the official customs hallmark) is the dominant retail jewelry standard across Morocco, with 24K used for bullion benchmarks.',
  },
  {
    slug: 'algeria',
    nameAr: 'الجزائر',
    nameEn: 'Algeria',
    flag: '🇩🇿',
    region: 'arab',
    currencyCode: 'DZD',
    currencyNameAr: 'دينار جزائري',
    currencyNameEn: 'Algerian Dinar',
    symbolNative: 'د.ج',
    defaultExchangeRate: 133.5,
    neighbors: ['morocco', 'tunisia', 'libya'],
    popularKarat: '18K',
    currencyDecimals: 0,
    timezone: 'Africa/Algiers',
    marketHubAr: 'أسواق الجزائر العاصمة ووهران وقسنطينة وباتنة',
    marketHubEn: 'Algiers, Oran, Constantine & Batna Gold Markets',
    workmanshipRangeAr: 'تختلف مصنعية الذهب في الجزائر بين المشغولات المحلية والذهب المستورد (الإيطالي والتركي) تبعاً لدقة التصميم.',
    workmanshipRangeEn: 'Making charges in Algeria vary significantly between domestic craftsmanship and imported Italian or Turkish 18K jewelry.',
    taxContextAr: 'تخضع المشغولات الذهبية لدمغة الضمان الحكومية الرسمية والرسوم الجبائية المقررة عند البيع بالتجزئة.',
    taxContextEn: 'Retail jewelry requires official state assay hallmarking (Garantie) and carries applicable statutory taxes and duties.',
    localMarketNoteAr: 'يسود عيار 18 (750) سوق الحلي في الجزائر؛ وتُحسب الأسعار المرجعية هنا وفق سعر الصرف الرسمي لبنك الجزائر، بينما قد تسعّر محلات المجوهرات وفق تداولات السوق المحلية الفعلية.',
    localMarketNoteEn: '18K (750 purity) dominates Algerian jewelry trade; spot equivalents here use official Bank of Algeria FX, whereas local retail quotes reflect domestic bullion supply and market FX.',
  },
  {
    slug: 'tunisia',
    nameAr: 'تونس',
    nameEn: 'Tunisia',
    flag: '🇹🇳',
    region: 'arab',
    currencyCode: 'TND',
    currencyNameAr: 'دينار تونسي',
    currencyNameEn: 'Tunisian Dinar',
    symbolNative: 'د.ت',
    defaultExchangeRate: 3.08,
    neighbors: ['algeria', 'libya', 'italy'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'Africa/Tunis',
    marketHubAr: 'سوق البركة بالمدينة العتيقة (تونس العاصمة) وأسواق صفاقس وسوسة',
    marketHubEn: 'Souk El Berka (Tunis Medina), Sfax & Sousse Gold Markets',
    workmanshipRangeAr: 'تُضاف كلفة الصياغة اليدوية أو الآلية على سعر الجرام الخام وتزيد في المصوغ التونسي التقليدي المتقن.',
    workmanshipRangeEn: 'Retail making charges are added onto raw gram value, with higher artisan premiums on traditional Tunisian bridal jewelry.',
    taxContextAr: 'تخضع جميع المصوغات لطابع مكتب الضمان التونسي الرسمي والمعاليم الجبائية المطبقة على المعادن النفيسة.',
    taxContextEn: 'All retail gold pieces require official Tunisian Assay Office (Bureau de la Garantie) hallmarking and statutory precious-metal duties.',
    localMarketNoteAr: 'يُعد عيار 18 المعيار الأكثر تداولاً في سوق المصوغ بتونس إلى جانب عيار 9 الاقتصادي وعيار 24 المرجعي.',
    localMarketNoteEn: '18K is the primary jewelry standard in Tunisia alongside 9K fashion pieces and 24K reference bullion.',
  },
  {
    slug: 'libya',
    nameAr: 'ليبيا',
    nameEn: 'Libya',
    flag: '🇱🇾',
    region: 'arab',
    currencyCode: 'LYD',
    currencyNameAr: 'دينار ليبي',
    currencyNameEn: 'Libyan Dinar',
    symbolNative: 'د.ل',
    defaultExchangeRate: 4.82,
    neighbors: ['egypt', 'tunisia', 'algeria', 'sudan'],
    popularKarat: '21K',
    currencyDecimals: 2,
    timezone: 'Africa/Tripoli',
    marketHubAr: 'سوق المشير والمدينة القديمة (طرابلس) وسوق الذهب ببنغازي ومصراتة',
    marketHubEn: 'Souk Al-Mushir (Tripoli), Benghazi & Misrata Gold Markets',
    workmanshipRangeAr: 'تتباين المصنعية بين الذهب الليبي المحلي والمشغولات الإيطالية والتركية المستوردة، وتنخفض في السبائك والذهب الكسر.',
    workmanshipRangeEn: 'Workmanship varies between local Libyan pieces and imported Italian/Turkish designs, with minimal spreads on scrap gold and bars.',
    taxContextAr: 'الأسعار الفورية المعروضة تمثل قيمة المعدن الخام وفق سعر الصرف المرجعي قبل إضافة المصنعية أو أي رسوم صرف مفروضة على النقد الأجنبي.',
    taxContextEn: 'Displayed spot equivalents reflect raw metal value at reference FX before retail workmanship or foreign-exchange surcharges.',
    localMarketNoteAr: 'يتصدر عيار 21 وعيار 18 سوق الذهب في ليبيا مع نشاط واسع لتداول الذهب الكسر؛ وتختلف أسعار محلات الصاغة الفعلية تبعاً لسعر صرف الدولار والرسوم المصرفية في السوق الموازية والمحلية.',
    localMarketNoteEn: '21K and 18K lead Libyan gold demand alongside active scrap trading; physical shop quotes reflect local market LYD/USD FX rates and banking FX levies rather than theoretical interbank FX alone.',
  },
  {
    slug: 'sudan',
    nameAr: 'السودان',
    nameEn: 'Sudan',
    flag: '🇸🇩',
    region: 'arab',
    currencyCode: 'SDG',
    currencyNameAr: 'جنيه سوداني',
    currencyNameEn: 'Sudanese Pound',
    symbolNative: 'ج.س',
    defaultExchangeRate: 601,
    neighbors: ['egypt', 'libya', 'ethiopia'],
    popularKarat: '21K',
    currencyDecimals: 0,
    timezone: 'Africa/Khartoum',
    marketHubAr: 'أسواق الذهب في أم درمان والخرطوم وبورتسودان وعطبرة',
    marketHubEn: 'Omdurman, Khartoum, Port Sudan & Atbara Gold Markets',
    workmanshipRangeAr: 'تُحتسب أجور الصياغة محلياً على المشغولات الذهبية (خصوصاً عيار 21)، وتنخفض في الذهب الخام والسبائك.',
    workmanshipRangeEn: 'Local making charges apply to 21K bridal and traditional jewelry, whereas raw gold and bullion bars trade closer to metal value.',
    taxContextAr: 'الأسعار المعروضة تمثل المعادل الحسابي الخام بسعر الصرف المرجعي غير شاملة المصنعية والدمغة والرسوم المحلية.',
    taxContextEn: 'Displayed figures represent raw spot equivalents at reference FX, excluding retail making fees, stamping, and local levies.',
    localMarketNoteAr: 'يُعد عيار 21 الأكثر رواجاً للادخار والزينة في السودان؛ ونظراً لتفاوت سعر صرف الجنيه السوداني بين السعر المصرفي المرجعي وسوق تداول الذهب الفعلي، يُنصح بمقارنة السعر العالمي بالدولار (XAU/USD) عند التسعير النقدي.',
    localMarketNoteEn: '21K is the benchmark karat in Sudan; due to wide spreads between reference banking SDG/USD rates and physical bullion market FX, buyers should benchmark against live USD spot (XAU/USD).',
  },
  {
    slug: 'yemen',
    nameAr: 'اليمن',
    nameEn: 'Yemen',
    flag: '🇾🇪',
    region: 'arab',
    currencyCode: 'YER',
    currencyNameAr: 'ريال يمني',
    currencyNameEn: 'Yemeni Rial',
    symbolNative: 'ر.ي',
    defaultExchangeRate: 250,
    neighbors: ['saudi-arabia', 'oman'],
    popularKarat: '21K',
    currencyDecimals: 0,
    timezone: 'Asia/Aden',
    marketHubAr: 'سوق الملح بصنعاء القديمة وأسواق الشيخ عثمان وكريتر (عدن) وتعز',
    marketHubEn: 'Sanaa Old City (Souk Al-Milh), Aden (Sheikh Othman & Crater) & Taiz',
    workmanshipRangeAr: 'تُضاف أجور المصنعية بحسب نوع الحلي اليمنية التقليدية أو الخليجية المستوردة، بينما تُتداول الجنيهات الذهبية بهامش أقل.',
    workmanshipRangeEn: 'Making charges depend on traditional Yemeni silver/gold craft vs. imported Gulf jewelry, with tighter spreads on gold coins.',
    taxContextAr: 'الأسعار المعروضة حسابية مرجعية لقيمة المعدن الخام قبل المصنعية ولا تمثل تسعيرة موحدة لمحلات الصرافة والصاغة.',
    taxContextEn: 'Displayed prices are raw theoretical spot equivalents before workmanship and do not represent a single unified retail quote.',
    localMarketNoteAr: 'يسود عيار 21 والجنيه الذهب في السوق اليمنية؛ وتختلف الأسعار النقدية بالريال اليمني جوهرياً بين مناطق التسعير المختلفة (صنعاء وعدن) تبعاً لاختلاف سعر صرف الريال المحلي مقابل الدولار والريال السعودي، لذا يُعتمد السعر بالدولار كمرجع موحد.',
    localMarketNoteEn: '21K gold and sovereign coins dominate Yemen; local YER cash prices differ substantially across monetary zones (Sanaa vs. Aden) due to divergent local FX rates against USD and SAR, making USD spot the primary anchor.',
  },
  {
    slug: 'palestine',
    nameAr: 'فلسطين',
    nameEn: 'Palestine',
    flag: '🇵🇸',
    region: 'arab',
    currencyCode: 'ILS',
    currencyNameAr: 'شيكل',
    currencyNameEn: 'Shekel',
    symbolNative: '₪',
    defaultExchangeRate: 3.72,
    neighbors: ['jordan', 'egypt', 'lebanon', 'syria'],
    popularKarat: '21K',
    currencyDecimals: 2,
    timezone: 'Asia/Hebron',
    marketHubAr: 'أسواق الذهب في رام الله ونابلس والخليل والقدس وغزة',
    marketHubEn: 'Ramallah, Nablus, Hebron, Jerusalem & Gaza Gold Markets',
    workmanshipRangeAr: 'تُحتسب المصنعية غالباً بالدينار الأردني أو الشيكل لكل جرام وفق فئة المشغولات المحلية أو المستوردة.',
    workmanshipRangeEn: 'Retail making fees are quoted per gram in either Jordanian Dinar (JOD) or Shekel (ILS) depending on jewelry origin.',
    taxContextAr: 'تخضع المشغولات الذهبية لفحص ودمغة مديرية المعادن الثمينة الفلسطينية المعتمدة لضمان مطابقة العيار.',
    taxContextEn: 'All retail gold jewelry is subject to official Palestinian Precious Metals Directorate assaying and hallmark stamps.',
    localMarketNoteAr: 'تتميز سوق الذهب في فلسطين بنظام التسعير المزدوج؛ إذ يُسعّر جرام الذهب عيار 21 والليرة الرشادي والإنجليزي تقليدياً بالدينار الأردني (JOD) إلى جانب الدفع والتسعير بالشيكل (ILS).',
    localMarketNoteEn: 'Palestinian gold markets operate on a dual-currency convention: 21K jewelry and Rashadi/English sovereign coins are traditionally quoted in Jordanian Dinar (JOD) alongside Shekel (ILS) settlement.',
  },
  {
    slug: 'syria',
    nameAr: 'سوريا',
    nameEn: 'Syria',
    flag: '🇸🇾',
    region: 'arab',
    currencyCode: 'SYP',
    currencyNameAr: 'ليرة سورية',
    currencyNameEn: 'Syrian Pound',
    symbolNative: 'ل.س',
    defaultExchangeRate: 13000,
    neighbors: ['jordan', 'lebanon', 'iraq', 'turkey'],
    popularKarat: '21K',
    currencyDecimals: 0,
    timezone: 'Asia/Damascus',
    marketHubAr: 'سوق الصاغة بالحميدية والحريقة (دمشق) وأسواق حلب وحمص واللاذقية',
    marketHubEn: 'Al-Hamidiyah & Hariqa Gold Souks (Damascus), Aleppo & Homs',
    workmanshipRangeAr: 'تُحدد أجور الصياغة والدمغة وفق نشرات الجمعية الحرفية للصياغة وصنع المجوهرات، وتنخفض نسبياً على الليرات والأونصات الذهبية.',
    workmanshipRangeEn: 'Craftsmanship and stamping charges follow Goldsmiths Syndicate schedules, with lower premiums on gold sovereign coins and ounce bars.',
    taxContextAr: 'تُدمغ المشغولات الذهبية والأونصات والليرات السورية بدمغة الجمعية الحرفية للصاغة، والأسعار المعروضة هنا خام بدون أجور صياغة ودمغة.',
    taxContextEn: 'Retail jewelry, Syrian gold coins, and bars carry official Goldsmiths Syndicate hallmarks; spot rates shown exclude making and stamp fees.',
    localMarketNoteAr: 'يُعد عيار 21 والليرة الذهبية السورية (8 جرامات عيار 21) المعيار الأوسع تداولاً؛ وتعتمد القيمة المعروضة على سعر الصرف المرجعي، بينما تتبع تسعيرة الصاغة اليومية سعر صرف الليرة الفعلي في السوق المحلية.',
    localMarketNoteEn: '21K gold and the 8g 21K Syrian Gold Lira are the primary retail benchmarks; displayed SYP equivalents use reference FX, whereas local shop quotes reflect domestic market SYP/USD rates.',
  },
  {
    slug: 'lebanon',
    nameAr: 'لبنان',
    nameEn: 'Lebanon',
    flag: '🇱🇧',
    region: 'arab',
    currencyCode: 'LBP',
    currencyNameAr: 'ليرة لبنانية',
    currencyNameEn: 'Lebanese Pound',
    symbolNative: 'ل.ل',
    defaultExchangeRate: 89500,
    neighbors: ['syria', 'palestine'],
    popularKarat: '21K',
    currencyDecimals: 0,
    timezone: 'Asia/Beirut',
    marketHubAr: 'أسواق برج حمود والحمرا ووسط بيروت وطرابلس وصيدا',
    marketHubEn: 'Bourj Hammoud, Hamra & Beirut Central Gold Markets, Tripoli & Sidon',
    workmanshipRangeAr: 'تُسعر أجور المصنعية في لبنان غالباً بالدولار الأمريكي النقدي للجرام (من 4 إلى 15 دولاراً للمشغولات) وتنخفض بوضوح في الأونصات والليرات.',
    workmanshipRangeEn: 'Making charges in Lebanon are predominantly quoted in cash USD per gram ($4–$15/g on jewelry) with tight premiums on Swiss ounces and sovereign coins.',
    taxContextAr: 'تُضاف المصنعية والضرائب المقررة على المشغولات عند الشراء الفعلي، بينما تُتداول السبائك والأونصات الاستثمارية على أساس السعر الفوري العالمي.',
    taxContextEn: 'Retail jewelry purchases include craftsmanship fees and applicable taxes, whereas investment ounces and coins track international USD spot.',
    localMarketNoteAr: 'تعتمد أسواق الذهب في لبنان التسعير والدفع بالدولار الأمريكي النقدي (USD) مرجعاً أساسياً للأونصات والليرات الإنجليزي والرشادي وعياري 21 و18، مع التحويل إلى الليرة اللبنانية وفق سعر السوق الفعلي (نحو 89,500 ل.ل/دولار).',
    localMarketNoteEn: 'Lebanese gold dealers price 24K ounces, sovereign coins, and 21K/18K jewelry primarily in cash USD, converting to LBP at the prevailing market exchange rate.',
  },
  {
    slug: 'somalia',
    nameAr: 'الصومال',
    nameEn: 'Somalia',
    flag: '🇸🇴',
    region: 'arab',
    currencyCode: 'SOS',
    currencyNameAr: 'شلن صومالي',
    currencyNameEn: 'Somali Shilling',
    symbolNative: 'Sh.So.',
    defaultExchangeRate: 571,
    neighbors: ['djibouti', 'yemen', 'kenya', 'ethiopia'],
    popularKarat: '21K',
    currencyDecimals: 0,
    timezone: 'Africa/Mogadishu',
    marketHubAr: 'سوق بكارة المركزي للذهب في مقديشو وأسواق هرجيسا وبوصاصو',
    marketHubEn: 'Bakara Central Gold Market (Mogadishu), Hargeisa & Bosaso',
    workmanshipRangeAr: 'تُسعر أجور المصنعية في أسواق الذهب الصومالية غالباً بالدولار الأمريكي النقدي للجرام (من 3 إلى 12 دولاراً للمشغولات المستوردة عيار 21 و22).',
    workmanshipRangeEn: 'Workmanship charges in Somali gold markets are typically quoted in USD per gram ($3–$12/g on imported 21K and 22K jewelry).',
    taxContextAr: 'الأسعار المعروضة تمثل القيمة المرجعية الخام للمعدن النفيس بالشلن الصومالي والدولار قبل إضافة أجور الصياغة ورسوم الاستيراد المحلية.',
    taxContextEn: 'Displayed spot benchmarks reflect raw metal parity in SOS and USD prior to retail making charges and local import duties.',
    localMarketNoteAr: 'تعتمد تجارة الذهب في مقديشو وهرجيسا التسعير الفعلي بالدولار الأمريكي عبر المحافظ الرقمية والنقدية إلى جانب المعادل بالشلن الصومالي، مع سيادة واضحة لعياري 21 و22 المستوردين من دبي والخليج.',
    localMarketNoteEn: 'Physical gold trading across Mogadishu and Hargeisa settles predominantly in USD (cash and mobile money) alongside SOS parity, led by Gulf-imported 21K and 22K jewelry.',
  },
  {
    slug: 'mauritania',
    nameAr: 'موريتانيا',
    nameEn: 'Mauritania',
    flag: '🇲🇷',
    region: 'arab',
    currencyCode: 'MRU',
    currencyNameAr: 'أوقية موريتانية',
    currencyNameEn: 'Ouguiya',
    symbolNative: 'UM',
    defaultExchangeRate: 39.5,
    neighbors: ['morocco', 'senegal', 'algeria'],
    popularKarat: '21K',
    currencyDecimals: 2,
    timezone: 'Africa/Nouakchott',
    marketHubAr: 'سوق الذهب المركزي في نواكشوط ونواذيبو',
    marketHubEn: 'Nouakchott Central Gold Market & Nouadhibou',
    workmanshipRangeAr: 'تُضاف مصنعية متفاوتة على الحلي المستوردة والمشغولات المحلية عيار 21 وعيار 18 فوق السعر الخام للأوقية الموريتانية.',
    workmanshipRangeEn: 'Making charges are added onto raw MRU metal value according to imported Gulf/Moroccan vs. local jewelry craftsmanship.',
    taxContextAr: 'الأسعار الفورية المعروضة تعبر عن قيمة المعدن الخام بالأوقية الموريتانية (MRU) قبل إضافة المصنعية والرسوم الجمركية أو الضريبية.',
    taxContextEn: 'Displayed spot prices reflect raw bullion value in Mauritanian Ouguiya (MRU) prior to retail making charges and import duties.',
    localMarketNoteAr: 'يتركز الطلب في سوق نواكشوط على عياري 21 و18 للمجوهرات والادخار العائلي، وتُحسب القيمة المرجعية مباشرة من سعر الأونصة العالمي وسعر صرف الأوقية.',
    localMarketNoteEn: '21K and 18K jewelry anchor household gold demand in Mauritania, benchmarked against global XAU/USD spot and live USD/MRU exchange rates.',
  },
  {
    slug: 'djibouti',
    nameAr: 'جيبوتي',
    nameEn: 'Djibouti',
    flag: '🇩🇯',
    region: 'arab',
    currencyCode: 'DJF',
    currencyNameAr: 'فرنك جيبوتي',
    currencyNameEn: 'Djiboutian Franc',
    symbolNative: 'ف.ج',
    defaultExchangeRate: 177.72,
    neighbors: ['somalia', 'yemen', 'saudi-arabia', 'ethiopia'],
    popularKarat: '21K',
    currencyDecimals: 0,
    timezone: 'Africa/Djibouti',
    marketHubAr: 'أسواق الذهب والمجوهرات في جيبوتي العاصمة (شارع 26 وسوق الرياض)',
    marketHubEn: 'Djibouti City Central Jewelry Markets (Rue 26 & Riyad Market)',
    workmanshipRangeAr: 'تُضاف أجور المصنعية التجارية على الحلي المستوردة من الخليج والهند عياري 21 و22 فوق السعر المرجعي الخام بالفرنك الجيبوتي.',
    workmanshipRangeEn: 'Retail making charges apply to imported Gulf and Indian 21K/22K jewelry above raw DJF spot metal value.',
    taxContextAr: 'تعبر الأسعار الفورية عن قيمة الذهب الخام القياسية بالفرنك الجيبوتي (DJF) قبل إضافة أجور الصياغة والرسوم المحلية.',
    taxContextEn: 'Displayed spot prices reflect raw precious-metal parity in Djiboutian Francs (DJF) before retail making fees and local duties.',
    localMarketNoteAr: 'يرتبط الفرنك الجيبوتي رسمياً بالدولار الأمريكي بسعر صرف ثابت (1 دولار = 177.721 فرنك جيبوتي)، مما يجعل حركة الذهب المحلية انعكاساً مباشراً وفورياً لأونصة الذهب العالمية XAU/USD.',
    localMarketNoteEn: 'Because the Djiboutian Franc maintains a fixed currency-board peg to the US Dollar (177.721 DJF/USD), local gold parity tracks global XAU/USD spot directly.',
  },
  {
    slug: 'comoros',
    nameAr: 'جزر القمر',
    nameEn: 'Comoros',
    flag: '🇰🇲',
    region: 'arab',
    currencyCode: 'KMF',
    currencyNameAr: 'فرنك قمري',
    currencyNameEn: 'Comorian Franc',
    symbolNative: 'ف.ق',
    defaultExchangeRate: 452.6,
    neighbors: ['somalia', 'djibouti', 'tanzania', 'kenya'],
    popularKarat: '18K',
    currencyDecimals: 0,
    timezone: 'Indian/Comoro',
    marketHubAr: 'سوق فولو فولو المركزي في موروني وأسواق أنجوان وموهيلي',
    marketHubEn: 'Volo Volo Market (Moroni), Anjouan & Moheli Gold Traders',
    workmanshipRangeAr: 'تُحتسب مصنعية الحلي التقليدية والمشغولات عياري 18 و21 (المعروفة في مناسبات الزواج الكبرى Anda) بحسب دقة الصياغة اليدوية.',
    workmanshipRangeEn: 'Craftsmanship charges on 18K and 21K ceremonial bridal jewelry (Grand Mariage / Anda) vary according to handwork complexity.',
    taxContextAr: 'الأسعار الفورية المعروضة تمثل القيمة الخام للمعدن النفيس بالفرنك القمري (KMF) قبل إضافة المصنعية والرسوم الجمركية.',
    taxContextEn: 'Displayed rates show raw bullion metal parity in Comorian Francs (KMF) excluding retail craftsmanship fees and import duties.',
    localMarketNoteAr: 'يرتبط الفرنك القمري رسمياً باليورو (1 يورو = 491.96775 فرنك قمري)، لذلك يتحدد السعر المرجعي للذهب في موروني وفق أونصة الذهب العالمية وسعر صرف اليورو والدولار.',
    localMarketNoteEn: 'The Comorian Franc is formally pegged to the Euro (491.96775 KMF/EUR), linking local Moroni gold benchmarks directly to XAU/USD and EUR/USD parity.',
  },

  // ==========================================
  // 2. Europe (أوروبا)
  // ==========================================
  {
    slug: 'france',
    nameAr: 'فرنسا',
    nameEn: 'France',
    flag: '🇫🇷',
    region: 'europe',
    currencyCode: 'EUR',
    currencyNameAr: 'يورو',
    currencyNameEn: 'Euro',
    symbolNative: '€',
    defaultExchangeRate: 0.92,
    popular: true,
    neighbors: ['germany', 'spain', 'italy', 'uk', 'switzerland', 'belgium'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'Europe/Paris',
  },
  {
    slug: 'germany',
    nameAr: 'ألمانيا',
    nameEn: 'Germany',
    flag: '🇩🇪',
    region: 'europe',
    currencyCode: 'EUR',
    currencyNameAr: 'يورو',
    currencyNameEn: 'Euro',
    symbolNative: '€',
    defaultExchangeRate: 0.92,
    popular: true,
    neighbors: ['europe', 'france', 'austria', 'switzerland', 'netherlands', 'poland'],
    popularKarat: '24K',
    currencyDecimals: 2,
    timezone: 'Europe/Berlin',
    marketHubAr: 'فرانكفورت وميونخ وبورصة الذهب الألمانية (Xetra-Gold / LBMA)',
    marketHubEn: 'Frankfurt, Munich & Xetra-Gold / German Bullion Dealers',
    workmanshipRangeAr: 'تُسعر سبائك الاستثمار المعتمدة (مثل Heraeus وDegussa) بعلاوة 1% إلى 4.5% فوق السعر الفوري باليورو، بينما تحمل مشغولات عياري 14 و18 هامش صياغة أكبر.',
    workmanshipRangeEn: 'Certified investment bars (e.g., Heraeus, Degussa) trade at 1%–4.5% dealer premiums over EUR spot, while 14K/18K jewelry carries higher craftsmanship fees.',
    taxContextAr: 'يُعفى ذهب الاستثمار المؤهل في ألمانيا (Anlagegold بنقاء >= 995 للسبائك و>= 900 للعملات) من ضريبة القيمة المضافة (0% Mehrwertsteuer بموجب §25c UStG)، بينما تخضع المجوهرات لضريبة 19%.',
    taxContextEn: 'Qualifying investment gold (Anlagegold >=995 bars or >=900 coins) is 0% VAT-exempt in Germany under §25c UStG, whereas retail jewelry carries 19% VAT.',
    localMarketNoteAr: 'تُعد ألمانيا من أكبر أسواق الادخار بالسبائك المادية في أوروبا؛ ويتحدد السعر باليورو مباشرة عبر قسمة XAU/USD على سعر صرف EUR/USD.',
    localMarketNoteEn: 'Germany is one of Europe’s largest physical bullion markets; local EUR gold pricing derives from XAU/USD divided by live EUR/USD.',
  },
  {
    slug: 'europe',
    nameAr: 'أوروبا (منطقة اليورو)',
    nameEn: 'Europe (Eurozone)',
    flag: '🇪🇺',
    region: 'europe',
    currencyCode: 'EUR',
    currencyNameAr: 'يورو',
    currencyNameEn: 'Euro',
    symbolNative: '€',
    defaultExchangeRate: 0.92,
    popular: true,
    neighbors: ['germany', 'france', 'italy', 'spain', 'switzerland', 'uk'],
    popularKarat: '24K',
    currencyDecimals: 2,
    timezone: 'Europe/Brussels',
    marketHubAr: 'أسواق السبائك في فرانكفورت وباريس وميلانو وفيينا',
    marketHubEn: 'Eurozone Bullion Centers (Frankfurt, Paris, Milan & Vienna)',
    workmanshipRangeAr: 'تتراوح علاوات السبائك الأوروبية الاستثمارية بين 1.5% و5% فوق سعر أوقية اليورو (XAU/EUR)، بينما تسود عيارات 18 و14 في المشغولات.',
    workmanshipRangeEn: 'Standard Eurozone investment bars carry 1.5%–5% dealer premiums over XAU/EUR spot, while 18K and 14K lead European retail jewelry.',
    taxContextAr: 'بموجب توجيه الاتحاد الأوروبي (EU Council Directive 2006/112/EC)، يُعفى ذهب الاستثمار النقي من ضريبة القيمة المضافة في دول منطقة اليورو، وتخضع المجوهرات لضريبة القيمة المضافة الوطنية.',
    taxContextEn: 'Under EU Council Directive 2006/112/EC, qualifying investment gold bullion is VAT-exempt across EU member states, whereas retail jewelry carries national VAT.',
    localMarketNoteAr: 'يعكس سعر الذهب في أوروبا باليورو التفاعل المباشر بين الأونصة العالمية XAU/USD وقوة اليورو مقابل الدولار EUR/USD وسياسات البنك المركزي الأوروبي (ECB).',
    localMarketNoteEn: 'European EUR gold prices track global XAU/USD adjusted by live EUR/USD parity and European Central Bank (ECB) monetary policy.',
  },
  {
    slug: 'italy',
    nameAr: 'إيطاليا',
    nameEn: 'Italy',
    flag: '🇮🇹',
    region: 'europe',
    currencyCode: 'EUR',
    currencyNameAr: 'يورو',
    currencyNameEn: 'Euro',
    symbolNative: '€',
    defaultExchangeRate: 0.92,
    popular: true,
    neighbors: ['france', 'switzerland', 'austria', 'spain'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'Europe/Rome',
  },
  {
    slug: 'spain',
    nameAr: 'إسبانيا',
    nameEn: 'Spain',
    flag: '🇪🇸',
    region: 'europe',
    currencyCode: 'EUR',
    currencyNameAr: 'يورو',
    currencyNameEn: 'Euro',
    symbolNative: '€',
    defaultExchangeRate: 0.92,
    popular: true,
    neighbors: ['france', 'portugal', 'italy', 'morocco'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'Europe/Madrid',
  },
  {
    slug: 'uk',
    nameAr: 'المملكة المتحدة',
    nameEn: 'United Kingdom',
    flag: '🇬🇧',
    region: 'europe',
    currencyCode: 'GBP',
    currencyNameAr: 'جنيه إسترليني',
    currencyNameEn: 'British Pound',
    symbolNative: '£',
    defaultExchangeRate: 0.77,
    popular: true,
    neighbors: ['france', 'germany', 'ireland', 'usa'],
    popularKarat: '22K',
    currencyDecimals: 2,
    timezone: 'Europe/London',
    marketHubAr: 'سوق لندن للسبائك (LBMA) وهاتون غاردن',
    marketHubEn: 'London Bullion Market (LBMA) & Hatton Garden',
  },
  {
    slug: 'switzerland',
    nameAr: 'سويسرا',
    nameEn: 'Switzerland',
    flag: '🇨🇭',
    region: 'europe',
    currencyCode: 'CHF',
    currencyNameAr: 'فرنك سويسري',
    currencyNameEn: 'Swiss Franc',
    symbolNative: 'CHF',
    defaultExchangeRate: 0.865,
    popular: true,
    neighbors: ['germany', 'france', 'italy', 'austria'],
    popularKarat: '24K',
    currencyDecimals: 2,
    timezone: 'Europe/Zurich',
    marketHubAr: 'مراكز المصافي السويسرية (زيورخ وتيتشينو وجنيف)',
    marketHubEn: 'Zurich, Geneva & Ticino Bullion Refineries',
  },
  {
    slug: 'turkey',
    nameAr: 'تركيا',
    nameEn: 'Turkey',
    flag: '🇹🇷',
    region: 'europe',
    currencyCode: 'TRY',
    currencyNameAr: 'ليرة تركية',
    currencyNameEn: 'Turkish Lira',
    symbolNative: '₺',
    defaultExchangeRate: 34.2,
    popular: true,
    neighbors: ['syria', 'iraq', 'greece', 'russia'],
    popularKarat: '22K',
    currencyDecimals: 2,
    timezone: 'Europe/Istanbul',
    marketHubAr: 'البازار الكبير (كابالي تشارشي - إسطنبول)',
    marketHubEn: 'Grand Bazaar (Kapali Carsi - Istanbul)',
  },
  {
    slug: 'russia',
    nameAr: 'روسيا',
    nameEn: 'Russia',
    flag: '🇷🇺',
    region: 'europe',
    currencyCode: 'RUB',
    currencyNameAr: 'روبل روسي',
    currencyNameEn: 'Russian Ruble',
    symbolNative: '₽',
    defaultExchangeRate: 96.5,
    neighbors: ['china', 'turkey', 'poland'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'Europe/Moscow',
  },
  {
    slug: 'netherlands',
    nameAr: 'هولندا',
    nameEn: 'Netherlands',
    flag: '🇳🇱',
    region: 'europe',
    currencyCode: 'EUR',
    currencyNameAr: 'يورو',
    currencyNameEn: 'Euro',
    symbolNative: '€',
    defaultExchangeRate: 0.92,
    neighbors: ['germany', 'belgium', 'uk'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'Europe/Amsterdam',
  },
  {
    slug: 'sweden',
    nameAr: 'السويد',
    nameEn: 'Sweden',
    flag: '🇸🇪',
    region: 'europe',
    currencyCode: 'SEK',
    currencyNameAr: 'كرونة سويدية',
    currencyNameEn: 'Swedish Krona',
    symbolNative: 'kr',
    defaultExchangeRate: 10.5,
    neighbors: ['norway', 'denmark', 'germany'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'Europe/Stockholm',
  },
  {
    slug: 'norway',
    nameAr: 'النرويج',
    nameEn: 'Norway',
    flag: '🇳🇴',
    region: 'europe',
    currencyCode: 'NOK',
    currencyNameAr: 'كرونة نرويجية',
    currencyNameEn: 'Norwegian Krone',
    symbolNative: 'kr',
    defaultExchangeRate: 10.9,
    neighbors: ['sweden', 'denmark', 'uk'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'Europe/Oslo',
  },
  {
    slug: 'denmark',
    nameAr: 'الدنمارك',
    nameEn: 'Denmark',
    flag: '🇩🇰',
    region: 'europe',
    currencyCode: 'DKK',
    currencyNameAr: 'كرونة دنماركية',
    currencyNameEn: 'Danish Krone',
    symbolNative: 'kr.',
    defaultExchangeRate: 6.88,
    neighbors: ['germany', 'sweden', 'norway'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'Europe/Copenhagen',
  },
  {
    slug: 'belgium',
    nameAr: 'بلجيكا',
    nameEn: 'Belgium',
    flag: '🇧🇪',
    region: 'europe',
    currencyCode: 'EUR',
    currencyNameAr: 'يورو',
    currencyNameEn: 'Euro',
    symbolNative: '€',
    defaultExchangeRate: 0.92,
    neighbors: ['france', 'germany', 'netherlands'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'Europe/Brussels',
  },
  {
    slug: 'austria',
    nameAr: 'النمسا',
    nameEn: 'Austria',
    flag: '🇦🇹',
    region: 'europe',
    currencyCode: 'EUR',
    currencyNameAr: 'يورو',
    currencyNameEn: 'Euro',
    symbolNative: '€',
    defaultExchangeRate: 0.92,
    neighbors: ['germany', 'switzerland', 'italy'],
    popularKarat: '24K',
    currencyDecimals: 2,
    timezone: 'Europe/Vienna',
  },
  {
    slug: 'poland',
    nameAr: 'بولندا',
    nameEn: 'Poland',
    flag: '🇵🇱',
    region: 'europe',
    currencyCode: 'PLN',
    currencyNameAr: 'زلوتي بولندي',
    currencyNameEn: 'Polish Zloty',
    symbolNative: 'zł',
    defaultExchangeRate: 4.0,
    neighbors: ['germany', 'russia', 'austria'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'Europe/Warsaw',
  },

  // ==========================================
  // 3. Asia (آسيا)
  // ==========================================
  {
    slug: 'china',
    nameAr: 'الصين',
    nameEn: 'China',
    flag: '🇨🇳',
    region: 'asia',
    currencyCode: 'CNY',
    currencyNameAr: 'يوان صيني',
    currencyNameEn: 'Chinese Yuan',
    symbolNative: '¥',
    defaultExchangeRate: 7.12,
    popular: true,
    neighbors: ['japan', 'south-korea', 'india', 'russia', 'singapore'],
    popularKarat: '24K',
    currencyDecimals: 2,
    timezone: 'Asia/Shanghai',
  },
  {
    slug: 'japan',
    nameAr: 'اليابان',
    nameEn: 'Japan',
    flag: '🇯🇵',
    region: 'asia',
    currencyCode: 'JPY',
    currencyNameAr: 'ين ياباني',
    currencyNameEn: 'Japanese Yen',
    symbolNative: '¥',
    defaultExchangeRate: 152.5,
    popular: true,
    neighbors: ['china', 'south-korea', 'usa'],
    popularKarat: '24K',
    currencyDecimals: 0,
    timezone: 'Asia/Tokyo',
  },
  {
    slug: 'south-korea',
    nameAr: 'كوريا الجنوبية',
    nameEn: 'South Korea',
    flag: '🇰🇷',
    region: 'asia',
    currencyCode: 'KRW',
    currencyNameAr: 'وون كوري',
    currencyNameEn: 'South Korean Won',
    symbolNative: '₩',
    defaultExchangeRate: 1380,
    popular: true,
    neighbors: ['japan', 'china'],
    popularKarat: '24K',
    currencyDecimals: 0,
    timezone: 'Asia/Seoul',
  },
  {
    slug: 'india',
    nameAr: 'الهند',
    nameEn: 'India',
    flag: '🇮🇳',
    region: 'asia',
    currencyCode: 'INR',
    currencyNameAr: 'روبية هندية',
    currencyNameEn: 'Indian Rupee',
    symbolNative: '₹',
    defaultExchangeRate: 84.1,
    popular: true,
    neighbors: ['china', 'pakistan', 'bangladesh', 'uae'],
    popularKarat: '22K',
    currencyDecimals: 2,
    timezone: 'Asia/Kolkata',
  },
  {
    slug: 'singapore',
    nameAr: 'سنغافورة',
    nameEn: 'Singapore',
    flag: '🇸🇬',
    region: 'asia',
    currencyCode: 'SGD',
    currencyNameAr: 'دولار سنغافوري',
    currencyNameEn: 'Singapore Dollar',
    symbolNative: 'S$',
    defaultExchangeRate: 1.32,
    neighbors: ['malaysia', 'indonesia', 'china'],
    popularKarat: '24K',
    currencyDecimals: 2,
    timezone: 'Asia/Singapore',
  },
  {
    slug: 'malaysia',
    nameAr: 'ماليزيا',
    nameEn: 'Malaysia',
    flag: '🇲🇾',
    region: 'asia',
    currencyCode: 'MYR',
    currencyNameAr: 'رينغيت ماليزي',
    currencyNameEn: 'Malaysian Ringgit',
    symbolNative: 'RM',
    defaultExchangeRate: 4.35,
    neighbors: ['singapore', 'indonesia', 'thailand'],
    popularKarat: '22K',
    currencyDecimals: 2,
    timezone: 'Asia/Kuala_Lumpur',
  },
  {
    slug: 'indonesia',
    nameAr: 'إندونيسيا',
    nameEn: 'Indonesia',
    flag: '🇮🇩',
    region: 'asia',
    currencyCode: 'IDR',
    currencyNameAr: 'روبية إندونيسية',
    currencyNameEn: 'Indonesian Rupiah',
    symbolNative: 'Rp',
    defaultExchangeRate: 15500,
    neighbors: ['malaysia', 'singapore', 'australia'],
    popularKarat: '24K',
    currencyDecimals: 0,
    timezone: 'Asia/Jakarta',
  },
  {
    slug: 'pakistan',
    nameAr: 'باكستان',
    nameEn: 'Pakistan',
    flag: '🇵🇰',
    region: 'asia',
    currencyCode: 'PKR',
    currencyNameAr: 'روبية باكستانية',
    currencyNameEn: 'Pakistani Rupee',
    symbolNative: 'Rs',
    defaultExchangeRate: 277.5,
    neighbors: ['india', 'china', 'iraq', 'saudi-arabia'],
    popularKarat: '22K',
    currencyDecimals: 0,
    timezone: 'Asia/Karachi',
  },
  {
    slug: 'thailand',
    nameAr: 'تايلاند',
    nameEn: 'Thailand',
    flag: '🇹🇭',
    region: 'asia',
    currencyCode: 'THB',
    currencyNameAr: 'بات تايلاندي',
    currencyNameEn: 'Thai Baht',
    symbolNative: '฿',
    defaultExchangeRate: 33.5,
    neighbors: ['malaysia', 'vietnam'],
    popularKarat: '24K',
    currencyDecimals: 2,
    timezone: 'Asia/Bangkok',
  },
  {
    slug: 'vietnam',
    nameAr: 'فيتنام',
    nameEn: 'Vietnam',
    flag: '🇻🇳',
    region: 'asia',
    currencyCode: 'VND',
    currencyNameAr: 'دونغ فيتنامي',
    currencyNameEn: 'Vietnamese Dong',
    symbolNative: '₫',
    defaultExchangeRate: 25300,
    neighbors: ['china', 'thailand'],
    popularKarat: '24K',
    currencyDecimals: 0,
    timezone: 'Asia/Ho_Chi_Minh',
  },
  {
    slug: 'philippines',
    nameAr: 'الفلبين',
    nameEn: 'Philippines',
    flag: '🇵🇭',
    region: 'asia',
    currencyCode: 'PHP',
    currencyNameAr: 'بيسو فلبيني',
    currencyNameEn: 'Philippine Peso',
    symbolNative: '₱',
    defaultExchangeRate: 58.2,
    neighbors: ['japan', 'singapore'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'Asia/Manila',
  },
  {
    slug: 'bangladesh',
    nameAr: 'بنغلاديش',
    nameEn: 'Bangladesh',
    flag: '🇧🇩',
    region: 'asia',
    currencyCode: 'BDT',
    currencyNameAr: 'تاكا بنغلاديشية',
    currencyNameEn: 'Bangladeshi Taka',
    symbolNative: '৳',
    defaultExchangeRate: 120.0,
    neighbors: ['india'],
    popularKarat: '22K',
    currencyDecimals: 0,
    timezone: 'Asia/Dhaka',
  },

  // ==========================================
  // 4. Africa (أفريقيا)
  // ==========================================
  {
    slug: 'south-africa',
    nameAr: 'جنوب أفريقيا',
    nameEn: 'South Africa',
    flag: '🇿🇦',
    region: 'africa',
    currencyCode: 'ZAR',
    currencyNameAr: 'راند جنوب أفريقي',
    currencyNameEn: 'South African Rand',
    symbolNative: 'R',
    defaultExchangeRate: 17.6,
    popular: true,
    neighbors: ['nigeria', 'kenya'],
    popularKarat: '22K',
    currencyDecimals: 2,
    timezone: 'Africa/Johannesburg',
  },
  {
    slug: 'nigeria',
    nameAr: 'نيجيريا',
    nameEn: 'Nigeria',
    flag: '🇳🇬',
    region: 'africa',
    currencyCode: 'NGN',
    currencyNameAr: 'نايرا نيجيرية',
    currencyNameEn: 'Nigerian Naira',
    symbolNative: '₦',
    defaultExchangeRate: 1650,
    neighbors: ['ghana', 'south-africa'],
    popularKarat: '18K',
    currencyDecimals: 0,
    timezone: 'Africa/Lagos',
  },
  {
    slug: 'kenya',
    nameAr: 'كينيا',
    nameEn: 'Kenya',
    flag: '🇰🇪',
    region: 'africa',
    currencyCode: 'KES',
    currencyNameAr: 'شلن كيني',
    currencyNameEn: 'Kenyan Shilling',
    symbolNative: 'KSh',
    defaultExchangeRate: 129.0,
    neighbors: ['somalia', 'ethiopia'],
    popularKarat: '22K',
    currencyDecimals: 0,
    timezone: 'Africa/Nairobi',
  },
  {
    slug: 'ghana',
    nameAr: 'غانا',
    nameEn: 'Ghana',
    flag: '🇬🇭',
    region: 'africa',
    currencyCode: 'GHS',
    currencyNameAr: 'سيدي غاني',
    currencyNameEn: 'Ghanaian Cedi',
    symbolNative: 'GH₵',
    defaultExchangeRate: 16.2,
    neighbors: ['nigeria', 'south-africa'],
    popularKarat: '22K',
    currencyDecimals: 2,
    timezone: 'Africa/Accra',
  },
  {
    slug: 'ethiopia',
    nameAr: 'إثيوبيا',
    nameEn: 'Ethiopia',
    flag: '🇪🇹',
    region: 'africa',
    currencyCode: 'ETB',
    currencyNameAr: 'بير إثيوبي',
    currencyNameEn: 'Ethiopian Birr',
    symbolNative: 'Br',
    defaultExchangeRate: 118.0,
    neighbors: ['sudan', 'kenya', 'somalia'],
    popularKarat: '21K',
    currencyDecimals: 2,
    timezone: 'Africa/Addis_Ababa',
  },

  // ==========================================
  // 5. North America (أمريكا الشمالية)
  // ==========================================
  {
    slug: 'usa',
    nameAr: 'الولايات المتحدة',
    nameEn: 'United States',
    flag: '🇺🇸',
    region: 'north-america',
    currencyCode: 'USD',
    currencyNameAr: 'دولار أمريكي',
    currencyNameEn: 'US Dollar',
    symbolNative: '$',
    defaultExchangeRate: 1.0,
    popular: true,
    neighbors: ['canada', 'mexico', 'uk', 'germany', 'japan'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'America/New_York',
    marketHubAr: 'بورصة كومكس (COMEX - نيويورك) ومنطقة دايموند ديستريكت',
    marketHubEn: 'COMEX Bullion Exchange & NYC Diamond District (New York)',
    workmanshipRangeAr: 'تتراوح علاوات السبائك الاستثمارية المعتمدة بين 1.5% إلى 5% فوق السعر الفوري، بينما تحمل المجوهرات (عيار 14 وعيار 18) هوامش تجزئة وتصميم أعلى.',
    workmanshipRangeEn: 'Certified bullion bars and sovereign coins carry 1.5%–5% dealer premiums over spot, while 14K and 18K retail jewelry includes higher design markups.',
    taxContextAr: 'تُعفى السبائك والعملات الذهبية الاستثمارية المؤهلة من ضريبة المبيعات في أكثر من 40 ولاية أمريكية (وفق حدود النقاء أو القيمة)، بينما تخضع المجوهرات لضريبة المبيعات المحلية لكل ولاية.',
    taxContextEn: 'Qualifying investment bullion and coins enjoy state sales-tax exemptions in over 40 US states, whereas retail gold jewelry is subject to state and local sales tax.',
    localMarketNoteAr: 'تُعد عقود كومكس بنيويورك والسعر الفوري بالدولار (XAU/USD) المرجع الأساسي لتسعير الذهب عالمياً؛ ويتصدر عيارا 14 و18 سوق المجوهرات الأمريكية بينما تتصدر عملات American Eagle (22K) وBuffalo (24K) والسبائك سوق الاستثمار.',
    localMarketNoteEn: 'New York COMEX futures and XAU/USD spot anchor global bullion discovery; 14K and 18K lead US retail jewelry while 22K American Gold Eagles, 24K Buffalos, and LBMA/COMEX bars lead investment.',
  },
  {
    slug: 'canada',
    nameAr: 'كندا',
    nameEn: 'Canada',
    flag: '🇨🇦',
    region: 'north-america',
    currencyCode: 'CAD',
    currencyNameAr: 'دولار كندي',
    currencyNameEn: 'Canadian Dollar',
    symbolNative: 'C$',
    defaultExchangeRate: 1.38,
    popular: true,
    neighbors: ['usa', 'mexico', 'uk'],
    popularKarat: '24K',
    currencyDecimals: 2,
    timezone: 'America/Toronto',
  },
  {
    slug: 'mexico',
    nameAr: 'المكسيك',
    nameEn: 'Mexico',
    flag: '🇲🇽',
    region: 'north-america',
    currencyCode: 'MXN',
    currencyNameAr: 'بيسو مكسيكي',
    currencyNameEn: 'Mexican Peso',
    symbolNative: 'Mex$',
    defaultExchangeRate: 19.8,
    neighbors: ['usa', 'brazil', 'argentina'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'America/Mexico_City',
  },

  // ==========================================
  // 6. South America (أمريكا الجنوبية)
  // ==========================================
  {
    slug: 'brazil',
    nameAr: 'البرازيل',
    nameEn: 'Brazil',
    flag: '🇧🇷',
    region: 'south-america',
    currencyCode: 'BRL',
    currencyNameAr: 'ريال برازيلي',
    currencyNameEn: 'Brazilian Real',
    symbolNative: 'R$',
    defaultExchangeRate: 5.7,
    popular: true,
    neighbors: ['argentina', 'colombia', 'chile'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'America/Sao_Paulo',
  },
  {
    slug: 'argentina',
    nameAr: 'الأرجنتين',
    nameEn: 'Argentina',
    flag: '🇦🇷',
    region: 'south-america',
    currencyCode: 'ARS',
    currencyNameAr: 'بيسو أرجنتيني',
    currencyNameEn: 'Argentine Peso',
    symbolNative: '$',
    defaultExchangeRate: 985.0,
    popular: true,
    neighbors: ['brazil', 'chile', 'peru'],
    popularKarat: '18K',
    currencyDecimals: 0,
    timezone: 'America/Argentina/Buenos_Aires',
  },
  {
    slug: 'colombia',
    nameAr: 'كولومبيا',
    nameEn: 'Colombia',
    flag: '🇨🇴',
    region: 'south-america',
    currencyCode: 'COP',
    currencyNameAr: 'بيسو كولومبي',
    currencyNameEn: 'Colombian Peso',
    symbolNative: '$',
    defaultExchangeRate: 4300,
    neighbors: ['brazil', 'peru'],
    popularKarat: '18K',
    currencyDecimals: 0,
    timezone: 'America/Bogota',
  },
  {
    slug: 'chile',
    nameAr: 'تشيلي',
    nameEn: 'Chile',
    flag: '🇨🇱',
    region: 'south-america',
    currencyCode: 'CLP',
    currencyNameAr: 'بيسو تشيلي',
    currencyNameEn: 'Chilean Peso',
    symbolNative: '$',
    defaultExchangeRate: 950.0,
    neighbors: ['argentina', 'brazil', 'peru'],
    popularKarat: '18K',
    currencyDecimals: 0,
    timezone: 'America/Santiago',
  },

  // ==========================================
  // 7. Oceania (أوقيانوسيا)
  // ==========================================
  {
    slug: 'australia',
    nameAr: 'أستراليا',
    nameEn: 'Australia',
    flag: '🇦🇺',
    region: 'oceania',
    currencyCode: 'AUD',
    currencyNameAr: 'دولار أسترالي',
    currencyNameEn: 'Australian Dollar',
    symbolNative: 'A$',
    defaultExchangeRate: 1.51,
    popular: true,
    neighbors: ['new-zealand', 'japan', 'singapore'],
    popularKarat: '24K',
    currencyDecimals: 2,
    timezone: 'Australia/Sydney',
  },
  {
    slug: 'new-zealand',
    nameAr: 'نيوزيلندا',
    nameEn: 'New Zealand',
    flag: '🇳🇿',
    region: 'oceania',
    currencyCode: 'NZD',
    currencyNameAr: 'دولار نيوزيلندي',
    currencyNameEn: 'New Zealand Dollar',
    symbolNative: 'NZ$',
    defaultExchangeRate: 1.66,
    neighbors: ['australia'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'Pacific/Auckland',
  },

  // ==========================================
  // 8. Rest of World (باقي دول العالم)
  // ==========================================
  {
    slug: 'iceland',
    nameAr: 'أيسلندا',
    nameEn: 'Iceland',
    flag: '🇮🇸',
    region: 'rest-of-world',
    currencyCode: 'ISK',
    currencyNameAr: 'كرونة أيسلندية',
    currencyNameEn: 'Icelandic Króna',
    symbolNative: 'kr',
    defaultExchangeRate: 137.5,
    neighbors: ['norway', 'uk'],
    popularKarat: '18K',
    currencyDecimals: 0,
    timezone: 'Atlantic/Reykjavik',
  },
  {
    slug: 'uruguay',
    nameAr: 'أوروغواي',
    nameEn: 'Uruguay',
    flag: '🇺🇾',
    region: 'rest-of-world',
    currencyCode: 'UYU',
    currencyNameAr: 'بيسو أوروغواياني',
    currencyNameEn: 'Uruguayan Peso',
    symbolNative: '$U',
    defaultExchangeRate: 41.5,
    neighbors: ['argentina', 'brazil'],
    popularKarat: '18K',
    currencyDecimals: 2,
    timezone: 'America/Montevideo',
  },
];

for (const c of ALL_COUNTRIES) {
  if (c.marketHubAr && !c.marketHub) c.marketHub = c.marketHubAr;
  if (c.workmanshipRangeAr && !c.workmanshipRange) c.workmanshipRange = c.workmanshipRangeAr;
  if (c.taxContextAr && !c.taxContext) c.taxContext = c.taxContextAr;
  if (c.localMarketNoteAr && !c.localMarketNote) c.localMarketNote = c.localMarketNoteAr;
}

export const getCountryBySlug = (slug: string): CountryInfo | undefined => {
  if (!slug) return undefined;
  const raw = slug.toLowerCase().trim().replace(/\/+$/, '');
  const aliasMap: Record<string, string> = {
    'united-states': 'usa',
    'us': 'usa',
    'america': 'usa',
    'united-kingdom': 'uk',
    'britain': 'uk',
    'great-britain': 'uk',
    'ksa': 'saudi-arabia',
    'emirates': 'uae',
  };
  const clean = aliasMap[raw] || raw;
  return ALL_COUNTRIES.find(
    (c) => c.slug.toLowerCase() === clean || c.currencyCode.toLowerCase() === clean
  );
};

/**
 * Returns ALL_COUNTRIES strictly ordered:
 * 1. مصر (egypt), 2. الإمارات (uae), 3. السعودية (saudi-arabia), 4. الأردن (jordan),
 * 5. الكويت (kuwait), 6. قطر (qatar), 7. البحرين (bahrain), 8. عُمان (oman),
 * then remaining Arab countries, then all remaining supported global countries.
 */
export const getOrderedCountries = (): CountryInfo[] => {
  const priorityMap = new Map<string, number>(
    PRIORITY_COUNTRY_SLUGS.map((slug, index) => [slug, index])
  );

  return [...ALL_COUNTRIES].sort((a, b) => {
    const pA = priorityMap.get(a.slug);
    const pB = priorityMap.get(b.slug);
    if (pA !== undefined && pB !== undefined) return pA - pB;
    if (pA !== undefined) return -1;
    if (pB !== undefined) return 1;
    if (a.region === 'arab' && b.region !== 'arab') return -1;
    if (a.region !== 'arab' && b.region === 'arab') return 1;
    return 0;
  });
};

export interface ResolvedCountryMarketMeta {
  popularKarat: '24K' | '22K' | '21K' | '18K';
  currencyDecimals: number;
  timezone: string;
  marketHub: string;
  marketHubAr: string;
  marketHubEn: string;
  workmanshipRange: string;
  workmanshipRangeAr: string;
  workmanshipRangeEn: string;
  taxContext: string;
  taxContextAr: string;
  taxContextEn: string;
  localMarketNote: string;
  localMarketNoteAr: string;
  localMarketNoteEn: string;
}

export const getCurrencyDecimals = (currencyCode: string, explicitDecimals?: number): number => {
  if (typeof explicitDecimals === 'number') return explicitDecimals;
  const code = currencyCode.toUpperCase();
  if (['KWD', 'BHD', 'OMR'].includes(code)) return 3;
  if (
    [
      'EGP',
      'IQD',
      'DZD',
      'SDG',
      'YER',
      'SYP',
      'LBP',
      'SOS',
      'DJF',
      'KMF',
      'JPY',
      'KRW',
      'IDR',
      'PKR',
      'VND',
      'BDT',
      'NGN',
      'KES',
      'ARS',
      'COP',
      'CLP',
      'ISK',
    ].includes(code)
  ) {
    return 0;
  }
  return 2;
};

export const formatCountryGoldPrice = (
  value: number,
  currencyCode: string,
  explicitDecimals?: number
): string => {
  if (!Number.isFinite(value)) return '0';
  const decimals = getCurrencyDecimals(currencyCode, explicitDecimals);
  if (decimals === 0) {
    return Math.round(value).toLocaleString('en-US');
  }
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};

export const getCountryMarketMeta = (country: CountryInfo): ResolvedCountryMarketMeta => {
  const popularKarat =
    country.popularKarat ||
    (country.region === 'arab'
      ? '21K'
      : country.region === 'asia'
      ? '24K'
      : '18K');

  const currencyDecimals = getCurrencyDecimals(country.currencyCode, country.currencyDecimals);

  const marketHubAr =
    country.marketHubAr ||
    country.marketHub ||
    `أسواق الذهب والسبائك المعتمدة في ${country.nameAr}`;
  const marketHubEn =
    country.marketHubEn || `Certified Bullion & Jewelry Markets in ${country.nameEn}`;
  const workmanshipRangeAr =
    country.workmanshipRangeAr ||
    country.workmanshipRange ||
    `تُحدد المصنعية في ${country.nameAr} حسب وزن القطعة ونوعها (مشغولات أم سبائك استثمارية)، وتكون في أدنى مستوياتها على السبائك القياسية.`;
  const workmanshipRangeEn =
    country.workmanshipRangeEn ||
    `Making charges in ${country.nameEn} vary by item weight and category, with certified investment bars carrying the lowest premiums.`;
  const taxContextAr =
    country.taxContextAr ||
    country.taxContext ||
    `الأسعار الفورية المعروضة تمثل القيمة الخام للمعدن النفيس بعملة ${country.currencyNameAr} (${country.currencyCode}) قبل إضافة أي ضرائب محلية أو رسوم دمغة ومصنعية.`;
  const taxContextEn =
    country.taxContextEn ||
    `Displayed spot rates reflect raw bullion metal value in ${country.currencyNameEn} (${country.currencyCode}) before local taxes, hallmarking, or retail making fees.`;
  const localMarketNoteAr =
    country.localMarketNoteAr ||
    country.localMarketNote ||
    `تُحسب أسعار الذهب في ${country.nameAr} مباشرة من سعر أونصة الذهب العالمي (XAU/USD) مقوماً بسعر صرف ${country.currencyNameAr} مقابل الدولار الأمريكي.`;
  const localMarketNoteEn =
    country.localMarketNoteEn ||
    `Gold prices in ${country.nameEn} are calculated directly from international XAU/USD spot multiplied by the live USD/${country.currencyCode} exchange rate.`;

  return {
    popularKarat,
    currencyDecimals,
    timezone: country.timezone || 'UTC',
    marketHub: marketHubAr,
    marketHubAr,
    marketHubEn,
    workmanshipRange: workmanshipRangeAr,
    workmanshipRangeAr,
    workmanshipRangeEn,
    taxContext: taxContextAr,
    taxContextAr,
    taxContextEn,
    localMarketNote: localMarketNoteAr,
    localMarketNoteAr,
    localMarketNoteEn,
  };
};

export interface LocalGoldUnitSpec {
  id: string;
  labelAr: string;
  labelEn: string;
  grams: number;
  purityRatio: number; // e.g., 21/24 = 0.875, 24/24 = 1.0, 18/24 = 0.75, 0.900 for Louis d'Or
  karatBadgeAr: string;
  karatBadgeEn: string;
  noteAr: string;
  noteEn: string;
}

/**
 * Returns authentic traditional gold coins and local weight benchmarks for each market
 * (e.g., Egyptian 8g/4g/2g Gold Pound, Iraqi 5g Mithqal, Jordanian/Palestinian 7g Rashadi & 8g English Lira,
 * Gulf 8g Coin & 11.66g Tola, Maghreb Louis d'Or & 18K/750 benchmarks).
 * All values compute pure spot metal equivalence (gram24 * purityRatio * grams) with zero synthetic spreads.
 */
export const getCountryLocalGoldUnits = (country: CountryInfo): LocalGoldUnitSpec[] => {
  const slug = (country?.slug || '').toLowerCase();

  if (slug === 'egypt') {
    return [
      {
        id: 'eg-pound-8g',
        labelAr: 'الجنيه الذهب المصري (8 جرام)',
        labelEn: 'Egyptian Gold Pound (8g)',
        grams: 8,
        purityRatio: 21 / 24,
        karatBadgeAr: 'عيار 21 (875)',
        karatBadgeEn: '21K (875)',
        noteAr: 'يعادل 7 جرامات ذهب صافي عيار 24 قبل مصنعية التغليف والدمغة',
        noteEn: 'Contains 7g fine 24K gold prior to minting/packaging fee',
      },
      {
        id: 'eg-half-pound-4g',
        labelAr: 'نصف الجنيه الذهب (4 جرام)',
        labelEn: 'Half Gold Pound (4g)',
        grams: 4,
        purityRatio: 21 / 24,
        karatBadgeAr: 'عيار 21 (875)',
        karatBadgeEn: '21K (875)',
        noteAr: 'وحدة ادخار متوسطة السيولة في سوق الصاغة المصري',
        noteEn: 'Popular mid-size savings coin in Egypt Sagha',
      },
      {
        id: 'eg-quarter-pound-2g',
        labelAr: 'ربع الجنيه الذهب (2 جرام)',
        labelEn: 'Quarter Gold Pound (2g)',
        grams: 2,
        purityRatio: 21 / 24,
        karatBadgeAr: 'عيار 21 (875)',
        karatBadgeEn: '21K (875)',
        noteAr: 'خيار ادخار شهري صغير بعيار 21 القياسي',
        noteEn: 'Entry-level 21K gold coin weight',
      },
    ];
  }

  if (slug === 'iraq') {
    return [
      {
        id: 'iq-mithqal-5g',
        labelAr: 'مثقال الذهب العراقي القياسي (5 جرام)',
        labelEn: 'Iraqi Gold Mithqal (5g 21K)',
        grams: 5,
        purityRatio: 21 / 24,
        karatBadgeAr: 'عيار 21 (875)',
        karatBadgeEn: '21K (875)',
        noteAr: 'وحدة التسعير الرئيسية في أسواق الشورجة والنجف وأربيل (5 جرام عيار 21 خام)',
        noteEn: 'Primary pricing unit across Baghdad, Najaf & Erbil gold markets (5g of 21K)',
      },
      {
        id: 'iq-half-mithqal',
        labelAr: 'نصف مثقال ذهب عراقي (2.5 جرام)',
        labelEn: 'Half Iraqi Mithqal (2.5g 21K)',
        grams: 2.5,
        purityRatio: 21 / 24,
        karatBadgeAr: 'عيار 21 (875)',
        karatBadgeEn: '21K (875)',
        noteAr: 'نصف مثقال قياسي قبل أجور الصياغة للذهب العراقي أو الخليجي',
        noteEn: 'Half mithqal raw spot equivalent before making charges',
      },
      {
        id: 'iq-lira-8g',
        labelAr: 'الليرة الذهبية عيار 21 (8 جرام)',
        labelEn: 'Gold Sovereign Lira (8g 21K)',
        grams: 8,
        purityRatio: 21 / 24,
        karatBadgeAr: 'عيار 21 (875)',
        karatBadgeEn: '21K (875)',
        noteAr: 'مسكوك ذهبي ادخاري متداول بجانب السبائك',
        noteEn: 'Standard 8g 21K gold coin raw metal value',
      },
    ];
  }

  if (slug === 'jordan' || slug === 'palestine') {
    return [
      {
        id: 'lev-rashadi-7g',
        labelAr: 'الليرة الذهب الرشادي (7 جرام)',
        labelEn: 'Rashadi Gold Lira (7g 21K)',
        grams: 7,
        purityRatio: 21 / 24,
        karatBadgeAr: 'عيار 21 (875)',
        karatBadgeEn: '21K (875)',
        noteAr: 'تزن 7 جرامات عيار 21 خام (تُضاف أجور السك عند الشراء من محلات الصاغة)',
        noteEn: 'Standard 7.0g 21K Rashadi sovereign raw metal value',
      },
      {
        id: 'lev-english-8g',
        labelAr: 'الليرة الذهب الإنجليزي (8 جرام)',
        labelEn: 'English Gold Lira (8g 21K)',
        grams: 8,
        purityRatio: 21 / 24,
        karatBadgeAr: 'عيار 21 (875)',
        karatBadgeEn: '21K (875)',
        noteAr: 'تزن 8 جرامات عيار 21 خام وفق معيار نقابة الصاغة',
        noteEn: 'Standard 8.0g 21K English sovereign raw metal value',
      },
      {
        id: 'lev-half-lira-4g',
        labelAr: 'نصف ليرة ذهبية إنجليزي (4 جرام)',
        labelEn: 'Half English Lira (4g 21K)',
        grams: 4,
        purityRatio: 21 / 24,
        karatBadgeAr: 'عيار 21 (875)',
        karatBadgeEn: '21K (875)',
        noteAr: 'وحدة ادخار وإهداء شائعة بعيار 21',
        noteEn: '4.0g 21K half-sovereign raw equivalent',
      },
    ];
  }

  if (slug === 'syria' || slug === 'lebanon') {
    return [
      {
        id: 'lev2-lira-8g',
        labelAr: 'الليرة الذهبية عيار 21 (8 جرام)',
        labelEn: 'Gold Lira Coin (8g 21K)',
        grams: 8,
        purityRatio: 21 / 24,
        karatBadgeAr: 'عيار 21 (875)',
        karatBadgeEn: '21K (875)',
        noteAr: 'المسكوك الذهبي الأوسع تداولاً للادخار العائلي (8 جرام عيار 21 خام)',
        noteEn: 'Widely traded 8g 21K savings coin raw value',
      },
      {
        id: 'lev2-half-lira-4g',
        labelAr: 'نصف ليرة ذهبية (4 جرام)',
        labelEn: 'Half Gold Lira (4g 21K)',
        grams: 4,
        purityRatio: 21 / 24,
        karatBadgeAr: 'عيار 21 (875)',
        karatBadgeEn: '21K (875)',
        noteAr: 'نصف ليرة عيار 21 قبل أجور السك والصياغة',
        noteEn: '4g 21K half-lira raw bullion value',
      },
      {
        id: 'lev2-ounce-31g',
        labelAr: 'الأونصة الذهبية السويسرية (31.10 جرام)',
        labelEn: 'Fine Gold Troy Ounce (31.10g 24K)',
        grams: TROY_OUNCE_GRAMS,
        purityRatio: 1,
        karatBadgeAr: 'عيار 24 (999.9)',
        karatBadgeEn: '24K (999.9)',
        noteAr: 'سبيكة الأونصة الاستثمارية الخالصة (31.1035 جم)',
        noteEn: '31.1035g 24K investment bullion ounce',
      },
    ];
  }

  if (['saudi-arabia', 'uae', 'kuwait', 'qatar', 'bahrain', 'oman'].includes(slug)) {
    return [
      {
        id: 'gcc-pound-21k',
        labelAr: 'الجنيه الذهب الخليجي (8 جرام عيار 21)',
        labelEn: 'Gulf Gold Sovereign (8g 21K)',
        grams: 8,
        purityRatio: 21 / 24,
        karatBadgeAr: 'عيار 21 (875)',
        karatBadgeEn: '21K (875)',
        noteAr: 'قيمة الذهب الخام لوزن 8 جرامات عيار 21 قبل المصنعية والضريبة',
        noteEn: 'Raw metal value for 8g of 21K gold before making fees/VAT',
      },
      {
        id: 'gcc-pound-22k',
        labelAr: 'جنيه ذهب عيار 22 (8 جرام عيار 22)',
        labelEn: '22K Gold Coin (8g 22K)',
        grams: 8,
        purityRatio: 22 / 24,
        karatBadgeAr: 'عيار 22 (916.7)',
        karatBadgeEn: '22K (916.7)',
        noteAr: 'شائع في أسواق دبي والخليج للمشغولات والمسكوكات عالية النقاء',
        noteEn: 'Common across Dubai & GCC bullion souks (916.7 fineness)',
      },
      {
        id: 'gcc-tola-24k',
        labelAr: 'تولة الذهب القياسية (11.6638 جرام)',
        labelEn: 'Gold Tola Bar (11.6638g 24K)',
        grams: 11.6638038,
        purityRatio: 1,
        karatBadgeAr: 'عيار 24 (999.9)',
        karatBadgeEn: '24K (999.9)',
        noteAr: 'وحدة التولة التقليدية المتداولة في سبائك الخليج (Ten Tola / 1 Tola)',
        noteEn: 'Traditional bullion Tola weight traded across Gulf gold hubs',
      },
    ];
  }

  if (['morocco', 'algeria', 'tunisia'].includes(slug)) {
    return [
      {
        id: 'maghreb-louis-dor',
        labelAr: 'قطعة اللويز الذهبي القياسية (6.45 جرام)',
        labelEn: 'Louis d’Or / 20-Franc Gold Coin (6.45g)',
        grams: 6.45161,
        purityRatio: 0.9,
        karatBadgeAr: 'نقاء 900 (21.6K)',
        karatBadgeEn: '900 Fine (21.6K)',
        noteAr: 'المعادل المعدني الخام لقطعة اللويز التاريخية (5.806 جم ذهب خالص)',
        noteEn: 'Raw bullion content of a classic 6.45g 900-fine Louis d’Or coin',
      },
      {
        id: 'maghreb-10g-18k',
        labelAr: '10 جرامات ذهب عيار 18 مدموغ (750)',
        labelEn: '10 Grams of Hallmarked 18K Gold (750)',
        grams: 10,
        purityRatio: 18 / 24,
        karatBadgeAr: 'عيار 18 (750)',
        karatBadgeEn: '18K (750)',
        noteAr: 'العيار الرسمي السائد في أسواق المغرب والجزائر وتونس قبل أجور الصياغة',
        noteEn: 'Dominant legal jewelry hallmark standard across Maghreb markets',
      },
      {
        id: 'maghreb-20g-24k',
        labelAr: 'سبيكة ادخارية 20 جرام عيار 24',
        labelEn: '20g Fine Gold Bullion Bar (24K)',
        grams: 20,
        purityRatio: 1,
        karatBadgeAr: 'عيار 24 (999.9)',
        karatBadgeEn: '24K (999.9)',
        noteAr: 'قيمة الذهب الخالص عيار 24 للادخار طويل الأجل',
        noteEn: 'Pure 24K bullion bar spot equivalent',
      },
    ];
  }

  return [
    {
      id: 'std-pound-8g',
      labelAr: 'الجنيه / المسكوك الذهبي (8 جرام عيار 21)',
      labelEn: 'Gold Sovereign Coin (8g 21K)',
      grams: 8,
      purityRatio: 21 / 24,
      karatBadgeAr: 'عيار 21 (875)',
      karatBadgeEn: '21K (875)',
      noteAr: 'قيمة الذهب الخام لوزن 8 جرامات عيار 21 قبل المصنعية',
      noteEn: 'Raw metal value of 8g 21K gold coin excluding minting premium',
    },
    {
      id: 'std-tola-24k',
      labelAr: 'تولة الذهب (11.6638 جرام عيار 24)',
      labelEn: 'Gold Tola (11.6638g 24K)',
      grams: 11.6638038,
      purityRatio: 1,
      karatBadgeAr: 'عيار 24 (999.9)',
      karatBadgeEn: '24K (999.9)',
      noteAr: 'وحدة التولة العالمية من الذهب الخالص عيار 24',
      noteEn: 'Standard 11.6638g pure 24K gold Tola equivalent',
    },
    {
      id: 'std-half-oz-24k',
      labelAr: 'نصف أونصة ذهب (15.55 جرام عيار 24)',
      labelEn: 'Half Troy Ounce Gold (15.55g 24K)',
      grams: TROY_OUNCE_GRAMS / 2,
      purityRatio: 1,
      karatBadgeAr: 'عيار 24 (999.9)',
      karatBadgeEn: '24K (999.9)',
      noteAr: 'نصف أونصة ترويسية قياسية من الذهب النقي',
      noteEn: 'Half troy ounce (15.5517g) pure 24K gold spot value',
    },
  ];
};

// ==========================================
// Genuine Country Gold API & FX Rate Fetchers (Zero EGP Conversion)
// ==========================================

export interface CountryGoldApiQuote {
  slug: string;
  currencyCode: string;
  spotUsd: number;
  fxRate: number;
  karats?: Record<string, { price?: number; buy?: number; sell?: number }>;
  ounceLocal?: number;
  goldPoundLocal?: number;
  taxDisclaimer: string;
  source: string;
  updatedAt: string;
}

const fxCache: {
  rates: Record<string, number> | null;
  fetchedAt: number;
  inFlight: Promise<Record<string, number> | null> | null;
} = {
  rates: null,
  fetchedAt: 0,
  inFlight: null,
};

const countryQuoteCache = new Map<
  string,
  { quote: CountryGoldApiQuote; fetchedAt: number }
>();
const countryQuoteInFlight = new Map<string, Promise<CountryGoldApiQuote | null>>();

export async function fetchGlobalFxRates(): Promise<Record<string, number> | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  const now = Date.now();
  if (fxCache.rates && now - fxCache.fetchedAt < 60_000) {
    return fxCache.rates;
  }
  if (fxCache.inFlight) return fxCache.inFlight;

  fxCache.inFlight = (async () => {
    try {
      const res = await fetch('/api/markets/fx-rates', {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return fxCache.rates;
      const data = await res.json();
      if (data && typeof data.rates === 'object' && data.rates !== null) {
        const cleanRates: Record<string, number> = {};
        for (const [k, v] of Object.entries(data.rates)) {
          const num = Number(v);
          if (Number.isFinite(num) && num > 0) {
            cleanRates[k.toUpperCase()] = num;
          }
        }
        if (Object.keys(cleanRates).length > 0) {
          fxCache.rates = cleanRates;
          fxCache.fetchedAt = Date.now();
          return cleanRates;
        }
      }
    } catch {
      // Fallback gracefully when backend route is unreachable
    } finally {
      fxCache.inFlight = null;
    }
    return fxCache.rates;
  })();

  return fxCache.inFlight;
}

export async function fetchCountryGoldQuote(
  slug: string
): Promise<CountryGoldApiQuote | null> {
  if (!slug || typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  const key = slug.toLowerCase().trim();
  const cached = countryQuoteCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < 45_000) {
    return cached.quote;
  }
  const existing = countryQuoteInFlight.get(key);
  if (existing) return existing;

  const req = (async () => {
    try {
      const res = await fetch(`/api/markets/gold-country/${encodeURIComponent(key)}`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || data.ok === false) return null;

      const fxCandidate = Number(
        data.fxRate ??
          data.exchangeRate ??
          data.rate ??
          data.usdRate ??
          data.country?.exchangeRate ??
          data.pricing?.fxRate
      );
      const spotCandidate = Number(
        data.spotUsdPerOunce ??
          data.spotUsd ??
          data.xauUsd ??
          data.goldSpotUsd ??
          data.spotPriceUsd ??
          data.pricesUsd?.ounce ??
          data.prices?.ounceUsd ??
          data.ounceUsd
      );

      if (!Number.isFinite(fxCandidate) || fxCandidate <= 0) return null;

      const rawKarats =
        data.karats ?? data.prices?.karats ?? data.gramPrices ?? data.prices ?? undefined;
      let parsedKarats:
        | Record<string, { price?: number; buy?: number; sell?: number }>
        | undefined;

      if (rawKarats && typeof rawKarats === 'object') {
        parsedKarats = {};
        for (const [k, val] of Object.entries(rawKarats)) {
          const digits = String(k).replace(/[^0-9]/g, '');
          if (!digits) continue;
          const normKey = digits + 'K';
          if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
            parsedKarats[normKey] = { price: val };
          } else if (val && typeof val === 'object') {
            const vObj = val as Record<string, unknown>;
            const p = Number(vObj.price ?? vObj.mid ?? vObj.sell ?? vObj.buy);
            const b = Number(vObj.buy ?? vObj.buyPrice);
            const s = Number(vObj.sell ?? vObj.sellPrice);
            parsedKarats[normKey] = {
              price: Number.isFinite(p) && p > 0 ? p : undefined,
              buy: Number.isFinite(b) && b > 0 ? b : undefined,
              sell: Number.isFinite(s) && s > 0 ? s : undefined,
            };
          }
        }
      }

      const ounceVal = Number(data.ounce ?? data.prices?.ounce);
      const poundVal = Number(
        data.goldPound ?? data.prices?.goldPound ?? data.prices?.pound
      );

      const quote: CountryGoldApiQuote = {
        slug: key,
        currencyCode: String(
          data.currencyCode ?? data.currency ?? data.country?.currencyCode ?? ''
        ).toUpperCase(),
        spotUsd: Number.isFinite(spotCandidate) && spotCandidate > 0 ? spotCandidate : 0,
        fxRate: fxCandidate,
        karats: parsedKarats,
        ounceLocal: Number.isFinite(ounceVal) && ounceVal > 0 ? ounceVal : undefined,
        goldPoundLocal: Number.isFinite(poundVal) && poundVal > 0 ? poundVal : undefined,
        taxDisclaimer: String(data.taxDisclaimer || TAX_STAMP_DISCLAIMER_AR),
        source: String(data.source || 'XAU/USD Spot + Live FX'),
        updatedAt: String(data.updatedAt ?? data.timestamp ?? new Date().toISOString()),
      };

      countryQuoteCache.set(key, { quote, fetchedAt: Date.now() });
      return quote;
    } catch {
      return null;
    } finally {
      countryQuoteInFlight.delete(key);
    }
  })();

  countryQuoteInFlight.set(key, req);
  return req;
}

/**
 * Normalizes Arabic & Latin strings so searching "الاردن", "امارات", "عمان", "uae", "sar" works instantaneously.
 */
export function normalizeCountrySearchText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip Arabic diacritics (e.g. عُمان -> عمان)
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

export interface CountryFaqItem {
  q: string;
  a: string;
}

/**
 * Pure shared Country FAQ builder used identically by React UI (CountryFAQSection),
 * SSR semantic HTML (seoPrerenderEngine), and JSON-LD FAQPage schema (server.ts & CountryGoldPrices).
 */
export function buildCountryFaqs(params: {
  country: CountryData;
  metalType: 'gold' | 'silver';
  gramPriceLocal: number;
  secondaryGramPriceLocal?: number;
  isAr: boolean;
}): CountryFaqItem[] {
  const { country, metalType, gramPriceLocal, secondaryGramPriceLocal, isAr } = params;
  const isGold = metalType === 'gold';
  const meta = getCountryMarketMeta(country);

  if (isGold) {
    const hasLiveVal = gramPriceLocal > 0;
    const p24 = hasLiveVal
      ? formatCountryGoldPrice(gramPriceLocal, country.currencyCode, country.currencyDecimals)
      : '';
    const g21Val =
      typeof secondaryGramPriceLocal === 'number' && secondaryGramPriceLocal > 0
        ? secondaryGramPriceLocal
        : gramPriceLocal * (21 / 24);
    const p21 = g21Val > 0
      ? formatCountryGoldPrice(g21Val, country.currencyCode, country.currencyDecimals)
      : '';

    const primaryUnit = getCountryLocalGoldUnits(country)[0];
    const unitVal =
      hasLiveVal && primaryUnit
        ? formatCountryGoldPrice(
            gramPriceLocal * primaryUnit.purityRatio * primaryUnit.grams,
            country.currencyCode,
            country.currencyDecimals
          )
        : '';

    if (isAr) {
      return [
        {
          q: `كم سعر جرام الذهب عيار 21 وعيار 24 اليوم في ${country.nameAr}؟`,
          a: hasLiveVal
            ? `يبلغ السعر المرجعي الخام لجرام الذهب عيار 24 اليوم في ${country.nameAr} نحو ${p24} ${country.symbolNative} (${country.currencyCode})، بينما يبلغ السعر المرجعي لجرام الذهب عيار 21 نحو ${p21} ${country.symbolNative}. ${TAX_STAMP_DISCLAIMER_AR}`
            : `يُحدّث سعر جرام الذهب عيار 24 وعيار 21 اليوم في ${country.nameAr} بعملة ${country.currencyNameAr} (${country.currencyCode}) لحظة بلحظة وفق الأونصة العالمية XAU/USD وسعر الصرف الحي. ${TAX_STAMP_DISCLAIMER_AR}`,
        },
        {
          q: `كم سعر ${primaryUnit.labelAr} اليوم في ${country.nameAr}؟`,
          a: hasLiveVal
            ? `يسجل السعر المرجعي الخام لـ ${primaryUnit.labelAr} (${primaryUnit.karatBadgeAr}) في ${country.nameAr} نحو ${unitVal} ${country.symbolNative} (${country.currencyCode}). ${primaryUnit.noteAr}.`
            : `يُحسب السعر الخام لـ ${primaryUnit.labelAr} (${primaryUnit.karatBadgeAr}) بضرب سعر الجرام المرجعي في الوزن الصافي (${primaryUnit.grams} جرام). ${primaryUnit.noteAr}.`,
        },
        {
          q: `كيف يتم حساب سعر الذهب المحلي في ${country.nameAr} مقارنة بالسعر العالمي؟`,
          a: `يُستخرج السعر المرجعي المحلي بقسمة سعر أونصة الذهب الفوري العالمي (XAU/USD) على 31.1035 جرام ثم ضرب الناتج في سعر صرف الدولار مقابل ${country.currencyNameAr} (${country.currencyCode}). ${meta.localMarketNoteAr}`,
        },
        {
          q: `ما هو العيار الأكثر تداولاً في سوق الذهب في ${country.nameAr}؟`,
          a: `يُعد عيار ${meta.popularKarat.replace('K', '')} العيار الأوسع سيولة وتداولاً في ${country.nameAr} (${meta.marketHubAr})، يليه عيار 24 في السبائك الاستثمارية المعتمدة.`,
        },
        {
          q: `كيف تُحسب المصنعية والدمغة والضريبة عند الشراء من الصاغة في ${country.nameAr}؟`,
          a: `${meta.workmanshipRangeAr} ${meta.taxContextAr}`,
        },
        {
          q: `لماذا تختلف أسعار محلات الصاغة الفعلية عن السعر الفوري المحسوب؟`,
          a: `يمثل السعر المعروض هنا القيمة الفورية الخام للمعدن النفيس دون هوامش التجزئة، بينما تضيف محلات الصاغة والمجوهرات فارق البيع والشراء، أجور المصنعية، رسوم الدمغة الرسمية، والضرائب المقررة محلياً.`,
        },
      ];
    }

    return [
      {
        q: `What is the price of 24K and 21K gold per gram today in ${country.nameEn}?`,
        a: hasLiveVal
          ? `Today's calculated raw spot equivalent in ${country.nameEn} is approximately ${p24} ${country.currencyCode} per gram for 24K pure gold and ${p21} ${country.currencyCode} per gram for 21K gold. ${TAX_STAMP_DISCLAIMER_EN}`
          : `24K and 21K gold prices in ${country.nameEn} (${country.currencyCode}) refresh continuously from live XAU/USD spot and USD/${country.currencyCode} exchange rates. ${TAX_STAMP_DISCLAIMER_EN}`,
      },
      {
        q: `What is the raw spot value of ${primaryUnit.labelEn} in ${country.nameEn}?`,
        a: hasLiveVal
          ? `The raw precious-metal equivalent for ${primaryUnit.labelEn} (${primaryUnit.karatBadgeEn}) in ${country.nameEn} is approximately ${unitVal} ${country.currencyCode}. ${primaryUnit.noteEn}.`
          : `${primaryUnit.labelEn} (${primaryUnit.karatBadgeEn}) is valued directly from its exact ${primaryUnit.grams}g weight and purity ratio against live ${country.currencyCode} spot. ${primaryUnit.noteEn}.`,
      },
      {
        q: `How are local gold prices in ${country.nameEn} (${country.currencyCode}) calculated?`,
        a: `Local spot equivalents are derived by dividing the live international gold spot ounce (XAU/USD) by 31.1034768 grams and multiplying by the live USD/${country.currencyCode} exchange rate. ${meta.localMarketNoteEn}`,
      },
      {
        q: `Which gold karat is most popular in ${country.nameEn}?`,
        a: `${meta.popularKarat} is the primary retail standard across ${country.nameEn} (${meta.marketHubEn}), alongside 24K (999.9) certified bullion bars for long-term savings.`,
      },
      {
        q: `How do workmanship fees and taxes apply to gold in ${country.nameEn}?`,
        a: `${meta.workmanshipRangeEn} ${meta.taxContextEn}`,
      },
      {
        q: `Why do retail jewelry shop quotes differ from the raw spot equivalent?`,
        a: `Spot equivalents reflect pure theoretical bullion metal value, whereas physical goldsmith and retail shop buy/sell prices incorporate dealer bid-ask spreads, craftsmanship making charges, official assay stamps, and applicable local taxes.`,
      },
    ];
  }

  const hasSilverVal = gramPriceLocal > 0;
  const s999 = hasSilverVal ? gramPriceLocal.toFixed(2) : '';
  const g925Val =
    typeof secondaryGramPriceLocal === 'number' && secondaryGramPriceLocal > 0
      ? secondaryGramPriceLocal
      : gramPriceLocal * 0.925;
  const s925 = g925Val > 0 ? g925Val.toFixed(2) : '';

  if (isAr) {
    return [
      {
        q: `كم سعر جرام الفضة عيار 999 وعيار 925 اليوم في ${country.nameAr}؟`,
        a: hasSilverVal
          ? `يسجل السعر المرجعي الخام لجرام الفضة النقية عيار 999 في ${country.nameAr} نحو ${s999} ${country.symbolNative} (${country.currencyCode})، بينما يسجل جرام الفضة الإسترليني عيار 925 نحو ${s925} ${country.symbolNative}. ${TAX_STAMP_DISCLAIMER_AR}`
          : `يُحدّث سعر جرام الفضة عيار 999 وعيار 925 في ${country.nameAr} (${country.currencyCode}) مباشرة من أونصة الفضة العالمية XAG/USD. ${TAX_STAMP_DISCLAIMER_AR}`,
      },
      {
        q: `كيف يُحسب سعر الفضة في ${country.nameAr} بعملة ${country.currencyNameAr}؟`,
        a: `يُشتق السعر الخام مباشرة من سعر أونصة الفضة الفورية عالمياً (XAG/USD) مقسوماً على 31.1035 جرام ومضروباً في سعر الصرف الفوري لعملة ${country.currencyNameAr} (${country.currencyCode}).`,
      },
      {
        q: `ما الفرق بين فضة عيار 999 وفضة عيار 925 الإسترليني؟`,
        a: `تتكون الفضة عيار 999 من معدن نقي بنسبة 99.9% وتُخصص للسبائك والادخار، بينما تحتوي الفضة الإسترليني عيار 925 على 92.5% فضة نقية و7.5% نحاس لمنح الحلي والمجوهرات صلابة ومتانة أعلى.`,
      },
      {
        q: `لماذا تزيد أسعار الفضة في محلات المجوهرات عن السعر الخام؟`,
        a: `ترتفع تكلفة المصنعية النسبية في المشغولات الفضية مقارنة بوزن المعدن الخام نظراً لكلفة التشكيل اليدوي والدمغ والضريبة المحلية، في حين تظل السبائك الكبيرة (مثل 500 جرام و1 كيلو) الأقرب للسعر الفوري.`,
      },
    ];
  }

  return [
    {
      q: `What is the price of 999 fine silver and 925 sterling silver per gram in ${country.nameEn}?`,
      a: hasSilverVal
        ? `Today's calculated spot equivalent in ${country.nameEn} is ${s999} ${country.currencyCode}/g for 999 fine silver and ${s925} ${country.currencyCode}/g for 925 sterling silver. ${TAX_STAMP_DISCLAIMER_EN}`
        : `999 fine silver and 925 sterling silver prices in ${country.nameEn} (${country.currencyCode}) derive directly from live global XAG/USD spot. ${TAX_STAMP_DISCLAIMER_EN}`,
    },
    {
      q: `How are local silver prices in ${country.nameEn} (${country.currencyCode}) calculated?`,
      a: `Silver benchmarks are calculated directly from live international spot silver (XAG/USD) divided by 31.1034768 grams per troy ounce and converted at the live USD/${country.currencyCode} rate.`,
    },
    {
      q: `What is the difference between 999 fine silver and 925 sterling silver?`,
      a: `999 fine silver is 99.9% pure bullion used for investment bars and coins, while 925 sterling silver alloys 92.5% silver with 7.5% copper for durable everyday jewelry.`,
    },
    {
      q: `Why do retail silver jewelry prices exceed raw spot value?`,
      a: `Retail silver items include artisan making charges, hallmarking fees, dealer spreads, and applicable local VAT/sales taxes, whereas 500g and 1kg investment bars trade closest to spot.`,
    },
  ];
}
