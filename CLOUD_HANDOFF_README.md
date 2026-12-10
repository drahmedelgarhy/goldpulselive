# نبض الذهب مباشر — GoldPulse Live (`goldpulselive.com`)
## دليل تسليم النسخة للنشر الكامل وإصدارات المتاجر (Antigravity Desktop Handoff)

- **تاريخ آخر تحديث وتجهيز:** `2026-12-10`
- **الدومين الرسمي للإنتاج:** `https://goldpulselive.com`
- **المستودع الرسمي على GitHub:** `https://github.com/drahmedelgarhy/goldpulselive` (الفرع `main`)
- **اسم التطبيق العربي المعتمد:** `نبض الذهب مباشر - سعر الذهب بالثانية`
- **اسم التطبيق الإنجليزي المعتمد:** `Gold Pulse Live - Gold price`
- **معرّف التطبيق الموحد (App / Bundle / Package ID):** `com.goldpulselive.app`
- **مشروع Firebase المرتبط:** `goldpulselive-76a8a` (`GoldPulseLive`) — مفعّل به **Email/Password + Google Sign-In**
- **حساب الأدمن الأساسي والمالك:** `ahmed.elgarhy10@gmail.com`

---

## 1. التشغيل السريع والبناء على أنتيجرافيتي ديسك توب (Antigravity Desktop)

بعد فك ضغط ملف `goldpulselive-project-2026-12-10.zip`:

```bash
cd goldpulselive
npm ci --no-audit --no-fund

# فحص الأنواع وبناء نسخة الويب والسيرفر للإنتاج (dist/ + dist/server.cjs)
npx tsc --noEmit
npm run build

# للتجربة المحلية:
npm run dev
```

> **ملاحظة أمنية وتشغيلية مهمة:**
> ملف `.env.local` مرفق داخل هذا الأرشيف الخاص على Google Drive فقط (ولا يُرفع على GitHub إطلاقاً)، ويحتوي على مفاتيح Firebase Web SDK لمشروع `goldpulselive-76a8a` وإعداد `OWNER_ADMIN_EMAIL=ahmed.elgarhy10@gmail.com`.

---

## 2. ملخص آخر التطويرات المنفذة قبل التسليم (محدث بتاريخ `2026-12-10`)

1. **واجهة وتجربة مستخدم Responsive 100% على الهاتف والكمبيوتر:**
   - توحيد حاويات الهيدر والمحتوى الرئيسي والفوتر (`max-w-7xl mx-auto` + `px-3 sm:px-6 lg:px-8`) وإزالة أي قص لحواف البطاقات البلورية (`Crystal Glass`).
   - إعادة تصميم الشارت التفاعلي الحي (`InteractiveGoldChart.tsx`) ومؤشرات التحليل الفني المباشر (`TechnicalAnalysisView.tsx`) وإصلاح مقاسات العرض على الموبايل والكمبيوتر.
   - لوحة أسعار الذهب العالمية لأكثر من **63 دولة عربية وعالمية** (`DynamicCountryGoldBoard.tsx` + `CountryGoldPrices.tsx`) مع مشاركة بطاقة السعر الفورية.
2. **حذف العناصر الثابتة/المعطّلة وتحسين سرعة التفاعل:**
   - إزالة الشريط المتحرك العلوي (`TopLiveTicker`) وإزالة صف «محفظتي» العلوي وإزالة شريط الأخبار/العدّاد الثابت العلوي (`LiveRetentionTopBar`) نهائياً.
   - حذف **أكاديمية التداول**، **إشارات التداول**، و**AI Chart Analyst** واستبدالها بصفحة **البيتكوين والعملات الرقمية (`/crypto`)**.
3. **محرك دولار الصاغة التلقائي في مصر والفجوة السعرية (`server/localGold`):**
   - إدخال **«سعر دولار الصاغة»** (`saghaDollarRateEgp`) من لوحة الإدارة (`LocalGoldSourcesAdminView.tsx`) أو بطاقة الفجوة مباشرة في الصفحة الرئيسية (`EgyptFairPriceGapCard.tsx`) يحسب فوراً أسعار عيارات مصر (`24 / 22 / 21 / 18 / 14 / الجنيه الذهب`) بالربط اللحظي مع أونصة الذهب الفورية (`XAU/USD`).
   - مسح سعر دولار الصاغة (أو إرجاعه تلقائياً) يعيد التسعير فوراً إلى **السعر الرسمي العالمي** (`bankUsdEgp`) محدثاً بالثانية بدون أي تدخل يدوي.
4. **جاهزية Capacitor 8 الكاملة للموبايل والمتاجر الثلاثة:**
   - إضافة ملف الإعداد الموحّد [`capacitor.config.ts`](capacitor.config.ts) بمعرّف `com.goldpulselive.app` وتطبيق اسم **`نبض الذهب مباشر`** وجسر [`capacitorRuntimeBridge.ts`](src/services/capacitorRuntimeBridge.ts) لتوجيه طلبات `/api/*` تلقائياً إلى `https://goldpulselive.com`.
   - تثبيت حزمة `@capacitor/ios` (`^8.6.2`) وأداة `@capacitor/assets` وتوحيد جميع إشارات الحزمة القديمة في الكود من `day.goldprice.app` إلى `com.goldpulselive.app`.
   - توليد حزمة أيقونات وشاشات البداية والصور التسويقية جاهزة داخل مجلد `resources/` و`resources/stores/`، وإرفاق دليل النشر الشامل [`STORE_RELEASE_AND_DEPLOY_GUIDE.md`](STORE_RELEASE_AND_DEPLOY_GUIDE.md).

---

## 3. الخطوات التالية على أنتيجرافيتي ديسك توب

1. نشر الموقع بالكامل على السيرفر الإنتاجي `https://goldpulselive.com` عبر [`deploy/deploy-goldpulselive.sh`](deploy/deploy-goldpulselive.sh).
2. تجهيز وبناء وتوقيع ورفع تطبيقات الموبايل:
   - **Apple App Store (iPhone / iOS `.ipa`)**
   - **Google Play Store (Android `.aab`)**
   - **Huawei AppGallery (Android HMS-Safe `.aab`/`.apk`)**
3. اتباع التفاصيل الكاملة وميتاداتا ASO العربية في ملف [`STORE_RELEASE_AND_DEPLOY_GUIDE.md`](STORE_RELEASE_AND_DEPLOY_GUIDE.md).

---

## 4. الملفات المستبعدة من الأرشيف عمداً

- `node_modules/` (تُثبّت عبر `npm ci`)
- `dist/` (يُبنى عبر `npm run build` أو `npm run build:mobile`)
- `persistent_data/` وقواعد `*.sqlite` المحلية والذاكرة المؤقتة اليومية (ينشئها السيرفر تلقائياً على الإنتاج)
