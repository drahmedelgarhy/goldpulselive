import React from 'react';
import {
  Coins,
  Globe,
  Newspaper,
  BookOpen,
  Layers,
  Calculator,
  Award,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { ALL_COUNTRIES, CountryData } from '../../data/countriesData';
import { useLanguage } from '../../providers/AppConfigProvider';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { SeoInternalLinksMesh } from '../common/SeoInternalLinksMesh';

interface CountryInternalLinksProps {
  currentCountry: CountryData;
  metalType: 'gold' | 'silver';
  onNavigateToGold: (slug: string) => void;
  onNavigateToSilver: (slug: string) => void;
  onNavigateTab?: (tab: string, slug?: string) => void;
  onNavigateToHistory?: (slug?: string) => void;
  onNavigatePair?: (pairSlug: string) => void;
}

export const CountryInternalLinks: React.FC<CountryInternalLinksProps> = ({
  currentCountry,
  metalType,
  onNavigateToGold,
  onNavigateToSilver,
  onNavigateTab,
  onNavigateToHistory,
  onNavigatePair,
}) => {
  const { t, language, dir } = useLanguage();
  const isAr = language === 'ar';
  const isGold = metalType === 'gold';
  const Chevron = dir === 'rtl' ? ChevronLeft : ChevronRight;
  const nameOf = (c: { nameAr: string; nameEn: string }) => (isAr ? c.nameAr : c.nameEn);

  const neighborSlugs =
    (currentCountry && currentCountry.neighbors) || [
      'saudi-arabia',
      'uae',
      'egypt',
      'qatar',
      'kuwait',
      'jordan',
    ];
  const neighborCountries = (ALL_COUNTRIES || [])
    .filter((c) => c && currentCountry && c.slug !== currentCountry.slug && neighborSlugs.includes(c.slug))
    .slice(0, 6);

  const isPlainLeftClick = (e: React.MouseEvent) =>
    !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0;

  const handleTabLinkClick = (tab: string, slug?: string) => (e: React.MouseEvent) => {
    if (!onNavigateTab || !isPlainLeftClick(e)) return;
    e.preventDefault();
    onNavigateTab(tab, slug);
  };

  const handleCountryMetalClick =
    (targetMetal: 'gold' | 'silver', slug: string) => (e: React.MouseEvent) => {
      if (!isPlainLeftClick(e)) return;
      e.preventDefault();
      if (targetMetal === 'gold') {
        onNavigateToGold(slug);
      } else {
        onNavigateToSilver(slug);
      }
    };

  const handleMeshNavigate = (path: string) => {
    if (!onNavigateTab) {
      window.location.assign(buildLocalizedPath(path, language));
      return;
    }
    const clean = path.replace(/^\/+|\/+$/g, '');
    if (clean.startsWith('gold-prices/') && clean !== 'gold-prices/compare') {
      onNavigateToGold(clean.slice('gold-prices/'.length));
    } else if (clean.startsWith('silver-prices/')) {
      onNavigateToSilver(clean.slice('silver-prices/'.length));
    } else if (clean === 'gold-prices/compare') {
      onNavigateTab('compare-gold');
    } else if (clean.startsWith('tools/')) {
      onNavigateTab('tools', clean.slice('tools/'.length));
    } else if (
      clean.startsWith('cryptocurrencies') ||
      [
        'gold-gram-price',
        'gold-pound-price',
        'gold-ounce-price',
        'gold-karats-guide',
        'how-gold-price-is-calculated',
        'raw-gold-vs-jewelry',
        'methodology',
        'corrections-policy',
      ].includes(clean)
    ) {
      window.history.pushState(null, '', buildLocalizedPath(path, language));
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      onNavigateTab(clean || 'home');
    }
  };

  const card =
    'rounded-2xl border border-white/10 bg-[#0B0B0F] p-4 flex flex-col justify-between gap-3';
  const btn =
    'w-full rounded-xl border border-[#C9A24B]/35 bg-[#111115] px-3 py-2 text-xs font-black text-[#D4D7DE] transition hover:border-[#C9A24B]/60 hover:text-white hover:bg-[#17171D] flex items-center justify-center gap-1.5 cursor-pointer';

  const crossMetalPath = isGold
    ? `/silver-prices/${currentCountry.slug}`
    : `/gold-prices/${currentCountry.slug}`;

  return (
    <div className="space-y-6">
      <div dir={dir} className="space-y-6 rounded-3xl border border-white/10 bg-[#050506] p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className="flex items-center gap-2 text-base font-black text-white sm:text-lg">
            <Layers className="h-5 w-5 text-[#D4D7DE]" />
            <span>{t('meshTitle')}</span>
          </h3>
          <span className="text-xs font-bold text-[#8A8F99]">{nameOf(currentCountry)}</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className={card}>
            <h4 className="text-sm font-black text-white">
              {isGold ? t('navSilver') : t('navGold')} · {nameOf(currentCountry)}
            </h4>
            <a
              href={buildLocalizedPath(crossMetalPath, language)}
              onClick={handleCountryMetalClick(isGold ? 'silver' : 'gold', currentCountry.slug)}
              className={btn}
            >
              <span>{isGold ? t('navSilver') : t('navGold')}</span>
              <Chevron className="h-4 w-4" />
            </a>
          </div>

          <div className={card}>
            <h4 className="text-sm font-black text-white">
              {isAr ? `تاريخ أسعار الذهب — ${currentCountry.nameAr}` : `${currentCountry.nameEn} Gold Annual Archive`}
            </h4>
            <a
              href={buildLocalizedPath(`/gold-prices/${currentCountry.slug}/history`, language)}
              onClick={(e) => {
                e.preventDefault();
                if (onNavigateToHistory) {
                  onNavigateToHistory(currentCountry.slug);
                } else {
                  const p = buildLocalizedPath(`/gold-prices/${currentCountry.slug}/history`, language);
                  window.history.pushState(null, '', p);
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }
              }}
              className={btn}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>{isAr ? 'الأرشيف السنوي الموثق' : 'Verified Yearly Table'}</span>
            </a>
          </div>

          {(currentCountry.slug === 'egypt' || currentCountry.slug === 'saudi-arabia' || currentCountry.slug === 'uae') && (
            <div className={card}>
              <h4 className="text-sm font-black text-white">
                {currentCountry.slug === 'egypt'
                  ? isAr ? 'سعر الدولار مقابل الجنيه والذهب' : 'USD/EGP & Egypt Gold'
                  : currentCountry.slug === 'saudi-arabia'
                  ? isAr ? 'سعر الدولار مقابل الريال والذهب' : 'USD/SAR & Saudi Gold'
                  : isAr ? 'سعر الدولار مقابل الدرهم والذهب' : 'USD/AED & UAE Gold'}
              </h4>
              <a
                href={buildLocalizedPath(
                  currentCountry.slug === 'egypt'
                    ? '/prices/usd-egp'
                    : currentCountry.slug === 'saudi-arabia'
                    ? '/prices/usd-sar'
                    : '/prices/usd-aed',
                  language
                )}
                onClick={(e) => {
                  const pairSlug =
                    currentCountry.slug === 'egypt'
                      ? 'usd-egp'
                      : currentCountry.slug === 'saudi-arabia'
                      ? 'usd-sar'
                      : 'usd-aed';
                  e.preventDefault();
                  if (onNavigatePair) {
                    onNavigatePair(pairSlug);
                  } else {
                    const p = buildLocalizedPath(`/prices/${pairSlug}`, language);
                    window.history.pushState(null, '', p);
                    window.dispatchEvent(new PopStateEvent('popstate'));
                  }
                }}
                className={btn}
              >
                <Coins className="h-3.5 w-3.5" />
                <span>
                  {currentCountry.slug === 'egypt'
                    ? 'USD/EGP'
                    : currentCountry.slug === 'saudi-arabia'
                    ? 'USD/SAR'
                    : 'USD/AED'}
                </span>
              </a>
            </div>
          )}

          <div className={card}>
            <h4 className="text-sm font-black text-white">
              {isAr ? 'حاسبة مصنعية الذهب والضريبة' : 'Gold Making Fee & VAT Calculator'}
            </h4>
            <a
              href={buildLocalizedPath('/tools/gold-making-fee', language)}
              onClick={handleTabLinkClick('tools', 'gold-making-fee')}
              className={btn}
            >
              <Calculator className="h-3.5 w-3.5" />
              <span>{isAr ? 'احسب المصنعية والدمغة' : 'Calculate Making Fee'}</span>
            </a>
          </div>

          <div className={card}>
            <h4 className="text-sm font-black text-white">
              {isAr ? 'حاسبة زكاة الذهب والمال' : 'Gold & Bullion Zakat Calculator'}
            </h4>
            <a
              href={buildLocalizedPath('/tools/gold-zakat', language)}
              onClick={handleTabLinkClick('tools', 'gold-zakat')}
              className={btn}
            >
              <Award className="h-3.5 w-3.5" />
              <span>{isAr ? 'حساب نصاب الزكاة (85g)' : 'Calculate 2.5% Zakat'}</span>
            </a>
          </div>

          <div className={card}>
            <h4 className="text-sm font-black text-white">{t('globalCountries')}</h4>
            <a
              href={buildLocalizedPath('/prices', language)}
              onClick={handleTabLinkClick('worldwide')}
              className={btn}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>XAU/USD · XAG/USD</span>
            </a>
          </div>

          <div className={card}>
            <h4 className="text-sm font-black text-white">{t('navNews')}</h4>
            <a
              href={buildLocalizedPath('/news', language)}
              onClick={handleTabLinkClick('news')}
              className={btn}
            >
              <Newspaper className="h-3.5 w-3.5" />
              <span>{t('navNews')}</span>
            </a>
          </div>

          <div className={card}>
            <h4 className="text-sm font-black text-white">{isAr ? 'التحليل الفني المباشر' : 'Live Technical Analysis'}</h4>
            <a
              href={buildLocalizedPath('/technical-analysis', language)}
              onClick={handleTabLinkClick('technical')}
              className={btn}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>{isAr ? 'التحليل الفني المباشر' : 'Live Technical Analysis'}</span>
            </a>
          </div>

          {isGold && (
            <div className={`${card} md:col-span-2 lg:col-span-3`}>
              <h4 className="flex items-center gap-2 text-xs font-black text-white">
                <Coins className="h-4 w-4 text-[#C9A24B]" />
                <span>
                  {isAr
                    ? `صفحات عيارات الذهب وأدلة التسعير لـ ${currentCountry.nameAr}`
                    : `${currentCountry.nameEn} Karat Pages & Pricing Guides`}
                </span>
              </h4>
              <div className="flex flex-wrap gap-2">
                {(['24k', '22k', '21k', '18k', '14k'] as const).map((kSlug) => {
                  const kNum = kSlug.replace('k', '');
                  const kHref = buildLocalizedPath(
                    `/gold-prices/${currentCountry.slug}/${kSlug}`,
                    language
                  );
                  return (
                    <a
                      key={kSlug}
                      href={kHref}
                      onClick={(e) => {
                        if (!isPlainLeftClick(e)) return;
                        e.preventDefault();
                        window.history.pushState(null, '', kHref);
                        window.dispatchEvent(new PopStateEvent('popstate'));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="rounded-xl border border-[#C9A24B]/35 bg-[#111115] px-3 py-1.5 text-xs font-bold text-[#D4D7DE] transition hover:border-[#C9A24B] hover:text-white cursor-pointer"
                    >
                      {isAr
                        ? `عيار ${kNum} في ${currentCountry.nameAr}`
                        : `${kSlug.toUpperCase()} in ${currentCountry.nameEn}`}
                    </a>
                  );
                })}
                <a
                  href={buildLocalizedPath('/gold-gram-price', language)}
                  onClick={handleTabLinkClick('gold-gram-price')}
                  className="rounded-xl border border-white/15 bg-[#111115] px-3 py-1.5 text-xs font-bold text-[#D4D7DE] transition hover:border-[#C9A24B]/60 hover:text-white cursor-pointer"
                >
                  {isAr ? 'دليل سعر جرام الذهب' : 'Gold Gram Guide'}
                </a>
                <a
                  href={buildLocalizedPath('/gold-pound-price', language)}
                  onClick={handleTabLinkClick('gold-pound-price')}
                  className="rounded-xl border border-white/15 bg-[#111115] px-3 py-1.5 text-xs font-bold text-[#D4D7DE] transition hover:border-[#C9A24B]/60 hover:text-white cursor-pointer"
                >
                  {isAr ? 'سعر الجنيه الذهب' : 'Gold Pound Guide'}
                </a>
                <a
                  href={buildLocalizedPath('/raw-gold-vs-jewelry', language)}
                  onClick={handleTabLinkClick('raw-gold-vs-jewelry')}
                  className="rounded-xl border border-white/15 bg-[#111115] px-3 py-1.5 text-xs font-bold text-[#D4D7DE] transition hover:border-[#C9A24B]/60 hover:text-white cursor-pointer"
                >
                  {isAr ? 'الذهب الخام مقابل المشغولات' : 'Bullion vs Jewelry'}
                </a>
              </div>
            </div>
          )}

          <div className={`${card} md:col-span-2 lg:col-span-3`}>
            <h4 className="flex items-center gap-2 text-xs font-black text-white">
              <Coins className="h-4 w-4 text-[#D4D7DE]" />
              <span>
                {isGold
                  ? isAr
                    ? 'أسعار الذهب في الدول المجاورة والأسواق الإقليمية'
                    : 'Gold Prices in Neighboring & Regional Markets'
                  : isAr
                    ? 'أسعار الفضة في الدول المجاورة والأسواق الإقليمية'
                    : 'Silver Prices in Neighboring & Regional Markets'}
              </span>
            </h4>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {neighborCountries.map((c) => {
                const neighborPath = isGold ? `/gold-prices/${c.slug}` : `/silver-prices/${c.slug}`;
                return (
                  <a
                    key={c.slug}
                    href={buildLocalizedPath(neighborPath, language)}
                    onClick={handleCountryMetalClick(isGold ? 'gold' : 'silver', c.slug)}
                    className="group flex items-center justify-between gap-1 rounded-xl border border-white/10 bg-[#111115] p-2.5 text-xs font-bold text-[#D4D7DE] transition hover:border-[#C9A24B]/50 hover:text-white cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 overflow-hidden">
                      <span className="text-base">{c.flag}</span>
                      <span className="truncate">{nameOf(c)}</span>
                    </span>
                    <Chevron className="h-3.5 w-3.5 shrink-0 text-[#8A8F99] group-hover:text-white" />
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <SeoInternalLinksMesh onNavigate={handleMeshNavigate} />
    </div>
  );
};
