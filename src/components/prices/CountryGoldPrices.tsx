import React, { useEffect, useMemo, useState } from 'react';
import {
  Coins,
  ShieldCheck,
  Layers,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Building2,
  Scale,
  Clock,
  Globe,
  BarChart2,
} from 'lucide-react';
import {
  CountryGoldApiQuote,
  TAX_STAMP_DISCLAIMER_AR,
  TAX_STAMP_DISCLAIMER_EN,
  TROY_OUNCE_GRAMS,
  fetchCountryGoldQuote,
  fetchGlobalFxRates,
  formatCountryGoldPrice,
  getCountryBySlug,
  getCountryLocalGoldUnits,
  getCountryMarketMeta,
} from '../../data/countriesData';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { APP_CONFIG } from '../../config/appConfig';
import { CountrySelectorDropdown } from '../home/CountrySelectorDropdown';
import { InContentNativeAd } from '../ads/InContentNativeAd';
import { ga4Service } from '../../services/ga4Service';
import { CountryFlag } from '../common/CountryFlag';

// Sub-components
import { CountryBreadcrumb } from './CountryBreadcrumb';
import { CountryLiveChart } from './CountryLiveChart';
import { CountryPriceEvolution } from './CountryPriceEvolution';
import { CountryCalculator } from './CountryCalculator';
import { CountryNewsSection } from './CountryNewsSection';
import { CountryFAQSection, buildCountryFaqs } from './CountryFAQSection';
import { CountryInternalLinks } from './CountryInternalLinks';
import { FinancialYmylNotice } from '../common/FinancialYmylNotice';
import { EgyptLocalGoldMarketPanel } from './EgyptLocalGoldMarketPanel';

interface CountryGoldPricesProps {
  countrySlug: string;
  initialKarat?: string;
  onBackToHub: () => void;
  onNavigateToSilver: (slug: string) => void;
  onNavigateToGold?: (slug: string) => void;
  onNavigateTab?: (tab: string, slug?: string) => void;
}

const KARAT_SPECS = [
  {
    karat: '24K',
    short: '24',
    labelAr: 'عيار 24 (ذهب خالص 999.9)',
    labelEn: '24K Gold (Fine Bullion 999.9)',
    purity: '999.9',
    purityPct: '99.99%',
    ratio: 1.0,
    isHighlighted21k: false,
  },
  {
    karat: '22K',
    short: '22',
    labelAr: 'عيار 22 (نقاء 916.7)',
    labelEn: '22K Gold (916.7 Fineness)',
    purity: '916.7',
    purityPct: '91.67%',
    ratio: 22 / 24,
    isHighlighted21k: false,
  },
  {
    karat: '21K',
    short: '21',
    labelAr: 'عيار 21 (نقاء 875)',
    labelEn: '21K Gold (875 Fineness)',
    purity: '875',
    purityPct: '87.50%',
    ratio: 21 / 24,
    isHighlighted21k: true,
  },
  {
    karat: '18K',
    short: '18',
    labelAr: 'عيار 18 (نقاء 750)',
    labelEn: '18K Gold (750 Fineness)',
    purity: '750',
    purityPct: '75.00%',
    ratio: 18 / 24,
    isHighlighted21k: false,
  },
  {
    karat: '14K',
    short: '14',
    labelAr: 'عيار 14 (نقاء 585)',
    labelEn: '14K Gold (585 Fineness)',
    purity: '585',
    purityPct: '58.50%',
    ratio: 14 / 24,
    isHighlighted21k: false,
  },
  {
    karat: '12K',
    short: '12',
    labelAr: 'عيار 12 (نقاء 500)',
    labelEn: '12K Gold (500 Fineness)',
    purity: '500',
    purityPct: '50.00%',
    ratio: 12 / 24,
    isHighlighted21k: false,
  },
  {
    karat: '9K',
    short: '9',
    labelAr: 'عيار 9 (نقاء 375)',
    labelEn: '9K Gold (375 Fineness)',
    purity: '375',
    purityPct: '37.50%',
    ratio: 9 / 24,
    isHighlighted21k: false,
  },
];

const BAR_WEIGHTS = [
  { weightAr: 'سبيكة 1 جرام', weightEn: '1 Gram Gold Bar', grams: 1 },
  { weightAr: 'سبيكة 2.5 جرام', weightEn: '2.5 Gram Gold Bar', grams: 2.5 },
  { weightAr: 'سبيكة 5 جرام', weightEn: '5 Gram Gold Bar', grams: 5 },
  { weightAr: 'سبيكة 10 جرام', weightEn: '10 Gram Gold Bar', grams: 10 },
  { weightAr: 'سبيكة 20 جرام', weightEn: '20 Gram Gold Bar', grams: 20 },
  { weightAr: 'سبيكة أونصة (31.10g)', weightEn: '1 Troy Ounce Bar (31.10g)', grams: TROY_OUNCE_GRAMS },
  { weightAr: 'سبيكة 50 جرام', weightEn: '50 Gram Gold Bar', grams: 50 },
  { weightAr: 'سبيكة 100 جرام', weightEn: '100 Gram Gold Bar', grams: 100 },
  { weightAr: 'سبيكة 250 جرام', weightEn: '250 Gram Gold Bar', grams: 250 },
  { weightAr: 'سبيكة 500 جرام', weightEn: '500 Gram Gold Bar', grams: 500 },
  { weightAr: 'سبيكة 1 كيلو (1000g)', weightEn: '1 Kilogram Gold Bar (1000g)', grams: 1000 },
];

export const CountryGoldPrices: React.FC<CountryGoldPricesProps> = ({
  countrySlug,
  initialKarat,
  onBackToHub,
  onNavigateToSilver,
  onNavigateToGold,
  onNavigateTab,
}) => {
  const country = getCountryBySlug(countrySlug);
  const { assets, egyptGoldPrices, getExchangeRate, lastUpdated } = useMarketData();
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const DirChevron = isAr ? ChevronLeft : ChevronRight;

  const [displayUsd, setDisplayUsd] = useState(false);
  const [apiQuote, setApiQuote] = useState<CountryGoldApiQuote | null>(null);
  const [apiFxRates, setApiFxRates] = useState<Record<string, number> | null>(null);

  const isEgypt = country?.slug === 'egypt';

  // Fetch genuine FX-based spot calculation from /api/markets/gold-country/:slug (never EGP-based!)
  useEffect(() => {
    if (!country) return;
    let cancelled = false;
    setApiQuote(null);

    fetchCountryGoldQuote(country.slug).then((q) => {
      if (!cancelled && q) setApiQuote(q);
    });
    ga4Service.trackGoldPriceView(
      country.slug,
      initialKarat ? initialKarat.toUpperCase() : '21K',
      country.currencyCode
    );

    if (!isEgypt) {
      fetchGlobalFxRates().then((rates) => {
        if (!cancelled && rates) setApiFxRates(rates);
      });
    }

    return () => {
      cancelled = true;
    };
  }, [country?.slug, isEgypt]);

  const ssrLive =
    (typeof window !== 'undefined' && (window as any).__GP_SSR_INIT__?.liveMarket) || null;
  const rawXau = assets['XAU/USD']?.price;
  const liveGoldSpotUsd =
    typeof rawXau === 'number' && rawXau > 500 ? rawXau : Number(ssrLive?.xauUsd || 0);
  const apiSpotUsd = apiQuote?.spotUsd && apiQuote.spotUsd > 500 ? apiQuote.spotUsd : 0;
  const effectiveSpotUsd = !isEgypt
    ? apiSpotUsd || liveGoldSpotUsd
    : liveGoldSpotUsd > 500
      ? liveGoldSpotUsd
      : apiSpotUsd;

  // Live Silver Spot (XAG/USD) for the integrated Country Silver Summary Block
  const rawXag = assets['XAG/USD']?.price;
  const liveSilverSpotUsd =
    typeof rawXag === 'number' && rawXag > 5 ? rawXag : Number(ssrLive?.xagUsd || 0);

  // Genuine USD -> Local Currency FX Rate (NEVER converting non-Egypt countries via Egypt EGP)
  const exchangeRate = useMemo(() => {
    if (!country) return 1;
    if (isEgypt) {
      return assets['USD/EGP']?.price || getExchangeRate('EGP', country.defaultExchangeRate);
    }
    if (apiQuote?.fxRate && apiQuote.fxRate > 0) {
      return apiQuote.fxRate;
    }
    const code = country.currencyCode.toUpperCase();
    if (code === 'USD') return 1.0;
    if (apiFxRates?.[code] && apiFxRates[code] > 0) {
      return apiFxRates[code];
    }
    return getExchangeRate(code, country.defaultExchangeRate);
  }, [country, isEgypt, assets, getExchangeRate, apiQuote, apiFxRates]);

  const marketMeta = useMemo(
    () => (country ? getCountryMarketMeta(country) : null),
    [country]
  );

  const localGoldUnits = useMemo(
    () => (country ? getCountryLocalGoldUnits(country) : []),
    [country]
  );

  // Genuine Gold Spot Calculations
  const ozUsd = effectiveSpotUsd;
  const ozLocal =
    !isEgypt && apiQuote?.ounceLocal && apiQuote.ounceLocal > 0
      ? apiQuote.ounceLocal
      : ozUsd * exchangeRate;
  const gram24Usd = ozUsd / TROY_OUNCE_GRAMS;
  const gram24SpotLocal = ozLocal / TROY_OUNCE_GRAMS;

  // Only Egypt has live retail dealer buy/sell quotes from egyptGoldPrices; NEVER invent ±0.35% synthetic spreads!
  const hasLiveEgyptDealerQuotes = Boolean(
    isEgypt &&
      egyptGoldPrices.some(
        (p) => p && p.buyPrice > 0 && p.sellPrice > 0 && p.buyPrice !== p.sellPrice
      )
  );

  const karatRows = useMemo(() => {
    if (!country) return [];
    return KARAT_SPECS.map((spec) => {
      if (hasLiveEgyptDealerQuotes) {
        const liveMatch = egyptGoldPrices.find(
          (p) => String(p.karat || '').replace(/[^0-9]/g, '') === spec.short
        );
        if (liveMatch && liveMatch.buyPrice > 0 && liveMatch.sellPrice > 0) {
          const midLocal = (liveMatch.buyPrice + liveMatch.sellPrice) / 2;
          return {
            ...spec,
            spotLocal: midLocal,
            dealerBuyLocal: liveMatch.buyPrice,
            dealerSellLocal: liveMatch.sellPrice,
            spotUsd: gram24Usd * spec.ratio,
          };
        }
      }

      const apiKarat = apiQuote?.karats?.[spec.karat];
      const spotLocal =
        apiKarat?.price && apiKarat.price > 0 ? apiKarat.price : gram24SpotLocal * spec.ratio;

      return {
        ...spec,
        spotLocal,
        dealerBuyLocal: null as number | null,
        dealerSellLocal: null as number | null,
        spotUsd: gram24Usd * spec.ratio,
      };
    });
  }, [country, hasLiveEgyptDealerQuotes, egyptGoldPrices, gram24SpotLocal, gram24Usd, apiQuote]);

  const gram24Local = karatRows[0]?.spotLocal || gram24SpotLocal;
  const gram21Local =
    karatRows.find((r) => r.karat === '21K')?.spotLocal || gram24Local * (21 / 24);
  const tolaLocal = gram24Local * 11.6638038;
  const poundLocal =
    !isEgypt && apiQuote?.goldPoundLocal && apiQuote.goldPoundLocal > 0
      ? apiQuote.goldPoundLocal
      : gram21Local * 8;

  // Live Silver equivalents in country currency + USD
  const silverOzLocal = liveSilverSpotUsd > 0 ? liveSilverSpotUsd * exchangeRate : 0;
  const silverGram999Usd = liveSilverSpotUsd > 0 ? liveSilverSpotUsd / TROY_OUNCE_GRAMS : 0;
  const silverGram999Local = silverOzLocal > 0 ? silverOzLocal / TROY_OUNCE_GRAMS : 0;
  const silverGram925Usd = silverGram999Usd * 0.925;
  const silverGram925Local = silverGram999Local * 0.925;

  const taxDisclaimerText = isAr ? TAX_STAMP_DISCLAIMER_AR : TAX_STAMP_DISCLAIMER_EN;
  const currencyUnit = isAr ? country?.symbolNative || '' : country?.currencyCode || '';

  const formattedUpdatedTimestamp = useMemo(() => {
    const rawTs = apiQuote?.updatedAt || lastUpdated?.toISOString() || new Date().toISOString();
    const dt = new Date(rawTs);
    const validDate = Number.isNaN(dt.getTime()) ? new Date() : dt;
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
      }).format(validDate);
    } catch {
      return `${validDate.toISOString().replace('T', ' ').slice(0, 19)} UTC`;
    }
  }, [apiQuote?.updatedAt, lastUpdated, marketMeta?.timezone, isAr]);

  const feedSourceLabel =
    apiQuote?.source ||
    (hasLiveEgyptDealerQuotes
      ? isAr
        ? 'سوق الصاغة المحلي + بورصة الذهب العالمية (XAU/USD)'
        : 'Egypt Local Sagha Feed + Global Spot (XAU/USD)'
      : isAr
        ? 'السعر الفوري العالمي (XAU/USD) × سعر الصرف الحي (Live FX)'
        : 'Global Spot (XAU/USD) × Live FX Rate');

  // SEO Metadata & 1:1 Matched Structured Data Schemas
  useEffect(() => {
    const base = APP_CONFIG.PRODUCTION_BASE_URL.replace(/\/$/, '');

    if (!country || !marketMeta) {
      updateHeadMetaData({
        title: isAr ? 'الدولة المطلوبة غير مدرجة' : 'Country Not Found',
        description: isAr
          ? 'عفواً، لم يتم العثور على صفحة أسعار الذهب للدولة المطلوبة.'
          : 'Sorry, the requested country gold price page was not found.',
        noIndex: true,
        lang: language,
      });
      return;
    }

    const formatted24 = formatCountryGoldPrice(
      gram24Local,
      country.currencyCode,
      country.currencyDecimals
    );
    const formatted21 = formatCountryGoldPrice(
      gram21Local,
      country.currencyCode,
      country.currencyDecimals
    );

    const cleanKaratSlug =
      initialKarat && /^(24k|22k|21k|18k|14k)$/i.test(initialKarat)
        ? initialKarat.toLowerCase()
        : '';
    const karatNumStr = cleanKaratSlug ? cleanKaratSlug.replace('k', '') : '';
    const selectedKaratRow = cleanKaratSlug
      ? karatRows.find((r) => r.karat.toLowerCase() === cleanKaratSlug)
      : null;
    const formattedSelectedKarat = selectedKaratRow
      ? formatCountryGoldPrice(
          selectedKaratRow.spotLocal,
          country.currencyCode,
          country.currencyDecimals
        )
      : formatted21;

    const title = cleanKaratSlug
      ? isAr
        ? `سعر جرام الذهب عيار ${karatNumStr} اليوم في ${country.nameAr} (${country.currencyCode})`
        : `Live ${cleanKaratSlug.toUpperCase()} Gold Price Today in ${country.nameEn} (${country.currencyCode})`
      : isAr
      ? `أسعار الذهب في ${country.nameAr} اليوم تحديث مباشر (${country.currencyCode})`
      : `Live Gold Prices in ${country.nameEn} Today (${country.currencyCode})`;

    const description = cleanKaratSlug
      ? isAr
        ? `سعر جرام الذهب عيار ${karatNumStr} اليوم في ${country.nameAr} بعملة ${country.currencyNameAr} (${country.currencyCode})${selectedKaratRow && selectedKaratRow.spotLocal > 0 ? ` يبلغ ${formattedSelectedKarat} ${country.symbolNative}` : ''} وفق السعر الفوري العالمي XAU/USD وسعر الصرف الحي. ${TAX_STAMP_DISCLAIMER_AR}`
        : `Live ${cleanKaratSlug.toUpperCase()} gold price per gram today in ${country.nameEn} (${country.currencyCode})${selectedKaratRow && selectedKaratRow.spotLocal > 0 ? `: ${formattedSelectedKarat} ${country.currencyCode}/g` : ''} derived from global XAU/USD spot. ${TAX_STAMP_DISCLAIMER_EN}`
      : isAr
      ? `تابع أسعار الذهب اليوم في ${country.nameAr} بعملة ${country.currencyNameAr} (${country.currencyCode}) مرتبطة ببورصة الذهب العالمية (XAU/USD). عيار 24${gram24Local > 0 ? ` (${formatted24} ${country.symbolNative})` : ''}، عيار 21${gram21Local > 0 ? ` (${formatted21} ${country.symbolNative})` : ''}، عيار 18، الأونصة والسبائك. ${TAX_STAMP_DISCLAIMER_AR}`
      : `Track live gold prices today in ${country.nameEn} in ${country.currencyNameEn} (${country.currencyCode}) derived from global XAU/USD spot. 24K${gram24Local > 0 ? ` (${formatted24} ${country.currencyCode}/g)` : ''}, 21K${gram21Local > 0 ? ` (${formatted21} ${country.currencyCode}/g)` : ''}, 18K, troy ounce & bullion bars. ${TAX_STAMP_DISCLAIMER_EN}`;

    const canonicalPath = cleanKaratSlug
      ? `/gold-prices/${country.slug}/${cleanKaratSlug}`
      : `/gold-prices/${country.slug}`;
    const canonical = `${base}${buildLocalizedPath(canonicalPath, language)}`;

    const webPageSchema: Record<string, any> = {
      '@type': 'WebPage',
      '@id': `${canonical}#webpage`,
      url: canonical,
      name: title,
      description,
      inLanguage: language,
      isPartOf: { '@id': `${base}/#website` },
      dateModified: apiQuote?.updatedAt || lastUpdated?.toISOString() || new Date().toISOString(),
    };

    const datasetSchema: Record<string, any> = {
      '@type': 'Dataset',
      '@id': `${canonical}#dataset`,
      name: isAr
        ? `البيانات المرجعية الفورية لأسعار الذهب في ${country.nameAr} (${country.currencyCode})`
        : `Live Spot Gold Reference Dataset for ${country.nameEn} (${country.currencyCode})`,
      description,
      url: canonical,
      inLanguage: language,
      isAccessibleForFree: true,
      license: `${base}/terms`,
      creator: {
        '@type': 'Organization',
        '@id': `${base}/#organization`,
        name: 'نبض الذهب مباشر | GoldPulse Live',
        url: base,
      },
      variableMeasured: [
        `XAU/USD Spot Troy Ounce`,
        `USD/${country.currencyCode} Exchange Rate`,
        `24K, 22K, 21K, 18K, 14K Gold Gram Reference (${country.currencyCode})`,
      ],
    };

    const breadcrumbSchema = {
      '@type': 'BreadcrumbList',
      itemListElement: [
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
            ? `أسعار الذهب في ${country.nameAr}`
            : `Gold Prices in ${country.nameEn}`,
          item: canonical,
        },
      ],
    };

    // 1:1 identical FAQ items with visible CountryFAQSection
    const matchedFaqs = buildCountryFaqs({
      country,
      metalType: 'gold',
      gramPriceLocal: gram24Local,
      secondaryGramPriceLocal: gram21Local,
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
            `سعر الذهب اليوم في ${country.nameAr}`,
            `أسعار الذهب في ${country.nameAr}`,
            `سعر جرام الذهب عيار 21 في ${country.nameAr}`,
            `سعر الذهب بـ ${country.currencyNameAr}`,
            `Gold price in ${country.nameEn} ${country.currencyCode}`,
          ]
        : [
            `gold price today in ${country.nameEn}`,
            `live gold price ${country.nameEn} ${country.currencyCode}`,
            `24K gold price ${country.nameEn}`,
            `21K gold price ${country.nameEn}`,
            `gold per gram ${country.currencyCode}`,
          ],
      schemas: [webPageSchema, datasetSchema, breadcrumbSchema, faqSchema],
    });
  }, [country, marketMeta, gram24Local, gram21Local, karatRows, initialKarat, language, isAr]);

  if (!country || !marketMeta) {
    return (
      <div dir={isAr ? 'rtl' : 'ltr'} className="p-8 text-center">
        <h2 className="text-xl font-bold text-zinc-200 mb-4">
          {isAr ? 'الدولة المطلوبة غير مدرجة' : 'Requested Country Not Found'}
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

  const navigateGoldHandler =
    onNavigateToGold ||
    ((slug: string) => {
      const target = buildLocalizedPath(`/gold-prices/${slug}`, language);
      window.history.pushState(null, '', target);
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo({ top: 0, behavior: 'auto' });
    });

  const handleSpaSilverClick = (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigateToSilver(country.slug);
  };

  const handleSpaTabClick = (tab: string, slug?: string) => (e: React.MouseEvent) => {
    if (!onNavigateTab || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigateTab(tab, slug);
  };

  const formatPrimary = (valLocal: number, valUsd: number) =>
    displayUsd
      ? valUsd > 0
        ? `$${valUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
        : '—'
      : valLocal > 0
        ? `${formatCountryGoldPrice(valLocal, country.currencyCode, country.currencyDecimals)} ${currencyUnit}`
        : '—';

  const formatSecondary = (valLocal: number, valUsd: number) =>
    displayUsd
      ? valLocal > 0
        ? `${formatCountryGoldPrice(valLocal, country.currencyCode, country.currencyDecimals)} ${currencyUnit}`
        : '—'
      : valUsd > 0
        ? `$${valUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
        : '—';

  const silverPageHref = buildLocalizedPath(`/silver-prices/${country.slug}`, language);
  const countryDisplayName = isAr ? country.nameAr : country.nameEn;
  const currencyDisplayName = isAr ? country.currencyNameAr : country.currencyNameEn;

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-6 pb-12 font-['IBM_Plex_Sans_Arabic',sans-serif]">
      {/* Breadcrumb Navigation */}
      <CountryBreadcrumb country={country} metalType="gold" onBackToHub={onBackToHub} />

      {/* Main Institutional Header Banner + Ordered Country Switcher */}
      <div className="bg-gradient-to-br from-[#0B0B0F] via-[#050506] to-[#111115] relative rounded-3xl p-5 sm:p-8 border border-white/10 shadow-xl">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
          <div className="space-y-2.5 min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs font-bold">
              <Coins className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>
                {isAr
                  ? 'تسعير مرجعي مرتبط ببورصة الذهب العالمية (XAU/USD)'
                  : 'Spot Equivalent Linked to Global Bullion (XAU/USD)'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-3 flex-wrap">
              <CountryFlag
                flag={country.flag}
                alt={isAr ? country.nameAr : country.nameEn}
                className="w-8 h-6"
              />
              <span>
                {isAr
                  ? `أسعار الذهب في ${country.nameAr} اليوم`
                  : `Live Gold Prices in ${country.nameEn} Today`}
              </span>
            </h1>

            <p className="text-xs sm:text-sm text-[#B0B5BF] leading-relaxed">
              {isAr ? 'عملة التسعير:' : 'Pricing Currency:'}{' '}
              <strong className="text-white font-bold">
                {currencyDisplayName} ({country.currencyCode})
              </strong>{' '}
              • {isAr ? 'سعر الصرف الفوري:' : 'Live FX Rate:'}{' '}
              <strong className="text-white font-mono dir-ltr inline-block">
                1 USD ={' '}
                {exchangeRate < 2 ? exchangeRate.toFixed(4) : exchangeRate.toFixed(2)}{' '}
                {country.currencyCode}
              </strong>{' '}
              • {isAr ? 'الأونصة عالمياً:' : 'Global Spot Ounce:'}{' '}
              <strong className="text-white font-mono dir-ltr inline-block">
                {ozUsd > 0 ? `$${ozUsd.toFixed(2)}` : '—'}
              </strong>
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 w-full lg:w-auto shrink-0">
            <div className="flex items-center gap-2 justify-between sm:justify-end">
              <span className="text-xs font-bold text-[#8A8F99]">
                {isAr ? 'تغيير الدولة:' : 'Switch Country:'}
              </span>
              <CountrySelectorDropdown
                selectedSlug={country.slug}
                onSelectCountry={(slug) => navigateGoldHandler(slug)}
                align="end"
              />
            </div>

            <a
              href={silverPageHref}
              onClick={handleSpaSilverClick}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
            >
              <span>
                {isAr
                  ? `أسعار الفضة في ${country.nameAr}`
                  : `Silver Prices in ${country.nameEn}`}
              </span>
              <DirChevron className="w-4 h-4" />
            </a>

            <span className="text-[10.5px] text-[#8A8F99] font-mono dir-ltr">
              {isAr ? 'آخر تحديث:' : 'Updated:'} {formattedUpdatedTimestamp}
            </span>
          </div>
        </div>

        {/* Mandatory Institutional Tax, Stamp & Feed Source Bar */}
        <div className="mt-4 pt-3.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="inline-flex items-center gap-2 text-[#D4D7DE] font-extrabold bg-[#111115] border border-[#C9A24B]/30 px-3 py-1.5 rounded-xl">
            <ShieldAlert className="w-4 h-4 text-[#D4D7DE] shrink-0" />
            <span>{taxDisclaimerText}</span>
          </div>
          <span className="text-[11px] text-[#8A8F99] font-semibold">
            {isAr ? 'المصدر والمنطقة الزمنية:' : 'Feed Source & Timezone:'} {feedSourceLabel} ({marketMeta.timezone})
          </span>
        </div>
      </div>

      {/* Phase 1 Additive Local Egyptian Sagha Pricing & Price Gap Engine (Egypt Only — Preserves Global Reference) */}
      {country.slug === 'egypt' && <EgyptLocalGoldMarketPanel />}

      {/* Explicit 3-Tier Price Honesty & Transparency Strip */}
      <section
        aria-label={isAr ? 'منهجية التسعير الثلاثية' : '3-Tier Pricing Methodology'}
        className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
      >
        <div className="rounded-2xl bg-[#0B0B0F] border border-white/10 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-[#D4D7DE] font-black">
            <Globe className="w-4 h-4 text-[#C9A24B] shrink-0" />
            <span>
              {isAr ? '1. السعر الفوري العالمي (XAU/USD)' : '1. Global Spot Benchmark (XAU/USD)'}
            </span>
          </div>
          <p className="text-[#B0B5BF] leading-relaxed">
            {isAr
              ? `سعر التداول الفوري للأونصة في البورصات العالمية: ${ozUsd > 0 ? `$${ozUsd.toFixed(2)} USD` : '—'} (${gram24Usd > 0 ? `$${gram24Usd.toFixed(2)}` : '—'} للجرام الخالص عيار 24).`
              : `Live international interbank spot benchmark: ${ozUsd > 0 ? `$${ozUsd.toFixed(2)} USD/oz` : '—'} (${gram24Usd > 0 ? `$${gram24Usd.toFixed(2)} USD` : '—'} per 24K gram).`}
          </p>
        </div>

        <div className="rounded-2xl bg-[#0B0B0F] border border-[#C9A24B]/35 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-white font-black">
            <Coins className="w-4 h-4 text-[#C9A24B] shrink-0" />
            <span>
              {isAr
                ? `2. المعادل الفوري المحسوب (${country.currencyCode})`
                : `2. Calculated Local Spot Equivalent (${country.currencyCode})`}
            </span>
          </div>
          <p className="text-[#B0B5BF] leading-relaxed">
            {isAr
              ? `القيمة النظرية الخام للمعدن (${country.currencyCode}) بحاصل ضرب السعر العالمي في سعر الصرف الحي (1 USD = ${exchangeRate < 2 ? exchangeRate.toFixed(4) : exchangeRate.toFixed(2)} ${country.currencyCode}) بتاريخ ${formattedUpdatedTimestamp}.`
              : `Raw theoretical metal value converted at 1 USD = ${exchangeRate < 2 ? exchangeRate.toFixed(4) : exchangeRate.toFixed(2)} ${country.currencyCode} as of ${formattedUpdatedTimestamp}.`}
          </p>
        </div>

        <div className="rounded-2xl bg-[#0B0B0F] border border-white/10 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-[#D4D7DE] font-black">
            <Scale className="w-4 h-4 text-[#C9A24B] shrink-0" />
            <span>
              {isAr
                ? '3. تسعيرة محلات الصاغة والتجزئة الفعلية'
                : '3. Local Retail Goldsmith / Shop Quotes'}
            </span>
          </div>
          <p className="text-[#B0B5BF] leading-relaxed">
            {isAr
              ? 'تختلف أسعار البيع والشراء الفعلية داخل محلات الصاغة عن السعر الخام لإضافة هامش التاجر، أجور المصنعية، رسوم الدمغة، والضرائب المحلية.'
              : 'Physical jewelry shop buy/sell quotes differ from raw spot due to dealer spread, making charges (workmanship), hallmarking fees, and local taxes/VAT.'}
          </p>
        </div>
      </section>

      {/* 4 Main Summary Stat Cards (Ounce, Gram 24K, Gram 21K, Gold Pound & Tola) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#0B0B0F] border border-white/10 p-5 rounded-2xl space-y-1">
          <span className="text-xs text-[#8A8F99] font-bold block">
            {isAr ? 'سعر أونصة الذهب (31.10g)' : 'Gold Troy Ounce (31.10g)'}
          </span>
          <div className="text-xl sm:text-2xl font-black text-white font-mono dir-ltr">
            {ozLocal > 0 ? (
              <>
                {formatCountryGoldPrice(ozLocal, country.currencyCode, country.currencyDecimals)}{' '}
                <span className="text-xs font-sans text-[#B0B5BF]">{currencyUnit}</span>
              </>
            ) : (
              '—'
            )}
          </div>
          <span className="text-[11px] text-[#8A8F99] block font-mono dir-ltr">
            {ozUsd > 0 ? `$${ozUsd.toFixed(2)} USD` : '—'}
          </span>
        </div>

        <div className="bg-[#0B0B0F] border border-white/10 p-5 rounded-2xl space-y-1">
          <span className="text-xs text-[#D4D7DE] font-extrabold block">
            {isAr ? 'جرام الذهب عيار 24 (خام 999.9)' : '24K Pure Gold Gram (999.9)'}
          </span>
          <div className="text-xl sm:text-2xl font-black text-white font-mono dir-ltr">
            {gram24Local > 0 ? (
              <>
                {formatCountryGoldPrice(gram24Local, country.currencyCode, country.currencyDecimals)}{' '}
                <span className="text-xs font-sans text-[#B0B5BF]">{currencyUnit}</span>
              </>
            ) : (
              '—'
            )}
          </div>
          <span className="text-[11px] text-[#B0B5BF] font-bold block font-mono dir-ltr">
            {gram24Usd > 0 ? `$${gram24Usd.toFixed(2)} USD / g` : '—'}
          </span>
        </div>

        <div className="bg-[#111115] border border-[#C9A24B]/50 p-5 rounded-2xl space-y-1 shadow-lg">
          <span className="text-xs text-[#D4D7DE] font-black block">
            {isAr ? 'جرام الذهب عيار 21 (خام 875)' : '21K Gold Gram (875 Fineness)'}
          </span>
          <div className="text-xl sm:text-2xl font-black text-white font-mono dir-ltr">
            {gram21Local > 0 ? (
              <>
                {formatCountryGoldPrice(gram21Local, country.currencyCode, country.currencyDecimals)}{' '}
                <span className="text-xs font-sans text-[#B0B5BF]">{currencyUnit}</span>
              </>
            ) : (
              '—'
            )}
          </div>
          <span className="text-[11px] text-[#B0B5BF] font-bold block font-mono dir-ltr">
            {gram24Usd > 0 ? `$${(gram24Usd * (21 / 24)).toFixed(2)} USD / g` : '—'}
          </span>
        </div>

        <div className="bg-[#0B0B0F] border border-white/10 p-5 rounded-2xl space-y-1">
          <span className="text-xs text-[#8A8F99] font-bold block">
            {isAr ? 'الجنيه الذهب (8g عيار 21 خام)' : 'Gold Sovereign Coin (8g 21K Raw)'}
          </span>
          <div className="text-xl sm:text-2xl font-black text-white font-mono dir-ltr">
            {poundLocal > 0 ? (
              <>
                {formatCountryGoldPrice(poundLocal, country.currencyCode, country.currencyDecimals)}{' '}
                <span className="text-xs font-sans text-[#B0B5BF]">{currencyUnit}</span>
              </>
            ) : (
              '—'
            )}
          </div>
          <span className="text-[11px] text-[#8A8F99] block font-mono">
            {isAr ? 'تولة (11.66g):' : 'Tola (11.66g):'}{' '}
            {tolaLocal > 0
              ? `${formatCountryGoldPrice(tolaLocal, country.currencyCode, country.currencyDecimals)} ${currencyUnit}`
              : '—'}
          </span>
        </div>
      </div>

      {/* Main Karats Price Breakdown Table (Zero Synthetic Spreads!) */}
      <div className="bg-[#0B0B0F] border border-white/10 rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <Coins className="w-5 h-5 text-[#D4D7DE]" />
              <span>
                {isAr
                  ? `جدول أسعار عيارات الذهب الخام في ${country.nameAr}`
                  : `Gold Karat Spot Prices Breakdown in ${country.nameEn}`}
              </span>
            </h2>
            <p className="text-[11px] text-[#B0B5BF] font-semibold mt-0.5">
              {hasLiveEgyptDealerQuotes
                ? isAr
                  ? 'يعرض الجدول تسعيرة تداول الصاغة المحلية الفعلية بجانب السعر المرجعي بدون مصنعية.'
                  : 'Displays verified local Sagha dealer buy/sell quotes alongside raw spot equivalents (excluding making fees).'
                : isAr
                  ? 'جميع القيم تمثل السعر المرجعي الفوري المحسوب للذهب الخام (Spot × Live FX) بدون مصنعية أو هوامش تجزئة اصطناعية.'
                  : 'All values represent transparent calculated local spot equivalents (Spot × Live FX) before dealer spreads or making charges.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDisplayUsd((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                displayUsd
                  ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B]'
                  : 'bg-[#111115] text-[#D4D7DE] border-white/15 hover:border-[#C9A24B]/50'
              }`}
            >
              {displayUsd
                ? isAr
                  ? `إظهار بعملة ${country.nameAr} (${country.currencyCode})`
                  : `Show in ${country.currencyCode}`
                : isAr
                  ? 'إظهار المعادل بالدولار (USD)'
                  : 'Highlight USD Equivalent'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className={`w-full ${isAr ? 'text-right' : 'text-left'} text-xs sm:text-[13px] border-collapse`}>
            <thead>
              <tr className="bg-[#111115] text-[#8A8F99] border-b border-white/10">
                <th className="p-3 font-bold">
                  {isAr ? 'العيار / درجة النقاء' : 'Karat / Fineness'}
                </th>
                <th className="p-3 font-bold text-[#B0B5BF]">
                  {isAr ? 'نسبة الذهب الخالص' : 'Pure Gold %'}
                </th>
                {hasLiveEgyptDealerQuotes && (
                  <>
                    <th className="p-3 font-bold text-[#D4D7DE]">
                      {isAr ? 'شراء الصاغة (بدون مصنعية)' : 'Dealer Buy (Excl. Fee)'}
                    </th>
                    <th className="p-3 font-bold text-[#B0B5BF]">
                      {isAr ? 'بيع الصاغة (بدون مصنعية)' : 'Dealer Sell (Excl. Fee)'}
                    </th>
                  </>
                )}
                <th className="p-3 font-bold text-white">
                  {isAr
                    ? `السعر المرجعي المحسوب (خام)`
                    : `Calculated Spot Equivalent`}
                </th>
                <th className="p-3 font-bold text-[#B0B5BF]">
                  {displayUsd
                    ? isAr
                      ? `بـ ${country.currencyCode}`
                      : `In ${country.currencyCode}`
                    : isAr
                      ? 'بالدولار الأمريكي (USD)'
                      : 'Global Spot (USD)'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 font-mono">
              {karatRows.map((k) => {
                const isLocalPopular = k.karat === marketMeta.popularKarat;

                return (
                  <tr
                    key={k.karat}
                    className={
                      k.isHighlighted21k
                        ? 'bg-[#17171D] border-y border-[#C9A24B]/50 font-black text-white'
                        : 'hover:bg-[#111115] transition'
                    }
                  >
                    <td className="p-3 font-bold font-sans text-white">
                      <div className="flex items-center gap-2 flex-wrap">
                        {['24K', '22K', '21K', '18K', '14K'].includes(k.karat) ? (
                          <a
                            href={buildLocalizedPath(
                              `/gold-prices/${country.slug}/${k.karat.toLowerCase()}`,
                              language
                            )}
                            onClick={(e) => {
                              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                              e.preventDefault();
                              const target = buildLocalizedPath(
                                `/gold-prices/${country.slug}/${k.karat.toLowerCase()}`,
                                language
                              );
                              window.history.pushState(null, '', target);
                              window.dispatchEvent(new PopStateEvent('popstate'));
                              window.scrollTo({ top: 0, behavior: 'auto' });
                            }}
                            className={`underline-offset-4 hover:underline hover:text-[#DFBE6F] transition ${
                              k.isHighlighted21k ? 'text-white font-black' : ''
                            }`}
                          >
                            {isAr ? k.labelAr : k.labelEn}
                          </a>
                        ) : (
                          <span className={k.isHighlighted21k ? 'text-white font-black' : ''}>
                            {isAr ? k.labelAr : k.labelEn}
                          </span>
                        )}
                        {isLocalPopular && (
                          <span className="px-2 py-0.5 text-[10px] rounded-md font-bold bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35">
                            {isAr ? 'المعيار المحلي الرئيسي' : 'Primary Local Standard'}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3 text-[#B0B5BF] font-bold dir-ltr tabular-nums">
                      {k.purityPct}
                    </td>
                    {hasLiveEgyptDealerQuotes && (
                      <>
                        <td className="p-3 text-white font-extrabold dir-ltr tabular-nums">
                          {k.dealerBuyLocal
                            ? formatPrimary(k.dealerBuyLocal, k.dealerBuyLocal / exchangeRate)
                            : '—'}
                        </td>
                        <td className="p-3 text-[#D4D7DE] font-extrabold dir-ltr tabular-nums">
                          {k.dealerSellLocal
                            ? formatPrimary(k.dealerSellLocal, k.dealerSellLocal / exchangeRate)
                            : '—'}
                        </td>
                      </>
                    )}
                    <td className="p-3 text-white font-black dir-ltr tabular-nums">
                      {formatPrimary(k.spotLocal, k.spotUsd)}
                    </td>
                    <td className="p-3 text-[#B0B5BF] font-bold dir-ltr tabular-nums">
                      {formatSecondary(k.spotLocal, k.spotUsd)}
                    </td>
                  </tr>
                );
              })}

              <tr className="bg-[#111115] font-bold">
                <td className="p-3 text-white font-sans">
                  {isAr ? 'أونصة الذهب (31.1035 جرام)' : 'Gold Troy Ounce (31.1035g)'}
                </td>
                <td className="p-3 text-[#B0B5BF] dir-ltr tabular-nums">99.99%</td>
                {hasLiveEgyptDealerQuotes && (
                  <>
                    <td className="p-3 text-[#8A8F99] dir-ltr">—</td>
                    <td className="p-3 text-[#8A8F99] dir-ltr">—</td>
                  </>
                )}
                <td className="p-3 text-white font-black dir-ltr tabular-nums">
                  {formatPrimary(ozLocal, ozUsd)}
                </td>
                <td className="p-3 text-[#B0B5BF] font-bold dir-ltr tabular-nums">
                  {formatSecondary(ozLocal, ozUsd)}
                </td>
              </tr>

              <tr className="hover:bg-[#111115] font-bold">
                <td className="p-3 text-white font-sans">
                  {isAr ? 'الجنيه الذهب (8 جرام عيار 21 خام)' : 'Gold Sovereign Coin (8g 21K Raw)'}
                </td>
                <td className="p-3 text-[#B0B5BF] dir-ltr tabular-nums">87.50%</td>
                {hasLiveEgyptDealerQuotes && (
                  <>
                    <td className="p-3 text-[#8A8F99] dir-ltr">—</td>
                    <td className="p-3 text-[#8A8F99] dir-ltr">—</td>
                  </>
                )}
                <td className="p-3 text-white font-black dir-ltr tabular-nums">
                  {formatPrimary(poundLocal, poundLocal / exchangeRate)}
                </td>
                <td className="p-3 text-[#B0B5BF] font-bold dir-ltr tabular-nums">
                  {formatSecondary(poundLocal, poundLocal / exchangeRate)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Country Gold Page In-Content Ad Slot #1 (After Main Karat Table) */}
      <InContentNativeAd
        slotKey={`page:gold:${country.slug}:slot-1`}
        placement="content-slot-1"
        variant="native-card"
        nativeVariant="native"
        priority={8}
      />

      {/* Authentic Local Gold Coins, Sovereign Liras & Traditional Units (Country-Specific) */}
      {localGoldUnits.length > 0 && (
        <section className="bg-[#0B0B0F] border border-[#C9A24B]/30 rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <Coins className="w-5 h-5 text-[#C9A24B]" />
                <span>
                  {isAr
                    ? `أسعار المسكوكات والوحدات الذهبية المتداولة في ${country.nameAr}`
                    : `Local Gold Coins & Traditional Units in ${country.nameEn}`}
                </span>
              </h2>
              <p className="text-[11px] text-[#8A8F99] mt-0.5">
                {isAr
                  ? `قيمة المعدن الخام المحسوبة بدقة وفق الوزن والعيار القياسي في سوق ${country.nameAr} قبل أجور السك أو التغليف.`
                  : `Exact raw precious-metal value based on standard physical weight and purity in ${country.nameEn} before minting/packaging premiums.`}
              </p>
            </div>
            <span className="text-[11px] text-[#D4D7DE] font-bold">
              {isAr ? `العملة: ${country.currencyCode}` : `Currency: ${country.currencyCode}`}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {localGoldUnits.map((unit) => {
              const unitLocal = gram24Local * unit.purityRatio * unit.grams;
              const unitUsd = gram24Usd * unit.purityRatio * unit.grams;
              return (
                <div
                  key={unit.id}
                  className="p-4 rounded-2xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/45 transition space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-white">
                      {isAr ? unit.labelAr : unit.labelEn}
                    </span>
                    <span className="px-2 py-0.5 text-[10px] rounded-md bg-[#17171D] text-[#C9A24B] border border-[#C9A24B]/30 font-bold shrink-0">
                      {isAr ? unit.karatBadgeAr : unit.karatBadgeEn}
                    </span>
                  </div>
                  <div className="text-lg font-black text-white font-mono dir-ltr tabular-nums">
                    {unitLocal > 0 ? (
                      <>
                        {formatCountryGoldPrice(
                          unitLocal,
                          country.currencyCode,
                          country.currencyDecimals
                        )}{' '}
                        <span className="text-xs font-sans text-[#B0B5BF]">{currencyUnit}</span>
                      </>
                    ) : (
                      '—'
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-[#8A8F99] dir-ltr tabular-nums">
                    {unitUsd > 0
                      ? `$${unitUsd.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })} USD`
                      : '—'}
                  </div>
                  <p className="text-[11px] text-[#B0B5BF] leading-relaxed pt-1 border-t border-white/5">
                    {isAr ? unit.noteAr : unit.noteEn}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Live Silver (XAG) Summary Block on Country Gold Page */}
      <section className="bg-[#0B0B0F] border border-white/10 rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <BarChart2 className="w-5 h-5 text-[#D4D7DE]" />
              <span>
                {isAr
                  ? `ملخص أسعار الفضة الحية في ${country.nameAr} (${country.currencyCode})`
                  : `Live Silver Price Summary in ${country.nameEn} (${country.currencyCode})`}
              </span>
            </h2>
            <p className="text-[11px] text-[#8A8F99] mt-0.5">
              {isAr
                ? `مشتقة مباشرة من أونصة الفضة العالمية (XAG/USD) بسعر صرف ${country.currencyCode} الفوري — بدون مصنعية.`
                : `Derived directly from live global spot silver (XAG/USD) at the current ${country.currencyCode} FX rate (raw metal value).`}
            </p>
          </div>

          <a
            href={silverPageHref}
            onClick={handleSpaSilverClick}
            className="px-4 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-[#C9A24B]/40 text-xs font-black text-[#D4D7DE] hover:text-white flex items-center gap-1.5 transition cursor-pointer"
          >
            <span>
              {isAr
                ? `تفاصيل الفضة في ${country.nameAr}`
                : `Full ${country.nameEn} Silver Table`}
            </span>
            <DirChevron className="w-4 h-4" />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 space-y-1">
            <span className="text-xs text-[#D4D7DE] font-bold block">
              {isAr ? 'جرام الفضة النقية عيار 999' : '999 Fine Silver (Per Gram)'}
            </span>
            <div className="text-lg font-black text-white font-mono dir-ltr tabular-nums">
              {silverGram999Local > 0
                ? `${silverGram999Local.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })} ${currencyUnit}`
                : '—'}
            </div>
            <span className="text-[11px] text-[#8A8F99] font-mono dir-ltr block">
              {silverGram999Usd > 0 ? `$${silverGram999Usd.toFixed(2)} USD / g` : '—'}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 space-y-1">
            <span className="text-xs text-[#D4D7DE] font-bold block">
              {isAr ? 'جرام الفضة الإسترليني عيار 925' : '925 Sterling Silver (Per Gram)'}
            </span>
            <div className="text-lg font-black text-white font-mono dir-ltr tabular-nums">
              {silverGram925Local > 0
                ? `${silverGram925Local.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })} ${currencyUnit}`
                : '—'}
            </div>
            <span className="text-[11px] text-[#8A8F99] font-mono dir-ltr block">
              {silverGram925Usd > 0 ? `$${silverGram925Usd.toFixed(2)} USD / g` : '—'}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 space-y-1">
            <span className="text-xs text-[#8A8F99] font-bold block">
              {isAr ? 'أونصة الفضة الفورية (31.10g)' : 'Silver Troy Ounce (XAG)'}
            </span>
            <div className="text-lg font-black text-white font-mono dir-ltr tabular-nums">
              {silverOzLocal > 0
                ? `${silverOzLocal.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })} ${currencyUnit}`
                : '—'}
            </div>
            <span className="text-[11px] text-[#8A8F99] font-mono dir-ltr block">
              {liveSilverSpotUsd > 0 ? `$${liveSilverSpotUsd.toFixed(2)} USD / oz` : '—'}
            </span>
          </div>
        </div>
      </section>

      {/* Authentic Local Market Context & Regulatory Overview */}
      <section className="bg-[#0B0B0F] border border-white/10 rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#D4D7DE]" />
            <span>
              {isAr
                ? `دليل سوق الذهب المحلي في ${country.nameAr}`
                : `Local Gold Market & Tax Guide — ${country.nameEn}`}
            </span>
          </h2>
          <span className="text-xs font-mono text-[#8A8F99] inline-flex items-center gap-1 dir-ltr">
            <Clock className="w-3.5 h-3.5 text-[#D4D7DE]" />
            <span>{marketMeta.timezone}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
          <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 space-y-1.5">
            <div className="flex items-center gap-2 text-[#D4D7DE] font-black">
              <Building2 className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? 'المراكز والأسواق الرئيسية والعيار السائد'
                  : 'Primary Bullion Hubs & Dominant Karat'}
              </span>
            </div>
            <p className="text-white font-bold">
              {isAr ? marketMeta.marketHubAr : marketMeta.marketHubEn} •{' '}
              {isAr
                ? `العيار الأكثر سيولة: عيار ${marketMeta.popularKarat.replace('K', '')}`
                : `Most Liquid Standard: ${marketMeta.popularKarat}`}
            </p>
            <p className="text-[#B0B5BF] leading-relaxed">
              {isAr ? marketMeta.localMarketNoteAr : marketMeta.localMarketNoteEn}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 space-y-1.5">
            <div className="flex items-center gap-2 text-[#D4D7DE] font-black">
              <Scale className="w-4 h-4 shrink-0 text-[#D4D7DE]" />
              <span>
                {isAr
                  ? `المصنعية والضريبة والدمغة في ${country.nameAr}`
                  : `Workmanship, VAT & Hallmarking in ${country.nameEn}`}
              </span>
            </div>
            <p className="text-[#D4D7DE] leading-relaxed">
              {isAr ? marketMeta.workmanshipRangeAr : marketMeta.workmanshipRangeEn}
            </p>
            <p className="text-[#8A8F99] leading-relaxed">
              {isAr ? marketMeta.taxContextAr : marketMeta.taxContextEn}
            </p>
          </div>
        </div>
      </section>

      {/* Investment Bullion Bars Breakdown (24K 999.9) */}
      <section className="bg-[#0B0B0F] border border-white/10 rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#D4D7DE]" />
            <span>
              {isAr
                ? `أسعار سبائك الذهب عيار 24 (خام 999.9) في ${country.nameAr}`
                : `24K Fine Gold Bullion Bar Spot Values in ${country.nameEn}`}
            </span>
          </h2>
          <span className="text-[11px] text-[#B0B5BF] font-bold">{taxDisclaimerText}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {BAR_WEIGHTS.map((bar) => {
            const barLocal = gram24Local * bar.grams;
            const barUsd = gram24Usd * bar.grams;
            return (
              <div
                key={bar.grams}
                className="p-3.5 rounded-2xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/40 transition space-y-1"
              >
                <div className="text-xs font-extrabold text-[#D4D7DE]">
                  {isAr ? bar.weightAr : bar.weightEn}
                </div>
                <div className="text-sm sm:text-base font-black text-white font-mono dir-ltr tabular-nums">
                  {formatCountryGoldPrice(
                    barLocal,
                    country.currencyCode,
                    country.currencyDecimals
                  )}{' '}
                  <span className="text-[11px] font-sans text-[#B0B5BF]">{currencyUnit}</span>
                </div>
                <div className="text-[10.5px] font-mono text-[#8A8F99] dir-ltr tabular-nums">
                  ${barUsd.toLocaleString('en-US', { maximumFractionDigits: 2 })} USD
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Country Gold Page In-Content Ad Slot #2 (After Bullion Bars Breakdown) */}
      <InContentNativeAd
        slotKey={`page:gold:${country.slug}:slot-2`}
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />

      {/* Live Interactive Chart */}
      <CountryLiveChart
        country={country}
        metalType="gold"
        spotPriceUsd={effectiveSpotUsd}
        exchangeRate={exchangeRate}
      />

      {/* Price Evolution */}
      <CountryPriceEvolution
        country={country}
        metalType="gold"
        spotPriceUsd={effectiveSpotUsd}
        exchangeRate={exchangeRate}
      />

      {/* Bullion & Multi-Country Compare Quick Actions (Crawlable <a> Links) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a
          href={buildLocalizedPath('/bullion', language)}
          onClick={handleSpaTabClick('bullion')}
          className={`p-4 rounded-2xl bg-[#0B0B0F] text-white border border-[#C9A24B]/35 hover:border-[#C9A24B] flex items-center justify-between transition cursor-pointer ${
            isAr ? 'text-right' : 'text-left'
          }`}
        >
          <div>
            <div className="text-xs font-black text-white">
              {isAr ? 'مركز السبائك والمسكوكات' : 'Gold Bullion & Coins Center'}
            </div>
            <div className="text-[11px] text-[#B0B5BF] mt-0.5">
              {isAr
                ? 'حساب السبائك من 1 جرام حتى 1 كيلو بالمصنعية والكاش باك'
                : 'Compare 1g to 1kg certified gold bars with making fee & cashback'}
            </div>
          </div>
          <DirChevron className="w-4 h-4 text-[#D4D7DE]" />
        </a>

        <a
          href={buildLocalizedPath('/gold-prices/compare', language)}
          onClick={handleSpaTabClick('compare-gold')}
          className={`p-4 rounded-2xl bg-[#0B0B0F] text-white border border-white/15 hover:border-[#C9A24B]/50 flex items-center justify-between transition cursor-pointer ${
            isAr ? 'text-right' : 'text-left'
          }`}
        >
          <div>
            <div className="text-xs font-black text-white">
              {isAr ? 'مقارنة سعر الذهب مع دول أخرى' : 'Compare Gold Prices Across Countries'}
            </div>
            <div className="text-[11px] text-[#8A8F99] mt-0.5">
              {isAr
                ? `قارن ${country.nameAr} بمصر والسعودية والإمارات والعالم`
                : `Benchmark ${country.nameEn} against Egypt, Saudi Arabia, UAE & global markets`}
            </div>
          </div>
          <DirChevron className="w-4 h-4 text-[#D4D7DE]" />
        </a>
      </div>

      {/* Embedded Calculators */}
      <CountryCalculator
        country={country}
        metalType="gold"
        spotPriceUsd={effectiveSpotUsd}
        exchangeRate={exchangeRate}
      />

      {/* Country Market News Section */}
      <CountryNewsSection
        country={country}
        metalType="gold"
        spotPriceUsd={effectiveSpotUsd}
        onNavigateTab={onNavigateTab}
      />

      {/* Country FAQ Section (1:1 matched with FAQPage JSON-LD) */}
      <CountryFAQSection
        country={country}
        metalType="gold"
        gramPriceLocal={gram24Local}
        secondaryGramPriceLocal={gram21Local}
      />

      {/* Related Silver Switch Banner */}
      <div className="bg-[#0B0B0F] p-5 rounded-3xl border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className={`space-y-1 text-center ${isAr ? 'sm:text-right' : 'sm:text-left'}`}>
          <h3 className="text-sm sm:text-base font-black text-white">
            {isAr
              ? `أسعار الفضة الفورية في ${country.nameAr} (${country.currencyCode})`
              : `Live Spot Silver Prices in ${country.nameEn} (${country.currencyCode})`}
          </h3>
          <p className="text-xs text-[#8A8F99] font-medium">
            {isAr
              ? `متابعة الفضة النقية 999 والفضة الإسترليني 925 والسبائك بعملة ${country.currencyNameAr}`
              : `Track 999 fine silver, 925 sterling silver, and bullion bars in ${country.currencyNameEn}`}
          </p>
        </div>

        <a
          href={silverPageHref}
          onClick={handleSpaSilverClick}
          className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs flex items-center justify-center gap-2 shadow-md transition cursor-pointer shrink-0"
        >
          <span>
            {isAr
              ? `عرض أسعار الفضة في ${country.nameAr}`
              : `View Silver Prices in ${country.nameEn}`}
          </span>
          <DirChevron className="w-4 h-4" />
        </a>
      </div>

      {/* YMYL Pricing Formula & Risk Notice */}
      <FinancialYmylNotice variant="prices" />

      {/* Internal Country Links */}
      <CountryInternalLinks
        currentCountry={country}
        metalType="gold"
        onNavigateToGold={navigateGoldHandler}
        onNavigateToSilver={onNavigateToSilver}
        onNavigateTab={onNavigateTab}
      />
    </div>
  );
};
