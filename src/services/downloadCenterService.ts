export type DownloadCategory = 'desktop' | 'mobile' | 'extension' | 'tool' | 'resource' | 'developer';

export interface DownloadBadgeTag {
  id: string;
  textAr: string;
  colorClass: string;
  iconName?: string;
  isEnabled: boolean;
}

export interface DownloadPreviewCard {
  id: string;
  nameAr: string;
  subtitleAr: string;
  icon: string;
  cardBgColorClass: string;
  iconColorClass: string;
  buttonTextAr: string;
  buttonColorClass: string;
  buttonLink: string;
  isEnabled?: boolean;
}

export interface DownloadStatItem {
  id: string;
  labelAr: string;
  valueText: string;
  useAutoValue?: boolean;
  textColorClass: string;
  icon?: string;
  statusState?: 'online' | 'maintenance' | 'coming_soon';
  order: number;
}

export interface DownloadLauncherSettings {
  heroTitleAr: string;
  heroDescriptionAr: string;
  taglineAr: string;
  badges: DownloadBadgeTag[];
  previewCards: DownloadPreviewCard[];
  stats: DownloadStatItem[];
}

export interface DownloadItem {
  id: string;
  titleAr: string;
  titleEn: string;
  category: DownloadCategory;
  icon: string; // Lucide icon or key
  badgeTextAr?: string;
  badgeTextEn?: string;
  descriptionAr: string;
  descriptionEn: string;
  downloadUrl?: string;
  isEnabled: boolean; // if false or no URL -> Coming Soon
  version: string; // e.g. 'v1.0.0'
  fileSize: string; // e.g. '45 MB'
  lastUpdated: string; // YYYY-MM-DD
  downloadsCount: number;
  order: number;
  featured?: boolean;
  systemRequirementsAr?: string[];
  systemRequirementsEn?: string[];
  installationStepsAr?: string[];
  installationStepsEn?: string[];
  changelogAr?: string[];
  changelogEn?: string[];
  faqsAr?: { q: string; a: string }[];
  faqsEn?: { q: string; a: string }[];
  images?: string[];
}

const STORAGE_KEY = 'goldpulse_download_center_items_v2';
const LAUNCHER_SETTINGS_KEY = 'goldpulse_download_center_launcher_settings_v2';

export const DEFAULT_LAUNCHER_SETTINGS: DownloadLauncherSettings = {
  heroTitleAr: 'مركز تحميل أدوات GoldPulse Live',
  heroDescriptionAr: 'حمّل جميع تطبيقات وأدوات GoldPulse Live الرسمية من مكان واحد، مع تحديثات مستمرة وروابط مباشرة وآمنة.',
  taglineAr: 'GoldPulse Live Download Launcher',
  badges: [
    { id: 'b_safe', textAr: 'آمن', colorClass: 'text-[#D4D7DE] bg-[#111115] border-white/10', iconName: 'CheckCircle2', isEnabled: true },
    { id: 'b_official', textAr: 'رسمي', colorClass: 'text-[#D4D7DE] bg-[#111115] border-white/10', iconName: 'CheckCircle2', isEnabled: true },
    { id: 'b_latest', textAr: 'آخر إصدار', colorClass: 'text-[#D4D7DE] bg-[#111115] border-white/10', iconName: 'CheckCircle2', isEnabled: true },
    { id: 'b_updates', textAr: 'تحديثات مستمرة', colorClass: 'text-[#D4D7DE] bg-[#111115] border-white/10', iconName: 'CheckCircle2', isEnabled: true }
  ],
  previewCards: [
    {
      id: 'desktop',
      nameAr: 'Desktop',
      subtitleAr: 'تطبيقات الكمبيوتر',
      icon: 'Monitor',
      cardBgColorClass: 'bg-[#111115]',
      iconColorClass: 'text-[#F5F6F8] bg-[#17171D] border-white/15',
      buttonTextAr: 'تطبيقات الكمبيوتر',
      buttonColorClass: 'bg-[#C9A24B] text-[#050506]',
      buttonLink: '#section-desktop',
      isEnabled: true
    },
    {
      id: 'mobile',
      nameAr: 'Mobile',
      subtitleAr: 'تطبيقات الهاتف',
      icon: 'Smartphone',
      cardBgColorClass: 'bg-[#111115]',
      iconColorClass: 'text-[#F5F6F8] bg-[#17171D] border-white/15',
      buttonTextAr: 'تطبيقات الهاتف',
      buttonColorClass: 'bg-[#C9A24B] text-[#050506]',
      buttonLink: '#section-mobile',
      isEnabled: true
    },
    {
      id: 'extension',
      nameAr: 'Extensions',
      subtitleAr: 'إضافات المتصفح',
      icon: 'Globe',
      cardBgColorClass: 'bg-[#111115]',
      iconColorClass: 'text-[#F5F6F8] bg-[#17171D] border-white/15',
      buttonTextAr: 'إضافات المتصفح',
      buttonColorClass: 'bg-[#C9A24B] text-[#050506]',
      buttonLink: '#section-extension',
      isEnabled: true
    },
    {
      id: 'tool',
      nameAr: 'Trading Tools',
      subtitleAr: 'أدوات التداول',
      icon: 'TrendingUp',
      cardBgColorClass: 'bg-[#111115]',
      iconColorClass: 'text-[#F5F6F8] bg-[#17171D] border-white/15',
      buttonTextAr: 'أدوات التداول',
      buttonColorClass: 'bg-[#C9A24B] text-[#050506]',
      buttonLink: '#section-tool',
      isEnabled: true
    }
  ],
  stats: [
    {
      id: 'st_tools',
      labelAr: 'عدد الأدوات',
      valueText: 'تلقائي',
      useAutoValue: true,
      textColorClass: 'text-[#F5F6F8]',
      icon: 'Layers',
      order: 1
    },
    {
      id: 'st_downloads',
      labelAr: 'عدد التحميلات',
      valueText: 'تلقائي',
      useAutoValue: true,
      textColorClass: 'text-[#F5F6F8]',
      icon: 'Download',
      order: 2
    },
    {
      id: 'st_last_update',
      labelAr: 'آخر تحديث',
      valueText: 'مباشر اليوم',
      useAutoValue: false,
      textColorClass: 'text-[#D4D7DE]',
      statusState: 'online',
      icon: 'Clock',
      order: 3
    }
  ]
};

const DEFAULT_DOWNLOAD_ITEMS: DownloadItem[] = [
  // 1. Desktop Apps
  {
    id: 'dl_win_desktop',
    titleAr: 'تطبيق GoldPulse لنظام Windows',
    titleEn: 'GoldPulse for Windows Desktop',
    category: 'desktop',
    icon: 'Monitor',
    badgeTextAr: 'رسمي .exe',
    badgeTextEn: 'Official .exe',
    descriptionAr: 'تطبيق سطح المكتب السريع مع نظام التنبيهات الصوتية المباشرة وشارتات الذهب اللحظية بدون تأخير.',
    descriptionEn: 'High-speed desktop client with instant audio alerts and zero-latency gold charts.',
    downloadUrl: 'https://goldpulselive.com/download/GoldPulse-Setup.exe',
    isEnabled: true,
    version: 'v1.0.0',
    fileSize: '68.4 MB',
    lastUpdated: '2026-08-01',
    downloadsCount: 18450,
    order: 1,
    featured: true,
    systemRequirementsAr: ['Windows 10 / 11 (64-bit)', '2 GB RAM', '100 MB مساحة خالية', 'اتصال إنترنت مستقر'],
    systemRequirementsEn: ['Windows 10 / 11 (64-bit)', '2 GB RAM', '100 MB free space', 'Stable Internet Connection'],
    installationStepsAr: [
      'قم بتنزيل ملف GoldPulse-Setup.exe بالنقر على زر التحميل أعلاه.',
      'افتح الملف واضغط على تشغيل (Run as Administrator).',
      'اتبع معالج التثبيت السريع حتى الانتهاء.',
      'سجل دخولك بحسابك في GoldPulse Live للوصول الفوري للإشارات.'
    ],
    installationStepsEn: [
      'Download GoldPulse-Setup.exe by clicking the button above.',
      'Open the file and select Run as Administrator.',
      'Follow the installation wizard to completion.',
      'Log in with your GoldPulse Live account to sync instantly.'
    ],
    changelogAr: [
      'v1.0.0: الإطلاق الرسمي الأولي لتطبيق سطح المكتب.',
      'دعم الشارتات التفاعلية عالية السرعة بالذكاء الاصطناعي.',
      'دعم التنبيهات الصوتية المنبثقة عند صدور إشارات VIP.'
    ],
    changelogEn: [
      'v1.0.0: Official initial desktop release.',
      'High-speed interactive AI chart integration.',
      'Popup sound alerts for VIP signal notifications.'
    ],
    faqsAr: [
      { q: 'هل يعمل التطبيق على نظام 32-bit؟', a: 'التطبيق مخصص للأنظمة الحديثة 64-bit لضمان أعلى سرعة تنفيذ.' },
      { q: 'هل يحتاج التطبيق إلى تثبيت أطر برمجية إضافية؟', a: 'لا، الملف يحتوي على كافة المكتبات المضمنة ذاتياً.' }
    ],
    faqsEn: [
      { q: 'Does it support 32-bit systems?', a: 'It is built for modern 64-bit OS for optimum performance.' },
      { q: 'Does it require external dependencies?', a: 'No, all required runtimes are bundled within the installer.' }
    ]
  },
  {
    id: 'dl_mac_desktop',
    titleAr: 'تطبيق GoldPulse لنظام macOS',
    titleEn: 'GoldPulse for macOS',
    category: 'desktop',
    icon: 'Apple',
    badgeTextAr: 'رسمي .dmg',
    badgeTextEn: 'Official .dmg',
    descriptionAr: 'تطبيق أبل الماك السلس والمخصص لأجهزة Mac (Intel / Apple Silicon M1/M2/M3) لمتابعة تحليلات الذهب.',
    descriptionEn: 'Native smooth macOS app designed for Apple Silicon & Intel Mac computers.',
    downloadUrl: 'https://goldpulselive.com/download/GoldPulse-Mac.dmg',
    isEnabled: true,
    version: 'v1.0.0',
    fileSize: '74.2 MB',
    lastUpdated: '2026-08-01',
    downloadsCount: 12380,
    order: 2,
    featured: true,
    systemRequirementsAr: ['macOS Monterey 12.0 أو أحدث', 'دعم كامل لمعالجات M1/M2/M3 و Intel', '4 GB RAM'],
    systemRequirementsEn: ['macOS Monterey 12.0 or later', 'Full Apple Silicon & Intel support', '4 GB RAM'],
    installationStepsAr: [
      'حمل ملف GoldPulse-Mac.dmg.',
      'افتح ملف .dmg واسحب أيقونة GoldPulse إلى مجلد Applications.',
      'افتح التطبيق وسجل دخولك بحسابك الموحد.'
    ],
    installationStepsEn: [
      'Download GoldPulse-Mac.dmg.',
      'Open the DMG file and drag GoldPulse into Applications.',
      'Launch the app and log in.'
    ],
    changelogAr: ['v1.0.0: إصدار macOS المخصص بأداء سلس وتكيف تام مع المظهر الداكن.'],
    changelogEn: ['v1.0.0: Native macOS client tuned for dark mode aesthetics.'],
    faqsAr: [{ q: 'هل يدعم معالجات Apple Silicon بشكل ناتيف؟', a: 'نعم، التطبيق مدمج كـ Universal Binary لأعلى كفاءة.' }],
    faqsEn: [{ q: 'Is Apple Silicon natively supported?', a: 'Yes, compiled as Universal Binary.' }]
  },

  // 2. Mobile Apps
  {
    id: 'dl_ios_app',
    titleAr: 'تطبيق نبض الذهب مباشر الرسمي للآيفون والآيباد',
    titleEn: 'Gold Pulse Live Official iOS App on App Store',
    category: 'mobile',
    icon: 'Smartphone',
    badgeTextAr: 'App Store',
    badgeTextEn: 'App Store',
    descriptionAr: 'التطبيق الرسمي لمنصة نبض الذهب مباشر على متجر Apple App Store لأجهزة iPhone و iPad مع ودجت الشاشة الرئيسية لأسعار الذهب في مصر والسعودية والإمارات و63 دولة، دولار الصاغة والفجوة السعرية، محفظة الذهب المحمية بـ Face ID، وتنبيهات الأسعار الفورية.',
    descriptionEn: 'Official Gold Pulse Live iOS app on the Apple App Store for iPhone & iPad featuring live Home Screen Widgets, Egypt Sagha gap, 63+ country gold prices, Face ID Gold Portfolio, 17 calculators, and instant push price alerts.',
    downloadUrl: 'https://apps.apple.com/app/gold-pulse-live-gold-price/id6845749095',
    isEnabled: true,
    version: 'v1.0.0',
    fileSize: '38.1 MB',
    lastUpdated: '2026-12-30',
    downloadsCount: 0,
    order: 1,
    featured: true,
    systemRequirementsAr: ['iOS 15.0 أو أحدث', 'يتوافق مع جميع أجهزة iPhone و iPad'],
    systemRequirementsEn: ['iOS 15.0 or later', 'Compatible with iPhone and iPad'],
    installationStepsAr: ['اضغط على زر متجر Apple App Store للانتقال المباشر إلى صفحة تطبيق نبض الذهب مباشر الرسمية ثم اضغط تنزيل (Get) واعتمد بالـ Face ID.'],
    installationStepsEn: ['Tap the Apple App Store badge to open Gold Pulse Live on the App Store and tap Get with Face ID.'],
    changelogAr: ['v1.0.0: الإطلاق الرسمي على App Store — أسعار الذهب بالثانية، ودجت الآيفون، محفظة Face ID، والتنبيهات اللحظية.'],
    changelogEn: ['v1.0.0: Official App Store launch — per-second gold prices, Home Screen Widgets, Face ID Portfolio, and instant alerts.']
  },
  {
    id: 'dl_android_app',
    titleAr: 'تطبيق نبض الذهب مباشر الرسمي لأجهزة أندرويد',
    titleEn: 'GoldPulse Live Official Android App on Google Play',
    category: 'mobile',
    icon: 'Smartphone',
    badgeTextAr: 'Google Play',
    badgeTextEn: 'Google Play',
    descriptionAr: 'التطبيق الرسمي لمنصة نبض الذهب مباشر على Google Play لمتابعة أسعار الذهب والفضة لحظة بلحظة في مصر و63 دولة، دولار الصاغة والفجوة السعرية، عيارات الذهب والسبائك، حاسبة المصنعية والزكاة، المحفظة الذهبية، والتنبيهات الفورية.',
    descriptionEn: 'Official GoldPulse Live Android app on Google Play for real-time gold & silver prices in Egypt and 63 countries, Sagha gap, bullion, making-fee & Zakat calculators, Gold Portfolio, and instant alerts.',
    downloadUrl: 'https://play.google.com/store/apps/details?id=com.goldpulselive.live',
    isEnabled: true,
    version: 'v1.0.1',
    fileSize: '28.9 MB',
    lastUpdated: '2026-12-30',
    downloadsCount: 0,
    order: 2,
    featured: true,
    systemRequirementsAr: ['Android 7.0 أو أحدث', 'خدمات Google Play مفعلة'],
    systemRequirementsEn: ['Android 7.0 or higher', 'Google Play Services enabled'],
    installationStepsAr: ['اضغط على زر متجر Google Play للانتقال المباشر إلى صفحة التطبيق الرسمية (com.goldpulselive.live) ثم اضغط تثبيت (Install).'],
    installationStepsEn: ['Click the Google Play Store badge to open com.goldpulselive.live and tap Install.'],
    changelogAr: ['v1.0.1: تحسينات الأداء وسرعة تحديث أسعار الذهب بالثانية ودولار الصاغة واستقرار الإشعارات.'],
    changelogEn: ['v1.0.1: Performance improvements, faster real-time gold & Sagha price updates, and stability enhancements.']
  },

  // 3. Browser Extensions
  {
    id: 'dl_ext_chrome',
    titleAr: 'إضافة GoldPulse لمتصفح Chrome',
    titleEn: 'GoldPulse Chrome Extension',
    category: 'extension',
    icon: 'Globe',
    badgeTextAr: 'Chrome Store',
    badgeTextEn: 'Chrome Store',
    descriptionAr: 'إضافة متصفح كروم لعرض شريط أسعار الذهب والتنبيهات المباشرة أثناء تصفحك للنت.',
    descriptionEn: 'Chrome extension to monitor live gold tickers and popups while browsing.',
    downloadUrl: 'https://chromewebstore.google.com/detail/goldpulse-live-ticker/example',
    isEnabled: true,
    version: 'v1.1.0',
    fileSize: '4.5 MB',
    lastUpdated: '2026-07-28',
    downloadsCount: 15200,
    order: 5,
    systemRequirementsAr: ['Google Chrome v100+ أو أي متصفح يعتمد Chromium'],
    systemRequirementsEn: ['Google Chrome v100+ or Chromium-based browsers']
  },
  {
    id: 'dl_ext_edge',
    titleAr: 'إضافة GoldPulse لمتصفح Microsoft Edge',
    titleEn: 'GoldPulse Edge Extension',
    category: 'extension',
    icon: 'Globe',
    badgeTextAr: 'Edge Add-ons',
    badgeTextEn: 'Edge Add-ons',
    descriptionAr: 'إضافة متصفح مايكروسوفت إيدج الرسمية لمتابعة حركة الذهب دون فتح تبويبات جديدة.',
    descriptionEn: 'Official MS Edge add-on for real-time gold tracking.',
    downloadUrl: 'https://microsoftedge.microsoft.com/addons/detail/goldpulse/example',
    isEnabled: true,
    version: 'v1.1.0',
    fileSize: '4.5 MB',
    lastUpdated: '2026-07-28',
    downloadsCount: 8900,
    order: 6
  },
  {
    id: 'dl_ext_firefox',
    titleAr: 'إضافة GoldPulse لمتصفح Firefox',
    titleEn: 'GoldPulse Firefox Add-on',
    category: 'extension',
    icon: 'Globe',
    badgeTextAr: 'Firefox Addons',
    badgeTextEn: 'Firefox Addons',
    descriptionAr: 'إضافة متصفح فايرفوكس لتتبع تحليلات الذهب والأسواق اللحظية.',
    descriptionEn: 'Firefox browser extension for real-time gold insights.',
    downloadUrl: '',
    isEnabled: false,
    version: 'v1.0.0',
    fileSize: '3.8 MB',
    lastUpdated: '2026-08-01',
    downloadsCount: 0,
    order: 7
  },
  {
    id: 'dl_ext_brave',
    titleAr: 'إضافة GoldPulse لمتصفح Brave',
    titleEn: 'GoldPulse Brave Extension',
    category: 'extension',
    icon: 'Shield',
    badgeTextAr: 'Brave Ready',
    badgeTextEn: 'Brave Ready',
    descriptionAr: 'إضافة مخصصة لمتصفح Brave فائق الأمان والسرعة لمتابعة الأسعار.',
    descriptionEn: 'Privacy-focused extension tailored for Brave browser users.',
    downloadUrl: 'https://chromewebstore.google.com/detail/goldpulse-live-ticker/example',
    isEnabled: true,
    version: 'v1.1.0',
    fileSize: '4.5 MB',
    lastUpdated: '2026-07-28',
    downloadsCount: 6400,
    order: 8
  },
  {
    id: 'dl_ext_opera',
    titleAr: 'إضافة GoldPulse لمتصفح Opera',
    titleEn: 'GoldPulse Opera Sidebar',
    category: 'extension',
    icon: 'Globe',
    badgeTextAr: 'Opera Addons',
    badgeTextEn: 'Opera Addons',
    descriptionAr: 'لوحة جانبية تفاعلية لمتصفح أوبرا توفر إشارات الذهب وأخبار السوق.',
    descriptionEn: 'Interactive Opera sidebar panel providing gold signals & news.',
    downloadUrl: '',
    isEnabled: false,
    version: 'v1.0.0',
    fileSize: '4.1 MB',
    lastUpdated: '2026-08-01',
    downloadsCount: 0,
    order: 9
  },

  // 4. Trading Tools
  {
    id: 'dl_tool_mt5_indicator',
    titleAr: 'مؤشر GoldPulse Smart الذكي لـ MT5',
    titleEn: 'GoldPulse Smart MT5 Indicator',
    category: 'tool',
    icon: 'TrendingUp',
    badgeTextAr: 'مؤشر MT5',
    badgeTextEn: 'MT5 Indicator',
    descriptionAr: 'مؤشر فني متقدم لمنصة MetaTrader 5 يقوم برسم مناطق الدعم والمقاومة والدعوم الديناميكية للذهب تلقائياً.',
    descriptionEn: 'Advanced MetaTrader 5 indicator auto-drawing dynamic support/resistance zones for XAUUSD.',
    downloadUrl: 'https://goldpulselive.com/download/tools/GoldPulse_Smart_Indicator_v2.ex5',
    isEnabled: true,
    version: 'v2.4.0',
    fileSize: '12.4 MB',
    lastUpdated: '2026-07-25',
    downloadsCount: 31200,
    order: 10,
    featured: true,
    systemRequirementsAr: ['منصة MetaTrader 5 المثبتة على الكمبيوتر', 'حساب تداول لدى أي بروكير معتمد'],
    systemRequirementsEn: ['MetaTrader 5 platform installed on PC', 'Active broker trading account'],
    installationStepsAr: [
      'حمل ملف المؤشر GoldPulse_Smart_Indicator_v2.ex5.',
      'افتح منصة MT5 واضغط على File > Open Data Folder.',
      'انتقل إلى MQL5 > Indicators وانسخ الملف هناك.',
      'أعد تشغيل منصة MT5 واسحب المؤشر إلى شارت الذهب XAUUSD.'
    ],
    installationStepsEn: [
      'Download the indicator file GoldPulse_Smart_Indicator_v2.ex5.',
      'In MT5 go to File > Open Data Folder.',
      'Navigate to MQL5 > Indicators and paste the file.',
      'Restart MT5 and attach the indicator to the XAUUSD chart.'
    ]
  },
  {
    id: 'dl_tool_mt5_ea',
    titleAr: 'إكسبيرت التداول الآلي GoldPulse EA',
    titleEn: 'GoldPulse Automated Trading EA for MT5',
    category: 'tool',
    icon: 'Cpu',
    badgeTextAr: 'إكسبيرت EA',
    badgeTextEn: 'Automated EA',
    descriptionAr: 'روبوت تداول آلي ذكي ينفذ إشارات GoldPulse مع إدارة مخاطر صليبة ومحايدة في سوق الذهب.',
    descriptionEn: 'Automated trading expert advisor implementing GoldPulse algorithm with strict risk management.',
    downloadUrl: 'https://goldpulselive.com/download/tools/GoldPulse_AutoEA_v1.8.ex5',
    isEnabled: true,
    version: 'v1.8.0',
    fileSize: '18.2 MB',
    lastUpdated: '2026-07-20',
    downloadsCount: 22400,
    order: 11,
    featured: true
  },
  {
    id: 'dl_tool_tradingview_templates',
    titleAr: 'قوالب تحليلات TradingView الحصرية',
    titleEn: 'GoldPulse Pro TradingView Templates',
    category: 'tool',
    icon: 'BarChart2',
    badgeTextAr: 'TradingView',
    badgeTextEn: 'TradingView',
    descriptionAr: 'مجموعة قوالب الشارت الاحترافية المجهزة بمؤشرات الحجم وسيولة المؤسسات جاهزة للاستيراد.',
    descriptionEn: 'Professional chart layout templates with volume profile & institutional liquidity zones.',
    downloadUrl: 'https://goldpulselive.com/download/tools/GoldPulse_TradingView_Templates.zip',
    isEnabled: true,
    version: 'v1.0.0',
    fileSize: '5.1 MB',
    lastUpdated: '2026-07-15',
    downloadsCount: 19800,
    order: 12
  },
  {
    id: 'dl_tool_risk_calculator',
    titleAr: 'حاسبة إدارة المخاطر واللوت المتقدمة (Excel & Executable)',
    titleEn: 'Advanced Position & Lot Size Calculator',
    category: 'tool',
    icon: 'Calculator',
    badgeTextAr: 'حاسبة مخاطر',
    badgeTextEn: 'Risk Calc',
    descriptionAr: 'أداة حساب حجم الصفقة (Lot Size) الدقيق بناءً على نسبة المخاطرة ورأس المال وسعر الوقف.',
    descriptionEn: 'Precision position sizing calculator based on risk percentage, stop loss and balance.',
    downloadUrl: 'https://goldpulselive.com/download/tools/GoldPulse_Risk_Calculator.exe',
    isEnabled: true,
    version: 'v1.5.0',
    fileSize: '2.8 MB',
    lastUpdated: '2026-07-10',
    downloadsCount: 28900,
    order: 13
  },
  {
    id: 'dl_tool_calendar_exporter',
    titleAr: 'أداة تصدير المفكرة الاقتصادية اللحظية',
    titleEn: 'Economic Calendar Auto-Exporter',
    category: 'tool',
    icon: 'Calendar',
    badgeTextAr: 'مفكرة اقتصادية',
    badgeTextEn: 'Calendar Tool',
    descriptionAr: 'أداة ربط تقوم بتصدير أحداث مؤشر تضخم الفيدرالي والوظائف الأمريكية لمفكرتك الخاصة أو منصة MT5.',
    descriptionEn: 'Exporter tool syncing US Fed CPI, NFP events directly to your personal calendar or MT5.',
    downloadUrl: 'https://goldpulselive.com/download/tools/GoldPulse_Calendar_Sync.zip',
    isEnabled: true,
    version: 'v1.2.0',
    fileSize: '3.4 MB',
    lastUpdated: '2026-06-28',
    downloadsCount: 14100,
    order: 14
  },

  // 5. Academy Resources
  {
    id: 'dl_res_gold_guide_pdf',
    titleAr: 'دليل تداول الذهب الشامل PDF (الطبعة الذهبية 2026)',
    titleEn: 'Master Gold Trading Comprehensive PDF Guide 2026',
    category: 'resource',
    icon: 'FileText',
    badgeTextAr: 'كتيب PDF',
    badgeTextEn: 'PDF Guide',
    descriptionAr: 'كتيب تعليمي مفصل 120 صفحة يشرح أسرار حركة أسعار الذهب الفوري وكيفية قراءة الفائدة والتضخم.',
    descriptionEn: 'Comprehensive 120-page masterclass book explaining XAUUSD dynamics, Fed rates, and inflation.',
    downloadUrl: 'https://goldpulselive.com/download/academy/GoldPulse_Gold_Trading_MasterGuide.pdf',
    isEnabled: true,
    version: 'v3.0.0',
    fileSize: '14.8 MB',
    lastUpdated: '2026-07-01',
    downloadsCount: 68200,
    order: 15,
    featured: true
  },
  {
    id: 'dl_res_scalping_checklist',
    titleAr: 'قائمة مراجعة التداول السريع Daily Scalping Checklist',
    titleEn: 'Daily Scalping Execution Checklist PDF',
    category: 'resource',
    icon: 'CheckSquare',
    badgeTextAr: 'Checklist',
    badgeTextEn: 'Checklist',
    descriptionAr: 'ورقة عمل منظمة ومطبوعة للتأكد من استيفاء جميع الشروط الفنية قبل الدخول في أي صفقة سكالبينج.',
    descriptionEn: 'Printable execution checklist verifying technical criteria before placing fast scalping trades.',
    downloadUrl: 'https://goldpulselive.com/download/academy/GoldPulse_Scalping_Checklist.pdf',
    isEnabled: true,
    version: 'v1.2.0',
    fileSize: '1.8 MB',
    lastUpdated: '2026-06-15',
    downloadsCount: 41000,
    order: 16
  },
  {
    id: 'dl_res_trading_journal_excel',
    titleAr: 'دفتر سجل الصفقات الاحترافي Excel Trading Journal',
    titleEn: 'Professional Excel Trading Journal & Performance Analytics',
    category: 'resource',
    icon: 'Table',
    badgeTextAr: 'ملف Excel',
    badgeTextEn: 'Excel Sheet',
    descriptionAr: 'جدول اكسيل متقدم يحتوي على معادلات تلقائية لحساب معدل الفوز (Win Rate)، معامل الربحية (Profit Factor) والتراجع.',
    descriptionEn: 'Advanced Excel journal auto-calculating win rates, profit factor, R:R ratios and drawdown analytics.',
    downloadUrl: 'https://goldpulselive.com/download/academy/GoldPulse_Trading_Journal_2026.xlsx',
    isEnabled: true,
    version: 'v2.1.0',
    fileSize: '4.2 MB',
    lastUpdated: '2026-07-12',
    downloadsCount: 52300,
    order: 17
  },
  {
    id: 'dl_res_risk_matrix_sheet',
    titleAr: 'مصفوفة إدارة رأس المال وتفادي التراجع الحاد Sheet',
    titleEn: 'Capital Risk Management & Drawdown Recovery Sheet',
    category: 'resource',
    icon: 'Shield',
    badgeTextAr: 'ورقة عمل',
    badgeTextEn: 'Matrix Sheet',
    descriptionAr: 'نماذج رياضية مبسطة لحماية الحساب من الهبوط المتتالي واسترجاع رأس المال بمرونة.',
    descriptionEn: 'Mathematical models protecting trading accounts from consecutive losses & drawdown.',
    downloadUrl: 'https://goldpulselive.com/download/academy/GoldPulse_Risk_Management_Matrix.xlsx',
    isEnabled: true,
    version: 'v1.0.0',
    fileSize: '2.6 MB',
    lastUpdated: '2026-05-20',
    downloadsCount: 31000,
    order: 18
  },

  // 6. Developer API
  {
    id: 'dl_dev_api_docs',
    titleAr: 'توثيق API والويب سوكيت للمطورين REST & WebSocket',
    titleEn: 'GoldPulse REST & WebSocket API Documentation',
    category: 'developer',
    icon: 'Code',
    badgeTextAr: 'توثيق API',
    badgeTextEn: 'API Docs',
    descriptionAr: 'توثيق تقني شامل يوضح كيفية استدعاء أسعار الذهب الفورية واستقبال إشارات التداول عبر WebSocket.',
    descriptionEn: 'Complete developer documentation for streaming gold prices and receiving webhooks.',
    downloadUrl: 'https://goldpulselive.com/docs/api',
    isEnabled: true,
    version: 'v1.0.0',
    fileSize: 'Online Docs',
    lastUpdated: '2026-08-01',
    downloadsCount: 8400,
    order: 19
  },
  {
    id: 'dl_dev_sdk_node_python',
    titleAr: 'حزمة تطوير البرمجيات Developer SDK (Node.js / Python)',
    titleEn: 'GoldPulse Official Developer SDK (Node & Python)',
    category: 'developer',
    icon: 'Terminal',
    badgeTextAr: 'SDK',
    badgeTextEn: 'SDK',
    descriptionAr: 'مكتبات برمجية جاهزة للربط مع سيرفراتك وتطبيقاتك بلغة بايثون ونود جي إس.',
    descriptionEn: 'Ready-to-use SDK libraries for Python and Node.js integrations.',
    downloadUrl: 'https://goldpulselive.com/download/dev/GoldPulse-SDK-v1.0.zip',
    isEnabled: true,
    version: 'v1.0.0',
    fileSize: '2.5 MB',
    lastUpdated: '2026-07-05',
    downloadsCount: 6200,
    order: 20
  },
  {
    id: 'dl_dev_webhooks',
    titleAr: 'ربط الويب هوك لإشارات التداول المباشرة Webhook Integration',
    titleEn: 'Webhook Integration Engine for Live Trading Signals',
    category: 'developer',
    icon: 'Zap',
    badgeTextAr: 'Webhook',
    badgeTextEn: 'Webhook',
    descriptionAr: 'نظام توجيه تنبيهات الصفقات المباشرة إلى قنوات تلغرام أو سيرفرات التداول الخاصة بك.',
    descriptionEn: 'Realtime Webhook payload engine forwarding signal updates to Telegram bots or custom servers.',
    downloadUrl: '',
    isEnabled: false,
    version: 'v1.0.0',
    fileSize: 'Cloud Service',
    lastUpdated: '2026-08-01',
    downloadsCount: 0,
    order: 21
  }
];

type Listener = () => void;

function sanitizeDownloadItemsList(list: DownloadItem[]): DownloadItem[] {
  const defaultById = new Map(DEFAULT_DOWNLOAD_ITEMS.map((item) => [item.id, item]));
  const hasRealHostAsset = (u: string) => {
    if (!u) return false;
    if (u.startsWith('https://play.google.com/store/apps/details?id=com.goldpulselive.live')) return true;
    if (u.includes('apps.apple.com') && u.includes('id6845749095')) return true;
    return false;
  };

  return list.map((raw) => {
    const cleanBrand = (txt?: string) => (txt ? txt.replace(/GoldPulse(?!\s*Live)/g, 'GoldPulse Live') : txt);
    if (raw.id === 'dl_android_app') {
      const def = defaultById.get('dl_android_app')!;
      return {
        ...raw,
        titleAr: def.titleAr,
        titleEn: def.titleEn,
        descriptionAr: def.descriptionAr,
        descriptionEn: def.descriptionEn,
        downloadUrl: 'https://play.google.com/store/apps/details?id=com.goldpulselive.live',
        isEnabled: true,
        version: def.version,
        fileSize: def.fileSize,
        lastUpdated: def.lastUpdated,
        downloadsCount: 0,
        order: 2,
        featured: true,
        installationStepsAr: def.installationStepsAr,
        installationStepsEn: def.installationStepsEn,
        changelogAr: def.changelogAr,
        changelogEn: def.changelogEn,
      };
    }

    if (raw.id === 'dl_ios_app') {
      const def = defaultById.get('dl_ios_app')!;
      return {
        ...raw,
        titleAr: def.titleAr,
        titleEn: def.titleEn,
        descriptionAr: def.descriptionAr,
        descriptionEn: def.descriptionEn,
        downloadUrl: 'https://apps.apple.com/app/gold-pulse-live-gold-price/id6845749095',
        isEnabled: true,
        version: def.version,
        fileSize: def.fileSize,
        lastUpdated: def.lastUpdated,
        downloadsCount: 0,
        order: 1,
        featured: true,
        systemRequirementsAr: def.systemRequirementsAr,
        systemRequirementsEn: def.systemRequirementsEn,
        installationStepsAr: def.installationStepsAr,
        installationStepsEn: def.installationStepsEn,
        changelogAr: def.changelogAr,
        changelogEn: def.changelogEn,
      };
    }

    const url = String(raw.downloadUrl || '').trim();
    const isBrokenOrPlaceholder =
      !url ||
      /com\.goldpulselive\.app|com\.goldprice\.day\.app|goldpulselive\.com|id123456789|\/example$|\/download\/|\/docs\/api/i.test(url) ||
      !hasRealHostAsset(url);

    return {
      ...raw,
      titleAr: cleanBrand(raw.titleAr) || raw.titleAr,
      titleEn: cleanBrand(raw.titleEn) || raw.titleEn,
      descriptionAr: cleanBrand(raw.descriptionAr) || raw.descriptionAr,
      descriptionEn: cleanBrand(raw.descriptionEn) || raw.descriptionEn,
      downloadUrl: isBrokenOrPlaceholder ? '' : url,
      isEnabled: isBrokenOrPlaceholder ? false : Boolean(raw.isEnabled),
      downloadsCount: isBrokenOrPlaceholder ? 0 : (raw.downloadsCount || 0),
    };
  });
}

const SANITIZED_DEFAULT_DOWNLOAD_ITEMS = sanitizeDownloadItemsList(DEFAULT_DOWNLOAD_ITEMS);

class DownloadCenterService {
  private items: DownloadItem[];
  private launcherSettings: DownloadLauncherSettings;
  private listeners: Set<Listener> = new Set();

  constructor() {
    this.items = this.loadItems();
    this.launcherSettings = this.loadLauncherSettings();
  }

  private loadItems(): DownloadItem[] {
    if (typeof window === 'undefined') return SANITIZED_DEFAULT_DOWNLOAD_ITEMS;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return sanitizeDownloadItemsList(parsed);
        }
      }
    } catch (err) {
      console.warn('Error loading download center items:', err);
    }
    return SANITIZED_DEFAULT_DOWNLOAD_ITEMS;
  }

  private loadLauncherSettings(): DownloadLauncherSettings {
    if (typeof window === 'undefined') return DEFAULT_LAUNCHER_SETTINGS;
    try {
      const raw = localStorage.getItem(LAUNCHER_SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            ...DEFAULT_LAUNCHER_SETTINGS,
            ...parsed,
            badges: Array.isArray(parsed.badges) ? parsed.badges : DEFAULT_LAUNCHER_SETTINGS.badges,
            previewCards: Array.isArray(parsed.previewCards) ? parsed.previewCards : DEFAULT_LAUNCHER_SETTINGS.previewCards,
            stats: Array.isArray(parsed.stats) ? parsed.stats : DEFAULT_LAUNCHER_SETTINGS.stats,
          };
        }
      }
    } catch (err) {
      console.warn('Error loading download launcher settings:', err);
    }
    return DEFAULT_LAUNCHER_SETTINGS;
  }

  public getSettings(): DownloadLauncherSettings {
    return { ...this.launcherSettings };
  }

  public saveSettings(newSettings: DownloadLauncherSettings) {
    this.launcherSettings = newSettings;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(LAUNCHER_SETTINGS_KEY, JSON.stringify(newSettings));
      } catch (err) {
        console.error('Error saving download launcher settings:', err);
      }
    }
    this.notify();
  }

  public resetSettingsToDefaults() {
    this.saveSettings(DEFAULT_LAUNCHER_SETTINGS);
  }

  private saveToStorage(items: DownloadItem[]) {
    this.items = items;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      } catch (err) {
        console.error('Error saving download center items:', err);
      }
    }
    this.notify();
  }

  public getItems(): DownloadItem[] {
    return [...this.items].sort((a, b) => a.order - b.order);
  }

  public getItemsByCategory(category: DownloadCategory): DownloadItem[] {
    return this.getItems().filter((item) => item.category === category);
  }

  public getItemById(id: string): DownloadItem | undefined {
    return this.items.find((item) => item.id === id);
  }

  public saveItems(newItems: DownloadItem[]) {
    this.saveToStorage(newItems);
  }

  public addItem(item: Omit<DownloadItem, 'id'>): DownloadItem {
    const newId = `dl_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const fullItem: DownloadItem = {
      ...item,
      id: newId,
      downloadsCount: item.downloadsCount || 0,
      order: item.order || this.items.length + 1,
    };
    const updated = [...this.items, fullItem];
    this.saveToStorage(updated);
    return fullItem;
  }

  public updateItem(id: string, updates: Partial<DownloadItem>): DownloadItem | null {
    const idx = this.items.findIndex((item) => item.id === id);
    if (idx === -1) return null;
    const updated = [...this.items];
    updated[idx] = { ...updated[idx], ...updates };
    this.saveToStorage(updated);
    return updated[idx];
  }

  public deleteItem(id: string): boolean {
    const filtered = this.items.filter((item) => item.id !== id);
    if (filtered.length === this.items.length) return false;
    this.saveToStorage(filtered);
    return true;
  }

  public incrementDownloadCount(id: string) {
    const item = this.getItemById(id);
    if (item) {
      this.updateItem(id, { downloadsCount: (item.downloadsCount || 0) + 1 });
    }
  }

  public resetToDefaults() {
    this.saveToStorage(SANITIZED_DEFAULT_DOWNLOAD_ITEMS);
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((listener) => listener());
  }
}

export const downloadCenterService = new DownloadCenterService();
