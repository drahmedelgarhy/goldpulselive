/**
 * Size-gated AdMob layout planner for News, Academy, and Encyclopedia articles.
 * Prevents clutter on short articles while inserting well-spaced top, inline, and
 * bottom slots on longer articles.
 */

export interface ArticleAdPlanInput {
  wordCount: number;
  paragraphOrSectionCount: number;
}

export interface ArticleAdPlan {
  showTopBanner: boolean;
  showInlineNative: boolean;
  showBottomBanner: boolean;
  /** Zero-based paragraph/section index after which to insert inline Native Ad, or -1 if omitted. */
  inlineAfterIndex: number;
}

const MIN_WORDS_FOR_TOP_BANNER = 180;
const MIN_WORDS_FOR_INLINE_NATIVE = 260;
const MIN_UNITS_FOR_INLINE_NATIVE = 3;
const MIN_WORDS_FOR_BOTTOM_BANNER = 80;

export function countHtmlWords(html: string): number {
  const plain = String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) return 0;
  return plain.split(' ').filter(Boolean).length;
}

export function splitHtmlAfterParagraph(
  html: string,
  paragraphIndexZeroBased: number
): { before: string; after: string } {
  const raw = String(html || '');
  if (!raw || paragraphIndexZeroBased < 0) {
    return { before: raw, after: '' };
  }
  const matches = [...raw.matchAll(/<\/p>/gi)];
  if (matches.length <= paragraphIndexZeroBased + 1) {
    return { before: raw, after: '' };
  }
  const splitMatch = matches[paragraphIndexZeroBased];
  const splitEnd = (splitMatch.index ?? 0) + splitMatch[0].length;
  return {
    before: raw.slice(0, splitEnd),
    after: raw.slice(splitEnd),
  };
}

export function countHtmlParagraphs(html: string): number {
  const matches = String(html || '').match(/<\/p>/gi);
  return matches ? matches.length : 0;
}

export function computeArticleAdPlan(input: ArticleAdPlanInput): ArticleAdPlan {
  const words = Math.max(0, Number(input.wordCount || 0));
  const units = Math.max(0, Number(input.paragraphOrSectionCount || 0));

  const showTopBanner = words >= MIN_WORDS_FOR_TOP_BANNER;
  const showInlineNative =
    words >= MIN_WORDS_FOR_INLINE_NATIVE && units >= MIN_UNITS_FOR_INLINE_NATIVE;
  const showBottomBanner = words >= MIN_WORDS_FOR_BOTTOM_BANNER || units >= 1;

  const inlineAfterIndex = showInlineNative
    ? Math.max(1, Math.min(units - 2, Math.floor(units / 2) - 1))
    : -1;

  return {
    showTopBanner,
    showInlineNative,
    showBottomBanner,
    inlineAfterIndex,
  };
}
