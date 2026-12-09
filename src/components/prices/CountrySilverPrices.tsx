import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  BarChart2,
  ShieldAlert,
  Globe,
  Scale,
} from 'lucide-react';
import {
  TROY_OUNCE_GRAMS,
  TAX_STAMP_DISCLAIMER_AR,
  TAX_STAMP_DISCLAIMER_EN,
  fetchGlobalFxRates,
  getCountryBySlug,
  getCountryMarketMeta,
} from '../../data/countriesData';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { APP_CONFIG } from '../../config/appConfig';

// Sub-components
import { CountryBreadcrumb } from './CountryBreadcrumb';
import { CountryLiveChart } from './CountryLiveChart';
import { CountryPriceEvolution } from './CountryPriceEvolution';
import { CountryCalculator } from './CountryCalculator';
import { CountryFAQSection, buildCountryFaqs } from './CountryFAQSection';
import { CountryInternalLinks } from './CountryInternalLinks';
import { InContentNativeAd } from '../ads/InContentNativeAd';

interface CountrySilverPricesProps {
  countrySlug: string;
  isGlobalHub?: boolean;
  onBackToHub: () => void;
  onNavigateToGold: (slug: string) => void;
  onNavigateToSilver?: (slug: string) => void;
  onNavigateTab?: (tab: string, slug?: string) => void;
}

export const CountrySilverPrices: React.FC<CountrySilverPricesProps> = ({
  countrySlug,
  isGlobalHub = false,
  onBackToHub,
  onNavigateToGold,
  onNavigateToSilver,
  onNavigateTab,
}) => {
  const country = getCountryBySlug(countrySlug);
  const { assets, getExchangeRate, lastUpdated } = useMarketData();
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const DirChevron = isAr ? ChevronLeft : ChevronRight;

  const taxDisclaimerText = isAr ? TAX_STAMP_DISCLAIMER_AR : TAX_STAMP_DISCLAIMER_EN;
  const marketMeta = useMemo(() => (country ? getCountryMarketMeta(country) : null), [country]);

  const [apiFxRates, setApiFxRates] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    if (!country || country.slug === 'egypt' || country.currencyCode === 'USD') return;
    let cancelled = false;
    fetchGlobalFxRates().then((rates) => {
      if (!cancelled && rates) setApiFxRates(rates);
    });
    return () => {
      cancelled = true;
    };
  }, [country?.slug, country?.currencyCode]);

  const silverSpotUsd =
    assets['XAG/USD']?.price ||
    Number((typeof window !== 'undefined' && (window as any).__GP_SSR_INIT__?.liveMarket?.xagUsd) || 0);
  const exchangeRate = country
    ? country.slug === 'egypt'
      ? assets['USD/EGP']?.price || getExchangeRate('EGP', country.defaultExchangeRate)
      : apiFxRates?.[country.currencyCode.toUpperCase()] ||
        getExchangeRate(country.currencyCode, country.defaultExchangeRate)
    : 1;

  // Genuine Silver Spot Calculations (Zero Synthetic Spreads!)
  const hasLiveSilver = silverSpotUsd > 0;
  const ozLocal = hasLiveSilver ? silverSpotUsd * exchangeRate : 0;
  const gram999Usd = hasLiveSilver ? silverSpotUsd / TROY_OUNCE_GRAMS : 0;
  const gram999Local = hasLiveSilver ? ozLocal / TROY_OUNCE_GRAMS : 0;
  const gram925Local = gram999Local * 0.925;

  const formattedUpdatedTimestamp = useMemo(() => {
    const dt = lastUpdated instanceof Date && !Number.isNaN(lastUpdated.getTime()) ? lastUpdated : new Date();
    const tz = marketMeta?.timezone || 'UTC';
    try {
      return new Intl.DateTimeFormat(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        timeZone: tz,
        timeZoneName: 'short',
      }).format(dt);
    } catch {
      return `${dt.toISOString().replace('T', ' ').slice(0, 19)} UTC`;
    }
  }, [lastUpdated, marketMeta?.timezone, isAr]);

  // Silver Purities Table Data
  const silverPurities = [
    {
      purity: '999',
      purityPct: '99.9%',
      labelAr: 'فضة عيار 999 (نقية للسبائك والادخار)',
      labelEn: '999 Fine Silver (Pure Investment Bullion)',
      ratio: 0.999,
      popular: true,
    },
    {
      purity: '958',
      purityPct: '95.8%',
      labelAr: 'فضة عيار 958 (فضة بريتانيا)',
      labelEn: '958 Britannia Silver',
      ratio: 0.958,
      popular: false,
    },
    {
      purity: '925',
      purityPct: '92.5%',
      labelAr: 'فضة عيار 925 (إسترليني - الأكثر رواجاً)',
      labelEn: '925 Sterling Silver (Primary Jewelry Standard)',
      ratio: 0.925,
      popular: true,
    },
    {
      purity: '900',
      purityPct: '90.0%',
      labelAr: 'فضة عيار 900 (فضة المسكوكات)',
      labelEn: '900 Coin Silver',
      ratio: 0.9,
      popular: false,
    },
    {
      purity: '800',
      purityPct: '80.0%',
      labelAr: 'فضة عيار 800 (مشغولات وحلي)',
      labelEn: '800 Standard Jewelry Silver',
      ratio: 0.8,
      popular: false,
    },
  ];

  // SEO Update + 1:1 FAQPage Schema
  useEffect(() => {
    const base = APP_CONFIG.PRODUCTION_BASE_URL.replace(/\/$/, '');

    if (!country) {
      updateHeadMetaData({
        title: isAr ? 'الدولة غير مدرجة' : 'Country Not Found',
        description: isAr
          ? 'عفواً، لم يتم العثور على صفحة أسعار الفضة للدولة المطلوبة.'
          : 'Sorry, the requested country silver price page was not found.',
        noIndex: true,
        lang: language,
      });
      return;
    }

    const title = isGlobalHub
      ? isAr
        ? 'سعر الفضة اليوم في الدول العربية والعالم (عيار 999 و925) | نبض الذهب مباشر'
        : 'Live Global & Arab Silver Prices Today (999 Fine & 925 Sterling) | نبض الذهب مباشر'
      : isAr
      ? `أسعار الفضة في ${country.nameAr} اليوم تحديث مباشر (${country.currencyCode})`
      : `Live Silver Prices in ${country.nameEn} Today (${country.currencyCode})`;

    const description = isGlobalHub
      ? isAr
        ? `تابع سعر أونصة الفضة العالمية XAG/USD وأسعار جرام الفضة عيار 999 النقي وعيار 925 الإسترليني اليوم بالعملات العربية والعالمية. ${TAX_STAMP_DISCLAIMER_AR}`
        : `Track live global XAG/USD silver spot prices alongside 999 fine silver and 925 sterling silver gram rates across Arab and international markets. ${TAX_STAMP_DISCLAIMER_EN}`
      : isAr
      ? `تابع أسعار الفضة اليوم في ${country.nameAr} بعملة ${country.currencyNameAr} (${country.currencyCode}) مباشرة من البورصة العالمية (XAG/USD). أسعار جرام الفضة عيار 999، الفضة الإسترليني 925، الأونصة والسبائك. ${TAX_STAMP_DISCLAIMER_AR}`
      : `Track live silver prices today in ${country.nameEn} in ${country.currencyNameEn} (${country.currencyCode}) derived from global XAG/USD spot. 999 fine silver, 925 sterling silver, troy ounce & 1kg bars. ${TAX_STAMP_DISCLAIMER_EN}`;

    const canonical = isGlobalHub
      ? `${base}${buildLocalizedPath('/silver-prices', language)}`
      : `${base}${buildLocalizedPath(`/silver-prices/${country.slug}`, language)}`;

    const financialProductSchema = {
      '@type': 'FinancialProduct',
      name: isGlobalHub
        ? isAr
          ? 'أسعار الفضة العالمية والمحلية (عيار 999 و925)'
          : 'Global & Regional Silver Spot Prices (999 & 925)'
        : isAr
        ? `أسعار الفضة في ${country.nameAr} (${country.currencyCode})`
        : `Silver Prices in ${country.nameEn} (${country.currencyCode})`,
      description,
      currency: isGlobalHub ? 'USD' : country.currencyCode,
      offers: {
        '@type': 'Offer',
        price: isGlobalHub ? silverSpotUsd.toFixed(2) : gram999Local.toFixed(2),
        priceCurrency: isGlobalHub ? 'USD' : country.currencyCode,
        priceValidUntil: new Date(Date.now() + 3600000).toISOString(),
      },
    };

    const breadcrumbSchema = {
      '@type': 'BreadcrumbList',
      itemListElement: isGlobalHub
        ? [
            {
              '@type': 'ListItem',
              position: 1,
              name: isAr ? 'الرئيسية' : 'Home',
              item: `${base}${buildLocalizedPath('/', language)}`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: isAr ? 'أسعار الفضة' : 'Silver Prices',
              item: canonical,
            },
          ]
        : [
            {
              '@type': 'ListItem',
              position: 1,
              name: isAr ? 'الرئيسية' : 'Home',
              item: `${base}${buildLocalizedPath('/', language)}`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: isAr ? 'أسعار الذهب والفضة' : 'Gold & Silver Prices',
              item: `${base}${buildLocalizedPath('/prices', language)}`,
            },
            {
              '@type': 'ListItem',
              position: 3,
              name: isAr
                ? `أسعار الفضة في ${country.nameAr}`
                : `Silver Prices in ${country.nameEn}`,
              item: canonical,
            },
          ],
    };

    const matchedFaqs = buildCountryFaqs({
      country,
      metalType: 'silver',
      gramPriceLocal: gram999Local,
      secondaryGramPriceLocal: gram925Local,
      isAr,
    });

    const faqSchema = {
      '@type': 'FAQPage',
      mainEntity: matchedFaqs.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    };

    updateHeadMetaData({
      title,
      description,
      canonicalUrl: canonical,
      ogType: 'website',
      lang: language,
      noIndex: false,
      keywords: isAr
        ? [
            `أسعار الفضة في ${country.nameAr}`,
            `سعر جرام الفضة 925 في ${country.nameAr}`,
            `سعر الفضة عيار 999 في ${country.nameAr}`,
            `Silver price in ${country.nameEn} ${country.currencyCode}`,
          ]
        : [
            `silver price today in ${country.nameEn}`,
            `925 sterling silver price ${country.nameEn}`,
            `999 fine silver per gram ${country.currencyCode}`,
            `live silver price ${country.nameEn}`,
          ],
      schemas: [financialProductSchema, breadcrumbSchema, faqSchema],
    });
  }, [country, gram999Local, gram925Local, language, isAr]);

  if (!country) {
    return (
      <div dir={isAr ? 'rtl' : 'ltr'} className="p-8 text-center">
        <h2 className="text-xl font-bold text-zinc-200 mb-4">
          {isAr ? 'الدولة غير موجودة' : 'Requested Country Not Found'}
        </h2>
        <button
          type="button"
          onClick={onBackToHub}
          className="px-5 py-2.5 bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black rounded-xl cursor-pointer transition"
        >
          {isAr ? 'العودة لقائمة الأسعار العالمية' : 'Back to Global Prices Hub'}
        </button>
      </div>
    );
  }

  const navigateSilverHandler =
    onNavigateToSilver ||
    ((slug: string) => {
      const target = buildLocalizedPath(`/silver-prices/${slug}`, language);
      window.history.pushState(null, '', target);
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

  const goldPageHref = buildLocalizedPath(`/gold-prices/${country.slug}`, language);
  const handleSpaGoldClick = (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigateToGold(country.slug);
  };

  const currencyUnit = isAr ? country.symbolNative : country.currencyCode;
  const currencyDisplayName = isAr ? country.currencyNameAr : country.currencyNameEn;

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-6 pb-12 font-['IBM_Plex_Sans_Arabic',sans-serif]">
      {/* Breadcrumb */}
      <CountryBreadcrumb country={country} metalType="silver" onBackToHub={onBackToHub} />

      {/* Main Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B0B0F] via-[#050506] to-[#111115] text-white p-6 sm:p-8 border border-white/10 shadow-xl">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/30 text-[#D4D7DE] text-xs font-bold">
              <BarChart2 className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>
                {isAr
                  ? 'تسعير مرجعي مرتبط ببورصة الفضة العالمية (XAG/USD)'
                  : 'Spot Equivalent Linked to Global Silver (XAG/USD)'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-3">
              <span className="text-3xl sm:text-4xl">{isGlobalHub ? '🌐' : country.flag}</span>
              <span>
                {isGlobalHub
                  ? isAr
                    ? 'أسعار الفضة اليوم في الدول العربية والعالم (عيار 999 و925)'
                    : 'Live Global & Arab Silver Prices Today (999 Fine & 925 Sterling)'
                  : isAr
                  ? `أسعار الفضة في ${country.nameAr} اليوم`
                  : `Live Silver Prices in ${country.nameEn} Today`}
              </span>
            </h1>

            <p className="text-xs sm:text-sm text-[#B0B5BF]">
              {isAr ? 'عملة التسعير:' : 'Pricing Currency:'}{' '}
              <strong className="text-white font-bold">
                {currencyDisplayName} ({country.currencyCode})
              </strong>{' '}
              • {isAr ? 'سعر الصرف:' : 'Live FX Rate:'}{' '}
              <strong className="text-white font-mono dir-ltr inline-block">
                1 USD = {exchangeRate < 2 ? exchangeRate.toFixed(4) : exchangeRate.toFixed(2)}{' '}
                {country.currencyCode}
              </strong>
            </p>
          </div>

          <div className="flex flex-col items-end gap-2 w-full sm:w-auto">
            <a
              href={goldPageHref}
              onClick={handleSpaGoldClick}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
            >
              <span>
                {isAr
                  ? `أسعار الذهب في ${country.nameAr}`
                  : `Gold Prices in ${country.nameEn}`}
              </span>
              <DirChevron className="w-4 h-4" />
            </a>

            <span className="text-[10px] text-[#8A8F99] font-mono dir-ltr">
              {isAr ? 'آخر تحديث:' : 'Updated:'} {formattedUpdatedTimestamp}
            </span>
          </div>
        </div>

        {/* Mandatory Institutional Tax & Stamp Disclaimer */}
        <div className="mt-4 pt-3.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="inline-flex items-center gap-2 text-[#D4D7DE] font-extrabold bg-[#111115] border border-[#C9A24B]/30 px-3 py-1.5 rounded-xl">
            <ShieldAlert className="w-4 h-4 text-[#D4D7DE] shrink-0" />
            <span>{taxDisclaimerText}</span>
          </div>
          <span className="text-[11px] text-[#8A8F99] font-semibold">
            {isAr ? 'المصدر والمنطقة الزمنية:' : 'Feed Source & Timezone:'} XAG/USD Spot × Live FX ({marketMeta?.timezone || 'UTC'})
          </span>
        </div>
      </div>

      {/* Explicit 3-Tier Silver Price Honesty Notice */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="rounded-2xl bg-[#0B0B0F] border border-white/10 p-4 space-y-1">
          <div className="flex items-center gap-2 text-[#D4D7DE] font-black">
            <Globe className="w-4 h-4 text-[#C9A24B]" />
            <span>
              {isAr
                ? 'السعر العالمي والمعادل المحلي المحسوب (Spot × FX)'
                : 'Global XAG/USD Spot & Local FX Equivalent'}
            </span>
          </div>
          <p className="text-[#B0B5BF] leading-relaxed">
            {isAr
              ? `تُحسب القيم من أونصة الفضة العالمية (${hasLiveSilver ? `$${silverSpotUsd.toFixed(2)}` : 'XAG/USD'}) مضروبة في سعر صرف ${country.currencyCode} الفوري بتاريخ ${formattedUpdatedTimestamp}.`
              : `Calculated directly from international spot silver (${hasLiveSilver ? `$${silverSpotUsd.toFixed(2)}` : 'XAG/USD'}) converted at live USD/${country.currencyCode} FX as of ${formattedUpdatedTimestamp}.`}
          </p>
        </div>

        <div className="rounded-2xl bg-[#0B0B0F] border border-white/10 p-4 space-y-1">
          <div className="flex items-center gap-2 text-[#D4D7DE] font-black">
            <Scale className="w-4 h-4 text-[#C9A24B]" />
            <span>
              {isAr
                ? 'إيضاح تسعيرة محلات الفضة والمجوهرات'
                : 'Retail Silver Shop & Craftsmanship Clarification'}
            </span>
          </div>
          <p className="text-[#B0B5BF] leading-relaxed">
            {isAr
              ? 'تعرض الجداول قيمة الفضة الخام الصافية بدون هوامش اصطناعية؛ وتضيف محلات التجزئة أجور المصنعية، الدمغة الرسمية، والضرائب المحلية عند الشراء.'
              : 'Tables show raw spot silver metal value without synthetic spreads; retail jewelers add making charges, hallmarking, dealer spread, and local VAT/taxes.'}
          </p>
        </div>
      </div>

      {/* Live Chart */}
      <CountryLiveChart
        country={country}
        metalType="silver"
        spotPriceUsd={silverSpotUsd}
        exchangeRate={exchangeRate}
      />

      {/* Price Evolution */}
      <CountryPriceEvolution
        country={country}
        metalType="silver"
        spotPriceUsd={silverSpotUsd}
        exchangeRate={exchangeRate}
      />

      {/* 3 Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-[#0B0B0F] p-5 rounded-2xl border border-white/10 space-y-1 shadow-sm">
          <span className="text-xs text-[#8A8F99] font-medium block">
            {isAr ? 'أونصة الفضة (31.10g)' : 'Silver Troy Ounce (31.10g)'}
          </span>
          <div className="text-xl sm:text-2xl font-black text-white font-mono dir-ltr">
            {hasLiveSilver ? (
              <>
                {ozLocal.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{' '}
                <span className="text-xs font-sans text-[#B0B5BF]">{currencyUnit}</span>
              </>
            ) : (
              '—'
            )}
          </div>
          <span className="text-[10px] text-[#8A8F99] block font-mono dir-ltr">
            {hasLiveSilver ? `$${silverSpotUsd.toFixed(2)} USD` : '—'}
          </span>
        </div>

        <div className="bg-[#111115] p-5 rounded-2xl border border-[#C9A24B]/40 space-y-1 shadow-sm">
          <span className="text-xs text-[#D4D7DE] font-extrabold block">
            {isAr ? 'جرام الفضة عيار 999 (خام نقي)' : '999 Fine Silver Gram (Raw)'}
          </span>
          <div className="text-xl sm:text-2xl font-black text-white font-mono dir-ltr">
            {hasLiveSilver ? (
              <>
                {gram999Local.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{' '}
                <span className="text-xs font-sans text-[#B0B5BF]">{currencyUnit}</span>
              </>
            ) : (
              '—'
            )}
          </div>
          <span className="text-[10px] text-[#B0B5BF] font-bold block font-mono dir-ltr">
            {hasLiveSilver ? `$${gram999Usd.toFixed(2)} USD / g` : '—'}
          </span>
        </div>

        <div className="bg-[#0B0B0F] p-5 rounded-2xl border border-white/10 space-y-1 shadow-sm">
          <span className="text-xs text-[#8A8F99] font-medium block">
            {isAr ? 'سبيكة كيلو الفضة (1000g خام)' : '1 Kilogram Silver Bar (1000g Raw)'}
          </span>
          <div className="text-xl sm:text-2xl font-black text-white font-mono dir-ltr">
            {hasLiveSilver ? (
              <>
                {(gram999Local * 1000).toLocaleString('en-US', {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                })}{' '}
                <span className="text-xs font-sans text-[#B0B5BF]">{currencyUnit}</span>
              </>
            ) : (
              '—'
            )}
          </div>
          <span className="text-[10px] text-[#8A8F99] block font-mono dir-ltr">
            {hasLiveSilver ? `$${(gram999Usd * 1000).toFixed(2)} USD` : '—'}
          </span>
        </div>
      </div>

      {/* Main Silver Purities Price Table (Zero Synthetic Spreads!) */}
      <div className="bg-[#0B0B0F] rounded-3xl border border-white/10 p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <BarChart2 className="w-5 h-5 text-[#D4D7DE]" />
              <span>
                {isAr
                  ? `جدول أسعار جرام الفضة الخام لجميع العيارات في ${country.nameAr}`
                  : `Silver Purity Spot Prices Breakdown in ${country.nameEn}`}
              </span>
            </h2>
            <p className="text-[11px] text-[#B0B5BF] font-semibold mt-0.5">{taxDisclaimerText}</p>
          </div>
          <span className="text-xs text-[#8A8F99] font-bold">
            {isAr
              ? `السعر المرجعي الخام بـ ${country.currencyNameAr}`
              : `Calculated Spot Equivalent (${country.currencyCode})`}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className={`w-full ${isAr ? 'text-right' : 'text-left'} text-xs`}>
            <thead>
              <tr className="bg-[#111115] text-[#8A8F99] border-b border-white/10">
                <th className="p-3 font-bold">
                  {isAr ? 'العيار / النقاء' : 'Purity / Grade'}
                </th>
                <th className="p-3 font-bold text-[#B0B5BF]">
                  {isAr ? 'نسبة الفضة النقية' : 'Fine Silver %'}
                </th>
                <th className="p-3 font-bold text-white">
                  {isAr
                    ? `السعر المرجعي المحسوب (خام)`
                    : `Calculated Local Spot (${country.currencyCode})`}
                </th>
                <th className="p-3 font-bold text-[#D4D7DE]">
                  {isAr ? 'بالدولار الأمريكي (USD)' : 'Global Spot (USD)'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 font-mono">
              {silverPurities.map((p) => {
                const spotLocal = gram999Local * p.ratio;
                const spotUsd = gram999Usd * p.ratio;

                return (
                  <tr key={p.purity} className="hover:bg-[#111115] transition">
                    <td className="p-3 font-bold font-sans text-white flex items-center gap-2 flex-wrap">
                      <span>{isAr ? p.labelAr : p.labelEn}</span>
                      {p.popular && (
                        <span className="px-1.5 py-0.5 text-[9px] rounded font-extrabold bg-[#17171D] text-[#D4D7DE] border border-[#C9A24B]/35">
                          {isAr ? 'شائع' : 'Popular'}
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-[#B0B5BF] font-bold dir-ltr">{p.purityPct}</td>
                    <td className="p-3 text-white font-black dir-ltr tabular-nums">
                      {hasLiveSilver
                        ? `${spotLocal.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })} ${currencyUnit}`
                        : '—'}
                    </td>
                    <td className="p-3 text-[#D4D7DE] font-bold dir-ltr tabular-nums">
                      {hasLiveSilver ? `$${spotUsd.toFixed(2)}` : '—'}
                    </td>
                  </tr>
                );
              })}

              <tr className="bg-[#111115] font-bold">
                <td className="p-3 text-white font-sans">
                  {isAr ? 'أونصة الفضة الفورية (31.1035g)' : 'Silver Troy Ounce (31.1035g)'}
                </td>
                <td className="p-3 text-[#B0B5BF] dir-ltr">99.9%</td>
                <td className="p-3 text-white font-black dir-ltr tabular-nums">
                  {hasLiveSilver
                    ? `${ozLocal.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })} ${currencyUnit}`
                    : '—'}
                </td>
                <td className="p-3 text-[#D4D7DE] font-bold dir-ltr tabular-nums">
                  {hasLiveSilver ? `$${silverSpotUsd.toFixed(2)}` : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Country Silver Page In-Content Ad Slot #1 (After Purities Table) */}
      <InContentNativeAd
        slotKey={`page:silver:${country.slug}:slot-1`}
        placement="content-slot-1"
        variant="native-card"
        nativeVariant="native"
        priority={8}
      />

      {/* DIRECT GOLD SWITCH BANNER (Crawlable <a> Link) */}
      <div className="bg-gradient-to-r from-[#0B0B0F] via-[#111115] to-[#0B0B0F] text-white p-5 rounded-3xl border border-[#C9A24B]/35 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg">
        <div className={`space-y-1 text-center ${isAr ? 'sm:text-right' : 'sm:text-left'}`}>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#17171D] text-[#D4D7DE] border border-[#C9A24B]/30 text-[10px] font-black">
            <span>{isAr ? 'أسعار الذهب' : 'Gold Benchmark'}</span>
          </div>
          <h3 className="text-sm sm:text-base font-black text-white">
            {isAr
              ? `انتقل إلى أسعار الذهب اليوم في ${country.nameAr} (${country.currencyCode})`
              : `Switch to Live Gold Prices in ${country.nameEn} (${country.currencyCode})`}
          </h3>
          <p className="text-xs text-[#8A8F99] font-medium">
            {isAr
              ? `عرض أسعار عيار 24 و21 و18 والجنيه الذهب والسبائك بعملة ${country.currencyNameAr}`
              : `View 24K, 21K, 18K gold gram prices, sovereign coins & bullion bars in ${country.currencyNameEn}`}
          </p>
        </div>

        <a
          href={goldPageHref}
          onClick={handleSpaGoldClick}
          className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs flex items-center justify-center gap-2 shadow-md transition cursor-pointer shrink-0"
        >
          <span>
            {isAr
              ? `أسعار الذهب في ${country.nameAr}`
              : `Gold Prices in ${country.nameEn}`}
          </span>
          <DirChevron className="w-4 h-4" />
        </a>
      </div>

      {/* Embedded Calculators */}
      <CountryCalculator
        country={country}
        metalType="silver"
        spotPriceUsd={silverSpotUsd}
        exchangeRate={exchangeRate}
      />

      {/* Country Silver Page In-Content Ad Slot #2 (After Calculator & Before FAQ) */}
      <InContentNativeAd
        slotKey={`page:silver:${country.slug}:slot-2`}
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />

      {/* Country FAQ Section (1:1 matched with FAQPage JSON-LD) */}
      <CountryFAQSection
        country={country}
        metalType="silver"
        gramPriceLocal={gram999Local}
        secondaryGramPriceLocal={gram925Local}
      />

      {/* Internal Country Links */}
      <CountryInternalLinks
        currentCountry={country}
        metalType="silver"
        onNavigateToGold={onNavigateToGold}
        onNavigateToSilver={navigateSilverHandler}
        onNavigateTab={onNavigateTab}
      />
    </div>
  );
};
