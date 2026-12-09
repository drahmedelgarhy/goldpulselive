import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  User,
  Share2,
  Copy,
  Check,
  ArrowRight,
  ArrowLeft,
  Globe,
  Tag,
  Eye,
  Bookmark,
  Building2,
  TrendingUp,
  BookOpen,
  ExternalLink
} from 'lucide-react';
import { NewsItem } from '../../types';
import { newsService } from '../../services/newsService';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { InContentNativeAd } from '../ads/InContentNativeAd';
import { EditorialCoverImage, normalizeEditorialCoverUrl } from '../common/EditorialCoverImage';
import {
  computeArticleAdPlan,
  countHtmlParagraphs,
  countHtmlWords,
  splitHtmlAfterParagraph,
} from '../../utils/articleAdLayout';
import { sanitizeHtml } from '../../utils/sanitizeHtml';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { APP_CONFIG } from '../../config/appConfig';

import { Language } from '../../types';
import { FinancialYmylNotice } from '../common/FinancialYmylNotice';
import { useArticleAnalyticsTracker } from '../../hooks/useArticleAnalyticsTracker';

interface PublicNewsDetailPageProps {
  slug: string;
  isPreviewMode?: boolean;
  onBack?: () => void;
  onNavigateToNews?: (slug: string) => void;
  onNavigateTab?: (tab: string) => void;
}

export const PublicNewsDetailPage: React.FC<PublicNewsDetailPageProps> = ({
  slug,
  isPreviewMode = false,
  onBack,
  onNavigateToNews,
  onNavigateTab
}) => {
  const { language, setLanguage, t } = useAppConfig();
  const [copied, setCopied] = useState(false);
  const [activeLang, setActiveLang] = useState<Language>(language);
  const [, setNewsSyncTick] = useState(0);
  const [syncSettled, setSyncSettled] = useState<boolean>(() => newsService.isServerSyncSettled());

  const isAr = activeLang === 'ar';

  const article = newsService.getNewsBySlug(slug);
  const relatedNews = newsService.getNews({ status: 'published' }).filter((n) => n.id !== article?.id).slice(0, 3);
  const ssrStatusCode =
    typeof window !== 'undefined' ? Number((window as any).__GP_SSR_INIT__?.statusCode || 200) : 200;
  const isWaitingForArticle = !article && !syncSettled && ssrStatusCode !== 404;

  useArticleAnalyticsTracker({
    articleId: article?.id || null,
    articleSlug: article?.slugAr || article?.slugEn || slug,
    articleTitle: article ? (isAr ? article.titleAr : article.titleEn || article.titleAr) : null,
    articleType: 'cms_news',
    disabled: isPreviewMode || !article || article.status !== 'published',
  });

  useEffect(() => {
    setActiveLang(language);
  }, [language]);

  useEffect(() => {
    const unsub = newsService.subscribe(() => {
      setNewsSyncTick((n) => n + 1);
      if (newsService.isServerSyncSettled()) {
        setSyncSettled(true);
      }
    });
    if (!newsService.isServerSyncSettled()) {
      void newsService.syncServerCmsArticles().finally(() => {
        setSyncSettled(true);
        setNewsSyncTick((n) => n + 1);
      });
    }
    return () => unsub();
  }, [slug]);

  useEffect(() => {
    const baseUrl = (APP_CONFIG.PRODUCTION_BASE_URL || 'https://goldpulselive.com').replace(/\/$/, '');

    if (!article) {
      if (isWaitingForArticle) {
        return;
      }
      updateHeadMetaData({
        title: isAr ? 'المقال غير موجود أو غير منشور' : 'Article Not Found or Unpublished',
        description: isAr
          ? 'عفواً، تعذر العثور على الخبر أو التقرير المالي المطلوب على منصة نبض الذهب مباشر.'
          : 'Sorry, the requested financial news article could not be found on GoldPulse Live.',
        noIndex: true,
        lang: activeLang,
      });
      return;
    }

    const currentIsAr = activeLang === 'ar';
    const title = currentIsAr ? article.titleAr : (article.titleEn || article.titleAr);
    const summary = currentIsAr ? article.summaryAr : (article.summaryEn || article.summaryAr);
    const canonicalSlug = currentIsAr ? article.slugAr : (article.slugEn || article.slugAr);
    const canonicalPath = buildLocalizedPath(`/news/${canonicalSlug}`, activeLang);
    const canonicalUrl = `${baseUrl}${canonicalPath}`;
    const safeCoverRel = normalizeEditorialCoverUrl(
      article.imageUrl,
      article.category,
      article.slugAr || article.slugEn || slug
    );
    const absImage = safeCoverRel.startsWith('http')
      ? safeCoverRel
      : `${baseUrl}${safeCoverRel.startsWith('/') ? safeCoverRel : `/${safeCoverRel || 'og-goldpulselive.png'}`}`;

    const resolvedSchemaType =
      (article as any).schemaType ||
      (article.seo?.schemaJsonLd?.['@type'] as string | undefined) ||
      (article.category === 'editorial-explainers' ? 'Article' : 'NewsArticle');

    const authorName = article.author || 'GoldPulse Live Editorial Desk';
    const isOrgAuthor = /goldprice|goldpulse|editorial|desk|research|فريق|تحرير|منصة/i.test(authorName);
    const authorEntity = isOrgAuthor
      ? { '@type': 'Organization', name: authorName, url: baseUrl }
      : { '@type': 'Person', name: authorName };

    const pubDate = article.publishedAt || article.createdAt;
    const modDate = article.updatedAt || pubDate;

    const articleSchema = {
      '@type': resolvedSchemaType,
      headline: title,
      description: summary,
      image: [absImage],
      datePublished: pubDate,
      dateModified: modDate,
      mainEntityOfPage: canonicalUrl,
      author: authorEntity,
      publisher: {
        '@type': 'Organization',
        name: 'GoldPulse Live',
        url: baseUrl,
        logo: {
          '@type': 'ImageObject',
          url: 'https://goldpulselive.com/assets/goldprice/processed/goldprice-gp-icon.png',
        },
      },
    };

    const breadcrumbSchema = {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: currentIsAr ? 'الرئيسية' : 'Home',
          item: `${baseUrl}${buildLocalizedPath('/', activeLang)}`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: currentIsAr ? 'الأخبار والتحليلات' : 'News & Analysis',
          item: `${baseUrl}${buildLocalizedPath('/news', activeLang)}`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: title,
          item: canonicalUrl,
        },
      ],
    };

    const hasDistinctEn = Boolean(
      article.titleEn &&
        article.contentEn &&
        article.contentEn.trim() &&
        article.contentEn !== article.contentAr
    );
    const availableLangs = hasDistinctEn ? ['ar', 'en'] : ['ar'];

    updateHeadMetaData({
      title,
      description: summary,
      canonicalUrl,
      lang: activeLang,
      availableLangs,
      ogImage: absImage,
      ogType: 'article',
      noIndex: isPreviewMode || article.status !== 'published',
      schemas: [articleSchema, breadcrumbSchema],
    });
  }, [article, activeLang, isAr, isPreviewMode, isWaitingForArticle]);

  if (isWaitingForArticle) {
    return (
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="max-w-4xl mx-auto px-4 py-12 space-y-6 bg-[#050506]"
        aria-busy="true"
      >
        <div className="h-8 w-3/4 rounded-2xl bg-[#111115] animate-pulse" />
        <div className="h-64 w-full rounded-3xl bg-[#0A0A0D] border border-white/10 animate-pulse" />
        <div className="space-y-3">
          <div className="h-4 w-full rounded bg-[#111115] animate-pulse" />
          <div className="h-4 w-5/6 rounded bg-[#111115] animate-pulse" />
          <div className="h-4 w-4/6 rounded bg-[#111115] animate-pulse" />
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="min-h-[60vh] flex flex-col items-center justify-center text-center p-8 space-y-4 bg-[#050506]"
      >
        <div className="p-4 rounded-3xl bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE]">
          <Building2 className="w-12 h-12" />
        </div>
        <h1 className="text-2xl font-black text-[#F5F6F8]">
          {isAr ? 'المقال غير موجود أو غير منشور' : 'Article Not Found or Unpublished'}
        </h1>
        <p className="text-sm text-[#8A8F99] max-w-md">
          {isAr
            ? `عفواً، تعذر العثور على الخبر المالي المطلوب برمز (${slug}). قد يكون قد تم تعديله أو أرشفته.`
            : `Sorry, the requested article with slug (${slug}) could not be found.`}
        </p>
        <button
          onClick={onBack || (() => window.history.back())}
          className="px-6 py-2.5 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition cursor-pointer"
        >
          {t('backToHome')}
        </button>
      </div>
    );
  }

  const displayTitle = isAr ? article.titleAr : (article.titleEn || article.titleAr);
  const displaySummary = isAr ? article.summaryAr : (article.summaryEn || article.summaryAr);
  const displayContent = isAr ? (article.contentAr || article.summaryAr) : (article.contentEn || article.summaryEn || article.contentAr || article.summaryAr);
  const safeDisplayContent = sanitizeHtml(displayContent || '');

  const sharePath = buildLocalizedPath(`/news/${isAr ? article.slugAr : (article.slugEn || article.slugAr)}`, activeLang);
  const shareUrl = typeof window !== 'undefined'
    ? `${window.location.origin}${sharePath}`
    : `${APP_CONFIG.PRODUCTION_BASE_URL || 'https://goldpulselive.com'}${sharePath}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareSocial = (platform: 'twitter' | 'whatsapp' | 'telegram' | 'facebook') => {
    const text = encodeURIComponent(displayTitle);
    const url = encodeURIComponent(shareUrl);

    let link = '';
    if (platform === 'twitter') link = `https://twitter.com/intent/tweet?text=${text}&url=${url}`;
    if (platform === 'whatsapp') link = `https://api.whatsapp.com/send?text=${text}%20${url}`;
    if (platform === 'telegram') link = `https://t.me/share/url?url=${url}&text=${text}`;
    if (platform === 'facebook') link = `https://www.facebook.com/sharer/sharer.php?u=${url}`;

    window.open(link, '_blank');
  };

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="max-w-4xl mx-auto space-y-8 my-6 px-4 text-[#F5F6F8]">
      
      {/* Preview Mode Banner if viewing in preview */}
      {isPreviewMode && (
        <div className="p-4 rounded-3xl bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8] flex items-center justify-between gap-4 shadow-lg">
          <div className="flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-[#D4D7DE] shrink-0" />
            <div>
              <span className="text-xs font-black block">{isAr ? 'وضع المعاينة قبل النشر (Preview Mode)' : 'Pre-Publish Preview Mode'}</span>
              <span className="text-[11px] text-[#B0B5BF]">
                {isAr ? 'حالة الخبر الحالية:' : 'Current status:'} <strong className="uppercase">{article.status}</strong> | ID: {article.id}
              </span>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full text-[10px] font-extrabold bg-[#C9A24B] text-[#050506] uppercase">
            Preview Draft
          </span>
        </div>
      )}

      {/* Top Header Navigation */}
      <div className="flex items-center justify-between gap-4">
        <button
          onClick={onBack || (() => window.history.back())}
          className="px-4 py-2 rounded-2xl bg-[#111115] border border-white/10 text-xs font-bold text-[#D4D7DE] hover:text-[#F5F6F8] hover:border-[#C9A24B] transition flex items-center gap-2 cursor-pointer shadow-sm"
        >
          {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{isAr ? 'العودة' : 'Back'}</span>
        </button>
      </div>

      {/* Main Article Card */}
      <article className="bg-[#0A0A0D] rounded-3xl border border-white/10 p-6 sm:p-10 shadow-2xl space-y-6">

        {/* Category & Metadata */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="px-3.5 py-1 rounded-full text-xs font-extrabold bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 uppercase">
              {isAr ? (article.categoryLabelAr || article.category) : (article.categoryLabelEn || article.category)}
            </span>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-mono bg-[#111115] text-[#B0B5BF] border border-white/10">
              {article.sourceType === 'ai_generated' ? 'GoldPulse Live Research' : 'Editorial CMS'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[#8A8F99] font-medium">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <time dateTime={article.publishedAt || article.createdAt}>
                {new Date(article.publishedAt || article.createdAt).toLocaleDateString(isAr ? 'ar-EG-u-nu-latn' : 'en-US')}
              </time>
            </span>
            {article.updatedAt && (
              <span className="flex items-center gap-1 text-[11px] text-[#B0B5BF]">
                <span>{isAr ? 'آخر تحديث:' : 'Updated:'}</span>
                <time dateTime={article.updatedAt}>
                  {new Date(article.updatedAt).toLocaleString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </time>
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>{article.readTimeMinutes || 3} {isAr ? 'دقائق قراءة' : 'min read'}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>{article.views || 100}</span>
            </span>
          </div>
        </div>

        {/* Title */}
        <h1 className="text-2xl sm:text-3xl font-black text-[#F5F6F8] leading-relaxed">
          {displayTitle}
        </h1>

        {/* Summary Blockquote */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#111115] border-r-4 border-l-0 rtl:border-r-4 rtl:border-l-0 ltr:border-l-4 ltr:border-r-0 border-[#C9A24B] text-sm font-medium text-[#D4D7DE] leading-relaxed">
          {displaySummary}
        </div>

        {/* Featured Cover Image (exact 1200x630 framing + dedicated clean editorial byline bar below image) */}
        <figure className="space-y-3">
          <div className="relative aspect-[1200/630] w-full rounded-3xl overflow-hidden border border-white/10 shadow-xl group bg-[#07080C]">
            <EditorialCoverImage
              src={article.imageUrl}
              alt={displayTitle}
              category={article.category}
              slug={article.slugAr || slug}
              loading="eager"
              className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700"
            />
          </div>
          <figcaption className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#111115] border border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#C9A24B] text-[#050506] font-black flex items-center justify-center text-xs shadow-md shrink-0">
                {article.author?.[0] || 'G'}
              </div>
              <div>
                <span className="text-xs font-black text-[#F5F6F8] block">{article.author}</span>
                <span className="text-[11px] text-[#B0B5BF]">{article.authorRole || (isAr ? 'مكتب التحليلات والأسواق — نبض الذهب مباشر' : 'GoldPulse Live Financial Analyst')}</span>
              </div>
            </div>
            <span className="text-[11px] font-mono text-[#8A8F99]">
              {isAr ? 'تغطية تحريرية موثقة • GoldPulse Live' : 'Verified Editorial Coverage • GoldPulse Live'}
            </span>
          </figcaption>
        </figure>

        {/* Main Article HTML / Formatted Paragraph Content */}
        {(() => {
          const plan = computeArticleAdPlan({
            wordCount: countHtmlWords(safeDisplayContent),
            paragraphOrSectionCount: countHtmlParagraphs(safeDisplayContent),
          });
          if (!plan.showInlineNative) {
            return (
              <>
                <div
                  className="prose prose-invert max-w-none text-sm sm:text-base leading-relaxed text-[#D4D7DE] space-y-4 pt-4"
                  dangerouslySetInnerHTML={{ __html: safeDisplayContent }}
                />
                {plan.showTopBanner && (
                  <div className="my-5">
                    <InContentNativeAd
                      slotKey={`article:news:${article.slugAr || slug}:slot-1`}
                      placement="content-slot-1"
                      variant="native-card"
                      nativeVariant="native"
                      priority={9}
                    />
                  </div>
                )}
              </>
            );
          }
          const { before, after } = splitHtmlAfterParagraph(safeDisplayContent, plan.inlineAfterIndex);
          return (
            <>
              <div
                className="prose prose-invert max-w-none text-sm sm:text-base leading-relaxed text-[#D4D7DE] space-y-4 pt-4"
                dangerouslySetInnerHTML={{ __html: before }}
              />
              <div className="my-5">
                <InContentNativeAd
                  slotKey={`article:news:${article.slugAr || slug}:slot-1`}
                  placement="content-slot-1"
                  variant="native-card"
                  nativeVariant="native"
                  priority={9}
                />
              </div>
              {after && (
                <div
                  className="prose prose-invert max-w-none text-sm sm:text-base leading-relaxed text-[#D4D7DE] space-y-4"
                  dangerouslySetInnerHTML={{ __html: after }}
                />
              )}
            </>
          );
        })()}

        {/* SEO Keywords & Tags */}
        {article.seo && article.seo.keywordsAr && article.seo.keywordsAr.length > 0 && (
          <div className="pt-6 border-t border-white/10 space-y-2">
            <span className="text-xs font-bold text-[#8A8F99] flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>{isAr ? 'الكلمات المفتاحية والـ SEO Tags:' : 'SEO Keywords:'}</span>
            </span>
            <div className="flex flex-wrap gap-2">
              {(isAr ? article.seo.keywordsAr : article.seo.keywordsEn).map((tag, idx) => (
                <span
                  key={idx}
                  className="px-3 py-1 rounded-xl bg-[#111115] text-xs text-[#D4D7DE] border border-white/10"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Share & Copy Bar */}
        <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="text-xs font-bold text-[#F5F6F8] flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#D4D7DE]" />
            <span>{isAr ? 'مشاركة الخبر المالي مع المتابعين:' : 'Share Financial News:'}</span>
          </span>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={handleCopyLink}
              className="px-3 py-1.5 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-xs font-bold text-[#D4D7DE] border border-white/10 flex items-center gap-1.5 transition cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#F5F6F8]" /> : <Copy className="w-3.5 h-3.5 text-[#D4D7DE]" />}
              <span>{copied ? (isAr ? 'تم النسخ!' : 'Copied!') : (isAr ? 'نسخ الرابط' : 'Copy Link')}</span>
            </button>

            <button
              onClick={() => handleShareSocial('twitter')}
              className="p-2 rounded-xl bg-[#0A0A0D] hover:border-[#C9A24B]/50 text-[#D4D7DE] hover:text-[#F5F6F8] border border-white/10 transition cursor-pointer text-xs font-black"
              title="Share on X / Twitter"
            >
              X
            </button>
            <button
              onClick={() => handleShareSocial('whatsapp')}
              className="p-2 rounded-xl bg-[#0A0A0D] hover:border-[#C9A24B]/50 text-[#D4D7DE] hover:text-[#F5F6F8] border border-white/10 transition cursor-pointer text-xs font-black"
              title="Share on WhatsApp"
            >
              WA
            </button>
            <button
              onClick={() => handleShareSocial('telegram')}
              className="p-2 rounded-xl bg-[#0A0A0D] hover:border-[#C9A24B]/50 text-[#D4D7DE] hover:text-[#F5F6F8] border border-white/10 transition cursor-pointer text-xs font-black"
              title="Share on Telegram"
            >
              TG
            </button>
          </div>
        </div>

      </article>

      {/* YMYL Editorial Transparency & Contextual Navigation */}
      <FinancialYmylNotice variant="news" />

      <div className="rounded-2xl border border-white/10 bg-[#0A0A0D] p-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="font-bold text-[#8A8F99]">
          {isAr ? 'روابط متابعة ذات صلة:' : 'Explore Live Benchmarks:'}
        </span>
        <a
          href={buildLocalizedPath('/gold-prices/egypt', activeLang)}
          className="px-3 py-1 rounded-xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/50 text-[#D4D7DE] hover:text-[#F5F6F8] font-bold transition"
        >
          {isAr ? 'أسعار الذهب في مصر' : 'Egypt Gold Prices'}
        </a>
        <a
          href={buildLocalizedPath('/gold-prices/saudi-arabia', activeLang)}
          className="px-3 py-1 rounded-xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/50 text-[#D4D7DE] hover:text-[#F5F6F8] font-bold transition"
        >
          {isAr ? 'أسعار الذهب في السعودية' : 'Saudi Gold Prices'}
        </a>
        <a
          href={buildLocalizedPath('/tools/gold-making-fee', activeLang)}
          className="px-3 py-1 rounded-xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/50 text-[#D4D7DE] hover:text-[#F5F6F8] font-bold transition"
        >
          {isAr ? 'حاسبة الذهب والمصنعية' : 'Making-Fee Calculator'}
        </a>
        <a
          href={buildLocalizedPath('/editorial-policy', activeLang)}
          className="px-3 py-1 rounded-xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/50 text-[#D4D7DE] hover:text-[#F5F6F8] font-bold transition"
        >
          {isAr ? 'السياسة التحريرية' : 'Editorial Policy'}
        </a>
      </div>

      {/* End Article In-Content Ad Slot #2 (length-gated) */}
      {(() => {
        const endWords = countHtmlWords(safeDisplayContent);
        const endPlan = computeArticleAdPlan({
          wordCount: endWords,
          paragraphOrSectionCount: countHtmlParagraphs(safeDisplayContent),
        });
        return endPlan.showBottomBanner ? (
          <InContentNativeAd
            slotKey={`article:news:${article.slugAr || slug}:slot-2`}
            placement="content-slot-2"
            variant="native-card"
            nativeVariant="native_banner"
            priority={7}
          />
        ) : null;
      })()}

      {/* Related News Section */}
      {relatedNews.length > 0 && (
        <div className="space-y-4 pt-6">
          <h3 className="text-lg font-black text-[#F5F6F8] flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#D4D7DE]" />
            <span>{isAr ? 'أخبار وتقارير اقتصادية ذات صلة:' : 'Related Financial News:'}</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {relatedNews.map((rel) => (
              <div
                key={rel.id}
                onClick={() => {
                  if (onNavigateToNews) onNavigateToNews(rel.slugAr);
                  else window.location.href = buildLocalizedPath(`/news/${rel.slugAr}`, activeLang);
                }}
                className="bg-[#0A0A0D] p-4 rounded-3xl border border-white/10 hover:border-[#C9A24B]/55 shadow-lg transition cursor-pointer space-y-3 group"
              >
                <img
                  src={rel.imageUrl}
                  alt={isAr ? rel.titleAr : (rel.titleEn || rel.titleAr)}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-32 object-cover rounded-2xl group-hover:scale-105 transition-transform"
                />
                <span className="text-[10px] font-extrabold text-[#D4D7DE] uppercase">
                  {rel.category}
                </span>
                <h4 className="text-xs font-black text-[#F5F6F8] line-clamp-2 leading-relaxed">
                  {isAr ? rel.titleAr : (rel.titleEn || rel.titleAr)}
                </h4>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
};
