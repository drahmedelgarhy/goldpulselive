import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpLeft,
  ArrowUpRight,
  Bitcoin,
  Calculator,
  Coins,
  DollarSign,
  Heart,
  MessageSquare,
  Scale,
  Store,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import {
  TROY_OUNCE_GRAMS,
  getCountryBySlug,
  getOrderedCountries,
} from '../../data/countriesData';
import {
  fetchTechnicalSummary,
  useGoldDirectionPulse,
  type TechnicalSummaryDto,
} from '../../services/technicalSummaryService';
import { MASTER_MARKET_ASSETS } from '../../data/marketsData';
import { InteractiveGoldChart, type ChartMarketSymbol } from './InteractiveGoldChart';
import { HomepageNewsSection } from '../news/HomepageNewsSection';
import { DynamicCountryGoldBoard } from './DynamicCountryGoldBoard';
import { LivePortfolioHomeWidget } from './LivePortfolioHomeWidget';
import { LiveRetentionTopBar } from './LiveRetentionTopBar';
import { SmartOpportunityAlertsBar } from './SmartOpportunityAlertsBar';
import { DailyGoldSentimentCard } from './DailyGoldSentimentCard';
import { SmartShopAndBudgetAdvisor } from './SmartShopAndBudgetAdvisor';
import { PriceAlertModal } from '../prices/PriceAlertModal';
import { AssetMiniIcon } from '../layout/AssetMiniIcon';
import { CountryFlag } from '../common/CountryFlag';
import {
  FloatingCrystalOrbs,
  Gold3DTechnicalGauge,
} from '../brand/Gold3DAssets';

export interface GoldPulseLiveHomeProps {
  onNavigateTab: (tabId: string, slug?: string) => void;
  onNavigateToGold: (slug: string) => void;
  onNavigatePath: (path: string) => void;
  onOpenAssetDetails: (symbol: string) => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onStartChartWithFile?: (file: File) => void;
  onNavigateToNewsArticle: (slug: string) => void;
}

interface CommunityPreviewPost {
  id: string;
  slug?: string;
  content: string;
  createdAt?: string;
  likesCount?: number;
  commentsCount?: number;
  author?: {
    displayName?: string;
    username?: string;
    avatarUrl?: string;
    isVerified?: boolean;
  };
}

function formatNum(val: number, decimals = 2): string {
  if (!Number.isFinite(val) || val <= 0) return '—';
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export const GoldPulseLiveHome: React.FC<GoldPulseLiveHomeProps> = ({
  onNavigateTab,
  onNavigateToGold,
  onNavigatePath,
  onOpenAssetDetails,
  onOpenAuth,
  onNavigateToNewsArticle,
}) => {
  const { language, resolvedTheme } = useAppConfig();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';

  const {
    assets,
    liveMarketAssets,
    egyptGoldPrices,
    getExchangeRate,
    lastUpdated,
  } = useMarketData();

  const { direction: pulseDirection, score: pulseScore, summary: pulseSummary } = useGoldDirectionPulse(true);

  const [homeTechTf, setHomeTechTf] = useState<'15M' | '1H' | '4H' | '1D'>('4H');
  const [tfSummary, setTfSummary] = useState<TechnicalSummaryDto | null>(null);
  const [techLoading, setTechLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const loadTf = async (force = false) => {
      setTechLoading(true);
      const res = await fetchTechnicalSummary('XAU/USD', homeTechTf, force);
      if (active) {
        if (res) setTfSummary(res);
        setTechLoading(false);
      }
    };
    void loadTf(false);
    const timer = window.setInterval(() => {
      void loadTf(true);
    }, 45_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [homeTechTf]);

  const techSummary = homeTechTf === '4H' ? (tfSummary || pulseSummary) : tfSummary;
  const techDirection = techSummary?.verdict?.direction ?? pulseDirection;
  const techScore = techSummary?.verdict?.score ?? pulseScore;

  const [selectedCountry, setSelectedCountry] = useState<string>('egypt');
  const [chartSymbol, setChartSymbol] = useState<ChartMarketSymbol>('XAU/USD');
  const [calcCountry, setCalcCountry] = useState<string>('egypt');
  const [calcKarat, setCalcKarat] = useState<24 | 22 | 21 | 18>(21);
  const [calcGrams, setCalcGrams] = useState<string>('10');
  const [calcMakingFee, setCalcMakingFee] = useState<string>('0');
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [communityPosts, setCommunityPosts] = useState<CommunityPreviewPost[]>([]);

  const chartSectionRef = useRef<HTMLDivElement | null>(null);
  const portfolioSectionRef = useRef<HTMLDivElement | null>(null);

  const handleSelectCountry = (slug: string) => {
    setSelectedCountry(slug);
    setCalcCountry(slug);
    setCalcKarat(slug === 'egypt' ? 21 : 24);
  };

  // Switch the interactive chart directly when tapping any of the top 4 market cards
  const selectChartMarket = (sym: ChartMarketSymbol, shouldScroll = false) => {
    setChartSymbol(sym);
    if (shouldScroll) {
      chartSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetch('/api/community/feed?limit=3&tab=for_you')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const list = Array.isArray(data.posts) ? data.posts : Array.isArray(data.items) ? data.items : [];
        setCommunityPosts(list.slice(0, 3));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const findAsset = (symbol: string) =>
    liveMarketAssets.find((a) => a.symbol === symbol) || assets[symbol];

  const xauAsset = findAsset('XAU/USD');
  const xagAsset = findAsset('XAG/USD');
  const btcAsset = findAsset('BTC/USD');
  const eurAsset = findAsset('EUR/USD');
  const usdEgpAsset = findAsset('USD/EGP');

  const xauUsd = xauAsset?.price || 0;
  const xauPct = xauAsset?.changePercent ?? 0;
  const xagUsd = xagAsset?.price || 0;
  const xagPct = xagAsset?.changePercent ?? 0;
  const btcUsd = btcAsset?.price || 0;
  const btcPct = btcAsset?.changePercent ?? 0;

  const egpRate = (usdEgpAsset?.price && usdEgpAsset.price > 0 ? usdEgpAsset.price : 0) || getExchangeRate('EGP', 50.15);
  const egpPct = usdEgpAsset?.changePercent ?? 0;
  const eurRate = eurAsset?.price || 0;
  const eurPct = eurAsset?.changePercent ?? 0;

  const allCountries = useMemo(() => getOrderedCountries(), []);

  const calcMarket = useMemo(() => {
    const c = getCountryBySlug(calcCountry) || getCountryBySlug('egypt')!;
    const gramUsd24 = xauUsd > 0 ? xauUsd / TROY_OUNCE_GRAMS : 0;
    if (c.slug === 'egypt') {
      const findEgKarat = (k: string) =>
        egyptGoldPrices.find((p) => String(p.karat).includes(k));
      const eg24Sell = findEgKarat('24')?.sellPrice || gramUsd24 * egpRate;
      const eg22Sell = findEgKarat('22')?.sellPrice || eg24Sell * (22 / 24);
      const eg21Sell = findEgKarat('21')?.sellPrice || eg24Sell * (21 / 24);
      const eg18Sell = findEgKarat('18')?.sellPrice || eg24Sell * (18 / 24);
      return {
        slug: c.slug,
        nameAr: c.nameAr,
        nameEn: c.nameEn,
        currencyAr: c.symbolNative || c.currencyCode,
        currencyEn: c.currencyCode,
        decimals: 0,
        k24: eg24Sell,
        k22: eg22Sell,
        k21: eg21Sell,
        k18: eg18Sell,
      };
    }

    const fx = getExchangeRate(c.currencyCode, c.defaultExchangeRate);
    const k24 = gramUsd24 * fx;
    return {
      slug: c.slug,
      nameAr: c.nameAr,
      nameEn: c.nameEn,
      currencyAr: c.symbolNative || c.currencyCode,
      currencyEn: c.currencyCode,
      decimals: c.currencyDecimals ?? 2,
      k24,
      k22: k24 * (22 / 24),
      k21: k24 * (21 / 24),
      k18: k24 * (18 / 24),
    };
  }, [calcCountry, xauUsd, egpRate, egyptGoldPrices, getExchangeRate]);
  const calcUnitPrice =
    calcKarat === 24
      ? calcMarket.k24
      : calcKarat === 22
        ? calcMarket.k22
        : calcKarat === 21
          ? calcMarket.k21
          : calcMarket.k18;
  const parsedGrams = Math.max(0, Number.parseFloat(calcGrams.replace(',', '.')) || 0);
  const parsedFee = Math.max(0, Number.parseFloat(calcMakingFee.replace(',', '.')) || 0);
  const calcTotalLocal = parsedGrams * (calcUnitPrice + parsedFee);

  const DirArrow = isAr ? ArrowUpLeft : ArrowUpRight;

  const techVerdictShort = isAr
    ? techSummary?.verdict?.labelAr ||
      (techDirection === 'bullish'
        ? 'شراء قوي'
        : techDirection === 'bearish'
          ? 'ضغط بيعي'
          : 'حيادي متوازن')
    : techSummary?.verdict?.labelEn ||
      (techDirection === 'bullish'
        ? 'Strong Buy'
        : techDirection === 'bearish'
          ? 'Bearish'
          : 'Neutral');

  const gaugePercent =
    typeof techSummary?.verdict?.signalStrength === 'number' && Number.isFinite(techSummary.verdict.signalStrength)
      ? Math.max(15, Math.min(96, Math.round(techSummary.verdict.signalStrength)))
      : typeof techScore === 'number' && Number.isFinite(techScore)
        ? Math.max(15, Math.min(95, Math.round(50 + Math.abs(techScore) * 0.45)))
        : techDirection === 'bullish'
          ? 76
          : techDirection === 'bearish'
            ? 74
            : 52;

  const xauUp = xauPct >= 0;
  const xagUp = xagPct >= 0;
  const btcUp = btcPct >= 0;
  const fxPct = egpPct || eurPct;
  const fxUp = fxPct >= 0;

  const xauDetailedAsset = useMemo(
    () =>
      liveMarketAssets.find((a) => a.symbol === 'XAU/USD') ||
      MASTER_MARKET_ASSETS.find((a) => a.symbol === 'XAU/USD') ||
      MASTER_MARKET_ASSETS[0],
    [liveMarketAssets]
  );

  return (
    <div className="relative w-full max-w-full min-w-0 space-y-4 sm:space-y-7 pb-6">
      {isLight && <FloatingCrystalOrbs />}
      <PriceAlertModal
        isOpen={alertModalOpen}
        onClose={() => setAlertModalOpen(false)}
        asset={xauDetailedAsset}
      />

      <div className="relative z-10 min-w-0 max-w-full">
        <LiveRetentionTopBar
          xauUsd={xauUsd}
          xauPct={xauPct}
          selectedCountrySlug={selectedCountry}
          onNavigateCalendar={() => onNavigateTab('calendar')}
        />
      </div>

      {/* =====================================================================
          SECTION 1: COMPACT TITLE + 1 WIDE GLOBAL GOLD CARD + 3 SIDE-BY-SIDE CARDS
          (Silver · Forex · Bitcoin) — Tight, zero overflow on 360px/390px mobile!
          ===================================================================== */}
      <section className="relative z-10 space-y-2.5 sm:space-y-3.5 min-w-0 max-w-full">
        <h1 className="sr-only">
          {isAr
            ? 'نبض الذهب مباشر - سعر الذهب لحظة بلحظة في مصر و السعودية و الامارات'
            : 'GoldPulse Live - Real-Time Gold Prices in Egypt, Saudi Arabia & UAE'}
        </h1>

        {/* CARD 1 (FULL WIDTH): GLOBAL GOLD XAU/USD WIDE HORIZONTAL CRYSTAL CARD */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => selectChartMarket('XAU/USD')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              selectChartMarket('XAU/USD');
            }
          }}
          className={`w-full gpl-crystal-gold-slab !rounded-[1.35rem] p-3.5 sm:p-5 flex items-center justify-between gap-3 cursor-pointer transition min-w-0 ${
            chartSymbol === 'XAU/USD' ? 'ring-1 ring-[#C99B35]/70' : ''
          }`}
        >
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <AssetMiniIcon symbol="XAU/USD" size={38} className="shrink-0 drop-shadow-sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-sm sm:text-base font-black text-[#141416] dark:text-[#FFFDF7]">
                  {isAr ? 'الذهب العالمي' : 'Global Gold'}
                </span>
                <span dir="ltr" className="text-[10.5px] font-extrabold text-[#8A6214]">
                  XAU/USD
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10.5px] sm:text-xs font-bold text-[#64605A] dark:text-[#C8BC9F] leading-tight mt-0.5">
                {isAr ? (
                  <>
                    <span>
                      الجرام 24 عالمياً: ${formatNum(xauUsd > 0 ? xauUsd / TROY_OUNCE_GRAMS : 0, 2)}
                    </span>
                    <span className="whitespace-nowrap opacity-85">
                      · تحديث {lastUpdated.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </>
                ) : (
                  <span>24K Gram: ${formatNum(xauUsd > 0 ? xauUsd / TROY_OUNCE_GRAMS : 0, 2)}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="text-end">
              <div
                dir="ltr"
                className="gp-num-primary text-xl sm:text-3xl font-black text-[#141416] dark:text-[#FFFDF7] leading-none"
              >
                ${formatNum(xauUsd, 2)}
              </div>
              <div className="mt-1 flex justify-end">
                <span
                  dir="ltr"
                  className={`gp-num inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-black ${
                    xauUp ? 'gpl-emerald-gem' : 'gpl-ruby-gem'
                  }`}
                >
                  {xauUp ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                  {xauUp ? '+' : ''}
                  {xauPct.toFixed(2)}%
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenAssetDetails('XAU/USD');
              }}
              aria-label={isAr ? 'تفاصيل الذهب العالمي' : 'Global Gold Details'}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full gpl-crystal-pill flex items-center justify-center text-[#8A6214] cursor-pointer shrink-0"
            >
              <DirArrow className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* CARDS 2, 3, 4 (3 COMPACT CARDS SIDE BY SIDE): SILVER · FOREX · BITCOIN */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 min-w-0 max-w-full">
          {/* Card 2: SILVER */}
          <button
            type="button"
            onClick={() => selectChartMarket('XAG/USD', true)}
            className={`p-2.5 sm:p-3.5 text-center flex flex-col items-center justify-between gap-1.5 cursor-pointer transition min-w-0 ${
              chartSymbol === 'XAG/USD'
                ? 'gpl-crystal-gold-slab !rounded-[1.2rem] ring-1 ring-[#C99B35]/70'
                : 'gpl-crystal-slab !rounded-[1.2rem]'
            }`}
          >
            <div className="flex items-center justify-center gap-1 min-w-0 max-w-full">
              <AssetMiniIcon symbol="XAG/USD" size={18} className="shrink-0" />
              <span className="text-[11px] sm:text-xs font-black text-[#141416] dark:text-[#FFFDF7] truncate">
                {isAr ? 'الفضة' : 'Silver'}
              </span>
            </div>
            <div
              dir="ltr"
              className="gp-num-primary text-[14px] sm:text-lg font-black text-[#141416] dark:text-[#FFFDF7] leading-none truncate max-w-full"
            >
              ${formatNum(xagUsd, 2)}
            </div>
            <span
              dir="ltr"
              className={`gp-num px-1.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black ${
                xagUp ? 'gpl-emerald-gem' : 'gpl-ruby-gem'
              }`}
            >
              {xagUp ? '+' : ''}
              {xagPct.toFixed(2)}%
            </span>
          </button>

          {/* Card 3: FOREX */}
          <button
            type="button"
            onClick={() => selectChartMarket('EUR/USD', true)}
            className={`p-2.5 sm:p-3.5 text-center flex flex-col items-center justify-between gap-1.5 cursor-pointer transition min-w-0 ${
              chartSymbol === 'EUR/USD' || chartSymbol === 'USD/EGP'
                ? 'gpl-crystal-gold-slab !rounded-[1.2rem] ring-1 ring-[#C99B35]/70'
                : 'gpl-crystal-slab !rounded-[1.2rem]'
            }`}
          >
            <div className="flex items-center justify-center gap-1 min-w-0 max-w-full">
              <DollarSign className="w-3.5 h-3.5 text-[#9E731C] shrink-0" />
              <span className="text-[11px] sm:text-xs font-black text-[#141416] dark:text-[#FFFDF7] truncate">
                {isAr ? 'الفوركس' : 'Forex'}
              </span>
            </div>
            <div
              dir="ltr"
              className="gp-num-primary text-[13.5px] sm:text-lg font-black text-[#141416] dark:text-[#FFFDF7] leading-none truncate max-w-full"
            >
              {formatNum(egpRate, 2)}
            </div>
            <span dir="ltr" className="text-[9px] sm:text-[10px] font-extrabold text-[#6E6A62] truncate max-w-full">
              {eurRate > 0 ? `EUR ${formatNum(eurRate, 3)}` : 'USD/EGP'}
            </span>
          </button>

          {/* Card 4: BITCOIN */}
          <button
            type="button"
            onClick={() => selectChartMarket('BTC/USD', true)}
            className={`p-2.5 sm:p-3.5 text-center flex flex-col items-center justify-between gap-1.5 cursor-pointer transition min-w-0 ${
              chartSymbol === 'BTC/USD'
                ? 'gpl-crystal-gold-slab !rounded-[1.2rem] ring-1 ring-[#C99B35]/70'
                : 'gpl-crystal-slab !rounded-[1.2rem]'
            }`}
          >
            <div className="flex items-center justify-center gap-1 min-w-0 max-w-full">
              <span className="w-4 h-4 rounded-full gpl-gold3d-orb inline-flex items-center justify-center shrink-0">
                <Bitcoin className="w-2.5 h-2.5" />
              </span>
              <span className="text-[11px] sm:text-xs font-black text-[#141416] dark:text-[#FFFDF7] truncate">
                {isAr ? 'البيتكوين' : 'Bitcoin'}
              </span>
            </div>
            <div
              dir="ltr"
              className="gp-num-primary text-[13.5px] sm:text-lg font-black text-[#141416] dark:text-[#FFFDF7] leading-none truncate max-w-full"
            >
              {btcUsd > 0 ? `$${formatNum(btcUsd, 0)}` : '—'}
            </div>
            <span
              dir="ltr"
              className={`gp-num px-1.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black ${
                btcUp ? 'gpl-emerald-gem' : 'gpl-ruby-gem'
              }`}
            >
              {btcUp ? '+' : ''}
              {btcPct.toFixed(2)}%
            </span>
          </button>
        </div>
      </section>

      {/* =====================================================================
          SECTION 2: SQUARE KARAT CARDS + CLICKABLE COUNTRY FLAG PICKER
          (Tap Egypt Flag -> pick Saudi / UAE / any country; Egypt shows Sagha + Fair Price Gap)
          ===================================================================== */}
      <div className="relative z-10 min-w-0 max-w-full">
        <DynamicCountryGoldBoard
          selectedCountry={selectedCountry}
          onSelectCountry={handleSelectCountry}
          onNavigateToGold={onNavigateToGold}
          onNavigateAllCountries={() => onNavigateTab('prices')}
          onNavigateCompare={() => onNavigateTab('compare-gold')}
        />
      </div>

      <div className="relative z-10 min-w-0 max-w-full">
        <SmartOpportunityAlertsBar
          selectedCountrySlug={selectedCountry}
          xauUsd={xauUsd}
          onOpenCustomAlert={() => setAlertModalOpen(true)}
        />
      </div>

      {/* =====================================================================
          SECTION 3: LIVE INTERACTIVE MULTI-ASSET MARKET CHART
          (Tap Gold -> Gold Chart · Silver -> Silver Chart · Bitcoin -> BTC Chart · Forex -> FX Chart!)
          ===================================================================== */}
      <div ref={chartSectionRef} id="live-market-chart" className="relative z-10 min-w-0 max-w-full scroll-mt-24">
        <InteractiveGoldChart
          selectedSymbol={chartSymbol}
          onSelectSymbol={setChartSymbol}
          onOpenAssetDetails={(sym) => {
            if (sym === 'BTC/USD') {
              onNavigateTab('crypto-hub');
            } else if (sym === 'EUR/USD' || sym === 'USD/EGP') {
              onNavigateTab('forex');
            } else {
              onOpenAssetDetails(sym);
            }
          }}
        />
      </div>

      <div className="relative z-10 min-w-0 max-w-full">
        <DailyGoldSentimentCard
          xauUsd={xauUsd}
          techDirection={techDirection}
          techVerdictLabel={techVerdictShort}
          onOpenCommunity={() => onNavigateTab('community')}
          onOpenAuth={onOpenAuth}
        />
      </div>

      {/* =====================================================================
          SECTION 4: LIVE PERSONAL GOLD PORTFOLIO (Move with live market prices)
          ===================================================================== */}
      <div ref={portfolioSectionRef} className="relative z-10 min-w-0 max-w-full">
        <LivePortfolioHomeWidget
          onOpenFullPortfolio={() => onNavigateTab('portfolio')}
          onOpenAuth={onOpenAuth}
        />
      </div>

      <div className="relative z-10 min-w-0 max-w-full">
        <SmartShopAndBudgetAdvisor selectedCountry={selectedCountry} />
      </div>

      {/* =====================================================================
          SECTION 5: INSTANT MAKING-FEE CALCULATOR + 2-COL TECHNICAL & COMMUNITY
          ===================================================================== */}
      <section className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch min-w-0 max-w-full">
        {/* Instant Making Fee Calculator */}
        <div
          id="instant-calculator"
          className="lg:col-span-5 gpl-crystal-gold-slab p-4 sm:p-6 flex flex-col justify-between scroll-mt-24 min-w-0"
        >
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#D5CFC2]/50 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl gpl-gold3d-orb flex items-center justify-center shrink-0">
                  <Calculator className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-black text-[#141416] dark:text-[#FFFDF7]">
                    {isAr ? 'حاسبة الذهب والمصنعية' : 'Gold & Making Fee Calculator'}
                  </h2>
                  <p className="text-[10.5px] font-semibold text-[#6E6A62]">
                    {isAr ? 'احسب السعر مع المصنعية مباشرة' : 'Calculate live total with making fee'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('tools')}
                className="text-[11px] font-extrabold text-[#8A6214] hover:underline cursor-pointer"
              >
                {isAr ? '17 أداة' : '17 Tools'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 min-w-0">
              {([
                { slug: 'egypt', iso2: 'eg', nameAr: 'مصر', nameEn: 'Egypt' },
                { slug: 'saudi-arabia', iso2: 'sa', nameAr: 'السعودية', nameEn: 'KSA' },
                { slug: 'uae', iso2: 'ae', nameAr: 'الإمارات', nameEn: 'UAE' },
              ] as const).map((m) => {
                const active = calcCountry === m.slug;
                return (
                  <button
                    key={m.slug}
                    type="button"
                    onClick={() => {
                      setCalcCountry(m.slug);
                      setCalcKarat(m.slug === 'egypt' ? 21 : 24);
                    }}
                    className={`inline-flex items-center justify-center gap-1 py-2 px-1.5 rounded-full text-[11px] font-extrabold transition cursor-pointer min-w-0 ${
                      active
                        ? 'gpl-gold3d-btn'
                        : 'gpl-crystal-pill text-[#2B2926] dark:text-[#E5DAC2]'
                    }`}
                  >
                    <CountryFlag iso2={m.iso2} alt={isAr ? m.nameAr : m.nameEn} className="w-4 h-3" />
                    <span className="truncate">{isAr ? m.nameAr : m.nameEn}</span>
                  </button>
                );
              })}

              <select
                aria-label={isAr ? 'اختر أي دولة للحاسبة' : 'Select calculator country'}
                value={calcCountry}
                onChange={(e) => {
                  const slug = e.target.value;
                  setCalcCountry(slug);
                  setCalcKarat(slug === 'egypt' ? 21 : 24);
                }}
                className={`py-2 px-2 rounded-full text-[11px] font-extrabold outline-none transition cursor-pointer truncate min-w-0 ${
                  !['egypt', 'saudi-arabia', 'uae'].includes(calcCountry)
                    ? 'gpl-gold3d-btn !text-white'
                    : 'gpl-crystal-pill text-[#2B2926] dark:text-[#E5DAC2]'
                }`}
              >
                {allCountries.map((c) => (
                  <option
                    key={c.slug}
                    value={c.slug}
                    className="bg-white text-[#141416] dark:bg-[#18181B] dark:text-[#FFFDF7]"
                  >
                    {isAr ? `${c.nameAr} (${c.currencyCode})` : `${c.nameEn} (${c.currencyCode})`}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {([24, 22, 21, 18] as const).map((k) => {
                const active = calcKarat === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setCalcKarat(k)}
                    className={`py-1.5 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${
                      active
                        ? 'gpl-gold3d-pill'
                        : 'gpl-crystal-pill text-[#4A4742] dark:text-[#C8BC9F]'
                    }`}
                  >
                    {isAr ? `عيار ${k}` : `${k}K`}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10.5px] font-bold text-[#64605A] dark:text-[#C8BC9F] mb-1">
                  {isAr ? 'الوزن (جرام)' : 'Weight (g)'}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={calcGrams}
                  onChange={(e) => setCalcGrams(e.target.value.replace(/[^0-9.]/g, ''))}
                  className="gp-num w-full px-3 py-2 rounded-xl bg-white/85 dark:bg-white/[0.06] border border-[#D5CFC2]/70 text-sm font-black text-[#141416] dark:text-[#FFFDF7] outline-none"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-bold text-[#64605A] dark:text-[#C8BC9F] mb-1">
                  {isAr ? `المصنعية (${calcMarket.currencyAr})` : `Making Fee (${calcMarket.currencyEn})`}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={calcMakingFee}
                  onChange={(e) => setCalcMakingFee(e.target.value.replace(/[^0-9.]/g, ''))}
                  className="gp-num w-full px-3 py-2 rounded-xl bg-white/85 dark:bg-white/[0.06] border border-[#D5CFC2]/70 text-sm font-black text-[#141416] dark:text-[#FFFDF7] outline-none"
                />
              </div>
            </div>
          </div>

          <div className="mt-4 p-3.5 rounded-2xl gpl-crystal-pill !border-[#C99B35]/55">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#6E6A62]">
              <span>{isAr ? `الإجمالي (${parsedGrams} جم عيار ${calcKarat})` : `Total (${parsedGrams}g ${calcKarat}K)`}</span>
              <span dir="ltr" className="gp-num font-extrabold text-[#7B5610]">
                {formatNum(calcUnitPrice, calcMarket.decimals)} / g
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span dir="ltr" className="gp-num-primary text-2xl sm:text-3xl font-black text-[#141416] dark:text-[#FFFDF7]">
                {formatNum(calcTotalLocal, calcMarket.decimals)}
              </span>
              <span className="text-xs font-black gpl-gold3d-text">
                {isAr ? calcMarket.currencyAr : calcMarket.currencyEn}
              </span>
            </div>
          </div>
        </div>

        {/* Live Technical Analysis + Live Community (2 clean cards — ZERO AI Chart!) */}
        <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
          {/* Technical Analysis Card */}
          <div className="gpl-crystal-slab p-4 sm:p-5 flex flex-col justify-between gap-3.5 min-w-0 max-w-full">
            <div className="space-y-3 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <span className="gpl-crystal-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold text-[#18181B] dark:text-[#F4F4F6]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      techLoading ? 'bg-amber-500 animate-ping' : 'bg-emerald-500 animate-pulse'
                    }`}
                  />
                  <Activity className="w-3.5 h-3.5 text-[#18181B] dark:text-[#F4F4F6]" />
                  <span>{isAr ? 'التحليل الفني المباشر' : 'LIVE TECHNICAL'}</span>
                  <span dir="ltr" className="text-[9.5px] font-bold text-[#6E6A62]">
                    • XAU
                  </span>
                </span>
                <div className="flex flex-wrap items-center gap-1" dir="ltr">
                  {(['15M', '1H', '4H', '1D'] as const).map((tf) => {
                    const active = homeTechTf === tf;
                    return (
                      <button
                        key={tf}
                        type="button"
                        onClick={() => setHomeTechTf(tf)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black transition cursor-pointer ${
                          active
                            ? 'gpl-gold3d-pill'
                            : 'gpl-crystal-pill text-[#52525B] dark:text-[#D4D4D8] hover:text-[#18181B]'
                        }`}
                      >
                        {tf}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={`flex justify-center transition-opacity ${techLoading ? 'opacity-65' : 'opacity-100'}`}>
                <Gold3DTechnicalGauge
                  percent={gaugePercent}
                  label={techVerdictShort}
                  direction={techDirection}
                  size={142}
                />
              </div>

              {techSummary && (() => {
                const rsiRow = techSummary.indicatorsTable?.find((r) => r.id === 'rsi14');
                const macdRow = techSummary.indicatorsTable?.find((r) => r.id === 'macd');
                const bullCnt = techSummary.verdict?.bullishCount ?? 0;
                const bearCnt = techSummary.verdict?.bearishCount ?? 0;
                return (
                  <div className="grid grid-cols-3 gap-1.5 text-center min-w-0">
                    <div className="gpl-crystal-pill rounded-xl py-1.5 px-1 min-w-0">
                      <div className="text-[9.5px] font-bold text-[#6E6A62]">RSI(14)</div>
                      <div
                        dir="ltr"
                        className={`gp-num text-[11px] font-black truncate ${
                          rsiRow?.status === 'bullish'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : rsiRow?.status === 'bearish'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-[#141416] dark:text-[#FFFDF7]'
                        }`}
                      >
                        {rsiRow?.value ?? '—'}
                      </div>
                    </div>
                    <div className="gpl-crystal-pill rounded-xl py-1.5 px-1 min-w-0">
                      <div className="text-[9.5px] font-bold text-[#6E6A62]">MACD</div>
                      <div
                        className={`text-[10.5px] font-black truncate ${
                          macdRow?.status === 'bullish'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : macdRow?.status === 'bearish'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-[#141416] dark:text-[#FFFDF7]'
                        }`}
                      >
                        {isAr ? (macdRow?.signalAr ?? 'متوازن') : (macdRow?.signalEn ?? 'Neutral')}
                      </div>
                    </div>
                    <div className="gpl-crystal-pill rounded-xl py-1.5 px-1 min-w-0">
                      <div className="text-[9.5px] font-bold text-[#6E6A62]">{isAr ? 'الإجماع' : 'Signals'}</div>
                      <div dir="ltr" className="gp-num text-[10.5px] font-black truncate text-[#141416] dark:text-[#FFFDF7]">
                        <span className="text-emerald-700 dark:text-emerald-400">{bullCnt}↑</span>
                        <span className="mx-1 text-[#9CA3AF]">/</span>
                        <span className="text-rose-600 dark:text-rose-400">{bearCnt}↓</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {techSummary?.pivots && (
                <div className="grid grid-cols-3 gap-1.5 text-center min-w-0">
                  <div className="gpl-crystal-pill rounded-xl py-1.5 px-1 min-w-0">
                    <div className="text-[9.5px] font-bold text-[#6E6A62]">{isAr ? 'دعم S1' : 'S1'}</div>
                    <div dir="ltr" className="gp-num text-[11px] font-black text-emerald-700 truncate">
                      ${formatNum(techSummary.pivots.s1, 0)}
                    </div>
                  </div>
                  <div className="gpl-crystal-pill rounded-xl py-1.5 px-1 min-w-0">
                    <div className="text-[9.5px] font-bold text-[#18181B] dark:text-[#E4E4E7]">Pivot</div>
                    <div dir="ltr" className="gp-num text-[11px] font-black text-[#141416] dark:text-[#FFFDF7] truncate">
                      ${formatNum(techSummary.pivots.pivot, 0)}
                    </div>
                  </div>
                  <div className="gpl-crystal-pill rounded-xl py-1.5 px-1 min-w-0">
                    <div className="text-[9.5px] font-bold text-[#6E6A62]">{isAr ? 'مقاومة R1' : 'R1'}</div>
                    <div dir="ltr" className="gp-num text-[11px] font-black text-rose-600 truncate">
                      ${formatNum(techSummary.pivots.r1, 0)}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('technical')}
              className="gpl-gold3d-btn w-full py-2.5 px-3 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5 text-white shrink-0" />
              <span>{isAr ? 'غرفة التحليل الفني' : 'Technical Analysis'}</span>
              <DirArrow className="w-3.5 h-3.5 text-white shrink-0" />
            </button>
          </div>

          {/* Live Community Card */}
          <div className="gpl-crystal-slab p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="gpl-crystal-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold text-[#7B5610] dark:text-[#F3DC96]">
                  <Users className="w-3.5 h-3.5 text-[#9E731C]" />
                  <span>{isAr ? 'مجتمع نبض الذهب' : 'LIVE COMMUNITY'}</span>
                </span>
                <span className="text-[10.5px] font-bold text-emerald-700">{isAr ? 'تفاعل حي' : 'Active'}</span>
              </div>

              {communityPosts.length > 0 ? (
                <div className="space-y-2">
                  {communityPosts.slice(0, 3).map((post) => (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() =>
                        post.slug ? onNavigatePath(`/community/post/${post.slug}`) : onNavigateTab('community')
                      }
                      className="gpl-crystal-pill w-full rounded-xl p-2.5 text-start flex items-start gap-2 cursor-pointer"
                    >
                      <div className="w-7 h-7 rounded-full gpl-gold3d-orb text-[11px] font-black flex items-center justify-center shrink-0">
                        {(post.author?.displayName || 'G').slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-black text-[#141416] dark:text-[#FFFDF7] truncate">
                            {post.author?.displayName || (isAr ? 'عضو' : 'Member')}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#6E6A62] shrink-0">
                            <Heart className="w-2.5 h-2.5 text-[#B58522]" />
                            {post.likesCount ?? 0}
                            <MessageSquare className="w-2.5 h-2.5 text-[#B58522]" />
                            {post.commentsCount ?? 0}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#4A4742] dark:text-[#D9D1C0] line-clamp-2 mt-0.5">
                          {post.content}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  {[
                    {
                      titleAr: 'نقاشات عيار 21 والفجوة السعرية في مصر',
                      titleEn: 'Egypt 21K & Fair Price Gap Chat',
                    },
                    {
                      titleAr: 'توقعات الذهب والسبائك في السعودية والإمارات',
                      titleEn: 'Saudi & UAE 24K Bullion Outlook',
                    },
                    {
                      titleAr: 'متابعة حركة البيتكوين والدولار لحظياً',
                      titleEn: 'Live Bitcoin & Forex Discussions',
                    },
                  ].map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onNavigateTab('community')}
                      className="gpl-crystal-pill w-full rounded-xl p-2.5 text-start text-xs font-extrabold text-[#7B5610] dark:text-[#F3DC96] cursor-pointer"
                    >
                      {isAr ? item.titleAr : item.titleEn}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('community')}
              className="gpl-gold3d-btn w-full py-2.5 px-3 rounded-full text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              <span>{isAr ? 'دخول مجتمع نبض الذهب' : 'Enter Community'}</span>
              <DirArrow className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 6: 4-TILE CRYSTAL TOOL DOCK (BITCOIN · TOOLS · BULLION · AL-SAGHA)
          ===================================================================== */}
      <section className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 min-w-0 max-w-full">
        {[
          {
            icon: Bitcoin,
            titleAr: 'أسعار وتحرك البيتكوين',
            subAr: btcUsd > 0 ? `BTC $${formatNum(btcUsd, 0)} · والعملات الرقمية` : 'متابعة البيتكوين والكريبتو',
            titleEn: 'Live Bitcoin & Crypto',
            subEn: btcUsd > 0 ? `BTC $${formatNum(btcUsd, 0)} & major coins` : 'Track Bitcoin live',
            onClick: () => onNavigateTab('crypto-hub'),
          },
          {
            icon: Calculator,
            titleAr: 'حاسبات الذهب (17 أداة)',
            subAr: 'المصنعية، الزكاة، السبائك والمقارنة',
            titleEn: 'Gold Tools (17)',
            subEn: 'Making fees, Zakat & converters',
            onClick: () => onNavigateTab('tools'),
          },
          {
            icon: Coins,
            titleAr: 'مركز السبائك',
            subAr: 'أسعار السبائك 1جم حتى 1كجم',
            titleEn: 'Bullion Center',
            subEn: 'Live 1g to 1kg bullion bars',
            onClick: () => onNavigateTab('bullion'),
          },
          {
            icon: Store,
            titleAr: 'سوق الصاغة والمتاجر',
            subAr: 'دليل متاجر الذهب المعتمدة',
            titleEn: 'Al-Sagha Stores',
            subEn: 'Verified local gold shops',
            onClick: () => onNavigateTab('al-sagha'),
          },
        ].map((tile, idx) => {
          const Icon = tile.icon;
          return (
            <button
              key={idx}
              type="button"
              onClick={tile.onClick}
              className="gpl-crystal-slab !rounded-[1.35rem] p-3.5 sm:p-5 text-start flex flex-col justify-between gap-2.5 cursor-pointer group hover:-translate-y-0.5 min-w-0"
            >
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-2xl gpl-gold3d-orb flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <DirArrow className="w-4 h-4 text-[#9E731C] opacity-75" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-black text-[#141416] dark:text-[#FFFDF7] truncate">
                  {isAr ? tile.titleAr : tile.titleEn}
                </div>
                <div className="text-[10.5px] font-medium text-[#64605A] dark:text-[#C8BC9F] mt-0.5 line-clamp-2">
                  {isAr ? tile.subAr : tile.subEn}
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* =====================================================================
          SECTION 7: LATEST GOLD NEWS & MARKET REPORTS
          ===================================================================== */}
      <div className="relative z-10 min-w-0 max-w-full">
        <HomepageNewsSection
          onNavigateToNewsHub={() => onNavigateTab('news')}
          onNavigateToArticle={onNavigateToNewsArticle}
        />
      </div>
    </div>
  );
};

export default GoldPulseLiveHome;
