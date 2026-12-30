import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  Download,
  Globe,
  RotateCcw,
  Save,
  Scale,
  Search,
  Send,
  Share2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { useMarketData } from '../../providers/MarketDataProvider';
import { localGoldApi } from '../../services/localGoldApi';
import { authService } from '../../services/authService';
import {
  TROY_OUNCE_GRAMS,
  getCountryBySlug,
  getOrderedCountries,
  normalizeCountrySearchText,
  type CountryInfo,
} from '../../data/countriesData';
import { EgyptFairPriceGapCard } from './EgyptFairPriceGapCard';
import { CountryFlag } from '../common/CountryFlag';
import { MarketSparklineSvg } from './TradingViewWidgets';
import { buildLocalizedPath } from '../../utils/localeUrl';
import {
  buildWhatsAppGoldShareText,
  generateCountryGoldShareCard,
  type DailyGoldCardInput,
} from '../../utils/dailyGoldCardExporter';

export interface DynamicCountryGoldBoardProps {
  selectedCountry: string;
  onSelectCountry: (slug: string) => void;
  egyptPriceMode?: 'official' | 'sagha';
  onChangeEgyptPriceMode?: (mode: 'official' | 'sagha') => void;
  showBottomGapCard?: boolean;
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
  egyptPriceMode: controlledEgyptMode,
  onChangeEgyptPriceMode,
  showBottomGapCard = true,
  onNavigateToGold,
  onNavigateAllCountries,
  onNavigateCompare,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const { assets, liveMarketAssets, egyptGoldPrices, egyptLocalSnapshot, getExchangeRate } = useMarketData();

  const [internalEgyptMode, setInternalEgyptMode] = useState<'official' | 'sagha'>('official');
  const egyptMode = controlledEgyptMode ?? internalEgyptMode;
  const setEgyptMode = (next: 'official' | 'sagha') => {
    setInternalEgyptMode(next);
    onChangeEgyptPriceMode?.(next);
  };

  const [isAdmin, setIsAdmin] = useState<boolean>(
    () =>
      import.meta.env.VITE_STORE_CHANNEL !== 'appstore' &&
      authService.isLoggedIn() &&
      authService.isAdminUser()
  );
  const [saghaUsdInput, setSaghaUsdInput] = useState<string>('');
  const [saghaUserTouched, setSaghaUserTouched] = useState<boolean>(false);
  const [showVisitorCalc, setShowVisitorCalc] = useState<boolean>(false);
  const [savingSagha, setSavingSagha] = useState<boolean>(false);
  const [saghaSaveMsg, setSaghaSaveMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const syncAdmin = () =>
      setIsAdmin(
        import.meta.env.VITE_STORE_CHANNEL !== 'appstore' &&
          authService.isLoggedIn() &&
          authService.isAdminUser()
      );
    syncAdmin();
    return authService.subscribe(syncAdmin);
  }, []);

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

  const activeSpread21 = Math.max(
    0,
    Math.round(Number(egyptSnapshot?.dynamicSaghaSpread21Egp ?? egyptSnapshot?.gap?.dealerSpread21kEgp ?? 20))
  );

  // Server-persisted Admin Sagha Dollar (defaults to Bank USD when no custom Sagha dollar is set)
  const serverSaghaUsd = useMemo(() => {
    if (!egyptSnapshot) return fxRate;
    const explicitRate = egyptSnapshot.dynamicSaghaRateEgp;
    if (typeof explicitRate === 'number' && Number.isFinite(explicitRate) && explicitRate >= 10) {
      return explicitRate;
    }
    if (egyptSnapshot.sourceId === 'dynamic_sagha_delta') {
      const delta = Number(egyptSnapshot.dynamicSaghaDeltaEgp ?? egyptSnapshot.gap?.saghaDollarDeltaEgp ?? 0);
      if (Math.abs(delta) >= 0.01) return Math.max(10, fxRate + delta);
    }
    if (
      egyptSnapshot.mode !== 'global_calculated' &&
      egyptSnapshot.sourceId !== 'global_reference' &&
      typeof egyptSnapshot.gap?.saghaUsdEgp === 'number' &&
      egyptSnapshot.gap.saghaUsdEgp >= 10
    ) {
      return egyptSnapshot.gap.saghaUsdEgp;
    }
    return fxRate;
  }, [egyptSnapshot, fxRate]);

  // Keep inline Sagha Dollar input synced with server unless user/admin is actively typing
  useEffect(() => {
    if (!saghaUserTouched && serverSaghaUsd > 0) {
      setSaghaUsdInput(serverSaghaUsd.toFixed(2));
    }
  }, [serverSaghaUsd, saghaUserTouched]);

  const parsedInputSaghaUsd = Number.parseFloat(saghaUsdInput.replace(',', '.'));
  const hasValidInputSaghaUsd =
    saghaUserTouched &&
    saghaUsdInput.trim() !== '' &&
    Number.isFinite(parsedInputSaghaUsd) &&
    parsedInputSaghaUsd >= 10 &&
    parsedInputSaghaUsd <= 250;

  const effectiveSaghaUsd = hasValidInputSaghaUsd ? parsedInputSaghaUsd : serverSaghaUsd;

  const buildEgyptQuotesFromUsd = (usdPerEgp: number) => {
    const base24 = usdGram24 * usdPerEgp;
    const k22Sell = base24 * (22 / 24);
    const k21Sell = base24 * (21 / 24);
    const k18Sell = base24 * (18 / 24);
    const k14Sell = base24 * (14 / 24);
    const spread24 = Math.round(activeSpread21 * (24 / 21));
    const spread22 = Math.round(activeSpread21 * (22 / 21));
    const spread18 = Math.round(activeSpread21 * (18 / 21));
    const spread14 = Math.round(activeSpread21 * (14 / 21));
    return {
      k24: { sell: base24, buy: Math.max(0, base24 - spread24) },
      k22: { sell: k22Sell, buy: Math.max(0, k22Sell - spread22) },
      k21: { sell: k21Sell, buy: Math.max(0, k21Sell - activeSpread21) },
      k18: { sell: k18Sell, buy: Math.max(0, k18Sell - spread18) },
      k14: { sell: k14Sell, buy: Math.max(0, k14Sell - spread14) },
      pound: { sell: k21Sell * 8, buy: Math.max(0, (k21Sell - activeSpread21) * 8) },
      ounce: base24 * TROY_OUNCE_GRAMS,
    };
  };

  // Official Live Egypt Prices = Global Spot Ounce × Official Bank USD (always unaffected by Sagha override)
  const officialEgyptQuotes = useMemo(() => buildEgyptQuotesFromUsd(fxRate), [usdGram24, fxRate, activeSpread21]);

  // Sagha Egypt Prices = Global Spot Ounce × Effective Sagha Dollar (auto-recalculates every tick & as Admin types!)
  const saghaEgyptQuotes = useMemo(() => buildEgyptQuotesFromUsd(effectiveSaghaUsd), [usdGram24, effectiveSaghaUsd, activeSpread21]);

  const saghaUsdDiff = effectiveSaghaUsd - fxRate;
  const saghaGap21Egp =
    saghaEgyptQuotes.k21.sell > 0 && officialEgyptQuotes.k21.sell > 0
      ? Math.round(saghaEgyptQuotes.k21.sell - officialEgyptQuotes.k21.sell)
      : 0;
  const saghaGapPct =
    officialEgyptQuotes.k21.sell > 0
      ? ((saghaEgyptQuotes.k21.sell - officialEgyptQuotes.k21.sell) / officialEgyptQuotes.k21.sell) * 100
      : 0;
  const saghaGapBarPos = Math.max(10, Math.min(90, 50 + saghaGapPct * 4.5));

  const handlePublishSaghaDollar = async (overrideVal?: number | null) => {
    if (!isAdmin) return;
    let payloadRate: number | null = null;
    if (overrideVal !== undefined) {
      payloadRate = overrideVal;
    } else {
      const val = Number.parseFloat(saghaUsdInput.replace(',', '.'));
      if (!Number.isFinite(val) || val < 10 || val > 250) {
        setSaghaSaveMsg({
          type: 'err',
          text: isAr ? 'أدخل سعر دولار صاغة بين 10 و 250 ج.م' : 'Enter a Sagha USD rate between 10 and 250 EGP',
        });
        return;
      }
      payloadRate = Math.round(val * 100) / 100;
    }

    setSavingSagha(true);
    setSaghaSaveMsg(null);
    try {
      const res = await localGoldApi.updateSaghaDollarDelta({
        saghaDollarRateEgp: payloadRate,
        saghaBuySpread21Egp: activeSpread21,
      });
      if (!res?.success) {
        setSaghaSaveMsg({
          type: 'err',
          text: res?.error || (isAr ? 'تعذر الحفظ — تأكد من تسجيل الدخول بحساب الأدمن.' : 'Save failed — verify admin session.'),
        });
        return;
      }
      setSaghaUserTouched(false);
      const savedRate = res.config?.saghaDollarRateEgp ?? payloadRate;
      setSaghaUsdInput(
        savedRate !== null && savedRate !== undefined ? Number(savedRate).toFixed(2) : fxRate.toFixed(2)
      );
      setSaghaSaveMsg({
        type: 'ok',
        text:
          savedRate === null
            ? isAr
              ? 'تمت مساواة الصاغة بدولار البنك الرسمي ✓'
              : 'Reset Sagha dollar to Official Bank USD ✓'
            : isAr
              ? `تم النشر لجميع المستخدمين (${Number(savedRate).toFixed(2)} ج.م) ✓`
              : `Published live (${Number(savedRate).toFixed(2)} EGP) ✓`,
      });
      window.setTimeout(() => setSaghaSaveMsg(null), 3200);
    } finally {
      setSavingSagha(false);
    }
  };

  const karatQuotes = useMemo(() => {
    if (isEgypt) {
      return egyptMode === 'sagha' ? saghaEgyptQuotes : officialEgyptQuotes;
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
  }, [isEgypt, egyptMode, saghaEgyptQuotes, officialEgyptQuotes, usdGram24, fxRate, egyptGoldPrices]);

  const featuredKarat: 24 | 21 = isEgypt ? 21 : 24;

  // 6 Luxury 3D Studio Karat Cards (2x3 on Mobile, 3x2 on Desktop with 21K Spotlight centered!)
  const squareKarats = [
    {
      id: '24',
      karatNum: 24 as const,
      labelAr: 'عيار 24',
      labelEn: '24K Gold',
      sell: karatQuotes.k24.sell,
      buy: karatQuotes.k24.buy,
      usd: usdGram24,
      featured: featuredKarat === 24,
      img: '/assets/goldprice/cards3d/karat-24-bar.webp',
      altAr: 'سبيكة ذهب عيار 24',
      altEn: '24K gold bullion bar',
    },
    {
      id: '21',
      karatNum: 21 as const,
      labelAr: 'عيار 21',
      labelEn: '21K Gold',
      sell: karatQuotes.k21.sell,
      buy: karatQuotes.k21.buy,
      usd: usdGram24 * (21 / 24),
      featured: featuredKarat === 21,
      img: '/assets/goldprice/cards3d/karat-21-ring.webp',
      altAr: 'خاتم ذهب عيار 21',
      altEn: '21K ornate gold ring',
    },
    {
      id: '22',
      karatNum: 22 as const,
      labelAr: 'عيار 22',
      labelEn: '22K Gold',
      sell: karatQuotes.k22.sell,
      buy: karatQuotes.k22.buy,
      usd: usdGram24 * (22 / 24),
      featured: false,
      img: '/assets/goldprice/cards3d/karat-22-rings.webp',
      altAr: 'دبل ذهب عيار 22',
      altEn: '22K twin gold bands',
    },
    {
      id: '18',
      karatNum: 18 as const,
      labelAr: 'عيار 18',
      labelEn: '18K Gold',
      sell: karatQuotes.k18.sell,
      buy: karatQuotes.k18.buy,
      usd: usdGram24 * (18 / 24),
      featured: false,
      img: '/assets/goldprice/cards3d/karat-18-ring.webp',
      altAr: 'خاتم ذهب عيار 18',
      altEn: '18K sleek gold ring',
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
      img: '/assets/goldprice/cards3d/gold-pound-coin.webp',
      altAr: 'الجنيه الذهب 8 جرام عيار 21',
      altEn: '8g 21K Gold Pound sovereign coin',
    },
    {
      id: '14',
      karatNum: null,
      labelAr: 'عيار 14',
      labelEn: '14K Gold',
      sell: karatQuotes.k14.sell,
      buy: karatQuotes.k14.buy,
      usd: usdGram24 * (14 / 24),
      featured: false,
      img: '/assets/goldprice/cards3d/karat-14-ring.webp',
      altAr: 'خاتم ذهب عيار 14',
      altEn: '14K diamond accent gold ring',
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
      <div className="tv-card p-2.5 sm:p-4 space-y-2.5 sm:space-y-3 min-w-0 max-w-full">
        {/* TOP BAR: CLICKABLE COUNTRY FLAG BUTTON (Tap Flag -> Pick ANY of 66 Countries!) */}
        <div ref={pickerRef} className="relative flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E0E3EB] dark:border-[#2A2E39] min-w-0">
          <div className="flex items-center gap-2 min-w-0 max-w-full">
            {/* Clickable Country Flag Button */}
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              aria-expanded={pickerOpen}
              className="tv-btn-gold inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs cursor-pointer shrink-0"
            >
              <CountryFlag
                flag={countryInfo.flag}
                alt={isAr ? countryInfo.nameAr : countryInfo.nameEn}
                className="w-4 h-3"
              />
              <span>{isAr ? countryInfo.nameAr : countryInfo.nameEn}</span>
              <ChevronDown className={`w-3 h-3 transition-transform ${pickerOpen ? 'rotate-180' : ''}`} />
            </button>

            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-extrabold text-[#131722] dark:text-[#F1F4F9] truncate">
                {isAr ? `أسعار الذهب في ${countryInfo.nameAr}` : `${countryInfo.nameEn} Gold Prices`}
              </h2>
            </div>
          </div>

          {/* Quick Flag Shortcuts on larger screens + Share Card + Full Page link */}
          <div className="flex flex-wrap items-center gap-1.5 max-w-full">
            <div className="hidden md:flex items-center gap-1">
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
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    selectedCountry === c.slug
                      ? 'tv-tab-active'
                      : 'tv-cell text-[#434651] dark:text-[#CBD5E1] hover:border-[#94A3B8]'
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
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                shareOpen
                  ? 'tv-btn-gold'
                  : 'tv-cell text-[#131722] dark:text-[#E2E8F0] hover:border-[#94A3B8]'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'مشاركة البطاقة' : 'Share Card'}</span>
            </button>

            <a
              href={buildLocalizedPath(`/gold-prices/${countryInfo.slug}`, language)}
              onClick={(e) => {
                e.preventDefault();
                onNavigateToGold(countryInfo.slug);
              }}
              className="tv-cell inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-[#334155] dark:text-[#CBD5E1] hover:border-[#94A3B8] no-underline cursor-pointer"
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

          {/* POPOVER TRADINGVIEW COUNTRY FLAG PICKER (All 66 World Countries + Search + Region Tabs!) */}
          {pickerOpen && (
            <div className="absolute top-full inset-x-0 mt-2 z-30 rounded-xl bg-white dark:bg-[#131722] border border-[#E0E3EB] dark:border-[#2A2E39] p-3 sm:p-4 shadow-2xl space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E0E3EB] dark:border-[#2A2E39]">
                <span className="text-xs font-extrabold text-[#131722] dark:text-[#F1F4F9]">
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
                  className="text-[11px] font-bold text-[#334155] dark:text-[#CBD5E1] hover:underline inline-flex items-center gap-1 cursor-pointer"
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
            EGYPT DUAL PRICE MODE TABS: «السعر الرسمي» (Live Bank) | «السعر في الصاغة» (Sagha Dollar)
            =================================================================== */}
        {isEgypt && (
          <div className="space-y-2">
            <div
              role="tablist"
              aria-label={isAr ? 'اختر نوع السعر في مصر' : 'Select Egypt price mode'}
              className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#F0F3FA] dark:bg-[#0B0E11] border border-[#E0E3EB] dark:border-[#2A2E39]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={egyptMode === 'official'}
                onClick={() => setEgyptMode('official')}
                className={`py-1.5 px-2.5 rounded-md text-[11.5px] sm:text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  egyptMode === 'official'
                    ? 'bg-white dark:bg-[#1E222D] text-[#131722] dark:text-[#F1F4F9] shadow-xs border border-[#E0E3EB] dark:border-[#3A4050]'
                    : 'text-[#6A6E7A] dark:text-[#8C919E] hover:text-[#131722] dark:hover:text-[#F1F4F9]'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#089981] shrink-0" />
                <span>{isAr ? 'السعر الرسمي' : 'Official'}</span>
                <span dir="ltr" className="gp-num text-[10.5px] font-bold text-[#089981] dark:text-[#26A69A]">
                  {fmt(officialEgyptQuotes.k21.sell, 0)}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={egyptMode === 'sagha'}
                onClick={() => setEgyptMode('sagha')}
                className={`py-1.5 px-2.5 rounded-md text-[11.5px] sm:text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  egyptMode === 'sagha'
                    ? 'tv-btn-gold shadow-xs'
                    : 'text-[#6A6E7A] dark:text-[#8C919E] hover:text-[#131722] dark:hover:text-[#F1F4F9]'
                }`}
              >
                <Scale className="w-3 h-3 shrink-0" />
                <span>{isAr ? 'السعر في الصاغة' : 'Sagha Price'}</span>
                <span dir="ltr" className="gp-num text-[10.5px] font-bold">
                  {fmt(saghaEgyptQuotes.k21.sell, 0)}
                </span>
              </button>
            </div>

            {/* 2 COMPACT SIDE-BY-SIDE CARDS ALWAYS 2-COL (Mobile & Desktop): «دولار الصاغة» + «الفجوة السعرية» */}
            {egyptMode === 'sagha' && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  {/* COMPACT CARD 1: دولار الصاغة (Pure Brushed Silver TradingView Style) */}
                  <div className="tv-card-gold !rounded-lg px-2.5 py-2 sm:px-3 sm:py-2.5 flex flex-col justify-between gap-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 min-w-0">
                      <span className="text-[10.5px] sm:text-xs font-bold text-[#475569] dark:text-[#CBD5E1] truncate">
                        {isAr ? 'دولار الصاغة' : 'Sagha USD'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowVisitorCalc((v) => !v)}
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#F1F5F9] dark:bg-[#1E222D] border border-[#CBD5E1] dark:border-[#3A4050] text-[9.5px] font-bold text-[#334155] dark:text-[#E2E8F0] hover:border-[#64748B] dark:hover:border-[#94A3B8] cursor-pointer shrink-0 transition-colors"
                      >
                        <SlidersHorizontal className="w-2.5 h-2.5" />
                        <span>{isAdmin ? (isAr ? 'تعديل' : 'Edit') : isAr ? 'احسب' : 'Calc'}</span>
                      </button>
                    </div>

                    <div className="flex items-baseline justify-between gap-1 flex-wrap">
                      <div className="gp-num-primary text-base sm:text-lg font-bold text-[#131722] dark:text-[#F8FAFC] leading-none">
                        <span dir="ltr" className="inline-block">{effectiveSaghaUsd.toFixed(2)}</span>{' '}
                        <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">{currSymbol}</span>
                      </div>
                      <span
                        dir="ltr"
                        className={`gp-num text-[10px] font-bold ${
                          saghaUsdDiff > 0.02
                            ? 'text-[#D92638] dark:text-[#FF5C6A]'
                            : 'text-[#089981] dark:text-[#26A69A]'
                        }`}
                      >
                        {saghaUsdDiff >= 0 ? '+' : ''}
                        {saghaUsdDiff.toFixed(2)}
                      </span>
                    </div>

                    <div className="text-[9.5px] font-medium text-[#787B86] truncate">
                      {isAr ? `البنك الرسمي: ${fxRate.toFixed(2)} ج.م` : `Bank USD: ${fxRate.toFixed(2)}`}
                    </div>
                  </div>

                  {/* COMPACT CARD 2: الفجوة السعرية (Pure Brushed Silver + Emerald/Red Data Signals) */}
                  <div className="tv-card !rounded-lg px-2.5 py-2 sm:px-3 sm:py-2.5 flex flex-col justify-between gap-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 min-w-0">
                      <span className="text-[10.5px] sm:text-xs font-bold text-[#475569] dark:text-[#CBD5E1] truncate">
                        {isAr ? 'الفجوة السعرية' : 'Price Gap'}
                      </span>
                      <span
                        dir="ltr"
                        className={`gp-num px-1.5 py-0.5 rounded text-[9.5px] font-bold shrink-0 ${
                          Math.abs(saghaGapPct) < 0.2
                            ? 'tv-badge-up'
                            : saghaGapPct > 0
                              ? 'tv-badge-gold'
                              : 'tv-badge-up'
                        }`}
                      >
                        {saghaGapPct >= 0 ? '+' : ''}
                        {saghaGapPct.toFixed(2)}%
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-1 flex-wrap">
                      <span
                        dir="ltr"
                        className={`gp-num-primary text-base sm:text-lg font-bold leading-none ${
                          saghaGap21Egp < -5
                            ? 'text-[#089981] dark:text-[#26A69A]'
                            : 'text-[#131722] dark:text-[#F8FAFC]'
                        }`}
                      >
                        {saghaGap21Egp > 0 ? '+' : ''}
                        {Math.round(saghaGap21Egp).toLocaleString('en-US')}{' '}
                        <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">{currSymbol}</span>
                      </span>
                      <span className="text-[9.5px] font-medium text-[#787B86]">{isAr ? 'عيار 21' : '21K'}</span>
                    </div>

                    <div className="space-y-1">
                      <div className="relative h-1.5 w-full rounded-full overflow-hidden bg-[#E2E8F0] dark:bg-[#2A2E39]">
                        <div
                          className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#64748B] to-[#CBD5E1]"
                          style={{ width: `${saghaGapBarPos}%` }}
                        />
                        <div
                          className="absolute inset-y-0 right-0 bg-gradient-to-r from-[#26A69A] to-[#089981]"
                          style={{ width: `${100 - saghaGapBarPos}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[9px] font-semibold text-[#787B86]">
                        <span>
                          {isAr ? 'رسمي' : 'Off'}{' '}
                          <span dir="ltr" className="gp-num text-[#089981] dark:text-[#26A69A]">
                            {fmt(officialEgyptQuotes.k21.sell, 0)}
                          </span>
                        </span>
                        <span>
                          {isAr ? 'صاغة' : 'Sgh'}{' '}
                          <span dir="ltr" className="gp-num text-[#131722] dark:text-[#E2E8F0]">
                            {fmt(saghaEgyptQuotes.k21.sell, 0)}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* SLIM EXPANDABLE INLINE EDITOR BAR */}
                {showVisitorCalc && (
                  <div className="tv-cell !border-[#94A3B8] dark:!border-[#525C73] px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 animate-fadeIn">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <label
                        htmlFor="sagha-dollar-control"
                        className="text-[10.5px] font-bold text-[#787B86] shrink-0"
                      >
                        {isAr ? 'دولار الصاغة:' : 'Sagha USD:'}
                      </label>
                      <input
                        id="sagha-dollar-control"
                        type="text"
                        inputMode="decimal"
                        dir="ltr"
                        value={saghaUsdInput}
                        onChange={(e) => {
                          setSaghaUserTouched(true);
                          setSaghaUsdInput(e.target.value.replace(/[^0-9.]/g, ''));
                        }}
                        placeholder={fxRate.toFixed(2)}
                        className="gp-num w-20 px-2 py-1 rounded-md bg-white dark:bg-[#0D1017] border border-[#CBD5E1] dark:border-[#4A5266] focus:border-[#131722] dark:focus:border-[#CBD5E1] text-center text-xs font-bold text-[#131722] dark:text-[#F8FAFC] outline-none"
                      />
                      {[
                        { label: '+0.5', val: Number((effectiveSaghaUsd + 0.5).toFixed(2)) },
                        { label: '+1', val: Number((effectiveSaghaUsd + 1.0).toFixed(2)) },
                        { label: '-0.5', val: Number(Math.max(10, effectiveSaghaUsd - 0.5).toFixed(2)) },
                      ].map((step) => (
                        <button
                          key={step.label}
                          type="button"
                          onClick={() => {
                            setSaghaUserTouched(true);
                            setSaghaUsdInput(step.val.toFixed(2));
                          }}
                          dir="ltr"
                          className="gp-num px-1.5 py-0.5 rounded bg-white dark:bg-[#131722] border border-[#E0E3EB] dark:border-[#2A2E39] hover:border-[#94A3B8] text-[10px] font-bold text-[#131722] dark:text-[#CBD5E1] cursor-pointer"
                        >
                          {step.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          if (isAdmin) {
                            void handlePublishSaghaDollar(null);
                          } else {
                            setSaghaUserTouched(true);
                            setSaghaUsdInput(fxRate.toFixed(2));
                          }
                        }}
                        className="px-2 py-0.5 rounded bg-[#089981]/12 border border-[#089981]/30 text-[10px] font-bold text-[#089981] dark:text-[#26A69A] cursor-pointer"
                      >
                        {isAr ? 'مساواة البنك' : 'Bank'}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isAdmin ? (
                        <button
                          type="button"
                          disabled={savingSagha}
                          onClick={() => void handlePublishSaghaDollar()}
                          className="tv-btn-gold inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10.5px] font-extrabold cursor-pointer disabled:opacity-60"
                        >
                          <Save className="w-3 h-3" />
                          <span>{savingSagha ? (isAr ? 'حفظ...' : 'Saving...') : isAr ? 'حفظ ونشر' : 'Save Live'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSaghaUserTouched(false);
                            setSaghaUsdInput(serverSaghaUsd.toFixed(2));
                            setShowVisitorCalc(false);
                          }}
                          className="px-2 py-1 rounded-md bg-white dark:bg-[#131722] border border-[#E0E3EB] dark:border-[#2A2E39] inline-flex items-center gap-1 text-[10px] font-bold text-[#787B86] cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{isAr ? 'إعادة' : 'Reset'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={isAr ? 'إغلاق' : 'Close'}
                        onClick={() => setShowVisitorCalc(false)}
                        className="p-1 rounded-md text-[#787B86] hover:text-[#131722] dark:hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {saghaSaveMsg && (
                      <div
                        className={`w-full text-[10.5px] font-bold ${
                          saghaSaveMsg.type === 'ok'
                            ? 'text-[#089981] dark:text-[#26A69A]'
                            : 'text-[#D92638] dark:text-[#FF5C6A]'
                        }`}
                      >
                        {saghaSaveMsg.text}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ===================================================================
            6 LUXURY STUDIO-3D KARAT PRICE CARDS (2x3 Mobile · 3x2 Desktop)
            =================================================================== */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5 pt-2">
          {squareKarats.map((item) => {
            const isSpotlight = item.featured;
            return (
              <button
                key={item.id}
                type="button"
                data-preserve-dark={isSpotlight ? 'true' : undefined}
                onClick={() => {
                  if (item.karatNum) setWeightKarat(item.karatNum);
                }}
                className={`relative group p-3 sm:p-4 text-start flex items-center justify-between gap-2 sm:gap-3 cursor-pointer min-w-0 ${
                  isSpotlight ? 'gp-karat-3d-spotlight' : 'gp-karat-3d-card'
                }`}
              >
                {/* Floating "Most Traded" Spotlight Badge on 21K (Egypt) or 24K (Gulf/Global) */}
                {isSpotlight && (
                  <span className="gp-karat-3d-badge absolute -top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full text-[9.5px] sm:text-[10.5px] font-extrabold whitespace-nowrap tracking-tight z-10">
                    {isAr ? 'الأكثر تداولاً' : 'Most Traded'}
                  </span>
                )}

                {/* Price Details Column */}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div
                    className={`text-[13.5px] sm:text-base font-extrabold leading-tight truncate ${
                      isSpotlight
                        ? 'text-white'
                        : 'text-[#131722] dark:text-[#F8FAFC]'
                    }`}
                  >
                    {isAr ? item.labelAr : item.labelEn}
                  </div>

                  {/* Sell Price */}
                  <div className="min-w-0">
                    <div
                      className={`text-[9.5px] sm:text-[10.5px] font-semibold leading-none ${
                        isSpotlight
                          ? 'text-[#CBD5E1]'
                          : 'text-[#787B86] dark:text-[#94A3B8]'
                      }`}
                    >
                      {isAr ? 'سعر البيع' : 'Sell'}
                    </div>
                    <div className="flex items-baseline gap-1 mt-0.5 min-w-0">
                      <span
                        dir="ltr"
                        className={`gp-num-primary text-[15px] sm:text-lg font-extrabold leading-tight truncate ${
                          isSpotlight
                            ? 'text-white'
                            : 'text-[#131722] dark:text-[#F8FAFC]'
                        }`}
                      >
                        {fmt(item.sell, item.id === 'pound' ? 0 : decimals)}
                      </span>
                      <span
                        className={`text-[9.5px] sm:text-[10.5px] font-bold shrink-0 ${
                          isSpotlight
                            ? 'text-[#E2E8F0]'
                            : 'text-[#64748B] dark:text-[#94A3B8]'
                        }`}
                      >
                        {currSymbol}
                      </span>
                    </div>
                  </div>

                  {/* Divider + Buy Price (Egypt) or USD Spot (Global) */}
                  <div
                    className={`pt-1.5 border-t ${
                      isSpotlight
                        ? 'border-white/15'
                        : 'border-[#E2E8F0] dark:border-[#2A2E39]'
                    }`}
                  >
                    {isEgypt ? (
                      <>
                        <div
                          className={`text-[9.5px] sm:text-[10.5px] font-semibold leading-none ${
                            isSpotlight
                              ? 'text-[#94A3B8]'
                              : 'text-[#787B86] dark:text-[#94A3B8]'
                          }`}
                        >
                          {isAr ? 'سعر الشراء' : 'Buy'}
                        </div>
                        <div className="flex items-baseline gap-1 mt-0.5 min-w-0">
                          <span
                            dir="ltr"
                            className={`gp-num text-[13px] sm:text-[15px] font-bold leading-tight truncate ${
                              isSpotlight
                                ? 'text-[#E2E8F0]'
                                : 'text-[#334155] dark:text-[#CBD5E1]'
                            }`}
                          >
                            {fmt(item.buy, 0)}
                          </span>
                          <span
                            className={`text-[9px] sm:text-[10px] font-semibold shrink-0 ${
                              isSpotlight
                                ? 'text-[#94A3B8]'
                                : 'text-[#787B86] dark:text-[#94A3B8]'
                            }`}
                          >
                            {currSymbol}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-[9.5px] font-semibold ${
                            isSpotlight ? 'text-[#94A3B8]' : 'text-[#787B86]'
                          }`}
                        >
                          {isAr ? 'بالدولار' : 'USD'}
                        </span>
                        <span
                          dir="ltr"
                          className={`gp-num text-[12px] sm:text-[13px] font-bold ${
                            isSpotlight
                              ? 'text-[#E2E8F0]'
                              : 'text-[#334155] dark:text-[#CBD5E1]'
                          }`}
                        >
                          ${fmt(item.usd, item.id === 'pound' ? 0 : 1)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Studio 3D Metal Visual */}
                <div className="w-[54px] h-[54px] sm:w-[70px] sm:h-[70px] md:w-[78px] md:h-[78px] shrink-0 flex items-center justify-center">
                  <img
                    src={item.img}
                    alt={isAr ? item.altAr : item.altEn}
                    width={78}
                    height={78}
                    loading="eager"
                    decoding="async"
                    className="w-full h-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.22)] transition-transform duration-200 group-hover:scale-105 select-none pointer-events-none"
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* ===================================================================
            GRAM WEIGHT MATRIX ("كل جرام ووزن يساوي كم الآن في [الدولة]")
            =================================================================== */}
        <div className="pt-3 border-t border-[#E0E3EB] dark:border-[#2A2E39] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <h3 className="text-xs font-extrabold text-[#131722] dark:text-[#F1F5F9] truncate">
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
                  className={`px-2.5 py-0.5 rounded-md text-[10.5px] font-bold transition-colors cursor-pointer ${
                    weightKarat === k
                      ? 'tv-tab-active'
                      : 'tv-cell text-[#475569] dark:text-[#94A3B8]'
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
                  className={`rounded-lg p-2 text-center min-w-0 ${
                    w.grams === 1
                      ? 'tv-cell !border-[#94A3B8] dark:!border-[#525C73]'
                      : 'tv-cell'
                  }`}
                >
                  <div className="text-[10px] font-bold text-[#475569] dark:text-[#CBD5E1] truncate">
                    {isAr ? w.labelAr : w.labelEn}
                  </div>
                  <div
                    dir="ltr"
                    className="gp-num-primary text-[11.5px] sm:text-xs font-bold text-[#131722] dark:text-[#F8FAFC] mt-0.5 truncate"
                  >
                    {fmt(totalLocal, w.grams >= 20 ? 0 : decimals)}
                  </div>
                  <div className="text-[9px] font-medium text-[#787B86] truncate">{currSymbol}</div>
                </div>
              );
            })}
          </div>

          {/* Compact Inline Custom Gram Calculator */}
          <div className="tv-cell rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <label htmlFor="custom-grams-quick" className="text-[11px] font-bold text-[#131722] dark:text-[#CBD5E1]">
                {isAr ? `احسب وزن عيار ${weightKarat}:` : `${weightKarat}K grams:`}
              </label>
              <input
                id="custom-grams-quick"
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={customGrams}
                onChange={(e) => setCustomGrams(e.target.value.replace(/[^0-9.]/g, ''))}
                className="gp-num w-16 px-2 py-0.5 rounded-md bg-white dark:bg-[#0D1017] border border-[#CBD5E1] dark:border-[#3A4050] focus:border-[#131722] dark:focus:border-[#CBD5E1] text-center text-xs font-bold text-[#131722] dark:text-[#F8FAFC] outline-none"
              />
              <span className="text-[11px] font-semibold text-[#787B86]">{isAr ? 'جم' : 'g'}</span>
            </div>

            <div className="flex items-baseline gap-1">
              <span className="text-xs font-bold text-[#787B86]">=</span>
              <span dir="ltr" className="gp-num-primary text-base font-bold text-[#131722] dark:text-[#F8FAFC]">
                {fmt(customTotalLocal, decimals)}
              </span>
              <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">{currSymbol}</span>
              <span dir="ltr" className="gp-num text-[10px] font-medium text-[#787B86] ms-1">
                (${fmt(parsedCustomGrams * activeWeightUsdPrice, 1)})
              </span>
            </div>
          </div>

          {/* Quick Compare Link */}
          <div className="flex items-center justify-between text-[10.5px] text-[#787B86] pt-0.5">
            <span>
              {isAr
                ? `الأونصة المحلية: ${fmt(karatQuotes.ounce, 0)} ${currSymbol} · 1$ = ${fmt(
                    isEgypt && egyptMode === 'sagha' ? effectiveSaghaUsd : fxRate,
                    2
                  )} ${currSymbol}`
                : `Local Ounce: ${fmt(karatQuotes.ounce, 0)} ${currSymbol}`}
            </span>
            <button
              type="button"
              onClick={onNavigateCompare}
              className="inline-flex items-center gap-1 font-bold text-[#334155] dark:text-[#CBD5E1] hover:underline cursor-pointer"
            >
              <span>{isAr ? 'مقارنة الدول' : 'Compare'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* EGYPT SAGHA & LIVE FAIR PRICE GAP (ONLY WHEN EGYPT IS SELECTED & showBottomGapCard=true) */}
      {isEgypt && showBottomGapCard && (
        <div id="egypt-price-gap" className="scroll-mt-24">
          <EgyptFairPriceGapCard onNavigateEgypt={() => onNavigateToGold('egypt')} />
        </div>
      )}
    </section>
  );
};

export default DynamicCountryGoldBoard;
