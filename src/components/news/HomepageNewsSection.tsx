import React, { useState, useEffect } from 'react';
import {
  Newspaper,
  ArrowLeft,
  Clock,
  ShieldAlert,
  ChevronLeft,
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
        category: selectedSubcategory === 'all' ? undefined : selectedSubcategory,
      });
      setPublishedNews(items);
    };

    fetchNews();
    const unsubscribe = newsService.subscribe(fetchNews);
    return () => unsubscribe();
  }, [selectedSubcategory]);

  const urgentNewsList = publishedNews.filter((n) => n.isUrgent);

  return (
    <section className="tv-card p-4 sm:p-6 space-y-5 dir-rtl font-sans transition-colors">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-[#E0E3EB] dark:border-[#2A2E39]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="tv-badge-up px-2.5 py-0.5 rounded text-[10.5px] font-bold">
              غرفة الأخبار المباشرة
            </span>
            <span className="text-[11px] text-[#787B86] font-medium">
              تقارير اقتصادية وتحليلات يومية للذهب والعملات
            </span>
          </div>

          <h2 className="text-lg sm:text-xl font-extrabold text-[#131722] dark:text-[#F1F4F9] flex items-center gap-2">
            <Newspaper className="w-5 h-5 text-[#64748B] dark:text-[#94A3B8]" />
            <span>أحدث الأخبار الاقتصادية وتقارير سوق الذهب</span>
          </h2>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 max-w-2xl">
            متابعة تحريرية لأسعار الذهب في مصر والخليج، قرارات الفيدرالي الأمريكي، التضخم، الفضة، ودولار الصاغة.
          </p>
        </div>

        <button
          type="button"
          onClick={onNavigateToNewsHub}
          className="tv-btn-gold px-4 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 shrink-0 self-start md:self-auto"
        >
          <span>عرض جميع التقارير ({publishedNews.length})</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Urgent Breaking News Strip */}
      {urgentNewsList.length > 0 && (
        <div className="p-3 rounded-lg tv-cell flex items-center gap-3 overflow-hidden">
          <span className="px-2 py-0.5 rounded bg-[#F23645]/12 text-[#F23645] border border-[#F23645]/30 text-[10px] font-extrabold shrink-0 flex items-center gap-1">
            <ShieldAlert className="w-3 h-3" />
            <span>متابعة حية</span>
          </span>
          <div className="overflow-x-auto whitespace-nowrap text-xs font-bold text-[#131722] dark:text-[#F1F4F9] flex items-center gap-5 no-scrollbar">
            {urgentNewsList.slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateToArticle(item.slugAr)}
                className="hover:underline flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <span>• {item.titleAr}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Subcategories Filter Chips Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar scroll-smooth dir-rtl">
        <button
          type="button"
          onClick={() => setSelectedSubcategory('all')}
          className={`px-3 py-1.5 rounded-lg text-[11.5px] font-bold transition-colors shrink-0 cursor-pointer whitespace-nowrap ${
            selectedSubcategory === 'all'
              ? 'tv-btn-gold'
              : 'tv-cell text-[#434651] dark:text-[#CBD5E1] hover:border-[#94A3B8]'
          }`}
        >
          الكل
        </button>

        {NEWS_SUBCATEGORIES.map((cat) => {
          const isActive = selectedSubcategory === cat.slug;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedSubcategory(cat.slug)}
              className={`px-3 py-1.5 rounded-lg text-[11.5px] font-bold transition-colors shrink-0 cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'tv-btn-gold'
                  : 'tv-cell text-[#434651] dark:text-[#CBD5E1] hover:border-[#94A3B8]'
              }`}
            >
              {cat.nameAr}
            </button>
          );
        })}
      </div>

      {/* Main News Cards Grid */}
      {publishedNews.length === 0 ? (
        <div className="p-8 text-center text-[#787B86] tv-cell space-y-1.5">
          <Newspaper className="w-8 h-8 mx-auto text-[#94A3B8]" />
          <h3 className="text-sm font-bold text-[#131722] dark:text-[#F1F4F9]">لا توجد تقارير في هذا القسم حالياً</h3>
          <p className="text-xs">اختر «الكل» لاستعراض أحدث تقارير وتحليلات سوق الذهب.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {publishedNews.slice(0, 6).map((item) => {
            const subcat = getSubcategoryBySlug(item.category);

            return (
              <article
                key={item.id}
                onClick={() => onNavigateToArticle(item.slugAr)}
                className="tv-cell overflow-hidden hover:border-[#94A3B8] dark:hover:border-[#4A5266] transition-all duration-200 flex flex-col justify-between group cursor-pointer"
              >
                <div>
                  <div className="relative aspect-[1200/630] w-full overflow-hidden bg-[#0D1017]">
                    <EditorialCoverImage
                      src={item.imageUrl}
                      alt={item.titleAr}
                      category={item.category}
                      slug={item.slugAr}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />

                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-[#0D1017]/85 backdrop-blur-sm text-[#F1F4F9] border border-white/15">
                        {subcat ? subcat.nameAr : item.categoryLabelAr || item.category}
                      </span>
                    </div>

                    {item.isUrgent && (
                      <div className="absolute top-2.5 left-2.5 bg-[#089981] text-white px-2 py-0.5 rounded-md text-[9.5px] font-bold">
                        تغطية حية
                      </div>
                    )}
                  </div>

                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between text-[10.5px] text-[#787B86] font-medium">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>
                          {item.publishedAt && !Number.isNaN(Date.parse(String(item.publishedAt)))
                            ? new Date(item.publishedAt).toLocaleDateString('ar-EG-u-nu-latn', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : item.timeAgo || 'اليوم'}
                        </span>
                      </span>
                      <span className="truncate max-w-[55%]">{item.author}</span>
                    </div>

                    <h3 className="text-xs sm:text-sm font-extrabold text-[#131722] dark:text-[#F8FAFC] group-hover:text-[#089981] dark:group-hover:text-[#26A69A] transition-colors line-clamp-2 leading-snug">
                      {item.titleAr}
                    </h3>

                    <p className="text-[11.5px] text-[#434651] dark:text-[#B2B5BE] line-clamp-2 leading-relaxed">
                      {item.summaryAr}
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-3.5 pt-0">
                  <div className="pt-2.5 border-t border-[#E0E3EB] dark:border-[#2A2E39] flex items-center justify-between text-[11.5px] font-bold text-[#334155] dark:text-[#CBD5E1] group-hover:text-[#131722] dark:group-hover:text-white transition-colors">
                    <span>اقرأ التقرير كاملاً</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Bottom Editorial Hub Bar */}
      <div className="p-3.5 rounded-lg tv-cell flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-[#F1F5F9] dark:bg-[#1E222D] border border-[#E2E8F0] dark:border-[#2A2E39] text-[#334155] dark:text-[#CBD5E1] shrink-0">
            <Newspaper className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs sm:text-[13px] font-bold text-[#131722] dark:text-[#F1F4F9]">
              تصفّح أرشيف التقارير الاقتصادية وتحليلات الفيدرالي وسوق الصاغة
            </h4>
            <p className="text-[11px] text-[#787B86]">
              أكثر من 24 تقريراً تحريرياً مصنفاً حسب مصر والخليج والبنوك المركزية والفضة والتعدين.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onNavigateToNewsHub}
          className="px-3.5 py-2 rounded-lg tv-btn-gold text-xs font-bold transition-colors cursor-pointer shrink-0"
        >
          دخول غرفة الأخبار
        </button>
      </div>
    </section>
  );
};
