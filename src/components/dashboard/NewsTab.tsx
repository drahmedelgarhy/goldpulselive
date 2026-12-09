import React, { useState, useEffect } from 'react';
import { 
  Newspaper, 
  Clock, 
  Zap, 
  BookOpen, 
  X, 
  Share2, 
  Check, 
  ExternalLink,
  ShieldAlert,
  ArrowLeft,
  Eye,
  Star
} from 'lucide-react';
import { newsService } from '../../services/newsService';
import { NewsItem } from '../../types';
import { sanitizeHtml } from '../../utils/sanitizeHtml';

export const NewsTab: React.FC = () => {
  const [publishedNews, setPublishedNews] = useState<NewsItem[]>([]);
  const [selectedArticle, setSelectedArticle] = useState<NewsItem | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('all');

  useEffect(() => {
    const fetchNews = () => {
      const items = newsService.getNews({ status: 'published' })
        .sort((a, b) => new Date(b.publishedAt || b.createdAt).getTime() - new Date(a.publishedAt || a.createdAt).getTime());
      setPublishedNews(items);
    };

    fetchNews();
    const unsubscribe = newsService.subscribe(fetchNews);
    return () => unsubscribe();
  }, []);

  // Filtered news based on selected category tab
  const filteredNews = activeCategory === 'all' 
    ? publishedNews 
    : publishedNews.filter((n) => n.category === activeCategory || n.subcategory === activeCategory);

  const handleCopyLink = (slug: string) => {
    const url = `${window.location.origin}/news/${slug}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'مؤخراً';
    try {
      return new Date(dateStr).toLocaleDateString('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn dir-rtl font-sans">
      
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-[#0B0B0F] border border-white/10 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-black bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>مباشر 24/7</span>
            </span>
            <span className="text-xs text-[#8A8F99] font-medium">| التغطية الرسمية الموحدة</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-[#F5F6F8] flex items-center gap-2.5">
            <Newspaper className="w-6 h-6 text-[#D4D7DE]" />
            <span>الأخبار والتحليلات الاقتصادية</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#8A8F99]">
            تغطية فورية وحصرية لأخبار أسواق الذهب، القرارات البنكية، والتحليلات المباشرة المنشورة من قبل إدارة GoldPulse Live.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-bold text-[#B0B5BF] bg-[#070709] px-4 py-2.5 rounded-2xl border border-white/10">
            إجمالي الأخبار المنشورة: <strong className="text-[#F5F6F8] font-mono font-black">{publishedNews.length}</strong>
          </span>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
        <button
          onClick={() => setActiveCategory('all')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition shrink-0 cursor-pointer ${
            activeCategory === 'all'
              ? 'bg-[#C9A24B] text-[#050506] shadow-md'
              : 'bg-[#0B0B0F] text-[#8A8F99] hover:text-[#F5F6F8] border border-white/10'
          }`}
        >
          جميع الأخبار ({publishedNews.length})
        </button>
        <button
          onClick={() => setActiveCategory('gold')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition shrink-0 cursor-pointer ${
            activeCategory === 'gold'
              ? 'bg-[#C9A24B] text-[#050506] shadow-md'
              : 'bg-[#0B0B0F] text-[#8A8F99] hover:text-[#F5F6F8] border border-white/10'
          }`}
        >
          أسواق الذهب
        </button>
        <button
          onClick={() => setActiveCategory('forex')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition shrink-0 cursor-pointer ${
            activeCategory === 'forex'
              ? 'bg-[#C9A24B] text-[#050506] shadow-md'
              : 'bg-[#0B0B0F] text-[#8A8F99] hover:text-[#F5F6F8] border border-white/10'
          }`}
        >
          العملات والفيدرالي
        </button>
        <button
          onClick={() => setActiveCategory('crypto')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition shrink-0 cursor-pointer ${
            activeCategory === 'crypto'
              ? 'bg-[#C9A24B] text-[#050506] shadow-md'
              : 'bg-[#0B0B0F] text-[#8A8F99] hover:text-[#F5F6F8] border border-white/10'
          }`}
        >
          العملات الرقمية
        </button>
      </div>

      {/* Articles Grid */}
      {filteredNews.length === 0 ? (
        <div className="p-12 text-center bg-[#0B0B0F] rounded-3xl border border-white/10 space-y-2">
          <Newspaper className="w-12 h-12 text-[#D4D7DE] mx-auto mb-1" />
          <h3 className="text-base font-black text-[#F5F6F8]">لا توجد أخبار حالياً</h3>
          <p className="text-xs text-[#8A8F99] max-w-md mx-auto">
            وسيتم عرض الأخبار بمجرد نشرها من لوحة الإدارة.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredNews.map((article) => {
            const isFeatured = !!article.isFeatured;
            const isUrgent = !!article.isUrgent;
            const pubDate = formatDate(article.publishedAt || article.createdAt);

            return (
              <div
                key={article.id}
                className={`group bg-[#0B0B0F] rounded-3xl border overflow-hidden flex flex-col justify-between transition-all duration-300 hover:shadow-2xl ${
                  isFeatured 
                    ? 'border-[#C9A24B] ring-1 ring-[#C9A24B]/30 shadow-lg shadow-[#C9A24B]/5' 
                    : 'border-white/10 hover:border-white/25'
                }`}
              >
                {/* Article Header & Image */}
                <div className="space-y-4">
                  
                  {/* Image Container */}
                  <div className="relative aspect-video w-full bg-[#070709] overflow-hidden">
                    {article.imageUrl ? (
                      <img
                        src={article.imageUrl}
                        alt={article.titleAr || article.titleEn}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#17171D] to-[#070709] flex items-center justify-center p-6 text-center">
                        <Newspaper className="w-10 h-10 text-[#8A8F99] opacity-60" />
                      </div>
                    )}

                    {/* Top Badges */}
                    <div className="absolute top-3 right-3 flex items-center gap-1.5 flex-wrap">
                      {isFeatured && (
                        <span className="px-2.5 py-1 rounded-full bg-[#C9A24B] text-[#050506] font-black text-[10px] shadow-lg flex items-center gap-1">
                          <Star className="w-3 h-3 fill-[#050506]" />
                          <span>مميز</span>
                        </span>
                      )}

                      {isUrgent && (
                        <span className="px-2.5 py-1 rounded-full bg-[#17171D] text-[#F5F6F8] border border-white/35 font-black text-[10px] shadow-lg flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3 text-[#D4D7DE]" />
                          <span>عاجل</span>
                        </span>
                      )}

                      <span className="px-2.5 py-1 rounded-full bg-[#070709]/85 backdrop-blur-md text-[#D4D7DE] font-bold text-[10px] border border-white/15">
                        {article.categoryLabelAr || article.category}
                      </span>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between text-[11px] text-[#8A8F99] font-medium">
                      <span className="flex items-center gap-1 text-[#8A8F99]">
                        <Clock className="w-3.5 h-3.5 text-[#8A8F99]" />
                        <span>{pubDate}</span>
                      </span>
                      {article.source && (
                        <span className="text-[10px] text-[#D4D7DE] font-bold bg-[#111115] border border-[#C9A24B]/35 px-2 py-0.5 rounded">
                          {article.source}
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm sm:text-base font-black text-[#F5F6F8] leading-snug group-hover:text-[#D4D7DE] transition-colors line-clamp-2">
                      {article.titleAr || article.titleEn}
                    </h3>

                    <p className="text-xs text-[#B0B5BF] leading-relaxed line-clamp-3">
                      {article.summaryAr || article.summaryEn}
                    </p>
                  </div>

                </div>

                {/* Footer Button */}
                <div className="p-5 pt-0 mt-2">
                  <button
                    onClick={() => setSelectedArticle(article)}
                    className="w-full py-3 rounded-2xl bg-[#070709] hover:bg-[#C9A24B] text-[#D4D7DE] hover:text-[#050506] border border-white/15 hover:border-[#C9A24B] font-black text-xs transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-md group/btn"
                  >
                    <BookOpen className="w-4 h-4 text-[#D4D7DE] group-hover/btn:text-[#050506] transition-colors" />
                    <span>قراءة الخبر</span>
                    <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover/btn:-translate-x-1" />
                  </button>
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* ARTICLE READER MODAL */}
      {selectedArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050506]/85 backdrop-blur-md animate-fadeIn dir-rtl">
          <div className="bg-[#0B0B0F] border border-white/15 rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl space-y-6 p-6 sm:p-8 relative custom-scrollbar">
            
            {/* Modal Header Actions */}
            <div className="flex items-center justify-between border-b border-white/10 pb-4 sticky top-0 bg-[#0B0B0F]/95 backdrop-blur-md z-10 -mt-2 pt-2">
              <div className="flex items-center gap-2">
                {selectedArticle.isFeatured && (
                  <span className="px-2.5 py-1 rounded-full bg-[#C9A24B] text-[#050506] font-black text-[10px] flex items-center gap-1">
                    <Star className="w-3 h-3 fill-[#050506]" />
                    <span>خبر مميز</span>
                  </span>
                )}
                <span className="px-3 py-1 rounded-full bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 text-xs font-black">
                  {selectedArticle.categoryLabelAr || selectedArticle.category}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleCopyLink(selectedArticle.slugAr)}
                  className="p-2 rounded-xl bg-[#070709] hover:bg-[#17171D] text-[#D4D7DE] hover:text-[#F5F6F8] border border-white/15 transition cursor-pointer flex items-center gap-1 text-xs font-bold"
                  title="مشاركة رابط الخبر"
                >
                  {copiedLink ? <Check className="w-4 h-4 text-[#F5F6F8]" /> : <Share2 className="w-4 h-4" />}
                  <span className="hidden sm:inline">{copiedLink ? 'تم نسخ الرابط' : 'مشاركة'}</span>
                </button>

                <button
                  onClick={() => setSelectedArticle(null)}
                  className="p-2 rounded-xl bg-[#070709] hover:bg-[#17171D] text-[#B0B5BF] hover:text-[#F5F6F8] border border-white/15 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="space-y-6">
              
              {/* Image banner */}
              {selectedArticle.imageUrl && (
                <div className="aspect-video w-full rounded-2xl overflow-hidden bg-[#070709] border border-white/10">
                  <img
                    src={selectedArticle.imageUrl}
                    alt={selectedArticle.titleAr || selectedArticle.titleEn}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Date & Source info */}
              <div className="flex items-center justify-between text-xs text-[#8A8F99] font-medium pb-2 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#D4D7DE]" />
                  <span>تاريخ النشر: <strong className="text-[#F5F6F8]">{formatDate(selectedArticle.publishedAt || selectedArticle.createdAt)}</strong></span>
                </div>
                {selectedArticle.source && (
                  <span>المصدر: <strong className="text-[#F5F6F8]">{selectedArticle.source}</strong></span>
                )}
              </div>

              {/* Title */}
              <h1 className="text-xl sm:text-2xl font-black text-[#F5F6F8] leading-tight">
                {selectedArticle.titleAr || selectedArticle.titleEn}
              </h1>

              {/* Summary box */}
              {(selectedArticle.summaryAr || selectedArticle.summaryEn) && (
                <div className="p-4 rounded-2xl bg-[#070709] border-r-4 border-[#C9A24B] text-xs sm:text-sm text-[#D4D7DE] leading-relaxed font-bold">
                  {selectedArticle.summaryAr || selectedArticle.summaryEn}
                </div>
              )}

              {/* Main Body Article */}
              <div className="text-xs sm:text-sm text-[#D4D7DE] leading-relaxed space-y-4 pt-2 border-t border-white/10">
                {selectedArticle.contentAr || selectedArticle.contentEn ? (
                  <div 
                    className="prose prose-invert max-w-none text-[#D4D7DE] text-xs sm:text-sm leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(selectedArticle.contentAr || selectedArticle.contentEn || '') }}
                  />
                ) : (
                  <p className="text-[#8A8F99] italic">
                    لا يوجد محتوى إضافي تفصيلي لهذا الخبر، تابع التحديثات اللحظية عبر لوحة التحليلات.
                  </p>
                )}
              </div>

            </div>

            {/* Footer Close */}
            <div className="pt-4 border-t border-white/10 flex items-center justify-between">
              <button
                onClick={() => setSelectedArticle(null)}
                className="px-6 py-2.5 rounded-xl bg-[#070709] hover:bg-[#17171D] text-[#F5F6F8] font-bold text-xs border border-white/15 transition cursor-pointer"
              >
                إغلاق النافذة
              </button>

              <a
                href={`/news/${selectedArticle.slugAr}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-black text-[#D4D7DE] hover:text-[#F5F6F8] hover:underline flex items-center gap-1"
              >
                <span>فتح صفحة الخبر العامة</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
