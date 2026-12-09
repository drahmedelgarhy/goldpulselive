import type { KnowledgeArticle, KnowledgeArticleSection } from './types';

function buildGoldChecklistSection(article: KnowledgeArticle, isAr: boolean): KnowledgeArticleSection {
  const linkHint = article.relatedLinks[0]
    ? isAr
      ? article.relatedLinks[0].labelAr
      : article.relatedLinks[0].labelEn
    : isAr
      ? 'مؤشر أسعار الذهب المباشر'
      : 'Live Gold Prices Hub';

  if (isAr) {
    return {
      h2: `منهجية التطبيق العملي وإدارة التكاليف في: ${article.titleAr}`,
      h3: 'قائمة تحقق قبل اتخاذ أي قرار بيع أو شراء',
      paragraphs: [
        `عند تطبيق مفاهيم «${article.titleAr}» على أرض الواقع، يبدأ القرار السليم دائماً بمقارنة السعر المرجعي الخام المشتق من أونصة الذهب الفورية XAU/USD مقسوماً على 31.1035 جراماً ومضروباً في سعر الصرف اللحظي مقابل العرض المقدم من التاجر أو المنصة.`,
        `الفصل الواضح بين قيمة المعدن الخالص وتكاليف المصنعية والدمغة والفارق السعري (Spread) يحمي المدخر من المفاجآت عند إعادة البيع ويساعده على قياس نقطة التعادل بدقة عبر أدوات ${linkHint}.`,
      ],
      bullets: [
        'قارن سعر الجرام الخام للعيار المطلوب داخل GoldPulse Live قبل إتمام الدفع أو التفاوض على المصنعية.',
        'احتفظ دائماً بفاتورة رسمية توضح الوزن بالجرام، العيار المختوم، وتاريخ الشراء لحفظ حقوقك عند التسييل.',
        'وزّع مشترياتك أو مبيعاتك على مراحل مدروسة بدلاً من توقيت السوق بالكامل في صفقة واحدة.',
      ],
    };
  }

  return {
    h2: `Practical Verification & Cost Discipline: ${article.titleEn}`,
    h3: 'Pre-Decision Execution Checklist for Gold Savers & Buyers',
    paragraphs: [
      `Applying the framework in "${article.titleEn}" begins by verifying true raw metal parity—dividing global XAU/USD spot by 31.1035 grams and multiplying by the live domestic exchange rate before assessing dealer workmanship charges.`,
      `Separating bullion spot value from fabrication premiums, bid-ask spreads, and hallmark taxes prevents hidden cost drag when liquidating later and anchors every decision inside ${linkHint}.`,
    ],
    bullets: [
      'Cross-check live 24K/21K/18K gram parity on GoldPulse Live immediately prior to locking a dealer quote.',
      'Retain an itemized receipt documenting net gram weight, official hallmark stamp, and sealed Assay card serial numbers.',
      'Phase allocations in planned tranches instead of attempting single-candle top or bottom timing.',
    ],
  };
}

function buildForexChecklistSection(article: KnowledgeArticle, isAr: boolean): KnowledgeArticleSection {
  const linkHint = article.relatedLinks[0]
    ? isAr
      ? article.relatedLinks[0].labelAr
      : article.relatedLinks[0].labelEn
    : isAr
      ? 'صفحة أسعار الفوركس المباشرة'
      : 'Live Forex Matrix';

  if (isAr) {
    return {
      h2: `تطبيق عملي وضوابط المخاطر في: ${article.titleAr}`,
      h3: 'دمج التحليل الفني والأساسي لحماية رأس المال',
      paragraphs: [
        `فهم قواعد «${article.titleAr}» لا يكتمل نظرياً ما لم يرتبط بقواعد واضحة لتحديد حجم الصفقة، احتساب قيمة النقطة (Pip Value)، ومراقبة اتساع السبريد وقت صدور البيانات الاقتصادية الكبرى مثل التضخم (CPI) وقرارات البنوك المركزية.`,
        `تتأثر أزواج العملات مثل EUR/USD وUSD/EGP بعوائد السندات وتوقعات الفائدة مباشرة، لذا يمنحك تتبع البيانات اللحظية في ${linkHint} رؤية متزنة بعيداً عن القرارات العاطفية أو الإفراط في الرافعة المالية.`,
      ],
      bullets: [
        'حدد حد المخاطرة الأقصى للصفقة مسبقاً (مثل 0.5% إلى 1.5% من رأس المال) قبل الدخول ولا تحرك وقف الخسارة عكس الاتجاه.',
        'تحقق من توقيت التقويم الاقتصادي وتداخل جلستي لندن ونيويورك قبل التداول لتفادي الانزلاق السعري المفاجئ.',
        'دوّن سبب كل صفقة ونسبة العائد إلى المخاطرة في سجل مراجعة دوري لتحسين الانضباط التنفيذي.',
      ],
    };
  }

  return {
    h2: `Execution Framework & Risk Controls: ${article.titleEn}`,
    h3: 'Combining Session Liquidity, Macro Catalysts & Position Sizing',
    paragraphs: [
      `Putting "${article.titleEn}" into practice requires tying every directional view to predefined position sizing, pip-value math, and awareness of bid-ask spread expansion during high-impact macro releases such as CPI and central bank rate decisions.`,
      `Tracking currency pairs like EUR/USD, GBP/USD, and USD/EGP on ${linkHint} alongside bond yield spreads helps separate sustainable fundamental repricing from short-lived headline spikes.`,
    ],
    bullets: [
      'Cap maximum loss per setup (typically 0.5%–1.5% of account equity) with an automated hard stop-loss before execution.',
      'Account for session liquidity shifts around Tokyo close, London open, and London–New York overlap before setting stops.',
      'Audit realized slippage, spread costs, and risk-reward ratios in a structured trade journal every week.',
    ],
  };
}

function buildCryptoChecklistSection(article: KnowledgeArticle, isAr: boolean): KnowledgeArticleSection {
  const linkHint = article.relatedLinks[0]
    ? isAr
      ? article.relatedLinks[0].labelAr
      : article.relatedLinks[0].labelEn
    : isAr
      ? 'أسعار العملات الرقمية المباشرة'
      : 'Live Cryptocurrency Markets';

  if (isAr) {
    return {
      h2: `معايير الأمان والتحقق العملي حول: ${article.titleAr}`,
      h3: 'حماية الأصول وإدارة التقلب السعري المرتفع',
      paragraphs: [
        `عند التعامل مع موضوع «${article.titleAr}»، تبقى قاعدة التحقق الذاتي وحفظ المفاتيح الخاصة وفهم عمق السيولة هي خط الدفاع الأول ضد المخاطر التقنية والتقلبات الحادة التي تميز أسواق الأصول الرقمية العاملة على مدار 24 ساعة.`,
        `لا تقم أبداً بتقييم مشروع رقمي بناءً على السعر الاسمي للوحدة فقط دون فحص القيمة السوقية (Market Cap)، جدول فك التوكنز (Token Unlocks)، ومستويات السيولة الفورية المتوفرة عبر ${linkHint}.`,
      ],
      bullets: [
        'استخدم المصادقة الثنائية بتطبيقات TOTP أو مفاتيح العتاد وتجنب الضغط على الروابط المجهولة أو ربط المحافظ بمواقع غير موثقة.',
        'احتفظ بالمدخرات الرقمية طويلة الأجل في محافظ غير وصائية مع نسخ عبارة الاسترداد ورقياً دون تخزين سحابي.',
        'قيّم حجم تعرضك الكلي مقارنة ببقية أصول المحفظة كالذهب والسيولة النقدية قبل أي تخصيص إضافي.',
      ],
    };
  }

  return {
    h2: `Security Hygiene & Liquidity Checks: ${article.titleEn}`,
    h3: 'Custody Safeguards & Drawdown Awareness in 24/7 Markets',
    paragraphs: [
      `Navigating "${article.titleEn}" safely depends on verifying custody boundaries, smart-contract permissions, and real order-book liquidity depth across 24/7 digital asset venues.`,
      `Before allocating capital or monitoring tokens via ${linkHint}, evaluate circulating supply vs. fully diluted valuation (FDV), upcoming unlock schedules, and historical 50%+ drawdown regimes.`,
    ],
    bullets: [
      'Enforce hardware or app-based 2FA, verify domain URLs before signing transactions, and revoke stale token approvals periodically.',
      'Store long-term holdings in self-custody cold storage with offline physical backups of seed phrases—never plaintext cloud notes.',
      'Size volatile digital assets prudently alongside lower-volatility reserves such as physical bullion or cash equivalents.',
    ],
  };
}

function buildLiquidityAndDecisionSection(article: KnowledgeArticle, isAr: boolean): KnowledgeArticleSection {
  const firstHeader = (isAr ? article.tableAr.headers : article.tableEn.headers).join(' / ');
  if (isAr) {
    return {
      h2: `أسئلة التقييم السريع قبل التطبيق حول «${article.titleAr}»`,
      h3: `معايير المقارنة المعتمدة (${firstHeader})`,
      paragraphs: [
        `تم إعداد جدول المقارنة في هذا الدليل وفق معايير (${firstHeader}) لمساعدة القارئ على قراءة الفوارق الكمية والنوعية بوضوح قبل ربط أي قرار فعلي بالسوق الحي.`,
        'احرص دائماً على التحقق من توقيت تحديث الأسعار الفوري، والفصل بين المعلومة التعليمية المحايدة وبين قرار الشراء أو التداول الفردي الذي يجب أن يناسب وضعك المالي ومستوى السيولة الطارئة لديك.',
      ],
      bullets: article.relatedLinks.map(
        (lnk) => `استكشف أداة أو دليل «${lnk.labelAr}» لمتابعة البيانات الحية المرتبطة مباشرة.`
      ),
    };
  }

  return {
    h2: `Decision Benchmarks & Live Tracking for "${article.titleEn}"`,
    h3: `Key Comparison Criteria (${firstHeader})`,
    paragraphs: [
      `The comparison table above evaluates practical trade-offs across (${firstHeader}), giving readers an objective baseline before acting in live market sessions.`,
      'Always verify live market timestamps, keep emergency cash reserves separate from capital at risk, and treat analytical ratios as probabilistic tools rather than guaranteed forecasts.',
    ],
    bullets: article.relatedLinks.map(
      (lnk) => `Explore live metrics and interactive workflows via "${lnk.labelEn}".`
    ),
  };
}

export function enrichKnowledgeArticle(article: KnowledgeArticle): KnowledgeArticle {
  if (article.sectionsAr.length >= 3 && article.sectionsEn.length >= 3) {
    return article;
  }

  const builder =
    article.category === 'gold'
      ? buildGoldChecklistSection
      : article.category === 'forex'
        ? buildForexChecklistSection
        : buildCryptoChecklistSection;

  const sectionsAr = [...article.sectionsAr];
  if (sectionsAr.length < 2) sectionsAr.push(builder(article, true));
  if (sectionsAr.length < 3) sectionsAr.push(buildLiquidityAndDecisionSection(article, true));
  if (sectionsAr.length < 3) sectionsAr.push(builder(article, true));

  const sectionsEn = [...article.sectionsEn];
  if (sectionsEn.length < 2) sectionsEn.push(builder(article, false));
  if (sectionsEn.length < 3) sectionsEn.push(buildLiquidityAndDecisionSection(article, false));
  if (sectionsEn.length < 3) sectionsEn.push(builder(article, false));

  return {
    ...article,
    sectionsAr,
    sectionsEn,
  };
}
