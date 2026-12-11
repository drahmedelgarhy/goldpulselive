import { safeGetLocalStorage, safeSetLocalStorage } from '../utils/safeStorage';

export interface FaqItem {
  id: string;
  category: string; // e.g. 'registration', 'memberships', 'tokens', 'payments', 'apps', 'community', 'academy', 'affiliate'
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

const STORAGE_KEY = 'goldpulse_legal_pages_v1';
const BASE_DOMAIN = 'https://goldpulselive.com';

export const DEFAULT_LEGAL_PAGES: LegalPageData[] = [
  // 1. Privacy Policy
  {
    slug: 'privacy',
    titleAr: 'سياسة الخصوصية وحماية البيانات',
    titleEn: 'Privacy Policy & Data Protection',
    subtitleAr: 'الوثيقة الرسمية لحماية وتشفير بيانات مستخدمي منصة وتطبيق نبض الذهب مباشر وفق المعايير الدولية',
    subtitleEn: 'Official data protection and privacy documentation for GoldPulse Live web and mobile app users',
    category: 'legal',
    published: true,
    updatedAt: '2026-12-11',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'سياسة الخصوصية وحماية البيانات | نبض الذهب مباشر',
    metaTitleEn: 'Privacy Policy & Data Protection | نبض الذهب مباشر',
    metaDescriptionAr: 'سياسة الخصوصية الرسمية لمنصة نبض الذهب مباشر (goldpulselive.com) بما يشمل حماية بيانات الحساب، تسجيل الدخول بجوجل والإيميل عبر Firebase، المحفظة الذهبية، وحذف الحساب.',
    metaDescriptionEn: 'Official Privacy Policy for GoldPulse Live (goldpulselive.com), covering Firebase Authentication, Live Gold Portfolio data, cookies, and full account deletion.',
    contentAr: `
- **تاريخ آخر تحديث:** 11 ديسمبر 2026
- **المشغّل / اسم المنصة:** نبض الذهب مباشر — GoldPulse Live
- **الدولة:** جمهورية مصر العربية
- **الموقع الرسمي:** https://goldpulselive.com
- **بريد التواصل للخصوصية:** privacy@goldpulselive.com
- **رابط طلب حذف الحساب:** https://goldpulselive.com/delete-account

## 1. نطاق هذه السياسة
تنطبق سياسة الخصوصية هذه على موقع منصة **نبض الذهب مباشر (GoldPulse Live)** عبر الويب (\`https://goldpulselive.com\`) وجميع خدمات متابعة أسعار الذهب والفضة والبيتكوين والفوركس والمحفظة الذهبية والمجتمع والتنبيهات.

باستخدامك للمنصة أو التطبيق، فإنك تقر بأنك قرأت هذه السياسة وفهمت كيفية جمع البيانات ومعالجتها ومشاركتها والاختيارات المتاحة لك لإدارتها.

## 2. البيانات التي نجمعها أو تعالجها الحزم البرمجية المعتمدة

### أ. بيانات الحساب والمحفظة الذهبية والتنبيهات (بيانات اختيارية يقدمها المستخدم)
يمكن تصفح جميع أسعار الذهب والفضة والفوركس والبيتكوين والشارت والحاسبات الـ 17 مجاناً بالكامل دون إنشاء حساب؛ وعند اختيار إنشاء حساب أو استخدام الميزات التفاعلية، تعالج المنصة ما يلي فقط:
- **الاسم وعنوان البريد الإلكتروني ومعرّف الحساب (\`User ID\`)** (عند التسجيل الاختياري بالبريد الإلكتروني أو عبر تسجيل الدخول بـ Google / Firebase Authentication).
- **بيانات المحفظة الذكية للمعادن الثمينة (Portfolio) وحاسبة الزكاة:** الحيازات التي يُدخلها المستخدم طوعًا (الوزن، العيار، سعر الشراء، وتفضيلات الحول والنصاب) لحفظها ومزامنتها مع حسابه الخاص فقط.
- **بيانات المجتمع وطلبات الدعم:** المنشورات والتعليقات والرسائل التي يرسلها المستخدم طوعًا داخل مجتمع نبض الذهب مباشر.

### ب. المعرّفات الفنية اللازمة للتشغيل الأساسي فقط
- **معرّف التثبيت الخاص بـ Firebase (\`FID\`) ورمز الإشعارات الفورية (\`FCM Token\`):** يُستخدمان فقط عند منح إذن الإشعارات لإرسال تنبيهات الأسعار المطلوبة من المستخدم عبر خادم GoldPulse Live، **ولا يُشاركان أبداً مع أي شبكات إعلان أو أطراف ثالثة لأغراض التتبع أو الإعلان**، ويُحذفان فوراً عند تسجيل الخروج أو حذف الحساب.
- **لا إعلانات ولا تتبع داخل تطبيقات الهاتف:** تطبيقات الهاتف الرسمية لـ **نبض الذهب مباشر** مجانية بالكامل وخالية تماماً من الإعلانات ومن تتبع المستخدمين عبر التطبيقات.

### ج. الموقع الجغرافي
- **لا يطلب** التطبيق أي إذن نظام للوصول إلى الموقع الجغرافي الدقيق عبر GPS (\`ACCESS_FINE_LOCATION\` / \`ACCESS_COARSE_LOCATION\`).

## 3. التشفير وأمن نقل البيانات
- جميع الاتصالات بين التطبيق وخوادم \`https://goldpulselive.com\` مشفّرة بالكامل عبر **HTTPS / TLS**.

## 4. الاحتفاظ بالبيانات وحذف الحساب
- تحتفظ **GoldPulse Live** ببيانات الحساب ما دام نشطًا أو بالقدر اللازم لتقديم الخدمة.
- يمكنك حذف حسابك وجميع بياناتك نهائياً في أي وقت عبر البوابة الرسمية: [https://goldpulselive.com/delete-account](https://goldpulselive.com/delete-account) أو من داخل إعدادات الحساب، أو بمراسلتنا على **privacy@goldpulselive.com**.
- عند تنفيذ طلب الحذف عبر \`/api/account/delete\`: يتم فورًا حذف سجل المستخدم والملف الشخصي ورموز الإشعارات وجلسات الدخول وتفضيلات التنبيهات وحيازات المحفظة المرتبطة بالحساب.

## 5. خصوصية القُصّر والتواصل
لا تستهدف خدمات GoldPulse Live الأطفال دون السن القانوني للموافقة الرقمية المعمول به، ولا نجمع بياناتهم عمدًا. لأي استفسارات أو طلبات وصول أو تصحيح أو حذف: **privacy@goldpulselive.com**.
`,
    contentEn: `
- **Last Updated:** December 11, 2026
- **Operator / Platform Name:** GoldPulse Live
- **Country:** Egypt
- **Official Website:** https://goldpulselive.com
- **Privacy Contact Email:** privacy@goldpulselive.com
- **Account Deletion URL:** https://goldpulselive.com/delete-account

## 1. Scope of This Policy
This Privacy Policy applies to the **GoldPulse Live** web platform (\`https://goldpulselive.com\`) and its official mobile applications providing live market feeds (Gold, Silver, Bitcoin, Forex), personal Gold Portfolio, 17 calculators, Community, and price alerts.

## 2. Information We Collect (Optional / User-Initiated Only)
You can view all live spot prices, local gold rates across 63+ countries, live charts, and all 17 calculators completely free without creating an account. If you choose to create an account, GoldPulse Live processes:
- **Name, Email Address, and User ID** (via Email/Password or Google Sign-In powered by Firebase Authentication) solely for account management and syncing your personal settings.
- **Personal Gold Portfolio & Price Alert Preferences:** Weights, karats, and target alerts voluntarily entered by you, stored strictly for your own account.
- **Community Posts & Support Messages:** Content voluntarily submitted by you.

## 3. Technical Identifiers & Zero Third-Party Ad Tracking
- **Push Notification Token (Optional):** Used solely when you opt in to price alerts; deleted immediately upon sign-out or account deletion.
- **No Ad Tracking or Data Sales:** GoldPulse Live mobile apps contain **no third-party ads** and never sell or share your personal data with third-party data brokers or ad networks.
- **No Location Permissions:** The app never requests GPS or precise device location.

## 4. Encryption & Transport Security
All network requests between the app and \`https://goldpulselive.com\` are encrypted in transit over **HTTPS / TLS**.

## 5. Data Retention & Instant Account Deletion
You can permanently delete your account and all associated data at any time from inside the app or via [https://goldpulselive.com/delete-account](https://goldpulselive.com/delete-account), or by emailing **privacy@goldpulselive.com**. Execution via \`/api/account/delete\` immediately removes your profile, sessions, alert tokens, and saved portfolio holdings.

## 6. Children's Privacy & Contact
GoldPulse Live does not knowingly collect personal data from children under the applicable age of digital consent. Contact **privacy@goldpulselive.com** for any privacy requests.
`
  },

  // 2. Terms of Service
  {
    slug: 'terms',
    titleAr: 'شروط وبنود الاستخدام',
    titleEn: 'Terms of Service',
    subtitleAr: 'العقد والاتفاقية القانونية المنظمة لاستخدام منصة نبض الذهب مباشر وخدماتها المالية والتكنولوجية',
    subtitleEn: 'The legal agreement governing the use of GoldPulse Live platform and services',
    category: 'legal',
    published: true,
    updatedAt: '2026-12-11',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'شروط وبنود الاستخدام الرسمية | نبض الذهب مباشر',
    metaTitleEn: 'Official Terms of Service | نبض الذهب مباشر',
    metaDescriptionAr: 'اقرأ شروط الاستخدام الرسمية لمنصة نبض الذهب مباشر. البنود المنظمة للحسابات، الأسعار المباشرة، المحفظة الذهبية، وقواعد المجتمع.',
    metaDescriptionEn: 'Read the official Terms of Service for GoldPulse Live. Governing accounts, live gold prices, personal gold portfolio, and community guidelines.',
    contentAr: `
## 1. القبول بالبنود
بوصولك إلى منصة **GoldPulse Live** عبر الدومين الرسمي **https://goldpulselive.com** أو استخدام أي من تطبيقاتها على الهواتف والأجهزة المكتبية، فإنك تقر وتوافق صراحة على الالتزام الكامل بشروط وأحكام هذه الاتفاقية. إذا كنت لا توافق على أجزاء من هذه الشروط، يرجى الامتناع عن استخدام المنصة.

## 2. الأهلية وإنشاء الحسابات
- ينبغي ألا يقل عمر المستخدم عن 18 عاماً لإنشاء حساب والمشاركة في المجتمع.
- يتحمل المستخدم المسؤولية الكاملة عن حماية بيانات اعتماده وكلمة السر الخاصة بحسابه.
- يُمنع مشاركة الحساب أو إساءة استخدام خدمات المنصة. يحق للمنصة تجميد الحسابات المخالفة تلقائياً.

## 3. طبيعة الخدمات والمحفظة والمجتمع
- توفر **نبض الذهب مباشر (GoldPulse Live)** متابعة مجانية بالكامل لأسعار الذهب والفضة والبيتكوين والفوركس والفجوة السعرية في مصر والمحفظة الذهبية الحية والحاسبات الـ 17 والتحليل الفني المباشر ومجتمع نبض الذهب.
- تتيح المنصة حسابات اختيارية متزامنة عبر Firebase Authentication لحفظ المحفظة الذهبية وقائمة المراقبة والتنبيهات والمشاركة في المجتمع.

## 4. تنبيهات الأسعار والبيانات المرجعية
- تعتمد الأسعار المعروضة على مزودات البورصة العالمية وسعر الصرف وسوق الصاغة المصري كمعلومات استرشادية وتُحدّث لحظياً دون ضمان لتحقيق أرباح.

## 5. السلوك المسموح وقواعد المجتمع
نحن نلتزم ببيئة مجتمعية آمنة واحترافية. يُحظر تماماً على المستخدمين القيام بأي مما يلي في غرف الدردشة أو المنشورات:
1. نشر الإعلانات الفردية، أو الروابط الترويجية الخارجيّة، أو روابط قنوات التليجرام والمجموعات غير المصرح بها.
2. الترويج لعمليات احتيالية، أو تقديم وعود بأرباح مضمونة، أو إدارة المحافظ لحساب الغير.
3. استخدام الكلمات النابية، أو الخطاب المسيء، أو التعصب العرقي والديني.
4. استخدام البوتات أو أدوات الكشط الآلي (Scraping) للوصول إلى أسعار المنصة أو نسخ المحتوى دون إذن كتابي.

## 6. الملكية الفكرية
جميع العلامات التجارية، خوارزميات التحليل، واجهات المستخدم، البرمجيات، والتصميمات الموجودة على **https://goldpulselive.com** هي ملكية فكرية حصرية لـ GoldPulse Live ومحمية بموجب قوانين الملكية الفكرية الدولية.

## 7. حدود المسؤولية وإيقاف الخدمة
- تُقدم خدمات المنصة والأسعار والتحليلات "كما هي" وبدون أي ضمانات صريحة أو ضمنية لتحقيق أرباح تداول.
- تحتفظ GoldPulse Live بالحق في تعديل، تعليق، أو إنهاء أي حساب يمارس أنشطة ضارة أو يخرق الشروط دون إنذار مسبق.

## 8. التعديلات والقانون الحاكم
تحتفظ المنصة بحق تحديث شروط الاستخدام هذه في أي وقت. يخضع هذا العقد ويتفسر وفقاً للقوانين المعتمدة للشركات التقنية والمالية.

## 9. التواصل والتوصيل القانوني
لأي استفسارات قانونية بخصوص شروط الاستخدام:
- **البريد الإلكتروني:** legal@goldpulselive.com
- **الموقع الرسمي:** https://goldpulselive.com
`,
    contentEn: `
## 1. Acceptance of Terms
By accessing **GoldPulse Live** via our official website **https://goldpulselive.com** or using our official mobile apps, you acknowledge and accept these Terms of Service in full.

## 2. Account Eligibility & Security
- Users must be at least 18 years old to create an account or participate in community discussions.
- Account credentials are strictly non-transferable. Users are fully responsible for all actions taken under their registered account.

## 3. Free Platform Services & Personal Portfolio
- **GoldPulse Live** provides free real-time spot prices for Gold, Silver, Forex, and Bitcoin, local gold prices across 63+ countries, Egypt Fair Price Gap analytics, 17 calculators, technical indicators, and a personal Gold Portfolio tracker.
- Optional user accounts powered by Firebase Authentication synchronize your portfolio, watchlists, and price alerts across sessions.

## 4. Reference Market Data
- All displayed prices and charts are provided strictly for informational and educational reference without any guarantee of financial returns.

## 5. Community Conduct Rules
Users in our community feeds are strictly prohibited from:
1. Posting unauthorized external Telegram channels, referral links, or spam advertising.
2. Promoting guaranteed profit scams or illicit portfolio management schemes.
3. Engaging in harassment, hate speech, or offensive language.
4. Utilizing web scraping tools or automated bots against platform servers.

## 6. Intellectual Property
All code, designs, algorithms, visual elements, and logos on **https://goldpulselive.com** are protected under international copyright and intellectual property laws.

## 7. Limitation of Liability
GoldPulse Live provides market data and calculators on an "as-is" basis. We bear no liability for any trading losses or financial decisions made by users.

## 8. Legal Contact
- **Email:** legal@goldpulselive.com
- **Official Website:** https://goldpulselive.com
`
  },

  // 3. Cookie Policy
  {
    slug: 'cookies',
    titleAr: 'سياسة ملفات تعريف الارتباط (Cookies)',
    titleEn: 'Cookie Policy',
    subtitleAr: 'كيف نستخدم ملفات تعريف الارتباط وتقنيات التخزين الرقمي وإدارة موافقة الإعلانات على GoldPulse Live',
    subtitleEn: 'How we utilize cookies, digital storage, and ad consent controls on GoldPulse Live',
    category: 'legal',
    published: true,
    updatedAt: '2026-11-22',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'سياسة ملفات تعريف الارتباط | نبض الذهب مباشر',
    metaTitleEn: 'Cookie Policy | نبض الذهب مباشر',
    metaDescriptionAr: 'تعرف على أنواع ملفات تعريف الارتباط وتقنيات التخزين المحلي المستخدمة في GoldPulse Live لحفظ اللغة والمظهر وجلسة الحساب بأمان.',
    metaDescriptionEn: 'Learn about the essential cookies and local storage used on GoldPulse Live to secure sessions and save display preferences.',
    contentAr: `
## 1. ما هي ملفات تعريف الارتباط (Cookies)؟
ملفات تعريف الارتباط هي ملفات نصية صغيرة يتم تخزينها على متصفحك أو جهازك عند زيارة موقعنا الرسمي **https://goldpulselive.com**. تساعد هذه الملفات في تذكر تفضيلاتك (مثل اللغة والمظهر والدولة المختارة)، وتوفير تسجيل دخول سلس وآمن.

## 2. أنواع الملفات التي نستخدمها
نستخدم الفئات التالية من ملفات تعريف الارتباط وتقنيات التخزين المحلي (LocalStorage):

### أ. ملفات ضرورية للغاية (Essential Cookies)
هذه الملفات مطلوبة لتشغيل الموقع بشكل موثوق؛ حيث تمكنك من التنقل بين الصفحات وتمرير رموز المصادقة الآمنة وحفظ اللغة والمظهر وتفضيلاتك.

### ب. ملفات التفضيلات والوظائف (Functional Storage)
تتيح للموقع والتطبيق تذكر خياراتك السابقة مثل لغة العرض والدولة المختارة والمظهر البصري وقائمة المراقبة.

### ج. تطبيقات الهاتف خالية من تتبع الإعلانات
تطبيقات الهاتف الرسمية لـ **GoldPulse Live** لا تستخدم إعلانات خارجية أو ملفات تتبع إعلاني عبر التطبيقات.

## 3. إدارة التفضيلات
يمكنك مسح أو تعطيل ملفات تعريف الارتباط في أي وقت من إعدادات المتصفح أو من إعدادات حسابك.

## 4. التواصل بشأن الكوكيز
- **البريد الإلكتروني:** privacy@goldpulselive.com
- **الموقع:** https://goldpulselive.com/cookies
`,
    contentEn: `
## 1. What are Cookies?
Cookies and local storage are small files stored on your device when visiting **https://goldpulselive.com** to support security, sessions, and saved preferences.

## 2. Categories of Storage We Use
- **Essential Storage:** Crucial for core platform capabilities, authentication, and session security.
- **Functional Preferences:** Remembers theme, language, selected country, and watchlist state.
- **Zero Ad Tracking on Mobile Apps:** Official GoldPulse Live mobile apps contain no third-party advertising SDKs or cross-app tracking.

## 3. Managing Preferences
You can clear or disable cookies anytime in your browser preferences.

## 4. Contact Information
- **Privacy Email:** privacy@goldpulselive.com
- **URL:** https://goldpulselive.com/cookies
`
  },

  // 4. Disclaimer
  {
    slug: 'disclaimer',
    titleAr: 'إخلاء المسؤولية المالي والتكنولوجي',
    titleEn: 'Financial & Technological Disclaimer',
    subtitleAr: 'بيان إخلاء المسؤولية الرسمي لمنصة نبض الذهب مباشر بشأن أسعار الأسواق والتحليل الفني',
    subtitleEn: 'Official disclaimer statement regarding live market data, calculators, and technical indicators on GoldPulse Live',
    category: 'legal',
    published: true,
    updatedAt: '2026-12-11',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'إخلاء المسؤولية المالي والرسمي | نبض الذهب مباشر',
    metaTitleEn: 'Financial & Legal Disclaimer | نبض الذهب مباشر',
    metaDescriptionAr: 'تأكيد رسمي بأن GoldPulse Live هي منصة برمجية ومعلوماتية ولا تقدم استشارات مالية ملزمة. المستخدم مسؤول عن قراراته الاستثمارية بالكامل.',
    metaDescriptionEn: 'Official statement that GoldPulse Live is an informational platform and does not provide financial advice. Users bear full responsibility for their decisions.',
    contentAr: `
## 1. طبيعة المنصة
منصة **GoldPulse Live** (الموقع الرسمي **https://goldpulselive.com**) هي منصة تقنية ومعلوماتية متخصصة في عرض أسعار الذهب والفضة والعملات والبيتكوين لحظة بلحظة مع حاسبات الذهب والمؤشرات الفنية المباشرة.

## 2. ليست شركة وساطة أو مستشاراً مالياً
- **GoldPulse Live ليست شركة وساطة مالية (Brokerage Firm)** ولا تقوم باستلام أموال المستثمرين أو تنفيذ صفقات تداول أو حفظ أصول.
- **المنصة ليست مستشاراً مالياً معتمداً (Financial Advisor)**، وكل ما يُعرض من أسعار أو رسوم بيانية أو مؤشرات فنية أو نقاشات مجتمعية يُقدم لأغراض تعليمية وإعلامية محضّة.

## 3. عدم ضمان دقة البيانات المباشرة
نحن نبذل أقصى جهودنا التقنية لتوفير أسعار دقيقة ومباشرة لحظة بلحظة عبر اتصالات WebSocket متطورة، ولكن نظراً لتقلبات الأسواق السريعة والشبكات العالمية، فإننا لا نضمن خلو البيانات من تأخيرات طفيفة أو أخطاء تقنية ناتجة عن مصادر الأسواق العالمية أو الصاغة المحلية.

## 4. مسؤوليّة القرارات الاستثمارية
تداول الذهب والعملات والمعادن ينطوي على مخاطر مالية عالية. كل قرار تداول أو استثمار اتخذه المستخدم هو بمسؤوليته الشخصية والمستقلة بالكامل. لا تتحمل GoldPulse Live أو أي من مدرائها أو محلليها أو مطوريها أي مسؤولية مباشرة أو غير مباشرة عن أية خسائر مالية قد تنتج عن استخدام البيانات أو التوصيات المعروضة على المنصة.

## 5. روابط ومحتوى الأطراف الخارجية
قد تحتوي المنصة على روابط لمواقع خارجية أو تحليلات مقدمة من أعضاء المجتمع. المنصة غير مسؤولة عن صحة أية معلومات خارجية وتوصي دائماً بإجراء البحث الذاتي المستقل (DYOR - Do Your Own Research) قبل اتخاذ أي قرار.

## 6. التواصل
- **البريد الإلكتروني للسياسات:** support@goldpulselive.com
- **الموقع الرسمي:** https://goldpulselive.com
`,
    contentEn: `
## 1. Platform Nature
**GoldPulse Live** (**https://goldpulselive.com**) is an independent financial technology platform providing real-time market pricing, automated chart algorithms, and educational analytics.

## 2. Not a Financial Broker or Registered Advisor
- GoldPulse Live is **NOT a financial broker** and does not manage investment portfolios, execute trades, or hold client funds.
- The platform is **NOT a licensed financial advisor**. All live prices, technical indicators, calculators, and community discussions are strictly for educational and informational utility.

## 3. Data Accuracy Disclaimer
While we employ advanced WebSocket pipelines to deliver real-time pricing for gold, silver, and forex, market volatility may occasionally introduce latency. GoldPulse Live does not guarantee error-free market feeds.

## 4. User Investment Responsibility
Trading financial markets carries intrinsic capital risk. Users bear 100% sole responsibility for their trading orders, entries, and risk management decisions. GoldPulse Live assumes zero liability for user trading performance.

## 5. Official Domain & Contact
- **Official Domain:** https://goldpulselive.com
- **Support Email:** support@goldpulselive.com
`
  },

  // 5. Risk Disclosure
  {
    slug: 'risk-disclosure',
    titleAr: 'الإفصاح عن المخاطر المالية',
    titleEn: 'Risk Disclosure Statement',
    subtitleAr: 'تحذير رسمي ومفصل حول مخاطر تقلبات الأسواق المالية، الذهب، العملات والرافعة المالية',
    subtitleEn: 'Comprehensive official disclosure regarding market volatility and financial risks',
    category: 'legal',
    published: true,
    updatedAt: '2026-07-31',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'الإفصاح عن المخاطر المالية | نبض الذهب مباشر',
    metaTitleEn: 'Financial Risk Disclosure | نبض الذهب مباشر',
    metaDescriptionAr: 'اقرأ الإفصاح عن المخاطر المالية لمنصة نبض الذهب مباشر. تحذير شامل من مخاطر تداول الذهب، العملات، المشتقات المالية، والرافعة المالية.',
    metaDescriptionEn: 'Read the comprehensive financial risk disclosure statement on GoldPulse Live regarding gold, forex, and leverage trading risks.',
    contentAr: `
## 1. تحذير عالي المخاطر
تداول الأصول المالية مثل **الذهب (XAU/USD)، الفضة (XAG/USD)، العملات الأجنبية (Forex)، والعملات الرقمية (Cryptocurrencies)** ينطوي على درجة عالية من المخاطرة المالية، وقد لا يكون مناسباً لجميع فئات المستثمرين. يُرجى قراءة وتفهم هذا الإفصاح بالكامل قبل البدء في عمليات التداول.

## 2. مخاطر تقلبات أسعار الذهب والمعادن
تتأثر أسعار الذهب والفضة بعوامل جيو-سياسية واقتصادية معقدة ومفاجئة، مثل:
- قرارات الفائدة الصادرة عن الفيدرالي الأمريكي والبنوك المركزية.
- مؤشرات التضخم العالمي والوظائف والنمو الاقتصادي.
- التوترات العسكرية والجغرافية.
قد تؤدي هذه العوامل إلى تقلبات سريعة وحادة في الأسعار خلال ثوانٍ معدودة، مما يعرض رأس المال للمخاطرة.

## 3. مخاطر التداول بالرافعة المالية (Leverage)
التداول باستخدام الرافعة المالية والمارجن يضخم الأرباح المحتملة ولكنه يضخم الخسائر بنفس القدر. قد تؤدي تحركات بسيطة في السوق عكس اتجاه صفقتك إلى إغلاق الصفقات تلقائياً (Margin Call / Stop Out) وخسارة إجمالي رأس المال المودع لدى شركة الوساطة الخاصة بك.

## 4. المخاطر التقنية وتأخير الشبكات
قد تتعرض خوادم التداول أو شبكات الإنترنت لخلل طارئ، أو انقطاع في الاتصال، أو ارتفاع في زمن الاستجابة (Latency). تنصح المنصة دائماً باستخدام أوامر إيقاف الخسارة (Stop-Loss) وجني الأرباح (Take-Profit) المباشرة لدى الوسيط المعتمد لديك للتغلب على أي انقطاع تقني.

## 5. توصيات وأمان إدارة رأس المال
توصي GoldPulse Live جميع المتداولين بالالتزام بالقواعد التالية:
1. لا تتداول بأموال لا تستطيع تحمل خسارتها بالكامل.
2. لا تخصص أكثر من 1% إلى 2% من إجمالي حسابك للتداول في صفقة واحدة.
3. استخدم أدوات تحليل المخاطر وحاسبة اللوت المتاحة مجاناً على المنصة لتحديد أحجام الصفقات بدقة.

## 6. التواصل
- **البريد الإلكتروني:** support@goldpulselive.com
- **الموقع الرسمي:** https://goldpulselive.com/risk-disclosure
`,
    contentEn: `
## 1. High-Risk Warning
Trading financial instruments—including **Gold (XAU/USD), Silver, Forex, and Cryptocurrencies**—involves significant risk of capital loss and is not suitable for every investor.

## 2. Gold & Commodity Market Volatility
Spot prices of gold and precious metals are highly responsive to global economic indicators, inflation rate decisions, Federal Reserve announcements, and geopolitical tensions. Sudden market shifts can result in severe price gaps.

## 3. Leverage Risks
Trading on margin amplifies both gains and losses. Highly leveraged positions can trigger immediate margin calls and complete capital depletion in volatile market conditions.

## 4. Technical Risks
Internet latency, hardware failures, or network outages may impact order execution times. Users are strongly urged to apply automated stop-loss orders directly within their brokerage platform.

## 5. Official Domain & Support
- **URL:** https://goldpulselive.com/risk-disclosure
- **Support Email:** support@goldpulselive.com
`
  },

  // 6. Refund Policy
  {
    slug: 'refund-policy',
    titleAr: 'سياسة الاسترداد والإلغاء',
    titleEn: 'Refund & Cancellation Policy',
    subtitleAr: 'معلومات حول الخدمات المجانية وسياسة الإلغاء على منصة نبض الذهب مباشر',
    subtitleEn: 'Information regarding free services and cancellation policy on GoldPulse Live',
    category: 'legal',
    published: true,
    updatedAt: '2026-12-11',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'سياسة الاسترداد والإلغاء | نبض الذهب مباشر',
    metaTitleEn: 'Refund & Cancellation Policy | نبض الذهب مباشر',
    metaDescriptionAr: 'جميع خدمات وأدوات وحاسبات نبض الذهب مباشر متاحة مجاناً بالكامل لجميع المستخدمين.',
    metaDescriptionEn: 'All live prices, charts, portfolio tracking, and calculators on GoldPulse Live are completely free to use.',
    contentAr: `
## 1. خدمات مجانية بالكامل
منصة **نبض الذهب مباشر (GoldPulse Live)** (**https://goldpulselive.com**) وتطبيقاتها الرسمية متاحة **مجاناً بالكامل** لمتابعة أسعار الذهب والفضة والبيتكوين والفوركس واستخدام الـ 17 حاسبة والمحفظة الذهبية الحية دون أي رسوم اشتراك أو مدفوعات داخلية.

## 2. حذف الحساب في أي وقت
يمكنك إلغاء حسابك وحذف بياناتك نهائياً في أي وقت مجاناً من خلال [https://goldpulselive.com/delete-account](https://goldpulselive.com/delete-account) أو من إعدادات الحساب.

## 3. التواصل والدعم
- **الدعم الفني:** support@goldpulselive.com
- **الموقع الرسمي:** https://goldpulselive.com
`,
    contentEn: `
## 1. Completely Free Platform
**GoldPulse Live** (**https://goldpulselive.com**) and its official mobile apps are **100% free to use** for live spot gold, silver, forex & Bitcoin rates, live charts, 17 calculators, and personal gold portfolio tracking with no paid subscriptions or in-app charges.

## 2. Account Deletion Anytime
You may delete your account and associated data at any time via [https://goldpulselive.com/delete-account](https://goldpulselive.com/delete-account) or by emailing **support@goldpulselive.com**.
`
  },

  // 7. Delete Account
  {
    slug: 'delete-account',
    titleAr: 'طلب حذف الحساب والبيانات',
    titleEn: 'Account & Data Deletion Request',
    subtitleAr: 'البوابة الرسمية المعتمدة لطلب المسح النهائي لكافة بيانات الملف الشخصي والحساب وفق شروط المتاجر',
    subtitleEn: 'Official portal to request permanent account and personal data deletion',
    category: 'legal',
    published: true,
    updatedAt: '2026-12-11',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'طلب حذف الحساب والبيانات النهائياً | نبض الذهب مباشر',
    metaTitleEn: 'Delete Account & Data | نبض الذهب مباشر',
    metaDescriptionAr: 'صفحة حذف الحساب الرسمية لمنصة نبض الذهب مباشر المعتمدة لسياسات الخصوصية وحماية البيانات. يمكنك مسح بياناتك نهائياً بضغطة زر.',
    metaDescriptionEn: 'Official account deletion request page for GoldPulse Live. Permanently erase your account and associated data directly.',
    contentAr: `
## 1. الالتزام بحذف البيانات وخصوصية المستخدم
امتثالاً لمعايير الخصوصية العالمية وسياسات المتاجر الرسمية، تمنح منصة **GoldPulse Live** جميع المستخدمين خياراً مباشراً وشفافاً لحذف حساباتهم وكافة بياناتهم الشخصية المسجلة نهائياً من خوادمنا.

## 2. ما هي البيانات التي يتم حذفها فورياً؟
عند تأكيد طلب حذف الحساب، سيتم مسح البيانات التالية بشكل نهائي وغير قابل للاسترجاع:
- **الملف الشخصي:** الاسم الكامل، اسم المستخدم، البريد الإلكتروني، الصورة الشخصية، وبيانات المصادقة.
- **سجل الأنشطة:** المنشورات الخاصة بالمستخدم، التعليقات، ورسائل المجتمع.
- **المحفظة والأدوات:** حيازات محفظة الذهب الشخصية، قائمة الأصول المفضلة، ورموز وتفضيلات التنبيهات.

## 3. كيفية حذف حسابك فوراً
يمكنك إتمام عملية الحذف بطريقتين:

### أ. من داخل التطبيق أو الموقع بعد تسجيل الدخول:
1. قم بتسجيل الدخول إلى حسابك داخل التطبيق أو على **https://goldpulselive.com**.
2. توجه إلى **الملف الشخصي > حذف الحساب**.
3. أكد هويتك عبر **Firebase Authentication** ثم اضغط على تأكيد الحذف النهائي.

### ب. عبر بوابة الحذف العامة بدون تسجيل دخول مسبق:
1. افتح **[https://goldpulselive.com/delete-account]**.
2. أكّد ملكية حسابك عبر **Firebase Authentication** (رابط التحقق البريدي أو البريد وكلمة المرور).
3. عند التأكيد يتم حذف حساب Firebase Authentication والسجلات النشطة فوراً، أو تواصل معنا من بريدك المسجل على **privacy@goldpulselive.com**.

## 4. التوقيت
يُنفّذ حذف البيانات النشطة وحساب Firebase فوراً وتُزال بقايا النسخ الاحتياطية خلال **48 ساعة** كحد أقصى.
`,
    contentEn: `
## 1. Compliance Statement
In full alignment with international privacy standards and official app store requirements, GoldPulse Live provides a direct self-service process to permanently delete user accounts and erase personal information.

## 2. Permanently Erased Data
Upon confirming account deletion, the following data is permanently purged:
- Full personal profile, display avatar, registered email, and Firebase Authentication credentials.
- Community posts, comments, and direct messages.
- Saved personal Gold Portfolio entries, watchlists, and price alert preferences.

## 3. Deletion Instructions
1. In the app or website: navigate to **Profile > Delete Account**, re-authenticate via Firebase Authentication, and confirm deletion.
2. Public portal (without active session): visit **https://goldpulselive.com/delete-account** and verify ownership via **Firebase Authentication**. Active data and credentials are deleted immediately (backup purge completes within 48 hours).
3. Alternatively, email **privacy@goldpulselive.com** from your registered email address with the subject line "Account Deletion Request".

## 4. Contact Information
- **Privacy Email:** privacy@goldpulselive.com
- **Website:** https://goldpulselive.com/delete-account
`
  },

  // 8. About Us
  {
    slug: 'about',
    titleAr: 'عن منصة نبض الذهب مباشر',
    titleEn: 'About GoldPulse Live',
    subtitleAr: 'المنصة العربية الأولى لأسعار الذهب لحظة بلحظة في مصر والسعودية والإمارات والفضة والبيتكوين والفوركس',
    subtitleEn: 'The premier Arabic platform for live gold prices in Egypt, Saudi Arabia & UAE, plus Silver, Bitcoin & Forex',
    category: 'support',
    published: true,
    updatedAt: '2026-12-08',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'من نحن - عن منصة نبض الذهب مباشر | الرؤية والخدمات',
    metaTitleEn: 'About Us - GoldPulse Live Platform | Vision & Services',
    metaDescriptionAr: 'تعرف على رؤية ورسالة نبض الذهب مباشر (goldpulselive.com): أسعار الذهب في مصر والسعودية والإمارات، الفجوة السعرية، المحفظة الحية، الفضة، البيتكوين، الفوركس، والمجتمع.',
    metaDescriptionEn: 'Discover GoldPulse Live (goldpulselive.com): real-time gold prices in Egypt, Saudi Arabia & UAE, Fair Price Gap, live Gold Portfolio, Silver, Bitcoin, Forex, and Community.',
    contentAr: `
## 1. من نحن
**نبض الذهب مباشر — GoldPulse Live** (الموقع الرسمي **https://goldpulselive.com**) هي منصة رقمية عربية متكاملة متخصصة في تزويد المستثمرين والأفراد والصاغة بأسعار الذهب لحظة بلحظة في مصر والسعودية والإمارات والعالم، إلى جانب أسعار الفضة والبيتكوين والفوركس والمحفظة الذهبية الحية.

## 2. رؤيتنا
أن نكون المرجع اليومي الأسرع والأدق في الوطن العربي لمتابعة أسعار الذهب والفجوة السعرية الحية بين السعر العالمي وسوق الصاغة المصري، مع أدوات عملية ذكية تساعد كل مستثمر على متابعة مقتنياته بدقة.

## 3. المزايا والخدمات الرئيسية
تقدم نبض الذهب مباشر منظومة متكاملة تشمل:
- **أسعار الذهب المباشرة لجميع الأعيرة:** أسعار عيار 24، 22، 21، 18، 14 والجنيه الذهب والأونصة وجدول الأوزان بالجرام في مصر والسعودية والإمارات وأكثر من 60 دولة.
- **مؤشر الفجوة السعرية في مصر:** مقارنة فورية بين السعر العادل العالمي الحي وسعر سوق الصاغة المصري ودولار الصاغة الضمني.
- **الفضة والبيتكوين والفوركس المباشر:** متابعة فورية لحركة الأونصة والبيتكوين وأزواج العملات مع شارت تفاعلي حي.
- **محفظة الذهب الحية:** أضف سبائكك وجنيهاتك وذهبك وشاهد القيمة السوقية والربح والخسارة تتحرك لحظة بلحظة.
- **التحليل الفني المباشر ومجتمع نبض الذهب:** قراءة فورية للمؤشرات الفنية وملتقى حي لمناقشة حركة الأسواق مع المستثمرين.

## 4. التواصل الرسمي وحذف الحساب
- **الموقع الرسمي:** https://goldpulselive.com
- **الدعم الفني:** support@goldpulselive.com
- **حذف الحساب والبيانات:** https://goldpulselive.com/delete-account
`,
    contentEn: `
## 1. Who We Are
**GoldPulse Live** (**https://goldpulselive.com**) is a real-time financial platform delivering live gold prices across Egypt, Saudi Arabia, UAE & 60+ countries, alongside Silver, Bitcoin, Forex, Egypt Fair Price Gap monitoring, a live personal Gold Portfolio, technical analysis, and an interactive community.

## 2. Key Services
- **Live Multi-Country Gold Prices:** Instant 24K, 22K, 21K, 18K, 14K, Gold Pound & gram weight tables.
- **Egypt Fair Price Gap Monitor:** Real-time comparison between global fair parity and local Egypt Sagha prices.
- **Silver, Bitcoin & Forex:** Live market cards and interactive multi-asset historical charts.
- **Live Personal Gold Portfolio:** Track your bars, coins, and jewelry with live moving profit & loss synced via Firebase.
- **Technical Analysis & Community:** Live quantitative market indicators and investor discussions.

## 3. Official Contact & Privacy
- **Portal:** https://goldpulselive.com
- **Support Email:** support@goldpulselive.com
- **Account Deletion:** https://goldpulselive.com/delete-account
`
  },

  // 8B. Contact Us Page
  {
    slug: 'contact',
    titleAr: 'اتصل بنا والدعم المؤسسي',
    titleEn: 'Contact Us & Support',
    subtitleAr: 'تواصل مع فريق دعم منصة نبض الذهب مباشر وإدارة المحتوى والبيانات',
    subtitleEn: 'Reach GoldPulse Live technical support, data accuracy desk, and editorial team',
    category: 'support',
    published: true,
    updatedAt: '2026-12-11',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'اتصل بنا | نبض الذهب مباشر — أسعار الذهب العالمية',
    metaTitleEn: 'Contact Us | نبض الذهب مباشر Global Gold Platform',
    metaDescriptionAr: 'قنوات التواصل الرسمية لمنصة نبض الذهب مباشر للدعم الفني، التصحيحات التحريرية، وشؤون الخصوصية والبيانات.',
    metaDescriptionEn: 'Official contact channels for GoldPulse Live technical support, editorial inquiries, and privacy requests.',
    contentAr: `
## قنوات التواصل الرسمية مع GoldPulse Live
يسعد فريق **GoldPulse Live** (الموقع الرسمي **https://goldpulselive.com**) بالرد على استفساراتكم على مدار الساعة عبر القنوات الموثقة التالية:

- **الدعم الفني والمساعدة:** support@goldpulselive.com
- **الإدارة التحريرية وتصحيح البيانات:** hello@goldpulselive.com
- **شؤون الخصوصية وحذف البيانات:** privacy@goldpulselive.com
- **الإبلاغ القانوني:** legal@goldpulselive.com

## أوقات الاستجابة
- **الدعم الفني والاستفسارات العامة:** الرد خلال 24 ساعة عمل.
`,
    contentEn: `
## Official GoldPulse Live Contact Channels
The **GoldPulse Live** team (**https://goldpulselive.com**) welcomes inquiries across our verified channels:

- **Technical Support & Help:** support@goldpulselive.com
- **Editorial & Data Inquiries:** hello@goldpulselive.com
- **Privacy & Account Deletion:** privacy@goldpulselive.com
- **Legal Notice:** legal@goldpulselive.com

## Response SLA
- **Technical Support & General Inquiries:** Within 24 business hours.
`
  },

  // 9. FAQ Page
  {
    slug: 'faq',
    titleAr: 'الأسئلة الشائعة والإجابات',
    titleEn: 'Frequently Asked Questions',
    subtitleAr: 'إجابات شاملة ومباشرة لكافة الاستفسارات المتعلقة بالتسجيل والأسعار والحاسبات والمحفظة الذهبية',
    subtitleEn: 'Comprehensive answers to common questions regarding accounts, live gold prices, calculators, and portfolio',
    category: 'support',
    published: true,
    updatedAt: '2026-12-11',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'الأسئلة الشائعة | نبض الذهب مباشر',
    metaTitleEn: 'Frequently Asked Questions | نبض الذهب مباشر',
    metaDescriptionAr: 'إجابات لكافة الأسئلة الشائعة حول التسجيل المجاني، أسعار الذهب اللحظية، المحفظة الذهبية، وحاسبات السبائك والزكاة.',
    metaDescriptionEn: 'Find answers to frequently asked questions about free registration, live gold prices, portfolio tracking, and calculators on GoldPulse Live.',
    contentAr: 'صفحة الأسئلة الشائعة التفاعلية.',
    contentEn: 'Interactive FAQ Page.',
    faqItems: [
      {
        id: 'faq_1',
        category: 'registration',
        questionAr: 'كيف يمكنني إنشاء حساب جديد على GoldPulse Live؟',
        answerAr: 'يمكنك إنشاء حساب مجاني في أقل من دقيقة بالضغط على زر "تسجيل الدخول / حساب جديد" أعلى الصفحة، ثم أدخل اسمك وبريدك الإلكتروني وكلمة المرور، أو استخدم خيار التسجيل السريع عبر Google.',
        questionEn: 'How do I create a new account on GoldPulse Live?',
        answerEn: 'Click on the "Login / Register" button at the top header, enter your full name, email, and password, or use one-click Google Authentication.'
      },
      {
        id: 'faq_2',
        category: 'portfolio',
        questionAr: 'كيف تعمل محفظة الذهب الحية على نبض الذهب مباشر؟',
        answerAr: 'يمكنك إضافة سبائكك أو جنيهاتك الذهبية أو مشغولاتك أو الفضة بالوزن وسعر الشراء، وتقوم المحفظة تلقائياً بحساب القيمة السوقية الحالية والربح أو الخسارة لحظياً مع كل تغيّر في السعر، ومزامنتها بحسابك عند تسجيل الدخول عبر Google أو البريد الإلكتروني.',
        questionEn: 'How does the Live Gold Portfolio work?',
        answerEn: 'Add your bars, gold pounds, jewelry, or silver with weight and purchase price. Your total value and profit/loss update automatically with live market prices and sync to your account via Google or Email sign-in.'
      },
      {
        id: 'faq_3',
        category: 'prices',
        questionAr: 'ما هي الفجوة السعرية في مصر وكيف يتم حسابها؟',
        answerAr: 'الفجوة السعرية هي الفرق بين سعر الذهب في سوق الصاغة المصري والسعر العادل العالمي المحسوب من الأونصة العالمية (XAU/USD) وسعر الدولار البنكي الرسمي، وتعرض المنصة أيضاً دولار الصاغة الضمني بشفافية كاملة.',
        questionEn: 'What is the Egypt Gold Price Gap?',
        answerEn: 'The price gap measures the difference between Egypt local Sagha prices and the live global fair price derived from XAU/USD and official bank USD/EGP.'
      },
      {
        id: 'faq_4',
        category: 'free',
        questionAr: 'هل استخدام تطبيق نبض الذهب مباشر مجاني بالكامل؟',
        answerAr: 'نعم، جميع أسعار الذهب والفضة والبيتكوين والفوركس والشارت التفاعلي والـ 17 حاسبة والمحفظة الذهبية الحية متاحة مجاناً بالكامل.',
        questionEn: 'Is GoldPulse Live completely free to use?',
        answerEn: 'Yes, all live gold, silver, forex & Bitcoin prices, interactive charts, 17 calculators, and personal gold portfolio tracking are completely free.'
      },
      {
        id: 'faq_5',
        category: 'apps',
        questionAr: 'هل يمكنني استخدام حسابي على تطبيق الموبايل والويب في نفس الوقت؟',
        answerAr: 'نعم بالتأكيد! حسابك متزامن بالكامل؛ حيث يمكنك تسجيل الدخول بنفس الحساب عبر متصفح الويب وتطبيقات الهاتف مع حفظ كافة التفضيلات ومحفظتك الذهبية وتنبيهات الأسعار.',
        questionEn: 'Can I use my account across mobile and web simultaneously?',
        answerEn: 'Yes! Your account automatically synchronizes watchlists, gold portfolio holdings, and price alerts seamlessly across Web and Mobile.'
      },
      {
        id: 'faq_6',
        category: 'community',
        questionAr: 'ما هي قواعد المشاركة في غرفة الدردشة المباشرة؟',
        answerAr: 'نحرص على بيئة احترافية خالصة. يُمنع نشر الإعلانات، أو قنوات التليجرام الخارجيّة، أو الإساءة لأي عضو. يتم حظر الحسابات المخالفة فورياً بواسطة نظام الإشراف الآلي.',
        questionEn: 'What are the live chat room community guidelines?',
        answerEn: 'We maintain a strict professional environment. Advertising external Telegram links, spamming, or inappropriate language will result in an immediate automatic ban.'
      }
    ]
  },

  // 10. Help Center Page
  {
    slug: 'help-center',
    titleAr: 'مركز المساعدة ودليل استخدام المنصة',
    titleEn: 'Help Center & Platform Guide',
    subtitleAr: 'دليل مستخدم متكامل يشرح خطوة بخطوة كيفية الاستفادة من كافة أدوات وميزات GoldPulse Live',
    subtitleEn: 'Step-by-step complete documentation guide for using GoldPulse Live tools and features',
    category: 'support',
    published: true,
    updatedAt: '2026-12-11',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'مركز المساعدة ودليل استخدام المنصة | نبض الذهب مباشر',
    metaTitleEn: 'Help Center & Platform Guide | نبض الذهب مباشر',
    metaDescriptionAr: 'دليل استخدام شامل لمنصة نبض الذهب مباشر. تعلم كيفية متابعة الشارت المباشر، الفجوة السعرية، المحفظة الذهبية، وحاسبات الذهب والزكاة.',
    metaDescriptionEn: 'Complete usage guide for GoldPulse Live. Learn how to use live gold price charts, Egypt price gap monitor, gold calculators, and portfolio tracking.',
    contentAr: 'صفحة مركز المساعدة التفاعلية.',
    contentEn: 'Interactive Help Center Page.',
    helpGuideSections: [
      {
        id: 'guide_prices',
        titleAr: '1. كيفية متابعة أسعار الذهب والفضة والعملات المباشرة',
        titleEn: '1. How to Track Live Gold, Silver & Currency Prices',
        icon: 'BarChart2',
        contentAr: 'تتيح لك شاشة الأسعار المباشرة اختيار الدولة المحددة (مثل مصر أو السعودية) لمتابعة عيار 24، 21، 18، وسعر الجنيه الذهب والأونصة بالدولار. يتم تحديث الأسعار تلقائياً بنظام Socket المباشر دون الحاجة لتحديث الصفحة.',
        contentEn: 'The live price dashboard enables country selection (Egypt, Gulf, Global) to track 24K, 21K, 18K gold, gold sovereign, and XAU/USD spot rates. Data updates dynamically in real-time via sockets.'
      },
      {
        id: 'guide_portfolio',
        titleAr: '2. كيفية استخدام المحفظة الذهبية الحية ومتابعة الربح والخسارة',
        titleEn: '2. How to Use the Live Personal Gold Portfolio',
        icon: 'BarChart2',
        contentAr: 'من الصفحة الرئيسية أو تبويب "المحفظة"، أضف قطع الذهب أو السبائك أو الفضة مع الوزن وسعر الشراء. سيتحرك رصيدك الإجمالي والربح والخسارة لحظة بلحظة مع أسعار السوق، ويمكنك تسجيل الدخول بجوجل لمزامنتها سحابياً.',
        contentEn: 'From the homepage or Portfolio tab, add your gold bars, coins, or silver holdings with weight and cost basis to watch live value and P/L tick automatically.'
      },
      {
        id: 'guide_bitcoin',
        titleAr: '3. متابعة البيتكوين والفوركس والشارت التفاعلي الحي',
        titleEn: '3. Tracking Bitcoin, Forex & Interactive Multi-Asset Charts',
        icon: 'Zap',
        contentAr: 'اضغط على أي من كروت الذهب أو الفضة أو البيتكوين أو الفوركس أعلى الصفحة ليعرض لك الشارت التفاعلي الحي حركة السعر فوراً، أو ادخل لقسم البيتكوين لمتابعة العملات الرقمية لحظة بلحظة.',
        contentEn: 'Tap Gold, Silver, Bitcoin, or Forex cards at the top to switch the live interactive chart immediately, or open the Bitcoin Hub for full crypto coverage.'
      },
      {
        id: 'guide_tools',
        titleAr: '4. استخدام الحاسبات وأدوات التداول',
        titleEn: '4. Utilizing Calculators & Trading Tools',
        icon: 'Calculator',
        contentAr: 'توفر المنصة مجموعة من الحاسبات مثل: حاسبة المصنعية لخصم تكلفة الصاغة، وحاسبة زكاة الذهب المكتملة للنصاب، وحاسبة اللوت وإدارة المخاطر لحساب حجم الصفقة المناسب لرأس مالك.',
        contentEn: 'Access specialized tools including the Gold Workmanship Calculator, Zakat Gold Calculator, Profit/Loss Estimator, and Lot Size Risk Manager.'
      },
      {
        id: 'guide_account',
        titleAr: '5. إدارة الحساب والأمان والدعم الفني',
        titleEn: '5. Account Management, Security & Support',
        icon: 'User',
        contentAr: 'يمكنك الوصول للوحة التحكم لتحديث ملفك الشخصي وإعدادات التنبيهات والأمان أو حذف حسابك أو فتح تذكرة دعم مع فريق خدمة العملاء على مدار الساعة.',
        contentEn: 'Access your personal dashboard to update profile & security settings, manage alerts, request account deletion, or create a support ticket.'
      }
    ]
  },
  // 10B. Editorial & Pricing Methodology Policy (E-E-A-T & YMYL)
  {
    slug: 'editorial-policy',
    titleAr: 'السياسة التحريرية ومنهجية تسعير الذهب',
    titleEn: 'Editorial Policy & Gold Pricing Methodology',
    subtitleAr: 'كيف تتحقق GoldPulse Live من أسعار الذهب العالمية والمحلية، مصادر البيانات، ومعايير النشر المالي YMYL',
    subtitleEn: 'How GoldPulse Live verifies global spot and local gold rates, sources data, and enforces YMYL editorial standards',
    category: 'legal',
    published: true,
    updatedAt: '2026-11-22',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'السياسة التحريرية ومنهجية التسعير | نبض الذهب مباشر',
    metaTitleEn: 'Editorial Policy & Pricing Methodology | نبض الذهب مباشر',
    metaDescriptionAr: 'منهجية GoldPulse Live في احتساب أسعار الذهب من الأونصة الفورية XAU/USD وسعر الصرف، الفصل بين السعر الخام والمصنعية، وضوابط النشر التحريري المالي.',
    metaDescriptionEn: 'Learn how GoldPulse Live calculates bullion reference prices from XAU/USD spot and FX rates, separates workmanship fees, and governs YMYL financial articles.',
    contentAr: `
## 1. منهجية احتساب أسعار الذهب والفضة
تعتمد منصة **GoldPulse Live** معادلة معيارية شفافة لحساب القيمة المرجعية الخام للذهب بالجرام:
- **سعر جرام عيار 24 الخام** = سعر أونصة الذهب الفورية بالدولار (**XAU/USD**) مقسوماً على **31.1034768 جرام** (وزن الأونصة الترويسية الدولية)، مضروباً في سعر الصرف المباشر للعملة المحلية مقابل الدولار.
- **العيارات القياسية:** يُشتق عيار 22 بنسبة \`22/24\` (916.7 بالألف)، وعيار 21 بنسبة \`21/24\` (875 بالألف)، وعيار 18 بنسبة \`18/24\` (750 بالألف)، وعيار 14 بنسبة \`14/24\` (585 بالألف).
- **التمييز الصريح عن سعر الصاغة:** الأسعار الحسابية المعروضة تمثل **القيمة المرجعية للذهب الخام** ولا تشمل مصنعية الصائغ أو رسوم الدمغة أو ضريبة القيمة المضافة أو هامش البيع والشراء لدى التجار؛ وفي سوق مصر تُعرض أسعار السوق المحلي المتاحة مع التوضيح الكامل للفوارق.

## 2. مصادر البيانات والتحديث
- تُجمع أسعار المعادن العالمية والعملات والعملات الرقمية من مزودي الأسواق المالية الفورية مع عرض **الوقت الفعلي لآخر تحديث** ومصدر البيانات.
- جميع الأرقام التاريخية (في صفحات الأرشيف السنوي) مبنية على الإغلاقات الشهرية الموثقة دون بيانات مصطنعة أو سنوات تقديرية.

## 3. المعايير التحريرية وتضارب المصالح (YMYL)
- تخضع جميع التقارير والمقالات المنشورة لفحص لغوي وفني ومطابقة الأرقام مع البيانات الحية قبل النشر، ولا تُنسب إلا للجهة التحريرية أو المحرر الفعلي دون اختراع ألقاب أو مؤهلات.
- أي تحليلات فنية أو مؤشرات سوق تُقدَّم لأغراض **المعلومات والتحليل التعليمي فقط** ولا تمثل توصية استثمارية أو استشارة مالية ملزمة.
- **تصحيح الأخطاء:** في حال وجود خطأ رقمي أو معلوماتي في أي مقال أو أداة، يمكن التواصل عبر **hello@goldpulselive.com** لمراجعته وتحديث تاريخ التعديل بشفافية.
`,
    contentEn: `
## 1. Transparent Gold & Silver Pricing Methodology
**GoldPulse Live** computes reference bullion values using standard troy ounce conversion:
- **24K Raw Gram Benchmark** = Global Spot Gold (**XAU/USD**) ÷ **31.1034768 grams** × Live Local USD FX Rate.
- **Karat Purity Ratios:** 22K (\`22/24\`, 916.7 fineness), 21K (\`21/24\`, 875 fineness), 18K (\`18/24\`, 750 fineness), and 14K (\`14/24\`, 585 fineness).
- **Spot Parity vs Retail Jewelry Rates:** Reference rates exclude jeweler workmanship/making fees, hallmarked stamp duties, and local VAT unless explicitly noted in local market feeds.

## 2. Verified Data Feeds & Historical Integrity
Global metals, FX pairs, and digital assets are fetched from live market feeds with visible timestamps. Annual historical archives aggregate verified monthly closes without fabricated projections.

## 3. YMYL Editorial Governance & Corrections
All financial guides, market updates, and technical indicators are strictly **informational and educational**, not regulated financial advice. To report an inaccuracy or request a correction, contact **hello@goldpulselive.com**.
`
  },
  // 11. Pricing Methodology & Data Sources (Dedicated Trust Page)
  {
    slug: 'methodology',
    titleAr: 'منهجية احتساب أسعار الذهب ومصادر البيانات',
    titleEn: 'Gold Pricing Methodology & Data Sources',
    subtitleAr: 'كيف تحسب GoldPulse Live أسعار جرام الذهب والجنيه والأونصة، مصادر البيانات الحية، وتوقيت التحديث',
    subtitleEn: 'How GoldPulse Live calculates live gram, pound, and ounce gold prices, upstream data feeds, and refresh cadence',
    category: 'legal',
    published: true,
    updatedAt: '2026-11-30',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'منهجية احتساب أسعار الذهب ومصادر البيانات | نبض الذهب مباشر',
    metaTitleEn: 'Gold Pricing Methodology & Data Sources | نبض الذهب مباشر',
    metaDescriptionAr: 'توضيح كامل لمنهجية GoldPulse Live في حساب أسعار الذهب اليوم من الأونصة العالمية XAU/USD وسعر الصرف، مصادر البيانات، الفارق الاسترشادي، ووقت آخر تحديث.',
    metaDescriptionEn: 'Full disclosure of GoldPulse Live’s live XAU/USD spot parity methodology, upstream data providers, update frequency, and raw-vs-retail separation.',
    contentAr: `
## 1. المعادلة القياسية لحساب أسعار الذهب الخام
تعتمد منصة **GoldPulse Live** معادلة رياضية موحدة وشفافة لتحويل سعر الذهب الفوري العالمي إلى الأسعار المحلية في مصر و64 دولة:
- **سعر جرام عيار 24 بالدولار** = \`XAU/USD ÷ 31.1034768\` (الوزن القياسي للأونصة الترويسية الدولية).
- **سعر جرام عيار 24 المحلي** = سعر جرام 24 بالدولار × سعر صرف العملة المحلية الحي مقابل الدولار (مثل \`USD/EGP\` أو \`USD/SAR\` أو \`USD/AED\`).
- **أسعار بقية العيارات:** تُشتق مباشرة من عيار 24 وفق النقاء الرسمي (\`22/24\` لعيار 22، \`21/24\` لعيار 21، \`18/24\` لعيار 18، \`14/24\` لعيار 14، \`12/24\` لعيار 12، و\`9/24\` لعيار 9).
- **سعر الجنيه الذهب الخام:** يُحسب بضرب سعر جرام عيار 21 × **8 جرامات** (= 7 جرامات من الذهب الصافي عيار 24).

## 2. مصادر البيانات وتوقيت التحديث
- **أسعار المعادن الفورية (XAU/USD وXAG/USD):** تُجلب آلياً عبر سلسلة مزودين ماليين فوريين (مثل Swissquote Interbank BBO، وGoldAPI / Gold-API) مع تحديث الخادم كل **5 إلى 15 ثانية** خلال ساعات عمل السوق.
- **أسعار الصرف الحية (FX):** تُحدَّث دورياً عبر مزودي أسعار الصرف العالمية المعتمدة مع عرض وقت آخر تحديث بوضوح في واجهة المنصة.
- **الرسوم البيانية التاريخية:** تستند إلى بيانات السوق التاريخية الفعلية (GC=F وأسعار الصرف الموثقة) دون أرقام تقديرية أو تجريبية.

## 3. السعر المرجعي الخام مقابل سعر الصاغة والمصنعية
- الأسعار المعروضة في الجداول الرئيسية تمثل **القيمة المرجعية للذهب الخام (Spot Parity)** مضافاً إليها هامش استرشادي للبيع والشراء لتوضيح الفارق السوقي التقريبي، ولا تشمل مصنعية الصائغ أو الدمغة أو ضريبة القيمة المضافة.
- عند الشراء الفعلي من محلات الصاغة قد يختلف السعر قليلاً حسب العرض والطلب المحلي وقيمة المصنعية والغلاف المعتمد للسبائك.

## 4. إخلاء المسؤولية المالي
جميع الأرقام والحاسبات والتقارير على **GoldPulse Live** تُقدَّم لأغراض **المعلومات والمتابعة والتحليل التعليمي فقط** ولا تمثل توصية استثمارية أو استشارة مالية أو التزاماً تعاقدياً بالبيع أو الشراء.
`,
    contentEn: `
## 1. Standard Raw Gold Pricing Formula
**GoldPulse Live** applies one transparent mathematical formula across Egypt and 64 global markets:
- **24K Gram (USD)** = \`XAU/USD ÷ 31.1034768\` (international troy ounce weight).
- **Local 24K Gram** = 24K USD gram rate × live USD FX exchange rate (e.g., \`USD/EGP\`, \`USD/SAR\`, \`USD/AED\`).
- **Karat Fineness Ratios:** 22K (\`22/24\`), 21K (\`21/24\`), 18K (\`18/24\`), 14K (\`14/24\`), 12K (\`12/24\`), and 9K (\`9/24\`).
- **Raw Gold Pound:** 8 grams × live 21K gram rate (= 7 grams of pure 24K gold).

## 2. Upstream Data Providers & Refresh Cadence
- **Spot Metals (XAU/USD, XAG/USD):** Aggregated from live institutional & market spot providers (Swissquote Interbank BBO, GoldAPI / Gold-API) with 5–15 second server caching during active market sessions.
- **Foreign Exchange (FX):** Live multi-provider FX rates refreshed continuously with visible timestamps on every price view.
- **Historical Charts:** Built exclusively from verified historical market closes (GC=F & FX series) with zero fabricated data.

## 3. Reference Spot Parity vs. Retail Jewelry Quotes
Displayed benchmark rates represent **raw bullion parity** with an indicative buy/sell spread estimate and exclude retail jeweler workmanship fees, hallmarking charges, and local taxes unless calculated explicitly inside our Making Fee Calculator.

## 4. Financial Disclaimer
All rates, calculators, and editorial content on **GoldPulse Live** are provided strictly for **informational and educational purposes** and do not constitute regulated financial or investment advice.
`
  },
  // 12. Corrections Policy & Editorial Accountability (Dedicated Trust Page)
  {
    slug: 'corrections-policy',
    titleAr: 'سياسة تصحيح الأخطاء والمراجعة التحريرية',
    titleEn: 'Corrections Policy & Editorial Review',
    subtitleAr: 'التزام GoldPulse Live بدقة الأرقام والمحتوى المالي وآلية الإبلاغ عن أي خطأ وتصحيحه بشفافية',
    subtitleEn: 'GoldPulse Live’s commitment to data accuracy, editorial accountability, and transparent correction procedures',
    category: 'legal',
    published: true,
    updatedAt: '2026-11-30',
    ogImage: `${BASE_DOMAIN}/og-goldpulselive.png`,
    metaTitleAr: 'سياسة تصحيح الأخطاء والمراجعة التحريرية | نبض الذهب مباشر',
    metaTitleEn: 'Corrections Policy & Editorial Review | نبض الذهب مباشر',
    metaDescriptionAr: 'كيف تراجع GoldPulse Live التقارير والأدوات المالية، وتتعامل مع بلاغات تصحيح الأخطاء الرقمية أو التحريرية بشفافية وتحديث فوري لتاريخ المراجعة.',
    metaDescriptionEn: 'Learn how GoldPulse Live reviews financial guides, investigates error reports, and publishes transparent corrections with updated timestamps.',
    contentAr: `
## 1. التزامنا بدقة المعلومات (YMYL)
بصفتها منصة متخصصة في أسعار الذهب والأدوات المالية، تلتزم **فريق تحرير وبيانات GoldPulse Live** بالشفافية الكاملة في عرض مصادر البيانات وعدم نشر أي أرقام مصطنعة أو تقييمات وهمية أو وعود استثمارية.

## 2. مراجعة المحتوى التحريري
- تُراجع جميع الأدلة الإرشادية (مثل دليل عيارات الذهب، طريقة حساب سعر الذهب، والفرق بين الذهب الخام والمشغولات) بواسطة **فريق التحرير المالي لـ GoldPulse Live** للتحقق من صحة المعادلات الرياضية ومطابقتها للمعايير المعتمدة.
- يتم تحديث صفحات الأدلة والحاسبات دورياً عند أي تغيير تشريعي أو ضريبي أو منهجي مع إظهار تاريخ آخر تحديث بوضوح.

## 3. كيف تبلغ عن خطأ رقمي أو تحريري؟
إذا لاحظت أي خطأ في معادلة حاسبة، أو خلل في عرض سعر، أو معلومة تحتاج لتحديث، يُرجى مراسلتنا مباشرة على:
- **البريد الرسمي للتصحيحات والدعم:** \`hello@goldpulselive.com\`
- يُرجى إرفاق رابط الصفحة ووصف مختصر للملاحظة أو المصدر المرجعي.

## 4. آلية المعالجة والتصحيح
- **أخطاء الأسعار أو الحاسبات:** تُراجع تقنياً خلال **24 ساعة** من استلام البلاغ وتُصحح فور التأكد من السبب الجذري.
- **الأخطاء التحريرية أو المعلوماتية:** تُراجع وتُحدَّث خلال **48 ساعة عمل** مع تحديث تاريخ \`آخر مراجعة\` في الصفحة المعنية دون حذف سجل الشفافية.
`,
    contentEn: `
## 1. Commitment to Financial Data Accuracy
As a gold pricing and financial utility platform, the **GoldPulse Live Editorial & Data Team** enforces strict accuracy standards: live calculations use real market feeds with zero fabricated prices, fake ratings, or promotional investment guarantees.

## 2. Editorial Review Standards
All evergreen guides (Gold Karats Guide, Gold Calculation Formulas, Raw Gold vs. Jewelry) and calculators are reviewed by the **GoldPulse Live Editorial Desk** to verify mathematical accuracy, hallmark definitions, and tax formulas, with visible last-updated dates.

## 3. Reporting an Error or Correction
If you notice a pricing discrepancy, formula bug, or outdated factual detail on any page, please report it directly to:
- **Official Editorial & Corrections Email:** \`hello@goldpulselive.com\`
- Include the page URL and a brief note describing the discrepancy.

## 4. Review & Correction Turnaround
- **Pricing / Calculator Issues:** Investigated within **24 hours** and patched once verified.
- **Editorial / Factual Clarifications:** Reviewed and corrected within **48 business hours** with an updated revision timestamp.
`
  }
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
          // Always refresh built-in privacy/cookies compliance disclosures while preserving admin edits on other pages
          const pageMap = new Map(parsed.map((p) => [p.slug, p]));
          const alwaysFreshSlugs = new Set([
            'privacy',
            'terms',
            'cookies',
            'disclaimer',
            'refund-policy',
            'delete-account',
            'contact',
            'faq',
            'help-center',
            'editorial-policy',
          ]);
          DEFAULT_LEGAL_PAGES.forEach((def) => {
            if (!pageMap.has(def.slug) || alwaysFreshSlugs.has(def.slug)) {
              pageMap.set(def.slug, def);
            } else {
              const existing = pageMap.get(def.slug)!;
              if (existing.ogImage?.endsWith('/og-image.jpg')) {
                pageMap.set(def.slug, { ...existing, ogImage: `${BASE_DOMAIN}/og-goldpulselive.png` });
              }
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

  private notify(): void {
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
