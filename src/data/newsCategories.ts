import { 
  Coins, 
  CircleDollarSign, 
  TrendingUp, 
  Bitcoin, 
  BarChart3, 
  LineChart, 
  Flame, 
  Wind, 
  Landmark, 
  Building2, 
  Globe2, 
  Zap, 
  Activity, 
  PieChart, 
  GraduationCap, 
  Compass, 
  FileText, 
  Layers,
  Shield,
  BarChart2
} from 'lucide-react';

export interface NewsSubcategory {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  iconName: string;
  color: string;
  accentColor?: string;
  badgeAr?: string;
  badgeEn?: string;
  order: number;
  seoTitleAr?: string;
  seoTitleEn?: string;
  seoDescriptionAr?: string;
  seoDescriptionEn?: string;
  keywordsAr?: string[];
  keywordsEn?: string[];
  aliases?: string[];
}

export const NEWS_MAIN_SECTION_NAME_AR = 'الأخبار والتحليلات العاجلة';
export const NEWS_MAIN_SECTION_NAME_EN = 'Urgent News & Financial Analysis';

/**
 * 10 Core Official GoldPulse Live News Categories
 * Designed for institutional precious metals intelligence, local gold souks, and global macroeconomic coverage.
 */
export const NEWS_SUBCATEGORIES: NewsSubcategory[] = [
  {
    id: 'breaking-gold',
    slug: 'breaking-gold',
    nameAr: 'أخبار الذهب العاجلة',
    nameEn: 'Breaking Gold News',
    descriptionAr: 'تغطية حية وفورية على مدار الساعة لقفزات وهبوط أسعار الذهب والقرارات المؤثرة على سوق الصاغة لحظياً.',
    descriptionEn: '24/7 breaking updates on gold spot price surges, flash drops, and immediate market-moving developments.',
    iconName: 'Zap',
    color: '#C9A24B',
    accentColor: '#DFBE6F',
    badgeAr: 'عاجل ⚡',
    badgeEn: 'Breaking ⚡',
    order: 1,
    seoTitleAr: 'أخبار الذهب العاجلة اليوم | تغطية لحظية لأسعار الذهب والأسواق',
    seoTitleEn: 'Breaking Gold News Today | Live Spot Gold Price Alerts & Updates',
    seoDescriptionAr: 'تابع أحدث أخبار الذهب العاجلة لحظة بلحظة: قفزات أسعار الأونصة، تحركات الصاغة، والإنذارات السعرية الفورية على منصة نبض الذهب مباشر.',
    seoDescriptionEn: 'Get real-time breaking news on gold prices, spot rate movements, flash rallies, and urgent bullion market alerts on GoldPulse Live.',
    keywordsAr: ['أخبار الذهب العاجلة', 'سعر الذهب الآن', 'عاجل الذهب', 'قفزة الذهب', 'بورصة الذهب'],
    keywordsEn: ['breaking gold news', 'live gold price', 'gold alert', 'spot gold surge', 'gold market update'],
    aliases: ['gold', 'urgent', 'breaking', 'breaking-news', 'gold-news']
  },
  {
    id: 'egypt-local-gold',
    slug: 'egypt-local-gold',
    nameAr: 'أسعار الذهب في مصر',
    nameEn: 'Egypt Local Gold Market',
    descriptionAr: 'تغطية متخصصة لأسعار الذهب في مصر، عيار 21 و24 و18، سعر الجنيه الذهب، المصنعية وسوق الصاغة بالجنيه المصري.',
    descriptionEn: 'Dedicated coverage of Egyptian gold markets, 21k/24k/18k prices, gold sovereign pound, and jewelry workshops in EGP.',
    iconName: 'Coins',
    color: '#C9A24B',
    accentColor: '#DFBE6F',
    badgeAr: 'سوق الصاغة',
    badgeEn: 'Cairo Bourse',
    order: 2,
    seoTitleAr: 'أسعار الذهب في مصر وسوق الصاغة | تحديث مباشر لعيار 21 و24 والجنيه الذهب',
    seoTitleEn: 'Egypt Gold Price & Local Market | Live 21K, 24K & Gold Pound Rates',
    seoDescriptionAr: 'أسعار الذهب في مصر اليوم لحظة بلحظة: سعر جرام عيار 21 وعيار 24، الجنيه الذهب، مصنعية الصاغة، وحركة التداول في سوق الصاغة المصرية.',
    seoDescriptionEn: 'Live Egyptian gold prices in EGP: 21 Karat, 24 Karat, Egyptian gold pound, jewelry making fees, and Cairo market updates.',
    keywordsAr: ['أسعار الذهب في مصر', 'عيار 21 اليوم', 'عيار 24', 'سعر الجنيه الذهب', 'سوق الصاغة مصر'],
    keywordsEn: ['egypt gold price', 'gold 21k egypt', 'gold pound egypt', 'cairo gold souk', 'egypt gold market'],
    aliases: ['egypt', 'egypt_stocks', 'cairo-gold', 'local-gold', 'egypt-gold']
  },
  {
    id: 'arab-markets',
    slug: 'arab-markets',
    nameAr: 'الأسواق العربية والخليجية',
    nameEn: 'Arab & GCC Markets',
    descriptionAr: 'أسعار الذهب وأسواق السبائك في السعودية، الإمارات، الكويت، قطر، وباقي الدول العربية وأسواق الخليج العربي.',
    descriptionEn: 'Gold rates, retail bullion, and gold souk developments across Saudi Arabia, UAE, Kuwait, Qatar, and Arab nations.',
    iconName: 'Globe',
    color: '#D4D7DE',
    accentColor: '#B0B5BF',
    badgeAr: 'الخليج والعرب',
    badgeEn: 'Arab & GCC',
    order: 3,
    seoTitleAr: 'أسعار الذهب في الأسواق العربية والخليجية | السعودية والإمارات والكويت',
    seoTitleEn: 'Arab & GCC Gold Markets | Saudi Arabia, UAE, Kuwait & Gulf Rates',
    seoDescriptionAr: 'تغطية شاملة لأسواق الذهب في الخليج والدول العربية: أسعار الذهب في الرياض ودبي والكويت، تداولات السبائك والعملات الذهبية.',
    seoDescriptionEn: 'Comprehensive coverage of Arab and GCC gold markets: retail prices, bullion shops, and bullion demand across Saudi Arabia, UAE, and the Gulf.',
    keywordsAr: ['ذهب السعودية', 'ذهب الإمارات دبي', 'سعر الذهب في الكويت', 'أسواق الخليج', 'سبائك الذهب الخليج'],
    keywordsEn: ['saudi gold price', 'uae gold rate', 'dubai gold souk', 'kuwait gold', 'gcc bullion market'],
    aliases: ['arab', 'gcc', 'gulf', 'saudi', 'uae', 'gulf-gold']
  },
  {
    id: 'global-spot-metals',
    slug: 'global-spot-metals',
    nameAr: 'البورصة العالمية والمعادن الفورية',
    nameEn: 'Global Spot Metals',
    descriptionAr: 'تداولات أونصة الذهب الفورية (XAU/USD)، العقود الآجلة في بورصة كومكس (COMEX)، ولندن للمعادن الثمينة (LBMA).',
    descriptionEn: 'Spot gold (XAU/USD), COMEX futures, LBMA fixings, and high-frequency international trading action.',
    iconName: 'LineChart',
    color: '#C9A24B',
    accentColor: '#8C6A22',
    badgeAr: 'كومكس ونيويورك',
    badgeEn: 'COMEX & Spot',
    order: 4,
    seoTitleAr: 'البورصة العالمية والمعادن الفورية | أونصة الذهب وعقود كومكس XAU/USD',
    seoTitleEn: 'Global Spot Metals & XAU/USD | Live COMEX Futures & London Fix',
    seoDescriptionAr: 'تحليلات البورصة العالمية لأسعار أونصة الذهب والمعادن الفورية: شاشات التداول العالمية، عقود نيويورك ولندن، وسيولة الصناديق الاستثمارية.',
    seoDescriptionEn: 'Follow global spot gold prices (XAU/USD), COMEX gold futures, LBMA spot auctions, and worldwide precious metals trading volume.',
    keywordsAr: ['أونصة الذهب', 'سعر الذهب الفوري', 'بورصة كومكس', 'XAUUSD', 'عقود الذهب العالمية'],
    keywordsEn: ['spot gold price', 'xau usd live', 'comex gold futures', 'lbma gold fix', 'global precious metals'],
    aliases: ['spot', 'metals', 'commodities', 'global-metals', 'xau-usd']
  },
  {
    id: 'central-banks-fed',
    slug: 'central-banks-fed',
    nameAr: 'البنوك المركزية والفيدرالي',
    nameEn: 'Central Banks & Fed',
    descriptionAr: 'قرارات الفائدة من الفيدرالي الأمريكي والبنك المركزي الأوروبي، واحتياطيات الذهب السيادية لدى البنوك المركزية العالمية.',
    descriptionEn: 'Federal Reserve interest rate decisions, ECB & BoE policy moves, and sovereign central bank gold reserve accumulations.',
    iconName: 'Shield',
    color: '#D4D7DE',
    accentColor: '#8A8F99',
    badgeAr: 'السياسة النقدية',
    badgeEn: 'Monetary Policy',
    order: 5,
    seoTitleAr: 'قرارات الفيدرالي والبنوك المركزية واحتياطيات الذهب السيادية',
    seoTitleEn: 'Central Banks & Federal Reserve | Interest Rates & Sovereign Gold Reserves',
    seoDescriptionAr: 'تأثير قرارات الفائدة للفيدرالي الأمريكي ومشتريات البنوك المركزية للذهب على مسار أسعار المعادن الثمينة العالمية.',
    seoDescriptionEn: 'Federal Reserve rate cuts, FOMC statements, and central bank bullion reserve purchases driving international gold valuations.',
    keywordsAr: ['الفيدرالي الأمريكي', 'سعر الفائدة', 'احتياطي الذهب المركزي', 'جيروم باول', 'مشتريات البنوك المركزية'],
    keywordsEn: ['federal reserve gold', 'fed rate decision', 'central bank gold reserves', 'monetary policy gold', 'fomc gold impact'],
    aliases: ['central_banks', 'fed', 'interest-rates', 'fomc', 'monetary-policy']
  },
  {
    id: 'inflation-and-usd',
    slug: 'inflation-and-usd',
    nameAr: 'التضخم والدولار وعوائد السندات',
    nameEn: 'Inflation, USD & Yields',
    descriptionAr: 'مؤشر الدولار الأمريكي (DXY)، بيانات التضخم ومؤشر أسعار المستهلكين (CPI)، وعوائد سندات الخزانة الأمريكية وتأثيرها على الذهب.',
    descriptionEn: 'US Dollar Index (DXY), CPI inflation reports, and Treasury bond yields as principal macro drivers of gold.',
    iconName: 'BarChart2',
    color: '#C8CBD2',
    accentColor: '#8A8F99',
    badgeAr: 'مؤشر الدولار',
    badgeEn: 'DXY & CPI',
    order: 6,
    seoTitleAr: 'التضخم ومؤشر الدولار وعوائد السندات الأمريكية | أثرها على الذهب',
    seoTitleEn: 'Inflation, US Dollar (DXY) & Treasury Yields | Macro Gold Analysis',
    seoDescriptionAr: 'رصد العلاقة العكسية بين مؤشر الدولار وعوائد السندات الأمريكية وأسعار الذهب، مع تغطية بيانات التضخم والوظائف والنمو الاقتصادي.',
    seoDescriptionEn: 'Track US Dollar Index movements, CPI & PCE inflation prints, Treasury yields, and macroeconomic data shaping gold trends.',
    keywordsAr: ['مؤشر الدولار DXY', 'التضخم الأمريكي CPI', 'عوائد السندات', 'الذهب والدولار', 'البيانات الاقتصادية'],
    keywordsEn: ['us dollar index dxy', 'cpi inflation gold', 'treasury yields gold', 'dollar gold correlation', 'macro economics'],
    aliases: ['inflation', 'forex', 'usd', 'economy', 'yields', 'dxy']
  },
  {
    id: 'silver-and-platinum',
    slug: 'silver-and-platinum',
    nameAr: 'الفضة والبلاتين والبلاديوم',
    nameEn: 'Silver, Platinum & Palladium',
    descriptionAr: 'أسعار الفضة الفورية، نسبة الذهب إلى الفضة (GSR)، والطلب الصناعي والاستثماري على البلاتين والبلاديوم.',
    descriptionEn: 'Spot silver prices, Gold-to-Silver ratio (GSR), and industrial-investment demand for platinum and palladium.',
    iconName: 'Layers',
    color: '#D4D7DE',
    accentColor: '#8A8F99',
    badgeAr: 'معادن ثمينة',
    badgeEn: 'Precious Metals',
    order: 7,
    seoTitleAr: 'أسعار الفضة والبلاتين والبلاديوم | نسبة الذهب للفضة والطلب الصناعي',
    seoTitleEn: 'Silver, Platinum & Palladium Prices | Gold-Silver Ratio & Industrial Demand',
    seoDescriptionAr: 'متابعة حية لأسعار الفضة الفورية والبلاتين والبلاديوم: نسبة الذهب إلى الفضة، سبائك الفضة الاستثمارية، والطلب على الطاقة الخضراء.',
    seoDescriptionEn: 'Live spot silver, platinum, and palladium prices. Track gold-to-silver ratio trends, bullion bars, and industrial technology usage.',
    keywordsAr: ['سعر الفضة اليوم', 'نسبة الذهب للفضة', 'سعر البلاتين', 'البلاديوم', 'سبائك الفضة'],
    keywordsEn: ['silver spot price', 'gold silver ratio', 'platinum prices', 'palladium bullion', 'white metals'],
    aliases: ['silver', 'platinum', 'palladium', 'white-metals']
  },
  {
    id: 'mining-and-supply',
    slug: 'mining-and-supply',
    nameAr: 'التعدين والمعروض العالمي',
    nameEn: 'Mining & Global Supply',
    descriptionAr: 'تكاليف استخراج الذهب (AISC)، إنتاج كبرى شركات التعدين العالمية، ومعدلات المعروض وإعادة التدوير.',
    descriptionEn: 'All-in Sustaining Costs (AISC), output from top mining conglomerates, scrap recycling, and physical bullion supply.',
    iconName: 'Layers',
    color: '#C9A24B',
    accentColor: '#8C6A22',
    badgeAr: 'إنتاج ومناجم',
    badgeEn: 'Mining & Mines',
    order: 8,
    seoTitleAr: 'تعدين الذهب والمعروض العالمي | إنتاج المناجم وتكاليف الاستخراج',
    seoTitleEn: 'Gold Mining & Global Supply | Mine Output, AISC & Physical Supply',
    seoDescriptionAr: 'تقارير استخراج الذهب واكتشافات المناجم وتكاليف الإنتاج لشركات التعدين الكبرى حول العالم ومعدلات معروض الذهب الفعلي.',
    seoDescriptionEn: 'Global gold mining trends, mine supply reports, AISC production costs, and exploration updates from leading producers.',
    keywordsAr: ['تعدين الذهب', 'مناجم الذهب', 'معروض الذهب العالمي', 'شركات التعدين', 'تكلفة إنتاج الأونصة AISC'],
    keywordsEn: ['gold mining news', 'mine production', 'global gold supply', 'mining aisc cost', 'gold recycling'],
    aliases: ['mining', 'supply', 'production', 'mines', 'miners', 'stocks']
  },
  {
    id: 'forecasts-and-institutional',
    slug: 'forecasts-and-institutional',
    nameAr: 'توقعات البنوك والمؤسسات',
    nameEn: 'Institutional Forecasts',
    descriptionAr: 'أهداف وتوقعات أسعار الذهب من بنوك غولدمان ساكس، جي بي مورغان، بنك أوف أمريكا، ومجلس الذهب العالمي (WGC).',
    descriptionEn: 'Price targets and target horizons from Goldman Sachs, JP Morgan, BofA, Citi, and the World Gold Council.',
    iconName: 'Compass',
    color: '#D4D7DE',
    accentColor: '#B0B5BF',
    badgeAr: 'توقعات وول ستريت',
    badgeEn: 'Wall Street',
    order: 9,
    seoTitleAr: 'توقعات أسعار الذهب من البنوك والمؤسسات العالمية | غولدمان ساكس وجي بي مورغان',
    seoTitleEn: 'Institutional Gold Price Forecasts | Goldman Sachs, JP Morgan & WGC Targets',
    seoDescriptionAr: 'أحدث توقعات البنوك العالمية لأسعار أونصة الذهب في 2025-2026: سيناريوهات الصعود والهبوط، تقارير مجلس الذهب العالمي وبيوت الخبرة.',
    seoDescriptionEn: 'Institutional forecasts and target predictions for gold by Goldman Sachs, JP Morgan, UBS, and the World Gold Council.',
    keywordsAr: ['توقعات أسعار الذهب', 'توقعات غولدمان ساكس', 'توقعات جي بي مورغان', 'سعر الذهب في 2025', 'مجلس الذهب العالمي WGC'],
    keywordsEn: ['gold price forecasts', 'goldman sachs gold target', 'jp morgan gold outlook', 'wall street gold predictions', 'world gold council report'],
    aliases: ['market_forecasts', 'forecasts', 'indices', 'institutional', 'banks-predictions']
  },
  {
    id: 'editorial-explainers',
    slug: 'editorial-explainers',
    nameAr: 'تحليلات وتوضيحات تحريرية',
    nameEn: 'Editorial Research & Explainers',
    descriptionAr: 'مقالات استقصائية معمقة وشروحات مبسطة لآليات تداول الذهب، التحليل الفني والأساسي، واستراتيجيات التحوط الاستثماري.',
    descriptionEn: 'In-depth investigative research, educational deep dives, technical chart analysis, and wealth preservation strategies.',
    iconName: 'FileText',
    color: '#C8CBD2',
    accentColor: '#8A8F99',
    badgeAr: 'أبحاث وشروحات',
    badgeEn: 'Deep Research',
    order: 10,
    seoTitleAr: 'تحليلات وأبحاث وشروحات الذهب التحريرية | دليل المستثمر الشامل',
    seoTitleEn: 'Editorial Research & Gold Explainers | Deep Analysis & Investor Guides',
    seoDescriptionAr: 'تحليلات تحريرية عميقة وشروحات متخصصة في أسواق الذهب: كيفية الاستثمار، التحليل الفني، وتوجيهات الخبراء للمدخرين والمستثمرين.',
    seoDescriptionEn: 'Editorial research papers, comprehensive gold investment guides, technical chart breakdowns, and wealth protection insights.',
    keywordsAr: ['شروحات الذهب', 'تحليل فني للذهب', 'كيف استثمر في الذهب', 'دليل شراء السبائك', 'أبحاث اقتصادية'],
    keywordsEn: ['gold market analysis', 'technical analysis gold', 'how to invest in gold', 'bullion buying guide', 'gold research'],
    aliases: ['educational', 'technical', 'fundamental', 'interviews_reports', 'ai_analytics', 'explainers', 'analysis']
  }
];

/**
 * Legacy categories preserved for complete backward compatibility.
 * If legacy articles or routes query these IDs/slugs, they resolve seamlessly.
 */
export const LEGACY_NEWS_SUBCATEGORIES: NewsSubcategory[] = [
  {
    id: 'gold',
    slug: 'gold',
    nameAr: 'أخبار الذهب',
    nameEn: 'Gold News',
    descriptionAr: 'تغطية فورية لأسعار الأونصة وسوق الصاغة والسبائك عالمياً ومحلياً',
    descriptionEn: 'Live coverage of gold spot prices, bullion markets and karat rates',
    iconName: 'Coins',
    color: '#C9A24B',
    badgeAr: 'الأكثر متابعة',
    order: 1
  },
  {
    id: 'silver',
    slug: 'silver',
    nameAr: 'أخبار الفضة',
    nameEn: 'Silver News',
    descriptionAr: 'أسعار الفضة الفورية، الطلب الصناعي والسبائك الاستثمارية',
    descriptionEn: 'Silver spot prices, industrial demand and silver bullion trends',
    iconName: 'CircleDollarSign',
    color: '#D4D7DE',
    order: 2
  },
  {
    id: 'forex',
    slug: 'forex',
    nameAr: 'أخبار العملات الأجنبية (Forex)',
    nameEn: 'Forex News',
    descriptionAr: 'تداولات الدولار، اليورو، الين، وسوق الصرف الأجنبي اللحظي',
    descriptionEn: 'USD, EUR, JPY exchange rates and global currency market updates',
    iconName: 'TrendingUp',
    color: '#C8CBD2',
    order: 3
  },
  {
    id: 'crypto',
    slug: 'crypto',
    nameAr: 'أخبار العملات الرقمية',
    nameEn: 'Crypto News',
    descriptionAr: 'تحديثات البيتكوين، الإيثريوم والعملات المشفرة الكبرى',
    descriptionEn: 'Bitcoin, Ethereum and major cryptocurrency market movements',
    iconName: 'Bitcoin',
    color: '#DFBE6F',
    order: 4
  },
  {
    id: 'stocks',
    slug: 'stocks',
    nameAr: 'أخبار الأسهم العالمية',
    nameEn: 'Global Stocks',
    descriptionAr: 'أداء شركات التكنولوجيا الكبرى والأسهم الأمريكية والأوروبية',
    descriptionEn: 'Major tech equities, US stock market and corporate earnings',
    iconName: 'BarChart3',
    color: '#D4D7DE',
    order: 5
  },
  {
    id: 'egypt_stocks',
    slug: 'egypt_stocks',
    nameAr: 'أخبار الأسهم المصرية (EGX)',
    nameEn: 'Egyptian Stock Exchange',
    descriptionAr: 'مؤشرات البورصة المصرية EGX30 وEGX70 والشركات المقيدة بالجنيه',
    descriptionEn: 'Egyptian stock market benchmark indices EGX30, EGX70 and equities',
    iconName: 'Building2',
    color: '#C8CBD2',
    badgeAr: 'سوق مصر',
    order: 6
  },
  {
    id: 'indices',
    slug: 'indices',
    nameAr: 'أخبار المؤشرات العالمية',
    nameEn: 'World Indices',
    descriptionAr: 'مؤشرات داو جونز، ناسداك، S&P 500 والمؤشرات الآسيوية',
    descriptionEn: 'Dow Jones, Nasdaq, S&P 500 and global benchmark indices',
    iconName: 'LineChart',
    color: '#B0B5BF',
    order: 6
  },
  {
    id: 'oil',
    slug: 'oil',
    nameAr: 'أخبار النفط',
    nameEn: 'Crude Oil News',
    descriptionAr: 'أسعار برنت والنفط الأمريكي الخام وقرارات أوبك+',
    descriptionEn: 'Brent crude, WTI oil prices and OPEC+ production decisions',
    iconName: 'Flame',
    color: '#C9A24B',
    order: 7
  },
  {
    id: 'gas',
    slug: 'gas',
    nameAr: 'أخبار الغاز الطبيعي',
    nameEn: 'Natural Gas',
    descriptionAr: 'عقود الغاز الطبيعي وأزمة الطاقة العالمية والمخزونات',
    descriptionEn: 'Natural gas futures, energy inventory and market supply',
    iconName: 'Wind',
    color: '#B0B5BF',
    order: 8
  },
  {
    id: 'central_banks',
    slug: 'central_banks',
    nameAr: 'أخبار البنوك المركزية',
    nameEn: 'Central Banks',
    descriptionAr: 'احتياطيات الذهب السيادية وقرارات البنوك المركزية حول العالم',
    descriptionEn: 'Sovereign gold reserves and global central bank policy changes',
    iconName: 'Landmark',
    color: '#D4D7DE',
    order: 9
  },
  {
    id: 'fed',
    slug: 'fed',
    nameAr: 'أخبار الفيدرالي الأمريكي',
    nameEn: 'Federal Reserve',
    descriptionAr: 'تصريحات جيروم باول، أسعار الفائدة والتضخم الأمريكي',
    descriptionEn: 'Fed rate decisions, Jerome Powell speeches and US inflation',
    iconName: 'Building2',
    color: '#C9A24B',
    badgeAr: 'مهم جداً',
    order: 10
  },
  {
    id: 'economy',
    slug: 'economy',
    nameAr: 'الأخبار الاقتصادية',
    nameEn: 'Economic News',
    descriptionAr: 'تقارير الوظائف، مؤشرات أسعار المستهلكين والنمو العالمي',
    descriptionEn: 'Non-farm payrolls, CPI inflation and global economic growth',
    iconName: 'Globe2',
    color: '#C8CBD2',
    order: 11
  },
  {
    id: 'urgent',
    slug: 'urgent',
    nameAr: 'الأخبار العاجلة',
    nameEn: 'Breaking News',
    descriptionAr: 'التنبيهات الفورية والتطورات الاقتصادية والجيوسياسية المفاجئة',
    descriptionEn: 'Instant breaking alerts and sudden market moving events',
    iconName: 'Zap',
    color: '#C9A24B',
    badgeAr: 'عاجل ⚡',
    order: 12
  },
  {
    id: 'technical',
    slug: 'technical',
    nameAr: 'التحليلات الفنية',
    nameEn: 'Technical Analysis',
    descriptionAr: 'مستويات الدعم والمقاومة، الفيبوناتشي، ونماذج الشارت',
    descriptionEn: 'Support and resistance, Fibonacci ratios and chart pattern technicals',
    iconName: 'Activity',
    color: '#D4D7DE',
    order: 13
  },
  {
    id: 'fundamental',
    slug: 'fundamental',
    nameAr: 'التحليلات الأساسية',
    nameEn: 'Fundamental Analysis',
    descriptionAr: 'دراسة العوامل الهيكلية، السياسة النقدية وعوائد السندات',
    descriptionEn: 'Structural economic factors, bond yields and macro trends',
    iconName: 'PieChart',
    color: '#B0B5BF',
    order: 14
  },
  {
    id: 'educational',
    slug: 'educational',
    nameAr: 'مقالات تعليمية',
    nameEn: 'Educational Articles',
    descriptionAr: 'أدلة مفصلة لفهم كواليس تداول الذهب وإدارة المخاطر',
    descriptionEn: 'Educational guides explaining gold trading mechanics and risk control',
    iconName: 'GraduationCap',
    color: '#C8CBD2',
    order: 15
  },
  {
    id: 'market_forecasts',
    slug: 'market_forecasts',
    nameAr: 'توقعات الأسواق',
    nameEn: 'Market Forecasts',
    descriptionAr: 'توقعات البنوك والمؤسسات المالية لأسعار المعادن والعملات',
    descriptionEn: 'Institutional bank projections for gold, commodities and currencies',
    iconName: 'Compass',
    color: '#D4D7DE',
    order: 16
  },
  {
    id: 'interviews_reports',
    slug: 'interviews_reports',
    nameAr: 'مقابلات وتقارير خاصة',
    nameEn: 'Special Reports & Interviews',
    descriptionAr: 'حوارات مع كبار المحللين والخبراء وتقارير البحث المسبق',
    descriptionEn: 'Interviews with leading economists and proprietary research reports',
    iconName: 'FileText',
    color: '#B0B5BF',
    order: 17
  },
  {
    id: 'ai_analytics',
    slug: 'ai_analytics',
    nameAr: 'تحليلات GoldPulse AI',
    nameEn: 'GoldPulse AI Analytics',
    descriptionAr: 'رؤية نموذج الذكاء الاصطناعي الخاص بالمنصة والتحليل التنبؤي',
    descriptionEn: 'GoldPulse proprietary AI model analysis and predictive market insights',
    iconName: 'BarChart2',
    color: '#C9A24B',
    badgeAr: 'AI OS',
    order: 18
  }
];

/**
 * Mapping legacy slugs and aliases directly to their canonical 10 categories
 */
export const LEGACY_CATEGORY_ALIAS_MAP: Record<string, string> = {
  // breaking-gold
  'gold': 'breaking-gold',
  'urgent': 'breaking-gold',
  'breaking': 'breaking-gold',
  'breaking-news': 'breaking-gold',
  'gold-news': 'breaking-gold',

  // egypt-local-gold
  'egypt': 'egypt-local-gold',
  'egypt_stocks': 'egypt-local-gold',
  'cairo-gold': 'egypt-local-gold',
  'local-gold': 'egypt-local-gold',
  'egypt-gold': 'egypt-local-gold',

  // arab-markets
  'arab': 'arab-markets',
  'gcc': 'arab-markets',
  'gulf': 'arab-markets',
  'saudi': 'arab-markets',
  'uae': 'arab-markets',
  'gulf-gold': 'arab-markets',

  // global-spot-metals
  'spot': 'global-spot-metals',
  'metals': 'global-spot-metals',
  'commodities': 'global-spot-metals',
  'global-metals': 'global-spot-metals',
  'xau-usd': 'global-spot-metals',
  'oil': 'global-spot-metals',
  'gas': 'global-spot-metals',

  // central-banks-fed
  'central_banks': 'central-banks-fed',
  'fed': 'central-banks-fed',
  'interest-rates': 'central-banks-fed',
  'fomc': 'central-banks-fed',
  'monetary-policy': 'central-banks-fed',

  // inflation-and-usd
  'inflation': 'inflation-and-usd',
  'forex': 'inflation-and-usd',
  'usd': 'inflation-and-usd',
  'economy': 'inflation-and-usd',
  'yields': 'inflation-and-usd',
  'dxy': 'inflation-and-usd',
  'crypto': 'inflation-and-usd',

  // silver-and-platinum
  'silver': 'silver-and-platinum',
  'platinum': 'silver-and-platinum',
  'palladium': 'silver-and-platinum',
  'white-metals': 'silver-and-platinum',

  // mining-and-supply
  'mining': 'mining-and-supply',
  'supply': 'mining-and-supply',
  'production': 'mining-and-supply',
  'mines': 'mining-and-supply',
  'miners': 'mining-and-supply',
  'stocks': 'mining-and-supply',

  // forecasts-and-institutional
  'market_forecasts': 'forecasts-and-institutional',
  'forecasts': 'forecasts-and-institutional',
  'indices': 'forecasts-and-institutional',
  'institutional': 'forecasts-and-institutional',
  'banks-predictions': 'forecasts-and-institutional',

  // editorial-explainers
  'educational': 'editorial-explainers',
  'technical': 'editorial-explainers',
  'fundamental': 'editorial-explainers',
  'interviews_reports': 'editorial-explainers',
  'ai_analytics': 'editorial-explainers',
  'explainers': 'editorial-explainers',
  'analysis': 'editorial-explainers'
};

/**
 * Backward-compatible resolver for news subcategories.
 * Checks primary 10 categories first, then aliases, then alias map, then legacy categories.
 */
export const getSubcategoryBySlug = (slug: string): NewsSubcategory | undefined => {
  if (!slug) return undefined;
  const clean = slug.toLowerCase().trim();

  // 1. Direct match on 10 Core Categories (by slug or id)
  const directMatch = NEWS_SUBCATEGORIES.find(
    (cat) => cat.slug.toLowerCase() === clean || cat.id.toLowerCase() === clean
  );
  if (directMatch) return directMatch;

  // 2. Direct match via aliases array on 10 Core Categories
  const aliasArrayMatch = NEWS_SUBCATEGORIES.find(
    (cat) => cat.aliases && cat.aliases.some((alias) => alias.toLowerCase() === clean)
  );
  if (aliasArrayMatch) return aliasArrayMatch;

  // 3. Match via canonical legacy alias mapping
  const canonicalId = LEGACY_CATEGORY_ALIAS_MAP[clean];
  if (canonicalId) {
    const canonicalMatch = NEWS_SUBCATEGORIES.find(
      (cat) => cat.id.toLowerCase() === canonicalId.toLowerCase() || cat.slug.toLowerCase() === canonicalId.toLowerCase()
    );
    if (canonicalMatch) return canonicalMatch;
  }

  // 4. Fallback search in legacy subcategories collection
  const legacyMatch = LEGACY_NEWS_SUBCATEGORIES.find(
    (cat) => cat.slug.toLowerCase() === clean || cat.id.toLowerCase() === clean
  );
  if (legacyMatch) return legacyMatch;

  return undefined;
};

/**
 * Convenient alias export for the 10 core GoldPulse Live categories
 */
export const GOLDPRICE_NEWS_CATEGORIES = NEWS_SUBCATEGORIES;

/**
 * Retrieve all news categories (10 core + legacy if requested)
 */
export const getAllNewsCategories = (includeLegacy: boolean = false): NewsSubcategory[] => {
  if (!includeLegacy) return NEWS_SUBCATEGORIES;
  return [...NEWS_SUBCATEGORIES, ...LEGACY_NEWS_SUBCATEGORIES];
};
