import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpLeft,
  ArrowUpRight,
  Calculator,
  Check,
  ChevronDown,
  Coins,
  Download,
  Globe,
  Scale,
  Search,
  Send,
  Share2,
  X,
} from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { useMarketData } from '../../providers/MarketDataProvider';
import {
  TROY_OUNCE_GRAMS,
  getCountryBySlug,
  getOrderedCountries,
  normalizeCountrySearchText,
  type CountryInfo,
} from '../../data/countriesData';
import { EgyptFairPriceGapCard } from './EgyptFairPriceGapCard';
import { CountryFlag } from '../common/CountryFlag';
import { buildLocalizedPath } from '../../utils/localeUrl';
import {
  buildWhatsAppGoldShareText,
  generateCountryGoldShareCard,
  type DailyGoldCardInput,
} from '../../utils/dailyGoldCardExporter';

export interface DynamicCountryGoldBoardProps {
  selectedCountry: string;
  onSelectCountry: (slug: string) => void;
  onNavigateToGold: (slug: string) => void;
  onNavigateAllCountries: () => void;
  onNavigateCompare: () => void;
}

const GRAM_WEIGHTS = [
  { grams: 1, labelAr: '1 جم', labelEn: '1g' },
  { grams: 2, labelAr: '2 جم', labelEn: '2g' },
  { grams: 5, labelAr: '5 جم', labelEn: '5g' },
  { grams: 10, labelAr: '10 جم', labelEn: '10g' },
  { grams: 20, labelAr: '20 جم', labelEn: '20g' },
  { grams: 50, labelAr: '50 جم', labelEn: '50g' },
  { grams: 100, labelAr: '100 جم', labelEn: '100g' },
  { grams: 1000, labelAr: '1 كيلو', labelEn: '1kg' },
];

function fmt(val: number, decimals = 2): string {
  if (!Number.isFinite(val) || val <= 0) return '—';
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export const DynamicCountryGoldBoard: React.FC<DynamicCountryGoldBoardProps> = ({
  selectedCountry,
  onSelectCountry,
  onNavigateToGold,
  onNavigateAllCountries,
  onNavigateCompare,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const { assets, liveMarketAssets, egyptGoldPrices, egyptLocalSnapshot, getExchangeRate } = useMarketData();

  const [pickerOpen, setPickerOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [regionFilter, setRegionFilter] = useState<'all' | 'arab' | 'europe' | 'asia' | 'americas' | 'other'>('all');
  const [weightKarat, setWeightKarat] = useState<24 | 22 | 21 | 18>(selectedCountry === 'egypt' ? 21 : 24);
  const [customGrams, setCustomGrams] = useState<string>('1');
  const [shareOpen, setShareOpen] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareCard, setShareCard] = useState<{ blob: Blob; dataUrl: string; fileName: string } | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setWeightKarat(selectedCountry === 'egypt' ? 21 : 24);
  }, [selectedCountry]);

  useEffect(() => {
    if (!pickerOpen) {
      setCountrySearch('');
    }
  }, [pickerOpen]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const egyptSnapshot = egyptLocalSnapshot;

  const countryInfo: CountryInfo = useMemo(
    () => getCountryBySlug(selectedCountry) || getCountryBySlug('egypt')!,
    [selectedCountry]
  );

  const isEgypt = countryInfo.slug === 'egypt';

  const xauAsset = liveMarketAssets.find((a) => a.symbol === 'XAU/USD') || assets['XAU/USD'];
  const xauUsd = xauAsset?.price || 0;
  const usdGram24 = xauUsd > 0 ? xauUsd / TROY_OUNCE_GRAMS : 0;

  const fxRate = getExchangeRate(countryInfo.currencyCode, countryInfo.defaultExchangeRate);
  const decimals = isEgypt ? 0 : (countryInfo.currencyDecimals ?? 2);
  const currSymbol = isAr ? countryInfo.symbolNative || countryInfo.currencyCode : countryInfo.currencyCode;

  const karatQuotes = useMemo(() => {
    if (isEgypt) {
      const findEg = (k: string) => egyptGoldPrices.find((p) => String(p.karat).includes(k));
      const isDynamic =
        !egyptSnapshot ||
        egyptSnapshot.sourceId === 'dynamic_sagha_delta' ||
        egyptSnapshot.sourceId === 'global_reference' ||
        egyptSnapshot.mode === 'global_calculated';
      const base24 = isDynamic
        ? findEg('24')?.sellPrice || egyptSnapshot?.karats?.k24?.sell || usdGram24 * fxRate
        : egyptSnapshot?.karats?.k24?.sell || findEg('24')?.sellPrice || usdGram24 * fxRate;
      const base24Buy = isDynamic
        ? findEg('24')?.buyPrice || egyptSnapshot?.karats?.k24?.buy || base24 * 0.992
        : egyptSnapshot?.karats?.k24?.buy || findEg('24')?.buyPrice || base24 * 0.992;

      const k22Sell = isDynamic
        ? findEg('22')?.sellPrice || egyptSnapshot?.karats?.k22?.sell || base24 * (22 / 24)
        : egyptSnapshot?.karats?.k22?.sell || findEg('22')?.sellPrice || base24 * (22 / 24);
      const k22Buy = isDynamic
        ? findEg('22')?.buyPrice || egyptSnapshot?.karats?.k22?.buy || k22Sell * 0.992
        : egyptSnapshot?.karats?.k22?.buy || findEg('22')?.buyPrice || k22Sell * 0.992;

      const k21Sell = isDynamic
        ? findEg('21')?.sellPrice || egyptSnapshot?.karats?.k21?.sell || base24 * (21 / 24)
        : egyptSnapshot?.karats?.k21?.sell || findEg('21')?.sellPrice || base24 * (21 / 24);
      const k21Buy = isDynamic
        ? findEg('21')?.buyPrice || egyptSnapshot?.karats?.k21?.buy || k21Sell * 0.992
        : egyptSnapshot?.karats?.k21?.buy || findEg('21')?.buyPrice || k21Sell * 0.992;

      const k18Sell = isDynamic
        ? findEg('18')?.sellPrice || egyptSnapshot?.karats?.k18?.sell || base24 * (18 / 24)
        : egyptSnapshot?.karats?.k18?.sell || findEg('18')?.sellPrice || base24 * (18 / 24);
      const k18Buy = isDynamic
        ? findEg('18')?.buyPrice || egyptSnapshot?.karats?.k18?.buy || k18Sell * 0.992
        : egyptSnapshot?.karats?.k18?.buy || findEg('18')?.buyPrice || k18Sell * 0.992;

      const k14Sell = isDynamic
        ? findEg('14')?.sellPrice || egyptSnapshot?.karats?.k14?.sell || base24 * (14 / 24)
        : egyptSnapshot?.karats?.k14?.sell || findEg('14')?.sellPrice || base24 * (14 / 24);
      const k14Buy = isDynamic
        ? findEg('14')?.buyPrice || egyptSnapshot?.karats?.k14?.buy || k14Sell * 0.992
        : egyptSnapshot?.karats?.k14?.buy || findEg('14')?.buyPrice || k14Sell * 0.992;

      const poundSell = isDynamic ? k21Sell * 8 : egyptSnapshot?.karats?.goldPound?.sell || k21Sell * 8;
      const poundBuy = isDynamic ? k21Buy * 8 : egyptSnapshot?.karats?.goldPound?.buy || k21Buy * 8;

      return {
        k24: { sell: base24, buy: base24Buy },
        k22: { sell: k22Sell, buy: k22Buy },
        k21: { sell: k21Sell, buy: k21Buy },
        k18: { sell: k18Sell, buy: k18Buy },
        k14: { sell: k14Sell, buy: k14Buy },
        pound: { sell: poundSell, buy: poundBuy },
        ounce: base24 * TROY_OUNCE_GRAMS,
      };
    }

    const base24 = usdGram24 * fxRate;
    const k22 = base24 * (22 / 24);
    const k21 = base24 * (21 / 24);
    const k18 = base24 * (18 / 24);
    const k14 = base24 * (14 / 24);
    return {
      k24: { sell: base24, buy: base24 * 0.995 },
      k22: { sell: k22, buy: k22 * 0.995 },
      k21: { sell: k21, buy: k21 * 0.995 },
      k18: { sell: k18, buy: k18 * 0.995 },
      k14: { sell: k14, buy: k14 * 0.995 },
      pound: { sell: k21 * 8, buy: k21 * 8 * 0.995 },
      ounce: base24 * TROY_OUNCE_GRAMS,
    };
  }, [isEgypt, egyptSnapshot, egyptGoldPrices, usdGram24, fxRate]);

  const featuredKarat: 24 | 21 = isEgypt ? 21 : 24;

  // 6 Square Karat Cards (2 neat rows of 3 on Mobile, 1 row of 6 on Desktop!)
  const squareKarats = [
    {
      id: '24',
      karatNum: 24 as const,
      labelAr: 'عيار 24',
      labelEn: '24K',
      sell: karatQuotes.k24.sell,
      buy: karatQuotes.k24.buy,
      usd: usdGram24,
      featured: featuredKarat === 24,
    },
    {
      id: '22',
      karatNum: 22 as const,
      labelAr: 'عيار 22',
      labelEn: '22K',
      sell: karatQuotes.k22.sell,
      buy: karatQuotes.k22.buy,
      usd: usdGram24 * (22 / 24),
      featured: false,
    },
    {
      id: '21',
      karatNum: 21 as const,
      labelAr: 'عيار 21',
      labelEn: '21K',
      sell: karatQuotes.k21.sell,
      buy: karatQuotes.k21.buy,
      usd: usdGram24 * (21 / 24),
      featured: featuredKarat === 21,
    },
    {
      id: '18',
      karatNum: 18 as const,
      labelAr: 'عيار 18',
      labelEn: '18K',
      sell: karatQuotes.k18.sell,
      buy: karatQuotes.k18.buy,
      usd: usdGram24 * (18 / 24),
      featured: false,
    },
    {
      id: '14',
      karatNum: null,
      labelAr: 'عيار 14',
      labelEn: '14K',
      sell: karatQuotes.k14.sell,
      buy: karatQuotes.k14.buy,
      usd: usdGram24 * (14 / 24),
      featured: false,
    },
    {
      id: 'pound',
      karatNum: null,
      labelAr: 'الجنيه الذهب',
      labelEn: 'Gold Pound',
      sell: karatQuotes.pound.sell,
      buy: karatQuotes.pound.buy,
      usd: usdGram24 * (21 / 24) * 8,
      featured: false,
    },
  ];

  const activeWeightUnitPrice =
    weightKarat === 24
      ? karatQuotes.k24.sell
      : weightKarat === 22
        ? karatQuotes.k22.sell
        : weightKarat === 21
          ? karatQuotes.k21.sell
          : karatQuotes.k18.sell;

  const activeWeightUsdPrice = usdGram24 * (weightKarat / 24);
  const parsedCustomGrams = Math.max(0, Number.parseFloat(customGrams.replace(',', '.')) || 0);
  const customTotalLocal = parsedCustomGrams * activeWeightUnitPrice;

  const allOrderedCountries = useMemo(() => getOrderedCountries(), []);

  const regionCounts = useMemo(
    () => ({
      all: allOrderedCountries.length,
      arab: allOrderedCountries.filter((c) => c.region === 'arab').length,
      europe: allOrderedCountries.filter((c) => c.region === 'europe').length,
      asia: allOrderedCountries.filter((c) => c.region === 'asia').length,
      americas: allOrderedCountries.filter(
        (c) => c.region === 'north-america' || c.region === 'south-america'
      ).length,
      other: allOrderedCountries.filter(
        (c) => c.region === 'africa' || c.region === 'oceania' || c.region === 'rest-of-world'
      ).length,
    }),
    [allOrderedCountries]
  );

  const visibleCountries = useMemo(() => {
    const q = normalizeCountrySearchText(countrySearch);
    if (q) {
      return allOrderedCountries.filter((c) =>
        [c.nameAr, c.nameEn, c.currencyCode, c.currencyNameAr, c.currencyNameEn, c.slug].some((h) =>
          normalizeCountrySearchText(h).includes(q)
        )
      );
    }
    if (regionFilter === 'all') return allOrderedCountries;
    if (regionFilter === 'arab') return allOrderedCountries.filter((c) => c.region === 'arab');
    if (regionFilter === 'europe') return allOrderedCountries.filter((c) => c.region === 'europe');
    if (regionFilter === 'asia') return allOrderedCountries.filter((c) => c.region === 'asia');
    if (regionFilter === 'americas') {
      return allOrderedCountries.filter(
        (c) => c.region === 'north-america' || c.region === 'south-america'
      );
    }
    return allOrderedCountries.filter(
      (c) => c.region === 'africa' || c.region === 'oceania' || c.region === 'rest-of-world'
    );
  }, [allOrderedCountries, countrySearch, regionFilter]);

  const shareCardInput: DailyGoldCardInput = useMemo(() => {
    const gapEgp =
      isEgypt && karatQuotes.k21.sell > 0 && usdGram24 > 0 && fxRate > 0
        ? karatQuotes.k21.sell - usdGram24 * fxRate * (21 / 24)
        : null;
    return {
      countryName: isAr ? countryInfo.nameAr : countryInfo.nameEn,
      currencySymbol: currSymbol,
      currencyCode: countryInfo.currencyCode,
      decimals,
      xauUsd,
      xauPct: xauAsset?.changePercent ?? 0,
      k24: karatQuotes.k24.sell,
      k22: karatQuotes.k22.sell,
      k21: karatQuotes.k21.sell,
      k18: karatQuotes.k18.sell,
      pound: karatQuotes.pound.sell,
      fairGapEgp: gapEgp,
      isAr,
    };
  }, [isAr, countryInfo, currSymbol, decimals, xauUsd, xauAsset, karatQuotes, isEgypt, usdGram24, fxRate]);

  useEffect(() => {
    setShareCard(null);
    setShareFeedback(null);
  }, [selectedCountry]);

  const handleToggleShare = async () => {
    if (shareOpen) {
      setShareOpen(false);
      return;
    }
    setPickerOpen(false);
    setShareOpen(true);
    setShareFeedback(null);
    setShareBusy(true);
    try {
      const rendered = await generateCountryGoldShareCard(shareCardInput);
      setShareCard(rendered);
    } catch {
      setShareCard(null);
    } finally {
      setShareBusy(false);
    }
  };

  const handleShareOrDownloadPng = async () => {
    setShareBusy(true);
    setShareFeedback(null);
    try {
      const rendered = shareCard || (await generateCountryGoldShareCard(shareCardInput));
      if (!shareCard) setShareCard(rendered);
      const file = new File([rendered.blob], rendered.fileName, { type: 'image/png' });
      const nav = typeof navigator !== 'undefined' ? (navigator as any) : null;
      if (nav?.canShare?.({ files: [file] })) {
        await nav.share({
          files: [file],
          title: isAr ? `أسعار الذهب في ${shareCardInput.countryName}` : `${shareCardInput.countryName} Gold Prices`,
          text: buildWhatsAppGoldShareText(shareCardInput),
        });
        setShareFeedback(isAr ? 'تمت المشاركة بنجاح ✓' : 'Shared successfully ✓');
        return;
      }
      const link = document.createElement('a');
      link.href = rendered.dataUrl;
      link.download = rendered.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setShareFeedback(isAr ? 'تم تحميل البطاقة بنجاح ✓' : 'Card PNG downloaded ✓');
    } catch {
      setShareFeedback(isAr ? 'تعذر التحميل حالياً' : 'Download interrupted');
    } finally {
      setShareBusy(false);
    }
  };

  const shareMessageText = useMemo(
    () => buildWhatsAppGoldShareText(shareCardInput),
    [shareCardInput]
  );

  const DirArrow = isAr ? ArrowUpLeft : ArrowUpRight;

  return (
    <section
      id="country-gold-board"
      aria-label={isAr ? 'مربعات العيارات واختيار الدولة' : 'Country Karat Squares & Selector'}
      className="space-y-3.5 sm:space-y-4 min-w-0 max-w-full scroll-mt-24"
    >
      <div className="gpl-crystal-slab !rounded-[1.45rem] p-3 sm:p-5 space-y-3.5 min-w-0 max-w-full">
        {/* TOP BAR: CLICKABLE COUNTRY FLAG BUTTON (Tap Flag -> Pick ANY of 66 Countries!) */}
        <div ref={pickerRef} className="relative flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#D5CFC2]/50 dark:border-white/10 min-w-0">
          <div className="flex items-center gap-2 min-w-0 max-w-full flex-wrap">
            {/* Clickable Country Flag Button */}
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              aria-expanded={pickerOpen}
              className="gpl-gold3d-btn inline-flex items-center gap-2 px-3 py-2 rounded-full text-xs sm:text-sm cursor-pointer shrink-0"
            >
              <CountryFlag
                flag={countryInfo.flag}
                alt={isAr ? countryInfo.nameAr : countryInfo.nameEn}
                className="w-5 h-3.5"
              />
              <span>{isAr ? countryInfo.nameAr : countryInfo.nameEn}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${pickerOpen ? 'rotate-180' : ''}`} />
            </button>

            <div className="min-w-0">
              <h2 className="text-xs sm:text-base font-black text-[#141416] dark:text-[#FFFDF7] truncate">
                {isAr ? `أسعار الذهب في ${countryInfo.nameAr}` : `${countryInfo.nameEn} Gold Prices`}
              </h2>
              <p className="text-[10px] sm:text-[11px] font-bold text-[#6E6A62] truncate">
                {isAr ? `اضغط لاختيار أي دولة (${allOrderedCountries.length} دولة حول العالم)` : `Tap to pick any country (${allOrderedCountries.length} worldwide)`}
              </p>
            </div>
          </div>

          {/* Quick Flag Shortcuts on larger screens + Share Card + Full Page link */}
          <div className="flex flex-wrap items-center gap-1.5 max-w-full">
            <div className="hidden md:flex items-center gap-1.5">
              {[
                { slug: 'egypt', iso2: 'eg', ar: 'مصر', en: 'Egypt' },
                { slug: 'saudi-arabia', iso2: 'sa', ar: 'السعودية', en: 'KSA' },
                { slug: 'uae', iso2: 'ae', ar: 'الإمارات', en: 'UAE' },
                { slug: 'usa', iso2: 'us', ar: 'أمريكا', en: 'USA' },
              ].map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => {
                    onSelectCountry(c.slug);
                    setPickerOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-extrabold transition cursor-pointer ${
                    selectedCountry === c.slug
                      ? 'gpl-gold3d-pill'
                      : 'gpl-crystal-pill text-[#33312E] dark:text-[#DDD2BA]'
                  }`}
                >
                  <CountryFlag iso2={c.iso2} alt={isAr ? c.ar : c.en} className="w-4 h-3" />
                  <span>{isAr ? c.ar : c.en}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void handleToggleShare()}
              aria-expanded={shareOpen}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[10.5px] sm:text-[11px] font-black transition cursor-pointer ${
                shareOpen
                  ? 'gpl-gold3d-pill'
                  : 'gpl-crystal-pill text-[#18181B] dark:text-[#FFFDF7]'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'مشاركة بطاقة السعر' : 'Share Card'}</span>
            </button>

            <a
              href={buildLocalizedPath(`/gold-prices/${countryInfo.slug}`, language)}
              onClick={(e) => {
                e.preventDefault();
                onNavigateToGold(countryInfo.slug);
              }}
              className="gpl-crystal-pill inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[10.5px] sm:text-[11px] font-black text-[#7B5610] dark:text-[#F3DC96] no-underline cursor-pointer"
            >
              <span>{isAr ? 'التفاصيل' : 'Details'}</span>
              <DirArrow className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* VIRAL SHARE GOLD PRICE CARD MODAL (Portaled above MobileBottomNav & backdrop stacking contexts) */}
          {shareOpen &&
            typeof document !== 'undefined' &&
            createPortal(
              <div
                onClick={() => setShareOpen(false)}
                className="fixed inset-0 z-[80] bg-[#050506]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
              >
                <div
                  dir={isAr ? 'rtl' : 'ltr'}
                  onClick={(e) => e.stopPropagation()}
                  className="gpl-crystal-slab !rounded-3xl max-w-md w-full p-4 sm:p-5 space-y-3.5 shadow-2xl my-auto max-h-[88vh] overflow-y-auto animate-fadeIn"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-black text-[#141416] dark:text-[#FFFDF7]">
                      {isAr
                        ? `بطاقة أسعار الذهب اليوم في ${countryInfo.nameAr} جاهزة للمشاركة`
                        : `${countryInfo.nameEn} Daily Gold Card Ready to Share`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShareOpen(false)}
                      aria-label={isAr ? 'إغلاق' : 'Close'}
                      className="p-1.5 rounded-full bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 text-[#141416] dark:text-[#FFFDF7] cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-3.5">
                    {shareCard ? (
                      <img
                        src={shareCard.dataUrl}
                        alt={isAr ? `بطاقة أسعار الذهب في ${countryInfo.nameAr}` : `${countryInfo.nameEn} Gold Card`}
                        className="w-40 h-40 rounded-2xl object-cover border border-black/15 dark:border-white/15 shadow-lg shrink-0"
                      />
                    ) : (
                      <div className="w-40 h-40 rounded-2xl bg-black/10 dark:bg-white/10 flex items-center justify-center text-xs font-bold shrink-0">
                        {shareBusy ? (isAr ? 'جاري التجهيز...' : 'Generating...') : '1080×1080 PNG'}
                      </div>
                    )}

                    <div className="flex-1 min-w-0 space-y-2.5 w-full">
                      <p className="text-[11px] font-bold text-[#524F4A] dark:text-[#D4D4D8]">
                        {isAr
                          ? 'شارك صورة الأسعار الفاخرة أو النص المنسق مباشرة على مجموعات الواتساب والتليجرام:'
                          : 'Share this luxury glass card PNG or formatted daily rates to WhatsApp & Telegram:'}
                      </p>

                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(shareMessageText)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black no-underline transition cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{isAr ? 'مشاركة واتساب' : 'WhatsApp'}</span>
                        </a>

                        <a
                          href={`https://t.me/share/url?url=${encodeURIComponent(
                            typeof window !== 'undefined' ? window.location.href : 'https://goldpulselive.com'
                          )}&text=${encodeURIComponent(shareMessageText)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-sky-600 hover:bg-sky-700 text-white text-xs font-black no-underline transition cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>{isAr ? 'تليجرام' : 'Telegram'}</span>
                        </a>

                        <button
                          type="button"
                          disabled={shareBusy}
                          onClick={() => void handleShareOrDownloadPng()}
                          className="gpl-gold3d-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs cursor-pointer disabled:opacity-60"
                        >
                          {shareFeedback ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
                          <span>{isAr ? 'حفظ / مشاركة الصورة PNG' : 'Download / Share PNG'}</span>
                        </button>
                      </div>

                      {shareFeedback && (
                        <div className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                          {shareFeedback}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>,
              document.body
            )}

          {/* POPOVER CRYSTAL COUNTRY FLAG PICKER (All 66 World Countries + Search + Region Tabs!) */}
          {pickerOpen && (
            <div className="absolute top-full inset-x-0 mt-2 z-30 gpl-crystal-slab !bg-white/95 dark:!bg-[#191610]/95 p-3 sm:p-4 shadow-2xl space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[#D5CFC2]/50 dark:border-white/10">
                <span className="text-xs font-black text-[#141416] dark:text-[#FFFDF7]">
                  {isAr
                    ? `اختر الدولة (${allOrderedCountries.length} دولة حول العالم):`
                    : `Select Country (${allOrderedCountries.length} Worldwide):`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPickerOpen(false);
                    onNavigateAllCountries();
                  }}
                  className="text-[11px] font-extrabold text-[#18181B] dark:text-[#E4E4E7] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{isAr ? 'صفحة كل الدول' : 'Full Global Table'}</span>
                </button>
              </div>

              {/* Search Input */}
              <div className="relative flex items-center">
                <Search
                  className={`w-3.5 h-3.5 text-[#6E6A62] absolute pointer-events-none ${
                    isAr ? 'right-3' : 'left-3'
                  }`}
                />
                <input
                  type="text"
                  value={countrySearch}
                  onChange={(e) => setCountrySearch(e.target.value)}
                  placeholder={
                    isAr
                      ? 'ابحث عن أي دولة أو عملة (مثال: أمريكا، تركيا، ألمانيا، الهند، EUR، TRY)...'
                      : 'Search country or currency (USA, UK, Turkey, Germany, EUR...)'
                  }
                  className={`w-full rounded-xl bg-white/90 dark:bg-white/[0.06] border border-[#D5CFC2]/75 dark:border-white/15 focus:border-[#18181B] dark:focus:border-white/40 outline-none py-1.5 text-xs font-bold text-[#141416] dark:text-[#FFFDF7] placeholder:text-[#7A756D] ${
                    isAr ? 'pr-8 pl-8' : 'pl-8 pr-8'
                  }`}
                />
                {countrySearch && (
                  <button
                    type="button"
                    onClick={() => setCountrySearch('')}
                    aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                    className={`absolute text-[#6E6A62] hover:text-[#141416] dark:hover:text-white p-0.5 cursor-pointer ${
                      isAr ? 'left-2.5' : 'right-2.5'
                    }`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Continent / Region Tabs */}
              {!countrySearch.trim() && (
                <div className="flex flex-wrap items-center gap-1">
                  {([
                    { id: 'all', ar: `الكل (${regionCounts.all})`, en: `All (${regionCounts.all})` },
                    { id: 'arab', ar: `العربية (${regionCounts.arab})`, en: `Arab (${regionCounts.arab})` },
                    { id: 'europe', ar: `أوروبا (${regionCounts.europe})`, en: `Europe (${regionCounts.europe})` },
                    { id: 'asia', ar: `آسيا (${regionCounts.asia})`, en: `Asia (${regionCounts.asia})` },
                    { id: 'americas', ar: `الأمريكتان (${regionCounts.americas})`, en: `Americas (${regionCounts.americas})` },
                    { id: 'other', ar: `أفريقيا وأوقيانوسيا (${regionCounts.other})`, en: `Africa & Oceania (${regionCounts.other})` },
                  ] as const).map((tab) => {
                    const isTabActive = regionFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setRegionFilter(tab.id)}
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-extrabold transition cursor-pointer ${
                          isTabActive
                            ? 'gpl-gold3d-pill'
                            : 'gpl-crystal-pill text-[#33312E] dark:text-[#DDD2BA]'
                        }`}
                      >
                        {isAr ? tab.ar : tab.en}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Countries Grid */}
              {visibleCountries.length === 0 ? (
                <div className="py-6 text-center text-xs font-bold text-[#6E6A62]">
                  {isAr ? 'لا توجد دولة مطابقة لبحثك' : 'No matching country found'}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5 max-h-72 overflow-y-auto p-1">
                  {visibleCountries.map((c) => {
                    const active = selectedCountry === c.slug;
                    return (
                      <button
                        key={c.slug}
                        type="button"
                        onClick={() => {
                          onSelectCountry(c.slug);
                          setPickerOpen(false);
                        }}
                        className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-extrabold text-start transition cursor-pointer min-w-0 ${
                          active
                            ? 'gpl-gold3d-pill'
                            : 'bg-white/75 dark:bg-white/[0.05] border border-[#D5CFC2]/50 hover:border-[#18181B]/45 text-[#18181B] dark:text-[#FFFDF7]'
                        }`}
                      >
                        <CountryFlag
                          flag={c.flag}
                          alt={isAr ? c.nameAr : c.nameEn}
                          className="w-5 h-3.5"
                        />
                        <span className="truncate flex-1">{isAr ? c.nameAr : c.nameEn}</span>
                        <span dir="ltr" className="text-[9.5px] font-bold opacity-70 shrink-0">
                          {c.currencyCode}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ===================================================================
            6 SQUARE KARAT CARDS GRID (2x3 on Mobile, 6x1 on Desktop) — ZERO OVERFLOW!
            =================================================================== */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-2.5">
          {squareKarats.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.karatNum) setWeightKarat(item.karatNum);
              }}
              className={`rounded-2xl p-2.5 sm:p-3 text-center flex flex-col items-center justify-between gap-1 transition cursor-pointer min-w-0 ${
                item.featured
                  ? 'gpl-crystal-gold-slab !rounded-2xl ring-1 ring-[#C99B35]/65'
                  : 'gpl-crystal-pill'
              }`}
            >
              <span
                className={`text-[11px] sm:text-xs font-black truncate max-w-full ${
                  item.featured ? 'text-[#7B5610] dark:text-[#F3DC96]' : 'text-[#2B2926] dark:text-[#FFFDF7]'
                }`}
              >
                {isAr ? item.labelAr : item.labelEn}
              </span>

              <div className="w-full min-w-0">
                <div
                  dir="ltr"
                  className="gp-num-primary text-[14px] sm:text-base font-black text-[#141416] dark:text-[#FFFDF7] leading-tight truncate"
                >
                  {fmt(item.sell, item.id === 'pound' ? 0 : decimals)}
                </div>
                <div className="text-[9.5px] font-extrabold text-[#8A6214]">{currSymbol}</div>
              </div>

              {isEgypt ? (
                <div className="w-full pt-1 border-t border-[#D5CFC2]/45 dark:border-white/10 text-[9.5px] font-bold text-[#64605A] truncate">
                  {isAr ? 'شراء:' : 'Buy:'}{' '}
                  <span dir="ltr" className="gp-num font-black text-[#18181B] dark:text-[#FFFDF7]">
                    {fmt(item.buy, 0)}
                  </span>
                </div>
              ) : (
                <div className="w-full pt-1 border-t border-[#D5CFC2]/45 dark:border-white/10 text-[9.5px] font-bold text-[#64605A] truncate" dir="ltr">
                  ${fmt(item.usd, item.id === 'pound' ? 0 : 1)}
                </div>
              )}
            </button>
          ))}
        </div>

        {/* ===================================================================
            GRAM WEIGHT MATRIX ("كل جرام ووزن يساوي كم الآن في [الدولة]")
            =================================================================== */}
        <div className="pt-2.5 border-t border-[#D5CFC2]/50 dark:border-white/10 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Coins className="w-3.5 h-3.5 text-[#9E731C] shrink-0" />
              <h3 className="text-[11.5px] sm:text-xs font-black text-[#141416] dark:text-[#FFFDF7] truncate">
                {isAr
                  ? `كم يساوي الجرام في ${countryInfo.nameAr} (عيار ${weightKarat})`
                  : `${countryInfo.nameEn} Gram Prices (${weightKarat}K)`}
              </h3>
            </div>

            <div className="flex items-center gap-1 flex-wrap">
              {([24, 22, 21, 18] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setWeightKarat(k)}
                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-black transition cursor-pointer ${
                    weightKarat === k
                      ? 'gpl-gold3d-pill'
                      : 'gpl-crystal-pill text-[#4A4742] dark:text-[#C8BC9F]'
                  }`}
                >
                  {isAr ? `عيار ${k}` : `${k}K`}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 sm:gap-2">
            {GRAM_WEIGHTS.map((w) => {
              const totalLocal = activeWeightUnitPrice * w.grams;
              return (
                <div
                  key={w.grams}
                  className={`rounded-xl p-2 text-center min-w-0 ${
                    w.grams === 1
                      ? 'gpl-crystal-pill !border-[#C99B35]/60'
                      : 'bg-white/65 dark:bg-white/[0.04] border border-white/90 dark:border-white/10'
                  }`}
                >
                  <div className="text-[10px] font-black text-[#7B5610] dark:text-[#F3DC96] truncate">
                    {isAr ? w.labelAr : w.labelEn}
                  </div>
                  <div
                    dir="ltr"
                    className="gp-num-primary text-[11.5px] sm:text-xs font-black text-[#141416] dark:text-[#FFFDF7] mt-0.5 truncate"
                  >
                    {fmt(totalLocal, w.grams >= 20 ? 0 : decimals)}
                  </div>
                  <div className="text-[9px] font-bold text-[#7A756D] truncate">{currSymbol}</div>
                </div>
              );
            })}
          </div>

          {/* Compact Inline Custom Gram Calculator */}
          <div className="gpl-crystal-pill rounded-2xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Calculator className="w-3.5 h-3.5 text-[#9E731C] shrink-0" />
              <label htmlFor="custom-grams-quick" className="text-[11px] font-extrabold text-[#18181B] dark:text-[#FFFDF7]">
                {isAr ? `احسب وزن عيار ${weightKarat}:` : `${weightKarat}K grams:`}
              </label>
              <input
                id="custom-grams-quick"
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={customGrams}
                onChange={(e) => setCustomGrams(e.target.value.replace(/[^0-9.]/g, ''))}
                className="gp-num w-16 px-2 py-0.5 rounded-lg bg-white/95 dark:bg-white/10 border border-[#C99B35]/50 text-center text-xs font-black text-[#141416] dark:text-[#FFFDF7] outline-none"
              />
              <span className="text-[11px] font-bold text-[#6E6A62]">{isAr ? 'جم' : 'g'}</span>
            </div>

            <div className="flex items-baseline gap-1">
              <span className="text-xs font-bold text-[#6E6A62]">=</span>
              <span dir="ltr" className="gp-num-primary text-base font-black text-[#141416] dark:text-[#FFFDF7]">
                {fmt(customTotalLocal, decimals)}
              </span>
              <span className="text-[11px] font-black gpl-gold3d-text">{currSymbol}</span>
              <span dir="ltr" className="gp-num text-[10px] font-bold text-[#7A756D] ms-1">
                (${fmt(parsedCustomGrams * activeWeightUsdPrice, 1)})
              </span>
            </div>
          </div>

          {/* Quick Compare Link */}
          <div className="flex items-center justify-between text-[10.5px] text-[#6E6A62] pt-0.5">
            <span>
              {isAr
                ? `الأونصة المحلية: ${fmt(karatQuotes.ounce, 0)} ${currSymbol} · 1$ = ${fmt(fxRate, 2)} ${currSymbol}`
                : `Local Ounce: ${fmt(karatQuotes.ounce, 0)} ${currSymbol}`}
            </span>
            <button
              type="button"
              onClick={onNavigateCompare}
              className="inline-flex items-center gap-1 font-extrabold text-[#7B5610] hover:underline cursor-pointer"
            >
              <Scale className="w-3 h-3" />
              <span>{isAr ? 'مقارنة الدول' : 'Compare'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* EGYPT SAGHA & LIVE FAIR PRICE GAP (ONLY WHEN EGYPT IS SELECTED!) */}
      {isEgypt && (
        <div id="egypt-price-gap" className="scroll-mt-24">
          <EgyptFairPriceGapCard onNavigateEgypt={() => onNavigateToGold('egypt')} />
        </div>
      )}
    </section>
  );
};

export default DynamicCountryGoldBoard;
