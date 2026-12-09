import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  ExternalLink,
  FolderOpen,
  Layers,
  Link2,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { InContentNativeAd } from '../ads/InContentNativeAd';
import { computeArticleAdPlan, countHtmlWords } from '../../utils/articleAdLayout';
import { useLanguage } from '../../providers/AppConfigProvider';
import { resolveApiUrl } from '../../services/capacitorRuntimeBridge';
import { useArticleAnalyticsTracker } from '../../hooks/useArticleAnalyticsTracker';

interface EncyclopediaHubAndArticleProps {
  mode: 'hub' | 'category' | 'article' | 'preview';
  categorySlug?: string;
  subCategorySlug?: string;
  articleSlug?: string;
  onNavigatePath: (path: string) => void;
}

const DIFFICULTY_LABELS: Record<string, { ar: string; badgeCls: string }> = {
  beginner: { ar: 'مبتدئ', badgeCls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  intermediate: { ar: 'متوسط', badgeCls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  advanced: { ar: 'متقدم', badgeCls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
};

export const EncyclopediaHubAndArticle: React.FC<EncyclopediaHubAndArticleProps> = ({
  mode,
  categorySlug,
  subCategorySlug,
  articleSlug,
  onNavigatePath,
}) => {
  const { language } = useLanguage();
  const isAr = language === 'ar';
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [articles, setArticles] = useState<any[]>([]);
  const [totalArticles, setTotalArticles] = useState<number>(0);
  const [articleData, setArticleData] = useState<any | null>(null);
  const [relatedArticles, setRelatedArticles] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  useArticleAnalyticsTracker({
    articleId: articleData?.id || null,
    articleSlug: articleData?.slug || articleSlug || null,
    articleTitle: articleData?.title || null,
    articleType: 'encyclopedia',
    disabled: mode !== 'article' || !articleData,
  });

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        if (mode === 'article' || mode === 'preview') {
          const slugEnc = encodeURIComponent(articleSlug || '');
          const token =
            localStorage.getItem('goldpulse_admin_token') ||
            localStorage.getItem('goldpulse_auth_token') ||
            localStorage.getItem('gp_token') ||
            '';
          const endpoint =
            mode === 'preview'
              ? `/api/encyclopedia/preview/${slugEnc}`
              : `/api/encyclopedia/articles/${slugEnc}`;
          const res = await fetch(endpoint, {
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          });
          const data = await res.json();
          if (cancelled) return;
          if (!res.ok || !data?.article) {
            setErrorMsg(data?.error || 'المقال غير متاح حالياً أو لا يزال قيد المراجعة التحريرية.');
            setArticleData(null);
          } else {
            setArticleData(data.article);
            setRelatedArticles(Array.isArray(data.related) ? data.related : []);
            setCategories(data.category ? [data.category] : []);
          }
        } else {
          const params = new URLSearchParams();
          if (categorySlug) params.set('category', categorySlug);
          if (subCategorySlug) params.set('subCategory', subCategorySlug);
          if (difficultyFilter !== 'all') params.set('difficulty', difficultyFilter);
          if (searchTerm.trim()) params.set('q', searchTerm.trim());
          params.set('limit', '24');

          const [catRes, artRes] = await Promise.all([
            fetch('/api/encyclopedia/categories'),
            fetch(`/api/encyclopedia/articles?${params.toString()}`),
          ]);
          const [catJson, artJson] = await Promise.all([catRes.json(), artRes.json()]);
          if (cancelled) return;
          setCategories(Array.isArray(catJson?.categories) ? catJson.categories : []);
          setArticles(Array.isArray(artJson?.items) ? artJson.items : []);
          setTotalArticles(Number(artJson?.total || 0));
        }
      } catch {
        if (!cancelled) setErrorMsg('تعذر تحميل بيانات الموسوعة المالية.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadData();
    return () => {
      cancelled = true;
    };
  }, [mode, categorySlug, subCategorySlug, articleSlug, difficultyFilter, searchTerm]);

  const activeCategory = categories.find(
    (c) => c.slug === categorySlug || c.id === categorySlug
  );
  const activeSub = activeCategory?.subCategories?.find(
    (s: any) => s.slug === subCategorySlug || s.id === subCategorySlug
  );

  // =========================================================================
  // RENDER SINGLE ARTICLE / DRAFT PREVIEW VIEW
  // =========================================================================
  if (mode === 'article' || mode === 'preview') {
    if (loading) {
      return (
        <div className="max-w-4xl mx-auto py-16 text-center text-sm text-[#B0B5BF] dir-rtl">
          جارٍ تحميل المقال التعليمي من الموسوعة...
        </div>
      );
    }

    if (errorMsg || !articleData) {
      return (
        <div className="max-w-3xl mx-auto py-12 px-4 dir-rtl text-right space-y-5">
          <div className="goldprice-panel rounded-3xl p-8 text-center space-y-4">
            <AlertTriangle className="w-10 h-10 text-[#C9A24B] mx-auto" />
            <h1 className="text-xl font-black text-[#F5F6F8]">المحتوى غير متاح للعرض العام</h1>
            <p className="text-sm text-[#B0B5BF]">{errorMsg}</p>
            <button
              type="button"
              onClick={() => onNavigatePath('/library')}
              className="px-5 py-2.5 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs cursor-pointer"
            >
              العودة إلى الموسوعة المالية
            </button>
          </div>
        </div>
      );
    }

    const diffBadge = DIFFICULTY_LABELS[articleData.difficultyLevel] || DIFFICULTY_LABELS.beginner;

    return (
      <article className="max-w-5xl mx-auto py-6 sm:py-10 px-3 sm:px-6 space-y-6 dir-rtl text-right font-['Cairo',sans-serif]">
        {/* Breadcrumb */}
        <nav className="flex flex-wrap items-center gap-2 text-xs text-[#8A8F99]">
          <button type="button" onClick={() => onNavigatePath('/')} className="hover:text-[#F5F6F8] cursor-pointer">
            {isAr ? 'الرئيسية' : 'Home'}
          </button>
          <ChevronLeft className="w-3.5 h-3.5" />
          <button type="button" onClick={() => onNavigatePath('/library')} className="hover:text-[#F5F6F8] cursor-pointer">
            {isAr ? 'الموسوعة المالية' : 'Financial Encyclopedia'}
          </button>
          {categories[0] && (
            <>
              <ChevronLeft className="w-3.5 h-3.5" />
              <button
                type="button"
                onClick={() => onNavigatePath(`/library/category/${categories[0].slug}`)}
                className="hover:text-[#F5F6F8] cursor-pointer"
              >
                {categories[0].nameAr}
              </button>
            </>
          )}
          <ChevronLeft className="w-3.5 h-3.5" />
          <span className="text-[#D4D7DE] font-bold truncate max-w-[260px]">{articleData.title}</span>
        </nav>

        {mode === 'preview' && (
          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200 flex items-center justify-between gap-3">
            <span className="font-bold">
              وضع المعاينة الإدارية — الحالة الحالية: <span className="font-mono">{articleData.status}</span> (غير مفهرس للعموم)
            </span>
          </div>
        )}

        {/* Article Header */}
        <header className="goldprice-panel rounded-3xl p-5 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className={`px-2.5 py-1 rounded-full border font-bold ${diffBadge.badgeCls}`}>
              المستوى: {diffBadge.ar}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#111115] border border-white/15 text-[#D4D7DE] flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#C9A24B]" />
              <span>{articleData.readingTimeMinutes} دقائق قراءة ({articleData.wordCount} كلمة)</span>
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#111115] border border-white/15 text-[#D4D7DE] flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#C9A24B]" />
              <span>آخر مراجعة: {articleData.lastReviewedAt}</span>
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-[#F5F6F8] leading-snug">
            {articleData.title}
          </h1>

          {/* Educational Disclaimer */}
          <div className="p-3.5 rounded-2xl bg-[#0C0D12] border border-[#C9A24B]/30 flex items-start gap-2.5 text-xs text-[#C8CBD2]">
            <ShieldCheck className="w-4 h-4 text-[#C9A24B] shrink-0 mt-0.5" />
            <p className="leading-relaxed">{articleData.educationalDisclaimer}</p>
          </div>

          {/* Hero WebP + AVIF Visual */}
          {articleData.heroWebpUrl && (
            <figure className="space-y-2 pt-1">
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#07080B]">
                <picture>
                  {articleData.heroAvifUrl && (
                    <source srcSet={resolveApiUrl(articleData.heroAvifUrl)} type="image/avif" />
                  )}
                  <img
                    src={resolveApiUrl(articleData.heroWebpUrl)}
                    alt={articleData.imageAltText || articleData.title}
                    className="w-full aspect-video object-cover"
                    loading="eager"
                  />
                </picture>
              </div>
              <figcaption className="text-[11px] text-[#8A8F99] flex items-center justify-between">
                <span>{articleData.imageAltText}</span>
                <span className="font-mono">{articleData.imageAttribution}</span>
              </figcaption>
            </figure>
          )}
        </header>

        {/* Table of Contents */}
        {Array.isArray(articleData.sections) && articleData.sections.length > 0 && (
          <div className="goldprice-card rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-black text-[#C9A24B] flex items-center gap-2">
              <Layers className="w-4 h-4" />
              <span>{isAr ? 'محاور الدليل التعليمي' : 'Guide Table of Contents'}</span>
            </h2>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-[#D4D7DE]">
              {articleData.sections.map((sec: any) => (
                <li key={sec.id}>
                  <a href={`#${sec.id}`} className="hover:text-[#C9A24B] transition-colors flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C9A24B]" />
                    <span>{sec.h2}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Introduction & Body Sections */}
        <div className="goldprice-panel rounded-3xl p-5 sm:p-8 space-y-7 text-[#E2E4EA] leading-relaxed">
          <p className="text-sm sm:text-base font-medium leading-loose text-[#F5F6F8]">
            {articleData.introduction}
          </p>

          {(articleData.sections || []).map((sec: any, secIdx: number) => {
            const libWords =
              Number(articleData.wordCount) ||
              countHtmlWords(
                `${articleData.introduction || ''} ${(articleData.sections || [])
                  .map((s: any) => `${s.h2 || ''} ${(s.paragraphs || []).join(' ')}`)
                  .join(' ')}`
              );
            const libPlan = computeArticleAdPlan({
              wordCount: libWords,
              paragraphOrSectionCount: (articleData.sections || []).length,
            });
            return (
              <React.Fragment key={sec.id}>
                <section id={sec.id} className="space-y-4 pt-4 border-t border-white/10">
              <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">{sec.h2}</h2>
              {(sec.paragraphs || []).map((p: string, idx: number) => (
                <p key={idx} className="text-sm leading-loose text-[#C8CBD2]">
                  {p}
                </p>
              ))}
              {(sec.h3s || []).map((h3: any, hIdx: number) => (
                <div key={hIdx} className="pr-4 border-r-2 border-[#C9A24B]/40 space-y-2">
                  <h3 className="text-sm sm:text-base font-bold text-[#F5C443]">{h3.title}</h3>
                  {(h3.paragraphs || []).map((hp: string, pIdx: number) => (
                    <p key={pIdx} className="text-sm leading-loose text-[#B0B5BF]">
                      {hp}
                    </p>
                  ))}
                </div>
              ))}
                </section>
                {libPlan.showInlineNative && secIdx === libPlan.inlineAfterIndex && (
                  <InContentNativeAd
                    slotKey={`article:library:${articleData.slug}:slot-1`}
                    placement="content-slot-1"
                    variant="native-card"
                    nativeVariant="native"
                    priority={9}
                  />
                )}
              </React.Fragment>
            );
          })}

          {/* Illustrative Educational Examples */}
          {Array.isArray(articleData.examples) && articleData.examples.length > 0 && (
            <section className="space-y-4 pt-4 border-t border-white/10">
              <h2 className="text-lg sm:text-xl font-black text-[#C9A24B] flex items-center gap-2">
                <Sparkles className="w-5 h-5" />
                <span>أمثلة تعليمية تطبيقية (بأرقام افتراضية للتوضيح)</span>
              </h2>
              {articleData.examples.map((ex: any) => (
                <div key={ex.id} className="p-5 rounded-2xl bg-[#0C0D12] border border-[#C9A24B]/30 space-y-3">
                  <h3 className="text-sm font-black text-[#F5F6F8]">{ex.title}</h3>
                  <p className="text-xs sm:text-sm text-[#D4D7DE] leading-relaxed">{ex.scenario}</p>
                  <ul className="space-y-1.5 text-xs text-[#B0B5BF] list-disc list-inside">
                    {(ex.steps || []).map((st: string, sIdx: number) => (
                      <li key={sIdx}>{st}</li>
                    ))}
                  </ul>
                  <div className="p-2.5 rounded-xl bg-white/5 text-xs font-bold text-emerald-300">
                    الخلاصة التطبيقية: {ex.takeaway}
                  </div>
                </div>
              ))}
            </section>
          )}

          {/* FAQ Accordion */}
          {Array.isArray(articleData.faqs) && articleData.faqs.length > 0 && (
            <section className="space-y-3 pt-4 border-t border-white/10">
              <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">الأسئلة الشائعة</h2>
              <div className="space-y-2.5">
                {articleData.faqs.map((fq: any, idx: number) => {
                  const isOpen = openFaqIdx === idx;
                  return (
                    <div key={idx} className="rounded-2xl bg-[#0C0D12] border border-white/10 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                        className="w-full p-4 flex items-center justify-between text-right text-xs sm:text-sm font-bold text-[#F5F6F8] cursor-pointer"
                      >
                        <span>{fq.question}</span>
                        {isOpen ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
                      </button>
                      {isOpen && (
                        <div className="px-4 pb-4 text-xs sm:text-sm text-[#B0B5BF] leading-relaxed border-t border-white/5 pt-3">
                          {fq.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Conclusion */}
          <section className="space-y-2 pt-4 border-t border-white/10">
            <h2 className="text-lg font-black text-[#F5F6F8]">{isAr ? 'الخلاصة' : 'Conclusion'}</h2>
            <p className="text-sm text-[#D4D7DE] leading-loose">{articleData.conclusion}</p>
          </section>

          {/* Verified Sources & Internal Links */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-white/10">
            <div className="p-4 rounded-2xl bg-[#0C0D12] border border-white/10 space-y-2.5">
              <h3 className="text-xs font-black text-[#C9A24B] flex items-center gap-1.5">
                <Link2 className="w-4 h-4" />
                <span>{isAr ? 'روابط وأدوات ذات صلة' : 'Related Tools & Links'}</span>
              </h3>
              <div className="space-y-1.5">
                {(articleData.internalLinks || []).map((lnk: any, i: number) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onNavigatePath(lnk.url)}
                    className="w-full text-right text-xs text-[#D4D7DE] hover:text-[#C9A24B] flex items-center justify-between py-1 cursor-pointer"
                  >
                    <span>{lnk.label}</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#0C0D12] border border-white/10 space-y-2.5">
              <h3 className="text-xs font-black text-[#C9A24B]">{isAr ? 'المصادر المرجعية وتاريخ الرجوع' : 'References & Access Date'}</h3>
              <ul className="space-y-2 text-xs">
                {(articleData.sources || []).map((src: any, i: number) => (
                  <li key={i} className="space-y-0.5">
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#F5F6F8] hover:text-[#C9A24B] font-bold inline-flex items-center gap-1"
                    >
                      <span>{src.title}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <div className="text-[11px] text-[#8A8F99]">
                      {src.publisher} • {isAr ? 'تاريخ الرجوع:' : 'Accessed:'} <span className="font-mono">{src.accessedAt}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Article In-Content Ad Slot #2 (size-gated) */}
        {(() => {
          const libWords =
            Number(articleData.wordCount) ||
            countHtmlWords(
              `${articleData.introduction || ''} ${(articleData.sections || [])
                .map((s: any) => `${s.h2 || ''} ${(s.paragraphs || []).join(' ')}`)
                .join(' ')}`
            );
          const libPlan = computeArticleAdPlan({
            wordCount: libWords,
            paragraphOrSectionCount: (articleData.sections || []).length,
          });
          return libPlan.showBottomBanner ? (
            <InContentNativeAd
              slotKey={`article:library:${articleData.slug}:slot-2`}
              placement="content-slot-2"
              variant="native-card"
              nativeVariant="native_banner"
              priority={7}
            />
          ) : null;
        })()}

        {/* Related Articles */}
        {relatedArticles.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-base font-black text-[#F5F6F8]">
              {isAr ? 'مقالات دائمة ذات صلة' : 'Related Evergreen Articles'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {relatedArticles.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onNavigatePath(`/library/${rel.slug}`)}
                  className="goldprice-card rounded-2xl p-3 text-right space-y-2 hover:border-[#C9A24B]/40 transition-all cursor-pointer"
                >
                  <img
                    src={rel.thumbWebpUrl}
                    alt={rel.title}
                    className="w-full h-28 object-cover rounded-xl"
                    loading="lazy"
                  />
                  <div className="text-xs font-bold text-[#F5F6F8] line-clamp-2">{rel.title}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </article>
    );
  }

  // =========================================================================
  // RENDER HUB (/library) OR CATEGORY ARCHIVE (/library/category/:slug)
  // =========================================================================
  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className={`max-w-7xl mx-auto py-6 sm:py-10 px-3 sm:px-6 space-y-7 ${isAr ? 'text-right font-[\'Cairo\',sans-serif]' : 'text-left font-sans'}`}>
      {/* Breadcrumb for Category mode */}
      {mode === 'category' && (
        <nav className="flex flex-wrap items-center gap-2 text-xs text-[#8A8F99]">
          <button type="button" onClick={() => onNavigatePath('/')} className="hover:text-[#F5F6F8] cursor-pointer">
            {isAr ? 'الرئيسية' : 'Home'}
          </button>
          <ChevronLeft className="w-3.5 h-3.5" />
          <button type="button" onClick={() => onNavigatePath('/library')} className="hover:text-[#F5F6F8] cursor-pointer">
            {isAr ? 'الموسوعة المالية' : 'Financial Encyclopedia'}
          </button>
          {activeCategory && (
            <>
              <ChevronLeft className="w-3.5 h-3.5" />
              <button
                type="button"
                onClick={() => onNavigatePath(`/library/category/${activeCategory.slug}`)}
                className="hover:text-[#F5F6F8] cursor-pointer font-bold text-[#F5F6F8]"
              >
                {activeCategory.nameAr}
              </button>
            </>
          )}
          {activeSub && (
            <>
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="text-[#C9A24B] font-bold">{activeSub.nameAr}</span>
            </>
          )}
        </nav>
      )}

      {/* Hero Header */}
      <section className="goldprice-panel rounded-3xl p-6 sm:p-9 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/35 text-[#C9A24B] text-xs font-bold">
              <BookOpen className="w-3.5 h-3.5" />
              <span>الموسوعة المعرفية المستقلة — نبض الذهب مباشر</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-[#F5F6F8]">
              {activeSub
                ? activeSub.nameAr
                : activeCategory
                ? activeCategory.nameAr
                : 'الموسوعة المالية والاقتصادية الدائمة'}
            </h1>
            <p className="text-xs sm:text-sm text-[#B0B5BF] leading-relaxed">
              {activeSub
                ? activeSub.descriptionAr
                : activeCategory
                ? activeCategory.descriptionAr
                : 'مرجع تعليمي منظم يغطي 14 مجالاً رئيسياً في الذهب والمعادن، الفوركس، التحليل الفني والأساسي، الاقتصاد الكلي، إدارة المخاطر، والأسواق العربية والعالمية.'}
            </p>
          </div>
        </div>

        {/* Search & Difficulty Controls */}
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8A8F99] absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث داخل أدلة ومصطلحات الموسوعة..."
              className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-[#F5F6F8] focus:border-[#C9A24B] outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {['all', 'beginner', 'intermediate', 'advanced'].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setDifficultyFilter(lvl)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  difficultyFilter === lvl
                    ? 'bg-[#C9A24B]/15 border-[#C9A24B]/45 text-[#F5F6F8]'
                    : 'bg-[#0A0A0D] border-white/10 text-[#8A8F99]'
                }`}
              >
                {lvl === 'all' ? 'الكل' : DIFFICULTY_LABELS[lvl].ar}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Subcategories Strip if inside Category Archive */}
      {activeCategory && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigatePath(`/library/category/${activeCategory.slug}`)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              !subCategorySlug
                ? 'bg-[#C9A24B]/15 border-[#C9A24B]/45 text-[#F5F6F8]'
                : 'bg-[#0A0A0D] border-white/10 text-[#B0B5BF]'
            }`}
          >
            كل الأقسام الفرعية ({activeCategory.publishedCount || 0})
          </button>
          {(activeCategory.subCategories || []).map((sub: any) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => onNavigatePath(`/library/category/${activeCategory.slug}/${sub.slug}`)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                subCategorySlug === sub.slug
                  ? 'bg-[#C9A24B]/15 border-[#C9A24B]/45 text-[#F5F6F8]'
                  : 'bg-[#0A0A0D] border-white/10 text-[#B0B5BF]'
              }`}
            >
              {sub.nameAr} ({sub.publishedCount || 0})
            </button>
          ))}
        </div>
      )}

      {/* 14 Main Categories Directory on Hub */}
      {mode === 'hub' && categories.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-black text-[#F5F6F8] flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-[#C9A24B]" />
            <span>التصنيفات الرئيسية والفرعية (14 قسماً)</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="goldprice-card rounded-2xl p-5 flex flex-col justify-between space-y-4 hover:border-[#C9A24B]/40 transition-all"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-[#C9A24B] font-bold">#{cat.order}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] bg-white/5 border border-white/10 text-[#B0B5BF]">
                      {cat.publishedCount} منشور
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigatePath(`/library/category/${cat.slug}`)}
                    className="text-base font-black text-[#F5F6F8] hover:text-[#C9A24B] text-right cursor-pointer"
                  >
                    {cat.nameAr}
                  </button>
                  <p className="text-xs text-[#8A8F99] leading-relaxed">{cat.descriptionAr}</p>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/5">
                  {(cat.subCategories || []).map((sub: any) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => onNavigatePath(`/library/category/${cat.slug}/${sub.slug}`)}
                      className="px-2.5 py-1 rounded-lg bg-[#0A0A0D] border border-white/10 text-[10px] text-[#B0B5BF] hover:border-[#C9A24B]/40 hover:text-[#F5F6F8] cursor-pointer"
                    >
                      {sub.nameAr}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <InContentNativeAd
        slotKey={`page:library:${categorySlug || 'hub'}:slot-1`}
        placement="content-slot-1"
        variant="native-card"
        nativeVariant="native_banner"
        priority={8}
      />

      {/* Published Articles Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black text-[#F5F6F8]">
            {isAr ? `المقالات والأدلة المنشورة (${totalArticles})` : `Published Articles & Guides (${totalArticles})`}
          </h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-[#8A8F99]">
            {isAr ? 'جارٍ تحميل المقالات...' : 'Loading articles...'}
          </div>
        ) : articles.length === 0 ? (
          <div className="goldprice-panel rounded-2xl p-6 text-center space-y-2">
            <p className="text-sm font-bold text-[#F5F6F8]">
              {isAr
                ? 'لا توجد مقالات منشورة علنياً في هذا القسم حتى الآن'
                : 'No published articles in this category yet'}
            </p>
            <p className="text-xs text-[#8A8F99]">
              {isAr
                ? 'المقالات الجديدة تبدأ دائماً كمسودات (Draft) ولا تظهر للعموم أو لفهرسة محركات البحث إلا بعد اجتياز بوابة الجودة والحقائق والاعتماد التحريري الصريح.'
                : 'New guides start as drafts and are published only after passing editorial review and fact verification.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {articles.map((art) => (
              <button
                key={art.id}
                type="button"
                onClick={() => onNavigatePath(`/library/${art.slug}`)}
                className={`goldprice-card rounded-2xl p-4 ${isAr ? 'text-right' : 'text-left'} space-y-3 hover:border-[#C9A24B]/45 transition-all cursor-pointer flex flex-col justify-between`}
              >
                <div className="space-y-3">
                  {art.thumbWebpUrl && (
                    <picture>
                      {art.thumbAvifUrl && (
                        <source srcSet={resolveApiUrl(art.thumbAvifUrl)} type="image/avif" />
                      )}
                      <img
                        src={resolveApiUrl(art.thumbWebpUrl)}
                        alt={art.imageAltText || art.title}
                        className="w-full aspect-video object-cover rounded-xl border border-white/10"
                        loading="lazy"
                      />
                    </picture>
                  )}
                  <div className="flex items-center justify-between text-[10px] text-[#8A8F99]">
                    <span>{DIFFICULTY_LABELS[art.difficultyLevel]?.ar || (isAr ? 'تعليمي' : 'Guide')}</span>
                    <span>{art.readingTimeMinutes} {isAr ? 'د قراءة' : 'min read'}</span>
                  </div>
                  <h3 className="text-sm font-black text-[#F5F6F8] leading-snug line-clamp-2">
                    {art.title}
                  </h3>
                  <p className="text-xs text-[#8A8F99] line-clamp-2 leading-relaxed">
                    {art.introduction}
                  </p>
                </div>
                <div className="pt-2 border-t border-white/5 text-[11px] font-bold text-[#C9A24B] flex items-center justify-between">
                  <span>{isAr ? 'قراءة الدليل الكامل' : 'Read Full Guide'}</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <InContentNativeAd
        slotKey={`page:library:${categorySlug || 'hub'}:slot-2`}
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />
    </div>
  );
};
