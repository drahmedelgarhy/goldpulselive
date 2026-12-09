import fs from 'fs';
import path from 'path';
import type {
  EncyclopediaArticle,
  EncyclopediaCategory,
  EncyclopediaContentPlan1000,
  EncyclopediaDifficulty,
  EncyclopediaSearchIntent,
  EncyclopediaTopicIdea,
  EncyclopediaVisualArchetype,
} from './types';
import { computeJaccard3Gram } from '../masterAdmin/automatedNewsroom';

const DATA_DIR = path.join(process.cwd(), 'src', 'data');
export const TOPICS_STORE_PATH = path.join(DATA_DIR, 'encyclopedia_topics_store.json');
export const PLAN_1000_PATH = path.join(DATA_DIR, 'encyclopedia_content_plan_1000.json');
const SEO_KEYWORD_DB_PATH = path.join(DATA_DIR, 'seo_keyword_database.json');

export function safeWriteEncyclopediaJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmp = `${filePath}.tmp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  try {
    fs.renameSync(tmp, filePath);
  } catch {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    } catch {
      // Ignore cleanup error
    }
  }
}

export const ENCYCLOPEDIA_CATEGORIES_14: readonly EncyclopediaCategory[] = [
  {
    id: 'precious-metals',
    order: 1,
    slug: 'precious-metals',
    nameAr: 'الذهب والمعادن الثمينة',
    nameEn: 'Gold & Precious Metals',
    descriptionAr: 'دليل موسوعي متكامل حول عيارات الذهب، السبائك والعملات، نسبة الذهب إلى الفضة، البلاتين، التسعير الفوري والعقود الآجلة.',
    descriptionEn: 'Evergreen educational guides on gold purity karats, bullion bars vs coins, silver, platinum, and precious metals pricing mechanics.',
    relatedLivePaths: [
      { labelAr: 'أسعار الذهب المباشرة', path: '/gold-prices' },
      { labelAr: 'دليل السبائك والعيارات', path: '/bullion' },
      { labelAr: 'حاسبة الذهب والمصنعية', path: '/tools' },
    ],
    defaultVisualArchetype: 'gold_karat_scale',
    subCategories: [
      {
        id: 'pm-karats-purity',
        categoryId: 'precious-metals',
        slug: 'karats-purity',
        nameAr: 'العيارات والنقاء والفحص',
        nameEn: 'Karats, Purity & Assay',
        descriptionAr: 'الفرق الهيكلي بين عيارات 24 و22 و21 و18 وطرق فحص الدمغة والعيار المخبرية.',
        visualArchetype: 'gold_karat_scale',
        focusAngles: [
          'النسبة الألفية في عيارات الذهب 24 و22 و21 و18',
          'السبائك المعدنية المضافة وتأثيرها على الصلابة واللون',
          'أنظمة الدمغة الرسمية ومعايير العيار المعتمدة',
          'طرق الفحص بالأشعة السينية XRF مقابل الاختبار الحمضي',
          'فرق وزن الذهب الخالص عند التحويل بين العيارات',
          'قواعد حساب الكسر والعجز عند صهر المشغولات',
          'خصائص الذهب الأبيض والأصفر والوردي علمياً',
          'معيار الأونصة التروي (31.1035 جم) مقارنة بالجرام التجاري',
          'نقاء الفضة الاسترليني 925 مقابل الفضة الحرة 999',
          'فحص أصالة البلاتين والبلاديوم ومعايير النقاء الصناعي',
        ],
      },
      {
        id: 'pm-bullion-coins',
        categoryId: 'precious-metals',
        slug: 'bullion-coins',
        nameAr: 'السبائك والعملات الذهبية',
        nameEn: 'Bullion Bars & Coins',
        descriptionAr: 'مفاهيم حفظ القيمة في السبائك المختومة والعملات الكلاسيكية وآليات المصنعية والاسترداد.',
        visualArchetype: 'precious_metals_supply_demand',
        focusAngles: [
          'مقارنة السبائك المصبوبة مقابل السبائك المسكوكة والمغلفة',
          'الفرق بين الجنيه الذهب الكلاسيكي والسبائك صغيرة الوزن',
          'هيكل المصنعية والاسترداد (الكاش باك) في السبائك المغلفة',
          'شروط حفظ السبائك المغلفة للحفاظ على قيمة إعادة البيع',
          'مفهوم السبريد (الفرق السعري) بين سعر الشراء وسعر البيع',
          'تخزين المعادن الثمينة المنزلي مقابل الخزائن البنكية والسيادية',
          'صناديق المؤشرات المدعومة بالذهب الفعلي ETFs مقابل السبائك',
          'شروط زكاة السبائك والعملات الذهبية والنصاب الشرعي 85 جم',
          'السيولة السوقية للسبائك بأوزان 1 جم و10 جم و100 جم وأونصة',
          'آلية التسعير في سوق لندن للمعادن الثمينة LBMA Fix',
        ],
      },
      {
        id: 'pm-silver-platinum',
        categoryId: 'precious-metals',
        slug: 'silver-platinum',
        nameAr: 'الفضة والبلاتين والبلاديوم',
        nameEn: 'Silver, Platinum & Palladium',
        descriptionAr: 'اقتصاديات الفضة والمعادن الصناعية النادرة ونسبة الذهب إلى الفضة كأداة قراءة هيكلية.',
        visualArchetype: 'precious_metals_supply_demand',
        focusAngles: [
          'مؤشر نسبة الذهب إلى الفضة (Gold-Silver Ratio) ودلالته التاريخية',
          'الطلب الصناعي على الفضة في الطاقة الشمسية والإلكترونيات',
          'تأثير الدورات الاقتصادية على تقلبات الفضة مقارنة بالذهب',
          'الفروق الهيكلية بين البلاتين والبلاديوم في قطاع السيارات',
          'نقاء الفضة السويسرية والمحلية ومخاطر الأكسدة وطرق صيانتها',
          'التحوط المزدوج بين الذهب والفضة في المحافظ التحوطية',
          'هيكل مصنعية سبائك الفضة مقارنة بالذهب كنسبة مئوية',
          'العوامل الجيولوجية وتكلفة التعدين الشاملة AISC في المعادن',
          'دور إعادة تدوير المعادن الثمينة في موازنة المعروض العالمي',
          'مزايا وقيود الادخار طويل الأجل في الفضة الخام',
        ],
      },
      {
        id: 'pm-pricing-reserves',
        categoryId: 'precious-metals',
        slug: 'pricing-reserves',
        nameAr: 'تسعير الذهب واحتياطيات البنوك المركزية',
        nameEn: 'Pricing & Central Bank Reserves',
        descriptionAr: 'فهم العلاقة بين الأونصة العالمية والفائدة الحقيقية ومشتريات البنوك المركزية.',
        visualArchetype: 'central_bank_gold_reserves',
        focusAngles: [
          'كيف تشتري البنوك المركزية الذهب كأصل احتياطي غير مسيّل',
          'معادلة التسعير العالمية: السعر الفوري Spot مقابل عقود COMEX',
          'العلاقة العكسية بين العائد الحقيقي للسندات وسعر الذهب العالمي',
          'تأثير مؤشر الدولار DXY على تسعير الذهب بالعملات المختلفة',
          'دور العقود الآجلة والخيارات في تسعير المعادن الثمينة',
          'التسليم الفعلي في بورصات شنغهاي ولندن ونيويورك',
          'استقلال قرار التسعير المحلي عن البورصة العالمية أثناء قيود النقد',
          'الذهب كأداة تنويع ضد مخاطر النظام المالي العالمي',
          'سلوك الذهب تاريخياً أثناء فترات الركود التضخمي Stagflation',
          'الفارق بين سعر الشاشة المرجعي وسعر التنفيذ الفعلي في الصاغة',
        ],
      },
    ],
  },
  {
    id: 'forex-currencies',
    order: 2,
    slug: 'forex-currencies',
    nameAr: 'الفوركس والعملات',
    nameEn: 'Forex & Currencies',
    descriptionAr: 'أسس سوق الصرف الأجنبي، أزواج العملات الرئيسية والتقاطعية، النقاط والسبريد، الرافعة، وحسابات التبييت.',
    descriptionEn: 'Comprehensive education on foreign exchange mechanics, currency pairs, pips, spreads, liquidity sessions, and central bank FX regimes.',
    relatedLivePaths: [
      { labelAr: 'العملات وأسعار الصرف', path: '/prices' },
      { labelAr: 'تحليل أزواج السوق', path: '/prices/eurusd' },
    ],
    defaultVisualArchetype: 'fx_currency_pair_flow',
    subCategories: [
      {
        id: 'fx-pairs-mechanics',
        categoryId: 'forex-currencies',
        slug: 'pairs-mechanics',
        nameAr: 'أزواج العملات وتسعير الصرف',
        nameEn: 'Currency Pairs & Pricing',
        descriptionAr: 'عملة الأساس والعملة المقابلة والأزواج الرئيسية والتقاطعية ومؤشر الدولار.',
        visualArchetype: 'fx_currency_pair_flow',
        focusAngles: [
          'الفرق بين عملة الأساس Base وعملة التسعير Quote في الفوركس',
          'الأزواج الرئيسية Majors مقابل التقاطعية Crosses والنادرة Exotics',
          'مكونات مؤشر الدولار الأمريكي DXY وأوزان العملات الست داخله',
          'العلاقة الطردية والعكسية (الارتباط Correlation) بين أزواج العملات',
          'عملات الملاذ الآمن: الين الياباني والفرنك السويسري والدولار',
          'عملات السلع: الدولار الكندي والأسترالي والنيوزيلندي وعلاقتها بالنفط والذهب',
          'نظام سعر الصرف المرن مقابل سعر الصرف المربوط Pegged',
          'مفهوم التضارب الثلاثي Triangular Arbitrage في تسعير العملات',
          'تأثير الميزان التجاري وميزان المدفوعات على قوة العملة',
          'فروق التسعير بين البنوك المركزية والسوق الموازية والسوق بين البنوك',
        ],
      },
      {
        id: 'fx-pips-lots-spread',
        categoryId: 'forex-currencies',
        slug: 'pips-lots-spread',
        nameAr: 'النقاط واللوت والسبريد والتبييت',
        nameEn: 'Pips, Lots, Spread & Swap',
        descriptionAr: 'الحسابات الدقيقة لقيمة النقطة، أحجام العقود، السبريد الثابت والمتغير، ورسوم التبييت.',
        visualArchetype: 'fx_currency_pair_flow',
        focusAngles: [
          'طريقة حساب النقطة Pip والنقطة الكسرية Pipette في أزواج 4 و2 خانات',
          'أحجام العقود في الفوركس: القياسي Standard والمصغر Mini والمايكرو Micro',
          'كيفية حساب القيمة المالية للنقطة الواحدة لأي زوج عملات',
          'السبريد الثابت مقابل السبريد المتغير وتوسعه وقت الأخبار',
          'مفهوم رسوم التبييت Swap والفارق في أسعار الفائدة بين العملتين',
          'الحسابات الخالية من فوائد التبييت (الحسابات الإسلامية) وشروطها الفنية',
          'تأثير الرافعة المالية Leverage على الهامش المحجوز Margin',
          'نداء الهامش Margin Call وإيقاف التداول Stop Out وتأثيرهما على الرصيد',
          'مفهوم الانزلاق السعري Slippage وأسبابه أثناء الفجوات السعرية',
          'مقارنة هيكل تكلفة السبريد فقط مقابل حسابات ECN ذات العمولة المنخفضة',
        ],
      },
      {
        id: 'fx-sessions-liquidity',
        categoryId: 'forex-currencies',
        slug: 'sessions-liquidity',
        nameAr: 'جلسات التداول والسيولة العالمية',
        nameEn: 'Trading Sessions & Liquidity',
        descriptionAr: 'خصائص جلسات طوكيو ولندن ونيويورك وسيدني وأوقات تداخل السيولة القصوى.',
        visualArchetype: 'fx_session_liquidity',
        focusAngles: [
          'ساعات عمل الجلسات العالمية الأربع بتوقيت غرينتش والقاهرة',
          'ظاهرة تداخل جلسة لندن ونيويورك وتأثيرها على سيولة الدولار والذهب',
          'خصائص الجلسة الآسيوية (طوكيو وسيدني) واستراتيجيات النطاق الضيق',
          'أسباب اتساع السبريد عند الإغلاق اليومي Rollover الساعة 00:00 بتوقيت المنصة',
          'تأثير مزودي السيولة والبنوك الكبرى Interbank Market على تدفق الأوامر',
          'فجوات افتتاح الأسواق الأسبوعية Sunday Gap وكيفية إدارتها',
          'ساعات ذروة تقلب الأزواج الأوروبية مقابل الأزواج الآسيوية',
          'أثر العطلات المصرفية الرسمية Bank Holidays على أحجام التداول',
          'توقيت صدور البيانات عالية التأثير وتأثيره على السيولة اللحظية',
          'قراءة عمق السوق Level 2 Market Depth في العقود الآجلة للعملات',
        ],
      },
      {
        id: 'fx-carry-arbitrage',
        categoryId: 'forex-currencies',
        slug: 'carry-arbitrage',
        nameAr: 'فوارق الفائدة والسياسات النقدية للعملات',
        nameEn: 'Carry Mechanics & FX Policy',
        descriptionAr: 'كيف تتحرك العملات بناءً على توقعات البنوك المركزية وفجوات العوائد السيادية.',
        visualArchetype: 'fx_session_liquidity',
        focusAngles: [
          'شرح استراتيجية تجارة الفائدة Carry Trade ومخاطر انعكاسها المفاجئ',
          'تأثير منحنى العائد التفاضلي (2Y Spread) على اتجاه زوج EUR/USD',
          'آليات تدخل البنوك المركزية في سوق الصرف للدفاع عن العملة',
          'تأثير التشديد الكمي والتيسير الكمي على المعروض النقدي وقوة العملة',
          'نظرية تعادل القوة الشرائية Purchasing Power Parity وتطبيقاتها',
          'أثر التضخم المستورد على عملات الأسواق الناشئة مقارنة بالاقتصادات الكبرى',
          'العلاقة بين ارتفاع أسعار الطاقة وعجز الحساب الجاري للعملات',
          'قراءة بيان الفائدة للبنك المركزي الأوروبي ECB وبنك إنجلترا BoE',
          'دور الاحتياطيات الأجنبية في تثبيت استقرار سعر الصرف المحلي',
          'تحليل الحروب التجارية والرسوم الجمركية وتأثيرها على العملات المصدرة',
        ],
      },
    ],
  },
  {
    id: 'technical-analysis',
    order: 3,
    slug: 'technical-analysis',
    nameAr: 'التداول والتحليل الفني',
    nameEn: 'Trading & Technical Analysis',
    descriptionAr: 'دراسة حركة السعر والشموع اليابانية والاتجاهات والمؤشرات الفنية وهيكل السيولة وSmart Money Concepts.',
    descriptionEn: 'Structured education on price action, Japanese candlesticks, support/resistance, technical indicators, multi-timeframe structure, and SMC.',
    relatedLivePaths: [
      { labelAr: 'التحليل الفني المباشر', path: '/technical-analysis' },
      { labelAr: 'محلل الشارت الذكي', path: '/chart-analyst' },
    ],
    defaultVisualArchetype: 'candlestick_price_action',
    subCategories: [
      {
        id: 'ta-price-action',
        categoryId: 'technical-analysis',
        slug: 'price-action-candlesticks',
        nameAr: 'حركة السعر والشموع اليابانية',
        nameEn: 'Price Action & Candlesticks',
        descriptionAr: 'تشريح الشمعة اليابانية ونماذج البرايس أكشن الانعكاسية والاستمرارية دون مبالغة.',
        visualArchetype: 'candlestick_price_action',
        focusAngles: [
          'تشريح الشمعة اليابانية: الافتتاح والإغلاق والذيل العلوي والسفلي ودلالة الضغط',
          'نماذج الابتلاع الشرائي والبيعي Engulfing وشروط مصداقيتها عند المستويات',
          'شمعة البن بار Pin Bar والمطرقة Hammer وعلاقة الذيل بسحب السيولة',
          'نماذج الدوجي Doji وأشكالها الثلاثة كإشارة تردد وليس انعكاساً حتمياً',
          'مفاهيم العرض والطلب Supply & Demand مقابل الدعوم والمقاومات التقليدية',
          'تحديد القمم والقيعان الهيكلية Swing High & Swing Low بدقة',
          'الاختراق الكاذب False Breakout / Liquidity Sweep وكيفية تمييزه بالحجم والإغلاق',
          'تحول المقاومة المخترقة إلى دعم (تبادل الأدوار Role Reversal)',
          'الفجوات السعرية الأربعة: الشائعة والاختراقية والاستمرارية والمنهكة',
          'دمج مستويات الدعم الأفقية مع خطوط الاتجاه الديناميكية',
        ],
      },
      {
        id: 'ta-indicators-oscillators',
        categoryId: 'technical-analysis',
        slug: 'indicators-oscillators',
        nameAr: 'المؤشرات الفنية ومؤشرات الزخم',
        nameEn: 'Technical Indicators & Oscillators',
        descriptionAr: 'الأساس الرياضي وكيفية قراءة المتوسطات المتحركة وRSI وMACD والبولينجر باندز وATR.',
        visualArchetype: 'technical_oscillator_rsi_macd',
        focusAngles: [
          'المتوسطات المتحركة البسيطة SMA والأسية EMA والفرق الرياضي بينهما',
          'مؤشر القوة النسبية RSI: حسابه وقراءة الدايفرجنس Divergence بعيداً عن الوهم',
          'مؤشر الماكد MACD: خطوط الإشارة والهيستوجرام وتأخر الاستجابة Lag',
          'مؤشر البولينجر باندز Bollinger Bands وقياس انضغاط التقلبات Squeeze',
          'مؤشر متوسط المدى الحقيقي ATR وتوظيفه في قياس التذبذب وتحديد الوقف',
          'مؤشر الستوكاستيك Stochastic في الأسواق العرضية مقارنة بالاتجاهية',
          'مؤشر سحابة الإيشيموكو Ichimoku Cloud ومكوناته الخمسة',
          'مؤشر القوة الاتجاهية ADX للتمييز بين السوق الترندي والسوق العرضي',
          'لماذا تُعد المؤشرات تابعة للسعر (Lagging) وكيف تُستخدم كأداة تأكيد لا منفردة',
          'مخاطر الإفراط في تكديس المؤشرات Multicollinearity على نفس الرسم البياني',
        ],
      },
      {
        id: 'ta-chart-patterns',
        categoryId: 'technical-analysis',
        slug: 'chart-patterns-fibonacci',
        nameAr: 'النماذج السعرية والفيبوناتشي',
        nameEn: 'Chart Patterns & Fibonacci',
        descriptionAr: 'النماذج الانعكاسية والاستمرارية الكلاسيكية ونسب ارتداد وامتداد فيبوناتشي.',
        visualArchetype: 'trend_channel_fibonacci',
        focusAngles: [
          'نموذج الرأس والكتفين Head and Shoulders العادي والمقلوب وشرط كسر خط العنق',
          'نماذج القمتين والمزدوجين Double Top & Double Bottom وأهداف القياس الهندسي',
          'المثلثات الصاعدة والهابطة والمتماثلة وطبيعة الكسر المتوقع',
          'الأعلام والرايات والأوتاد Wedges كنماذج استمرارية وانعكاسية',
          'نسب تصحيح فيبوناتشي (38.2% و50% و61.8%) وأساسها الرياضي في السلاسل',
          'امتدادات فيبوناتشي Fibonacci Extensions لتقدير مناطق جني الأرباح المرجعية',
          'رسم القنوات السعرية الصاعدة والهابطة والعرضية بشكل منضبط',
          'مبادئ نظرية داو Dow Theory الستة كأساس تاريخي للتحليل الفني',
          'أسس موجات إليوت الخمس الدافعة والثلاث التصحيحية وقواعدها غير القابلة للكسر',
          'تحليل الفوليوم Volume Profile ونقطة التحكم POC وأهميتها في تأكيد الاختراق',
        ],
      },
      {
        id: 'ta-smc-structure',
        categoryId: 'technical-analysis',
        slug: 'smc-multi-timeframe',
        nameAr: 'هيكل السوق والتحليل متعدد الأطر وSMC',
        nameEn: 'Market Structure & SMC',
        descriptionAr: 'التحليل متعدد الأطر الزمنية MTF، كسر الهيكل BOS، تغير الطابع CHoCH، ومناطق الاختلال FVG.',
        visualArchetype: 'trend_channel_fibonacci',
        focusAngles: [
          'منهجية التحليل متعدد الأطر الزمنية Top-Down Analysis من الأسبوعي إلى الساعة',
          'الفرق الفني الدقيق بين كسر الهيكل BOS وتغير الطابع السلوكي CHoCH',
          'مفهوم فجوة القيمة العادلة Fair Value Gap (FVG) وسبب عودة السعر لموازنتها',
          'كتل الأوامر Order Blocks المؤسسية وشروط اعتبار المنطقة صالحة',
          'مناطق البريميوم والديسكاونت Premium & Discount في النطاق السعري',
          'مفهوم سيولة الأطراف (Buy-Side & Sell-Side Liquidity) وأسباب اصطياد الوقف',
          'كيف تتكامل مدرسة التحليل الكلاسيكي مع مفاهيم تدفق الأوامر SMC',
          'تجنب التحيز الاتجاهي عبر قراءة الهيكل الداخلي مقابل الهيكل الرئيسي Swing',
          'توافق الحجم والزخم مع كسر الهيكل لتصفية الإشارات الضعيفة',
          'بناء قائمة تحقق فنية موحدة Checklist قبل النظر في أي سيناريو فني',
        ],
      },
    ],
  },
  {
    id: 'fundamental-analysis',
    order: 4,
    slug: 'fundamental-analysis',
    nameAr: 'التحليل الأساسي',
    nameEn: 'Fundamental Analysis',
    descriptionAr: 'قراءة القوائم المالية، المؤشرات الاقتصادية الكلية، تقييم الشركات العادل، وتفسير قرارات البنوك المركزية.',
    descriptionEn: 'In-depth educational reference on macroeconomic indicators, financial statements, corporate valuation multiples, and central bank interpretation.',
    relatedLivePaths: [
      { labelAr: 'المفكرة الاقتصادية', path: '/calendar' },
      { labelAr: 'الأسهم والأسواق', path: '/stocks' },
    ],
    defaultVisualArchetype: 'financial_statement_ratios',
    subCategories: [
      {
        id: 'fa-macro-calendar',
        categoryId: 'fundamental-analysis',
        slug: 'macro-calendar-releases',
        nameAr: 'البيانات الاقتصادية وتقارير التوظيف',
        nameEn: 'Macro Releases & Labor Data',
        descriptionAr: 'تفسير مؤشرات التضخم، الوظائف غير الزراعية، الناتج المحلي الإجمالي، ومديري المشتريات.',
        visualArchetype: 'macro_economic_indicators',
        focusAngles: [
          'تقرير الوظائف غير الزراعية NFP ومعدل البطالة وتأثيرهما على الدولار والذهب',
          'الفرق بين التضخم العام CPI والتضخم الأساسي Core CPI ومؤشر PCE المفضل للفيدرالي',
          'مؤشر أسعار المنتجين PPI كإشارة استباقية لتغيرات تضخم المستهلكين',
          'مؤشرات مديري المشتريات الصناعية والخدمية PMI وقراءة مستوى 50 نقطة',
          'الناتج المحلي الإجمالي GDP والتمييز بين التقدير الأولي والمعدل والنهائي',
          'بيانات مبيعات التجزئة Retail Sales كمقياس لصحة إنفاق المستهلك',
          'مفهوم الفارق بين الرقم المتوقع Consensus والفعلي Actual والمعدل السابق',
          'ظاهرة تسعير الخبر مسبقاً Buy the Rumor, Sell the Fact في الأسواق',
          'تقارير ثقة المستهلك ومؤشرات سوق الإسكان الأمريكية وتأثيرها الدوري',
          'كيف تقرأ التقويم الاقتصادي وتحدد الأخبار عالية التأثير مقابل المنخفضة',
        ],
      },
      {
        id: 'fa-financial-statements',
        categoryId: 'fundamental-analysis',
        slug: 'financial-statements',
        nameAr: 'تحليل القوائم المالية الثلاث',
        nameEn: 'Financial Statements Analysis',
        descriptionAr: 'قراءة قائمة الدخل والميزانية العمومية وقائمة التدفقات النقدية وفق المعايير المحاسبية.',
        visualArchetype: 'financial_statement_ratios',
        focusAngles: [
          'فهم قائمة الدخل Income Statement: من الإيرادات إلى صافي الربح وEBITDA',
          'تشريح الميزانية العمومية Balance Sheet: الأصول والالتزامات وحقوق المساهمين',
          'لماذا تُعد قائمة التدفقات النقدية Cash Flow Statement مقياس الصدق المالي للشركة',
          'معادلة التدفق النقدي الحر Free Cash Flow وأهميتها في تقييم القدرة التوزيعية',
          'الفرق الجوهري بين الربح المحاسبي على أساس الاستحقاق والتدفق النقدي الفعلي',
          'تحليل رأس المال العامل Working Capital وكفاءة دورة التحويل النقدي',
          'تقييم جودة الأرباح واكتشاف التضخيم المحاسبي في الإيرادات والمخزون',
          'قراءة نسب الملاءة المالية: الدين إلى حقوق الملكية وتغطية الفائدة',
          'تحليل هوامش الربح الإجمالية والتشغيلية والصافية ومقارنتها بالقطاع',
          'مبادئ معايير التقارير المالية الدولية IFRS مقابل المعايير الأمريكية US GAAP',
        ],
      },
      {
        id: 'fa-company-valuation',
        categoryId: 'fundamental-analysis',
        slug: 'company-valuation',
        nameAr: 'تقييم الأصول والشركات والمضاعفات',
        nameEn: 'Asset & Equity Valuation',
        descriptionAr: 'طرق التقييم النسبي (P/E, P/B, EV/EBITDA) والتقييم بالتدفقات النقدية المخصومة DCF.',
        visualArchetype: 'equity_valuation_multiples',
        focusAngles: [
          'مضاعف السعر إلى الربحية P/E والفرق بين Trailing P/E وForward P/E',
          'مؤشر PEG لربط مضاعف الربحية بمعدل النمو المستقبلي للشركة',
          'مضاعف القيمة الدفترية P/B ومتى يناسب البنوك والشركات الصناعية',
          'مؤشر EV/EBITDA ولماذا يفضله المحللون لتقييم الشركات كثيفة الديون والأصول',
          'أسس نموذج خصم التدفقات النقدية DCF ومفهوم القيمة الزمنية للنقود',
          'حساب المتوسط المرجح لتكلفة رأس المال WACC وعلاقته بسعر الفائدة الخالي من المخاطر',
          'مفهوم الميزة التنافسية المستدامة (Economic Moat) في التقييم طويل الأجل',
          'حساب العائد على حقوق المساهمين ROE وتحليل دوبونت DuPont الثلاثي',
          'الفرق بين العائد على رأس المال المستثمر ROIC وتكلفة التمويل',
          'مفهوم هامش الأمان Margin of Safety في مدرسة التحليل القيمي',
        ],
      },
      {
        id: 'fa-central-bank-comms',
        categoryId: 'fundamental-analysis',
        slug: 'central-bank-comms',
        nameAr: 'قراءة بيانات وخطابات البنوك المركزية',
        nameEn: 'Central Bank Policy & Speeches',
        descriptionAr: 'فهم لغة التشديد والتيسير، مخطط النقاط Dot Plot، ومحاضر الفيدرالي.',
        visualArchetype: 'interest_rate_yield_curve',
        focusAngles: [
          'الفرق بين النبرة المتشددة Hawkish والمرنة Dovish في بيانات البنوك المركزية',
          'تفسير مخطط النقاط الفيدرالي Dot Plot وتوقعات لجنة السوق المفتوحة FOMC',
          'محضر اجتماع الفيدرالي FOMC Minutes بعد 3 أسابيع من القرار: ما الجديد فيه؟',
          'التوجيه المستقبلي Forward Guidance وكيف تستخدمه البنوك لضبط التوقعات',
          'الهدف المزدوج للاحتياطي الفيدرالي (استقرار الأسعار والتوظيف الكامل)',
          'عوائد سندات الخزانة الأمريكية لأجل سنتين وعشر سنوات كمرآة لتسعير الفائدة',
          'منحنى العائد المقلوب Inverted Yield Curve ولماذا يرتبط تاريخياً بالركود',
          'كيف تؤثر مراجعات موازنة البنك المركزي على السيولة النظامية في البورصات',
          'أدوات السياسة النقدية غير التقليدية: التيسير الكمي وشراء الأصول QE',
          'الفارق الزمني (Monetary Policy Lag) بين رفع الفائدة وظهور أثره الاقتصادي',
        ],
      },
    ],
  },
  {
    id: 'stocks-exchanges',
    order: 5,
    slug: 'stocks-exchanges',
    nameAr: 'الأسهم والبورصات',
    nameEn: 'Stocks & Exchanges',
    descriptionAr: 'آليات عمل البورصات، أنواع الأسهم، المؤشرات العالمية والعربية، التوزيعات النقدية، وعمق دفتر الأوامر.',
    descriptionEn: 'Education on stock markets, exchange infrastructure, global indices, dividends, corporate actions, and market microstructure.',
    relatedLivePaths: [
      { labelAr: 'متابعة الأسهم العالمية', path: '/stocks' },
      { labelAr: 'الأسعار الحية', path: '/prices/stocks' },
    ],
    defaultVisualArchetype: 'stock_exchange_orderbook',
    subCategories: [
      {
        id: 'st-market-mechanics',
        categoryId: 'stocks-exchanges',
        slug: 'stock-market-mechanics',
        nameAr: 'آلية عمل البورصات واكتتابات IPO',
        nameEn: 'Exchange Mechanics & IPOs',
        descriptionAr: 'السوق الأولية والثانوية، الطروحات الأولية، تسوية الصفقات T+2/T+1، وصناع السوق.',
        visualArchetype: 'stock_exchange_orderbook',
        focusAngles: [
          'الفرق بين السوق الأولية (الاكتتاب IPO) والسوق الثانوية (التداول اليومي)',
          'دور صناع السوق Market Makers في توفير السيولة وتقليص الفجوة السعرية',
          'نظام التسوية المالية للأسهم (T+1 وT+2) وإيداع الأوراق المالية المركزي',
          'مفاهيم جلسة المزاد الافتتاحي والختامي Closing Auction في البورصات',
          'حدود الصعود والهبوط اليومية وإيقاف التداول التلقائي Circuit Breakers',
          'تحليل دفتر الأوامر Level 2 وطلبات الشراء Bid مقابل عروض البيع Ask',
          'الفرق بين الأسهم العادية Common والأسهم الممتازة Preferred في الأولوية والتصويت',
          'آليات تجزئة السهم Stock Split وتجزئته العكسية وتأثيرهما على القيمة السوقية',
          'برامج إعادة شراء الأسهم Share Buybacks وتأثيرها على ربحية السهم EPS',
          'قواعد الإفصاح والشفافية والشركات المدرجة في القوائم الرئيسية مقابل السوق الموازية',
        ],
      },
      {
        id: 'st-indices-benchmarks',
        categoryId: 'stocks-exchanges',
        slug: 'indices-benchmarks',
        nameAr: 'المؤشرات العالمية والقطاعات',
        nameEn: 'Global Indices & Sectors',
        descriptionAr: 'منهجية وزن المؤشرات S&P 500 وNasdaq وDow Jones وEGX30 وTASI وADX.',
        visualArchetype: 'stock_exchange_orderbook',
        focusAngles: [
          'الفرق بين الترجيح بالقيمة السوقية (S&P 500) والترجيح بالسعر (Dow Jones)',
          'مؤشر ناسداك 100 وتأثير قطاع التكنولوجيا والنمو على حساسيته للفائدة',
          'القطاعات الإحدى عشر وفق تصنيف GICS: الدفاعية مقابل الدورية Cyclical',
          'خصائص الأسهم الدفاعية (الرعاية الصحية والمرافق) في فترات التباطؤ',
          'مؤشر التقلب الضمني VIX (مؤشر الخوف) وكيف يعكس تسعير عقود الخيارات',
          'المؤشرات الإقليمية العربية الرئيسية (EGX30 وTASI وDFMGI) ووزن القطاعات بها',
          'مفهوم التدوير القطاعي Sector Rotation عبر مراحل الدورة الاقتصادية',
          'مقارنة صناديق المؤشرات المتداولة ETFs بالاستثمار الفردي في الأسهم',
          'قياس الأداء النسبي Alpha ومعامل بيتا Beta لمقارنة السهم بالمؤشر العام',
          'مفاهيم السيولة وحجم التداول الحر Free Float في إدراج الأسهم بالمؤشرات',
        ],
      },
      {
        id: 'st-growth-value-dividends',
        categoryId: 'stocks-exchanges',
        slug: 'growth-value-dividends',
        nameAr: 'أسهم النمو والقيمة والتوزيعات النقدية',
        nameEn: 'Growth, Value & Dividends',
        descriptionAr: 'فلسفة أسهم القيمة مقابل النمو وآلية التوزيعات النقدية والأسهم المجانية.',
        visualArchetype: 'equity_valuation_multiples',
        focusAngles: [
          'مقارنة استراتيجية أسهم القيمة Value Stocks مقابل أسهم النمو Growth Stocks',
          'تواريخ التوزيع الأربعة: الإعلان، تاريخ الاستحقاق، وتاريخ بدون توزيع Ex-Dividend',
          'عائد التوزيعات Dividend Yield مقابل نسبة التوزيع Payout Ratio لاستدامتها',
          'الفرق بين التوزيع النقدي وتوزيع أسهم منحة Bonus Shares على سعر السهم النظري',
          'إعادة استثمار التوزيعات DRIP وأثر التراكم المركب طويل الأجل',
          'الأسهم الدورية Cyclical Stocks في البتروكيماويات والعقارات والمواد الأساسية',
          'مخاطر مصيدة القيمة Value Trap وكيفية تجنب الشركات المتراجعة هيكلياً',
          'الموازنة بين الاحتفاظ بالأرباح لإعادة التوسع وتوزيعها على المساهمين',
          'ضرائب التوزيعات الرأسمالية والنقدية وفق الأطر القانونية المختلفة',
          'تصنيفات الشركات حسب القيمة السوقية: Large-Cap وMid-Cap وSmall-Cap',
        ],
      },
      {
        id: 'st-earnings-reporting',
        categoryId: 'stocks-exchanges',
        slug: 'corporate-earnings-events',
        nameAr: 'مواسم النتائج الفصلية وإجراءات الشركات',
        nameEn: 'Earnings Seasons & Corporate Actions',
        descriptionAr: 'تحليل نتائج الربع سنوية والتوجيهات المستقبلية وإجراءات زيادة رأس المال.',
        visualArchetype: 'financial_statement_ratios',
        focusAngles: [
          'كيف تُقرأ نتائج الأرباح الفصلية (EPS والإيرادات) مقارنة بالتقديرات والتوجيه Guidance',
          'لماذا قد يهبط سعر السهم أحياناً رغم تحقيق أرباح فصلية تفوق التوقعات',
          'زيادة رأس المال بالاكتتاب العام وحقوق الأولوية Rights Issue وأثرها على المساهم',
          'عمليات الاندماج والاستحواذ M&A وتأثيرها المتباين على الشركة المشترية والمستهدفة',
          'متابعة صفقات المطلعين من الداخل Insider Filings كقراءة غير ملزمة',
          'الفرق بين الأرباح المعلنة GAAP والأرباح المعدلة Non-GAAP في تقارير الشركات',
          'تقييم المخاطر التشغيلية في تقارير المخاطر السنوية 10-K والإفصاحات السنوية',
          'تأثير كلفة التمويل وتجديد الديون في مواسم الارتفاع النقدي',
          'حوكمة الشركات وتأثير تقارير المراجع الخارجي المستقل على الثقة',
          'الاستعداد التحليلي لمؤتمرات المحللين Earnings Calls ومؤشرات الإدارة',
        ],
      },
    ],
  },
  {
    id: 'investment-portfolios',
    order: 6,
    slug: 'investment-portfolios',
    nameAr: 'الاستثمار وإدارة المحافظ',
    nameEn: 'Investing & Portfolio Management',
    descriptionAr: 'توزيع الأصول، نظرية المحفظة الحديثة، التنويع والارتباط، متوسط التكلفة DCA، وإعادة التوازن.',
    descriptionEn: 'Principles of portfolio construction, asset allocation, diversification, rebalancing, dollar-cost averaging, and compounding.',
    relatedLivePaths: [
      { labelAr: 'إدارة المحفظة الشخصية', path: '/portfolio' },
      { labelAr: 'مقارنة أداء الأصول', path: '/gold-prices/compare' },
    ],
    defaultVisualArchetype: 'portfolio_asset_allocation',
    subCategories: [
      {
        id: 'ip-asset-allocation',
        categoryId: 'investment-portfolios',
        slug: 'asset-allocation-principles',
        nameAr: 'توزيع الأصول ونظرية المحفظة',
        nameEn: 'Asset Allocation & Portfolio Theory',
        descriptionAr: 'التمييز بين فئات الأصول الرئيسية ومفهوم الحدود الكفؤة والعائد المعدل بالمخاطر.',
        visualArchetype: 'portfolio_asset_allocation',
        focusAngles: [
          'مفهوم توزيع الأصول الاستراتيجي Strategic Asset Allocation مقابل التكتيكي',
          'أسس نظرية المحفظة الحديثة Modern Portfolio Theory لهاري ماركويتز',
          'معامل الارتباط Correlation بين الذهب والأسهم والسندات وكيف يقلل التقلب',
          'نسبة شارب Sharpe Ratio ونسبة سورتينو لقياس العائد مقابل وحدة المخاطر',
          'محفظة كل الفصول All-Weather Portfolio وفكرتها في مواجهة الدورات الاقتصادية',
          'توزيع الأصول حسب العمر والأفق الاستثماري وتحمل التقلبات',
          'الفارق بين التقلب المؤقت Volatility ومخاطر فقدان رأس المال الدائم',
          'بناء احتياطي السيولة الطارئ قبل تخصيص الأموال للاستثمارات المتقلبة',
          'مخاطر التركيز Concentration Risk عند وضع حصة ضخمة في أصل واحد',
          'التوازن بين الأصول المدرة للدخل والأصول التحوطية وأصول النمو',
        ],
      },
      {
        id: 'ip-dca-compounding',
        categoryId: 'investment-portfolios',
        slug: 'dca-and-compounding',
        nameAr: 'متوسط التكلفة DCA والتراكم المركب',
        nameEn: 'DCA & Compound Interest Math',
        descriptionAr: 'المعادلات الرياضية للعائد المركب ومقارنة التجميع الدوري DCA بالضخ دفعة واحدة.',
        visualArchetype: 'diversification_correlation',
        focusAngles: [
          'رياضيات الفائدة المركبة Compounding وأثر الزمن في مضاعفة العوائد',
          'استراتيجية متوسط التكلفة بالدولار DCA في شراء الذهب والأصول على فترات منتظمة',
          'مقارنة الضخ الكامل مرة واحدة Lump Sum مقابل الشراء الدوري في الأسواق الهابطة',
          'أثر رسوم التداول المتكررة والإدارية Expense Ratio على التراكم المركب',
          'حساب العائد الحقيقي للمحفظة بعد خصم معدل التضخم والرسوم',
          'الفرق بين العائد الاسمي والعائد المركب السنوي CAGR عند قياس الأداء',
          'تصميم خطة ادخار منتظمة بالذهب أو المؤشرات لأهداف مالية متعددة السنوات',
          'أهمية تجنب الخروج الذعري أثناء التصحيحات لحفظ متوسط الشراء',
          'محاكاة أثر تأخير بدء الاستثمار عشر سنوات في الرياضيات التراكمية',
          'السيطرة على السحب المتكرر من المحفظة وحماية قاعدة التراكم',
        ],
      },
      {
        id: 'ip-rebalancing-review',
        categoryId: 'investment-portfolios',
        slug: 'portfolio-rebalancing',
        nameAr: 'إعادة التوازن ومراجعة الأداء',
        nameEn: 'Rebalancing & Review',
        descriptionAr: 'متى وكيف تعيد توزيع أوزان المحفظة، وإدارة مخاطر التسلسل الزمني.',
        visualArchetype: 'portfolio_asset_allocation',
        focusAngles: [
          'مفهوم إعادة توازن المحفظة Portfolio Rebalancing: المنهج الزمني مقابل النطاق Threshold',
          'لماذا تجبرك إعادة التوازن عملياً على بيع جزء من المرتفع وشراء المنخفض',
          'إعادة التوازن عبر التدفقات النقدية الجديدة لتقليل تكاليف التنفيذ والضرائب',
          'توثيق سجل المعاملات وحساب التكلفة المرجحة لكل أصل في المحفظة',
          'مخاطر تسلسل العوائد Sequence of Returns Risk عند بدء مرحلة السحب',
          'قواعد التقييم السنوي والربعي للمحفظة دون الوقوع في المتابعة المرضية',
          'كيف تفرق بين حظ الفرد في صفقة وجودة تصميم المحفظة المتكاملة',
          'قياس الانحراف المعياري لمحفظتك مقارنة بالمعيار المرجعي Benchmark',
          'تخصيص جزء محدود للمحفظة الأساسية Core مقابل المحفظة التكميلية Satellite',
          'تجنب الانجراف العاطفي نحو تعديل أوزان المحفظة مع كل عنوان إخباري',
        ],
      },
      {
        id: 'ip-hedging-assets',
        categoryId: 'investment-portfolios',
        slug: 'diversification-hedging-assets',
        nameAr: 'أدوات التحوط وتنويع الأصول',
        nameEn: 'Hedging & Asset Diversification',
        descriptionAr: 'دور السندات وأذون الخزانة والذهب والسلع والعقار غير المباشر في حماية الثروة.',
        visualArchetype: 'diversification_correlation',
        focusAngles: [
          'السندات الحكومية وأذون الخزانة وتأثير الاستحقاق Duration على تقلب سعرها',
          'صناديق النقد وأذون الخزانة قصيرة الأجل كأداة حفظ سيولة منخفضة المخاطر',
          'سندات الحماية من التضخم TIPS وكيفية عمل آلية ربطها بالأسعار',
          'دور الذهب الاستراتيجي بنسبة مدروسة داخل محافظ التحوط متعددة الأصول',
          'الاستثمار العقاري غير المباشر عبر صناديق الريت REITs ومميزات سيولته',
          'مفهوم التحوط بالعملات الأجنبية لحماية القوة الشرائية للمستثمر الإقليمي',
          'مخاطر الطرف المقابل Counterparty Risk في الأدوات الورقية مقابل الأصول الملموسة',
          'تصنيف مخاطر السيولة بين العقار والأسهم والذهب والنقد',
          'التنويع الجغرافي العابر للحدود وتقليل التعرض لدورة اقتصاد واحد',
          'قواعد الانتقال من مرحلة تكوين الثروة إلى مرحلة الحفاظ على الثروة',
        ],
      },
    ],
  },
  {
    id: 'crypto-blockchain',
    order: 7,
    slug: 'crypto-blockchain',
    nameAr: 'العملات الرقمية والبلوك تشين',
    nameEn: 'Crypto & Blockchain',
    descriptionAr: 'بنية البلوك تشين، البيتكوين والإيثيريوم، المحافظ الساخنة والباردة، DeFi، والعملات المستقرة والمخاطر الأمنية.',
    descriptionEn: 'Educational foundations on distributed ledgers, consensus mechanisms, custody security, stablecoins, DeFi risks, and on-chain metrics.',
    relatedLivePaths: [
      { labelAr: 'أسعار العملات الرقمية', path: '/cryptocurrencies' },
      { labelAr: 'السوق اللحظي للكريبتو', path: '/prices/crypto' },
    ],
    defaultVisualArchetype: 'blockchain_hash_ledger',
    subCategories: [
      {
        id: 'cb-blockchain-consensus',
        categoryId: 'crypto-blockchain',
        slug: 'blockchain-consensus',
        nameAr: 'أساسيات البلوك تشين وآليات الإجماع',
        nameEn: 'Blockchain Architecture & Consensus',
        descriptionAr: 'سلاسل الكتل، التجزئة المشفرة، إثبات العمل PoW، إثبات الحصة PoS، والعقود الذكية.',
        visualArchetype: 'blockchain_hash_ledger',
        focusAngles: [
          'كيف تعمل سلسلة الكتل Blockchain كموزع دفاتر غير قابل للتعديل',
          'دور التشفير بالمفاتيح العامة والخاصة والتوقيع الرقمي في الشبكات المفتوحة',
          'مقارنة آلية إثبات العمل Proof of Work مع إثبات الحصة Proof of Stake',
          'شرح حدث التنصيف Halving في البيتكوين وأثره الاقتصادي في تقليص المعروض الجديد',
          'العقود الذكية Smart Contracts على شبكة إيثيريوم ومفهوم رسوم الغاز Gas',
          'طبقات التوسع Layer 1 وLayer 2 ومعالجة مشكلة ثلاثية البلوك تشين',
          'الاقتصاد الرمزي Tokenomics: العرض المتداول مقابل العرض الأقصى والتضخم السنوي',
          'معاملات السلسلة والمستكشفات العامة Block Explorers والتحقق الذاتي من التحويل',
          'مفهوم اللامركزية مقارنة بقواعد البيانات المركزية التقليدية',
          'قيود القابلية للتوسع والمخاطر البرمجية في تطوير البروتوكولات',
        ],
      },
      {
        id: 'cb-wallets-security',
        categoryId: 'crypto-blockchain',
        slug: 'wallets-custody-security',
        nameAr: 'المحافظ الرقمية وأمان المفاتيح',
        nameEn: 'Crypto Wallets & Custody Security',
        descriptionAr: 'المحافظ الساخنة والباردة، عبارة الاسترداد، التصيد الاحتيالي، والحفظ الذاتي.',
        visualArchetype: 'crypto_consensus_custody',
        focusAngles: [
          'الفرق الجوهري بين المحفظة الساخنة Hot Wallet والمحفظة الباردة Cold Hardware Wallet',
          'عبارة الاسترداد Seed Phrase المكونة من 12 أو 24 كلمة وقواعد حفظها المادي',
          'مفهوم "ليست مفاتيحك، ليست عملاتك" ومخاطر إبقاء الأصول في المنصات المركزية',
          'أشهر هجمات التصيد وتوقيع العقود الخبيثة وكيفية فحص الموافقات Approvals',
          'أهمية التحقق الثنائي 2FA via App مقارنة برسائل SMS في حماية الحسابات',
          'مخاطر اختيار شبكة تحويل خاطئة (مثل ERC-20 مقابل TRC-20) عند الإرسال',
          'المحافظ متعددة التوقيع Multi-Sig واستخداماتها في حماية الأصول المؤسسية',
          'الاختبار بمبلغ تحويل تجريبي صغير قبل نقل الرصيد الكامل',
          'التعامل مع تحديثات برامج المحافظ وتجنب النسخ المقلدة',
          'التفريق بين اللامركزية التامة والمنصات الخاضعة للرقابة في استرداد الحساب',
        ],
      },
      {
        id: 'cb-stablecoins-defi',
        categoryId: 'crypto-blockchain',
        slug: 'stablecoins-defi-risks',
        nameAr: 'العملات المستقرة ومفاهيم DeFi',
        nameEn: 'Stablecoins & DeFi Mechanics',
        descriptionAr: 'آليات ربط USDT وUSDC، المخاطر التنظيمية، صانع السوق الآلي AMM، والخسارة غير الدائمة.',
        visualArchetype: 'crypto_consensus_custody',
        focusAngles: [
          'كيف تحافظ العملات المستقرة المدعومة نقدياً مثل USDT وUSDC على سعر الدولار',
          'الفرق بين العملات المستقرة المركزية والمضمونة زائداً والخوارزمية ومخاطر فك الربط De-peg',
          'مفهوم التمويل اللامركزي DeFi وصناع السوق الآليين AMM مقارنة بدفتر الأوامر',
          'شرح الخسارة غير الدائمة Impermanent Loss في مجمعات السيولة Liquidity Pools',
          'الإقراض والاقتراض اللامركزي ومخاطر التصفية الفورية Liquidation Threshold',
          'مخاطر الجسور العابرة للسلاسل Cross-Chain Bridges وأمن العقود الذكية',
          'مفهوم الستيكينج Staking الأصلي مقارنة بعوائد المنصات المركزية ذات المخاطر الخفية',
          'القيمة الإجمالية المقفلة TVL وكيف قد تخدع المستثمر عند قراءتها منفردة',
          'مخاطر الأصول الوهمية Rug Pulls وفحص سيولة العقود الجديدة',
          'المشهد التنظيمي العالمي لتصنيف الأصول الرقمية ومتطلبات مكافحة غسل الأموال',
        ],
      },
      {
        id: 'cb-onchain-market-cycles',
        categoryId: 'crypto-blockchain',
        slug: 'onchain-cycles-dominance',
        nameAr: 'الدورات السوقية ومؤشرات السلسلة',
        nameEn: 'Crypto Cycles & On-Chain Metrics',
        descriptionAr: 'فهم هيمنة البيتكوين، تدفقات المنصات، والقيمة السوقية المتحققة بدون تكهن سعري.',
        visualArchetype: 'blockchain_hash_ledger',
        focusAngles: [
          'مؤشر هيمنة البيتكوين Bitcoin Dominance وتفسيره في قراءة تدفق السيولة بالقطاع',
          'الفرق بين القيمة السوقية Market Cap والقيمة المخففة بالكامل FDV وتأثير فتح القفل',
          'قراءة مؤشرات السلسلة On-Chain: تدفقات الدخول والخروج من المنصات المركزية',
          'مفهوم السعر المحقق Realized Price ونسبة MVRV في تقييم دورات الاحتفاظ',
          'دورات السيولة العالمية وتأثير بيئة أسعار الفائدة الأمريكية على الأصول الرقمية',
          'إدارة التقلب العالي في سوق يعمل 24/7 بدون إغلاق أسبوعي',
          'العلاقة الإحصائية المتغيرة بين البيتكوين ومؤشر ناسداك مقابل الذهب',
          'أهمية التحقق من تقارير التدقيق الاحتياطي Proof of Reserves وحدودها المحاسبية',
          'مقارنة الصناديق المتداولة الفورية للبيتكوين Spot ETFs بالشراء المباشر',
          'فصل الدعاية التسويقية في العملات البديلة عن الاستخدام الشبكي الفعلي',
        ],
      },
    ],
  },
  {
    id: 'macroeconomics-inflation-rates',
    order: 8,
    slug: 'macroeconomics-inflation-rates',
    nameAr: 'الاقتصاد والتضخم وأسعار الفائدة',
    nameEn: 'Macroeconomics, Inflation & Interest Rates',
    descriptionAr: 'قوانين التضخم، السياسة النقدية والمالية، الدورات الاقتصادية، الديون السيادية، وتأثير الفائدة الحقيقية.',
    descriptionEn: 'Core economic concepts explaining inflation, deflation, real vs nominal rates, fiscal deficits, credit cycles, and monetary transmission.',
    relatedLivePaths: [
      { labelAr: 'التقويم الاقتصادي الكلي', path: '/calendar' },
      { labelAr: 'الذهب والتحليل التاريخي', path: '/gold-prices/history' },
    ],
    defaultVisualArchetype: 'inflation_purchasing_power',
    subCategories: [
      {
        id: 'mac-inflation-purchasing',
        categoryId: 'macroeconomics-inflation-rates',
        slug: 'inflation-purchasing-power',
        nameAr: 'التضخم وتآكل القوة الشرائية',
        nameEn: 'Inflation & Purchasing Power',
        descriptionAr: 'تضخم الطلب وتضخم التكلفة، الركود التضخمي، الانكماش، وأسس قياس سلة الأسعار.',
        visualArchetype: 'inflation_purchasing_power',
        focusAngles: [
          'الفرق بين تضخم جذب الطلب Demand-Pull وتضخم دفع التكلفة Cost-Push',
          'تعريف الركود التضخمي Stagflation ولماذا يمثل أصعب معضلة للبنوك المركزية',
          'الفارق المفصلي بين تباطؤ التضخم Disinflation والانكماش السعري Deflation',
          'تأثير التضخم المركب على تآكل القوة الشرائية للنقد السائل عبر 5 إلى 10 سنوات',
          'تأثير سلاسل الإمداد وأسعار الطاقة والغذاء في التضخم العام مقابل الأساسي',
          'ظاهرة التوقعات التضخمية Inflation Expectations وكيف تغذي دوامة الأجور والأسعار',
          'لماذا يخشى الاقتصاديون الانكماش السعري وما أثره على الديون والاستثمار',
          'آليات تعديل القيم الحقيقية Real Values مقابل القيم الاسمية Nominal Values',
          'العلاقة التاريخية المعقدة بين التضخم المرتفع والطلب التحوطي على الذهب',
          'قياس تأثير فرق التضخم بين دولتين على مسار سعر الصرف طويل المدى',
        ],
      },
      {
        id: 'mac-monetary-fiscal',
        categoryId: 'macroeconomics-inflation-rates',
        slug: 'monetary-fiscal-policy',
        nameAr: 'السياسة النقدية والسياسة المالية',
        nameEn: 'Monetary & Fiscal Policy',
        descriptionAr: 'مقارنة أدوات البنك المركزي بأدوات وزارة المالية، الفائدة الحقيقية، والعجز المالي.',
        visualArchetype: 'interest_rate_yield_curve',
        focusAngles: [
          'الفرق بين السياسة النقدية (البنك المركزي) والسياسة المالية (الحكومة والضرائب)',
          'معادلة فيشر: الفائدة الحقيقية = الفائدة الاسمية مطروحاً منها التضخم',
          'كيف ينتقل أثر تغيير سعر الفائدة الأساسي إلى القروض والاستثمار والاستهلاك',
          'نسبة الاحتياطي الإلزامي للبنوك ومضاعف الائتمان في خلق النقود',
          'التوسع المالي وعجز الموازنة وتمويله عبر إصدار السندات وأذون الخزانة',
          'مفهوم الهيمنة المالية Fiscal Dominance عندما تقيد الديون قدرة البنك المركزي',
          'مفاهيم التيسير الكمي Quantitative Easing مقابل التشديد الكمي QT',
          'استقلالية البنوك المركزية وأهميتها في الحفاظ على مصداقية العملة',
          'مفهوم سعر الفائدة المحايد R-Star وكيف يُقدر التشديد مقابل التحفيز',
          'التنسيق والتعارض المحتمل بين السياسات المالية التوسعية والسياسات النقدية المشددة',
        ],
      },
      {
        id: 'mac-business-cycles',
        categoryId: 'macroeconomics-inflation-rates',
        slug: 'economic-cycles-debt',
        nameAr: 'الدورات الاقتصادية والديون السيادية',
        nameEn: 'Business Cycles & Sovereign Debt',
        descriptionAr: 'مراحل الانتعاش والذروة والركود، الهبوط الناعم والخشن، واستدامة الدين العام.',
        visualArchetype: 'macro_economic_indicators',
        focusAngles: [
          'المراحل الأربع للدورة الاقتصادية: التوسع، الذروة، الانكماش (الركود)، والانتعاش',
          'الفرق بين الهبوط الناعم Soft Landing والهبوط الخشن Hard Landing في الاقتصاد',
          'التعريف الاقتصادي والتقني للركود (ربعين متتاليين من الانكماش مقابل معايير NBER)',
          'تأثير دورات الائتمان والديون الخاصة والعامة في تضخيم الأزمات المالية',
          'نسبة الدين العام إلى الناتج المحلي الإجمالي Debt-to-GDP ومتى تصبح مقلقة',
          'المؤشرات الاستباقية Leading مقابل المتزامنة والمتأخرة Lagging',
          'الفرق بين مخاطر السيولة وأزمة الملاءة المالية في المؤسسات الاقتصادية',
          'دور المؤسسات الدولية مثل صندوق النقد والبنك الدولي في برامج الإصلاح',
          'ظاهرة إضعاف العملة وتأثير الفوائد السالبة في تاريخ الأنظمة النقدية',
          'تفاعل السلع الصناعية كالنحاس والنفط مع مراحل الانتعاش والتباطؤ العالمي',
        ],
      },
      {
        id: 'mac-global-trade-fx',
        categoryId: 'macroeconomics-inflation-rates',
        slug: 'global-trade-balance',
        nameAr: 'التجارة الدولية وميزان المدفوعات',
        nameEn: 'Global Trade & Balance of Payments',
        descriptionAr: 'فائض وعجز الحساب الجاري، الاستثمار الأجنبي المباشر، ومكانة الدولار الاحتياطية.',
        visualArchetype: 'global_liquidity_hubs',
        focusAngles: [
          'مكونات ميزان المدفوعات: الحساب الجاري مقابل الحساب الرأسمالي والمالي',
          'أثر العجز التجاري المستمر على العرض والطلب طويل الأجل على العملة',
          'الفارق بين الاستثمار الأجنبي المباشر FDI والاستثمار في المحافظ المالية الساخنة',
          'لماذا يهيمن الدولار على التجارة العالمية والاحتياطيات وتأثير نظام بترو-دولار',
          'اتجاهات تنويع الاحتياطيات الدولية وتعدد الأقطاب المالية العالمية',
          'تأثير كلفة الشحن البحري وسلاسل التوريد العالمية على معدلات التضخم',
          'مفاهيم التعريفات الجمركية والحمائية وتأثيرها المتسلسل على الناتج العالمي',
          'مناطق التجارة الحرة ودور الممرات اللوجستية في تعزيز تنافسية الصادرات',
          'تحويلات العاملين بالخارج كرافد أساسي للنقد الأجنبي في الأسواق النامية',
          'كيف توازن الدول المصدرة للطاقة بين عوائد النفط والغاز وتنويع الاقتصاد',
        ],
      },
    ],
  },
  {
    id: 'risk-money-management',
    order: 9,
    slug: 'risk-money-management',
    nameAr: 'إدارة رأس المال والمخاطر',
    nameEn: 'Capital & Risk Management',
    descriptionAr: 'حساب حجم الصفقة، معادلة التراجع الحسابي، نسبة العائد للمخاطرة، وقف الخسارة، والتعرض المترابط.',
    descriptionEn: 'Mathematical foundations of capital preservation, position sizing, expectancy, drawdown recovery curves, and portfolio heat limits.',
    relatedLivePaths: [
      { labelAr: 'حاسبات التداول والمخاطر', path: '/tools' },
      { labelAr: 'التحليل الفني المباشر', path: '/technical-analysis' },
    ],
    defaultVisualArchetype: 'position_sizing_risk_reward',
    subCategories: [
      {
        id: 'rm-position-sizing',
        categoryId: 'risk-money-management',
        slug: 'position-sizing-rules',
        nameAr: 'حجم الصفقة وقاعدة المخاطرة الثابتة',
        nameEn: 'Position Sizing & Risk Rules',
        descriptionAr: 'الصيغة الرياضية الدقيقة لتحديد اللوت بناءً على رصيد الحساب ومسافة الوقف.',
        visualArchetype: 'position_sizing_risk_reward',
        focusAngles: [
          'المعادلة الرياضية القياسية لحساب حجم المركز بناءً على نسبة 1% مخاطرة',
          'لماذا يُعد تثبيت حجم اللوت رغم اختلاف مسافة الوقف خطأً بنيوياً في الإدارة',
          'تكييف حجم المركز وفق تقلب السوق باستخدام مؤشر ATR',
          'معادلة كيلي Kelly Criterion لتحديد الحجم الأمثل ومخاطر استخدامها كاملة',
          'مفهوم وحدة المخاطرة R-Multiple لتوحيد قياس جودة الصفقات وتكافئها',
          'قاعدة الحد الأقصى للمخاطرة اليومية والأسبوعية لوقف النزيف في الأيام السيئة',
          'حساب هامش الأمان في الحسابات الصغيرة لتجنب التصفير المبكر',
          'الفارق بين الحجم المعتمد على الرصيد الحالي Balance مقابل السيولة المتاحة Equity',
          'مخاطر تضاعف العقود Martingale ولماذا تنهار إحصائياً أمام سلاسل الخسائر',
          'كيف يضمن حجم المركز المناسب بقاء المتداول في السوق عبر 100 صفقة على الأقل',
        ],
      },
      {
        id: 'rm-drawdown-recovery',
        categoryId: 'risk-money-management',
        slug: 'drawdown-expectancy-math',
        nameAr: 'رياضيات التراجع ومعادلة التوقع',
        nameEn: 'Drawdown Math & Expectancy',
        descriptionAr: 'العلاقة غير الخطية بين الخسارة والنسبة اللازمة للتعويض ومعادلة التوقع الإيجابي.',
        visualArchetype: 'drawdown_recovery_math',
        focusAngles: [
          'عدم التماثل الرياضي في التراجع: خسارة 50% تتطلب ربح 100% للعودة لنقطة البداية',
          'معادلة التوقع الرياضي Expectancy: كيف تحول معدل فوز 40% إلى نظام رابح بالـ R:R',
          'معامل الربح Profit Factor وارتباطه بصافي الربح مقارنة بإجمالي الخسائر',
          'حساب احتمال تعرض استراتيجية لسلسلة خسائر متتالية من 8 أو 10 صفقات',
          'نسبة العائد إلى المخاطرة R:R ومعدل الفوز المطلوب للوصول لنقطة التعادل',
          'الفرق بين التراجع الأقصى Max Drawdown من الذروة إلى القاع والتراجع المفتوح',
          'تخفيض المخاطرة التلقائي Step-Down أثناء فترات التراجع لحماية الحساب',
          'مشكلة المبالغة في ملاءمة الماضي Curve Fitting وتأثيرها على توقع المخاطر الحقيقي',
          'تحليل توزيع العوائد والانحراف المعياري للنتائج الشهرية للمحفظة',
          'مفهوم المخاطرة مقابل عدم اليقين والانتباه لاحتمالات الأحداث المتطرفة Fat Tails',
        ],
      },
      {
        id: 'rm-stop-take-profit',
        categoryId: 'risk-money-management',
        slug: 'stop-loss-take-profit-mechanics',
        nameAr: 'آليات وقف الخسارة وجني الأرباح',
        nameEn: 'Stop-Loss & Profit Management',
        descriptionAr: 'وضع الوقف الفني المنطقي مقابل العشوائي، الوقف المتحرك، وإغلاق جزء من الصفقة.',
        visualArchetype: 'position_sizing_risk_reward',
        focusAngles: [
          'وضع وقف الخسارة عند مستوى إبطال السيناريو الفني وليس برقم مالي عشوائي',
          'الفرق بين الوقف الثابت والوقف المتحرك Trailing Stop ومتى يفقد جدواه',
          'استراتيجية تأمين نقطة الدخول Break-Even: مزاياها ومخاطر إخراجك المبكر',
          'الجني الجزئي للأرباح Scaling Out وتأثيره الإيجابي النفسي مقابل أثره الحسابي',
          'لماذا يجب ألا يُحرك وقف الخسارة للخلف بعيداً عن نقطة الدخول بعد فتح الصفقة',
          'الفرق بين الأمر المعلق Stop Order وأمر التحديد Limit Order من حيث التنفيذ والانزلاق',
          'حساب تكلفة السبريد وتضمينها في وضع أوامر الوقف وتفعيل الدخول',
          'استخدام الوقف الزمني Time Stop عندما يتوقف السوق عن تحقيق الحركة المتوقعة',
          'الوقف العقلي مقابل الوقف الفعلي الآلي في المنصة وتكلفة التردد وقت الأزمة',
          'متوسط السعر الإيجابي Pyramiding في الاتجاه الرابح مقابل المتوسط الخاسر Averaging Down',
        ],
      },
      {
        id: 'rm-correlation-leverage',
        categoryId: 'risk-money-management',
        slug: 'correlation-leverage-exposure',
        nameAr: 'التعرض المترابط ومخاطر الرافعة',
        nameEn: 'Correlation Exposure & Leverage Caps',
        descriptionAr: 'فهم حرارة المحفظة Portfolio Heat والارتباط الخفي بين أزواج العملات والمعادن.',
        visualArchetype: 'drawdown_recovery_math',
        focusAngles: [
          'مفهوم حرارة المحفظة Total Portfolio Heat ووضع سقف للخطر الإجمالي المفتوح',
          'كيف تضاعف مخاطرتك دون أن تشعر عند فتح صفقات مترابطة (مثل EUR/USD وGBP/USD وXAU/USD)',
          'فهم الرافعة المالية الفعلية Effective Leverage مقارنة بالرافعة الاسمية للحساب',
          'مخاطر الحفاظ على مراكز برافعة مالية عالية عبر عطلة نهاية الأسبوع',
          'حدود التعرض القطاعي والعملاتي للوقاية من صدمة خبر واحد مفاجئ',
          'آليات التحوط الداخلي مقابل الإغلاق النظيف للمركز عند تغير الرؤية',
          'تأثير الرفع المالي المفرط على تسريع الوصول إلى نقطة الخسارة الكلية Risk of Ruin',
          'اختبارات الضغط Stress Testing لتقدير صمود المحفظة أمام فجوة سعرية بنسبة 5%',
          'فصل رأس المال الاحتياطي خارج حساب التداول عالي التقلب',
          'بناء وثيقة قواعد مخاطرة مكتوبة وملزمة قبل بدء أي جلسة أسبوعية',
        ],
      },
    ],
  },
  {
    id: 'trading-psychology',
    order: 10,
    slug: 'trading-psychology',
    nameAr: 'علم نفس المتداول',
    nameEn: 'Trading Psychology',
    descriptionAr: 'التحيزات المعرفية، الخوف والطمع، التداول الانتقامي، FOMO، بناء الانضباط الروتيني، وسجل التداول.',
    descriptionEn: 'Cognitive behavioral frameworks for market discipline, cognitive biases, FOMO control, tilt prevention, and trading journals.',
    relatedLivePaths: [
      { labelAr: 'تحليل الشارت بالذكاء الاصطناعي', path: '/chart-analyst' },
      { labelAr: 'لوحة متابعة الأداء', path: '/dashboard' },
    ],
    defaultVisualArchetype: 'trader_psychology_discipline',
    subCategories: [
      {
        id: 'tp-cognitive-biases',
        categoryId: 'trading-psychology',
        slug: 'cognitive-biases',
        nameAr: 'التحيزات النفسية والمعرفية في الأسواق',
        nameEn: 'Cognitive Biases in Trading',
        descriptionAr: 'تأثير التوافر، الانحياز التأكيدي، النفور من الخسارة، والتفسير بعد الحدث.',
        visualArchetype: 'trader_psychology_discipline',
        focusAngles: [
          'نظرية الاحتمال ونفور المتداول من الخسارة Loss Aversion في بيع الرابح وإبقاء الخاسر',
          'الانحياز التأكيدي Confirmation Bias والبحث الانتقائي عن آراء تدعم صفقتك فقط',
          'انحياز الحداثة Recency Bias وتأثير آخر صفقتين على قرارك التالي غير الموضوعي',
          'مغالطة المقامر Gambler Fallacy عند توقع انعكاس السوق لمجرد صعوده المتواصل',
          'تأثير الثقة المفرطة Overconfidence بعد سلسلة نجاحات قصيرة ومخاطر رفع اللوت',
          'انحياز الإرساء Anchoring والتمسك بسعر تاريخي قديم رغم تغير المعطيات',
          'تأثير القطيع Herd Mentality وكيف يخلق ذروات الشراء والبيع العاطفي',
          'انحياز النجاة Survivorship Bias في تقييم قصص النجاح والتجاهل الصامت للخسائر',
          'ظاهرة إسناد الفوز للمهارة وإسناد الخسارة للحظ أو لصناع السوق',
          'مفارقة التنوع الزائف والقفز المستمر بين استراتيجيات السوق',
        ],
      },
      {
        id: 'tp-emotional-traps',
        categoryId: 'trading-psychology',
        slug: 'fomo-revenge-overtrading',
        nameAr: 'الفومو والتداول الانتقامي والإفراط',
        nameEn: 'FOMO, Revenge & Overtrading',
        descriptionAr: 'آليات الخروج من دوامة المطاردة السعرية، التداول الانتقامي، والإفراط التحليلي.',
        visualArchetype: 'trader_psychology_discipline',
        focusAngles: [
          'تشريح خوف تفويت الفرصة FOMO وكيف يدفعك للشراء عند القمم الممددة',
          'التداول الانتقامي Revenge Trading بعد وقف الخسارة وآلية إيقافه بفاصل زمني إلزامي',
          'ظاهرة الإفراط في التداول Overtrading الناتجة عن الملل والحاجة المستمرة للإثارة',
          'شلل التحليل Analysis Paralysis عندما تعطل كثرة المؤشرات القدرة على الحسم',
          'السيطرة على نشوة الربح الكبيرة التي غالباً ما تسبق أكبر التراجعات',
          'كيف تحول الصبر إلى مهارة احترافية من خلال تقبل الفرص الفائتة Missed Trades',
          'فك الارتباط بين تقدير الذات الشخصي ونتيجة صفقة فردية في السوق',
          'التعامل النفسي الصحي مع سلسلة الخسائر المتتالية دون تحطيم الخطة',
          'مفهوم عدم إقحام أموال المعيشة الضرورية وتأثير الضغط المالي على القرار',
          'تمارين عملية قبل الجلسة للتعرف المبكر على حالة الاستثارة والانفعال (Tilt)',
        ],
      },
      {
        id: 'tp-discipline-routine',
        categoryId: 'trading-psychology',
        slug: 'discipline-probability-mindset',
        nameAr: 'التفكير الاحتمالي وبناء الانضباط',
        nameEn: 'Probabilistic Thinking & Discipline',
        descriptionAr: 'تبني عقلية الاحتمالات الإحصائية والالتزام بالعملية Process over Outcome.',
        visualArchetype: 'trader_psychology_discipline',
        focusAngles: [
          'مبدأ التفكير الاحتمالي Probabilistic Mindset: كل صفقة منفردة عشوائية، الميزة تظهر عبر السلسلة',
          'التركيز على جودة التنفيذ Process مقابل التركيز القسري على النتيجة المالية الفورية',
          'الفرق بين الصفقة الجيدة التي انتهت بوقف خسارة والصفقة السيئة التي ربحت مصادفة',
          'تصميم روتين تحضيري يومي وروتيني أسبوعي لمراجعة الأسواق بهدوء',
          'إدارة الأوقات البيولوجية والتركيز الذهني وتجنب الشاشة عند الإرهاق',
          'قواعد التوقف الاختياري Cooling-Off Rule بعد خسارتين متتاليتين في نفس اليوم',
          'بناء الثقة الحقيقية من خلال الاختبار الخلفي والبيانات وليس من التحفيز العاطفي',
          'التحكم في متابعة الرسوم البيانية لحظة بلحظة بعد تثبيت الأوامر',
          'الفرق السلوكي بين المستثمر طويل الأجل والمتداول التكتيكي في معالجة الضجيج',
          'مفاتيح الاستمرارية لعدة سنوات في أسواق المال دون احتراق ذهني Burnout',
        ],
      },
      {
        id: 'tp-journaling-metrics',
        categoryId: 'trading-psychology',
        slug: 'trading-journal-audit',
        nameAr: 'سجل التداول ومراجعة الأخطاء السلوكية',
        nameEn: 'Journaling & Behavioral Audit',
        descriptionAr: 'توثيق الحالة الشعورية ونقاط الالتزام بالخطة واستخراج أنماط الخطأ المتكرر.',
        visualArchetype: 'trader_psychology_discipline',
        focusAngles: [
          'البنية المثالية لسجل التداول Trading Journal: الحقول الكمية والنوعية الواجب توثيقها',
          'تسجيل الحالة النفسية والعاطفية قبل الدخول وأثناء إدارة المركز وعند الخروج',
          'حساب نسبة التزامك بقواعد الخطة Rule Adherence Rate كمؤشر كفاءة أسبوعي',
          'تحليل لقطات الشارت قبل الصفقة وبعدها لاكتشاف فجوات الرؤية الفنية',
          'اكتشاف ساعات اليوم أو الأيام التي تشهد أعلى تكرار للأخطاء السلوكية لديك',
          'التمييز في السجل بين أخطاء التنفيذ التسرعي وأخطاء السوق الطبيعية',
          'خطوات إجراء جلسة المراجعة الأسبوعية الأسبوعية لتصحيح الانحراف',
          'إعداد بطاقة تقرير شهرية للأداء التعديلي والالتزام بإدارة المخاطر',
          'استخدام قوائم التحقق Pre-Trade Checklist لتقليص الصفقات الاندفاعية',
          'كيف تطور خطتك استناداً إلى بيانات 100 صفقة موثقة بدلاً من التغيير العشوائي',
        ],
      },
    ],
  },
  {
    id: 'trading-tools-platforms',
    order: 11,
    slug: 'trading-tools-platforms',
    nameAr: 'أدوات التداول والمنصات',
    nameEn: 'Trading Tools & Platforms',
    descriptionAr: 'أنواع الأوامر المتقدمة، حسابات المحاسبة والاختبار الخلفي، TradingView، والتداول الخوارزمي والأمان التقني.',
    descriptionEn: 'Practical knowledge on order types, TradingView charting workflows, MT4/MT5 architecture, backtesting rigor, and execution security.',
    relatedLivePaths: [
      { labelAr: 'حاسبات GoldPulse Live المجانية', path: '/tools' },
      { labelAr: 'تحليل الشارت التفاعلي', path: '/chart-analyst' },
    ],
    defaultVisualArchetype: 'trading_platform_order_types',
    subCategories: [
      {
        id: 'tt-order-types',
        categoryId: 'trading-tools-platforms',
        slug: 'order-types-execution',
        nameAr: 'أنواع الأوامر والتنفيذ السوقي',
        nameEn: 'Order Types & Execution Mechanics',
        descriptionAr: 'Market, Limit, Stop, Stop-Limit, OCO وكيفية اختيار الأمر المناسب لكل سياق.',
        visualArchetype: 'trading_platform_order_types',
        focusAngles: [
          'الفرق التنفيذي بين أمر السوق Market Order وأمر التحديد Limit Order',
          'أوامر الإيقاف المعلقة: Buy Stop وSell Stop لالتقاط الاختراقات المؤكدة',
          'الفرق الدقيق بين أمر Stop Order وأمر Stop-Limit من حيث ضمان التنفيذ مقابل السعر',
          'أوامر أحدها يلغي الآخر OCO (One-Cancels-the-Other) وأتمتة السيناريوهات المزدوجة',
          'صلاحية الأوامر الزمنية: GTC (صالح حتى الإلغاء) مقابل الأمر اليومي Day Order',
          'مفهوم التنفيذ الفوري Instant Execution مقابل التنفيذ السوقي Market Execution وإعادة التسعير',
          'تقييم جودة التنفيذ عبر قياس زمن الاستجابة Latency والانزلاق الموجب والسالب',
          'التفريق بين نموذج صانع السوق Market Maker ونموذج STP وECN',
          'فهم شروط السيولة الضحلة وكيف تحمي أوامر الحد سعرك من القفزات المفاجئة',
          'إدارة الأوامر المعلقة قبيل الأحداث الاقتصادية ذات التقلبات الحادة',
        ],
      },
      {
        id: 'tt-charting-platforms',
        categoryId: 'trading-tools-platforms',
        slug: 'charting-platforms-workflow',
        nameAr: 'منصات الرسم البياني والعمل التفاعلي',
        nameEn: 'Charting Platforms & Workflows',
        descriptionAr: 'العمل الاحترافي مع الرسوم البيانية، اللوغاريتمي مقابل الخطي، التنبيهات، وقوائم المراقبة.',
        visualArchetype: 'trading_platform_order_types',
        focusAngles: [
          'متى تستخدم المقياس اللوغاريتمي Logarithmic Scale مقارنة بالمقياس الخطي على الشارت',
          'قواعد بناء قوائم المراقبة Watchlists المنظمة وتصنيف الأصول حسب الترابط',
          'إعداد التنبيهات السعرية alerts الذكية لتحرير نفسك من التحديق المستمر بالشاشة',
          'أسس مقارنة أصلين أو مؤشرين على نفس الشارت لقراءة الأداء النسبي',
          'فارق توقيت الإغلاق اليومي للشموع (إغلاق نيويورك 5PM EST) وأثره على شكل الشمعة',
          'إدارة قوالب التخطيط النظيفة دون تشويش بصري يعيق رؤية السعر',
          'استخدام حسابات المحاكاة التجريبية Demo بواقعية تحاكي نفس رأس المال المخطط',
          'أهمية اختبار ميزات الحاسبات المدمجة لقيمة النقطة والهامش والمصنعية',
          'تأمين الوصول للمنصات وتجنب شبكات Wi-Fi العامة أثناء إدارة المحافظ',
          'معايير فحص استقرار تغذية الأسعار ومقارنة بيانات المزودين المعتمدين',
        ],
      },
      {
        id: 'tt-backtesting-eval',
        categoryId: 'trading-tools-platforms',
        slug: 'backtesting-validation',
        nameAr: 'الاختبار التاريخي Backtesting وتقييم الأداء',
        nameEn: 'Backtesting & Validation Rigor',
        descriptionAr: 'كيف تختبر فكرة تعليمياً على بيانات تاريخية مع تجنب الأخطاء الإحصائية الشائعة.',
        visualArchetype: 'candlestick_price_action',
        focusAngles: [
          'مفهوم الاختبار الخلفي Backtesting اليدوي والآلي ومتطلبات حجم العينة الكافي',
          'خطأ التحيز الاستشرافي Look-Ahead Bias عند استخدام مؤشرات تعيد رسم نفسها',
          'أهمية تقسيم البيانات بين عينة التدريب In-Sample وعينة الاختبار Out-of-Sample',
          'تضمين العمولات والسبريد والانزلاق التقديري داخل نتائج الاختبار الخلفي',
          'الانتقال التدريجي من الاختبار التاريخي إلى الاختبار المباشر الآجل Forward Testing',
          'تقييم متانة الاستراتيجية عبر شروط سوقية مختلفة (صاعدة وهابطة وعرضية)',
          'الحساب الصحيح لنسبة النجاح ومعدل العائد والمخاطر وتجنب تضخيم النتائج',
          'تأثير فجوات البيانات التاريخية وجودة بيانات الدقيقة M1 على دقة الاختبار',
          'تجنب الإفراط في التحسين Parameter Overfitting عبر اختيار معاملات ثابتة ومبسطة',
          'قراءة منحنى حقوق الملكية Equity Curve والبحث عن النعومة واستقرار النمو',
        ],
      },
      {
        id: 'tt-automation-infra',
        categoryId: 'trading-tools-platforms',
        slug: 'algorithmic-infra-security',
        nameAr: 'الأتمتة والربط البرمجي والأمان',
        nameEn: 'Automation, APIs & Infra Security',
        descriptionAr: 'مفاهيم مفاتيح API ذات الصلاحية المقيدة، خوادم VPS، ومخاطر الأنظمة الآلية غير المراقبة.',
        visualArchetype: 'trading_platform_order_types',
        focusAngles: [
          'إدارة صلاحيات مفاتيح API بأمان: مبدأ تعطيل السحب Withdrawal Whitelisting',
          'متى يحتاج المتداول الخوارزمي إلى خادم افتراضي VPS وما متطلبات زمن الاستجابة',
          'مخاطر الأنظمة الآلية السوداء (Black-Box Bots) والوعود التسويقية المضللة',
          'مفهوم مفاتيح الإيقاف الطارئ Circuit Breaker / Kill Switch في التداول الآلي',
          'التعامل مع انقطاع تغذية البيانات أو أخطاء الحد الأقصى للطلبات Rate Limits',
          'الفرق بين إشارات التنبيه الإشرافية وبين التنفيذ الآلي غير المشروط',
          'أسس التحقق من مصادر البيانات اللحظية وعقود البيانات الموثوقة',
          'حفظ سجلات التنفيذ Audit Logs لمراجعة أي سلوك غير متوقع في المنصة',
          'حماية الأجهزة من برامج التصيد وتطبيقات الإضافات غير الموثوقة في المتصفح',
          'أفضل الممارسات لاستخدام التشفير والنسخ الاحتياطي للإعدادات المالية',
        ],
      },
    ],
  },
  {
    id: 'financial-terminology',
    order: 12,
    slug: 'financial-terminology',
    nameAr: 'المصطلحات المالية',
    nameEn: 'Financial Terminology & Glossary',
    descriptionAr: 'قاموس موسوعي معمق للمفاهيم النقدية والمحاسبية ومصطلحات البورصة والسيولة والمشتقات والتضخم.',
    descriptionEn: 'Deep-dive glossary reference breaking down essential financial, accounting, market microstructure, and macroeconomic terms.',
    relatedLivePaths: [
      { labelAr: 'التحليل الفني للذهب', path: '/technical-analysis' },
      { labelAr: 'المفكرة والمصطلحات', path: '/calendar' },
    ],
    defaultVisualArchetype: 'financial_glossary_card',
    subCategories: [
      {
        id: 'ft-market-terms',
        categoryId: 'financial-terminology',
        slug: 'market-liquidity-terms',
        nameAr: 'مصطلحات السوق والسيولة والتنفيذ',
        nameEn: 'Market & Liquidity Glossary',
        descriptionAr: 'السيولة، العمق، الفجوة السعرية، السوق الصاعدة والهابطة، التصحيح مقابل الانهيار.',
        visualArchetype: 'financial_glossary_card',
        focusAngles: [
          'مفهوم السيولة السوقية Market Liquidity وأثرها المباشر على كلفة الدخول والخروج',
          'الفرق المصطلحي بين التصحيح Correction (-10%) والسوق الهابطة Bear Market (-20%)',
          'تعريف السوق الصاعدة Bull Market ودوافع استمرار الاتجاهات الصاعدة تاريخياً',
          'فجوة العرض والطلب Bid-Ask Spread وعلاقتها بحجم التداول اليومي',
          'مصطلح عمق السوق Market Depth ولماذا تتغير جودة التنفيذ في الطلبات الكبيرة',
          'البيع على المكشوف Short Selling ومفهوم ضغط البيع على المكشوف Short Squeeze',
          'مفهوم التقلب Volatility مقارنة بالمخاطر الاتجاهية Directional Risk',
          'مفهوم القيمة العادلة Fair Value وانحراف السعر السوقي عنها',
          'المضاربة Speculation مقابل التحوط Hedging مقابل المراجحة Arbitrage',
          'معنى استسلام السوق Capitulation وظهوره في ختام الموجات البيعية',
        ],
      },
      {
        id: 'ft-banking-macro-terms',
        categoryId: 'financial-terminology',
        slug: 'banking-macro-terms',
        nameAr: 'مصطلحات البنوك والاقتصاد الكلي',
        nameEn: 'Banking & Macro Terminology',
        descriptionAr: 'نقطة الأساس، أسعار الفائدة المرجعية، السيولة، العجز الأولي، والتصنيف الائتماني.',
        visualArchetype: 'financial_glossary_card',
        focusAngles: [
          'ما هي نقطة الأساس Basis Point (bps) ولماذا تُستخدم في قياس قرارات الفائدة؟',
          'التصنيف الائتماني السيادي والشركاتي (AAA إلى Junk) ومنهجية وكالات التصنيف',
          'الفرق بين فائدة الإيداع وفائدة الإقراض وسعر الخصم لدى البنوك المركزية',
          'عجز الموازنة الأولي Primary Deficit مقابل العجز الكلي شامل خدمة الدين',
          'تعريف الاحتياطي النقدي الأجنبي وصافي الأصول الأجنبية لدى النظام المصرفي',
          'مفهوم الكتلة النقدية M1 وM2 وM3 وسرعة دوران النقود Velocity of Money',
          'مفهوم القيمة الحقيقية مقابل القيمة الاسمية في قراءة الأجور والأسعار والعوائد',
          'أذون الخزانة T-Bills مقابل سندات الخزانة طويلة الأجل من حيث الأجل والعائد',
          'عمليات السوق المفتوحة Open Market Operations واتفاقيات إعادة الشراء Repo',
          'تعريف ميزان السلع والخدمات وتأثير شروط التبادل التجاري Terms of Trade',
        ],
      },
      {
        id: 'ft-accounting-corp-terms',
        categoryId: 'financial-terminology',
        slug: 'accounting-corporate-terms',
        nameAr: 'المصطلحات المحاسبية والشركاتية',
        nameEn: 'Accounting & Corporate Glossary',
        descriptionAr: 'رأس المال السوقي، القيمة المؤسسية، الإطفاء والاستهلاك، ورأس المال العامل.',
        visualArchetype: 'financial_glossary_card',
        focusAngles: [
          'الفرق بين القيمة السوقية للشركة Market Cap والقيمة المؤسسية Enterprise Value',
          'الأرباح قبل الفوائد والضرائب والاستهلاك والإطفاء EBITDA وحدود الاعتماد عليها',
          'التمييز بين النفقات الرأسمالية CapEx والنفقات التشغيلية OpEx في التقييم المالي',
          'الاستهلاك المحاسبي Depreciation للأصول الملموسة مقابل الإطفاء Amortization',
          'تعريف السهم الحر Free Float وتأثيره في سهولة تداول الأسهم المدرجة',
          'صافي الدين Net Debt وأهميته في فهم الرفع المالي الفعلي للشركات',
          'المخصصات المالية Provisions والاحتياطيات وتأثيرهما على صافي الربح المعلن',
          'مفهوم تخفيف الأسهم Dilution عند إصدار أسهم جديدة أو سندات قابلة للتحويل',
          'هامش الربح الإجمالي Gross Margin مقارنة بالهامش التشغيلي Operating Margin',
          'العائد على الأصول ROA مقارنة بالعائد على حقوق المساهمين ROE',
        ],
      },
      {
        id: 'ft-derivatives-metals-terms',
        categoryId: 'financial-terminology',
        slug: 'derivatives-metals-terms',
        nameAr: 'مصطلحات المشتقات والمعادن الثمينة',
        nameEn: 'Derivatives & Metals Glossary',
        descriptionAr: 'السعر الفوري Spot، العقود الآجلة، الكونتانجو، الباكورديشن، والعيارية.',
        visualArchetype: 'financial_glossary_card',
        focusAngles: [
          'الفرق بين السعر الفوري Spot Price والعقود الآجلة Futures والعقود الآجلة الفردية Forwards',
          'حالة الكونتانجو Contango مقارنة بالباكورديشن Backwardation في أسواق السلع',
          'تعريف عقود الخيارات: خيار الشراء Call وخيار البيع Put وعلاوة الخيار Premium',
          'عوامل اليونانيات الأساسية في تسعير الخيارات: Delta وTheta وتآكل الزمن',
          'مصطلح الأونصة التروي Troy Ounce مقابل الأونصة العادية (Avoirdupois)',
          'تعريف السبريد الفوري والـ Premium / Discount على السبائك فوق السعر العالمي',
          'معيار London Good Delivery لسبائك الذهب 400 أونصة في الخزائن المؤسسية',
          'مصطلح الملاءة المادية Unallocated Gold مقابل الذهب المخصص بالكامل Allocated',
          'مفهوم تسوية العقود نقدياً Cash Settlement مقابل التسليم الفعلي Physical Delivery',
          'تاريخ انتهاء العقد الآجل Expiration والانتقال لعقد الشهر التالي Rollover',
        ],
      },
    ],
  },
  {
    id: 'beginner-advanced-guides',
    order: 13,
    slug: 'beginner-advanced-guides',
    nameAr: 'أدلة المبتدئين والمتقدمين',
    nameEn: 'Beginner & Advanced Guides',
    descriptionAr: 'مسارات تعليمية متدرجة من الصفر حتى مستويات التحليل الكلي والمؤسسي، وكيفية تفادي الأخطاء والأوهام الشائعة.',
    descriptionEn: 'Structured learning roadmaps from beginner fundamentals to advanced institutional analysis, risk control, and scam avoidance.',
    relatedLivePaths: [
      { labelAr: 'مجتمع نبض الذهب مباشر', path: '/community' },
      { labelAr: 'الدليل التفاعلي للمستخدم', path: '/faq' },
    ],
    defaultVisualArchetype: 'beginner_roadmap_steps',
    subCategories: [
      {
        id: 'ba-first-steps',
        categoryId: 'beginner-advanced-guides',
        slug: 'first-steps-literacy',
        nameAr: 'خطوات المبتدئ من الصفر في القراءة المالية',
        nameEn: 'Beginner Financial Literacy',
        descriptionAr: 'مفاهيم الميزانية الشخصية، الفرق بين الادخار والاستثمار والمضاربة، وبداية القراءة.',
        visualArchetype: 'beginner_roadmap_steps',
        focusAngles: [
          'الفرق المفصلي بين الادخار النقدي والاستثمار طويل الأجل والتداول قصير الأجل',
          'ترتيب الأولويات المالية: سداد الديون عالية الكلفة وبناء صندوق الطوارئ أولاً',
          'كيف تبدأ قراءة شارت الذهب أو العملات بدون تشوش أو عشوائية للمبتدئين',
          'اختيار الأفق الزمني المناسب لنمط حياتك وعملك قبل تعلم أي أداة تحليلية',
          'كيف تتعرف على الجهات الرقابية الموثوقة وتفحص التراخيص المالية الصحيحة',
          'قواعد التمييز بين التعليم المالي الموضوعي وبين التسويق المبالغ فيه للثراء السريع',
          'بناء خطة تعلم متدرجة في 90 يوماً تعتمد على الفهم النظري والاختبار الآمن',
          'الأخطاء السبعة الأكثر تكراراً لدى المبتدئين في الأسواق المالية خلال السنة الأولى',
          'فهم الرسوم الخفية: عمولات التحويل، الفروقات السعرية، والمصنعية',
          'متى يكون الانتظار خارج السوق هو القرار الأنضج مالياً؟',
        ],
      },
      {
        id: 'ba-gold-saving-guides',
        categoryId: 'beginner-advanced-guides',
        slug: 'practical-gold-silver-guides',
        nameAr: 'أدلة الادخار العملي بالذهب والفضة',
        nameEn: 'Practical Precious Metals Guides',
        descriptionAr: 'خطوات شراء وفحص وبيع السبائك والجنيهات وحساب التكلفة الإجمالية بوضوح.',
        visualArchetype: 'gold_karat_scale',
        focusAngles: [
          'الدليل الشامل لشراء أول سبيكة ذهبية: الفاتورة، الدمغة، التغليف، وإعادة البيع',
          'مقارنة التكلفة الإجمالية بين شراء الجنيه الذهب والسبيكة والذهب الكسر المستعمل',
          'أخطاء شائعة تخسرك جزءاً من قيمة الذهب عند إعادة البيع في الصاغة',
          'الفرق بين الادخار قصير الأجل بالذهب (أقل من عام) والاحتفاظ طويل الأجل',
          'حساب ضريبة القيمة المضافة والدمغة والمصنعية في مقارنة العيارات المحلية',
          'إرشادات أمنية وعملية للتحقق من ملاءمة البائع وحفظ المستندات الرسمية',
          'كيف تستفيد من دورات الهبوط التصحيحي للتجميع التدريجي بدل القلق اليومي',
          'أين توضع الفضة ضمن خطة التنويع بجانب الذهب: قواعد الكمية والحفظ',
          'حساب زكاة الذهب المدخر وحلي الزينة وفق الضوابط المحاسبية الواضحة',
          'أسئلة يجب طرحها قبل دفع أي مقابل عند شراء السبائك المصنعة محلياً',
        ],
      },
      {
        id: 'ba-intermediate-frameworks',
        categoryId: 'beginner-advanced-guides',
        slug: 'intermediate-systematic-frameworks',
        nameAr: 'بناء منهجية التحليل المنهجي للمتوسطين',
        nameEn: 'Intermediate Analytical Frameworks',
        descriptionAr: 'دمج التحليل الأساسي بالفني، بناء قواعد القرار، وتطوير سيناريوهات بديلة.',
        visualArchetype: 'advanced_hedging_framework',
        focusAngles: [
          'كيف تدمج القراءة الكلية (أساسياً) مع مناطق الدخول السعرية (فنياً) في نظام متكامل',
          'تطبيق قاعدة السيناريوهين (إذا تحرك السعر نحو أ مقابل ب) بدل التنبؤ الأحادي',
          'توحيد الإطار الزمني المرجعي ومعالجة تعارض الإشارات بين الساعي واليومي',
          'اختيار 3 إلى 5 أصول مترابطة ومفهومة بدلاً من ملاحقة عشرات الأسواق',
          'مراقبة ترابط الأسواق المتقاطعة Intermarket Analysis (السندات والدولار والذهب)',
          'إدارة الانتقال المنضبط من الحساب التجريبي إلى رأس مال أولي محدود المخاطرة',
          'تقنيات مراجعة الأداء الفصلية واكتشاف تآكل ميزة الاستراتيجية مع تغير النظام السوقي',
          'معايير تقييم خدمات التحليل والأخبار من حيث الشفافية والمنهجية المعلنة',
          'فهم سيكولوجية المراحل المتوسطة وتفادي الغرور بعد أول عام مستقر',
          'استخدام جداول الحساسية لتوقع تأثير تغير الفائدة أو الصرف على تقييم المحفظة',
        ],
      },
      {
        id: 'ba-advanced-institutional',
        categoryId: 'beginner-advanced-guides',
        slug: 'advanced-institutional-concepts',
        nameAr: 'أدلة التحليل المؤسسي المتقدم',
        nameEn: 'Advanced Institutional Frameworks',
        descriptionAr: 'توزيع المخاطر Factor Investing، مراقبة السيولة النظامية، وإدارة التحوط المتقدم.',
        visualArchetype: 'advanced_hedging_framework',
        focusAngles: [
          'نموذج تسعير العوامل Factor Investing: القيمة، الزخم، الجودة، وانخفاض التقلب',
          'مفهوم تكافؤ المخاطر Risk Parity مقارنة بتقليدية 60/40 في بناء المحافظ المؤسسية',
          'تحليل منحنى التقلب الضمني Volatility Smile/Skew وقراءة تسعير الحماية بالخيارات',
          'قراءة تقارير التزامات المتداولين COT Report لفهم تمركز المؤسسات والصناديق',
          'مفهوم سيولة البنوك المركزية الصافية Net Liquidity وتأثير حساب الخزانة TGA',
          'إدارة مخاطر الذيل المتطرفة Tail-Risk Hedging وتكلفتها التأمينية الدورية',
          'التحليل الكمي للاستقرار الإحصائي ومعامل الاستمرارية في سلاسل الأسعار',
          'استراتيجيات الحوكمة الصارمة في صناديق التحوط وإيقاف التشغيل التلقائي عند التراجع',
          'بناء اختبارات مونت كارلو Monte Carlo لتقدير توزيع المسارات المحتملة للاستراتيجية',
          'العلاقة بين أسواق الائتمان المؤسسي Corporate Credit Spreads وتنبؤ التوترات المالية',
        ],
      },
    ],
  },
  {
    id: 'egypt-arab-global-markets',
    order: 14,
    slug: 'egypt-arab-global-markets',
    nameAr: 'السوق المصري والأسواق العربية والعالمية',
    nameEn: 'Egypt, Arab & Global Markets',
    descriptionAr: 'خصوصية تسعير الذهب والصرف في مصر، البورصة المصرية، أسواق الخليج (السعودية والإمارات والكويت)، والمراكز العالمية.',
    descriptionEn: 'Regional institutional guides explaining pricing mechanics in Egypt, Saudi Arabia, UAE, Kuwait, Jordan, and major global financial hubs.',
    relatedLivePaths: [
      { labelAr: 'أسعار الذهب في مصر', path: '/gold-prices/egypt' },
      { labelAr: 'أسعار الذهب في السعودية', path: '/gold-prices/saudi-arabia' },
      { labelAr: 'أسعار الذهب في الإمارات', path: '/gold-prices/uae' },
    ],
    defaultVisualArchetype: 'egypt_gold_fx_transmission',
    subCategories: [
      {
        id: 'eg-gold-fx-mechanics',
        categoryId: 'egypt-arab-global-markets',
        slug: 'egypt-gold-and-fx',
        nameAr: 'آليات تسعير الذهب والصرف في السوق المصري',
        nameEn: 'Egypt Gold & FX Pricing',
        descriptionAr: 'العوامل المؤثرة في تسعير الصاغة المصرية، أذون الخزانة، والشهادات البنكية كأدوات مقارنة.',
        visualArchetype: 'egypt_gold_fx_transmission',
        focusAngles: [
          'العوامل الثلاثة التي تحكم سعر جرام الذهب في مصر: الأونصة والصرف والعرض المحلي',
          'مفهوم دولار الصاغة في التسعير المحلي ولماذا يتغير هامش التحوط عن الصرف الرسمي',
          'الفرق الإجرائي والتكلفي بين عيار 21 المفضل محلياً وعيار 24 للسبائك في مصر',
          'قواعد الدمغ والموازين الرسمية في مصر وفحص الفاتورة الضريبية السليمة',
          'مقارنة تعليمية بين العائد الاسمي للشهادات البنكية وأذون الخزانة وبين التحوط بالذهب',
          'تأثير فوائض النقد الأجنبي وتحويلات المصريين بالخارج على استقرار تسعير الصاغة',
          'دور مبادرات استيراد الذهب المعفى من الجمارك أو مواسم الزفاف في فجوة العرض',
          'فهم أذون الخزانة المصرية وطريقة حساب صافي العائد بعد الضريبة المقررة',
          'لماذا يرتفع الفرق بين سعر البيع والشراء في الصاغة أثناء فترات التقلب الحاد',
          'قراءة بيانات التضخم الأساسي والعام الصادرة عن البنك المركزي المصري والجهاز المركزي',
        ],
      },
      {
        id: 'eg-egx-investment',
        categoryId: 'egypt-arab-global-markets',
        slug: 'egyptian-exchange-egx',
        nameAr: 'البورصة المصرية وهيكل القطاعات المدرجة',
        nameEn: 'Egyptian Exchange (EGX) Ecosystem',
        descriptionAr: 'مؤشرات EGX30 وEGX70، صناديق الاستثمار، وبرامج الطروحات والتداول المحلي.',
        visualArchetype: 'egypt_gold_fx_transmission',
        focusAngles: [
          'الفرق الهيكلي بين مؤشر EGX30 (القيادي) ومؤشر EGX70 (متساوى الأوزان)',
          'صندوق الاستثمار في الذهب في السوق المصري وآلية تقييم الوثيقة والاسترداد',
          'كيف تتأثر قطاعات البورصة المصرية بتغيرات سعر الصرف والفائدة المحلية',
          'القطاعات الرئيسية في السوق المصري: البنوك، العقارات، البتروكيماويات، والمدفوعات',
          'إجراءات التداول بالهامش وتقسيم الجلسات وحدود الإيقاف السعري في البورصة المصرية',
          'إيداع الأوراق المالية لدى مصر للمقاصة وتحديث بيانات المستثمرين والأرباح',
          'تحليل جاذبية تقييمات الأسهم المصرية مقومة بالعملة المحلية مقابل العملة الأجنبية',
          'شروط الحوكمة والإفصاح وفق قواعد القيد بالبورصة المصرية والهيئة العامة للرقابة المالية',
          'فهم الأثر التمويلي لارتفاع أسعار الفائدة على شركات الاستدانة مقابل شركات السيولة',
          'صناديق النقد والسيولة اليومية في البنوك وشركات إدارة الأصول المصرية',
        ],
      },
      {
        id: 'arab-gulf-markets',
        categoryId: 'egypt-arab-global-markets',
        slug: 'gulf-arab-markets',
        nameAr: 'الأسواق الخليجية والعربية (السعودية والإمارات والكويت)',
        nameEn: 'GCC & Arab Markets Architecture',
        descriptionAr: 'ربط العملات الخليجية بالدولار، تسعير الذهب في الخليج، وسوق تداول وسوقي دبي وأبوظبي.',
        visualArchetype: 'gulf_regional_markets',
        focusAngles: [
          'آلية ربط العملات الخليجية (SAR وAED وQAR وBHD وOMR) بالدولار وتبعيتها للفيدرالي',
          'تسعير الذهب في السعودية (ضريبة القيمة المضافة للسبائك عيار 24 مقابل المشغولات)',
          'منظومة تجارة الذهب في دبي والإمارات: معايير DMCC وضريبة المعادن الاستثمارية',
          'الخصائص الاستثمارية لسوق الأسهم السعودي الرئيسي (تاسي TASI) والسوق الموازية (نمو)',
          'أسواق المال الإماراتية (سوق أبوظبي ADX وسوق دبي DFM) ووزن الصناديق السيادية',
          'تأثير الدينار الكويتي المربوط بسلة عملات موزونة مقارنة بالربط الأحادي بالدولار',
          'سوق الذهب والعملة في الأردن وتقييم الدينار الأردني المربوط بالدولار',
          'كيف تستفيد الأسواق الخليجية من فوائض الطاقة في تمويل مشاريع التنويع غير النفطي',
          'إمكانات ربط المستثمرين في الأسواق الخليجية وتطور معايير الحوكمة والسيولة الأجنبية',
          'قواعد التمويل المتوافق مع الضوابط الشرعية في أدوات الادخار والصكوك الخليجية',
        ],
      },
      {
        id: 'global-financial-hubs',
        categoryId: 'egypt-arab-global-markets',
        slug: 'global-financial-centers',
        nameAr: 'المراكز المالية العالمية الكبرى وترابط الأسواق',
        nameEn: 'Global Financial Centers & Linkages',
        descriptionAr: 'نيويورك، لندن، زيورخ، طوكيو، شنغهاي، ودورها في تكوين أسعار المعادن والعملات والأسهم.',
        visualArchetype: 'global_liquidity_hubs',
        focusAngles: [
          'لماذا تُعد لندن المركز العالمي الأول لتسوية الذهب الفعلي OTC بينما نيويورك للعقود الآجلة',
          'الدور التاريخي لمصافي سويسرا (زيورخ ولوغانو) في تنقية وصهر السبائك العالمية',
          'تنامي تأثير بورصة شنغهاي للذهب SGE في التسعير الفعلي والطلب الآسيوي',
          'ترابط بورصتي نيويورك (NYSE وNasdaq) مع مزاج المخاطرة العالمي خلال اليوم',
          'دور الأسواق الأوروبية (فرانكفورت ويورونكست) في تسعير اليورو والسندات الأوروبية',
          'أهمية منطقة التوقيت الأسيوية (طوكيو وسنغافورة وهونغ كونغ) في حركة المعادن الصباحية',
          'التسعير العالمي للطاقة (خام برنت وغرب تكساس) وأثره المتسلسل على تكاليف التعدين والتضخم',
          'نظام التسوية الدولي العابر للحدود (SWIFT والبدائل الناشئة) وكلفة التحويلات الدولية',
          'تأثير تدفقات الصناديق السيادية العالمية في موازنة السيولة طويلة الأجل',
          'كيف تتابع المؤشرات القيادية لأسواق العالم لتقييم مناخ التفاؤل أو التحوط اليومي',
        ],
      },
    ],
  },
] as const;

interface LensBlueprint {
  suffix: SearchLensSpec['suffix'];
  intent: EncyclopediaSearchIntent;
  difficulty: EncyclopediaDifficulty;
  titlePrefixAr: string;
  titlePrefixEn: string;
  keywordPrefixAr: string;
}

interface SearchLensSpec {
  suffix: string;
  intent: EncyclopediaSearchIntent;
  difficulty: EncyclopediaDifficulty;
  titlePrefixAr: string;
  titlePrefixEn: string;
  keywordPrefixAr: string;
}

const FOUR_LENSES: readonly SearchLensSpec[] = [
  {
    suffix: 'guide',
    intent: 'informational_definition',
    difficulty: 'beginner',
    titlePrefixAr: 'الدليل التأسيسي لفهم',
    titlePrefixEn: 'Foundational Guide to',
    keywordPrefixAr: 'شرح ومفهوم',
  },
  {
    suffix: 'howto',
    intent: 'how_to_guide',
    difficulty: 'intermediate',
    titlePrefixAr: 'المنهج العملي لتطبيق وقراءة',
    titlePrefixEn: 'Practical Framework for',
    keywordPrefixAr: 'طريقة قراءة وتطبيق',
  },
  {
    suffix: 'math',
    intent: 'practical_calculation',
    difficulty: 'intermediate',
    titlePrefixAr: 'المعادلات والأمثلة التطبيقية حول',
    titlePrefixEn: 'Quantitative Examples of',
    keywordPrefixAr: 'حساب وأمثلة',
  },
  {
    suffix: 'risks',
    intent: 'risk_mistakes',
    difficulty: 'advanced',
    titlePrefixAr: 'تحليل المخاطر والأخطاء الشائعة في',
    titlePrefixEn: 'Risks and Common Mistakes in',
    keywordPrefixAr: 'مخاطر وأخطاء',
  },
];

function slugifyAsciiId(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

const PUBLISHER_SOURCES_BY_CAT: Record<
  string,
  Array<{ title: string; publisher: string; url: string }>
> = {
  'precious-metals': [
    { title: 'Gold Market Structure & Demand Research', publisher: 'World Gold Council', url: 'https://www.gold.org/' },
    { title: 'Precious Metals Good Delivery Rules & Fix', publisher: 'London Bullion Market Association (LBMA)', url: 'https://www.lbma.org.uk/' },
  ],
  'forex-currencies': [
    { title: 'Triennial Central Bank Survey of FX Markets', publisher: 'Bank for International Settlements (BIS)', url: 'https://www.bis.org/' },
    { title: 'Currency Composition & Exchange Regimes', publisher: 'International Monetary Fund (IMF)', url: 'https://www.imf.org/' },
  ],
  'technical-analysis': [
    { title: 'Technical Analysis & Market Microstructure Curriculum', publisher: 'CFA Institute', url: 'https://www.cfainstitute.org/' },
    { title: 'Market Education & Derivatives Structure', publisher: 'CME Group Education', url: 'https://www.cmegroup.com/education.html' },
  ],
  'fundamental-analysis': [
    { title: 'Financial Reporting Standards & Disclosures', publisher: 'IFRS Foundation', url: 'https://www.ifrs.org/' },
    { title: 'Monetary Policy Statements & Economic Releases', publisher: 'Board of Governors of the Federal Reserve', url: 'https://www.federalreserve.gov/' },
  ],
  'stocks-exchanges': [
    { title: 'Investor Education & Market Structure Bulletins', publisher: 'U.S. SEC Investor.gov', url: 'https://www.investor.gov/' },
    { title: 'Capital Market Research & Equity Governance', publisher: 'CFA Institute', url: 'https://www.cfainstitute.org/' },
  ],
  'investment-portfolios': [
    { title: 'Asset Allocation & Diversification Guides', publisher: 'U.S. SEC Investor.gov', url: 'https://www.investor.gov/' },
    { title: 'Portfolio Management & Risk-Adjusted Standards', publisher: 'CFA Institute', url: 'https://www.cfainstitute.org/' },
  ],
  'crypto-blockchain': [
    { title: 'Bitcoin Protocol Whitepaper & Documentation', publisher: 'Bitcoin Project', url: 'https://bitcoin.org/' },
    { title: 'Ethereum Architecture & Security Documentation', publisher: 'Ethereum Foundation', url: 'https://ethereum.org/' },
  ],
  'macroeconomics-inflation-rates': [
    { title: 'World Economic Outlook & Inflation Frameworks', publisher: 'International Monetary Fund (IMF)', url: 'https://www.imf.org/' },
    { title: 'Annual Economic Report & Central Banking', publisher: 'Bank for International Settlements (BIS)', url: 'https://www.bis.org/' },
  ],
  'risk-money-management': [
    { title: 'Margin, Risk Disclosure & Derivatives Education', publisher: 'U.S. CFTC', url: 'https://www.cftc.gov/' },
    { title: 'Risk Management & Quantitative Discipline', publisher: 'FINRA Investor Education', url: 'https://www.finra.org/' },
  ],
  'trading-psychology': [
    { title: 'Behavioral Finance & Decision Biases Research', publisher: 'CFA Institute', url: 'https://www.cfainstitute.org/' },
    { title: 'Investor Psychology & Financial Warnings', publisher: 'FINRA Investor Education', url: 'https://www.finra.org/' },
  ],
  'trading-tools-platforms': [
    { title: 'Order Types & Execution Quality Standards', publisher: 'U.S. SEC Investor.gov', url: 'https://www.investor.gov/' },
    { title: 'Electronic Order Book & Futures Tools', publisher: 'CME Group Education', url: 'https://www.cmegroup.com/education.html' },
  ],
  'financial-terminology': [
    { title: 'Glossary of Statistical & Monetary Concepts', publisher: 'International Monetary Fund (IMF)', url: 'https://www.imf.org/' },
    { title: 'Financial Terms & Accounting Framework', publisher: 'IFRS Foundation', url: 'https://www.ifrs.org/' },
  ],
  'beginner-advanced-guides': [
    { title: 'Introduction to Saving and Investing', publisher: 'U.S. SEC Investor.gov', url: 'https://www.investor.gov/' },
    { title: 'Gold Ownership & Purity Guidance', publisher: 'World Gold Council', url: 'https://www.gold.org/' },
  ],
  'egypt-arab-global-markets': [
    { title: 'Monetary Policy & Macroeconomic Statistics', publisher: 'Central Bank of Egypt (CBE)', url: 'https://www.cbe.org.eg/' },
    { title: 'Monetary & Banking Stability Reports', publisher: 'Saudi Central Bank (SAMA)', url: 'https://www.sama.gov.sa/' },
  ],
};

function generateSeededTopics2240(): EncyclopediaTopicIdea[] {
  const topics: EncyclopediaTopicIdea[] = [];
  let globalIdx = 0;

  for (const cat of ENCYCLOPEDIA_CATEGORIES_14) {
    let catArticleCounter = 0;
    for (let sIdx = 0; sIdx < cat.subCategories.length; sIdx++) {
      const sub = cat.subCategories[sIdx];
      for (let aIdx = 0; aIdx < sub.focusAngles.length; aIdx++) {
        const angle = sub.focusAngles[aIdx];
        for (let lIdx = 0; lIdx < FOUR_LENSES.length; lIdx++) {
          const lens = FOUR_LENSES[lIdx];
          globalIdx++;
          catArticleCounter++;

          const id = `enc_top_c${String(cat.order).padStart(2, '0')}_${String(catArticleCounter).padStart(3, '0')}`;
          const cleanSubSlug = slugifyAsciiId(sub.slug);
          const slug = `${cat.slug}-${cleanSubSlug}-${aIdx + 1}-${lens.suffix}`;
          const titleAr = `${lens.titlePrefixAr}: ${angle}`;
          const titleEn = `${lens.titlePrefixEn} ${sub.nameEn} (${aIdx + 1})`;
          const focusKeywordAr = `${lens.keywordPrefixAr} ${angle}`.slice(0, 90);
          const secondaryKeywords = [
            cat.nameAr,
            sub.nameAr,
            `${lens.keywordPrefixAr} ${sub.nameAr}`,
            'موسوعة نبض الذهب مباشر المالية',
          ];

          // Assign Wave 1 to distinct (subCategory, focusAngle) concepts first with rotating intent lenses
          const catWave1Cap = cat.order <= 4 ? 15 : 14; // 4*15 + 10*14 = 200 exact
          const primaryLens = (aIdx + sIdx + cat.order - 1) % 4;
          const lensPass = (lIdx - primaryLens + 4) % 4; // 0 = first pass over all 40 distinct angles
          const orderInCat = lensPass * 40 + aIdx * 4 + sIdx; // 0..159
          let wave: 1 | 2 | 3 | 4 | 5 = 5;
          if (orderInCat < catWave1Cap) wave = 1;
          else if (orderInCat < 35) wave = 2;
          else if (orderInCat < 53) wave = 3;
          else if (orderInCat < 72) wave = 4;
          else wave = 5;

          const requiresMutableFactsReview =
            cat.id === 'egypt-arab-global-markets' ||
            cat.id === 'precious-metals' ||
            cat.id === 'macroeconomics-inflation-rates' ||
            sub.id.includes('tax') ||
            sub.id.includes('policy');

          topics.push({
            id,
            categoryId: cat.id,
            subCategoryId: sub.id,
            slug,
            titleAr,
            titleEn,
            focusKeywordAr,
            secondaryKeywords,
            searchIntent: lens.intent,
            difficultyLevel: lens.difficulty,
            visualArchetype: sub.visualArchetype || cat.defaultVisualArchetype,
            targetWordCountMin: 850,
            targetWordCountMax: 1400,
            requiresMutableFactsReview,
            priorityWave: wave,
            suggestedSources: PUBLISHER_SOURCES_BY_CAT[cat.id] || PUBLISHER_SOURCES_BY_CAT['precious-metals'],
            status: 'Idea',
            articleId: null,
          });
        }
      }
    }
  }

  return topics;
}

const TRANSACTIONAL_CANNIBALIZATION_PHRASES = [
  'سعر الذهب اليوم بكام',
  'اسعار الذهب اليوم الان',
  'سعر الدولار اليوم في السوق السوداء',
  'توقعات سعر الذهب غدا لحظه بلحظه',
  'اشتر الان',
  'بيع الان',
];

function loadProtectedKeywordsList(): string[] {
  const protectedList = [...TRANSACTIONAL_CANNIBALIZATION_PHRASES];
  try {
    if (fs.existsSync(SEO_KEYWORD_DB_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(SEO_KEYWORD_DB_PATH, 'utf-8'));
      const kws = Array.isArray(parsed?.keywords) ? parsed.keywords : [];
      for (const k of kws) {
        if (k?.keyword) protectedList.push(String(k.keyword).trim());
      }
    }
  } catch {
    // Ignore optional read error
  }
  return protectedList;
}

export function normalizeArabicSeoTerm(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectTopicCannibalization(
  candidate: {
    id?: string;
    slug: string;
    titleAr: string;
    focusKeywordAr: string;
  },
  existingArticles: EncyclopediaArticle[],
  siblingTopics: EncyclopediaTopicIdea[] = []
): {
  passed: boolean;
  maxSimilarityScore: number;
  conflictingSlug: string | null;
  conflictingKeyword: string | null;
  reasonAr: string | null;
} {
  const normFocus = normalizeArabicSeoTerm(candidate.focusKeywordAr);
  const normTitle = normalizeArabicSeoTerm(candidate.titleAr);

  // 1. Protect live transactional & existing academy keywords from cannibalization
  const protectedPhrases = loadProtectedKeywordsList();
  for (const phrase of protectedPhrases) {
    const normP = normalizeArabicSeoTerm(phrase);
    if (!normP) continue;
    if (normFocus === normP || normTitle === normP) {
      return {
        passed: false,
        maxSimilarityScore: 1,
        conflictingSlug: null,
        conflictingKeyword: phrase,
        reasonAr: `تطابق كلمة مفتاحية مع صفحة قائمة/تجارية (${phrase}) لتفادي Keyword Cannibalization.`,
      };
    }
  }

  // 2. Check existing Encyclopedia articles (slug, exact focus keyword, and 3-gram title overlap)
  let maxSim = 0;
  let conflictingSlug: string | null = null;
  let conflictingKeyword: string | null = null;

  for (const art of existingArticles) {
    if (art.topicId === candidate.id || art.slug === candidate.slug) {
      if (art.topicId !== candidate.id) {
        return {
          passed: false,
          maxSimilarityScore: 1,
          conflictingSlug: art.slug,
          conflictingKeyword: art.focusKeyword,
          reasonAr: `الرابط الدائم (${candidate.slug}) مستخدم بالفعل في الموسوعة.`,
        };
      }
      continue;
    }
    const artFocus = normalizeArabicSeoTerm(art.focusKeyword);
    if (artFocus && artFocus === normFocus) {
      return {
        passed: false,
        maxSimilarityScore: 1,
        conflictingSlug: art.slug,
        conflictingKeyword: art.focusKeyword,
        reasonAr: `الكلمة المفتاحية الرئيسية (${art.focusKeyword}) مستهدفة بالفعل في مقال (${art.slug}).`,
      };
    }
    const sim = computeJaccard3Gram(normTitle, normalizeArabicSeoTerm(art.title));
    if (sim > maxSim) {
      maxSim = sim;
      if (sim >= 0.72) {
        conflictingSlug = art.slug;
        conflictingKeyword = art.title;
      }
    }
  }

  // 3. Check sibling topics if exact title/focus collides
  for (const sib of siblingTopics) {
    if (sib.id === candidate.id) continue;
    if (normalizeArabicSeoTerm(sib.titleAr) === normTitle || normalizeArabicSeoTerm(sib.focusKeywordAr) === normFocus) {
      return {
        passed: false,
        maxSimilarityScore: 1,
        conflictingSlug: sib.slug,
        conflictingKeyword: sib.focusKeywordAr,
        reasonAr: `الموضوع مكرر مع فكرة أخرى في قاعدة المواضيع (${sib.id}).`,
      };
    }
  }

  if (maxSim >= 0.72) {
    return {
      passed: false,
      maxSimilarityScore: Number(maxSim.toFixed(3)),
      conflictingSlug,
      conflictingKeyword,
      reasonAr: `تشابه عنوان مرتفع (${Math.round(maxSim * 100)}%) مع المقال (${conflictingSlug}).`,
    };
  }

  return {
    passed: true,
    maxSimilarityScore: Number(maxSim.toFixed(3)),
    conflictingSlug: null,
    conflictingKeyword: null,
    reasonAr: null,
  };
}

export function buildContentPlan1000(topics: EncyclopediaTopicIdea[]): EncyclopediaContentPlan1000 {
  // Distribute 1,000 across 5 waves (Wave 1 = 200 pilot, Waves 2-5 = 200 each) across all 14 categories
  const waveDefinitions: Array<{ wave: 1 | 2 | 3 | 4 | 5; nameAr: string; status: 'active_pilot' | 'planned' }> = [
    { wave: 1, nameAr: 'الدفعة التجريبية الأولى — تقييم الجودة والصور والموارد (200 مقال)', status: 'active_pilot' },
    { wave: 2, nameAr: 'الدفعة الثانية — تعميق المفاهيم العملية والمعادلات (200 مقال)', status: 'planned' },
    { wave: 3, nameAr: 'الدفعة الثالثة — تغطية التحليل الفني والأساسي والأسهم (200 مقال)', status: 'planned' },
    { wave: 4, nameAr: 'الدفعة الرابعة — الاقتصاد الكلي والمخاطر والأسواق العربية (200 مقال)', status: 'planned' },
    { wave: 5, nameAr: 'الدفعة الخامسة — استكمال التغطية التخصصية المتقدمة (200 مقال)', status: 'planned' },
  ];

  // Exact allocation summing to 1,000 across 14 categories:
  // Wave 1 = 200 (4 cats x 15 + 10 cats x 14 = 200)
  // Waves 2..5 = 200 each -> total per cat: 6 cats x 72 + 8 cats x 71 = 432 + 568 = 1000!
  const categoryTotals: EncyclopediaContentPlan1000['categoryTotals'] = [];
  const wavePerCat: Record<number, Record<string, number>> = { 1: {}, 2: {}, 3: {}, 4: {}, 5: {} };

  for (const cat of ENCYCLOPEDIA_CATEGORIES_14) {
    const idx = cat.order - 1; // 0..13
    const w1 = idx < 4 ? 15 : 14;
    const w2 = idx >= 4 && idx < 8 ? 15 : 14;
    const w3 = idx >= 8 && idx < 12 ? 15 : 14;
    const w4 = idx === 12 || idx === 13 || idx === 0 || idx === 1 ? 15 : 14;
    const w5 = idx >= 2 && idx < 6 ? 15 : 14;
    // Wait let's make sure every single category sums cleanly to 71 or 72 AND each wave sums strictly to 200:
    wavePerCat[1][cat.id] = w1; // sum: 4*15 + 10*14 = 200
    wavePerCat[2][cat.id] = w2; // sum: 4*15 + 10*14 = 200
    wavePerCat[3][cat.id] = w3; // sum: 4*15 + 10*14 = 200
    wavePerCat[4][cat.id] = w4; // sum: 4*15 + 10*14 = 200
    wavePerCat[5][cat.id] = w5; // sum: 4*15 + 10*14 = 200

    const totalForCat = w1 + w2 + w3 + w4 + w5;
    categoryTotals.push({
      categoryId: cat.id,
      categoryNameAr: cat.nameAr,
      plannedTotal1000: totalForCat,
      pilotWave1Count: w1,
      availableTopicIdeasCount: topics.filter((t) => t.categoryId === cat.id).length,
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    totalPlannedArticles: 1000,
    pilotWaveTarget: 200,
    waves: waveDefinitions.map((wd) => ({
      wave: wd.wave,
      nameAr: wd.nameAr,
      targetCount: Object.values(wavePerCat[wd.wave]).reduce((s, n) => s + n, 0),
      status: wd.status,
      perCategoryCounts: wavePerCat[wd.wave],
    })),
    categoryTotals,
  };
}

let cachedTopics: EncyclopediaTopicIdea[] | null = null;

export function ensureTopicsAndPlanInitialized(): {
  topics: EncyclopediaTopicIdea[];
  plan: EncyclopediaContentPlan1000;
} {
  if (!cachedTopics) {
    if (fs.existsSync(TOPICS_STORE_PATH)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(TOPICS_STORE_PATH, 'utf-8'));
        if (Array.isArray(parsed) && parsed.length >= 2000) {
          cachedTopics = parsed;
        }
      } catch {
        cachedTopics = null;
      }
    }
    if (!cachedTopics) {
      cachedTopics = generateSeededTopics2240();
      safeWriteEncyclopediaJson(TOPICS_STORE_PATH, cachedTopics);
    }
  }

  let plan: EncyclopediaContentPlan1000;
  if (fs.existsSync(PLAN_1000_PATH)) {
    try {
      const parsedPlan = JSON.parse(fs.readFileSync(PLAN_1000_PATH, 'utf-8'));
      if (parsedPlan?.totalPlannedArticles === 1000) {
        plan = parsedPlan;
        return { topics: cachedTopics, plan };
      }
    } catch {
      // Regenerate plan below
    }
  }

  plan = buildContentPlan1000(cachedTopics);
  safeWriteEncyclopediaJson(PLAN_1000_PATH, plan);
  return { topics: cachedTopics, plan };
}

export function getAllTopics(): EncyclopediaTopicIdea[] {
  return ensureTopicsAndPlanInitialized().topics;
}

export function saveTopicsStore(topics: EncyclopediaTopicIdea[]): void {
  cachedTopics = topics;
  safeWriteEncyclopediaJson(TOPICS_STORE_PATH, topics);
}

export function getCategoryByIdOrSlug(idOrSlug: string): EncyclopediaCategory | undefined {
  const clean = String(idOrSlug || '').trim().toLowerCase();
  return ENCYCLOPEDIA_CATEGORIES_14.find(
    (c) => c.id.toLowerCase() === clean || c.slug.toLowerCase() === clean
  );
}

export function getSubCategoryByIdOrSlug(categoryId: string, subIdOrSlug: string) {
  const cat = getCategoryByIdOrSlug(categoryId);
  if (!cat) return undefined;
  const clean = String(subIdOrSlug || '').trim().toLowerCase();
  return cat.subCategories.find(
    (s) => s.id.toLowerCase() === clean || s.slug.toLowerCase() === clean
  );
}
