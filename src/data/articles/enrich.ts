import type { KnowledgeArticle, KnowledgeArticleSection } from './types';

function buildGoldSummaryBox(article: KnowledgeArticle, isAr: boolean): KnowledgeArticleSection {
  const firstRef = article.relatedLinks[0]
    ? isAr
      ? article.relatedLinks[0].labelAr
      : article.relatedLinks[0].labelEn
    : isAr
      ? 'لوحة أسعار نبض الذهب مباشر'
      : 'GoldPulse Live Pricing Terminal';

  if (isAr) {
    return {
      h2: `خطوات تطبيقية سريعة من غرفة بيانات نبض الذهب مباشر`,
      h3: `كيف تربط محتوى «${article.titleAr}» بحركة السوق اللحظية؟`,
      paragraphs: [
        `قبل تنفيذ أي خطوة عملية في سوق الصاغة أو شراء السبائك، راجع الفرق بين التسعير العالمي المحوّل بسعر البنك وبين تسعير السوق المحلي عبر ${firstRef} حتى تتأكد أن هامش التاجر يقع ضمن الحدود الطبيعية.`,
        `استخدم دوماً مبدأ تقسيم المشتريات على دفعات منتظمة وتوثيق كل قطعة بفاتورة مدموغة توضح صافي الوزن والعيار لتقليل أثر التذبذب اليومي وحماية حقك عند إعادة البيع مستقبلاً.`,
      ],
      bullets: [
        'افحص سعر عيار 24 و21 المباشر على الشاشة الرئيسية قبل التفاوض على أجرة المصنعية.',
        'تحقق من وجود ختم مصلحة الدمغة والموازين وسلامة غلاف السبيكة المؤمّن.',
        'راقب مؤشر الفجوة السعرية ودولار الصاغة في مصر قبل توقيت صفقات الادخار الكبرى.',
      ],
    };
  }

  return {
    h2: `Actionable Market Checklist from the GoldPulse Live Desk`,
    h3: `Connecting "${article.titleEn}" to Live Market Data`,
    paragraphs: [
      `Before executing any physical bullion purchase or sale, cross-check live international XAU/USD gram parity against local dealer quotes on ${firstRef} so retail spreads stay transparent.`,
      `Spreading purchases across disciplined intervals and archiving itemized assay receipts protects long-term savers from sudden intraday spikes and supports smooth future liquidation.`,
    ],
    bullets: [
      'Confirm live 24K and 21K raw gram benchmarks on the main terminal prior to negotiating premiums.',
      'Inspect official hallmark stamps and intact tamper-evident packaging on minted bars and coins.',
      'Monitor domestic FX spreads and the Egypt Sagha price gap when timing larger bullion allocations.',
    ],
  };
}

function buildMacroChecklist(article: KnowledgeArticle, isAr: boolean): KnowledgeArticleSection {
  if (isAr) {
    return {
      h2: `إرشادات إدارة المخاطر ومتابعة البيانات الحية`,
      paragraphs: [
        `تتسم أسواق العملات والأصول الرقمية بتقلبات حادة خلال صدور قرارات البنوك المركزية وبيانات التضخم الأمريكية، لذلك يُنصح بقراءة الجداول والرسوم البيانية التفاعلية في سياقها الاقتصادي الأوسع دون التسرع خلف حركة لحظية واحدة.`,
        `تُقدَّم هذه المادة المعرفية في منصة نبض الذهب مباشر لأغراض التثقيف المالي والتحليل المعلوماتي المحايد ولا تُعد توصية استثمارية مباشرة.`,
      ],
      bullets: [
        'راقب أجندة البيانات الاقتصادية قبل الاعتماد على قفزات سعرية مؤقتة.',
        'وازن بين الأصول مرتفعة التذبذب وبين الملاذات المستقرة كالذهب والسيولة النقدية.',
      ],
    };
  }

  return {
    h2: `Risk Discipline & Macro Context`,
    paragraphs: [
      `Currency and digital asset markets frequently experience sharp repricing around central bank decisions and US inflation releases. Evaluate interactive chart trends alongside macro fundamentals rather than reacting to isolated price ticks.`,
      `All educational material on GoldPulse Live is published strictly for informational and analytical clarity and does not constitute regulated investment advice.`,
    ],
    bullets: [
      'Check scheduled macro releases before interpreting abrupt intraday volatility.',
      'Maintain balanced portfolio sizing between high-volatility assets and defensive bullion reserves.',
    ],
  };
}

export function enrichKnowledgeArticle(article: KnowledgeArticle): KnowledgeArticle {
  if (article.sectionsAr.length >= 3 && article.sectionsEn.length >= 3) {
    return article;
  }

  const builder = article.category === 'gold' ? buildGoldSummaryBox : buildMacroChecklist;
  const sectionsAr = [...article.sectionsAr];
  const sectionsEn = [...article.sectionsEn];

  if (sectionsAr.length < 3) sectionsAr.push(builder(article, true));
  if (sectionsEn.length < 3) sectionsEn.push(builder(article, false));

  return {
    ...article,
    sectionsAr,
    sectionsEn,
  };
}
