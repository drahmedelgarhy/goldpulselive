import fs from 'fs';
import path from 'path';

export interface ArticleQualityCandidate {
  id?: string;
  slug?: string;
  title?: string;
  metaDescription?: string;
  content?: string;
  publishedAt?: string | null;
  updatedAt?: string | null;
  author?: string | null;
  status?: string;
}

export interface ArticleSeoQualityEvaluation {
  passed: boolean;
  wordCount: number;
  maxBigramDensityPct: number;
  duplicateOfSlug: string | null;
  titleSimilarityScore: number;
  issues: string[];
  warnings: string[];
}

function normalizeArabicText(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;|&#\d+;/gi, ' ')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ARABIC_STOPWORDS = new Set([
  'في', 'من', 'على', 'الى', 'عن', 'مع', 'هذا', 'هذه', 'ذلك', 'التي', 'الذي',
  'ما', 'هل', 'كيف', 'او', 'ثم', 'كل', 'بعد', 'قبل', 'بين', 'عند', 'حتى',
  'اليوم', 'الان', 'جدا', 'فقط', 'ان', 'لا', 'لم', 'لن', 'قد', 'كان', 'وهو', 'وهي',
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'how', 'what', 'today',
]);

function extractSignificantTokens(text: string): string[] {
  return normalizeArabicText(text)
    .split(' ')
    .filter((w) => w.length >= 2 && !ARABIC_STOPWORDS.has(w));
}

function computeJaccardSimilarity(aTokens: string[], bTokens: string[]): number {
  if (aTokens.length === 0 || bTokens.length === 0) return 0;
  const setA = new Set(aTokens);
  const setB = new Set(bTokens);
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

function computeMaxBigramDensityPct(tokens: string[]): number {
  if (tokens.length < 40) return 0;
  const counts = new Map<string, number>();
  for (let i = 0; i < tokens.length - 1; i++) {
    const bg = `${tokens[i]} ${tokens[i + 1]}`;
    counts.set(bg, (counts.get(bg) || 0) + 1);
  }
  let maxCount = 0;
  for (const c of counts.values()) {
    if (c > maxCount) maxCount = c;
  }
  // Percentage of total words occupied by the most repeated 2-word phrase
  return Number((((maxCount * 2) / tokens.length) * 100).toFixed(2));
}

/**
 * Evaluates an editorial article candidate against Google Helpful Content & YMYL anti-spam rules:
 * - Prevents duplicate/cannibalizing titles & slugs
 * - Flags thin auto-generated articles (< 250 words critical, < 400 words warning)
 * - Detects unnatural keyword stuffing (> 4.5% repeated bigram density)
 * - Prevents publication date manipulation (future publishedAt > +5m skew or updatedAt < publishedAt)
 */
export function evaluateArticleSeoSafety(
  candidate: ArticleQualityCandidate,
  existingPublished: ArticleQualityCandidate[] = [],
  minWords = 250
): ArticleSeoQualityEvaluation {
  const issues: string[] = [];
  const warnings: string[] = [];

  const title = String(candidate.title || '').trim();
  const slug = String(candidate.slug || '').trim().toLowerCase();
  const plainBody = normalizeArabicText(String(candidate.content || ''));
  const allWords = plainBody ? plainBody.split(' ').filter(Boolean) : [];
  const wordCount = allWords.length;

  const sigTokens = extractSignificantTokens(String(candidate.content || ''));
  const maxBigramDensityPct = computeMaxBigramDensityPct(sigTokens);

  if (!title || title.length < 15) {
    issues.push('عنوان المقال قصير جدًا أو مفقود (أقل من 15 حرفًا).');
  } else if (title.length > 110) {
    warnings.push('عنوان المقال يتجاوز 110 أحرف وقد يُقتطع في نتائج البحث.');
  }

  if (wordCount < minWords) {
    issues.push(`المحتوى ضعيف أو قصير (${wordCount} كلمة؛ الحد الأدنى المعتمد ${minWords} كلمة).`);
  } else if (wordCount < 400) {
    warnings.push(`يفضل تعميق التحليل المالي (${wordCount} كلمة؛ يُنصح بـ 450+ كلمة لصفحات YMYL).`);
  }

  if (maxBigramDensityPct > 4.5) {
    issues.push(`كثافة تكرار عبارات مرتفعة (${maxBigramDensityPct}%) تشير إلى حشو كلمات مفتاحية.`);
  } else if (maxBigramDensityPct > 3.5) {
    warnings.push(`انتبه لتكرار العبارة المفتاحية (${maxBigramDensityPct}%).`);
  }

  const desc = String(candidate.metaDescription || '').trim();
  if (!desc || desc.length < 50) {
    warnings.push('الوصف التعريفي (Meta Description) قصير أو غير مخصص.');
  }

  // Anti-date-manipulation check
  const nowMs = Date.now();
  if (candidate.publishedAt) {
    const pubMs = Date.parse(candidate.publishedAt);
    if (!Number.isFinite(pubMs)) {
      issues.push('تاريخ النشر غير صالح بصيغة ISO.');
    } else if (pubMs > nowMs + 5 * 60 * 1000 && candidate.status === 'published') {
      issues.push('تاريخ النشر في المستقبل لمقال منشور (مخالفة لمعايير أخبار جوجل).');
    }
    if (candidate.updatedAt && Number.isFinite(pubMs)) {
      const updMs = Date.parse(candidate.updatedAt);
      if (Number.isFinite(updMs) && updMs + 60_000 < pubMs) {
        warnings.push('تاريخ التحديث أقدم من تاريخ النشر الأصلي.');
      }
    }
  }

  // Title & Slug Cannibalization Check against existing published articles
  const candTitleTokens = extractSignificantTokens(title);
  let duplicateOfSlug: string | null = null;
  let maxSim = 0;

  for (const other of existingPublished) {
    if (!other) continue;
    if (candidate.id && other.id && String(candidate.id) === String(other.id)) continue;
    const otherSlug = String(other.slug || '').trim().toLowerCase();
    if (slug && otherSlug && slug === otherSlug) {
      duplicateOfSlug = otherSlug;
      maxSim = 1;
      issues.push(`تعارض مباشر في الرابط (Slug مكرر): ${otherSlug}`);
      break;
    }
    const otherTitleTokens = extractSignificantTokens(String(other.title || ''));
    const sim = computeJaccardSimilarity(candTitleTokens, otherTitleTokens);
    if (sim > maxSim) {
      maxSim = sim;
      if (sim >= 0.82) {
        duplicateOfSlug = otherSlug || other.title || 'existing-article';
      }
    }
  }

  if (maxSim >= 0.82 && !issues.some((x) => x.includes('Slug'))) {
    issues.push(
      `تشابه مرتفع جدًا في العنوان (${Math.round(maxSim * 100)}%) مع مقال منشور (${duplicateOfSlug}) مما يسبب تآكل الترتيب (Cannibalization).`
    );
  } else if (maxSim >= 0.68) {
    warnings.push(
      `تقارب ملحوظ في زاوية الطرح (${Math.round(maxSim * 100)}%) — تأكد من تمايز نية البحث والرابط الأساسي.`
    );
  }

  return {
    passed: issues.length === 0,
    wordCount,
    maxBigramDensityPct,
    duplicateOfSlug,
    titleSimilarityScore: Number(maxSim.toFixed(2)),
    issues,
    warnings,
  };
}

export interface ContentStoreAuditSummary {
  totalPublished: number;
  thinCount: number;
  duplicateTitlePairs: string[];
  stuffedSlugs: string[];
  futureDatedSlugs: string[];
}

export function auditPublishedContentStoreQuality(rootDir = process.cwd()): ContentStoreAuditSummary {
  const cmsPath = path.join(rootDir, 'src', 'data', 'cms_articles_store.json');
  let rawList: any[] = [];
  try {
    if (fs.existsSync(cmsPath)) {
      const parsed = JSON.parse(fs.readFileSync(cmsPath, 'utf8'));
      rawList = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.articles) ? parsed.articles : [];
    }
  } catch {
    rawList = [];
  }

  const published: ArticleQualityCandidate[] = rawList
    .filter((a) => a && a.status === 'published' && (a.slug || a.slugAr))
    .map((a) => ({
      id: String(a.id || a.slug || ''),
      slug: String(a.slug || a.slugAr || ''),
      title: String(a.title || a.titleAr || ''),
      metaDescription: String(a.metaDescription || a.shortDescription || ''),
      content: String(a.content || a.contentAr || ''),
      publishedAt: a.publishedAt || a.createdAt || null,
      updatedAt: a.updatedAt || null,
      author: a.author || null,
      status: 'published',
    }));

  let thinCount = 0;
  const duplicateTitlePairs: string[] = [];
  const stuffedSlugs: string[] = [];
  const futureDatedSlugs: string[] = [];

  for (let i = 0; i < published.length; i++) {
    const item = published[i];
    const prior = published.slice(0, i);
    const evalRes = evaluateArticleSeoSafety(item, prior, 180);
    if (evalRes.wordCount < 180) thinCount++;
    if (evalRes.duplicateOfSlug) {
      duplicateTitlePairs.push(`/news/${item.slug} ↔ /news/${evalRes.duplicateOfSlug}`);
    }
    if (evalRes.maxBigramDensityPct > 4.5 && item.slug) {
      stuffedSlugs.push(`/news/${item.slug}`);
    }
    if (evalRes.issues.some((x) => x.includes('المستقبل')) && item.slug) {
      futureDatedSlugs.push(`/news/${item.slug}`);
    }
  }

  return {
    totalPublished: published.length,
    thinCount,
    duplicateTitlePairs,
    stuffedSlugs,
    futureDatedSlugs,
  };
}
