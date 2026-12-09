import React, { useState, useEffect } from 'react';
import { 
  Newspaper, 
  ArrowLeft, 
  Clock, 
  Zap, 
  ShieldAlert,
  ChevronLeft
} from 'lucide-react';
import { newsService } from '../../services/newsService';
import { NewsItem } from '../../types';
import { NEWS_SUBCATEGORIES, getSubcategoryBySlug } from '../../data/newsCategories';
import { EditorialCoverImage } from '../common/EditorialCoverImage';

interface HomepageNewsSectionProps {
  onNavigateToNewsHub: () => void;
  onNavigateToArticle: (slug: string) => void;
}

export const HomepageNewsSection: React.FC<HomepageNewsSectionProps> = ({
  onNavigateToNewsHub,
  onNavigateToArticle,
}) => {
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('all');
  const [publishedNews, setPublishedNews] = useState<NewsItem[]>([]);

  useEffect(() => {
    const fetchNews = () => {
      const items = newsService.getNews({
        status: 'published',
        category: selectedSubcategory === 'all' ? undefined : selectedSubcategory
      });
      setPublishedNews(items);
    };

    fetchNews();
    const unsubscribe = newsService.subscribe(fetchNews);
    return () => unsubscribe();
  }, [selectedSubcategory]);

  // Urgent News items for ticker banner
  const urgentNewsList = publishedNews.filter((n) => n.isUrgent);

  return (
    <section className="goldprice-panel p-6 sm:p-8 space-y-6 dir-rtl font-sans transition-colors">
      
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-3 py-1 rounded-full text-xs font-black bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>تحديث عاجل Live</span>
            </span>
            <span className="text-xs text-[#8A8F99] font-medium">| تغطية اقتصادية شاملة 24/7</span>
          </div>
          
          <h2 className="text-2xl sm:text-3xl font-black text-[#F5F6F8] flex items-center gap-2.5">
            <Newspaper className="w-7 h-7 text-[#D4D7DE]" />
            <span>الأخبار والتحليلات العاجلة</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#B0B5BF] mt-1 max-w-2xl font-normal">
            تابع تحركات أسعار الذهب الفورية، قرارات البنوك المركزية، وتقارير الأسواق العالمية لحظة بلحظة.
          </p>
        </div>

        <button
          onClick={onNavigateToNewsHub}
          className="px-5 py-3 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition-all cursor-pointer shadow-lg flex items-center justify-center gap-2 shrink-0 group self-start md:self-auto"
        >
          <span>عرض جميع الأخبار والأقسام</span>
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
        </button>
      </div>

      {/* Urgent Breaking News Ticker if available */}
      {urgentNewsList.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-[#111115] border border-[#C9A24B]/40 flex items-center gap-3 overflow-hidden shadow-inner">
          <span className="px-2.5 py-1 rounded-xl bg-[#C9A24B] text-[#050506] text-[10px] font-black uppercase shrink-0 flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>خبر عاجل</span>
          </span>
          <div className="overflow-x-auto whitespace-nowrap text-xs font-bold text-[#F5F6F8] flex items-center gap-6 no-scrollbar">
            {urgentNewsList.map((item) => (
              <button
                key={item.id}
                onClick={() => onNavigateToArticle(item.slugAr)}
                className="hover:underline flex items-center gap-2 shrink-0 cursor-pointer"
              >
                <span>• {item.titleAr}</span>
                <span className="text-[10px] text-[#B0B5BF] dir-ltr font-mono">({item.timeAgo || 'الآن'})</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Subcategories Filter Chips Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar scroll-smooth dir-rtl">
        <button
          onClick={() => setSelectedSubcategory('all')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all shrink-0 cursor-pointer border whitespace-nowrap ${
            selectedSubcategory === 'all'
              ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B] shadow-md'
              : 'bg-[#111115] text-[#D4D7DE] border-white/10 hover:border-[#C9A24B]/45'
          }`}
        >
          الكل ({publishedNews.length})
        </button>

        {NEWS_SUBCATEGORIES.map((cat) => {
          const isActive = selectedSubcategory === cat.slug;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedSubcategory(cat.slug)}
              className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold transition-all shrink-0 cursor-pointer border flex items-center gap-1.5 whitespace-nowrap ${
                isActive
                  ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B] shadow-md'
                  : 'bg-[#111115] text-[#D4D7DE] border-white/10 hover:border-[#C9A24B]/45'
              }`}
            >
              <span className="whitespace-nowrap">{cat.nameAr}</span>
              {cat.badgeAr && (
                <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-black whitespace-nowrap ${
                  isActive ? 'bg-[#050506] text-[#F5F6F8]' : 'bg-[#17171D] text-[#B0B5BF]'
                }`}>
                  {cat.badgeAr}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main News Cards Grid */}
      {publishedNews.length === 0 ? (
        <div className="p-12 text-center text-[#8A8F99] bg-[#111115] rounded-3xl border border-white/10 space-y-2">
          <Newspaper className="w-12 h-12 mx-auto text-[#D4D7DE] mb-2" />
          <h3 className="text-base font-black text-[#F5F6F8]">لا توجد أخبار حالياً</h3>
          <p className="text-xs text-[#8A8F99]">وسيتم عرض الأخبار بمجرد نشرها من لوحة الإدارة.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {publishedNews.slice(0, 6).map((item) => {
            const subcat = getSubcategoryBySlug(item.category);

            return (
              <div
                key={item.id}
                onClick={() => onNavigateToArticle(item.slugAr)}
                className="bg-[#111115] rounded-3xl border border-white/10 overflow-hidden shadow-sm hover:shadow-xl hover:border-[#C9A24B]/50 transition-all duration-300 flex flex-col justify-between group cursor-pointer"
              >
                <div>
                  {/* Image Container (exact 1200x630 editorial framing) */}
                  <div className="relative aspect-[1200/630] w-full overflow-hidden bg-[#07080C]">
                    <EditorialCoverImage
                      src={item.imageUrl}
                      alt={item.titleAr}
                      category={item.category}
                      slug={item.slugAr}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    
                    {/* Category Overlay Tag */}
                    <div className="absolute top-3 right-3 flex items-center gap-1.5">
                      <span className="px-3 py-1 rounded-xl text-[10px] font-black bg-[#0A0A0D]/90 backdrop-blur-md text-[#F5F6F8] border border-[#C9A24B]/45 shadow-lg">
                        {subcat ? subcat.nameAr : item.categoryLabelAr || item.category}
                      </span>
                    </div>

                    {/* Urgent Tag */}
                    {item.isUrgent && (
                      <div className="absolute top-3 left-3 bg-[#C9A24B] text-[#050506] px-2.5 py-0.5 rounded-xl text-[9px] font-black shadow-lg uppercase">
                        عاجل
                      </div>
                    )}
                  </div>

                  {/* Card Content */}
                  <div className="p-5 space-y-2.5">
                    
                    {/* Meta date & Author */}
                    <div className="flex items-center justify-between text-[11px] text-[#8A8F99] font-medium">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#D4D7DE]" />
                        <span>
                          {item.timeAgo ||
                            (item.createdAt && !Number.isNaN(Date.parse(String(item.createdAt)))
                              ? new Date(item.createdAt).toLocaleDateString('ar-EG-u-nu-latn')
                              : 'اليوم')}
                        </span>
                      </span>
                      <span>الكاتب: <strong className="text-[#F5F6F8]">{item.author}</strong></span>
                    </div>

                    {/* Title */}
                    <h3 className="text-sm sm:text-base font-black text-[#F5F6F8] group-hover:text-[#D4D7DE] transition-colors line-clamp-2 leading-snug">
                      {item.titleAr}
                    </h3>

                    {/* Summary */}
                    <p className="text-xs text-[#B0B5BF] line-clamp-2 leading-relaxed font-normal">
                      {item.summaryAr}
                    </p>

                  </div>
                </div>

                {/* Card Footer Button */}
                <div className="p-5 pt-0">
                  <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs font-black text-[#D4D7DE] group-hover:text-[#F5F6F8] group-hover:translate-x-[-2px] transition-all">
                    <span>اقرأ الخبر كاملاً</span>
                    <ChevronLeft className="w-4 h-4" />
                  </div>
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* Bottom CTA Bar */}
      <div className="p-5 rounded-2xl bg-[#111115] border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#17171D] border border-white/15 text-[#D4D7DE]">
            <Newspaper className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-black text-[#F5F6F8]">
              هل تبحث عن تحليلات مخصصة لزوج XAUUSD أو البنوك المركزية؟
            </h4>
            <p className="text-[11px] text-[#8A8F99]">
              يمكنك زيارة قسم الأخبار الرئيسي للاطلاع على كافة الفئات وتصفية المقالات بالكلمات المفتاحية.
            </p>
          </div>
        </div>

        <button
          onClick={onNavigateToNewsHub}
          className="px-4 py-2.5 rounded-xl bg-[#17171D] hover:bg-[#1E1E26] border border-white/15 text-[#F5F6F8] font-bold text-xs transition cursor-pointer shrink-0"
        >
          الانتقال لمركز الأخبار
        </button>
      </div>

    </section>
  );
};
