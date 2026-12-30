import { safeGetLocalStorage, safeSetLocalStorage } from '../utils/safeStorage';

export interface FaqItem {
  id: string;
  category: string;
  questionAr: string;
  answerAr: string;
  questionEn: string;
  answerEn: string;
}

export interface HelpGuideSection {
  id: string;
  titleAr: string;
  titleEn: string;
  icon?: string;
  contentAr: string;
  contentEn: string;
}

export interface LegalPageData {
  slug: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  category: 'legal' | 'support';
  contentAr: string;
  contentEn: string;
  metaTitleAr: string;
  metaTitleEn: string;
  metaDescriptionAr: string;
  metaDescriptionEn: string;
  ogImage: string;
  published: boolean;
  updatedAt: string;
  faqItems?: FaqItem[];
  helpGuideSections?: HelpGuideSection[];
}

const STORAGE_KEY = 'goldpulse_legal_pages_v2';
const BASE_DOMAIN = 'https://goldpulselive.com';

export const DEFAULT_LEGAL_PAGES: LegalPageData[] = [
  // 1. Privacy Policy
  {
    slug: 'privacy',
    titleAr: 'سياسة الخصوصية وحماية البيانات الشخصية',
    titleEn: 'Privacy Policy & User Data Governance',
    subtitleAr: 'ميثاق الشفافية الرسمي لكيفية تعامل منصة نبض الذهب مباشر مع بيانات التصفح والحسابات والإعلانات',
    subtitleEn: 'How GoldPulse Live collects, safeguards, and limits personal data across web and mobile services',
    category: 'legal',
    published: true,
    updatedAt: '2026-12-14',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'سياسة الخصوصية | نبض الذهب مباشر (goldpulselive.com)',
    metaTitleEn: 'Privacy Policy | GoldPulse Live',
    metaDescriptionAr: 'تعرف على التزام منصة نبض الذهب مباشر بحماية خصوصية الزوار، بيانات تسجيل الدخول عبر Firebase، سياسة إعلانات جوجل على الويب، وآلية حذف الحساب الفوري.',
    metaDescriptionEn: 'Read GoldPulse Live’s privacy standards covering optional Firebase sign-in, web advertising disclosure (Google AdSense), analytics consent, and instant account erasure.',
    contentAr: `
- **آخر مراجعة للوثيقة:** 14 ديسمبر 2026
- **جهة التشغيل:** منصة نبض الذهب مباشر — GoldPulse Live
- **المقر:** القاهرة، جمهورية مصر العربية
- **العنوان الإلكتروني الرسمي:** https://goldpulselive.com
- **بريد فريق الخصوصية:** privacy@goldpulselive.com
- **بوابة حذف الحساب المباشرة:** https://goldpulselive.com/delete-account

## أولاً: التصفح المفتوح دون إلزام بالتسجيل
تتيح منصة **نبض الذهب مباشر** لكل زائر متابعة الأسعار الحية للذهب والفضة والعملات والبيتكوين، وتصفح الشارت التفاعلي والمقالات الاقتصادية وحاسبات الذهب الـ 17 بالكامل دون الحاجة إلى إنشاء حساب أو إدخال أي بيانات شخصية.

## ثانياً: البيانات الاختيارية عند إنشاء حساب
إذا قررت تسجيل حساب اختياري عبر البريد الإلكتروني أو حساب Google أو حساب Apple (المُدار بواسطة Firebase Authentication) لحفظ محفظتك الذهبية أو تفعيل تنبيهات الأسعار، تقتصر البيانات المعالَجة على:
- **معلومات التعريف الأساسية:** الاسم الظاهر، البريد الإلكتروني، ومعرّف الحساب الداخلي.
- **مقتنيات المحفظة الذهبية الشخصية:** الأوزان والعيارات وأسعار الشراء التي تدخلها بنفسك لمزامنة تقييمك اللحظي عبر أجهزتك؛ تظل هذه الأرقام خاصة بك ولا تُباع أو تُعرض لجهات خارجية.
- **تفضيلات التنبيهات السعرية:** مستويات الأسعار المستهدفة ورموز الإشعارات الفورية (Push Tokens) التي تفعلها طوعياً لاستلام تنبيهات حركة الذهب.

## ثالثاً: الإعلانات وملفات تعريف الارتباط على نسخة الويب
لتغطية تكاليف خوادم البث اللحظي وفريق التحرير المالي وإبقاء الموقع مجانياً بالكامل، قد يعرض الموقع الإلكتروني (\`https://goldpulselive.com\`) إعلانات مقدّمة من شركاء موثوقين مثل **Google AdSense**.
- يجوز لشركة Google وشركائها استخدام ملفات تعريف الارتباط لعرض إعلانات ملائمة استناداً إلى زياراتك السابقة للموقع أو لمواقع أخرى على الإنترنت، مع احترام اختياراتك عبر نموذج الموافقة (Google Consent Mode v2).
- يمكنك إدارة تفضيلات الإعلانات المخصصة أو إيقافها في أي وقت عبر [إعدادات إعلانات Google](https://adssettings.google.com) أو عبر نافذة تفضيلات الخصوصية في الموقع.
- **استقلالية تطبيقات الهاتف:** التطبيقات الرسمية لـ نبض الذهب مباشر على متاجر الهواتف مجانية تماماً ولا تجمع بيانات تتبع إعلاني عبر التطبيقات ولا تطلب إذن الوصول إلى الموقع الجغرافي (GPS).

## رابعاً: أمان النقل والتخزين
تُشفّر جميع الاتصالات بين متصفحك وخوادمنا باستخدام بروتوكول **HTTPS / TLS** الحديث، كما نطبّق سياسات فصل صارمة لقواعد البيانات وصلاحيات الوصول.

## خامساً: حقوقك في الوصول والتصحيح والحذف النهائي
يحق لكل مستخدم مسجل تعديل بياناته أو طلب مسح حسابه وجميع مقتنيات محفظته وتنبيهاته نهائياً بضغطة زر عبر [صفحة حذف الحساب الرسمية](https://goldpulselive.com/delete-account) أو بإرسال طلب إلى **privacy@goldpulselive.com**. لا نجمع عمداً أي بيانات تخص الأطفال دون السن القانوني المعمول به.
`,
    contentEn: `
- **Last Reviewed:** December 14, 2026
- **Operator:** GoldPulse Live (نبض الذهب مباشر)
- **Jurisdiction:** Cairo, Arab Republic of Egypt
- **Official Portal:** https://goldpulselive.com
- **Privacy Desk:** privacy@goldpulselive.com
- **Self-Service Account Deletion:** https://goldpulselive.com/delete-account

## 1. Open Browsing Without Mandatory Sign-Up
Every live gold, silver, forex, and Bitcoin feed, interactive chart, editorial article, and financial calculator on **GoldPulse Live** is freely accessible without registering an account.

## 2. Optional Account & Portfolio Information
If you choose to create an account via Email/Password, Google Sign-In, or Sign in with Apple (powered by Firebase Authentication), we process strictly what is required to run your features:
- **Core Account Identifiers:** Display name, email address, and unique user identifier.
- **Personal Gold Portfolio Entries:** Weights, karats, and purchase prices voluntarily entered to sync live valuations across your sessions.
- **Price Alerts & Device Push Tokens:** Optional target prices and push notification identifiers you configure to receive instant market alerts.

## 3. Web Advertising & Google AdSense Disclosure
To fund real-time data pipelines and independent Arabic/English market journalism while keeping all tools free, the web portal (\`https://goldpulselive.com\`) may serve ads through **Google AdSense**.
- Third-party vendors, including Google, use cookies to serve ads based on a user’s prior visits to this site or other websites, subject to your consent preferences under **Google Consent Mode v2**.
- Visitors may opt out of personalized advertising anytime via [Google Ads Settings](https://adssettings.google.com) or our site consent preferences.
- **Mobile Apps Notice:** Official GoldPulse Live mobile apps contain zero third-party ad tracking SDKs and never request GPS location permissions.

## 4. Transport Security & Data Erasure
All traffic to \`https://goldpulselive.com\` is encrypted via **HTTPS/TLS**. You can permanently delete your account, sessions, and portfolio data anytime at [https://goldpulselive.com/delete-account](https://goldpulselive.com/delete-account) or by contacting **privacy@goldpulselive.com**.
`,
  },

  // 2. Terms of Service
  {
    slug: 'terms',
    titleAr: 'اتفاقية وشروط استخدام منصة نبض الذهب مباشر',
    titleEn: 'Terms & Conditions of Use',
    subtitleAr: 'الضوابط التنظيمية لاستخدام بيانات الأسعار والأدوات الحسابية والمحفظة الذهبية والمحتوى التحريري',
    subtitleEn: 'Rules governing access to GoldPulse Live market data, calculators, portfolio tools, and journalism',
    category: 'legal',
    published: true,
    updatedAt: '2026-12-20',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'شروط الاستخدام | نبض الذهب مباشر',
    metaTitleEn: 'Terms of Use | GoldPulse Live',
    metaDescriptionAr: 'اطلع على شروط الاستخدام المنظمة لمتابعة الأسعار المباشرة والمحتوى التحريري والمحفظة الذهبية وتنبيهات الأسعار داخل نبض الذهب مباشر.',
    metaDescriptionEn: 'Review the governing Terms of Use for GoldPulse Live’s market feeds, analytical articles, portfolio tools, and price alerts.',
    contentAr: `
## 1. الموافقة على الشروط
باستعراض صفحات موقع **نبض الذهب مباشر** (**https://goldpulselive.com**) أو الاستفادة من أي أداة أو تطبيق مرتبط به، فإنك توافق على الالتزام بهذه الضوابط التنظيمية المحدّثة بتاريخ 20 ديسمبر 2026.

## 2. طبيعة الخدمة المعلوماتية
تعمل نبض الذهب مباشر كمنصة إعلامية وتقنية لمتابعة أسعار الذهب والفضة والعملات والبيتكوين، وتقديم تقارير إخبارية وحاسبات رياضية مساعدة. المنصة **ليست شركة تداول أو وساطة مالية ولا تتلقى ودائع أو أموالاً من المستخدمين**.

## 3. حدود الاعتماد على الأرقام المباشرة
نبذل عناية تقنية متواصلة لتحديث الأسعار من البورصات العالمية وسعر الصرف وسوق الصاغة المصري بأعلى سرعة ممكنة، لكن تظل كل الأسعار استرشادية لمتابعة السوق وقد تختلف جزئياً عن فاتورة تاجر محدد بسبب المصنعية أو هامش التنفيذ الفوري.

## 4. الاستخدام المشروع وحظر الكشط الآلي
يُلتزم باستخدام أدوات المحفظة الذهبية وتنبيهات الأسعار والحاسبات للأغراض الشخصية والمعلوماتية المشروعة، ويُحظر استخراج بيانات الموقع أو واجهاته البرمجية آلياً عبر أدوات الكشط التجاري دون موافقة مكتوبة مسبقة، أو محاولة تعطيل خوادم البث اللحظي.

## 5. حقوق النشر والملكية الفكرية
كافة المقالات التحريرية، التصميمات، الهوية البصرية، والبرمجيات المنشورة على **goldpulselive.com** مملوكة حصرياً لإدارة نبض الذهب مباشر ولا يجوز إعادة نسخها تجارياً دون إسناد صريح وإذن مسبق.

## 6. التواصل القانوني
للاستفسارات التعاقدية أو البلاغات القانونية: **legal@goldpulselive.com**.
`,
    contentEn: `
## 1. Agreement to Terms
Accessing **GoldPulse Live** (**https://goldpulselive.com**) or using its calculators, charts, newsroom, or mobile applications constitutes acceptance of these Terms of Use effective December 20, 2026.

## 2. Informational Scope
GoldPulse Live operates exclusively as a financial information publisher and market-data utility. We are not a broker, dealer, exchange, or licensed investment advisor and never hold customer funds.

## 3. Reference Quotes & Market Latency
Although we maintain high-frequency upstream market connections, every spot rate, local gram benchmark, and price-gap figure is provided “as is” for informational tracking and may differ slightly from executed retail dealer quotes.

## 4. Acceptable Use & Anti-Scraping Policy
Users may access live dashboards, calculators, personal portfolios, and price alerts for lawful informational use. Unauthorized automated scraping, bulk commercial redistribution, or abuse of platform APIs is strictly prohibited.

## 5. Intellectual Property & Legal Inquiries
All original editorial reports, software, layouts, and branding belong to GoldPulse Live. Direct legal notices to **legal@goldpulselive.com**.
`,
  },

  // 3. Cookie Policy
  {
    slug: 'cookies',
    titleAr: 'سياسة ملفات تعريف الارتباط وتفضيلات الموافقة',
    titleEn: 'Cookie & Consent Preferences Policy',
    subtitleAr: 'شرح شفاف لكيفية عمل ملفات الكوكيز والتخزين المحلي وتفضيلات إعلانات الويب في نبض الذهب مباشر',
    subtitleEn: 'Transparent guide to functional cookies, browser storage, and web ad consent on GoldPulse Live',
    category: 'legal',
    published: true,
    updatedAt: '2026-12-14',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'سياسة ملفات تعريف الارتباط (Cookies) | نبض الذهب مباشر',
    metaTitleEn: 'Cookie Policy | GoldPulse Live',
    metaDescriptionAr: 'كيف نستخدم ملفات تعريف الارتباط الضرورية وملفات التحليلات وإعلانات جوجل أدسنس على الويب، وكيف تتحكم في تفضيلاتك بسهولة.',
    metaDescriptionEn: 'Details on essential session cookies, preference storage, analytics, and Google AdSense consent controls on GoldPulse Live.',
    contentAr: `
## 1. لماذا نستخدم ملفات تعريف الارتباط والتخزين المحلي؟
نعتمد على ملفات نصية خفيفة داخل المتصفح لتحسين سرعة التحميل وتذكر اختياراتك اليومية مثل الدولة الافتراضية (مصر أو السعودية أو الإمارات)، الوضع النهاري أو الليلي، ولغة العرض، بالإضافة إلى تأمين جلسة الدخول الاختيارية.

## 2. تصنيف الملفات المستخدمة على موقع الويب
- **ملفات التشغيل والأمان الأساسية:** لازمة لتشغيل واجهة المنصة وحفظ جلستك وتفضيلات الخصوصية.
- **ملفات قياس الأداء وتطوير المحتوى:** تساعدنا في معرفة أكثر التقارير والحاسبات فائدة للقراء لتحسين جودة التغطية الاقتصادية.
- **ملفات الإعلانات على الويب (Google AdSense):** تُستخدم فقط على متصفح الويب وفق إعدادات الموافقة الخاصة بك لعرض إعلانات تدعم استمرار الخدمة المجانية، ويمكن تعديلها أو رفض الإعلانات المخصصة في أي وقت.

## 3. التحكم الكامل بيد المستخدم
يمكنك مسح الكوكيز أو تقييدها من إعدادات متصفحك، كما يمكنك تحديث قرار الموافقة في أي وقت أو التواصل مع فريق الخصوصية عبر **privacy@goldpulselive.com**.
`,
    contentEn: `
## 1. Purpose of Browser Cookies & Storage
GoldPulse Live uses lightweight browser storage to remember your preferred country board, dark/light theme, language selection, and authenticated session state.

## 2. Categories Used on the Web
- **Strictly Necessary Storage:** Keeps core navigation, security tokens, and consent decisions functioning properly.
- **Analytics & Quality Measurement:** Helps our editorial team understand which price guides and calculators serve readers best.
- **Web Advertising (Google AdSense):** Used exclusively on web browsers in accordance with Consent Mode v2 preferences to keep the platform free. Mobile apps remain completely free of ad-tracking cookies.

## 3. Managing Your Choices
You may clear or block cookies through your browser settings or reach **privacy@goldpulselive.com** for assistance.
`,
  },

  // 4. Disclaimer
  {
    slug: 'disclaimer',
    titleAr: 'إخلاء المسؤولية المالي والتحريري',
    titleEn: 'Financial & Editorial Disclaimer',
    subtitleAr: 'إيضاح رسمي بأن محتوى نبض الذهب مباشر إخباري ومعلوماتي ولا يمثل توصية بالشراء أو البيع',
    subtitleEn: 'Official confirmation that GoldPulse Live provides educational market data and journalism, never personal investment advice',
    category: 'legal',
    published: true,
    updatedAt: '2026-12-14',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'إخلاء المسؤولية المالي | نبض الذهب مباشر',
    metaTitleEn: 'Financial Disclaimer | GoldPulse Live',
    metaDescriptionAr: 'إقرار شفاف بأن جميع أسعار الذهب والتحليلات والتقارير الاقتصادية على نبض الذهب مباشر تُنشر لأغراض المعلومات فقط وليست استشارة مالية.',
    metaDescriptionEn: 'GoldPulse Live publishes spot prices, calculators, and economic reports strictly for informational utility—not regulated brokerage or investment advice.',
    contentAr: `
## 1. محتوى إخباري وتحليلي محايد
تلتزم إدارة **نبض الذهب مباشر (goldpulselive.com)** بتقديم بيانات أسعار الذهب والفضة والفوركس والبيتكوين والتقارير الاقتصادية لأغراض **المعرفة والمتابعة والتثقيف المالي فقط**. لا يشكّل أي مقال أو رسم بياني أو مؤشر فني دعوةً أو توصيةً مباشرة لشراء أو بيع أي أصل مالي أو سلعة.

## 2. عدم تقديم خدمات وساطة أو إدارة محافظ
لا تمارس المنصة أي نشاط وساطة مالية، ولا تدير أموالاً لصالح الغير، ولا تبيع ذهباً مادياً بشكل مباشر؛ ويظل القارئ صاحب القرار والمسؤول الكامل عن تقييم ملاءمة أي خطوة ادخارية أو استثمارية لوضعه المالي.

## 3. تفاوت أسعار التنفيذ الفعلي في الصاغة
تستند الأسعار الفورية إلى مزودات البورصة الدولية وسعر الصرف، ومع ذلك قد يختلف السعر التنفيذي لدى كل تاجر صاغة تبعاً للمصنعية والدمغة وهامش السيولة وقت الشراء أو البيع. يُنصح دائماً بمراجعة فاتورة الشراء والتحقق من الأسعار لدى أكثر من تاجر مرخّص.
`,
    contentEn: `
## 1. Strictly Informational & Educational Publication
All live metal quotes, currency feeds, charts, calculators, and news analyses on **GoldPulse Live (goldpulselive.com)** are published solely for informational and educational reference. Nothing on this site constitutes personalized financial, tax, or legal advice.

## 2. Independent Non-Broker Status
GoldPulse Live is neither a licensed brokerage nor a physical bullion retailer and does not accept client deposits. Readers retain sole responsibility for their own saving and investment decisions.

## 3. Retail Execution Variance
Displayed spot benchmarks reflect international bullion parity and indicative spreads; actual shop invoices vary by dealer workmanship, hallmarking charges, and local market liquidity.
`,
  },

  // 5. Risk Disclosure
  {
    slug: 'risk-disclosure',
    titleAr: 'بيان الإفصاح عن مخاطر تقلب الأسواق',
    titleEn: 'Market Volatility & Risk Disclosure',
    subtitleAr: 'تنبيه موضوعي حول طبيعة تقلبات المعادن النفيسة والعملات والأصول الرقمية',
    subtitleEn: 'Objective briefing on price volatility across precious metals, currencies, and digital assets',
    category: 'legal',
    published: true,
    updatedAt: '2026-12-14',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'الإفصاح عن المخاطر المالية | نبض الذهب مباشر',
    metaTitleEn: 'Market Risk Disclosure | GoldPulse Live',
    metaDescriptionAr: 'فهم المخاطر المرتبطة بتقلبات أسعار الذهب والفضة والفوركس والبيتكوين وأهمية إدارة المدخرات بمسؤولية.',
    metaDescriptionEn: 'Understand price volatility, macro shocks, and leverage risks across gold, silver, forex, and Bitcoin markets.',
    contentAr: `
## 1. طبيعة التذبذب في أسواق الذهب والعملات
تخضع أسعار الذهب والفضة والعملات والبيتكوين لتغيرات متسارعة ترتبط بقرارات أسعار الفائدة، بيانات التضخم العالمية، تحولات السيولة، والأحداث الجيوسياسية. الأداء التاريخي لأي أصل لا يضمن تكراره مستقبلاً.

## 2. مخاطر الأجل القصير والمضاربة بالرافعة المالية
شراء الذهب المادي بغرض البيع السريع خلال أيام قد يؤدي إلى خسارة بسبب الفارق بين سعر البيع والشراء وتكلفة المصنعية؛ كما أن التداول بالهامش أو الرافعة المالية في أسواق الفوركس والعملات الرقمية يحمل خطراً مرتفعاً لفقدان رأس المال.

## 3. مبادئ الحذر المالي
ننصح دائماً بالاحتفاظ باحتياطي نقدي للطوارئ، وعدم استثمار أموال مخصصة لالتزامات قريبة، واستشارة مستشار مالي مرخص قبل الدخول في قرارات استثمارية كبرى.
`,
    contentEn: `
## 1. Intrinsic Price Volatility
Precious metals, foreign exchange rates, and digital assets can swing rapidly around interest-rate decisions, inflation surprises, and global macro shocks. Historical trends never guarantee future returns.

## 2. Short-Term Spreads & Leverage Hazard
Attempting short-term flips in physical bullion risks losses from dealer spreads and fabrication premiums, while leveraged trading in FX or crypto can rapidly wipe out invested capital.

## 3. Prudent Personal Planning
Never risk funds needed for essential near-term obligations, diversify responsibly, and consult a qualified licensed financial advisor when making major allocation decisions.
`,
  },

  // 6. Refund Policy
  {
    slug: 'refund-policy',
    titleAr: 'سياسة مجانية الخدمات',
    titleEn: 'Free Platform Access Policy',
    subtitleAr: 'جميع أدوات وأسعار ومقالات نبض الذهب مباشر متاحة مجاناً للجميع',
    subtitleEn: 'Every live price board, calculator, portfolio tracker, and article on GoldPulse Live is completely free',
    category: 'legal',
    published: true,
    updatedAt: '2026-12-14',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'سياسة مجانية الخدمات | نبض الذهب مباشر',
    metaTitleEn: 'Free Access Policy | GoldPulse Live',
    metaDescriptionAr: 'تؤكد منصة نبض الذهب مباشر أن كافة أدوات الأسعار والحاسبات والمحفظة الذهبية متاحة مجاناً بالكامل دون اشتراكات مدفوعة.',
    metaDescriptionEn: 'GoldPulse Live provides all live quotes, calculators, and personal portfolio tools free of charge with zero mandatory subscriptions.',
    contentAr: `
## مجانية كاملة بدون رسوم خفية
توفر منصة **نبض الذهب مباشر (goldpulselive.com)** كافة شاشات الأسعار الحية، الشارت التفاعلي، مؤشر الفجوة السعرية في مصر، الحاسبات الـ 17، والمحفظة الذهبية الحية **مجاناً بالكامل** لجميع المستخدمين دون أي اشتراكات مدفوعة أو رسوم مخفية.

لأي استفسار أو طلب مساعدة أو إلغاء حساب مجاني: **support@goldpulselive.com** أو عبر [بوابة حذف الحساب](https://goldpulselive.com/delete-account).
`,
    contentEn: `
## 100% Free Access Across Web & Mobile
All live market tickers, interactive charts, Egypt Fair Price Gap monitors, 17 financial calculators, and personal Gold Portfolio tools on **GoldPulse Live** are provided completely free without paid tiers or hidden fees.

For support or voluntary account removal, email **support@goldpulselive.com** or visit [Account Deletion](https://goldpulselive.com/delete-account).
`,
  },

  // 7. Delete Account
  {
    slug: 'delete-account',
    titleAr: 'بوابة حذف الحساب ومسح البيانات نهائياً',
    titleEn: 'Permanent Account & Data Deletion Portal',
    subtitleAr: 'احذف حسابك ومحفظتك وبياناتك الشخصية المسجلة في نبض الذهب مباشر بضغطة واحدة',
    subtitleEn: 'Self-service portal to permanently erase your GoldPulse Live profile, portfolio holdings, and tokens',
    category: 'legal',
    published: true,
    updatedAt: '2026-12-14',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'حذف الحساب والبيانات | نبض الذهب مباشر',
    metaTitleEn: 'Delete Account | GoldPulse Live',
    metaDescriptionAr: 'اطلب الحذف النهائي والفوري لحسابك وجميع بياناتك في منصة وتطبيق نبض الذهب مباشر.',
    metaDescriptionEn: 'Permanently delete your GoldPulse Live account and synchronized portfolio records in seconds.',
    contentAr: `
## 1. حق المسح النهائي الفوري
توفر منصة **نبض الذهب مباشر** لكل مستخدم مسجل آلية مباشرة لمسح حسابه وكافة البيانات المرتبطة به نهائياً دون تعقيد أو فترات انتظار طويلة.

## 2. نطاق البيانات المشمولة بالمسح
بمجرد تأكيد الهوية وتنفيذ الحذف، يُزال فوراً من خوادمنا:
- سجل المصادقة في **Firebase Authentication** والاسم والبريد الإلكتروني والصورة الشخصية.
- كافة سجلات المحفظة الذهبية الشخصية، قوائم المراقبة، وإعدادات تنبيه الأسعار.
- رموز الإشعارات المرتبطة بالحساب وجلسات الدخول النشطة.

## 3. خطوات التنفيذ
1. افتح **[https://goldpulselive.com/delete-account]** أو ادخل إلى **إعدادات الحساب > حذف الحساب** داخل التطبيق.
2. أكد ملكيتك للحساب عبر **Firebase Authentication** ثم اختر تأكيد الحذف النهائي.
3. يمكنك أيضاً مراسلتنا من بريدك المسجل على **privacy@goldpulselive.com** ليُستكمل مسح أي بقايا احتياطية خلال 48 ساعة بحد أقصى.
`,
    contentEn: `
## 1. Direct Self-Service Erasure
Registered GoldPulse Live members can permanently erase their accounts and stored data at any time through our automated portal.

## 2. What Gets Deleted
Confirming deletion immediately purges:
- Your Firebase Authentication credential, display name, email address, and avatar.
- All personal Gold Portfolio holdings, watchlists, and price-alert tokens.
- Linked notification tokens, OAuth revocation tokens, and active sign-in sessions.

## 3. How to Delete
Visit **https://goldpulselive.com/delete-account** (or **Profile > Delete Account** inside the app), verify ownership via Firebase Authentication, and confirm. Residual backups clear within 48 hours. Email **privacy@goldpulselive.com** if you need manual assistance.
`,
  },

  // 8. About Us (Deep E-E-A-T Publisher Identity — 700+ words!)
  {
    slug: 'about',
    titleAr: 'عن نبض الذهب مباشر — الهوية التحريرية وفريق البيانات',
    titleEn: 'About GoldPulse Live — Editorial Mission & Pricing Architecture',
    subtitleAr: 'منصة صحفية ومالية عربية متخصصة في رصد أسعار الذهب بالثانية ودولار الصاغة والأسواق العالمية بشفافية كاملة',
    subtitleEn: 'An independent Arabic-first financial publication & real-time bullion terminal serving Egypt, the Gulf, and global markets',
    category: 'support',
    published: true,
    updatedAt: '2026-12-14',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'من نحن — عن منصة نبض الذهب مباشر (goldpulselive.com)',
    metaTitleEn: 'About GoldPulse Live | Real-Time Gold Terminal & Editorial Desk',
    metaDescriptionAr: 'تعرف على رسالة نبض الذهب مباشر، كيفية بناء شاشات السعر الرسمي وسعر الصاغة في مصر، معايير غرفة الأخبار الاقتصادية، وفريق التحرير والبيانات.',
    metaDescriptionEn: 'Discover GoldPulse Live’s mission, dual Official vs Al-Sagha Egypt pricing transparency, macroeconomic newsroom standards, and official contact channels.',
    contentAr: `
## 1. قصة تأسيس «نبض الذهب مباشر»
أُطلقت منصة **نبض الذهب مباشر (GoldPulse Live)** عبر نطاقها الرسمي **https://goldpulselive.com** انطلاقاً من احتياج حقيقي يواجهه كل مدّخر ومستثمر ومُقبل على الزواج في مصر والسعودية والإمارات والوطن العربي: صعوبة الوصول إلى شاشة واحدة سريعة، دقيقة، وشفافة تجمع بين **السعر العالمي الفوري للأونصة**، و**السعر المحلي العادل المحسوب بسعر الصرف الرسمي**، و**السعر الفعلي المتداول في سوق الصاغة المصري** مع تفسير واضح لأسباب التحرك اليومي.

على مدى سنوات، تشتّت القارئ العربي بين صفحات بطيئة تنسخ أرقاماً متأخرة، وبين قنوات غير موثقة تثير الهلع دون معادلات شفافة. لذلك بنينا نبض الذهب مباشر كمنصة مالية تحريرية تجمع بين **هندسة البيانات الفورية** وبين **الصحافة الاقتصادية المسؤولة** التي تشرح الأرقام ولا تكتفي بعرضها.

## 2. ماذا نقدم للقارئ والمستثمر العربي يومياً؟
- **مؤشر التسعير المزدوج في مصر (السعر الرسمي مقابل الصاغة):** نعرض للمستخدم بوضوح تام كلاً من السعر العادل المشتق لحظياً من XAU/USD وسعر الدولار البنكي، إلى جانب تسعير سوق الصاغة المصري مع حساب فوري لـ **دولار الصاغة الضمني** و**الفجوة السعرية بالجنيه والنسبة المئوية**.
- **تغطية لحظية لأسواق الخليج والعالم:** جداول محدثة بالثانية لعيارات 24، 22، 21، 18، 14 والجنيه الذهب والسبائك من 1 جرام حتى 1 كيلوجرام في مصر والسعودية والإمارات والكويت وقطر والبحرين وعُمان والأردن والعراق والمغرب وأوروبا وأمريكا.
- **غرفة أخبار وتحليلات اقتصادية يومية:** تقارير مكتوبة بعناية تربط بين قرارات الاحتياطي الفيدرالي الأمريكي، بيانات التضخم (CPI وPCE)، تقارير الوظائف، وحركة النفط والدولار وبين انعكاسها المباشر على سعر الجرام في السوق العربي.
- **رسوم بيانية تفاعلية وجداول تاريخية (7 أيام و30 يوماً):** شارت احترافي يدعم الذهب والفضة والبيتكوين والدولار لتتبع الاتجاه العام ومقارنة أسعار اليوم بالأسبوع والشهر الماضي.
- **منظومة الحاسبات المالية والمحفظة الحية:** 17 أداة عملية تشمل حاسبة المصنعية والدمغة وضريبة 14%، حاسبة السبائك والكاش باك، حاسبة زكاة الذهب الشرعية (نصاب 85 جرام عيار 24 بنسبة 2.5%)، ومحفظة ذهب شخصية تحسب قيمة مقتنياتك لحظة بلحظة مجاناً.

## 3. معايير الموثوقية والشفافية (E-E-A-T)
تخضع كافة صفحات البيانات والمقالات في نبض الذهب مباشر لمبادئ واضحة:
1. **إظهار المصدر والوقت الفعلي:** نعرض وقت آخر تحديث للأسعار بوضوح ونفصل صراحةً بين قيمة المعدن الخام وتكاليف المصنعية والضريبة.
2. **الاستقلالية والتحييد التام:** لا نبيع سبائك ولا نتقاضى عمولات ترويج لشركات وساطة، ولا نقدم توصيات استثمارية مضللة؛ هدفنا تمكين القارئ من المعلومة الدقيقة ليتخذ قراره بوعي.
3. **التصحيح السريع والشفاف:** نرحب دائماً بملاحظات القراء والتجار حول أي رقم أو تقرير عبر قنواتنا الرسمية ونحدّث البيانات فوراً بعد التحقق.

## 4. قنوات التواصل الرسمية مع الإدارة والتحرير
- **الموقع الرسمي:** https://goldpulselive.com
- **الدعم الفني واستفسارات المستخدمين:** support@goldpulselive.com
- **غرفة التحرير وتصحيح البيانات:** hello@goldpulselive.com
- **شؤون الخصوصية وحذف الحساب:** privacy@goldpulselive.com
- **البلاغات القانونية:** legal@goldpulselive.com
`,
    contentEn: `
## 1. Why We Built GoldPulse Live
**GoldPulse Live (https://goldpulselive.com)** was created to solve a daily frustration for savers, jewelers, and investors across Egypt, Saudi Arabia, the UAE, and the broader Arab world: finding one fast, transparent publication that combines international XAU/USD spot feeds, official FX gram parity, Egypt’s implied Sagha Dollar gap, and plain-language economic journalism.

## 2. Core Pillars of Our Platform
- **Egypt Dual Pricing Transparency:** Instant side-by-side visibility of Official Bank Parity versus Live Al-Sagha pricing, complete with live implied Sagha USD and Fair Price Gap metrics.
- **GCC & Global Precious Metals Coverage:** Real-time 24K, 22K, 21K, 18K, and 14K gram rates, Gold Pound coins, and 1g–1kg bullion valuations across Egypt, Saudi Arabia, UAE, Kuwait, Qatar, Jordan, and major global currencies.
- **Macroeconomic & Gold Newsroom:** Original Arabic and English market briefs translating Federal Reserve policy, US CPI/NFP prints, Treasury yields, and oil shifts into clear local gold context.
- **Interactive Charts, 7/30-Day History & 17 Free Calculators:** Live multi-asset charts (Gold, Silver, Forex, Bitcoin), historical tables, Making Fee & VAT calculators, Zakat Nisab (85g 24K) calculators, and a free personal Gold Portfolio tracker.

## 3. Editorial Independence & Trust Standards
We publish data timestamps transparently, separate raw bullion value from retail workmanship, remain independent of brokers or paid signal groups, and promptly correct any verified inaccuracy.

## 4. Official Channels
- **Website:** https://goldpulselive.com
- **Support:** support@goldpulselive.com
- **Editorial Desk:** hello@goldpulselive.com
- **Privacy:** privacy@goldpulselive.com
`,
  },

  // 8B. Contact Us Page
  {
    slug: 'contact',
    titleAr: 'تواصل مع فريق نبض الذهب مباشر',
    titleEn: 'Contact GoldPulse Live',
    subtitleAr: 'قنوات الاتصال المباشرة مع الدعم الفني، غرفة التحرير المالي، وفريق الخصوصية',
    subtitleEn: 'Direct email channels for reader support, editorial corrections, and privacy requests',
    category: 'support',
    published: true,
    updatedAt: '2026-12-14',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'اتصل بنا | نبض الذهب مباشر',
    metaTitleEn: 'Contact Us | GoldPulse Live',
    metaDescriptionAr: 'تواصل مباشرة مع إدارة موقع نبض الذهب مباشر للاستفسارات التقنية أو اقتراحات التغطية الاقتصادية أو طلبات الخصوصية.',
    metaDescriptionEn: 'Reach the GoldPulse Live editorial, technical support, and privacy desks directly.',
    contentAr: `
## قنوات التواصل المعتمدة
يرحّب فريق **نبض الذهب مباشر** (**https://goldpulselive.com**) بمراسلات القراء والمختصين يومياً عبر البريد الرسمي المخصص لكل قسم:

- **الدعم الفني وتطبيقات الهاتف:** support@goldpulselive.com
- **غرفة التحرير واقتراح التقارير وتصحيح الأرقام:** hello@goldpulselive.com
- **طلبات الخصوصية وحذف الحسابات:** privacy@goldpulselive.com
- **الشؤون القانونية وحقوق النشر:** legal@goldpulselive.com

## متوسط زمن الرد
تُراجع الرسائل الواردة يومياً ويُرد على استفسارات الدعم والتصحيحات التحريرية خلال **24 ساعة عمل**.
`,
    contentEn: `
## Verified Contact Channels
Reach the **GoldPulse Live** team (**https://goldpulselive.com**) directly through the dedicated desk matching your inquiry:

- **Technical Support & Mobile Apps:** support@goldpulselive.com
- **Editorial Newsroom & Data Corrections:** hello@goldpulselive.com
- **Privacy & Account Deletion:** privacy@goldpulselive.com
- **Legal & Copyright Inquiries:** legal@goldpulselive.com

## Typical Response Window
Most reader support and data verification requests receive a reply within **24 business hours**.
`,
  },

  // 9. FAQ Page
  {
    slug: 'faq',
    titleAr: 'الأسئلة الشائعة حول أسعار الذهب ومنصة نبض الذهب مباشر',
    titleEn: 'Frequently Asked Questions',
    subtitleAr: 'إجابات مباشرة ووافية حول حساب الأسعار، دولار الصاغة، الزكاة، المصنعية، والمحفظة الذهبية',
    subtitleEn: 'Clear answers covering live gold pricing, Egypt Sagha dollar, Zakat nisab, making fees, and portfolio tools',
    category: 'support',
    published: true,
    updatedAt: '2026-12-14',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'الأسئلة الشائعة | نبض الذهب مباشر',
    metaTitleEn: 'FAQ | GoldPulse Live',
    metaDescriptionAr: 'إجابات واضحة على أكثر الأسئلة تداولاً حول سعر الذهب اليوم في مصر والخليج، دولار الصاغة، الفجوة السعرية، وحساب زكاة الذهب.',
    metaDescriptionEn: 'Answers to the most common questions about live gold rates, Egypt Sagha spreads, bullion fees, Zakat, and free portfolio sync.',
    contentAr: 'موسوعة الإجابات السريعة لزوار منصة نبض الذهب مباشر.',
    contentEn: 'Quick answers for GoldPulse Live readers and savers.',
    faqItems: [
      {
        id: 'faq_1',
        category: 'prices',
        questionAr: 'ما الفرق بين «السعر الرسمي» و«السعر في الصاغة» على نبض الذهب مباشر؟',
        answerAr: 'يمثل «السعر الرسمي» القيمة العادلة للذهب المحسوبة من الأونصة العالمية XAU/USD مضروبة في سعر صرف الدولار البنكي، بينما يعكس «السعر في الصاغة» السعر المتداول داخل السوق المصري محسوباً بدولار الصاغة الضمني مع إظهار الفجوة السعرية بينهما لحظياً.',
        questionEn: 'What is the difference between Official Price and Al-Sagha Price in Egypt?',
        answerEn: 'Official Price multiplies live XAU/USD by official bank USD/EGP parity, while Al-Sagha Price reflects the domestic Egyptian dealer rate using the implied Sagha Dollar and displays the live price gap.',
      },
      {
        id: 'faq_2',
        category: 'prices',
        questionAr: 'هل أسعار الجرام المعروضة تشمل المصنعية والدمغة؟',
        answerAr: 'الأسعار المعروضة في الجداول الرئيسية تمثل سعر الذهب الخام بدون مصنعية أو دمغة، ويمكنك إدخال قيمة المصنعية والوزن في الحاسبة السريعة أو حاسبة المصنعية لمعرفة إجمالي الفاتورة شاملة الضريبة.',
        questionEn: 'Do listed gram rates include retail making fees and VAT?',
        answerEn: 'Core table quotes represent pure metal value before workmanship or VAT. Enter your gram weight and dealer fee inside our calculator for an itemized total invoice.',
      },
      {
        id: 'faq_3',
        category: 'zakat',
        questionAr: 'كيف يُحسب نصاب زكاة الذهب لعيار 21 وعيار 18؟',
        answerAr: 'النصاب الشرعي هو 85 جراماً من الذهب الخالص عيار 24، وهو ما يعادل نحو 97.14 جراماً من عيار 21 أو 113.33 جراماً من عيار 18؛ فإذا بلغ الذهب هذا القدر وحال عليه الحول تُخرج 2.5% من قيمته الخام وقت الإخراج.',
        questionEn: 'How is the 85g 24K Zakat threshold converted for 21K and 18K gold?',
        answerEn: '85 grams of pure 24K gold corresponds to approximately 97.14g of 21K or 113.33g of 18K. Once held for one lunar year, 2.5% of live melt value is payable.',
      },
      {
        id: 'faq_4',
        category: 'portfolio',
        questionAr: 'هل أحتاج إلى إنشاء حساب لمتابعة الأسعار أو استخدام الحاسبات؟',
        answerAr: 'لا؛ كل الأسعار الحية والشارت والمقالات والحاسبات مفتوحة مجاناً دون تسجيل، بينما يتيح لك الحساب المجاني عبر Google أو البريد الإلكتروني مزامنة محفظتك الذهبية وتنبيهات الأسعار بين أجهزتك.',
        questionEn: 'Do I need an account to view prices or use the calculators?',
        answerEn: 'No—all prices, charts, news, and calculators are freely open without sign-in. Optional free sign-in syncs your personal Gold Portfolio and price alerts across devices.',
      },
      {
        id: 'faq_5',
        category: 'apps',
        questionAr: 'كم مرة تتحدث أسعار الذهب والفضة والبيتكوين على المنصة؟',
        answerAr: 'تتحدث شاشة الأسعار العالمية والمحلية تلقائياً كل عدة ثوانٍ أثناء عمل البورصات العالمية مع عرض توقيت آخر تحديث أمامك دون الحاجة لإعادة تحميل الصفحة.',
        questionEn: 'How frequently do live gold, silver, and Bitcoin prices refresh?',
        answerEn: 'Market feeds refresh automatically every few seconds during active global sessions with a visible timestamp—no manual reload required.',
      },
      {
        id: 'faq_6',
        category: 'account',
        questionAr: 'كيف يمكنني حذف حسابي وبياناتي إذا رغبت في ذلك؟',
        answerAr: 'يمكنك حذف حسابك ومحفظتك نهائياً في أي لحظة عبر صفحة حذف الحساب الرسمية (https://goldpulselive.com/delete-account) أو من إعدادات ملفك الشخصي.',
        questionEn: 'How can I permanently delete my account and stored data?',
        answerEn: 'Visit https://goldpulselive.com/delete-account or open Account Settings inside the app to erase your profile and portfolio permanently.',
      },
    ],
  },

  // 10. Help Center Page
  {
    slug: 'help-center',
    titleAr: 'دليل استخدام أدوات وشاشات نبض الذهب مباشر',
    titleEn: 'Platform User Guide & Help Center',
    subtitleAr: 'شرح سريع للاستفادة القصوى من شاشات الأسعار، الشارت التفاعلي، الفجوة السعرية، والحاسبات',
    subtitleEn: 'Quick walkthrough of live price boards, interactive charts, Egypt price gap, and calculators',
    category: 'support',
    published: true,
    updatedAt: '2026-12-14',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'مركز المساعدة | نبض الذهب مباشر',
    metaTitleEn: 'Help Center | GoldPulse Live',
    metaDescriptionAr: 'تعرف خطوة بخطوة على كيفية استخدام لوحة الأسعار، التبديل بين الرسمي والصاغة، قراءة الشارت، وحساب المصنعية وزكاة الذهب.',
    metaDescriptionEn: 'Step-by-step instructions for navigating live prices, Official vs Sagha tabs, multi-asset charts, and gold calculators.',
    contentAr: 'دليل الاستخدام التفاعلي لمنصة نبض الذهب مباشر.',
    contentEn: 'Interactive help guide for GoldPulse Live.',
    helpGuideSections: [
      {
        id: 'guide_prices',
        titleAr: '1. التبديل بين الدول وبين السعر الرسمي وسعر الصاغة',
        titleEn: '1. Switching Countries & Egypt Official vs Sagha Modes',
        icon: 'BarChart2',
        contentAr: 'اضغط على علم الدولة أعلى لوحة الأسعار لاختيار مصر أو السعودية أو الإمارات أو أي دولة من قائمة الأسواق، وفي حالة مصر يمكنك التبديل الفوري بين السعر الرسمي وسعر الصاغة لرؤية دولار الصاغة والفجوة السعرية مباشرة.',
        contentEn: 'Click the country selector above the karat grid to switch between Egypt, Saudi Arabia, UAE, or global markets. On Egypt, toggle instantly between Official Parity and Al-Sagha modes.',
      },
      {
        id: 'guide_chart',
        titleAr: '2. متابعة الشارت التفاعلي للذهب والفضة والبيتكوين والدولار',
        titleEn: '2. Using the Multi-Asset Interactive Superchart',
        icon: 'Zap',
        contentAr: 'بالضغط على أي بطاقة سوقية أعلى الصفحة (الذهب العالمي، الفضة، الفوركس، البيتكوين) ينتقل الشارت التفاعلي فوراً لعرض الشموع والتاريخ السعري ومؤشرات الاتجاه الفني لذلك الأصل.',
        contentEn: 'Select Gold, Silver, Forex, or Bitcoin from the top market cards to switch the live interactive chart and technical indicators seamlessly.',
      },
      {
        id: 'guide_tools',
        titleAr: '3. استخدام حاسبات المصنعية والسبائك وزكاة الذهب',
        titleEn: '3. Running Making-Fee, Bullion & Zakat Calculators',
        icon: 'Calculator',
        contentAr: 'اختر الدولة والعيار والوزن داخل الحاسبة الفورية أو افتح صفحة الأدوات الـ 17 لحساب فاتورة الشراء شاملة ضريبة المصنعية، أو التحقق من نصاب زكاة الذهب (85 جم عيار 24) بأسعار اللحظة.',
        contentEn: 'Use the homepage quick calculator or explore all 17 dedicated tools to compute making fees, bullion resale proceeds, currency conversions, and exact Zakat obligations.',
      },
      {
        id: 'guide_portfolio',
        titleAr: '4. حفظ مقتنياتك في المحفظة الذهبية الحية',
        titleEn: '4. Managing Your Personal Live Gold Portfolio',
        icon: 'User',
        contentAr: 'سجّل سبائكك وجنيهاتك الذهبية بالوزن وسعر الشراء في قسم المحفظة لمتابعة صافي الربح أو الخسارة لحظة بلحظة، ويمكنك تسجيل الدخول بحساب Google لمزامنتها بأمان.',
        contentEn: 'Record your gold bars, sovereign coins, or silver items in the Portfolio view to monitor real-time valuation and unrealized gains across sessions.',
      },
    ],
  },

  // 10B. Editorial Policy
  {
    slug: 'editorial-policy',
    titleAr: 'الميثاق التحريري ومعايير النشر المالي',
    titleEn: 'Editorial Charter & Financial Journalism Standards',
    subtitleAr: 'الضوابط المهنية التي تحكم كتابة الأخبار والتقارير والتحليلات داخل غرفة أخبار نبض الذهب مباشر',
    subtitleEn: 'Newsroom principles governing accuracy, sourcing, neutrality, and YMYL review at GoldPulse Live',
    category: 'legal',
    published: true,
    updatedAt: '2026-12-14',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'الميثاق التحريري | نبض الذهب مباشر',
    metaTitleEn: 'Editorial Policy | GoldPulse Live',
    metaDescriptionAr: 'تعرف على قواعد التحقق من الأرقام، الفصل بين الخبر والرأي، وعدم تضارب المصالح داخل غرفة تحرير نبض الذهب مباشر.',
    metaDescriptionEn: 'Our editorial charter covering fact-checking, objective financial reporting, sourcing transparency, and conflict-of-interest safeguards.',
    contentAr: `
## 1. رسالتنا في الصحافة الاقتصادية
تتعامل غرفة تحرير **نبض الذهب مباشر** مع أخبار الذهب والعملات كمسؤولية تمس مدخرات الأسر وقراراتها اليومية؛ ولذلك نلتزم بالدقة اللغوية والرقمية، والابتعاد التام عن العناوين المثيرة أو التوقعات الجازمة غير المستندة إلى بيانات.

## 2. التحقق من الأرقام والمصادر قبل النشر
- يُراجع كل تقرير اقتصادي أو دليل ادخاري للتأكد من مطابقة المعادلات الرياضية (وزن الأونصة 31.1034768 جم، نسب العيارات القياسية، قواعد نصاب الزكاة، وتطبيق ضريبة المصنعية في مصر).
- نعتمد في تغطية الاقتصاد الكلي على البيانات الرسمية الصادرة عن البنوك المركزية (الفيدرالي الأمريكي والمركزي المصري والأوروبي) ومجلس الذهب العالمي ورابطة سوق السبائك في لندن (LBMA).

## 3. الاستقلالية ومنع تضارب المصالح
تُفصل قرارات التحرير والمحتوى بشكل كامل عن أي شبكات إعلانية آلية على الويب؛ لا ننشر مقالات دعائية مقنّعة لصالح شركات وساطة أو قنوات توصيات، ونوضح دائماً أن محتوَانا معلوماتي وتعليمي فقط.

## 4. تحديث المحتوى وتصحيح الأخطاء
تُحدّث الأدلة المعرفية دورياً عند تغير القواعد الضريبية أو أوضاع السوق مع إثبات تاريخ التحديث أعلى الصفحة. لأي ملاحظة تحريرية راسلنا على **hello@goldpulselive.com**.
`,
    contentEn: `
## 1. Responsible Financial Publishing
Because gold and FX coverage directly informs household saving decisions, the **GoldPulse Live Newsroom** prioritizes factual clarity over sensational headlines or guaranteed market forecasts.

## 2. Verification & Institutional Sourcing
Every guide and market report is checked against standardized bullion mathematics (31.1034768g per troy ounce, official fineness ratios, and tax frameworks) and anchored to primary institutional releases from central banks, the World Gold Council, and the LBMA.

## 3. Editorial Independence
Newsroom decisions operate completely independently from automated web advertising. We refuse disguised broker promotions and label every analytical piece strictly as informational.

## 4. Continuous Updates
Evergreen articles carry transparent revision dates. Submit editorial inquiries or factual notes to **hello@goldpulselive.com**.
`,
  },

  // 11. Pricing Methodology & Data Sources
  {
    slug: 'methodology',
    titleAr: 'منهجية تسعير الذهب ودولار الصاغة ومصادر البيانات الحية',
    titleEn: 'Bullion Pricing Methodology, Sagha Dollar & Market Data Pipeline',
    subtitleAr: 'مرجع هندسي ومالي شفاف يشرح معادلات السعر الرسمي العالمي، دولار الصاغة والفجوة السعرية في مصر، وفصل السعر الخام عن المصنعية والضريبة',
    subtitleEn: 'Complete technical & financial specification of GoldPulse Live’s XAU/USD spot parity math, Egypt Implied Sagha Dollar & Fair Price Gap, and data verification',
    category: 'legal',
    published: true,
    updatedAt: '2026-12-20',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'منهجية تسعير الذهب ودولار الصاغة والفجوة السعرية | نبض الذهب مباشر',
    metaTitleEn: 'Pricing Methodology, Sagha Dollar & Data Sources | GoldPulse Live',
    metaDescriptionAr: 'اكتشف المعادلة الرياضية لتحويل أونصة الذهب XAU/USD إلى عيارات 24 و21 و18، ومعادلة دولار الصاغة والفجوة السعرية في مصر، ومصادر الأسعار الحية.',
    metaDescriptionEn: 'Full breakdown of our XAU/USD-to-gram mathematical model, Egypt Implied Sagha Dollar & Fair Price Gap formulas, upstream spot feeds, and historical data integrity.',
    contentAr: `
## 1. معادلة السعر الرسمي العادل (Global Spot Parity)
تبدأ دورة التسعير داخل محرك **نبض الذهب مباشر** بسحب السعر الفوري لأونصة الذهب العالمية بالدولار الأمريكي (**XAU/USD**) وتطبيق ثلاث خطوات رياضية قياسية معتمدة لدى رابطة سوق السبائك في لندن (LBMA):
1. **استخراج سعر جرام عيار 24 النقي بالدولار:** نقسم سعر الأونصة الفوري على الوزن الدولي الدقيق للأونصة الترويسية (**31.1034768 جرام**).
2. **التحويل إلى العملة المحلية:** نضرب سعر جرام 24 بالدولار في سعر الصرف البنكي الرسمي الحي للعملة المختارة (الجنيه المصري \`EGP\`، الريال السعودي \`SAR\`، الدرهم الإماراتي \`AED\`، الدينار الكويتي \`KWD\`، وأكثر من 60 عملة عالمية).
3. **اشتقاق العيارات القياسية والمسكوكات:**
   - **عيار 24 (نقاء 999.9):** \`سعر جرام 24 الخام × 1.000\` (المعيار القياسي للسبائك الاستثمارية).
   - **عيار 22 (نقاء 916.7):** \`سعر جرام 24 الخام × (22 ÷ 24)\`.
   - **عيار 21 (نقاء 875.0):** \`سعر جرام 24 الخام × (21 ÷ 24)\` (العيار الرئيسي الأكثر سيولة في مصر والعالم العربي).
   - **عيار 18 (نقاء 750.0):** \`سعر جرام 24 الخام × (18 ÷ 24)\`.
   - **عيار 14 (نقاء 585.0):** \`سعر جرام 24 الخام × (14 ÷ 24)\`.
   - **الجنيه الذهب القياسي (8 جرامات عيار 21):** \`سعر جرام عيار 21 × 8\` (يحتوي على **7.00 جرامات** بالضبط من الذهب الخالص عيار 24).

## 2. معادلة «سعر الصاغة» و«دولار الصاغة» و«الفجوة السعرية» في مصر
ينفرد السوق المصري أحياناً بتسعير محلي في أسواق الصاغة يختلف جزئياً عن السعر المحسوب بدولار البنوك الرسمي نتيجة عوامل العرض والطلب المحلي على السبائك والتحوط. ولتوفير أعلى درجات الشفافية، يعرض **نبض الذهب مباشر** وضعين متوازيين:
- **دولار الصاغة المحسوب (Implied Sagha USD/EGP):** يُستخرج رياضياً من المعادلة:
  \`دولار الصاغة = (سعر بيع جرام عيار 24 في الصاغة × 31.1034768) ÷ سعر الأونصة العالمية XAU/USD\`
- **التتبع اللحظي المستمر:** عند ضبط سعر أو فارق دولار الصاغة، يستمر محرك التسعير في تحديث أسعار عيارات 24 و21 و18 والجنيه الذهب في الصاغة **تلقائياً بالثانية** مع كل حركة لأونصة الذهب العالمية \`XAU/USD\` طوال اليوم.
- **الفجوة السعرية (Fair Price Gap):** تقيس الفرق الصافي بالجنيه المصري وبالنسبة المئوية بين **سعر بيع عيار 21 في الصاغة** و**السعر العادل الرسمي** المحسوب بدولار البنك (\`الفجوة = سعر الصاغة - السعر الرسمي\`)، إضافة إلى توضيح فارق البيع والشراء لدى التاجر (Dealer Spread) بشكل مستقل تماماً.

## 3. سلسلة مزودي البيانات وفلاتر الحماية من القيم الشاذة
- **تعدد المصادر (Multi-Provider Failover):** يرتبط الخادم بسلسلة مزودات أسعار فورية للمعادن الثمينة (\`XAU/USD\` و\`XAG/USD\`) وأسعار صرف العملات والبيتكوين، مع تبديل تلقائي فوري في حال تأخر أي مصدر لضمان استمرارية البث كل 5 إلى 15 ثانية.
- **حواجز الأمان الرقمية (Anomaly Circuit Breakers):** يخضع كل تحديث لفحص الحداثة الزمنية وفلاتر القفزات غير المنطقية قبل اعتماده في واجهة الموقع أو محرك تنبيهات الأسعار أو ويدجت الهاتف.
- **الأرشيف التاريخي والشارت التفاعلي:** تعتمد جميع الرسوم البيانية وجداول الأداء التاريخي على شموع وإغلاقات سوقية حقيقية موثقة دون أي بيانات مولّدة عشوائياً.

## 4. الفصل الصارم بين الذهب الخام والمصنعية والضريبة
جميع الأسعار المعلنة في جداول العيارات والسبائك تمثل **قيمة معدن الذهب الخام فقط**، ولا تشمل:
- **مصنعية الصائغ أو رسوم تغليف السبائك** (والتي تتفاوت حسب الوزن والشركة المنتجة ونوع المشغولات، مع استرداد جزئي «كاش باك» للسبائك المغلفة عند إعادة البيع بغلافها السليم).
- **رسوم الدمغة وضريبة القيمة المضافة** (في مصر تُحتسب ضريبة القيمة المضافة بنسبة 14% على قيمة المصنعية فقط وليس على قيمة الذهب الخام، بينما تُعفى السبائك الاستثمارية المؤهلة بنقاء 999.9 من ضريبة القيمة المضافة في السعودية والإمارات).
- يمكنك حساب الفاتورة النهائية بدقة عبر [حاسبة مصنعية الذهب والضريبة](https://goldpulselive.com/tools/gold-making-fee) و[حاسبة زكاة الذهب الشرعية (نصاب 85 جم عيار 24)](https://goldpulselive.com/tools/gold-zakat).
`,
    contentEn: `
## 1. Official Global Spot Parity Formula
The **GoldPulse Live** pricing engine converts real-time international spot gold (**XAU/USD**) into local benchmarks using standardized LBMA bullion math:
1. **Pure 24K Gram (USD):** \`Spot_XAU_USD ÷ 31.1034768\` (exact international troy ounce weight in grams).
2. **Local 24K Gram:** Multiplied by the live official USD exchange rate (\`EGP\`, \`SAR\`, \`AED\`, \`KWD\`, \`EUR\`, and 60+ currencies).
3. **Standard Karat & Coin Scaling:**
   - **24K (999.9 Fine Bullion):** \`Local_24K × 1.000\`
   - **22K (916.7):** \`Local_24K × (22 ÷ 24)\`
   - **21K (875.0 Arab Benchmark):** \`Local_24K × (21 ÷ 24)\`
   - **18K (750.0):** \`Local_24K × (18 ÷ 24)\`
   - **14K (585.0):** \`Local_24K × (14 ÷ 24)\`
   - **Gold Pound Coin (8g of 21K):** \`Local_21K × 8\` (contains exactly **7.00g** of fine 24K gold).

## 2. Egypt Dual Pricing: Implied Sagha Dollar & Fair Price Gap
Because domestic supply/demand in Egypt’s physical gold market (Al-Sagha) can price an effective USD/EGP rate different from official bank FX, GoldPulse Live surfaces two transparent side-by-side modes:
- **Implied Sagha USD/EGP:** \`(Local_Sagha_24K_Sell_EGP × 31.1034768) ÷ Spot_XAU_USD\`
- **Tick-by-Tick Dynamic Tracking:** Local Al-Sagha 24K, 21K, 18K, and Gold Pound quotes automatically track every real-time movement in global \`XAU/USD\` using the active Sagha USD benchmark.
- **Fair Price Gap:** \`Local_Sagha_21K_Sell - Official_Global_21K\` reported in both EGP per gram and percentage terms, strictly separated from the dealer bid/ask spread.

## 3. Multi-Source Redundancy, Anomaly Guards & Historical Integrity
Spot metals (\`XAU/USD\`, \`XAG/USD\`), FX pairs, and Bitcoin feeds run over redundant providers with automatic failover every 5–15 seconds, freshness checks, and anomaly circuit-breakers. Interactive charts and annual archives rely exclusively on verified market OHLCV history.

## 4. Raw Bullion vs. Retail Workmanship & Tax Separation
Published gram and bar tables represent pure raw metal value excluding retail making fees, hallmarking stamp duties, and VAT (in Egypt, 14% VAT applies strictly to the making fee rather than the raw gold value; in Saudi Arabia and the UAE, qualifying 999.9 investment bullion is zero-rated). Use our [Making Fee Calculator](https://goldpulselive.com/tools/gold-making-fee) and [85g 24K Gold Zakat Calculator](https://goldpulselive.com/tools/gold-zakat) for net retail totals.
`,
  },

  // 12. Corrections Policy
  {
    slug: 'corrections-policy',
    titleAr: 'سياسة مراجعة وتصحيح الأخطاء بشفافية',
    titleEn: 'Corrections & Accuracy Accountability Policy',
    subtitleAr: 'كيف نتعامل مع أي بلاغ يتعلق بخطأ رقمي أو تحريري داخل نبض الذهب مباشر',
    subtitleEn: 'Our transparent workflow for investigating and correcting factual or numerical issues',
    category: 'legal',
    published: true,
    updatedAt: '2026-12-14',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'سياسة تصحيح الأخطاء | نبض الذهب مباشر',
    metaTitleEn: 'Corrections Policy | GoldPulse Live',
    metaDescriptionAr: 'التزام إدارة نبض الذهب مباشر بمراجعة البلاغات الرقمية والتحريرية وتحديث الصفحات بشفافية خلال 24 إلى 48 ساعة.',
    metaDescriptionEn: 'How GoldPulse Live receives, audits, and resolves reported numerical or editorial corrections promptly.',
    contentAr: `
## 1. أولوية الدقة قبل السرعة
في منصة تتابع أسعار الذهب لحظياً، نؤمن أن الشفافية في تصحيح أي خلل هي أساس بناء الثقة المستدامة مع القراء.

## 2. آلية الإبلاغ عن أي ملاحظة
إذا لاحظت تفاوتاً غير معتاد في إحدى الحاسبات، أو معلومة بحاجة للتحديث في مقال اقتصادي، أرسل رابط الصفحة وتفاصيل الملاحظة مباشرة إلى: **hello@goldpulselive.com**.

## 3. جدول المعالجة والتحديث
- **بلاغات المعادلات أو شاشات الأسعار:** تُفحص هندسياً خلال **24 ساعة** وتُصحح فور التحقق من السبب.
- **بلاغات المقالات والتقارير:** تُراجع تحريرياً خلال **48 ساعة عمل** مع تحديث تاريخ آخر مراجعة الظاهر على المقال.
`,
    contentEn: `
## 1. Accuracy First
Transparently acknowledging and fixing verified errors is central to earning long-term reader trust in financial publishing.

## 2. Submitting a Correction Request
Report any formula bug, broken display, or outdated factual detail to **hello@goldpulselive.com** along with the page URL and supporting context.

## 3. Resolution Standards
- **Pricing or calculator bugs:** Audited within **24 hours** and patched promptly once confirmed.
- **Editorial updates:** Reviewed within **48 business hours** with the visible last-updated timestamp refreshed transparently.
`,
  },
];

type Listener = () => void;
const listeners: Set<Listener> = new Set();

class LegalPagesService {
  private pages: LegalPageData[];

  constructor() {
    this.pages = this.loadPages();
  }

  private loadPages(): LegalPageData[] {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return DEFAULT_LEGAL_PAGES;
      }
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: LegalPageData[] = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const pageMap = new Map(parsed.map((p) => [p.slug, p]));
          const alwaysFreshSlugs = new Set([
            'privacy',
            'terms',
            'cookies',
            'disclaimer',
            'risk-disclosure',
            'refund-policy',
            'delete-account',
            'about',
            'contact',
            'faq',
            'help-center',
            'editorial-policy',
            'methodology',
            'corrections-policy',
          ]);
          DEFAULT_LEGAL_PAGES.forEach((def) => {
            if (!pageMap.has(def.slug) || alwaysFreshSlugs.has(def.slug)) {
              pageMap.set(def.slug, def);
            }
          });
          return Array.from(pageMap.values());
        }
      }
    } catch (e) {
      console.warn('Failed to load legal pages from storage', e);
    }
    return DEFAULT_LEGAL_PAGES;
  }

  private savePagesToStorage(): void {
    try {
      safeSetLocalStorage(STORAGE_KEY, JSON.stringify(this.pages));
    } catch (e) {
      console.error('Failed to save legal pages', e);
    }
    this.notify();
  }

  public subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  private notify() {
    listeners.forEach((fn) => fn());
  }

  public getAllPages(): LegalPageData[] {
    return [...this.pages];
  }

  public getPublishedPages(): LegalPageData[] {
    return this.pages.filter((p) => p.published);
  }

  public getPageBySlug(slug: string): LegalPageData | undefined {
    return this.pages.find((p) => p.slug === slug);
  }

  public savePage(updatedPage: LegalPageData): LegalPageData {
    const index = this.pages.findIndex((p) => p.slug === updatedPage.slug);
    const timeNow = new Date().toISOString().split('T')[0];
    const pageToSave = { ...updatedPage, updatedAt: timeNow };

    if (index >= 0) {
      this.pages[index] = pageToSave;
    } else {
      this.pages.push(pageToSave);
    }

    this.savePagesToStorage();
    return pageToSave;
  }

  public resetToDefaults(): void {
    this.pages = DEFAULT_LEGAL_PAGES;
    this.savePagesToStorage();
  }

  public getBaseDomain(): string {
    return BASE_DOMAIN;
  }
}

export const legalPagesService = new LegalPagesService();
