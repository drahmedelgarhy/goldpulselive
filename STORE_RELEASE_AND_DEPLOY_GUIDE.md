# دليل النشر الإنتاجي وإصدارات المتاجر — نبض الذهب مباشر (`GoldPulse Live`)

هذا الدليل المرجعي الشامل مرفق داخل المشروع لمساعدة **Antigravity Desktop** على:
1. نشر الموقع الكامل على الدومين الإنتاجي `https://goldpulselive.com`.
2. بناء وتوقيع ونشر تطبيقات الهواتف الذكية الموحدة تحت معرّف الحزمة **`com.goldpulselive.app`** على:
   - **Apple App Store (iPhone / iOS)**
   - **Google Play Store (Android)**
   - **Huawei AppGallery (Android — متوافق بدون Google Mobile Services)**
3. تطبيق استراتيجية **تحسين الظهور في المتاجر باللغة العربية (Arabic-First ASO)** للاسمين المعتمدين:
   - العربي: **`نبض الذهب مباشر - سعر الذهب بالثانية`**
   - الإنجليزي: **`Gold Pulse Live - Gold price`**

---

## القسم الأول: نشر الموقع على السيرفر الإنتاجي (`https://goldpulselive.com`)

### 1. البيئة والمتطلبات على السيرفر
- **Node.js 22 LTS** + **PM2** + **Nginx** مع شهادة SSL (Let's Encrypt) وHTTP/2.
- مجلد التشغيل المقترح: `/var/www/goldpulselive` (أو قيمة `GPL_APP_DIR`).
- تأكد من نسخ `.env.local` (الموجود داخل الأرشيف الخاص على Google Drive) إلى `.env` / `.env.local` على السيرفر مع استكمال مفاتيح الإنتاج (مفاتيح الدفع أو B2B إن وجدت، مع عدم طباعة أو رفع أي مفاتيح إلى GitHub).

### 2. خطوات البناء والتشغيل
```bash
bash deploy/deploy-goldpulselive.sh
```
أو يدوياً:
```bash
npm ci --no-audit --no-fund
npm run build
PORT=3010 pm2 reload goldpulselive --update-env || PORT=3010 pm2 start dist/server.cjs --name goldpulselive
pm2 save
```

### 3. نقاط التحقق الإلزامية بعد النشر على الدومين (`https://goldpulselive.com`)
- `GET https://goldpulselive.com/api/health` -> حالة `200 OK`
- `GET https://goldpulselive.com/.well-known/apple-app-site-association` -> `application/json` (تحديث `appID` بمعرّف Apple Team ID + `com.goldpulselive.app`)
- `GET https://goldpulselive.com/.well-known/assetlinks.json` -> `application/json` (تحديث بصمة `sha256_cert_fingerprints` ببصمة توقيع Google Play App Signing وHuawei AppGallery!)
- `GET https://goldpulselive.com/app-ads.txt` و`https://goldpulselive.com/robots.txt` و`https://goldpulselive.com/sitemap.xml`
- صفحات الامتثال المطلوبة من المتاجر الثلاثة:
  - `https://goldpulselive.com/privacy` (سياسة الخصوصية)
  - `https://goldpulselive.com/terms` (شروط الاستخدام)
  - `https://goldpulselive.com/delete-account` (حذف الحساب والبيانات الشخصية — إلزامي في App Store وGoogle Play)
- داخل **Firebase Console (`goldpulselive-76a8a`)**:
  - إضافة `goldpulselive.com` و`www.goldpulselive.com` و`localhost` إلى **Authentication -> Settings -> Authorized domains**.
  - تسجيل تطبيق Android (`com.goldpulselive.app`) وتنزيل `android/app/google-services.json` بعد إضافة بصمات **SHA-1 / SHA-256** لمفتاح التوقيع.
  - تسجيل تطبيق iOS (`com.goldpulselive.app`) وتنزيل `ios/App/App/GoogleService-Info.plist`.

---

## القسم الثاني: إعداد وبناء نسخ الموبايل (Capacitor 8)

### 1. الأصول المولّدة جاهزة مسبقاً داخل المشروع
- `capacitor.config.ts` مضبوط بـ `appId: 'com.goldpulselive.app'` و`appName: 'نبض الذهب مباشر'`.
- جسر [`src/services/capacitorRuntimeBridge.ts`](src/services/capacitorRuntimeBridge.ts) يوجّه تلقائياً طلبات `/api/*` داخل التطبيقات الأصلية إلى `https://goldpulselive.com`.
- تم توليد مجلد `resources/` كاملاً:
  - `resources/icon.png` (`1024x1024` RGB خالٍ من الشفافية لـ iOS وCapacitor Assets)
  - `resources/icon-foreground.png` + `resources/icon-background.png` (أيقونة متكيفة Adaptive Icon لـ Android / HarmonyOS)
  - `resources/splash.png` + `resources/splash-dark.png` (`2732x2732`)
  - `resources/stores/app-store-icon-1024x1024.png`
  - `resources/stores/google-play-icon-512x512.png`
  - `resources/stores/huawei-appgallery-icon-512x512.png` و`216x216`
  - `resources/stores/google-play-feature-graphic-1024x500.png`

### 2. توليد المنصات الأصلية ومزامنة الأصول
```bash
npm run build:mobile
npx cap add android   # إذا لم يكن مجلد android/ موجوداً
npx cap add ios       # على macOS أو قبل أتمتة CI لـ iOS
npx @capacitor/assets generate --ios --android
npx cap sync
```

---

## القسم الثالث: مواصفات البناء لكل متجر

### A. Apple App Store (iPhone / iOS — `.ipa`)
- **Bundle Identifier:** `com.goldpulselive.app`
- **Build Machine:** إذا كان الجهاز الحالي macOS يتم البناء مباشرة عبر Xcode (`xcodebuild -workspace ios/App/App.xcworkspace -scheme App archive` ثم التصدير والتوقيع بشهادة Apple Distribution ورفعه بـ `xcrun altool` / App Store Connect API). إذا كان الجهاز الحالي Windows أو Linux، يتم تجهيز `ios/` كاملاً وتشغيل workflow آلي على `macos-15` runner (GitHub Actions أو Codemagic) لإنتاج `.ipa` موقّع ورفعه إلى TestFlight / App Store Connect.
- **إعدادات `Info.plist` المهمة:**
  - `CFBundleDevelopmentRegion = ar` و`CFBundleLocalizations = [ar, en]`
  - `CFBundleDisplayName` المحلي: `نبض الذهب مباشر` (العربي) / `Gold Pulse Live` (الإنجليزي)
  - إضافة ملف `PrivacyInfo.xcprivacy` (الخصوصية المطلوبة من Apple للوصول إلى UserDefaults وطوابع التوقيت).
  - عدم تفعيل Google AdSense داخل WebView (مُعطّل بالفعل عبر `capacitorRuntimeBridge.ts`) واستبدال أي روابط دفع خارجي داخل iOS بإطار متوافق مع إرشادات Apple App Store.

### B. Google Play Store (Android — `.aab`)
- **Application ID:** `com.goldpulselive.app`
- **Gradle Requirements:** `compileSdk 35` / `targetSdk 35` / `minSdk 24` مع دعم توافق صفحات الذاكرة `16 KB` (`android.bundle.enableUncompressedNativeLibs=true`).
- **الأمر:** `cd android && ./gradlew clean bundlePlayRelease` (أو `bundleRelease`) لتوليد `app-release.aab` موقّعاً بمفتاح Upload Keystore مع تفعيل Play App Signing.
- **نقاط مراجعة Google Play:**
  - إدخال رابط حذف الحساب `https://goldpulselive.com/delete-account` في Data Safety.
  - الإفصاح في **Financial Features Declaration**: تطبيق معلومات أسعار لحظية وحاسبات ومعلومات سوقية (بدون تقديم قروض أو تنفيذ تداول أموال مباشرة داخل التطبيق).

### C. Huawei AppGallery (Android HMS-Safe — `.aab` / `.apk`)
- **Package Name:** `com.goldpulselive.app`
- **حماية إلزامية لأجهزة هواوي بدون خدمات جوجل (HMS-only devices):**
  - إنشاء Build Flavor مخصص باسم `appgallery` والبناء بواجهة ويب معزولة عبر:
    `npm run build:appgallery && npx cap sync android`
    حيث يضبط المتغيران `VITE_STORE_CHANNEL=appgallery` و`VITE_DISABLE_GMS_AUTH=true` لتعطيل زر Google GMS في `AuthModals.tsx` تلقائياً (`nativeMobileService.isGoogleSignInAvailableOnCurrentShell()`) وتشغيل الدخول عبر البريد الإلكتروني بدون اعتماد على خدمات Google Play (`GMS`).
  - التأكد 100% من عدم انهيار التطبيق إذا غابت خدمات Google Play (`GMS`): فحص `GoogleApiAvailability` في طبقة Android وحجز/تعطيل استدعاء Google Play Billing أو FCM المباشر بسلاسة عند عدم توفر GMS.
  - إضافة ملف `agconnect-services.json` داخل `android/app/src/appgallery/` وتوثيق بصمة **SHA-256** في AppGallery Connect.
  - البناء عبر `./gradlew assembleAppgalleryRelease bundleAppgalleryRelease`.

---

## القسم الرابع: حزمة بيانات المتاجر المحسّنة للبحث العربي (Arabic-First ASO)

> **تنبيه ذكي بخصوص حدود الأحرف في المتاجر:**
> العنوان المطلوب **`نبض الذهب مباشر - سعر الذهب بالثانية`** يبلغ `36` حرفاً، بينما العنوان الإنجليزي **`Gold Pulse Live - Gold price`** يبلغ `28` حرفاً.
> - **Huawei AppGallery** يسمح حتى `64` حرفاً -> يُوضع الاسمان **بنصهما الكامل حرفياً**.
> - **Apple App Store** و **Google Play** يفرضان حد **`30` حرفاً كحد أقصى لحقل الاسم (Title/Name)** -> نضع الجزء الأساسي المميز داخل الـ 30 حرفاً، ونكمل الجملة كاملة (`سعر الذهب بالثانية`) في **Subtitle / Short Description** وأول سطر في الوصف حتى **لا يرفض المتجر الرفع** ويظل التطبيق متصدراً للبحث العربي على عبارة `نبض الذهب مباشر` و`سعر الذهب بالثانية`!

| الحقل | Apple App Store | Google Play Console | Huawei AppGallery |
| :--- | :--- | :--- | :--- |
| **اللغة الأساسية (Default Locale)** | العربية (`ar-SA`) | العربية (`ar` / `ar-EG` / `ar-SA`) | العربية (`ar-EG` / `ar-SA`) |
| **الاسم العربي (App Name)** | `نبض الذهب مباشر - سعر الذهب` *(28/30)* | `نبض الذهب مباشر - سعر الذهب` *(28/30)* | **`نبض الذهب مباشر - سعر الذهب بالثانية`** *(36/64 كامل)* |
| **العنوان الفرعي / الوصف المختصر العربي** | Subtitle: `سعر الذهب بالثانية وعيار 21` *(28/30)* | Short (80): `نبض الذهب مباشر - سعر الذهب بالثانية في مصر والسعودية والإمارات وعيار 21 لحظياً` *(79/80)* | Brief (80): `تابع سعر الذهب بالثانية في مصر والسعودية والإمارات وعيار 21 ودولار الصاغة وحاسباته` *(80/80)* |
| **الاسم الإنجليزي (English Name)** | **`Gold Pulse Live - Gold price`** *(28/30 كامل)* | **`Gold Pulse Live - Gold price`** *(28/30 كامل)* | **`Gold Pulse Live - Gold price`** *(28/64 كامل)* |
| **العنوان الفرعي / المختصر الإنجليزي** | Subtitle: `Live 24K & 21K Spot Gold Rates` *(30/30)* | Short (80): `Live gold price per second in Egypt, KSA, UAE & world, XAU/USD & calculators` *(76/80)* | Brief (80): `Live per-second gold prices in Egypt, Saudi Arabia, UAE, 24K/21K, silver & BTC` *(78/80)* |

### الكلمات المفتاحية الذهبية (Apple 100-Char Keywords — العربية `ar-SA`)
```text
سعر الذهب,الذهب اليوم,مصر,السعودية,الامارات,عيار21,عيار24,دولار الصاغة,سبائك,جنيه ذهب,فضة,بيتكوين,زكاة
```
*(الطول: 100 حرف بالضبط بدون مسافات بعد الفواصل لرفع عدد الكلمات المفهرسة في محرك بحث App Store)*

### الكلمات المفتاحية المساندة (English `en-US` Keywords)
```text
gold price,live gold,xauusd,24k,21k,egypt gold,saudi gold,uae gold,bullion,silver,zakat,calculator,btc
```

### الوصف الكامل العربي (مشترك للمتاجر الثلاثة — محسّن للـ ASO)
```text
نبض الذهب مباشر - سعر الذهب بالثانية لحظة بلحظة في مصر والسعودية والإمارات وأكثر من 63 دولة حول العالم بدقة فائقة وتصميم بلوري فائق السرعة.

هل تبحث عن السعر الحقيقي للذهب في محلات الصاغة الآن أم السعر العالمي للأونصة؟ يجمع لك تطبيق نبض الذهب مباشر كل ما تحتاجه كمستثمر أو مدّخر أو باحث عن أسعار الشبكة والسبائك في شاشة واحدة ذكية ومجانية:

• تحديث لحظي بالثانية لأسعار الذهب العالمية (XAU/USD) والفضة (XAG/USD) والدولار واليورو والبيتكوين (BTC).
• أسعار الذهب اليوم في مصر لحظة بلحظة: عيار 24، عيار 22، عيار 21، عيار 18، عيار 14، وسعر الجنيه الذهب بالعملة المحلية والدولار.
• مؤشر الفجوة السعرية ودولار الصاغة في مصر: تعرف فوراً على الفارق بين سعر الصاغة المحلي والسعر الرسمي العالمي، وسعر التحوط المضمّن داخل السوق.
• أسعار الذهب في السعودية (الرياض وجدة والدمام)، والإمارات (دبي وأبوظبي)، والكويت، وقطر، والبحرين، وعُمان، والأردن، والعراق، والمغرب، و60+ دولة.
• حاسبة أسعار السبائك والجنيهات والأوزان المخصصة (من 1 جرام حتى 1 كيلوجرام) مع بطاقة مشاركة أنيقة عبر واتساب وتيليجرام.
• حاسبة الذهب والمصنعية والدمغة: اعرف السعر العادل قبل الشراء من أي صائغ.
• حاسبة زكاة الذهب الشرعية المعتمدة (نصاب 85 جرام عيار 24 بنسبة 2.5%).
• التحليل الفني المباشر ومؤشرات السوق والرسوم البيانية التفاعلية متعددة الأطر الزمنية.
• محفظتك الشخصية لمتابعة أرباحك وخسائرك اليومية + تنبيهات أسعار فورية عند وصول العيار أو الأونصة لهدفك.

حمّل نبض الذهب مباشر الآن وابقَ دائماً في قلب السوق قبل اتخاذ قرار الشراء أو البيع!

الدعم الفني: support@goldpulselive.com
الموقع الرسمي: https://goldpulselive.com
سياسة الخصوصية: https://goldpulselive.com/privacy
```
