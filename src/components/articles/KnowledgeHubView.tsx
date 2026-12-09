import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Search,
  ChevronLeft,
  ChevronRight,
  Clock,
  Calendar,
  ShieldCheck,
  ExternalLink,
  CheckCircle2,
  Coins,
  Globe,
  Bitcoin,
} from 'lucide-react';
import {
  ALL_KNOWLEDGE_ARTICLES,
  findKnowledgeArticleBySlug,
  type KnowledgeCategory,
} from '../../data/articles';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { updateHeadMetaData } from '../../utils/seo';
import { ga4Service } from '../../services/ga4Service';
import { InContentNativeAd } from '../ads/InContentNativeAd';
import { useArticleAnalyticsTracker } from '../../hooks/useArticleAnalyticsTracker';

interface KnowledgeHubViewProps {
  articleSlug?: string;
  onNavigatePath: (path: string) => void;
}

export const KnowledgeHubView: React.FC<KnowledgeHubViewProps> = ({
  articleSlug,
  onNavigatePath,
}) => {
  const { language, dir } = useAppConfig();
  const isAr = language === 'ar';
  const Chevron = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const [categoryFilter, setCategoryFilter] = useState<KnowledgeCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const article = useMemo(() => findKnowledgeArticleBySlug(articleSlug), [articleSlug]);

  useArticleAnalyticsTracker({
    articleId: article ? `knowledge:${article.slug}` : null,
    articleSlug: article?.slug || null,
    articleTitle: article ? (isAr ? article.titleAr : article.titleEn) : null,
    articleType: 'knowledge',
    disabled: !article,
  });

  useEffect(() => {
    if (article) {
      ga4Service.trackArticleEngagement(article.slug, article.category, 'view_article');
      updateHeadMetaData({
        title: isAr ? article.titleAr : article.titleEn,
        description: isAr ? article.metaDescriptionAr : article.metaDescriptionEn,
        canonicalUrl: `https://goldpulselive.com${buildLocalizedPath(`/articles/${article.slug}`, language)}`,
        ogType: 'article',
        lang: language,
      });
    } else {
      ga4Service.trackArticleEngagement('hub', categoryFilter, 'view_hub');
    }
  }, [article?.slug, categoryFilter, isAr, language]);

  const navigate = (path: string) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    ga4Service.trackInternalNavigation(path, 'knowledge_hub');
    onNavigatePath(path);
  };

  const categoryLabel = (cat: KnowledgeCategory) => {
    if (cat === 'gold') return isAr ? 'مقالات الذهب' : 'Gold Guides';
    if (cat === 'forex') return isAr ? 'مقالات الفوركس' : 'Forex Guides';
    return isAr ? 'العملات الرقمية' : 'Crypto Guides';
  };

  if (article) {
    const title = isAr ? article.titleAr : article.titleEn;
    const intro = isAr ? article.introAr : article.introEn;
    const sections = isAr ? article.sectionsAr : article.sectionsEn;
    const table = isAr ? article.tableAr : article.tableEn;
    const faqs = isAr ? article.faqsAr : article.faqsEn;
    const relatedArticles = ALL_KNOWLEDGE_ARTICLES.filter(
      (item) => item.category === article.category && item.slug !== article.slug
    ).slice(0, 4);

    return (
      <article dir={dir} className="max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-8 space-y-6 animate-fadeIn">
        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[#8A8F99]">
          <a href={buildLocalizedPath('/', language)} onClick={navigate('/')} className="hover:text-[#F5F6F8]">
            {isAr ? 'الرئيسية' : 'Home'}
          </a>
          <Chevron className="w-3.5 h-3.5" />
          <a href={buildLocalizedPath('/articles', language)} onClick={navigate('/articles')} className="hover:text-[#F5F6F8]">
            {isAr ? 'مكتبة المقالات' : 'Articles'}
          </a>
          <Chevron className="w-3.5 h-3.5" />
          <span className="text-[#DFBE6F] font-bold truncate max-w-[260px] sm:max-w-md">{title}</span>
        </nav>

        {/* Article Hero Card */}
        <header className="goldprice-panel rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="px-3 py-1 rounded-full bg-[#16130C] border border-[#C9A24B]/40 text-xs font-black text-[#DFBE6F]">
              {categoryLabel(article.category)}
            </span>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#8A8F99]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#C9A24B]" />
                <span>
                  {isAr ? 'نُشر:' : 'Published:'} {article.publishedAt} &bull; {isAr ? 'تحديث:' : 'Updated:'} {article.updatedAt}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#C9A24B]" />
                <span>{article.readingTimeMin} {isAr ? 'دقائق قراءة' : 'min read'}</span>
              </span>
            </div>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-[#F5F6F8] leading-snug">{title}</h1>

          <p className="text-sm sm:text-base text-[#D4D7DE] leading-relaxed font-medium">{intro}</p>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10 text-xs">
            <div className="flex items-center gap-2 text-[#B0B5BF]">
              <ShieldCheck className="w-4 h-4 text-[#DFBE6F]" />
              <span>
                <strong className="text-[#F5F6F8]">{article.authorName}</strong> —{' '}
                {isAr ? article.authorRoleAr : article.authorRoleEn}
              </span>
            </div>
            <a
              href={buildLocalizedPath('/editorial-policy', language)}
              onClick={navigate('/editorial-policy')}
              className="text-[#DFBE6F] hover:underline font-bold"
            >
              {isAr ? 'السياسة التحريرية والمعايير' : 'Editorial Policy'}
            </a>
          </div>
        </header>

        {/* Structured Sections */}
        <div className="goldprice-panel rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex justify-center">
            <img
              src={article.imageUrl}
              alt={isAr ? article.imageAltAr : article.imageAltEn}
              width={512}
              height={341}
              decoding="async"
              className="w-full max-w-md h-48 sm:h-56 object-contain rounded-2xl border border-white/10 bg-[#0A0A0D] p-3"
            />
          </div>

          {sections.map((sec, idx) => (
            <React.Fragment key={idx}>
              <section className="space-y-3">
                <h2 className="text-xl sm:text-2xl font-black text-[#DFBE6F]">{sec.h2}</h2>
                {sec.h3 && <h3 className="text-base sm:text-lg font-extrabold text-[#F5F6F8]">{sec.h3}</h3>}
                {sec.paragraphs.map((p, pIdx) => (
                  <p key={pIdx} className="text-sm sm:text-base text-[#D4D7DE] leading-8">
                    {p}
                  </p>
                ))}
                {sec.bullets && sec.bullets.length > 0 && (
                  <ul className="space-y-2 pt-1">
                    {sec.bullets.map((b, bIdx) => (
                      <li key={bIdx} className="flex items-start gap-2.5 text-sm text-[#C8CBD2] leading-7">
                        <CheckCircle2 className="w-4 h-4 text-[#DFBE6F] shrink-0 mt-1.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              {idx === 0 && (
                <InContentNativeAd
                  slotKey={`article:${article.slug}:slot-1`}
                  placement="content-slot-1"
                  variant="native-card"
                  nativeVariant="native"
                  priority={9}
                />
              )}
            </React.Fragment>
          ))}

          {/* Comparison Table */}
          {table && (
            <section className="space-y-3 pt-2">
              <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">{table.caption}</h2>
              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0A0A0D]">
                <table className="w-full text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-[#DFBE6F] bg-[#111115]">
                      {table.headers.map((h, i) => (
                        <th key={i} className="py-3 px-4 text-start font-black">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-[#D4D7DE]">
                    {table.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-white/[0.02]">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="py-3 px-4 leading-6">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>

        <InContentNativeAd
          slotKey={`article:${article.slug}:slot-2`}
          placement="content-slot-2"
          variant="native-card"
          nativeVariant="native_banner"
          priority={7}
        />

        {/* FAQ Section */}
        <section className="goldprice-panel rounded-3xl p-6 sm:p-8 space-y-4">
          <h2 className="text-xl font-black text-[#F5F6F8]">
            {isAr ? 'الأسئلة الشائعة' : 'Frequently Asked Questions'}
          </h2>
          <div className="space-y-3">
            {faqs.map((f, i) => (
              <div key={i} className="rounded-2xl bg-[#111115] border border-white/10 p-4 space-y-1.5">
                <h3 className="text-sm font-black text-[#DFBE6F]">{f.q}</h3>
                <p className="text-xs sm:text-sm text-[#C8CBD2] leading-7">{f.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Internal Links, Institutional Sources & YMYL Note */}
        <section className="goldprice-panel rounded-3xl p-6 space-y-5">
          <div className="space-y-2">
            <h2 className="text-sm font-black text-[#F5F6F8]">
              {isAr ? 'صفحات وأدوات ذات صلة على GoldPulse Live' : 'Related Markets & Tools on GoldPulse Live'}
            </h2>
            <div className="flex flex-wrap gap-2">
              {article.relatedLinks.map((lnk) => (
                <a
                  key={lnk.path}
                  href={buildLocalizedPath(lnk.path, language)}
                  onClick={navigate(lnk.path)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16130C] border border-[#C9A24B]/35 text-xs font-black text-[#DFBE6F] hover:border-[#DFBE6F]"
                >
                  <span>{isAr ? lnk.labelAr : lnk.labelEn}</span>
                  <Chevron className="w-3.5 h-3.5" />
                </a>
              ))}
            </div>
          </div>

          <div className="space-y-2 border-t border-white/10 pt-4">
            <h2 className="text-xs font-black text-[#B0B5BF]">
              {isAr ? 'المصادر والمراجع المؤسسية' : 'Reference Sources'}
            </h2>
            <ul className="flex flex-wrap gap-3 text-xs">
              {article.sources.map((src) => (
                <li key={src.url}>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#D4D7DE] hover:text-[#DFBE6F]"
                  >
                    <span>{src.name}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-[#8A8F99] border-t border-white/10 pt-3 leading-relaxed">
            {isAr
              ? 'إخلاء مسؤولية تحريري: هذا المقال تعليمي ومعلوماتي فقط لتوضيح آليات الأسواق وحساب القيمة المرجعية، ولا يمثل توصية مالية شخصية أو ضمانًا لأي عائد استثماري.'
              : 'Editorial Disclaimer: This guide is strictly educational and informational and does not constitute personalized financial advice or guaranteed returns.'}
          </p>
        </section>

        {/* Related Articles in Same Track */}
        <section className="space-y-3">
          <h2 className="text-lg font-black text-[#F5F6F8]">
            {isAr ? 'مقالات تعليمية ذات صلة' : 'More Educational Guides in This Track'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {relatedArticles.map((rel) => (
              <a
                key={rel.slug}
                href={buildLocalizedPath(`/articles/${rel.slug}`, language)}
                onClick={navigate(`/articles/${rel.slug}`)}
                className="goldprice-card rounded-2xl p-4 hover:border-[#C9A24B]/55 transition space-y-1.5"
              >
                <div className="text-sm font-black text-[#F5F6F8] hover:text-[#DFBE6F]">
                  {isAr ? rel.titleAr : rel.titleEn}
                </div>
                <p className="text-xs text-[#8A8F99] line-clamp-2">
                  {isAr ? rel.metaDescriptionAr : rel.metaDescriptionEn}
                </p>
              </a>
            ))}
          </div>
        </section>
      </article>
    );
  }

  // Knowledge Hub Index (/articles)
  const filtered = ALL_KNOWLEDGE_ARTICLES.filter((a) => {
    const matchesCat = categoryFilter === 'all' || a.category === categoryFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQ =
      !q ||
      a.titleAr.toLowerCase().includes(q) ||
      a.titleEn.toLowerCase().includes(q) ||
      a.metaDescriptionAr.toLowerCase().includes(q) ||
      a.metaDescriptionEn.toLowerCase().includes(q);
    return matchesCat && matchesQ;
  });

  const tabs: Array<{ id: KnowledgeCategory | 'all'; labelAr: string; labelEn: string; icon: React.ElementType }> = [
    { id: 'all', labelAr: `الكل (${ALL_KNOWLEDGE_ARTICLES.length})`, labelEn: `All (${ALL_KNOWLEDGE_ARTICLES.length})`, icon: BookOpen },
    { id: 'gold', labelAr: 'الذهب (14)', labelEn: 'Gold (14)', icon: Coins },
    { id: 'forex', labelAr: 'الفوركس (12)', labelEn: 'Forex (12)', icon: Globe },
    { id: 'crypto', labelAr: 'العملات الرقمية (8)', labelEn: 'Crypto (8)', icon: Bitcoin },
  ];

  return (
    <div dir={dir} className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-8 space-y-6 animate-fadeIn">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#8A8F99]">
        <a href={buildLocalizedPath('/', language)} onClick={navigate('/')} className="hover:text-[#F5F6F8]">
          {isAr ? 'الرئيسية' : 'Home'}
        </a>
        <Chevron className="w-3.5 h-3.5" />
        <span className="text-[#DFBE6F] font-bold">{isAr ? 'مكتبة المعرفة والمقالات' : 'Knowledge Hub & Articles'}</span>
      </nav>

      <header className="goldprice-panel rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#16130C] border border-[#C9A24B]/40 text-xs font-black text-[#DFBE6F]">
          <BookOpen className="w-3.5 h-3.5" />
          <span>GoldPulse Live Knowledge Hub</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-[#F5F6F8]">
          {isAr
            ? 'مكتبة GoldPulse Live التعليمية: دليلك الشامل للذهب والفوركس والعملات الرقمية'
            : 'GoldPulse Live Knowledge Hub: Gold, Forex & Cryptocurrency Guides'}
        </h1>
        <p className="text-sm text-[#C8CBD2] leading-relaxed max-w-3xl">
          {isAr
            ? 'مقالات تعليمية متخصصة مكتوبة بمعايير بحثية دقيقة لشرح أساسيات الاستثمار في الذهب، حساب المصنعية، قراءة الفوركس وإدارة المخاطر، وفهم البلوكشين والعملات الرقمية.'
            : '34 structured bilingual educational guides covering gold bullion, making-fee calculation, Forex trading mechanics, risk discipline, and cryptocurrency fundamentals.'}
        </p>

        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap gap-2">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition ${
                    active
                      ? 'bg-[#C9A24B] text-[#050506]'
                      : 'bg-[#111115] border border-white/10 text-[#D4D7DE] hover:border-[#C9A24B]/45'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{isAr ? tab.labelAr : tab.labelEn}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64 min-w-0">
            <Search className="w-4 h-4 text-[#8A8F99] absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isAr ? 'ابحث داخل المقالات...' : 'Search articles...'}
              className="w-full ps-9 pe-3 py-2 rounded-xl bg-[#111115] border border-white/15 focus:border-[#C9A24B] text-xs text-[#F5F6F8] outline-none"
            />
          </div>
        </div>
      </header>

      <InContentNativeAd
        slotKey="page:articles:slot-1"
        placement="content-slot-1"
        variant="compact-native"
        nativeVariant="native_banner"
        priority={8}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((art) => (
          <a
            key={art.slug}
            href={buildLocalizedPath(`/articles/${art.slug}`, language)}
            onClick={navigate(`/articles/${art.slug}`)}
            className="goldprice-panel rounded-2xl p-5 hover:border-[#C9A24B]/55 transition flex flex-col justify-between gap-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="px-2.5 py-0.5 rounded-full bg-[#16130C] border border-[#C9A24B]/35 text-[#DFBE6F] font-bold">
                  {categoryLabel(art.category)}
                </span>
                <span className="text-[#8A8F99]">{art.readingTimeMin}m</span>
              </div>
              <h2 className="text-base font-black text-[#F5F6F8] leading-snug hover:text-[#DFBE6F]">
                {isAr ? art.titleAr : art.titleEn}
              </h2>
              <p className="text-xs text-[#B0B5BF] leading-relaxed line-clamp-3">
                {isAr ? art.metaDescriptionAr : art.metaDescriptionEn}
              </p>
            </div>
            <div className="flex items-center justify-between text-xs font-bold text-[#DFBE6F] pt-2 border-t border-white/10">
              <span>{isAr ? 'اقرأ الدليل كاملاً' : 'Read Full Guide'}</span>
              <Chevron className="w-4 h-4" />
            </div>
          </a>
        ))}
      </div>

      <InContentNativeAd
        slotKey="page:articles:slot-2"
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />
    </div>
  );
};
