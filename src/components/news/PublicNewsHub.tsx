import React, { useState, useEffect } from 'react';
import { 
  Newspaper, 
  Search, 
  Filter, 
  Clock, 
  Eye, 
  Zap, 
  ArrowLeft, 
  ChevronLeft, 
  Layers, 
  Calendar, 
  Tag, 
  Globe2, 
  BookOpen, 
  Share2, 
  Check, 
  X,
  Compass
} from 'lucide-react';
import { newsService, NewsFilters } from '../../services/newsService';
import { NewsItem } from '../../types';
import { NEWS_SUBCATEGORIES, getSubcategoryBySlug, NewsSubcategory } from '../../data/newsCategories';
import { renderIcon } from '../../utils/iconMap';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { getLocalizedText } from '../../services/i18n';
import { InContentNativeAd } from '../ads/InContentNativeAd';
import { EditorialCoverImage } from '../common/EditorialCoverImage';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';

interface PublicNewsHubProps {
  currentCategorySlug?: string;
  onNavigateToCategory: (slug?: string) => void;
  onNavigateToArticle: (slug: string) => void;
  onNavigateTab: (tabId: string) => void;
}

export const PublicNewsHub: React.FC<PublicNewsHubProps> = ({
  currentCategorySlug,
  onNavigateToCategory,
  onNavigateToArticle,
  onNavigateTab,
}) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';

  const [search, setSearch] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState<'all' | 'ar' | 'en'>('all');
  const [selectedSource, setSelectedSource] = useState<'all' | 'ai_generated' | 'manual'>('all');
  const [newsList, setNewsList] = useState<NewsItem[]>([]);

  const activeSubcat = currentCategorySlug ? getSubcategoryBySlug(currentCategorySlug) : undefined;
  const activeSubcatName = activeSubcat ? getLocalizedText(activeSubcat, 'name', language) : '';
  const activeSubcatDesc = activeSubcat ? getLocalizedText(activeSubcat, 'description', language) : '';

  useEffect(() => {
    const isUnknownSlug = Boolean(currentCategorySlug && !activeSubcat);
    const basePath = activeSubcat ? `/news/${activeSubcat.slug}` : '/news';
    const canonicalPath = buildLocalizedPath(basePath, language);
    const canonicalUrl = `https://goldpulselive.com${canonicalPath}`;
    const title = activeSubcat
      ? isAr
        ? `${activeSubcatName} — أخبار وتحليلات الأسواق المالية | نبض الذهب مباشر`
        : `${activeSubcatName} — Financial News & Market Analysis | نبض الذهب مباشر`
      : isAr
        ? 'الأخبار والتحليلات المالية العاجلة | أخبار الذهب والفضة والعملات — نبض الذهب مباشر'
        : 'Breaking Financial News & Live Market Analysis | Gold, Silver & FX — نبض الذهب مباشر';

    const description = activeSubcat
      ? activeSubcatDesc || title
      : isAr
        ? 'تغطية لحظية لأهم أخبار الذهب، الفضة، أسعار الصرف، قرارات الفيدرالي والبنوك المركزية، وأسواق الأسهم والعملات الرقمية على GoldPulse Live.'
        : 'Real-time financial news coverage and technical analysis for gold, silver, central bank policy, global equities, and digital assets on GoldPulse Live.';

    updateHeadMetaData({
      title,
      description,
      noIndex: isUnknownSlug,
      keywords: isAr
        ? ['أخبار الذهب اليوم', 'تحليلات الذهب', 'أخبار الفيدرالي', 'أسعار الفضة', 'أخبار الاقتصاد', 'توقعات الذهب', 'GoldPulse Live']
        : ['gold news today', 'gold price analysis', 'federal reserve news', 'silver market news', 'forex news', 'crypto market news', 'GoldPulse Live'],
      canonicalUrl,
      lang: language,
      schemas: [
        {
          '@type': 'CollectionPage',
          name: title,
          description,
          url: canonicalUrl,
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: isAr ? 'الرئيسية' : 'Home',
              item: `https://goldpulselive.com${buildLocalizedPath('/', language)}`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: isAr ? 'الأخبار والتحليلات' : 'News & Analysis',
              item: `https://goldpulselive.com${buildLocalizedPath('/news', language)}`,
            },
            ...(activeSubcat
              ? [
                  {
                    '@type': 'ListItem',
                    position: 3,
                    name: activeSubcatName,
                    item: canonicalUrl,
                  },
                ]
              : []),
          ],
        },
      ],
    });
  }, [language, isAr, currentCategorySlug, activeSubcat, activeSubcatName, activeSubcatDesc]);

  useEffect(() => {
    const fetchNews = () => {
      const filters: NewsFilters = {
        search,
        status: 'published',
        category: currentCategorySlug,
        sourceType: selectedSource === 'all' ? undefined : selectedSource,
        language: selectedLanguage === 'all' ? undefined : selectedLanguage,
      };
      setNewsList(newsService.getNews(filters));
    };

    fetchNews();
    const unsubscribe = newsService.subscribe(fetchNews);
    return () => unsubscribe();
  }, [search, currentCategorySlug, selectedLanguage, selectedSource]);

  // Featured article (first urgent or latest published)
  const featuredArticle = newsList.find((n) => n.isUrgent) || newsList[0];
  const remainingArticles = newsList.filter((n) => n.id !== featuredArticle?.id);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[#050506] text-zinc-100 font-sans py-6 sm:py-8 px-4 sm:px-6 lg:px-8 space-y-8 transition-colors"
    >
      
      {/* Breadcrumb Header */}
      <div className="max-w-7xl mx-auto flex items-center justify-between text-xs text-[#8A8F99] border-b border-white/10 pb-4">
        <div className="flex items-center gap-2 flex-wrap font-medium">
          <button onClick={() => onNavigateTab('home')} className="hover:text-[#F5F6F8] transition cursor-pointer">
            {isAr ? 'الرئيسية' : 'Home'}
          </button>
          <span>/</span>
          <button onClick={() => onNavigateToCategory(undefined)} className="hover:text-[#F5F6F8] transition font-bold text-[#D4D7DE] cursor-pointer">
            {isAr ? 'الأخبار والتحليلات العاجلة' : 'Breaking News & Analysis'}
          </button>
          {activeSubcat && (
            <>
              <span>/</span>
              <span className="text-[#F5F6F8] font-black">{activeSubcatName}</span>
            </>
          )}
        </div>

        <button
          onClick={() => onNavigateTab('home')}
          className="px-3 py-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 text-[#F5F6F8] text-xs font-bold transition flex items-center gap-1 cursor-pointer"
        >
          <span>{isAr ? 'العودة للرئيسية' : 'Back to Home'}</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Main Banner / Title Section */}
      <div className="max-w-7xl mx-auto bg-gradient-to-br from-[#0A0A0D] via-[#111115] to-[#050506] p-6 sm:p-10 rounded-3xl border border-white/10 text-[#F5F6F8] shadow-2xl relative overflow-hidden">
        <div className="relative z-10 space-y-3 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs font-black">
            <Zap className="w-4 h-4 text-[#D4D7DE]" />
            <span>{isAr ? 'تغطية حية على مدار 24 ساعة' : '24/7 Live Market Coverage'}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-[#F5F6F8] leading-tight">
            {activeSubcat ? activeSubcatName : isAr ? 'الأخبار والتحليلات العاجلة' : 'Breaking News & Market Analysis'}
          </h1>

          <p className="text-xs sm:text-sm text-[#B0B5BF] font-normal leading-relaxed">
            {activeSubcat
              ? activeSubcatDesc
              : isAr
                ? 'مركز الأخبار الرئيسي والتحليلات المالية المباشرة لأسواق الذهب، الفضة، العملات الأجنبية، الفيدرالي، والعملات الرقمية.'
                : 'Central hub for live financial news and market analysis covering gold, silver, FX currencies, central banks, and cryptocurrencies.'}
          </p>
        </div>

        {/* Decorative Background Icon */}
        <Newspaper className="w-64 h-64 text-white/5 absolute -left-10 -bottom-10 pointer-events-none" />
      </div>

      {/* Categories Navigation Bar */}
      <div className="max-w-7xl mx-auto space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-black text-[#F5F6F8] flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-[#D4D7DE]" />
            <span>{isAr ? `جميع أقسام الأخبار والتحليلات (${NEWS_SUBCATEGORIES.length} قسم):` : `All News & Analysis Categories (${NEWS_SUBCATEGORIES.length} Categories):`}</span>
          </h3>
          {currentCategorySlug && (
            <button
              onClick={() => onNavigateToCategory(undefined)}
              className="text-[11px] font-bold text-[#F5F6F8] hover:underline flex items-center gap-1 cursor-pointer bg-[#111115] px-2.5 py-1 rounded-lg border border-[#C9A24B]/35"
            >
              <X className="w-3.5 h-3.5" />
              <span>{isAr ? 'إلغاء التصفية وقراءة جميع الأخبار' : 'Clear Filter & Read All News'}</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto no-scrollbar scroll-smooth pb-2 pt-1">
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onNavigateToCategory(undefined)}
              className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer border whitespace-nowrap shrink-0 shadow-sm ${
                !currentCategorySlug
                  ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B] font-black'
                  : 'bg-[#0A0A0D] text-[#D4D7DE] border-white/10 hover:border-[#C9A24B]/45 hover:bg-[#111115]'
              }`}
            >
              {isAr ? 'جميع الأخبار والتحليلات' : 'All News & Analysis'}
            </button>

            {NEWS_SUBCATEGORIES.map((cat) => {
              const isActive = currentCategorySlug === cat.slug;
              const catName = getLocalizedText(cat, 'name', language);

              return (
                <button
                  key={cat.id}
                  onClick={() => onNavigateToCategory(cat.slug)}
                  className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer border whitespace-nowrap shrink-0 flex items-center gap-2 ${
                    isActive
                      ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B] font-black shadow-md'
                      : 'bg-[#0A0A0D] text-[#D4D7DE] border-white/10 hover:border-[#C9A24B]/45 hover:bg-[#111115]'
                  }`}
                >
                  <span className={`shrink-0 ${isActive ? 'text-[#050506]' : 'text-[#D4D7DE]'}`}>
                    {renderIcon(cat.iconName, 'w-4 h-4')}
                  </span>
                  <span className="whitespace-nowrap">{catName}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Search & Filtering Bar */}
      <div className="max-w-7xl mx-auto bg-[#0A0A0D] p-4 sm:p-5 rounded-3xl border border-white/10 shadow-md flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        
        {/* Search Field */}
        <div className="relative flex-1">
          <Search className={`w-4 h-4 text-[#8A8F99] absolute top-1/2 -translate-y-1/2 ${isAr ? 'right-3.5' : 'left-3.5'}`} />
          <input
            type="text"
            placeholder={isAr ? 'البحث في الأخبار بالعنوان، الكاتب، أو الكلمات المفتاحية...' : 'Search news by title, author, or keywords...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`w-full py-2.5 rounded-2xl bg-[#111115] border border-white/10 text-xs text-[#F5F6F8] placeholder:text-[#8A8F99] focus:outline-none focus:border-[#C9A24B] transition ${
              isAr ? 'pr-10 pl-4' : 'pl-10 pr-4'
            }`}
          />
        </div>

        {/* Filter Selectors */}
        <div className="flex flex-wrap items-center gap-2">

          <select
            value={selectedSource}
            onChange={(e) => setSelectedSource(e.target.value as any)}
            className="px-3 py-2.5 rounded-2xl bg-[#111115] border border-white/10 text-xs text-[#D4D7DE] focus:outline-none focus:border-[#C9A24B]"
          >
            <option value="all">{isAr ? 'جميع المصادر' : 'All Sources'}</option>
            <option value="ai_generated">{isAr ? 'التحليلات الآلية والفنية' : 'Automated & Technical'}</option>
            <option value="manual">{isAr ? 'المحررون والخبراء (Manual)' : 'Editors & Experts'}</option>
          </select>

        </div>
      </div>

      {/* Main Content Layout */}
      <div className="max-w-7xl mx-auto space-y-8">
        
        {newsList.length === 0 ? (
          <div className="p-16 text-center text-[#8A8F99] bg-[#0A0A0D] rounded-3xl border border-white/10 space-y-3 shadow-xl">
            <Newspaper className="w-16 h-16 text-[#D4D7DE] mx-auto mb-2" />
            <h2 className="text-xl font-black text-[#F5F6F8]">
              {isAr ? 'لا توجد أخبار حالياً' : 'No news published currently'}
            </h2>
            <p className="text-sm text-[#8A8F99] max-w-md mx-auto">
              {isAr ? 'وسيتم عرض الأخبار بمجرد نشرها من لوحة الإدارة.' : 'News articles will be displayed here as soon as they are published from the Admin Control Panel.'}
            </p>
          </div>
        ) : (
          <>
            {/* Featured Hero Article Card if available */}
            {featuredArticle && !search && (
          <div
            onClick={() => onNavigateToArticle(featuredArticle.slugAr)}
            className="bg-[#0A0A0D] rounded-3xl border border-white/10 overflow-hidden shadow-xl hover:border-[#C9A24B]/55 transition-all duration-300 grid grid-cols-1 lg:grid-cols-12 cursor-pointer group"
          >
            <div className="lg:col-span-7 relative aspect-[1200/630] lg:aspect-auto lg:min-h-[320px] overflow-hidden bg-[#07080C]">
              <EditorialCoverImage
                src={featuredArticle.imageUrl}
                alt={getLocalizedText(featuredArticle, 'title', language)}
                category={featuredArticle.category}
                slug={featuredArticle.slugAr}
                loading="eager"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className={`absolute top-4 ${isAr ? 'right-4' : 'left-4'} flex items-center gap-2`}>
                <span className="px-3.5 py-1 rounded-xl text-xs font-black bg-[#050506]/90 backdrop-blur-md text-[#F5F6F8] border border-[#C9A24B]/45 shadow-lg">
                  {getSubcategoryBySlug(featuredArticle.category) ? getLocalizedText(getSubcategoryBySlug(featuredArticle.category), 'name', language) : featuredArticle.category}
                </span>
                {featuredArticle.isUrgent && (
                  <span className="px-3 py-1 rounded-xl text-xs font-black bg-[#C9A24B] text-[#050506] uppercase shadow-lg">
                    {isAr ? 'خبر رئيسي عاجل' : 'BREAKING NEWS'}
                  </span>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-3 text-xs text-[#8A8F99] font-medium">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>{featuredArticle.timeAgo || new Date(featuredArticle.publishedAt || featuredArticle.updatedAt || featuredArticle.createdAt || Date.now()).toLocaleDateString(isAr ? 'ar-EG-u-nu-latn' : 'en-US')}</span>
                  </span>
                  <span>•</span>
                  <span>{isAr ? 'الكاتب:' : 'Author:'} <strong className="text-[#F5F6F8]">{featuredArticle.author}</strong></span>
                </div>

                <h2 className="text-xl sm:text-2xl font-black text-[#F5F6F8] group-hover:text-[#D4D7DE] transition-colors leading-snug">
                  {getLocalizedText(featuredArticle, 'title', language)}
                </h2>

                <p className="text-xs sm:text-sm text-[#B0B5BF] leading-relaxed font-normal line-clamp-3">
                  {getLocalizedText(featuredArticle, 'summary', language)}
                </p>
              </div>

              <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs font-black text-[#D4D7DE] group-hover:text-[#F5F6F8]">
                <span className="flex items-center gap-2">
                  <span>{isAr ? 'قراءة التغطية الشاملة للخبر' : 'Read Full Coverage'}</span>
                  {isAr ? <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> : <ArrowLeft className="w-4 h-4 group-hover:translate-x-1 transition-transform" />}
                </span>
                <span className="text-[#8A8F99] font-mono text-[11px]">{featuredArticle.readTime || (isAr ? '3 دقائق قراءة' : '3 min read')}</span>
              </div>
            </div>
          </div>
        )}

        {/* News Hub In-Content Ad Slot #1 (After Featured Opening Article) */}
        <InContentNativeAd
          slotKey={`page:news:${currentCategorySlug || 'hub'}:slot-1`}
          placement="content-slot-1"
          variant="compact-native"
          nativeVariant="native_banner"
          priority={8}
        />

        {/* Remaining Articles List Grid */}
        <div>
          <div className="flex items-center justify-between pb-4">
            <h3 className="text-base font-black text-[#F5F6F8] flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#D4D7DE]" />
              <span>{isAr ? `قائمة الأخبار والمقالات المتاحة (${remainingArticles.length})` : `Available News & Articles (${remainingArticles.length})`}</span>
            </h3>
          </div>

          {remainingArticles.length === 0 ? (
            <div className="p-12 text-center text-[#8A8F99] bg-[#0A0A0D] rounded-3xl border border-white/10 space-y-3">
              <Newspaper className="w-12 h-12 text-[#8A8F99] mx-auto" />
              <h4 className="text-sm font-bold text-[#F5F6F8]">{isAr ? 'لا توجد أخبار مطابقة لمعايير البحث الحالية' : 'No news matching current search criteria'}</h4>
              <p className="text-xs">{isAr ? 'جرب البحث بكلمات أخرى أو اختر قسماً فرعياً مختلفاً' : 'Try searching with different keywords or select a different category'}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {remainingArticles.map((item, idx) => {
                const subcat = getSubcategoryBySlug(item.category);
                const titleText = getLocalizedText(item, 'title', language);
                const summaryText = getLocalizedText(item, 'summary', language);
                const categoryLabel = subcat ? getLocalizedText(subcat, 'name', language) : (getLocalizedText(item, 'categoryLabel', language) || item.category);

                return (
                  <React.Fragment key={item.id}>
                    {idx === 3 && (
                      <div className="col-span-full my-2">
                        <InContentNativeAd
                          slotKey={`page:news:${currentCategorySlug || 'hub'}:slot-2`}
                          placement="content-slot-2"
                          variant="native-card"
                          nativeVariant="native_banner"
                          priority={6}
                        />
                      </div>
                    )}
                    <div
                      onClick={() => onNavigateToArticle(item.slugAr)}
                      className="bg-[#0A0A0D] rounded-3xl border border-white/10 overflow-hidden shadow-sm hover:shadow-xl hover:border-[#C9A24B]/55 transition-all duration-300 flex flex-col justify-between group cursor-pointer"
                    >
                    <div>
                      {/* Image Container (exact 1200x630 editorial framing, single-layer non-overlapping badges) */}
                      <div className="relative aspect-[1200/630] w-full overflow-hidden bg-[#07080C]">
                        <EditorialCoverImage
                          src={item.imageUrl}
                          alt={titleText}
                          category={item.category}
                          slug={item.slugAr}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        
                        <div className={`absolute top-3 ${isAr ? 'right-3' : 'left-3'} flex items-center gap-1.5`}>
                          <span className="px-3 py-1 rounded-xl text-[10px] font-black bg-[#050506]/90 backdrop-blur-md text-[#F5F6F8] border border-[#C9A24B]/45 shadow-lg">
                            {categoryLabel}
                          </span>
                        </div>

                        {item.isUrgent && (
                          <div className={`absolute top-3 ${isAr ? 'left-3' : 'right-3'} bg-[#C9A24B] text-[#050506] px-2 py-0.5 rounded-lg text-[9px] font-black shadow-lg`}>
                            {isAr ? 'عاجل' : 'Breaking'}
                          </div>
                        )}
                      </div>

                      {/* Card Content */}
                      <div className="p-5 space-y-2.5">
                        
                        <div className="flex items-center justify-between text-[11px] text-[#8A8F99] font-medium">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[#D4D7DE]" />
                            <span>{item.timeAgo || new Date(item.publishedAt || item.updatedAt || item.createdAt || Date.now()).toLocaleDateString(isAr ? 'ar-EG-u-nu-latn' : 'en-US')}</span>
                          </span>
                          <span>{isAr ? 'الكاتب:' : 'Author:'} <strong className="text-[#F5F6F8]">{item.author}</strong></span>
                        </div>

                        <h3 className="text-sm sm:text-base font-black text-[#F5F6F8] group-hover:text-[#D4D7DE] transition-colors line-clamp-2 leading-snug">
                          {titleText}
                        </h3>

                        <p className="text-xs text-[#8A8F99] line-clamp-2 leading-relaxed font-normal">
                          {summaryText}
                        </p>

                      </div>
                    </div>

                    {/* Card Footer */}
                    <div className="p-5 pt-0">
                      <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs font-black text-[#D4D7DE] group-hover:text-[#F5F6F8]">
                        <span className="flex items-center gap-1">
                          <span>{isAr ? 'اقرأ المزيد' : 'Read More'}</span>
                          {isAr ? <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> : <ArrowLeft className="w-4 h-4 group-hover:translate-x-1 transition-transform" />}
                        </span>
                        <span className="text-[#8A8F99] font-mono text-[10px]">{item.views || 0} {isAr ? 'مشاهدة' : 'views'}</span>
                      </div>
                    </div>

                  </div>
                </React.Fragment>
              );
              })}
            </div>
          )}
        </div>
        </>
        )}

      </div>

    </div>
  );
};
