import React from 'react';
import { Newspaper, Clock, Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import { CountryData } from '../../data/countriesData';
import { newsService } from '../../services/newsService';
import { useAppConfig } from '../../providers/AppConfigProvider';

interface CountryNewsSectionProps {
  country: CountryData;
  metalType: 'gold' | 'silver';
  spotPriceUsd: number;
  onNavigateTab?: (tab: string, slug?: string) => void;
}

export const CountryNewsSection: React.FC<CountryNewsSectionProps> = ({
  country,
  metalType,
  spotPriceUsd,
  onNavigateTab,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const DirChevron = isAr ? ChevronLeft : ChevronRight;
  const isGold = metalType === 'gold';
  const metalLabelAr = isGold ? 'الذهب' : 'الفضة';
  const metalLabel = isGold ? (isAr ? 'الذهب' : 'Gold') : (isAr ? 'الفضة' : 'Silver');
  const countryName = isAr ? country.nameAr : country.nameEn;

  // Fetch published news items matching the country or relevant precious metal market coverage
  const { items: countryNewsList, isCountrySpecific } = React.useMemo(() => {
    const allPublished = newsService.getNews({ status: 'published' }) || [];
    const directMatches = allPublished.filter(
      (n) =>
        n.category === country.slug ||
        (n.titleAr && n.titleAr.includes(country.nameAr)) ||
        (n.summaryAr && n.summaryAr.includes(country.nameAr)) ||
        (n.titleEn && n.titleEn.toLowerCase().includes(country.nameEn.toLowerCase()))
    );

    if (directMatches.length > 0) {
      return { items: directMatches.slice(0, 4), isCountrySpecific: true };
    }

    const metalMatches = allPublished.filter(
      (n) =>
        (n.titleAr && n.titleAr.includes(metalLabelAr)) ||
        (n.summaryAr && n.summaryAr.includes(metalLabelAr)) ||
        n.category === 'gold' ||
        n.category === 'metals'
    );

    return { items: metalMatches.slice(0, 4), isCountrySpecific: false };
  }, [country, metalLabelAr]);

  if (countryNewsList.length === 0) return null;

  const handleOpenArticle = (slug?: string) => {
    if (slug && onNavigateTab) {
      onNavigateTab('news', slug);
      return;
    }
    if (slug && typeof window !== 'undefined') {
      const target = `/news/${slug}`;
      window.history.pushState(null, '', target);
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  return (
    <section dir={isAr ? 'rtl' : 'ltr'} className="goldprice-panel rounded-3xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <h3 className="text-base font-black text-white flex items-center gap-2">
          <Newspaper className="w-5 h-5 text-[#D4D7DE]" />
          <span>
            {isCountrySpecific
              ? isAr
                ? `أخبار وتقارير سوق ${metalLabel} في ${countryName}`
                : `${metalLabel} Market News & Reports in ${countryName}`
              : isAr
                ? `تقارير وتحليلات سوق ${metalLabel} العالمية المرتبطة بـ ${countryName}`
                : `Global ${metalLabel} Market Insights Related to ${countryName}`}
          </span>
        </h3>

        <div className="flex items-center gap-3 text-xs">
          <span className="font-mono text-[#8A8F99] dir-ltr">
            {isGold ? 'XAU/USD' : 'XAG/USD'}: {spotPriceUsd > 0 ? `$${spotPriceUsd.toFixed(2)}` : '—'}
          </span>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('news')}
              className="inline-flex items-center gap-1 font-extrabold text-[#D4D7DE] hover:text-white transition cursor-pointer"
            >
              <span>{isAr ? 'جميع التقارير' : 'All Reports'}</span>
              <DirChevron className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {countryNewsList.map((item) => {
          const articleTitle = isAr ? item.titleAr : item.titleEn || item.titleAr;
          const articleSummary = isAr ? item.summaryAr : (item as any).summaryEn || item.summaryAr;
          const categoryLabel = isAr ? item.categoryLabelAr : (item as any).categoryLabelEn || item.categoryLabelAr;
          return (
          <article
            key={item.id}
            onClick={() => handleOpenArticle(item.slug)}
            className="flex flex-col sm:flex-row gap-4 p-4 rounded-2xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/45 transition group cursor-pointer"
          >
            {item.imageUrl && (
              <div className="w-full sm:w-32 h-28 shrink-0 rounded-xl overflow-hidden bg-[#0B0B0F] relative">
                <img
                  src={item.imageUrl}
                  alt={articleTitle}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  loading="lazy"
                />
                {categoryLabel && (
                  <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-md text-[9.5px] font-bold bg-[#0B0B0F]/90 text-[#D4D7DE] border border-white/15">
                    {categoryLabel}
                  </span>
                )}
              </div>
            )}

            <div className="flex-1 min-w-0 space-y-2 flex flex-col justify-between">
              <div>
                <h4 className="font-extrabold text-xs sm:text-sm text-white group-hover:text-[#D4D7DE] transition line-clamp-2">
                  {articleTitle}
                </h4>
                <p className="text-[11px] text-[#8A8F99] line-clamp-2 mt-1">
                  {articleSummary}
                </p>
              </div>

              <div className="flex items-center justify-between text-[10px] text-[#8A8F99] font-medium pt-1.5 border-t border-white/10">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[#D4D7DE]" />
                  <span>{item.timeAgo}</span>
                </span>
                {typeof item.views === 'number' && (
                  <span className="flex items-center gap-1 font-mono">
                    <Eye className="w-3 h-3 text-[#8A8F99]" />
                    <span>{item.views.toLocaleString('en-US')}</span>
                  </span>
                )}
              </div>
            </div>
          </article>
          );
        })}
      </div>
    </section>
  );
};
