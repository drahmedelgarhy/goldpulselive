import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Globe,
  RefreshCw,
  Coins,
  Layers,
  SlidersHorizontal,
  ChevronLeft,
  ArrowUpRight,
  ShieldAlert,
} from 'lucide-react';
import {
  ALL_COUNTRIES,
  CountryInfo,
  CountryRegion,
  REGION_NAMES_AR,
  TAX_STAMP_DISCLAIMER_AR,
} from '../../data/countriesData';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { APP_CONFIG } from '../../config/appConfig';
import { InContentNativeAd } from '../ads/InContentNativeAd';
import { CountryFlag } from '../common/CountryFlag';

interface GlobalPricesHubProps {
  onNavigateToGold: (slug: string) => void;
  onNavigateToSilver: (slug: string) => void;
  onNavigateTab?: (tab: string) => void;
}

type SortOption = 'popular' | 'name-asc' | 'currency-asc';

export const GlobalPricesHub: React.FC<GlobalPricesHubProps> = ({
  onNavigateToGold,
  onNavigateTab,
}) => {
  const { assets, getExchangeRate, lastUpdated, refreshData, isLoading } = useMarketData();
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<CountryRegion | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('popular');

  const goldSpotUsd = assets['XAU/USD']?.price || 0;
  const silverSpotUsd = assets['XAG/USD']?.price || 0;
  const taxDisclaimerText = t('taxDisclaimer', { defaultValue: TAX_STAMP_DISCLAIMER_AR });

  useEffect(() => {
    const base = APP_CONFIG.PRODUCTION_BASE_URL.replace(/\/$/, '');
    const canonicalUrl = `${base}${buildLocalizedPath('/prices', language)}`;
    updateHeadMetaData({
      title: isAr
        ? 'أسعار الذهب والفضة حول العالم اليوم — 63 دولة تحديث لحظي'
        : 'Global Live Gold & Silver Prices — 63 Countries',
      description: isAr
        ? `تابع أسعار الذهب والفضة اليوم في 63 دولة عربية وعالمية بجميع العيارات والعملات المحلية مقابل الدولار لحظياً. ${TAX_STAMP_DISCLAIMER_AR}`
        : 'Track live international gold and silver prices across 63 countries and local currencies in real time.',
      canonicalUrl,
      lang: language,
      keywords: [
        'أسعار الذهب اليوم',
        'سعر الذهب عالميا',
        'أسعار الذهب في الدول العربية',
        'سعر الفضة اليوم',
        'global gold prices',
        'live gold price per country',
        'XAU/USD live',
      ],
      schemas: [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: isAr ? 'الرئيسية' : 'Home', item: `${base}${buildLocalizedPath('/', language)}` },
            { '@type': 'ListItem', position: 2, name: isAr ? 'أسعار الذهب حول العالم' : 'Global Prices', item: canonicalUrl },
          ],
        },
      ],
    });
  }, [language, isAr]);

  // Filter & Search Logic
  const filteredCountries = useMemo(() => {
    let result = (ALL_COUNTRIES || []).filter((c) => {
      if (!c) return false;
      const q = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !q ||
        c.nameAr.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.currencyNameAr.toLowerCase().includes(q) ||
        c.currencyCode.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q);

      const matchesRegion = selectedRegion === 'all' || c.region === selectedRegion;

      return matchesSearch && matchesRegion;
    });

    // Sorting Logic
    return result.sort((a, b) => {
      // 1- مصر 🇪🇬 (slug: 'egypt') always first
      // 2- السعودية 🇸🇦 (slug: 'saudi-arabia') always second
      const getPrio = (c: CountryInfo) => {
        if (c.slug === 'egypt') return 1;
        if (c.slug === 'saudi-arabia') return 2;
        return 100;
      };

      const prioA = getPrio(a);
      const prioB = getPrio(b);
      if (prioA !== prioB) return prioA - prioB;

      if (sortBy === 'popular') {
        if (a.popular && !b.popular) return -1;
        if (!a.popular && b.popular) return 1;
        return 0;
      } else if (sortBy === 'name-asc') {
        return a.nameAr.localeCompare(b.nameAr, 'ar');
      } else if (sortBy === 'currency-asc') {
        return a.currencyCode.localeCompare(b.currencyCode);
      }
      return 0;
    });
  }, [searchTerm, selectedRegion, sortBy]);

  // Group countries by region when viewing all or specific region
  const REGION_KEYS: CountryRegion[] = [
    'arab',
    'europe',
    'asia',
    'africa',
    'north-america',
    'south-america',
    'oceania',
    'rest-of-world',
  ];

  const groupedByRegion = useMemo(() => {
    const map = new Map<CountryRegion, CountryInfo[]>();
    REGION_KEYS.forEach((reg) => map.set(reg, []));

    filteredCountries.forEach((c) => {
      const list = map.get(c.region) || [];
      list.push(c);
      map.set(c.region, list);
    });

    return map;
  }, [filteredCountries]);

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-8 pb-16 font-['IBM_Plex_Sans_Arabic',sans-serif]">
      {/* 1. Hero Section - Obsidian / Brushed Silver / Restrained Metallic Gold */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B0B0F] via-[#050506] to-[#111115] text-white p-6 sm:p-10 border border-white/10 shadow-2xl">
        <div className="relative z-10 space-y-4 max-w-4xl">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs font-black shadow-sm">
            <Globe className="w-4 h-4 text-[#D4D7DE]" />
            <span>
              {isAr
                ? `شبكة التغطية المباشرة حول العالم (${ALL_COUNTRIES.length} دولة)`
                : `Global Live Coverage Network (${ALL_COUNTRIES.length} Countries)`}
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white leading-tight">
            {isAr ? 'أسعار الذهب والفضة حول العالم' : 'Global Gold & Silver Prices'}
          </h1>

          <p className="text-[#B0B5BF] text-xs sm:text-sm leading-relaxed font-medium max-w-3xl">
            {isAr
              ? 'دليلك الشامل واللحظي لأسعار جرام وأونصة الذهب والفضة بجميع العملات المحلية والعالمية. اختر أي دولة لعرض أسعار جميع العيارات والسبائك وحاسبة التداول المباشرة.'
              : 'Live per-gram and per-ounce gold and silver benchmarks across local and global currencies. Choose any country for karats, bullion, and live calculators.'}
          </p>

          {/* Mandatory Tax & Stamp Disclaimer Banner */}
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#111115] border border-[#C9A24B]/30 text-[#D4D7DE] text-xs font-extrabold">
            <ShieldAlert className="w-4 h-4 text-[#D4D7DE] shrink-0" />
            <span>{taxDisclaimerText}</span>
          </div>

          {/* Global Spot Rates Ticker */}
          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-white/10">
            <div className="flex items-center gap-2 bg-[#111115] px-3.5 py-2 rounded-xl border border-white/10">
              <span className={`w-2 h-2 rounded-full ${goldSpotUsd > 0 ? 'bg-[#C9A24B]' : 'bg-[#8A8F99]'}`} />
              <span className="text-xs text-[#8A8F99] font-bold">
                {isAr ? 'أونصة الذهب عالمياً:' : 'Global Gold Ounce:'}
              </span>
              <strong className="text-sm font-black text-white font-mono dir-ltr">
                {goldSpotUsd > 0 ? `$${goldSpotUsd.toFixed(2)}` : '—'}
              </strong>
            </div>

            <div className="flex items-center gap-2 bg-[#111115] px-3.5 py-2 rounded-xl border border-white/10">
              <span className={`w-2 h-2 rounded-full ${silverSpotUsd > 0 ? 'bg-[#D4D7DE]' : 'bg-[#8A8F99]'}`} />
              <span className="text-xs text-[#8A8F99] font-bold">
                {isAr ? 'أونصة الفضة عالمياً:' : 'Global Silver Ounce:'}
              </span>
              <strong className="text-sm font-black text-white font-mono dir-ltr">
                {silverSpotUsd > 0 ? `$${silverSpotUsd.toFixed(2)}` : '—'}
              </strong>
            </div>

            <button
              onClick={refreshData}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] text-xs text-[#D4D7DE] hover:text-white border border-[#C9A24B]/30 transition cursor-pointer font-bold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>
                {isAr ? 'تحديث الفيد المباشر' : 'Refresh Live Feed'} ({lastUpdated.toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US')})
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Quick Shortcuts to Bullion Center & Multi-Country Compare */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onNavigateTab?.('bullion')}
          className={`bg-[#0B0B0F] p-4 rounded-2xl border border-[#C9A24B]/30 hover:border-[#C9A24B] transition flex items-center justify-between cursor-pointer group ${isAr ? 'text-right' : 'text-left'}`}
        >
          <div>
            <span className="inline-block px-2 py-0.5 rounded-full bg-[#111115] border border-[#C9A24B]/30 text-[#D4D7DE] text-[10px] font-black mb-1">
              {isAr ? 'السبائك والمسكوكات' : 'Bullion & Coins'}
            </span>
            <h3 className="text-sm font-black text-white transition">
              {isAr
                ? 'مركز سبائك الذهب والجنيهات (من 1 جرام حتى 1 كيلو)'
                : 'Gold Bullion Bars & Coins Center (1g to 1kg)'}
            </h3>
            <p className="text-xs text-[#8A8F99] mt-0.5">
              {isAr
                ? 'احسب سعر السبيكة الخام والمصنعية والاسترداد ومحول التولة والأونصة'
                : 'Calculate raw bar price, workmanship fee, cashback, and tola/ounce conversions'}
            </p>
          </div>
          <ArrowUpRight className="w-5 h-5 text-[#D4D7DE] group-hover:text-white shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab?.('compare-gold')}
          className={`bg-[#0B0B0F] p-4 rounded-2xl border border-white/15 hover:border-[#C9A24B]/50 transition flex items-center justify-between cursor-pointer group ${isAr ? 'text-right' : 'text-left'}`}
        >
          <div>
            <span className="inline-block px-2 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] border border-white/15 text-[10px] font-black mb-1">
              {isAr ? 'مقارنة دولية' : 'Global Comparison'}
            </span>
            <h3 className="text-sm font-black text-white transition">
              {isAr
                ? 'مقارنة أسعار الذهب بين مصر والسعودية والإمارات والعالم'
                : 'Compare Gold Prices Across Egypt, Saudi, UAE & Worldwide'}
            </h3>
            <p className="text-xs text-[#8A8F99] mt-0.5">
              {isAr
                ? 'تفريق شفاف بين السعر العالمي المحوّل بالصرف ونطاق الفروقات المحلية'
                : 'Transparent spread breakdown between FX spot rates and local benchmarks'}
            </p>
          </div>
          <ArrowUpRight className="w-5 h-5 text-[#D4D7DE] group-hover:text-white shrink-0" />
        </button>
      </div>

      {/* Global Prices Hub In-Content Ad Slot #1 (After Quick Shortcuts) */}
      <InContentNativeAd
        slotKey="page:prices:slot-1"
        placement="content-slot-1"
        variant="native-card"
        nativeVariant="native"
        priority={8}
      />

      {/* 2. Interactive Search, Filter & Sort Controls */}
      <div className="bg-[#0B0B0F] p-5 rounded-3xl border border-white/10 space-y-4 shadow-sm">
        <div className="flex flex-col md:flex-row items-center gap-3">
          {/* Quick Search Input */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8A8F99]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={
                isAr
                  ? 'ابحث باسم الدولة أو العملة (مثل: مصر، السعودية، فرنسا، EGP، SAR)...'
                  : 'Search country or currency (e.g. Egypt, Saudi, USA, EGP, SAR)...'
              }
              className="w-full pr-10 pl-4 py-3 text-xs font-bold rounded-2xl bg-[#111115] border border-white/10 text-white placeholder-[#8A8F99] focus:outline-none focus:border-[#C9A24B]/50"
            />
          </div>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
            <SlidersHorizontal className="w-4 h-4 text-[#8A8F99] shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="py-3 px-4 text-xs font-bold rounded-2xl bg-[#111115] border border-white/10 text-white focus:outline-none focus:border-[#C9A24B]/50 cursor-pointer w-full md:w-auto"
            >
              <option value="popular">{isAr ? 'الأكثر شعبية وطلباً' : 'Most Popular'}</option>
              <option value="name-asc">{isAr ? 'ترتيب أبجدي (أ - ي)' : 'Alphabetical (A - Z)'}</option>
              <option value="currency-asc">{isAr ? 'حسب رمز العملة (ISO)' : 'Currency Code (ISO)'}</option>
            </select>
          </div>
        </div>

        {/* Continents / Region Tabs Slider */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar pt-1">
          <button
            onClick={() => setSelectedRegion('all')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
              selectedRegion === 'all'
                ? 'bg-[#C9A24B] text-[#050506] font-black shadow-md'
                : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:border-[#C9A24B]/50'
            }`}
          >
            <span>{isAr ? 'جميع دول العالم' : 'All Countries'}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/20">
              {ALL_COUNTRIES.length}
            </span>
          </button>

          {REGION_KEYS.map((regKey) => {
            const count = (ALL_COUNTRIES || []).filter((c) => c && c.region === regKey).length;
            const isSelected = selectedRegion === regKey;

            return (
              <button
                key={regKey}
                onClick={() => setSelectedRegion(regKey)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#C9A24B] text-[#050506] font-black shadow-md'
                    : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:border-[#C9A24B]/50'
                }`}
              >
                <span>{isAr ? REGION_NAMES_AR[regKey] : regKey.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/20">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Sectioned Countries Grid Display */}
      {filteredCountries.length === 0 ? (
        <div className="text-center py-16 bg-[#0B0B0F] rounded-3xl border border-white/10 p-8 space-y-3">
          <Globe className="w-12 h-12 text-[#8A8F99] mx-auto opacity-50" />
          <h3 className="text-lg font-bold text-white">
            {isAr ? 'لم يتم العثور على نتائج' : 'No Results Found'}
          </h3>
          <p className="text-xs text-[#8A8F99]">
            {isAr
              ? 'جرب البحث باستخدام اسم دولة آخر أو تغيير الفلتر المختارة.'
              : 'Try searching another country name or resetting your region filter.'}
          </p>
          <button
            onClick={() => {
              setSearchTerm('');
              setSelectedRegion('all');
            }}
            className="mt-2 px-5 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs cursor-pointer transition"
          >
            {isAr ? 'إعادة ضبط البحث' : 'Reset Search'}
          </button>
        </div>
      ) : selectedRegion !== 'all' || searchTerm ? (
        /* Single Flattened Grid View when searching or selecting a single region */
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#D4D7DE]" />
              <span>
                {selectedRegion !== 'all'
                  ? REGION_NAMES_AR[selectedRegion]
                  : 'نتائج البحث عن الدول'}
              </span>
            </h2>
            <span className="text-xs text-[#8A8F99] font-bold">
              {filteredCountries.length} دولة
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredCountries.map((country) => (
              <CountryCard
                key={country.slug}
                country={country}
                goldSpotUsd={goldSpotUsd}
                getExchangeRate={getExchangeRate}
                onNavigateToGold={onNavigateToGold}
              />
            ))}
          </div>
        </div>
      ) : (
        /* Categorized Grouped Grid View by Continent when on "All Countries" */
        <div className="space-y-10">
          {REGION_KEYS.map((regKey) => {
            const countriesInReg = groupedByRegion.get(regKey) || [];
            if (countriesInReg.length === 0) return null;

            return (
              <div key={regKey} className="space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h2 className="text-lg font-black text-white flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#C9A24B]" />
                    <span>{REGION_NAMES_AR[regKey]}</span>
                  </h2>
                  <span className="text-xs font-extrabold text-[#D4D7DE] bg-[#111115] border border-[#C9A24B]/30 px-2.5 py-1 rounded-full">
                    {countriesInReg.length} دولة
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {countriesInReg.map((country) => (
                    <CountryCard
                      key={country.slug}
                      country={country}
                      goldSpotUsd={goldSpotUsd}
                      getExchangeRate={getExchangeRate}
                      onNavigateToGold={onNavigateToGold}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Global Prices Hub In-Content Ad Slot #2 (Below Country Listings) */}
      <InContentNativeAd
        slotKey="page:prices:slot-2"
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />
    </div>
  );
};

// Sub-Component: Country Card Item
interface CountryCardProps {
  country: CountryInfo;
  goldSpotUsd: number;
  getExchangeRate: (currencyCode: string, fallbackRate: number) => number;
  onNavigateToGold: (slug: string) => void;
}

const CountryCard: React.FC<CountryCardProps> = ({
  country,
  goldSpotUsd,
  getExchangeRate,
  onNavigateToGold,
}) => {
  const rate = getExchangeRate(country.currencyCode, country.defaultExchangeRate);
  const ozGoldLocal = goldSpotUsd * rate;
  const gram24Local = ozGoldLocal / 31.1034768;

  return (
    <div
      onClick={() => onNavigateToGold(country.slug)}
      className="group relative bg-[#0B0B0F] border border-white/10 hover:border-[#C9A24B]/60 rounded-3xl p-5 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between cursor-pointer hover:-translate-y-1"
    >
      <div className="space-y-3">
        {/* Top Header: Flag, Currency Badge */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CountryFlag flag={country.flag} alt={country.nameAr} className="w-8 h-6" />
            <div>
              <h3 className="font-black text-sm sm:text-base text-white transition-colors leading-snug">
                {country.nameAr}
              </h3>
              <p className="text-[11px] text-[#8A8F99] font-medium truncate">
                {country.currencyNameAr}
              </p>
            </div>
          </div>

          <span className="text-[10px] font-black px-2 py-1 rounded-xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/30 font-mono">
            {country.currencyCode}
          </span>
        </div>

        {/* Price Preview Stat */}
        <div className="bg-[#111115] p-3 rounded-2xl border border-white/10 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-[#8A8F99] font-bold block">جرام الذهب عيار 24:</span>
            <span className="text-xs sm:text-sm font-black text-white font-mono dir-ltr block mt-0.5">
              {goldSpotUsd > 0
                ? `${gram24Local.toLocaleString(undefined, {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 2,
                  })} ${country.symbolNative}`
                : '—'}
            </span>
          </div>
          <Coins className="w-5 h-5 text-[#D4D7DE] shrink-0" />
        </div>
      </div>

      {/* Button: عرض الأسعار */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onNavigateToGold(country.slug);
        }}
        className="w-full mt-4 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs flex items-center justify-center gap-1.5 shadow-md transition cursor-pointer"
      >
        <span>عرض الأسعار</span>
        <ChevronLeft className="w-4 h-4" />
      </button>
    </div>
  );
};
