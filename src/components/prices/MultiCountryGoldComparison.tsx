import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Globe,
  Scale,
  ArrowLeftRight,
  TrendingUp,
  Info,
  Check,
  Plus,
  X,
  RefreshCw,
  Coins,
  ChevronDown,
  SlidersHorizontal,
  Layers,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  ArrowUpRight,
  Search,
  BarChart3,
  HelpCircle,
} from 'lucide-react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import {
  ALL_COUNTRIES,
  CountryInfo,
  CountryRegion,
  REGION_NAMES_AR,
  TAX_STAMP_DISCLAIMER_AR,
} from '../../data/countriesData';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { APP_CONFIG } from '../../config/appConfig';
import { InContentNativeAd } from '../ads/InContentNativeAd';

const TAX_STAMP_DISCLAIMER_EN =
  'Displayed quotes represent raw bullion rates excluding retail workmanship charges, hallmark fees, or local taxes.';

export interface MultiCountryGoldComparisonProps {
  isHubMode?: boolean;
  initialKarat?: string;
  onBackToHub?: () => void;
  onNavigateBullion?: () => void;
  onNavigateToGold?: (slug: string) => void;
}

// ============================================================================
// Types & Constant Definitions
// ============================================================================

export interface GoldUnitOption {
  id: string;
  nameAr: string;
  nameEn: string;
  shortLabelAr: string;
  shortLabelEn: string;
  karat: string;
  weightGrams: number;
  karatRatio: number;
  descriptionAr: string;
}

export interface BaseCurrencyOption {
  code: string;
  nameAr: string;
  nameEn: string;
  symbol: string;
  flag: string;
  defaultRate: number; // units per 1 USD
}

export interface SpreadBandPreset {
  id: string;
  labelAr: string;
  labelEn: string;
  spreadPct: number;
  badgeAr: string;
  badgeEn: string;
  descriptionAr: string;
}

export interface RegionPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  icon: string;
  slugs: string[];
}

// Units available for comparison
const GOLD_UNITS: GoldUnitOption[] = [
  {
    id: '24k',
    nameAr: 'عيار 24 (1 جرام)',
    nameEn: '24K Gold (1g)',
    shortLabelAr: '24K (1g)',
    shortLabelEn: '24K (1g)',
    karat: '24K',
    weightGrams: 1,
    karatRatio: 24 / 24,
    descriptionAr: 'الذهب الخالص عيار 999.9 المستخدم في سبائك الاستثمار',
  },
  {
    id: '22k',
    nameAr: 'عيار 22 (1 جرام)',
    nameEn: '22K Gold (1g)',
    shortLabelAr: '22K (1g)',
    shortLabelEn: '22K (1g)',
    karat: '22K',
    weightGrams: 1,
    karatRatio: 22 / 24,
    descriptionAr: 'عيار المجوهرات الفاخرة المشهور في الخليج وجنوب آسيا',
  },
  {
    id: '21k',
    nameAr: 'عيار 21 (1 جرام)',
    nameEn: '21K Gold (1g)',
    shortLabelAr: '21K (1g)',
    shortLabelEn: '21K (1g)',
    karat: '21K',
    weightGrams: 1,
    karatRatio: 21 / 24,
    descriptionAr: 'العيار الأكثر شعبية وتداولاً في مصر والمنطقة العربية',
  },
  {
    id: '18k',
    nameAr: 'عيار 18 (1 جرام)',
    nameEn: '18K Gold (1g)',
    shortLabelAr: '18K (1g)',
    shortLabelEn: '18K (1g)',
    karat: '18K',
    weightGrams: 1,
    karatRatio: 18 / 24,
    descriptionAr: 'عيار المشغولات الذهبية العصرية ومجوهرات الألماس',
  },
  {
    id: '14k',
    nameAr: 'عيار 14 (1 جرام)',
    nameEn: '14K Gold (1g)',
    shortLabelAr: '14K (1g)',
    shortLabelEn: '14K (1g)',
    karat: '14K',
    weightGrams: 1,
    karatRatio: 14 / 24,
    descriptionAr: 'العيار الشائع للمجوهرات العملية في أوروبا والولايات المتحدة',
  },
  {
    id: 'ounce',
    nameAr: 'أونصة الذهب (31.1035 جرام)',
    nameEn: 'Gold Troy Ounce (31.1035g)',
    shortLabelAr: 'أونصة (31.1g)',
    shortLabelEn: 'Ounce (31.1g)',
    karat: '24K',
    weightGrams: 31.1034768,
    karatRatio: 24 / 24,
    descriptionAr: 'الوحدة العالمية المعيارية لتسعير وتداول الذهب بالبورصات',
  },
  {
    id: 'pound',
    nameAr: 'الجنيه الذهب (8 جرام عيار 21)',
    nameEn: 'Gold Sovereign / Pound (8g 21K)',
    shortLabelAr: 'جنيه ذهب (8g)',
    shortLabelEn: 'Gold Pound (8g)',
    karat: '21K',
    weightGrams: 8,
    karatRatio: 21 / 24,
    descriptionAr: 'العملة الذهبية الاستثمارية المفضلة (8 جرام عيار 21)',
  },
];

// Base Normalization Currencies
const BASE_CURRENCIES: BaseCurrencyOption[] = [
  { code: 'USD', nameAr: 'دولار أمريكي', nameEn: 'US Dollar', symbol: '$', flag: '🇺🇸', defaultRate: 1.0 },
  { code: 'EUR', nameAr: 'يورو أوروبي', nameEn: 'Euro', symbol: '€', flag: '🇪🇺', defaultRate: 0.92 },
  { code: 'EGP', nameAr: 'جنيه مصري', nameEn: 'Egyptian Pound', symbol: 'ج.م', flag: '🇪🇬', defaultRate: 48.65 },
  { code: 'SAR', nameAr: 'ريال سعودي', nameEn: 'Saudi Riyal', symbol: 'ر.س', flag: '🇸🇦', defaultRate: 3.75 },
  { code: 'AED', nameAr: 'درهم إماراتي', nameEn: 'UAE Dirham', symbol: 'د.إ', flag: '🇦🇪', defaultRate: 3.6725 },
  { code: 'GBP', nameAr: 'جنيه إسترليني', nameEn: 'British Pound', symbol: '£', flag: '🇬🇧', defaultRate: 0.79 },
];

// Retail Spread Presets
const SPREAD_PRESETS: SpreadBandPreset[] = [
  {
    id: 'spot',
    labelAr: '0.0% بورصة خام (Spot FX)',
    labelEn: '0.0% Pure Spot FX',
    spreadPct: 0.0,
    badgeAr: 'سعر البورصة النظري',
    badgeEn: 'Pure Spot',
    descriptionAr: 'السعر المحوّل مباشرة من بورصة نيويورك ولندن دون أي مصنعية أو ضريبة',
  },
  {
    id: 'wholesale',
    labelAr: '+0.5% سبائك جملة واستثمار كبير',
    labelEn: '+0.5% Wholesale Bullion',
    spreadPct: 0.5,
    badgeAr: 'سبائك كبرى',
    badgeEn: 'Wholesale Bars',
    descriptionAr: 'متوسط فرق أسعار السبائك الكبيرة (كيلو و100 جرام) وتداولات الجملة',
  },
  {
    id: 'retail-bars',
    labelAr: '+1.5% سبائك تجزئة وأونصات',
    labelEn: '+1.5% Retail Bullion',
    spreadPct: 1.5,
    badgeAr: 'سبائك صغيرة',
    badgeEn: 'Retail Bullion',
    descriptionAr: 'متوسط مصنعية ودمغة السبائك الصغيرة (1g إلى 31.1g) بالصاغة',
  },
  {
    id: 'jewelry',
    labelAr: '+3.0% مشغولات ومجوهرات عادية',
    labelEn: '+3.0% Standard Jewelry',
    spreadPct: 3.0,
    badgeAr: 'مشغولات متوسطة',
    badgeEn: 'Std Jewelry',
    descriptionAr: 'تقدير متوسط مصنعية الصاغة للمشغولات اليومية مع فرق البيع والشراء',
  },
  {
    id: 'luxury',
    labelAr: '+5.0% مجوهرات فاخرة وضريبة',
    labelEn: '+5.0% Luxury & VAT Band',
    spreadPct: 5.0,
    badgeAr: 'فاخر + ضريبة',
    badgeEn: 'Luxury & Tax',
    descriptionAr: 'مشغولات ذات حرفية عالية تشمل ضريبة القيمة المضافة ورسوم الصاغة',
  },
];

// Quick Region Presets
const QUICK_PRESETS: RegionPreset[] = [
  {
    id: 'gcc-egypt',
    nameAr: 'مصر والخليج العربي',
    nameEn: 'GCC & Egypt',
    icon: '⚡',
    slugs: ['egypt', 'saudi-arabia', 'uae', 'kuwait', 'qatar'],
  },
  {
    id: 'global-majors',
    nameAr: 'أهم الأسواق العالمية',
    nameEn: 'Global Majors',
    icon: '🌍',
    slugs: ['usa', 'uk', 'germany', 'turkey', 'japan', 'egypt'],
  },
  {
    id: 'mena',
    nameAr: 'الشرق الأوسط وشمال إفريقيا',
    nameEn: 'MENA Region',
    icon: '🏛️',
    slugs: ['egypt', 'saudi-arabia', 'uae', 'jordan', 'morocco'],
  },
  {
    id: 'western',
    nameAr: 'أوروبا وأمريكا الشمالية',
    nameEn: 'Western Hubs',
    icon: '💎',
    slugs: ['usa', 'uk', 'germany', 'france', 'canada', 'switzerland'],
  },
];

// Helper: safe number format
const formatPriceNumber = (num: number, decimals = 2): string => {
  if (isNaN(num) || !isFinite(num)) return '0.00';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
};

export const MultiCountryGoldComparison: React.FC<MultiCountryGoldComparisonProps> = ({
  isHubMode = false,
  initialKarat,
  onBackToHub,
  onNavigateBullion,
  onNavigateToGold,
}) => {
  const { assets, isLive, lastUpdated, refreshData, getExchangeRate } = useMarketData();
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';
  const taxDisclaimerText = t('taxDisclaimer', { defaultValue: TAX_STAMP_DISCLAIMER_AR });

  // 1. Pre-selected default countries (2 to 6)
  const defaultSlugs = useMemo(() => {
    const candidates = ['egypt', 'saudi-arabia', 'uae', 'kuwait', 'usa'];
    const valid = candidates.filter((slug) => ALL_COUNTRIES.some((c) => c.slug === slug));
    return valid.length >= 2 ? valid : ALL_COUNTRIES.slice(0, 5).map((c) => c.slug);
  }, []);

  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(defaultSlugs);
  const [selectedUnitId, setSelectedUnitId] = useState<string>(() =>
    initialKarat && /^(24k|22k|21k|18k|14k)$/i.test(initialKarat)
      ? initialKarat.toLowerCase()
      : '24k'
  );

  useEffect(() => {
    if (initialKarat && /^(24k|22k|21k|18k|14k)$/i.test(initialKarat)) {
      setSelectedUnitId(initialKarat.toLowerCase());
    }
  }, [initialKarat]);
  const [selectedBaseCode, setSelectedBaseCode] = useState<string>('USD');
  const [selectedSpreadPresetId, setSelectedSpreadPresetId] = useState<string>('retail-bars');
  const [customSpreadPct, setCustomSpreadPct] = useState<number>(1.5);
  const [isCustomSpread, setIsCustomSpread] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Country Picker Modal/Dropdown state
  const [isPickerOpen, setIsPickerOpen] = useState<boolean>(false);
  const [pickerSearch, setPickerSearch] = useState<string>('');
  const [pickerRegion, setPickerRegion] = useState<CountryRegion | 'all'>('all');
  const pickerDropdownRef = useRef<HTMLDivElement>(null);

  // Update SEO Meta tags
  useEffect(() => {
    const base = APP_CONFIG.PRODUCTION_BASE_URL.replace(/\/$/, '');
    const cleanKarat =
      isHubMode && initialKarat && /^(24k|22k|21k|18k|14k)$/i.test(initialKarat)
        ? initialKarat.toLowerCase()
        : '';
    const kNum = cleanKarat ? cleanKarat.replace('k', '') : '';
    const canonicalPath = cleanKarat
      ? `/gold-prices/${cleanKarat}`
      : isHubMode
      ? '/gold-prices'
      : '/gold-prices/compare';
    const canonicalUrl = `${base}${buildLocalizedPath(canonicalPath, language)}`;
    updateHeadMetaData({
      title: cleanKarat
        ? isAr
          ? `سعر جرام الذهب عيار ${kNum} اليوم عالميًا وفي الدول العربية | نبض الذهب مباشر | GoldPulse Live`
          : `Live ${cleanKarat.toUpperCase()} Gold Price Today by Country | نبض الذهب مباشر | GoldPulse Live`
        : isHubMode
        ? isAr
          ? 'أسعار الذهب اليوم في الدول العربية والعالم (عيار 24 و21 و18) | نبض الذهب مباشر | GoldPulse Live'
          : 'Gold Price Today by Country & Karat (24K, 22K, 21K, 18K) | نبض الذهب مباشر | GoldPulse Live'
        : isAr
        ? 'مقارنة أسعار الذهب بين الدول لحظياً | أسعار العيارات والأونصة والجنيه'
        : 'Live Multi-Country Gold Price Comparison Hub | Karats, Ounce & Bullion',
      description: cleanKarat
        ? isAr
          ? `أسعار جرام الذهب عيار ${kNum} اليوم تحديث لحظي بالدولار والعملات المحلية في مصر والسعودية والإمارات و${ALL_COUNTRIES.length} دولة. ${TAX_STAMP_DISCLAIMER_AR}`
          : `Live ${cleanKarat.toUpperCase()} gold price per gram today across Egypt, Saudi Arabia, UAE, USA, and ${ALL_COUNTRIES.length} countries. ${TAX_STAMP_DISCLAIMER_EN}`
        : isHubMode
        ? isAr
          ? `تحديث لحظي لأسعار جرام الذهب عيار 24 و22 و21 و18 والأونصة في مصر والسعودية والإمارات والأردن و${ALL_COUNTRIES.length} دولة. ${TAX_STAMP_DISCLAIMER_AR}`
          : `Live 24K, 22K, 21K, 18K, and 14K gold prices per gram and ounce across Egypt, Saudi Arabia, UAE, USA, Jordan, and ${ALL_COUNTRIES.length} countries. ${TAX_STAMP_DISCLAIMER_EN}`
        : isAr
        ? `قارن بدقة متناهية أسعار الذهب اليوم مباشرة بين مختلف الدول (مصر، السعودية، الإمارات، الكويت، أمريكا وغيرها). حاسبة مقارنة عيارات الذهب مع توحيد العملة وهامش الصاغة والجمارك. ${TAX_STAMP_DISCLAIMER_AR}`
        : 'Compare real-time gold prices across multiple countries (Egypt, Saudi Arabia, UAE, Kuwait, USA, etc.) with normalized currency conversion and local retail spreads.',
      canonicalUrl,
      lang: language,
      keywords: isHubMode
        ? [
            'اسعار الذهب اليوم',
            'سعر جرام الذهب عيار 21',
            'سعر الذهب عالميا',
            'gold price today by country',
            '24k 21k 18k gold prices',
          ]
        : [
            'مقارنة اسعار الذهب',
            'اسعار الذهب في مصر والسعودية',
            'مقارنة سعر جرام الذهب بين الدول',
            'سعر اونصة الذهب اليوم بالدولار',
            'gold price comparison by country',
            'international gold prices',
            'live gold arbitrage',
          ],
    });
  }, [isAr, language, isHubMode, initialKarat]);

  // Close picker on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (pickerDropdownRef.current && !pickerDropdownRef.current.contains(e.target as Node)) {
        setIsPickerOpen(false);
      }
    };
    if (isPickerOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isPickerOpen]);

  // Current Gold Spot in USD (per troy ounce = 31.1034768g)
  const ssrSpotUsd = Number(
    (typeof window !== 'undefined' && (window as any).__GP_SSR_INIT__?.liveMarket?.xauUsd) || 0
  );
  const goldSpotUsd = assets['XAU/USD']?.price || ssrSpotUsd || 0;

  // Selected Unit
  const currentUnit = useMemo(() => {
    return GOLD_UNITS.find((u) => u.id === selectedUnitId) || GOLD_UNITS[0];
  }, [selectedUnitId]);

  // Selected Base Currency
  const currentBaseCurrency = useMemo(() => {
    return BASE_CURRENCIES.find((b) => b.code === selectedBaseCode) || BASE_CURRENCIES[0];
  }, [selectedBaseCode]);

  // Base Currency Exchange Rate against USD (e.g. USD=1, EGP=48.65, SAR=3.75, EUR=0.92)
  const baseCurrencyRate = useMemo(() => {
    return getExchangeRate(currentBaseCurrency.code, currentBaseCurrency.defaultRate);
  }, [currentBaseCurrency, getExchangeRate]);

  // Active spread percentage
  const activeSpreadPct = useMemo(() => {
    if (isCustomSpread) return Math.max(0, customSpreadPct);
    const preset = SPREAD_PRESETS.find((p) => p.id === selectedSpreadPresetId);
    return preset ? preset.spreadPct : 1.5;
  }, [isCustomSpread, customSpreadPct, selectedSpreadPresetId]);

  // Pure spot USD price of the selected unit
  // Gram 24K USD = goldSpotUsd / 31.1034768
  // Unit USD = Gram 24K USD * weightGrams * karatRatio
  const unitSpotUsd = useMemo(() => {
    const gram24Usd = goldSpotUsd / 31.1034768;
    return gram24Usd * currentUnit.weightGrams * currentUnit.karatRatio;
  }, [goldSpotUsd, currentUnit]);

  // Resolve selected CountryInfo objects
  const selectedCountries: CountryInfo[] = useMemo(() => {
    return selectedSlugs
      .map((slug) => ALL_COUNTRIES.find((c) => c.slug === slug))
      .filter((c): c is CountryInfo => Boolean(c));
  }, [selectedSlugs]);

  // Computed data for every selected country
  const countryCalculations = useMemo(() => {
    return selectedCountries.map((country) => {
      // Exchange rate for country against USD (1 USD = X Local)
      const fxRate = getExchangeRate(country.currencyCode, country.defaultExchangeRate);

      // Local spot price in country's native currency
      const spotLocalPrice = unitSpotUsd * fxRate;

      // Estimated Retail Price in country's native currency with spread
      const retailLocalPrice = spotLocalPrice * (1 + activeSpreadPct / 100);

      // Spot Theoretical Conversion into Selected Base Currency
      // (spotLocalPrice / fxRate) * baseCurrencyRate === unitSpotUsd * baseCurrencyRate
      const spotBasePrice = unitSpotUsd * baseCurrencyRate;

      // Retail Price converted to Selected Base Currency
      const retailBasePrice = spotBasePrice * (1 + activeSpreadPct / 100);

      // Spread amount in local currency
      const spreadAmountLocal = retailLocalPrice - spotLocalPrice;

      // Decimals according to currency standard (3 for KWD, BHD, OMR)
      const isHighDenomCurrency = ['KWD', 'BHD', 'OMR'].includes(country.currencyCode.toUpperCase());
      const localDecimals = isHighDenomCurrency ? 3 : 2;

      return {
        country,
        fxRate,
        spotLocalPrice,
        retailLocalPrice,
        spotBasePrice,
        retailBasePrice,
        spreadAmountLocal,
        localDecimals,
        spreadPct: activeSpreadPct,
      };
    });
  }, [selectedCountries, unitSpotUsd, baseCurrencyRate, activeSpreadPct, getExchangeRate]);

  // Min and Max Retail Base Prices for bar chart scaling and benchmark comparison
  const { minBasePrice, maxBasePrice } = useMemo(() => {
    if (countryCalculations.length === 0) return { minBasePrice: 1, maxBasePrice: 1 };
    const prices = countryCalculations.map((c) => c.retailBasePrice);
    return {
      minBasePrice: Math.min(...prices),
      maxBasePrice: Math.max(...prices),
    };
  }, [countryCalculations]);

  // Handler: Add country (max 6)
  const handleAddCountry = useCallback(
    (slug: string) => {
      if (selectedSlugs.length >= 6) return;
      if (!selectedSlugs.includes(slug)) {
        setSelectedSlugs([...selectedSlugs, slug]);
      }
      setIsPickerOpen(false);
      setPickerSearch('');
    },
    [selectedSlugs]
  );

  // Handler: Remove country (min 2)
  const handleRemoveCountry = useCallback(
    (slug: string) => {
      if (selectedSlugs.length <= 2) return;
      setSelectedSlugs(selectedSlugs.filter((s) => s !== slug));
    },
    [selectedSlugs]
  );

  // Handler: Apply Region Preset
  const handleApplyPreset = useCallback((preset: RegionPreset) => {
    const validSlugs = preset.slugs
      .filter((slug) => ALL_COUNTRIES.some((c) => c.slug === slug))
      .slice(0, 6);
    if (validSlugs.length >= 2) {
      setSelectedSlugs(validSlugs);
    }
  }, []);

  // Handler: Refresh data
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshData();
    } catch {
      // Ignore
    } finally {
      setIsRefreshing(false);
    }
  };

  // Filtered countries for the Add Country dropdown
  const pickerFilteredCountries = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return ALL_COUNTRIES.filter((country) => {
      const matchesSearch =
        !q ||
        country.nameAr.toLowerCase().includes(q) ||
        country.nameEn.toLowerCase().includes(q) ||
        country.currencyCode.toLowerCase().includes(q) ||
        country.slug.toLowerCase().includes(q);

      const matchesRegion = pickerRegion === 'all' || country.region === pickerRegion;
      return matchesSearch && matchesRegion;
    });
  }, [pickerSearch, pickerRegion]);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[#050506] text-zinc-100 p-3 sm:p-6 lg:p-8 space-y-6 lg:space-y-8 font-['IBM_Plex_Sans_Arabic',sans-serif]"
    >
      {/* ==================================================================== */}
      {/* 1. Header & Navigation Bar */}
      {/* ==================================================================== */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-white/10 pb-4">
        {/* Breadcrumb & Navigation */}
        <div className="flex items-center gap-2 flex-wrap text-xs text-[#8A8F99]">
          {onBackToHub && (
            <button
              onClick={onBackToHub}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] hover:text-white border border-white/10 hover:border-[#C9A24B]/40 transition cursor-pointer font-bold"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{isAr ? 'دليل الأسعار الشامل' : 'Prices Hub'}</span>
            </button>
          )}

          <span className="text-[#8A8F99]">/</span>
          <span className="text-[#B0B5BF] font-bold">
            {isAr ? 'أسعار الذهب حول العالم' : 'Global Gold Prices'}
          </span>
          <span className="text-[#8A8F99]">/</span>
          <span className="text-white font-black">
            {isAr ? 'حاسبة المقارنة الدولية الموحدة' : 'Multi-Country Comparison Hub'}
          </span>
        </div>

        {/* Live Feed Status & Refresh Button */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-mono">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                isLive ? 'bg-[#C9A24B] animate-pulse' : 'bg-[#8A8F99]'
              }`}
            />
            <span className="text-[#B0B5BF] font-medium">
              {isAr ? 'أونصة الذهب عالمياً:' : 'Spot Gold (XAU):'}
            </span>
            <span className="text-white font-bold dir-ltr font-mono">
              ${goldSpotUsd.toFixed(2)}
            </span>
          </div>

          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-xs text-[#D4D7DE] hover:text-white border border-[#C9A24B]/30 hover:border-[#C9A24B]/60 transition cursor-pointer font-bold shadow-sm"
            title={isAr ? 'تحديث الفيد المباشر' : 'Refresh Live Feed'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">
              {lastUpdated
                ? lastUpdated.toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })
                : isAr
                ? 'تحديث'
                : 'Refresh'}
            </span>
          </button>

          {onNavigateBullion && (
            <button
              onClick={onNavigateBullion}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-xs text-[#D4D7DE] hover:text-white border border-[#C9A24B]/40 transition cursor-pointer font-bold"
            >
              <Coins className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>{isAr ? 'سبائك الاستثمار' : 'Bullion Hub'}</span>
            </button>
          )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 2. Hero Section - Obsidian / Silver / Restrained Gold */}
      {/* ==================================================================== */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B0B0F] via-[#050506] to-[#111115] p-5 sm:p-8 lg:p-10 border border-white/10 shadow-2xl">
        <div className="relative z-10 max-w-4xl space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs font-black shadow-sm">
            <Scale className="w-4 h-4 text-[#D4D7DE]" />
            <span>{isAr ? 'منصة مقارنة الذهب الدولية' : 'International Gold Benchmark'}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white leading-tight">
            {isHubMode
              ? isAr
                ? 'أسعار الذهب اليوم في الدول العربية والعالم (عيار 24 و21 و18)'
                : 'Gold Price Today by Country & Karat (24K, 22K, 21K, 18K)'
              : isAr
              ? 'مقارنة أسعار الذهب اللحظية بين دول العالم'
              : 'Real-Time Multi-Country Gold Price Comparison Hub'}
          </h1>

          <p className="text-[#B0B5BF] text-xs sm:text-sm leading-relaxed max-w-3xl font-medium">
            {isAr
              ? 'قارن بدقة متناهية أسعار جرام وعيارات الذهب (24، 22، 21، 18)، الأونصة والجنيه الذهب بين دولتك ومختلف الأسواق العربية والعالمية. وحّد العملة لحظياً بالدولار أو عملتك المحلية مع احتساب هوامش الصاغة والدمغة للتمييز بين السعر النظري والتكلفة الفعلية.'
              : 'Compare pure spot and estimated retail gold prices across multiple countries simultaneously. Normalize into any base currency (USD, EUR, EGP, SAR, AED, GBP) with transparent retail spread bands.'}
          </p>

          {/* Mandatory Tax & Stamp Disclaimer */}
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#111115] border border-[#C9A24B]/30 text-[#D4D7DE] text-xs font-extrabold">
            <ShieldAlert className="w-4 h-4 text-[#D4D7DE] shrink-0" />
            <span>{taxDisclaimerText}</span>
          </div>

          {/* Quick Stats Badges */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#111115] border border-white/10 text-[#D4D7DE]">
              <Globe className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>{isAr ? `تغطية ${ALL_COUNTRIES.length} دولة رسمية` : `${ALL_COUNTRIES.length} Countries`}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#111115] border border-[#C9A24B]/30 text-[#D4D7DE]">
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>{isAr ? 'تحويل عملات مباشر بالبورصة' : 'Direct FX Spot Conversion'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#111115] border border-white/10 text-[#D4D7DE]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>{isAr ? 'فصل تام بين البورصة والصاغة' : 'Spot vs Retail Segregation'}</span>
            </span>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 3. Controls & Filter Suite */}
      {/* ==================================================================== */}
      <div className="space-y-4">
        {/* A. Quick Region Presets */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <span className="text-xs font-bold text-[#8A8F99] shrink-0 flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-[#D4D7DE]" />
            <span>{isAr ? 'مجموعات سريعة:' : 'Quick Presets:'}</span>
          </span>
          {QUICK_PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => handleApplyPreset(preset)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-xs text-[#D4D7DE] hover:text-white border border-white/10 hover:border-[#C9A24B]/40 transition shrink-0 cursor-pointer font-bold"
            >
              <span>{preset.icon}</span>
              <span>{isAr ? preset.nameAr : preset.nameEn}</span>
            </button>
          ))}
        </div>

        {/* B. Country Selector Bar (Chips + Add Button) */}
        <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-3 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#D4D7DE]">
                {isAr ? 'الدول المحددة للمقارنة:' : 'Selected Countries for Comparison:'}
              </span>
              <span className="text-xs font-black px-2 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/30">
                {selectedCountries.length} / 6 {isAr ? 'دول' : 'countries'}
              </span>
              {selectedCountries.length <= 2 && (
                <span className="text-[11px] text-[#8A8F99] hidden sm:inline">
                  {isAr ? '(الحد الأدنى دولتان)' : '(Min 2 countries)'}
                </span>
              )}
            </div>

            {/* Add Country Button & Dropdown Trigger */}
            <div className="relative" ref={pickerDropdownRef}>
              <button
                onClick={() => setIsPickerOpen(!isPickerOpen)}
                disabled={selectedSlugs.length >= 6}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer shadow-sm ${
                  selectedSlugs.length >= 6
                    ? 'bg-[#111115] text-[#8A8F99] border border-white/10 cursor-not-allowed'
                    : 'bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black'
                }`}
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
                <span>
                  {selectedSlugs.length >= 6
                    ? isAr
                      ? 'الحد الأقصى 6 دول'
                      : 'Max 6 Countries Reached'
                    : isAr
                    ? 'إضافة دولة أخرى'
                    : 'Add Country'}
                </span>
                <ChevronDown className="w-3 h-3" />
              </button>

              {/* Country Picker Dropdown Modal */}
              {isPickerOpen && (
                <div
                  className={`absolute top-full mt-2 w-[min(320px,calc(100vw-1.5rem))] sm:w-96 rounded-2xl bg-[#0B0B0F] border border-[#C9A24B]/35 p-3 shadow-2xl z-50 ${
                    isAr ? 'right-0' : 'left-0'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-2">
                    <span className="text-xs font-black text-white flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-[#D4D7DE]" />
                      <span>{isAr ? 'اختر دولة لإضافتها للمقارنة' : 'Select Country to Add'}</span>
                    </span>
                    <button
                      onClick={() => setIsPickerOpen(false)}
                      className="text-[#8A8F99] hover:text-white p-1 rounded-lg hover:bg-[#111115] transition cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Search Input inside Dropdown */}
                  <div className="relative mb-2">
                    <Search className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A8F99] pointer-events-none" />
                    <input
                      type="text"
                      value={pickerSearch}
                      onChange={(e) => setPickerSearch(e.target.value)}
                      placeholder={isAr ? 'ابحث باسم الدولة أو العملة...' : 'Search by name or currency...'}
                      className="w-full bg-[#111115] text-xs text-white rounded-xl pr-8 pl-3 py-2 border border-white/10 focus:border-[#C9A24B]/60 focus:outline-none placeholder-[#8A8F99]"
                      autoFocus
                    />
                  </div>

                  {/* Region Filter Pills */}
                  <div className="flex items-center gap-1 overflow-x-auto pb-2 mb-2 scrollbar-none text-[11px]">
                    <button
                      onClick={() => setPickerRegion('all')}
                      className={`px-2 py-1 rounded-lg shrink-0 font-bold cursor-pointer ${
                        pickerRegion === 'all'
                          ? 'bg-[#C9A24B] text-[#050506]'
                          : 'bg-[#111115] text-[#D4D7DE] hover:bg-[#17171D]'
                      }`}
                    >
                      {isAr ? 'الكل' : 'All'}
                    </button>
                    {(['arab', 'europe', 'north-america', 'asia', 'africa'] as CountryRegion[]).map(
                      (reg) => (
                        <button
                          key={reg}
                          onClick={() => setPickerRegion(reg)}
                          className={`px-2 py-1 rounded-lg shrink-0 font-bold cursor-pointer ${
                            pickerRegion === reg
                              ? 'bg-[#C9A24B] text-[#050506]'
                              : 'bg-[#111115] text-[#D4D7DE] hover:bg-[#17171D]'
                          }`}
                        >
                          {REGION_NAMES_AR[reg] || reg}
                        </button>
                      )
                    )}
                  </div>

                  {/* List of Countries */}
                  <div className="max-h-64 overflow-y-auto space-y-1 pr-1">
                    {pickerFilteredCountries.length === 0 ? (
                      <div className="text-center py-6 text-xs text-[#8A8F99]">
                        {isAr ? 'لا توجد دول مطابقة لبحثك' : 'No countries found'}
                      </div>
                    ) : (
                      pickerFilteredCountries.map((c) => {
                        const isAlreadyAdded = selectedSlugs.includes(c.slug);
                        return (
                          <button
                            key={c.slug}
                            disabled={isAlreadyAdded || selectedSlugs.length >= 6}
                            onClick={() => handleAddCountry(c.slug)}
                            className={`w-full flex items-center justify-between p-2 rounded-xl text-xs transition cursor-pointer text-right ${
                              isAlreadyAdded
                                ? 'bg-[#111115]/50 text-[#8A8F99] cursor-not-allowed opacity-60'
                                : 'hover:bg-[#111115] text-[#D4D7DE]'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-lg">{c.flag}</span>
                              <div className="text-right">
                                <div className="font-bold text-white">
                                  {isAr ? c.nameAr : c.nameEn}
                                </div>
                                <div className="text-[10px] text-[#8A8F99]">
                                  {c.currencyCode} - {c.symbolNative}
                                </div>
                              </div>
                            </div>

                            {isAlreadyAdded ? (
                              <span className="inline-flex items-center gap-1 text-[11px] text-[#D4D7DE] font-bold">
                                <Check className="w-3 h-3" />
                                <span>{isAr ? 'مضافة' : 'Added'}</span>
                              </span>
                            ) : (
                              <Plus className="w-3.5 h-3.5 text-[#D4D7DE]" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Selected Countries Chips */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {selectedCountries.map((c) => {
              const isRemovable = selectedSlugs.length > 2;
              return (
                <div
                  key={c.slug}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/40 text-xs shadow-sm transition group"
                >
                  <span className="text-base">{c.flag}</span>
                  <div className="flex flex-col">
                    <span className="font-bold text-white leading-tight">
                      {isAr ? c.nameAr : c.nameEn}
                    </span>
                    <span className="text-[10px] text-[#B0B5BF] font-mono font-medium">
                      {c.currencyCode} ({c.symbolNative})
                    </span>
                  </div>

                  <button
                    onClick={() => handleRemoveCountry(c.slug)}
                    disabled={!isRemovable}
                    title={
                      !isRemovable
                        ? isAr
                          ? 'الحد الأدنى دولتان للمقارنة'
                          : 'Minimum 2 countries required'
                        : isAr
                        ? `إزالة ${c.nameAr}`
                        : `Remove ${c.nameEn}`
                    }
                    className={`p-1 rounded-lg transition ${
                      isRemovable
                        ? 'text-[#8A8F99] hover:text-white hover:bg-white/10 cursor-pointer'
                        : 'text-[#8A8F99]/50 cursor-not-allowed opacity-50'
                    }`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* C. Dual Selectors: Karat / Unit & Base Normalization Currency */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Unit / Karat Selector */}
          <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-2.5 shadow-md">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#D4D7DE] flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-[#D4D7DE]" />
                <span>{isAr ? 'وحدة المقارنة وعيار الذهب:' : 'Karat / Gold Unit:'}</span>
              </label>
              <span className="text-[11px] text-[#B0B5BF] font-mono font-bold">
                {isAr ? currentUnit.nameAr : currentUnit.nameEn}
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {GOLD_UNITS.map((unit) => {
                const isSelected = unit.id === selectedUnitId;
                return (
                  <button
                    key={unit.id}
                    onClick={() => setSelectedUnitId(unit.id)}
                    className={`px-2 py-2 rounded-xl text-xs font-bold transition text-center cursor-pointer border ${
                      isSelected
                        ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B] shadow-md font-black'
                        : 'bg-[#111115] text-[#D4D7DE] border-white/10 hover:border-[#C9A24B]/40 hover:text-white'
                    }`}
                  >
                    <div className="text-xs">{isAr ? unit.shortLabelAr : unit.shortLabelEn}</div>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#8A8F99] pt-0.5">{currentUnit.descriptionAr}</p>
          </div>

          {/* Base Normalization Currency Selector */}
          <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-2.5 shadow-md">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#D4D7DE] flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-[#D4D7DE]" />
                <span>{isAr ? 'عملة التوحيد والمقارنة العادلة:' : 'Base Normalization Currency:'}</span>
              </label>
              <span className="text-[11px] text-[#D4D7DE] font-mono font-bold">
                1 USD = {formatPriceNumber(baseCurrencyRate, baseCurrencyRate < 1 ? 4 : 2)}{' '}
                {currentBaseCurrency.code}
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {BASE_CURRENCIES.map((curr) => {
                const isSelected = curr.code === selectedBaseCode;
                return (
                  <button
                    key={curr.code}
                    onClick={() => setSelectedBaseCode(curr.code)}
                    className={`px-2 py-2 rounded-xl text-xs font-bold transition text-center cursor-pointer border ${
                      isSelected
                        ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B] shadow-md font-black'
                        : 'bg-[#111115] text-[#D4D7DE] border-white/10 hover:border-[#C9A24B]/40 hover:text-white'
                    }`}
                  >
                    <div className="text-sm">{curr.flag}</div>
                    <div className="text-xs font-mono font-black">{curr.code}</div>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#8A8F99] pt-0.5">
              {isAr
                ? `تُحوّل جميع أسعار الدول إلى (${currentBaseCurrency.nameAr} - ${currentBaseCurrency.symbol}) لتسهيل المقارنة المباشرة`
                : `All country prices will be normalized into ${currentBaseCurrency.nameEn} (${currentBaseCurrency.symbol})`}
            </p>
          </div>
        </div>

        {/* D. Estimated Retail Spread / Local Market Band Selector */}
        <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-3 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#D4D7DE]" />
              <div>
                <span className="text-xs font-bold text-white">
                  {isAr
                    ? 'نطاق المصنعية وفروق الصاغة التقديري (Retail Spread & Jeweler Band):'
                    : 'Estimated Retail Spread & Jeweler Band:'}
                </span>
                <span className="text-[11px] text-[#8A8F99] block sm:inline sm:mr-2">
                  {isAr
                    ? 'فصل شفاف بين سعر البورصة الخام وأسعار التجزئة بالأسواق'
                    : 'Transparent distinction between pure spot and retail quotes'}
                </span>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] font-mono font-bold text-xs">
              <span>{isAr ? 'الهامش الحالي:' : 'Active Spread:'}</span>
              <strong className="text-white text-sm">+{activeSpreadPct.toFixed(1)}%</strong>
            </div>
          </div>

          {/* Preset Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {SPREAD_PRESETS.map((preset) => {
              const isSelected = !isCustomSpread && preset.id === selectedSpreadPresetId;
              return (
                <button
                  key={preset.id}
                  onClick={() => {
                    setIsCustomSpread(false);
                    setSelectedSpreadPresetId(preset.id);
                  }}
                  className={`p-2.5 rounded-xl text-right transition cursor-pointer border ${
                    isSelected
                      ? 'bg-[#17171D] border-[#C9A24B] text-white shadow-sm'
                      : 'bg-[#111115] border-white/10 hover:border-[#C9A24B]/40 text-[#D4D7DE] hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold mb-1">
                    <span className={isSelected ? 'text-white' : 'text-[#D4D7DE]'}>
                      {isAr ? preset.badgeAr : preset.badgeEn}
                    </span>
                    <span className="text-[#B0B5BF] font-mono text-[11px]">
                      +{preset.spreadPct}%
                    </span>
                  </div>
                  <div className="text-[10px] text-[#8A8F99] leading-tight">
                    {preset.descriptionAr}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Custom Slider Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isCustomSpread}
                onChange={(e) => setIsCustomSpread(e.target.checked)}
                className="w-4 h-4 rounded accent-[#C9A24B] bg-[#111115] border-white/20 focus:ring-0 cursor-pointer"
              />
              <span className="text-[#D4D7DE] font-bold">
                {isAr ? 'تخصيص نسبة الهامش يدوياً بالسلايدر' : 'Custom spread percentage slider'}
              </span>
            </label>

            {isCustomSpread && (
              <div className="flex items-center gap-3 w-full sm:w-72">
                <input
                  type="range"
                  min="0"
                  max="10"
                  step="0.1"
                  value={customSpreadPct}
                  onChange={(e) => setCustomSpreadPct(parseFloat(e.target.value) || 0)}
                  className="w-full accent-[#C9A24B] cursor-pointer"
                />
                <span className="text-white font-mono font-bold text-xs shrink-0 w-12 text-left">
                  +{customSpreadPct.toFixed(1)}%
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 4. Normalized Horizontal Bar Chart (Apples-to-Apples Visual Benchmark) */}
      {/* ==================================================================== */}
      <div className="p-4 sm:p-6 rounded-3xl bg-[#0B0B0F] border border-white/10 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#D4D7DE]" />
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">
                {isAr
                  ? 'مخطط المقارنة الموحد (مقياس فروق الأسعار العادلة)'
                  : 'Normalized Benchmark Chart'}
              </h2>
              <p className="text-xs text-[#8A8F99]">
                {isAr
                  ? `مقارنة مباشرة لـ ${currentUnit.nameAr} مقوّمة بالـ ${currentBaseCurrency.nameAr} (${currentBaseCurrency.code}) بعد احتساب هامش الصاغة (+${activeSpreadPct}%)`
                  : `Comparison for ${currentUnit.nameEn} normalized in ${currentBaseCurrency.code}`}
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111115] border border-white/10 text-xs text-[#D4D7DE]">
            <Scale className="w-3.5 h-3.5 text-[#D4D7DE]" />
            <span>
              {isAr ? 'العملة الموحدة:' : 'Base Currency:'}{' '}
              <strong className="text-white font-mono">{currentBaseCurrency.code}</strong>
            </span>
          </div>
        </div>

        {/* Visual Bar Spectrum */}
        <div className="space-y-3 pt-2">
          {countryCalculations.map((calc) => {
            const widthPct = Math.max(
              15,
              Math.min(100, (calc.retailBasePrice / maxBasePrice) * 100)
            );
            const isLowest = calc.retailBasePrice === minBasePrice;
            const diffPct =
              minBasePrice > 0 ? ((calc.retailBasePrice - minBasePrice) / minBasePrice) * 100 : 0;

            return (
              <div
                key={calc.country.slug}
                className="p-3 rounded-2xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/40 transition space-y-2 group"
              >
                {/* Bar Header: Country + Values */}
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{calc.country.flag}</span>
                    <span className="font-bold text-white transition">
                      {isAr ? calc.country.nameAr : calc.country.nameEn}
                    </span>
                    <span className="text-[11px] font-mono text-[#8A8F99]">
                      ({calc.country.currencyCode})
                    </span>
                    {isLowest && (
                      <span className="px-2 py-0.5 rounded-full bg-[#17171D] text-[#D4D7DE] border border-[#C9A24B]/35 text-[10px] font-black">
                        {isAr ? 'الأقل سعراً (الأساس)' : 'Benchmark Lowest'}
                      </span>
                    )}
                  </div>

                  {/* Normalized Price Value */}
                  <div className="text-left font-mono font-bold">
                    <span className="text-white text-sm font-black">
                      {formatPriceNumber(calc.retailBasePrice)}{' '}
                      <span className="text-xs text-[#B0B5BF]">{currentBaseCurrency.symbol}</span>
                    </span>
                    <span className="text-[#8A8F99] text-[11px] block">
                      {formatPriceNumber(calc.retailLocalPrice, calc.localDecimals)}{' '}
                      {calc.country.symbolNative}
                    </span>
                  </div>
                </div>

                {/* The Horizontal Bar */}
                <div className="w-full bg-[#050506] h-3 rounded-full overflow-hidden border border-white/10 p-0.5">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isLowest
                        ? 'bg-[#C9A24B]'
                        : 'bg-[#8A8F99]'
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>

                {/* Sub details: FX Rate + Spread */}
                <div className="flex items-center justify-between text-[11px] text-[#8A8F99] pt-0.5">
                  <span className="font-mono">
                    1 USD = {formatPriceNumber(calc.fxRate, calc.localDecimals)}{' '}
                    {calc.country.currencyCode}
                  </span>

                  <span className="font-mono text-[#D4D7DE]">
                    {diffPct > 0 ? (
                      <span className="text-[#B0B5BF] font-bold">+{diffPct.toFixed(2)}%</span>
                    ) : (
                      <span className="text-white font-bold">0.00%</span>
                    )}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 5. Side-by-Side Comparison Cards Grid */}
      {/* ==================================================================== */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Coins className="w-5 h-5 text-[#D4D7DE]" />
            <h2 className="text-base sm:text-lg font-black text-white">
              {isAr ? 'بطاقات المقارنة التفصيلية' : 'Side-by-Side Detailed Country Cards'}
            </h2>
          </div>
          <span className="text-xs text-[#8A8F99] font-mono">
            {selectedCountries.length} {isAr ? 'بطاقات نشطة' : 'Active Cards'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {countryCalculations.map((calc) => {
            const isRemovable = selectedSlugs.length > 2;

            return (
              <div
                key={calc.country.slug}
                className="bg-[#0B0B0F] p-5 rounded-2xl border border-white/10 hover:border-[#C9A24B]/45 transition duration-300 flex flex-col justify-between shadow-xl relative group"
              >
                {/* Card Top: Country Flag, Name, Currency, & Remove */}
                <div>
                  <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3 mb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="text-3xl">{calc.country.flag}</span>
                      <div>
                        <h3 className="text-base font-black text-white leading-tight">
                          {isAr ? calc.country.nameAr : calc.country.nameEn}
                        </h3>
                        <div className="flex items-center gap-1.5 text-xs text-[#8A8F99]">
                          <span className="font-mono text-[#D4D7DE] font-bold">
                            {calc.country.currencyCode}
                          </span>
                          <span>•</span>
                          <span>{calc.country.currencyNameAr}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleRemoveCountry(calc.country.slug)}
                      disabled={!isRemovable}
                      title={
                        !isRemovable
                          ? isAr
                            ? 'الحد الأدنى دولتان'
                            : 'Min 2 countries'
                          : isAr
                          ? 'إزالة'
                          : 'Remove'
                      }
                      className={`p-1.5 rounded-lg transition ${
                        isRemovable
                          ? 'text-[#8A8F99] hover:text-white hover:bg-white/10 cursor-pointer'
                          : 'text-[#8A8F99]/40 cursor-not-allowed opacity-40'
                      }`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Price Box 1: Local Currency Price (Large bold) */}
                  <div className="p-3.5 rounded-xl bg-[#111115] border border-white/10 mb-3 space-y-1">
                    <div className="flex items-center justify-between text-xs text-[#8A8F99]">
                      <span>{isAr ? 'السعر بالعملة المحلية' : 'Local Currency Price'}</span>
                      <span className="text-[#D4D7DE] font-mono text-[11px] font-bold">
                        {currentUnit.shortLabelAr}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-2">
                      <div className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight">
                        {formatPriceNumber(calc.retailLocalPrice, calc.localDecimals)}{' '}
                        <span className="text-sm text-[#B0B5BF] font-bold">
                          {calc.country.symbolNative}
                        </span>
                      </div>
                    </div>

                    <div className="text-[11px] text-[#8A8F99] flex items-center justify-between pt-1 border-t border-white/10">
                      <span>{isAr ? 'شامل تقدير الصاغة:' : 'Includes spread:'}</span>
                      <span className="text-[#D4D7DE] font-mono font-bold">
                        +{activeSpreadPct.toFixed(1)}%
                      </span>
                    </div>
                  </div>

                  {/* Price Box 2: Spot Theoretical vs Retail Breakdown */}
                  <div className="space-y-2 text-xs mb-4 p-3 rounded-xl bg-[#050506] border border-white/10">
                    {/* Raw Spot Theoretical in Local Currency */}
                    <div className="flex items-center justify-between text-[#D4D7DE]">
                      <span className="text-[#8A8F99] flex items-center gap-1">
                        <Info className="w-3 h-3 text-[#D4D7DE]" />
                        <span>{isAr ? 'سعر البورصة الصافي (Spot):' : 'Spot Wholesale (Pure):'}</span>
                      </span>
                      <span className="font-mono font-bold text-white">
                        {formatPriceNumber(calc.spotLocalPrice, calc.localDecimals)}{' '}
                        {calc.country.symbolNative}
                      </span>
                    </div>

                    {/* Estimated Retail Markup */}
                    <div className="flex items-center justify-between text-[#D4D7DE]">
                      <span className="text-[#8A8F99]">
                        {isAr ? 'فارق المصنعية/الدمغة المقدر:' : 'Estimated Jeweler Markup:'}
                      </span>
                      <span className="font-mono text-[#B0B5BF] font-bold">
                        +{formatPriceNumber(calc.spreadAmountLocal, calc.localDecimals)}{' '}
                        {calc.country.symbolNative}
                      </span>
                    </div>

                    {/* Normalized Base Currency Equivalent */}
                    <div className="flex items-center justify-between pt-1.5 border-t border-white/10 text-[#D4D7DE]">
                      <span className="text-[#B0B5BF] font-bold">
                        {isAr ? 'المقابل بالعملة الموحدة:' : 'Normalized Equivalent:'}
                      </span>
                      <span className="font-mono font-black text-white text-sm">
                        {formatPriceNumber(calc.retailBasePrice)} {currentBaseCurrency.symbol}
                      </span>
                    </div>
                  </div>

                  {/* Exchange Rate Badge */}
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#111115] border border-white/10 text-xs text-[#D4D7DE] mb-4 font-mono">
                    <span className="text-[#8A8F99]">
                      {isAr ? 'سعر الصرف المعتمد:' : 'Active FX Rate:'}
                    </span>
                    <span className="text-white font-bold">
                      1 USD = {formatPriceNumber(calc.fxRate, calc.localDecimals)}{' '}
                      {calc.country.currencyCode}
                    </span>
                  </div>
                </div>

                {/* Card CTA Link to Country Page */}
                <button
                  onClick={() => onNavigateToGold?.(calc.country.slug)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-xs font-bold text-[#D4D7DE] hover:text-white border border-white/15 hover:border-[#C9A24B]/45 transition cursor-pointer"
                >
                  <span>
                    {isAr
                      ? `فتح صفحة أسعار ${calc.country.nameAr} بالتفصيل`
                      : `View ${calc.country.nameEn} Gold Page`}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <InContentNativeAd
        slotKey="page:compare-gold:slot-1"
        placement="content-slot-1"
        variant="native-card"
        nativeVariant="native"
        priority={8}
      />

      {/* ==================================================================== */}
      {/* 6. Comprehensive Comparison Table */}
      {/* ==================================================================== */}
      <div className="p-4 sm:p-6 rounded-3xl bg-[#0B0B0F] border border-white/10 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Scale className="w-5 h-5 text-[#D4D7DE]" />
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">
                {isAr ? 'جدول المقارنة الشامل والأرقام التفصيلية' : 'Detailed Comparison Table'}
              </h2>
              <p className="text-xs text-[#B0B5BF] font-semibold">
                {taxDisclaimerText}
              </p>
            </div>
          </div>

          <span className="text-xs font-mono text-[#D4D7DE] font-bold px-3 py-1 rounded-xl bg-[#111115] border border-[#C9A24B]/30">
            {currentUnit.shortLabelAr}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[#8A8F99] font-bold">
                <th className="py-3 px-3 text-right">{isAr ? 'الدولة' : 'Country'}</th>
                <th className="py-3 px-3 text-right">{isAr ? 'سعر الصرف (USD)' : 'FX Rate (USD)'}</th>
                <th className="py-3 px-3 text-right">
                  {isAr ? 'السعر الفوري بالعملة المحلية' : 'Spot Local'}
                </th>
                <th className="py-3 px-3 text-right">
                  {isAr ? 'تقدير الصاغة بالعملة المحلية' : 'Retail Local (+Spread)'}
                </th>
                <th className="py-3 px-3 text-right">
                  {isAr
                    ? `المحوّل الموحد (${currentBaseCurrency.code})`
                    : `Normalized (${currentBaseCurrency.code})`}
                </th>
                <th className="py-3 px-3 text-right">
                  {isAr ? 'الفارق عن الأدنى' : 'Spread vs Lowest'}
                </th>
                <th className="py-3 px-3 text-center">{isAr ? 'الإجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {countryCalculations.map((calc) => {
                const isLowest = calc.retailBasePrice === minBasePrice;
                const diffPct =
                  minBasePrice > 0
                    ? ((calc.retailBasePrice - minBasePrice) / minBasePrice) * 100
                    : 0;

                return (
                  <tr
                    key={calc.country.slug}
                    className="hover:bg-[#111115] transition duration-150"
                  >
                    {/* Country Column */}
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{calc.country.flag}</span>
                        <div>
                          <div className="font-bold text-white">
                            {isAr ? calc.country.nameAr : calc.country.nameEn}
                          </div>
                          <div className="text-[11px] text-[#8A8F99] font-mono">
                            {calc.country.currencyCode} ({calc.country.symbolNative})
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* FX Rate */}
                    <td className="py-3.5 px-3 font-mono text-[#D4D7DE]">
                      1 USD = {formatPriceNumber(calc.fxRate, calc.localDecimals)}{' '}
                      {calc.country.currencyCode}
                    </td>

                    {/* Spot Local */}
                    <td className="py-3.5 px-3 font-mono font-medium text-[#D4D7DE]">
                      {formatPriceNumber(calc.spotLocalPrice, calc.localDecimals)}{' '}
                      <span className="text-[#8A8F99] text-[11px]">
                        {calc.country.symbolNative}
                      </span>
                    </td>

                    {/* Retail Local (+Spread) */}
                    <td className="py-3.5 px-3 font-mono font-bold text-white">
                      {formatPriceNumber(calc.retailLocalPrice, calc.localDecimals)}{' '}
                      <span className="text-[#B0B5BF] text-[11px]">
                        {calc.country.symbolNative}
                      </span>
                      <span className="block text-[10px] text-[#8A8F99]">
                        (+{activeSpreadPct.toFixed(1)}%)
                      </span>
                    </td>

                    {/* Normalized Base Currency */}
                    <td className="py-3.5 px-3 font-mono font-black text-white">
                      {formatPriceNumber(calc.retailBasePrice)}{' '}
                      <span className="text-[#B0B5BF] text-[11px]">
                        {currentBaseCurrency.symbol}
                      </span>
                    </td>

                    {/* Spread vs Lowest */}
                    <td className="py-3.5 px-3 font-mono">
                      {isLowest ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#17171D] text-[#D4D7DE] border border-[#C9A24B]/35 font-bold text-[10px]">
                          {isAr ? 'الأدنى (0.0%)' : 'Lowest (0.0%)'}
                        </span>
                      ) : (
                        <span className="text-[#B0B5BF] font-bold">+{diffPct.toFixed(2)}%</span>
                      )}
                    </td>

                    {/* Action Link */}
                    <td className="py-3.5 px-3 text-center">
                      <button
                        onClick={() => onNavigateToGold?.(calc.country.slug)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] hover:text-white border border-white/10 hover:border-[#C9A24B]/40 text-[11px] font-bold transition cursor-pointer"
                      >
                        <span>{isAr ? 'التفاصيل' : 'Details'}</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <InContentNativeAd
        slotKey="page:compare-gold:slot-2"
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />

      {/* ==================================================================== */}
      {/* 7. Honest Transparent Methodology Notice Box */}
      {/* ==================================================================== */}
      <div className="p-5 sm:p-7 rounded-3xl bg-gradient-to-br from-[#0B0B0F] to-[#050506] border border-[#C9A24B]/30 shadow-2xl space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-2xl bg-[#111115] border border-[#C9A24B]/30 text-[#D4D7DE] shrink-0">
            <ShieldCheck className="w-6 h-6 text-[#D4D7DE]" />
          </div>

          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-black text-white">
              {isAr
                ? 'منهجية التسعير والشفافية التامة: الفرق بين سعر البورصة وأسعار الصاغة'
                : 'Pricing Methodology & Full Transparency Notice'}
            </h3>
            <p className="text-xs text-[#B0B5BF] font-medium">
              {isAr
                ? 'لماذا قد يختلف السعر الموضح في حاسبة المقارنة عن فاتورة شرائك من محل الصاغة؟'
                : 'Why spot converted prices differ from local retail invoices?'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs leading-relaxed text-[#D4D7DE] pt-2">
          {/* Pillar 1: Pure Spot Conversion */}
          <div className="p-3.5 rounded-2xl bg-[#111115] border border-white/10 space-y-2">
            <div className="flex items-center gap-2 text-white font-bold">
              <Globe className="w-4 h-4 text-[#D4D7DE]" />
              <span>{isAr ? '1. السعر الفوري العالمي (Spot FX)' : '1. Global Spot FX'}</span>
            </div>
            <p className="text-[#8A8F99] text-[11px]">
              {isAr
                ? 'يُحسب السعر النظري الخام مباشرة بناءً على أونصة الذهب في بورصات نيويورك ولندن (XAU/USD) مضروباً في سعر صرف العملة البنكي المباشر. هذا السعر يمثل القيمة الجوهرية للذهب الخالص دون أي زيادات تجارية.'
                : 'Raw spot prices represent pure international gold bullion value multiplied by official forex rates without commercial markups.'}
            </p>
          </div>

          {/* Pillar 2: Retail Craftsmanship & Spread */}
          <div className="p-3.5 rounded-2xl bg-[#111115] border border-white/10 space-y-2">
            <div className="flex items-center gap-2 text-white font-bold">
              <Coins className="w-4 h-4 text-[#D4D7DE]" />
              <span>
                {isAr ? '2. المصنعية والدمغة (Making Charges)' : '2. Making Charges & Spread'}
              </span>
            </div>
            <p className="text-[#8A8F99] text-[11px]">
              {isAr
                ? 'تضيف محلات الصاغة وتجار التجزئة تكاليف التصنيع، الدمغات الرسمية، وهامش ربح البيع والشراء. السبائك الكبيرة تكون مصنعيتها منخفضة (0.5% - 1.5%) بينما المشغولات والمجوهرات قد تصل مصنعيتها إلى 3% - 8%.'
                : 'Retail jewelers add craftsmanship, official hallmarking, and dealer spreads. Bullion bars have low spreads, whereas intricate jewelry carries higher maker fees.'}
            </p>
          </div>

          {/* Pillar 3: Taxes, Tariffs & Currency Spreads */}
          <div className="p-3.5 rounded-2xl bg-[#111115] border border-white/10 space-y-2">
            <div className="flex items-center gap-2 text-white font-bold">
              <Scale className="w-4 h-4 text-[#D4D7DE]" />
              <span>
                {isAr ? '3. الضرائب والجمارك المحلية' : '3. Local Taxes & Custom Duties'}
              </span>
            </div>
            <p className="text-[#8A8F99] text-[11px]">
              {isAr
                ? 'تختلف السياسات الضريبية بين الدول؛ فبينما تعفى السبائك الاستثمارية ذات النقاء 99.5%+ من ضريبة القيمة المضافة في دول الخليج، تخضع المشغولات لضريبة 5% أو رسوم جمركية في دول أخرى، مما يخلق فروقاً جغرافية حقيقية.'
                : 'Tax policies vary globally: investment-grade bullion is often VAT-exempt in GCC, while jewelry may be subject to VAT or import duties elsewhere.'}
            </p>
          </div>
        </div>

        {/* Action Link Footer within Notice Box */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-white/10 text-xs">
          <div className="flex items-center gap-2 text-[#8A8F99]">
            <HelpCircle className="w-4 h-4 text-[#D4D7DE]" />
            <span>
              {isAr
                ? 'نوصي دائماً باستخدام سلايدر "هامش الصاغة" بالأعلى لتقدير السعر النهائي المطابق لسوق بلدك.'
                : 'Use the spread band selector above to estimate your local market invoice accurately.'}
            </span>
          </div>

          {onNavigateBullion && (
            <button
              onClick={onNavigateBullion}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] hover:text-white font-bold transition cursor-pointer border border-[#C9A24B]/40"
            >
              <Coins className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>
                {isAr ? 'استعراض سبائك الاستثمار ذات المصنعية المنخفضة' : 'Explore Low-Spread Bullion'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
