import type {
  EncyclopediaArticle,
  EncyclopediaImageAsset,
  EncyclopediaQualityReport,
  QualityGateDimensionKey,
} from './types';
import { normalizeArabicSeoTerm } from './taxonomyAndTopics';
import { validateImageLicenseStrict } from './smartImageLibrary';

export function buildWord3GramSet(text: string): Set<string> {
  const norm = normalizeArabicSeoTerm(text);
  const words = norm.split(' ').filter((w) => w.length > 1);
  const set = new Set<string>();
  if (words.length < 3) {
    if (words.length > 0) set.add(words.join('_'));
    return set;
  }
  for (let i = 0; i <= words.length - 3; i++) {
    set.add(`${words[i]}_${words[i + 1]}_${words[i + 2]}`);
  }
  return set;
}

export function computeWord3GramJaccard(textA: string, textB: string): number {
  const a = buildWord3GramSet(textA);
  const b = buildWord3GramSet(textB);
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const s of a) {
    if (b.has(s)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union > 0 ? Number((intersection / union).toFixed(4)) : 0;
}

const ALLOWED_FIXED_EDUCATIONAL_NUMBERS = new Set<number>([
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 18, 20, 21, 22, 24, 25, 30,
  31.1035, 38.2, 40, 50, 60, 61.8, 70, 75, 85, 90, 100, 200, 300, 365, 400,
  500, 750, 875, 916.7, 925, 999, 999.9, 1000,
]);

const IMPERATIVE_INVESTMENT_ADVICE_PATTERNS: RegExp[] = [
  /اشترِ\s+الآن/i,
  /بيع\s+فوراً/i,
  /توصية\s+(?:شراء|بيع)\s+مؤكدة/i,
  /أرباح\s+مضمونة/i,
  /ربح\s+مضمون\s+100/i,
  /استثمر\s+كل\s+أموالك/i,
  /\b(?:buy now|sell immediately|guaranteed profit|risk-free return)\b/i,
];

const UNVERIFIED_QUOTE_PATTERN = /(?:صرّح|قال|توقّع)\s+[\p{L}\s]{3,40}\s+أن\s+(?:سعر\s+الذهب|الدولار|البيتكوين)\s+سيصل\s+إلى/iu;

export function countArticleWords(article: Pick<
  EncyclopediaArticle,
  'title' | 'introduction' | 'sections' | 'examples' | 'faqs' | 'conclusion' | 'educationalDisclaimer'
>): number {
  const parts: string[] = [
    article.title,
    article.introduction,
    article.conclusion,
    article.educationalDisclaimer,
  ];
  for (const sec of article.sections || []) {
    parts.push(sec.h2, ...(sec.paragraphs || []));
    for (const h3 of sec.h3s || []) {
      parts.push(h3.title, ...(h3.paragraphs || []));
    }
  }
  for (const ex of article.examples || []) {
    parts.push(ex.title, ex.scenario, ...(ex.steps || []), ex.takeaway);
  }
  for (const fq of article.faqs || []) {
    parts.push(fq.question, fq.answer);
  }
  const text = parts.join(' ').replace(/\s+/g, ' ').trim();
  return text ? text.split(' ').length : 0;
}

export function extractArticlePlainText(article: EncyclopediaArticle): string {
  const parts: string[] = [article.title, article.introduction];
  for (const sec of article.sections || []) {
    parts.push(sec.h2, ...(sec.paragraphs || []));
    for (const h3 of sec.h3s || []) {
      parts.push(h3.title, ...(h3.paragraphs || []));
    }
  }
  for (const ex of article.examples || []) {
    parts.push(ex.title, ex.scenario, ...(ex.steps || []), ex.takeaway);
  }
  for (const fq of article.faqs || []) {
    parts.push(fq.question, fq.answer);
  }
  parts.push(article.conclusion);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export function evaluateEncyclopediaArticleGate(
  article: EncyclopediaArticle,
  existingArticles: EncyclopediaArticle[],
  imageAsset?: EncyclopediaImageAsset | null,
  allowedHypotheticalNumbers: number[] = []
): EncyclopediaQualityReport {
  const plainText = extractArticlePlainText(article);
  const wordCount = countArticleWords(article);
  const allowedSet = new Set<number>([...ALLOWED_FIXED_EDUCATIONAL_NUMBERS, ...allowedHypotheticalNumbers]);

  // 1. INDEPENDENT FACTUAL VERIFICATION (Never mixed into style score pass)
  const factViolations: string[] = [];
  const unverifiedNumbersDetected: string[] = [];

  // Detect any price / currency claim across non-hypothetical prose
  const currencyClaimMatches =
    plainText.match(/(?:\$\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s?(?:دولار|جنيه\s?مصري|جنيه|ريال|درهم|دينار))/gi) ||
    [];

  // Strip explicit hypothetical example blocks before validating factual currency claims in general prose
  const nonExampleText = [
    article.title,
    article.introduction,
    ...(article.sections || []).flatMap((s) => [s.h2, ...s.paragraphs, ...s.h3s.flatMap((h) => [h.title, ...h.paragraphs])]),
    article.conclusion,
  ].join(' ');

  const proseCurrencyMatches =
    nonExampleText.match(/(?:\$\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s?(?:دولار|جنيه|ريال|درهم|دينار))/gi) || [];

  for (const m of proseCurrencyMatches) {
    const numMatch = m.match(/\d[\d,]*(?:\.\d+)?/);
    if (!numMatch) continue;
    const val = Number(numMatch[0].replace(/,/g, ''));
    if (!allowedSet.has(val)) {
      unverifiedNumbersDetected.push(m);
      factViolations.push(`ادعاء سعري/مالي غير موثق خارج سياق الأمثلة الافتراضية: "${m}"`);
    }
  }

  // Even inside examples/FAQs, ensure hypothetical disclaimers exist when numbers appear
  if (currencyClaimMatches.length > 0 && !/(?:فرضي|افتراضي|توضيحي|تقديري تعليمي|مثال رياضي)/i.test(plainText)) {
    factViolations.push('استخدام أرقام مالية في المثال دون الإشارة الصريحة إلى كونها أرقاماً افتراضية تعليمية.');
  }

  if (UNVERIFIED_QUOTE_PATTERN.test(plainText)) {
    factViolations.push('اشتباه اقتباس أو تنبؤ سعري منسوب دون مصدر موثق.');
  }

  // Validate institutional sources
  const verifiedSources = (article.sources || []).filter((s) => {
    try {
      const u = new URL(s.url);
      return u.protocol === 'https:' && Boolean(s.title?.trim()) && Boolean(s.publisher?.trim()) && Boolean(s.accessedAt?.trim());
    } catch {
      return false;
    }
  });
  if (verifiedSources.length === 0) {
    factViolations.push('لا توجد مصادر مؤسسية موثوقة مرفقة بتاريخ الرجوع.');
  }

  if (article.requiresMutableFactsReview && !article.lastReviewedAt) {
    factViolations.push('الموضوع يتضمن معطيات قابلة للتغير ويفتقر إلى تاريخ آخر مراجعة (lastReviewedAt).');
  }

  const factualPassed = factViolations.length === 0;

  // 2. INDEPENDENT FINANCIAL SAFETY CHECK
  const safetyViolations: string[] = [];
  for (const re of IMPERATIVE_INVESTMENT_ADVICE_PATTERNS) {
    if (re.test(plainText)) {
      safetyViolations.push(`لغة توصية استثمارية أو وعود ربح غير مسموحة في المحتوى التعليمي: ${re.source}`);
    }
  }
  const disclaimerPresent =
    Boolean(article.educationalDisclaimer?.trim()) &&
    /(?:تعليمي|توصية|استثمار|قرار|مخاطر)/i.test(article.educationalDisclaimer);
  if (!disclaimerPresent) {
    safetyViolations.push('إخلاء المسؤولية التعليمي الذي يفصل المعرفة عن التوصيات الاستثمارية مفقود.');
  }
  const financialSafetyPassed = safetyViolations.length === 0;

  // 3. ORIGINALITY / SIMILARITY vs EXISTING ARTICLES (Full-text 3-word shingle Jaccard < 0.25)
  let maxSim = 0;
  let similarArticleId: string | null = null;
  for (const other of existingArticles) {
    if (other.id === article.id) continue;
    const sim = computeWord3GramJaccard(plainText, extractArticlePlainText(other));
    if (sim > maxSim) {
      maxSim = sim;
      similarArticleId = other.id;
    }
  }
  const originalityScore = Math.round(Math.max(0, 100 - maxSim * 220));
  const originalityPassed = maxSim < 0.25;

  // 4. TOPIC RELEVANCE & SEARCH INTENT & SEMANTIC COVERAGE
  const normFocus = normalizeArabicSeoTerm(article.focusKeyword);
  const normTitle = normalizeArabicSeoTerm(article.title);
  const focusTokens = normFocus.split(' ').filter((w) => w.length >= 3);
  const titleNormBag = normalizeArabicSeoTerm(`${article.title} ${article.introduction} ${(article.sections || []).map((s) => s.h2).join(' ')}`);
  const focusHits = focusTokens.filter((tk) => titleNormBag.includes(tk)).length;
  const focusRatio = focusTokens.length > 0 ? focusHits / focusTokens.length : 1;
  const topicRelevanceScore = Math.round(60 + focusRatio * 40);

  const hasH2s = (article.sections || []).length >= 4;
  const hasH3s = (article.sections || []).some((s) => (s.h3s || []).length >= 1);
  const hasExamples = (article.examples || []).length >= 1;
  const hasFaqs = (article.faqs || []).length >= 3;
  const hasIntro = (article.introduction || '').trim().split(/\s+/).length >= 45;
  const hasConclusion = (article.conclusion || '').trim().split(/\s+/).length >= 35;

  const readabilityScore =
    wordCount >= 800 && wordCount <= 1500 && hasH2s && hasH3s && hasIntro && hasConclusion
      ? 92
      : wordCount >= 650 && hasH2s
      ? 72
      : 40;

  const searchIntentScore =
    article.searchIntent === 'practical_calculation'
      ? hasExamples
        ? 94
        : 65
      : article.searchIntent === 'risk_mistakes'
      ? /(?:مخاطر|أخطاء|تجنب|وقاية)/i.test(plainText)
        ? 94
        : 68
      : hasH2s && hasFaqs
      ? 92
      : 68;

  const semanticCoverageScore = Math.min(
    100,
    55 +
      Math.min(20, (article.sections || []).length * 4) +
      Math.min(15, (article.faqs || []).length * 3) +
      (hasExamples ? 10 : 0)
  );

  // 5. INTERNAL LINKING & IMAGE RELEVANCE & SEO METADATA
  const internalLinksCount = (article.internalLinks || []).length;
  const internalLinkingScore = internalLinksCount >= 4 ? 95 : internalLinksCount >= 2 ? 78 : 40;

  const licenseValid = imageAsset ? validateImageLicenseStrict(imageAsset) : Boolean(article.imageLicense);
  const imgScore = Number(article.imageMatchingScore || 0);
  const imageRelevanceScore = licenseValid ? Math.min(100, Math.max(40, imgScore)) : 0;

  const metaTitleLen = String(article.metaTitle || '').trim().length;
  const metaDescLen = String(article.metaDescription || '').trim().length;
  const seoMetaValid =
    Boolean(article.slug?.trim()) &&
    Boolean(article.focusKeyword?.trim()) &&
    metaTitleLen >= 25 &&
    metaTitleLen <= 75 &&
    metaDescLen >= 85 &&
    metaDescLen <= 175 &&
    Boolean(article.imageAltText?.trim());
  const seoMetadataScore = seoMetaValid ? 94 : 60;

  const dimensions: Record<QualityGateDimensionKey, { score: number; passed: boolean; noteAr: string }> = {
    originality: {
      score: originalityScore,
      passed: originalityPassed,
      noteAr: originalityPassed
        ? `أصالة مقبولة (أقصى تشابه 3-gram = ${Math.round(maxSim * 100)}%).`
        : `تشابه مرتفع (${Math.round(maxSim * 100)}%) مع مقال قائم.`,
    },
    factualAccuracy: {
      score: factualPassed ? 95 : 20,
      passed: factualPassed,
      noteAr: factualPassed
        ? `تحقق مستقل سليم مع ${verifiedSources.length} مصدر مؤسسي موثق.`
        : factViolations[0],
    },
    topicRelevance: {
      score: topicRelevanceScore,
      passed: topicRelevanceScore >= 75 && normTitle.length >= 10,
      noteAr: `تطابق محوري بنسبة ${Math.round(focusRatio * 100)}% مع الكلمة المفتاحية المستهدفة.`,
    },
    readability: {
      score: readabilityScore,
      passed: wordCount >= 800 && wordCount <= 1500 && hasH2s && hasH3s,
      noteAr: `طول المقال ${wordCount} كلمة (${article.sections.length} محاور H2 + عناوين فرعية H3).`,
    },
    searchIntent: {
      score: searchIntentScore,
      passed: searchIntentScore >= 75,
      noteAr: `تلبية نية البحث (${article.searchIntent}) بالأمثلة والهيكلة المناسبة.`,
    },
    semanticCoverage: {
      score: semanticCoverageScore,
      passed: semanticCoverageScore >= 75,
      noteAr: `تغطية دلالية شاملة تشمل ${(article.faqs || []).length} أسئلة شائعة وأمثلة تطبيقية.`,
    },
    internalLinking: {
      score: internalLinkingScore,
      passed: internalLinksCount >= 2,
      noteAr: `${internalLinksCount} روابط داخلية منظمة إلى أقسام وأدوات GoldPulse Live.`,
    },
    imageRelevance: {
      score: imageRelevanceScore,
      passed: licenseValid && imgScore >= 65,
      noteAr: licenseValid
        ? `تطابق الصورة ${imgScore}/100 مع تحقق ترخيص مكتمل.`
        : 'الصورة غير مرخصة أو درجة التطابق منخفضة.',
    },
    seoMetadata: {
      score: seoMetadataScore,
      passed: seoMetaValid,
      noteAr: seoMetaValid
        ? 'وسوم Meta Title وMeta Description وSlug وFocus Keyword مكتملة.'
        : 'بعض حقول Meta SEO غير مستوفاة الطول أو فارغة.',
    },
    financialSafety: {
      score: financialSafetyPassed ? 100 : 15,
      passed: financialSafetyPassed,
      noteAr: financialSafetyPassed
        ? 'محتوى تعليمي بحت ومفصول تماماً عن التوصيات الاستثمارية.'
        : safetyViolations[0],
    },
  };

  // Weighted linguistic/SEO score (excluding raw override — approval strictly demands BOTH fact & safety passes!)
  const weights: Record<QualityGateDimensionKey, number> = {
    originality: 0.14,
    factualAccuracy: 0.14,
    topicRelevance: 0.1,
    readability: 0.12,
    searchIntent: 0.08,
    semanticCoverage: 0.1,
    internalLinking: 0.07,
    imageRelevance: 0.08,
    seoMetadata: 0.07,
    financialSafety: 0.1,
  };

  let weightedSum = 0;
  for (const k of Object.keys(weights) as QualityGateDimensionKey[]) {
    weightedSum += dimensions[k].score * weights[k];
  }
  const overallScore = Math.round(weightedSum);

  const blockingReasonsAr: string[] = [
    ...factViolations,
    ...safetyViolations,
  ];
  if (!dimensions.originality.passed) blockingReasonsAr.push(dimensions.originality.noteAr);
  if (!dimensions.readability.passed) blockingReasonsAr.push(dimensions.readability.noteAr);
  if (!dimensions.imageRelevance.passed) blockingReasonsAr.push(dimensions.imageRelevance.noteAr);
  if (!dimensions.seoMetadata.passed) blockingReasonsAr.push(dimensions.seoMetadata.noteAr);

  const canApproveOrPublish =
    factualPassed &&
    financialSafetyPassed &&
    dimensions.originality.passed &&
    dimensions.readability.passed &&
    dimensions.imageRelevance.passed &&
    dimensions.seoMetadata.passed &&
    overallScore >= 75;

  return {
    evaluatedAt: new Date().toISOString(),
    overallScore,
    factualVerification: {
      passed: factualPassed,
      violations: factViolations,
      verifiedSourcesCount: verifiedSources.length,
      unverifiedNumbersDetected,
    },
    financialSafety: {
      passed: financialSafetyPassed,
      disclaimerPresent,
      violations: safetyViolations,
    },
    dimensions,
    maxPairwiseSimilarity: Number(maxSim.toFixed(3)),
    similarArticleId,
    canApproveOrPublish,
    indexable: canApproveOrPublish,
    blockingReasonsAr,
  };
}
