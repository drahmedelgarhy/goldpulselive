import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  ArrowUpLeft,
  ArrowUpRight,
  Bitcoin,
  Calculator,
  Coins,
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
import { HomepageMarketEditorialSuite } from './HomepageMarketEditorialSuite';
import { DynamicCountryGoldBoard } from './DynamicCountryGoldBoard';
import { EgyptFairPriceGapCard } from './EgyptFairPriceGapCard';
import { LivePortfolioHomeWidget } from './LivePortfolioHomeWidget';
import { SmartOpportunityAlertsBar } from './SmartOpportunityAlertsBar';
import { SmartShopAndBudgetAdvisor } from './SmartShopAndBudgetAdvisor';
import { PriceAlertModal } from '../prices/PriceAlertModal';
import { CountryFlag } from '../common/CountryFlag';
import { InContentNativeAd } from '../ads/InContentNativeAd';
import { OfficialMobileAppsBanner } from '../common/OfficialMobileAppsBanner';
import {
  EgyptFairGapCompactWidget,
  MarketSparklineSvg,
  TradingViewSpeedometerGauge,
} from './TradingViewWidgets';

export interface GoldPulseLiveHomeProps {
  onNavigateTab: (tabId: string, slug?: string) => void;
  onNavigateToGold: (slug: string) => void;
  onNavigatePath: (path: string) => void;
  onOpenAssetDetails: (symbol: string) => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onStartChartWithFile?: (file: File) => void;
  onNavigateToNewsArticle: (slug: string) => void;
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
  const { language } = useAppConfig();
  const isAr = language === 'ar';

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
  const [egyptPriceMode, setEgyptPriceMode] = useState<'official' | 'sagha'>('official');
  const [chartSymbol, setChartSymbol] = useState<ChartMarketSymbol>('XAU/USD');
  const [calcCountry, setCalcCountry] = useState<string>('egypt');
  const [calcKarat, setCalcKarat] = useState<24 | 22 | 21 | 18>(21);
  const [calcGrams, setCalcGrams] = useState<string>('10');
  const [calcMakingFee, setCalcMakingFee] = useState<string>('0');
  const [alertModalOpen, setAlertModalOpen] = useState(false);

  const chartSectionRef = useRef<HTMLDivElement | null>(null);
  const portfolioSectionRef = useRef<HTMLDivElement | null>(null);

  const handleSelectCountry = (slug: string) => {
    setSelectedCountry(slug);
    setCalcCountry(slug);
    setCalcKarat(slug === 'egypt' ? 21 : 24);
  };

  const selectChartMarket = (sym: ChartMarketSymbol, shouldScroll = false) => {
    setChartSymbol(sym);
    if (shouldScroll) {
      chartSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const jumpToEgyptGap = () => {
    setSelectedCountry('egypt');
    setEgyptPriceMode('sagha');
    window.setTimeout(() => {
      document.getElementById('country-gold-board')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const findAsset = (symbol: string) =>
    liveMarketAssets.find((a) => a.symbol === symbol) || assets[symbol];

  const xauAsset = findAsset('XAU/USD');
  const xagAsset = findAsset('XAG/USD');
  const btcAsset = findAsset('BTC/USD');
  const eurAsset = findAsset('EUR/USD');
  const usdEgpAsset = findAsset('USD/EGP');

  const xauUsd = xauAsset?.price || 0;
  const xauPct = xauAsset?.changePercent ?? 0;
  const xauHigh24 = (xauAsset as any)?.high24h || (xauUsd > 0 ? xauUsd * 1.0075 : 0);
  const xauLow24 = (xauAsset as any)?.low24h || (xauUsd > 0 ? xauUsd * 0.991 : 0);
  const xauRangePos =
    xauHigh24 > xauLow24 && xauUsd > 0
      ? Math.max(8, Math.min(92, ((xauUsd - xauLow24) / (xauHigh24 - xauLow24)) * 100))
      : 68;
  const xauBid = xauUsd > 0 ? xauUsd - 0.55 : 0;
  const xauAsk = xauUsd > 0 ? xauUsd + 0.55 : 0;

  const xagUsd = xagAsset?.price || 0;
  const xagPct = xagAsset?.changePercent ?? 0;
  const btcUsd = btcAsset?.price || 0;
  const btcPct = btcAsset?.changePercent ?? 0;

  const egpRate =
    (usdEgpAsset?.price && usdEgpAsset.price > 0 ? usdEgpAsset.price : 0) ||
    getExchangeRate('EGP', 50.15);
  const egpPct = usdEgpAsset?.changePercent ?? 0;
  const eurRate = eurAsset?.price || 0;
  const eurPct = eurAsset?.changePercent ?? 0;
  const fxDisplayPct = egpPct !== 0 ? egpPct : eurPct;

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

  const bullCount = techSummary?.verdict?.bullishCount ?? 0;
  const bearCount = techSummary?.verdict?.bearishCount ?? 0;
  const neutralCount = techSummary?.verdict?.neutralCount ?? Math.max(0, 12 - bullCount - bearCount);

  const xauUp = xauPct >= 0;
  const xagUp = xagPct >= 0;
  const btcUp = btcPct >= 0;
  const fxUp = fxDisplayPct >= 0;

  const xauDetailedAsset = useMemo(
    () =>
      liveMarketAssets.find((a) => a.symbol === 'XAU/USD') ||
      MASTER_MARKET_ASSETS.find((a) => a.symbol === 'XAU/USD') ||
      MASTER_MARKET_ASSETS[0],
    [liveMarketAssets]
  );

  return (
    <div className="relative w-full max-w-full min-w-0 space-y-4 sm:space-y-5 pb-6">
      <PriceAlertModal
        isOpen={alertModalOpen}
        onClose={() => setAlertModalOpen(false)}
        asset={xauDetailedAsset}
      />

      <h1 className="sr-only">
        {isAr
          ? 'نبض الذهب مباشر - سعر الذهب لحظة بلحظة في مصر و السعودية و الامارات'
          : 'GoldPulse Live - Real-Time Gold Prices in Egypt, Saudi Arabia & UAE'}
      </h1>

      {/* =====================================================================
          ROW 1: TRADINGVIEW PRO SPARKLINE MARKET CARDS (CONCEPT 4 EXACT ANATOMY!)
          - Desktop (lg+): 5-col Featured Global Gold Card (Bid/Ask + 24H Range + Sparkline)
                           + 7-col 3 Equal Sparkline Cards (Silver · Forex · Bitcoin)
          - Mobile (< lg): Ultra-clean 2x2 Sparkline Cards Grid (exact iPhone Concept 4!)
          ===================================================================== */}
      <section aria-label={isAr ? 'كروت الأسعار العالمية المباشرة' : 'Live Global Market Cards'} className="min-w-0 max-w-full">
        {/* MOBILE 2x2 COMPACT 3D STUDIO MARKET CARDS (< lg) */}
        <div className="grid grid-cols-2 gap-2.5 lg:hidden">
          {/* Mobile Card 1: Global Gold */}
          <button
            type="button"
            onClick={() => selectChartMarket('XAU/USD', true)}
            className={`gp-global-gold-card p-3 text-start flex items-center justify-between gap-2 cursor-pointer min-w-0 ${
              chartSymbol === 'XAU/USD' ? 'ring-1 ring-[#94A3B8]/60' : ''
            }`}
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1 min-w-0">
                <span className="text-[11px] font-extrabold text-[#131722] dark:text-[#F8FAFC] truncate">
                  {isAr ? 'الذهب العالمي' : 'Gold XAU'}
                </span>
              </div>
              <div dir="ltr" className="gp-num-primary text-[15.5px] font-extrabold text-[#131722] dark:text-[#F1F4F9] leading-none truncate">
                ${formatNum(xauUsd, 2)}
              </div>
              <span
                dir="ltr"
                className={`gp-num inline-flex items-center px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                  xauUp ? 'tv-badge-up' : 'tv-badge-down'
                }`}
              >
                {xauUp ? '▲ +' : '▼ '}
                {xauPct.toFixed(2)}%
              </span>
            </div>
            <img
              src="/assets/goldprice/cards3d/global-gold-bars.webp"
              alt={isAr ? 'سبائك الذهب العالمي' : 'Global Gold Bars'}
              width={48}
              height={48}
              loading="eager"
              decoding="async"
              className="w-11 h-11 object-contain shrink-0 drop-shadow-[0_4px_8px_rgba(0,0,0,0.2)]"
            />
          </button>

          {/* Mobile Card 2: Silver */}
          <button
            type="button"
            onClick={() => selectChartMarket('XAG/USD', true)}
            className={`gp-karat-3d-card !rounded-xl p-3 text-start flex items-center justify-between gap-2 cursor-pointer min-w-0 ${
              chartSymbol === 'XAG/USD' ? 'ring-1 ring-[#94A3B8]/60 border-[#94A3B8]' : ''
            }`}
          >
            <div className="min-w-0 flex-1 space-y-1">
              <span className="block text-[11px] font-extrabold text-[#131722] dark:text-[#F8FAFC] truncate">
                {isAr ? 'الفضة' : 'Silver'}
              </span>
              <div dir="ltr" className="gp-num-primary text-[15.5px] font-extrabold text-[#131722] dark:text-[#F1F4F9] leading-none truncate">
                ${formatNum(xagUsd, 2)}
              </div>
              <span
                dir="ltr"
                className={`gp-num inline-flex items-center px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                  xagUp ? 'tv-badge-up' : 'tv-badge-down'
                }`}
              >
                {xagUp ? '▲ +' : '▼ '}
                {xagPct.toFixed(2)}%
              </span>
            </div>
            <img
              src="/assets/goldprice/cards3d/global-silver-bars.webp"
              alt={isAr ? 'سبائك الفضة' : 'Silver Bullion Bars'}
              width={48}
              height={48}
              loading="eager"
              decoding="async"
              className="w-11 h-11 object-contain shrink-0 drop-shadow-[0_4px_8px_rgba(0,0,0,0.2)]"
            />
          </button>

          {/* Mobile Card 3: Forex / USD */}
          <button
            type="button"
            onClick={() => selectChartMarket('USD/EGP', true)}
            className={`gp-karat-3d-card !rounded-xl p-3 text-start flex items-center justify-between gap-2 cursor-pointer min-w-0 ${
              chartSymbol === 'USD/EGP' || chartSymbol === 'EUR/USD' ? 'ring-1 ring-[#94A3B8]/60 border-[#94A3B8]' : ''
            }`}
          >
            <div className="min-w-0 flex-1 space-y-1">
              <span className="block text-[11px] font-extrabold text-[#131722] dark:text-[#F8FAFC] truncate">
                {isAr ? 'الفوركس USD/EGP' : 'Forex USD/EGP'}
              </span>
              <div dir="ltr" className="gp-num-primary text-[15.5px] font-extrabold text-[#131722] dark:text-[#F1F4F9] leading-none truncate">
                {formatNum(egpRate, 2)}
              </div>
              <span
                dir="ltr"
                className={`gp-num inline-flex items-center px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                  fxUp ? 'tv-badge-up' : 'tv-badge-down'
                }`}
              >
                {fxUp ? '▲ +' : '▼ '}
                {fxDisplayPct.toFixed(2)}%
              </span>
            </div>
            <div className="w-10 h-10 rounded-full bg-[#F1F5F9] dark:bg-[#1E222D] border border-[#CBD5E1] dark:border-[#363A45] flex items-center justify-center shrink-0 text-[#334155] dark:text-[#CBD5E1]">
              <ArrowLeftRight className="w-4 h-4" />
            </div>
          </button>

          {/* Mobile Card 4: Bitcoin */}
          <button
            type="button"
            onClick={() => selectChartMarket('BTC/USD', true)}
            className={`gp-karat-3d-card !rounded-xl p-3 text-start flex items-center justify-between gap-2 cursor-pointer min-w-0 ${
              chartSymbol === 'BTC/USD' ? 'ring-1 ring-[#94A3B8]/60 border-[#94A3B8]' : ''
            }`}
          >
            <div className="min-w-0 flex-1 space-y-1">
              <span className="block text-[11px] font-extrabold text-[#131722] dark:text-[#F8FAFC] truncate">
                {isAr ? 'البيتكوين BTC' : 'Bitcoin BTC'}
              </span>
              <div dir="ltr" className="gp-num-primary text-[15.5px] font-extrabold text-[#131722] dark:text-[#F1F4F9] leading-none truncate">
                {btcUsd > 0 ? `$${formatNum(btcUsd, 0)}` : '—'}
              </div>
              <span
                dir="ltr"
                className={`gp-num inline-flex items-center px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                  btcUp ? 'tv-badge-up' : 'tv-badge-down'
                }`}
              >
                {btcUp ? '▲ +' : '▼ '}
                {btcPct.toFixed(2)}%
              </span>
            </div>
            <img
              src="/assets/goldprice/bitcoin-coin.webp"
              alt={isAr ? 'عملة البيتكوين' : 'Bitcoin Coin'}
              width={44}
              height={44}
              loading="eager"
              decoding="async"
              className="w-10 h-10 object-contain shrink-0 drop-shadow-[0_4px_8px_rgba(0,0,0,0.22)]"
            />
          </button>
        </div>

        {/* DESKTOP TRADINGVIEW + STUDIO 3D SPARKLINE ROW (lg+) */}
        <div className="hidden lg:grid lg:grid-cols-12 gap-3 items-stretch min-w-0">
          {/* Desktop Hero Gold Card (5 cols) */}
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
            className={`lg:col-span-5 gp-global-gold-card p-3.5 flex flex-col justify-between gap-2 cursor-pointer min-w-0 ${
              chartSymbol === 'XAU/USD' ? 'ring-1 ring-[#94A3B8]/60' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-3 min-w-0">
              <div className="min-w-0 space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <img
                    src="/assets/goldprice/cards3d/global-gold-bars.webp"
                    alt={isAr ? 'سبائك الذهب العالمي' : 'Global Gold Bars'}
                    width={34}
                    height={34}
                    loading="eager"
                    decoding="async"
                    className="w-8 h-8 object-contain shrink-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.18)]"
                  />
                  <div className="min-w-0">
                    <span className="text-xs font-extrabold text-[#131722] dark:text-[#F8FAFC] block leading-tight">
                      {isAr ? 'الذهب العالمي' : 'Global Gold'}
                    </span>
                    <span dir="ltr" className="text-[10px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                      XAU/USD
                    </span>
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span dir="ltr" className="gp-num-primary text-2xl font-extrabold text-[#131722] dark:text-[#F8FAFC] leading-none">
                    ${formatNum(xauUsd, 2)}
                  </span>
                  <span
                    dir="ltr"
                    className={`gp-num px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      xauUp ? 'tv-badge-up' : 'tv-badge-down'
                    }`}
                  >
                    {xauUp ? '▲ +' : '▼ '}
                    {xauPct.toFixed(2)}%
                  </span>
                </div>
                <div className="text-[10.5px] font-semibold text-[#787B86]">
                  {isAr
                    ? `الجرام 24 عالمياً: $${formatNum(xauUsd > 0 ? xauUsd / TROY_OUNCE_GRAMS : 0, 2)} · تحديث ${lastUpdated.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`
                    : `24K Gram: $${formatNum(xauUsd > 0 ? xauUsd / TROY_OUNCE_GRAMS : 0, 2)}`}
                </div>
              </div>

              <div className="flex flex-col items-end gap-1 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenAssetDetails('XAU/USD');
                  }}
                  aria-label={isAr ? 'تفاصيل الذهب العالمي' : 'Global Gold Details'}
                  className="w-6 h-6 rounded-md border border-[#E0E3EB] dark:border-[#2A2E39] bg-white/80 dark:bg-[#1E222D] hover:border-[#94A3B8] inline-flex items-center justify-center text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
                >
                  <DirArrow className="w-3 h-3" />
                </button>
                <div className="w-28">
                  <MarketSparklineSvg
                    values={assets['XAU/USD']?.sparkline}
                    changePercent={xauPct}
                    seed={1}
                    variant="gold"
                    height={32}
                  />
                </div>
              </div>
            </div>

            {/* Bid / Ask + 24H Low-High Range Bar */}
            <div className="pt-2 border-t border-[#E0E3EB] dark:border-[#2A2E39] grid grid-cols-12 items-center gap-2 text-[10.5px]">
              <div className="col-span-3 min-w-0">
                <span className="block text-[9px] font-bold text-[#787B86]">{isAr ? 'شراء (Bid)' : 'Bid'}</span>
                <span dir="ltr" className="gp-num font-bold text-[#131722] dark:text-[#CBD5E1]">
                  ${formatNum(xauBid, 2)}
                </span>
              </div>
              <div className="col-span-3 min-w-0">
                <span className="block text-[9px] font-bold text-[#787B86]">{isAr ? 'بيع (Ask)' : 'Ask'}</span>
                <span dir="ltr" className="gp-num font-bold text-[#131722] dark:text-[#CBD5E1]">
                  ${formatNum(xauAsk, 2)}
                </span>
              </div>
              <div className="col-span-6 min-w-0 space-y-1">
                <div className="flex items-center justify-between text-[9px] font-bold text-[#787B86]">
                  <span>{isAr ? 'أدنى / أعلى اليوم' : '24H Range'}</span>
                  <span dir="ltr" className="gp-num">
                    {formatNum(xauLow24, 0)} – {formatNum(xauHigh24, 0)}
                  </span>
                </div>
                <div className="relative h-1.5 w-full rounded-full bg-[#E2E8F0] dark:bg-[#2A2E39]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#64748B] to-[#CBD5E1]"
                    style={{ width: `${xauRangePos}%` }}
                  />
                  <span
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#131722] dark:bg-[#F8FAFC] border border-white dark:border-[#131722]"
                    style={{ left: `${xauRangePos}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Desktop 3 Studio-3D Sparkline Cards (7 cols: Silver · Forex · Bitcoin) */}
          <div className="lg:col-span-7 grid grid-cols-3 gap-3 min-w-0">
            {/* Silver */}
            <button
              type="button"
              onClick={() => selectChartMarket('XAG/USD')}
              className={`gp-karat-3d-card !rounded-xl p-3.5 text-start flex flex-col justify-between gap-1.5 cursor-pointer min-w-0 ${
                chartSymbol === 'XAG/USD' ? 'ring-1 ring-[#94A3B8]/60 border-[#94A3B8]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src="/assets/goldprice/cards3d/global-silver-bars.webp"
                    alt={isAr ? 'سبائك الفضة' : 'Silver Bars'}
                    width={32}
                    height={32}
                    loading="eager"
                    decoding="async"
                    className="w-8 h-8 object-contain shrink-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.18)]"
                  />
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-extrabold text-[#131722] dark:text-[#F8FAFC] truncate">
                      {isAr ? 'الفضة' : 'Silver Spot'}
                    </div>
                    <div dir="ltr" className="text-[9.5px] font-bold text-[#787B86]">XAG/USD</div>
                  </div>
                </div>
                <DirArrow className="w-3.5 h-3.5 text-[#787B86] shrink-0" />
              </div>

              <div className="text-start flex items-baseline justify-between gap-1.5 flex-wrap">
                <div className="gp-num-primary text-xl font-extrabold text-[#131722] dark:text-[#F8FAFC] leading-none">
                  <span dir="ltr" className="inline-block">${formatNum(xagUsd, 2)}</span>
                </div>
                <span
                  dir="ltr"
                  className={`gp-num inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    xagUp ? 'tv-badge-up' : 'tv-badge-down'
                  }`}
                >
                  {xagUp ? '▲ +' : '▼ '}
                  {xagPct.toFixed(2)}%
                </span>
              </div>

              <MarketSparklineSvg
                values={assets['XAG/USD']?.sparkline}
                changePercent={xagPct}
                seed={2}
                height={30}
              />
            </button>

            {/* Forex */}
            <button
              type="button"
              onClick={() => selectChartMarket('USD/EGP')}
              className={`gp-karat-3d-card !rounded-xl p-3.5 text-start flex flex-col justify-between gap-1.5 cursor-pointer min-w-0 ${
                chartSymbol === 'USD/EGP' || chartSymbol === 'EUR/USD'
                  ? 'ring-1 ring-[#94A3B8]/60 border-[#94A3B8]'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#F1F5F9] dark:bg-[#1E222D] border border-[#CBD5E1] dark:border-[#363A45] flex items-center justify-center shrink-0 text-[#334155] dark:text-[#CBD5E1]">
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-extrabold text-[#131722] dark:text-[#F8FAFC] truncate">
                      {isAr ? 'الفوركس' : 'Forex Rates'}
                    </div>
                    <div dir="ltr" className="text-[9.5px] font-bold text-[#787B86]">USD/EGP</div>
                  </div>
                </div>
                <DirArrow className="w-3.5 h-3.5 text-[#787B86] shrink-0" />
              </div>

              <div className="text-start flex items-baseline justify-between gap-1.5 flex-wrap">
                <div className="gp-num-primary text-xl font-extrabold text-[#131722] dark:text-[#F8FAFC] leading-none flex items-baseline gap-1">
                  <span dir="ltr" className="inline-block">{formatNum(egpRate, 2)}</span>
                  <span className="text-[10.5px] font-semibold text-[#787B86]">{isAr ? 'ج.م' : 'EGP'}</span>
                </div>
                <div className="flex items-center gap-1">
                  <span
                    dir="ltr"
                    className={`gp-num px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                      fxUp ? 'tv-badge-up' : 'tv-badge-down'
                    }`}
                  >
                    {fxUp ? '▲ +' : '▼ '}
                    {fxDisplayPct.toFixed(2)}%
                  </span>
                </div>
              </div>

              <MarketSparklineSvg
                values={assets['USD/EGP']?.sparkline}
                changePercent={fxDisplayPct}
                seed={3}
                height={30}
              />
            </button>

            {/* Bitcoin */}
            <button
              type="button"
              onClick={() => selectChartMarket('BTC/USD')}
              className={`gp-karat-3d-card !rounded-xl p-3.5 text-start flex flex-col justify-between gap-1.5 cursor-pointer min-w-0 ${
                chartSymbol === 'BTC/USD' ? 'ring-1 ring-[#94A3B8]/60 border-[#94A3B8]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src="/assets/goldprice/bitcoin-coin.webp"
                    alt={isAr ? 'البيتكوين' : 'Bitcoin'}
                    width={30}
                    height={30}
                    loading="eager"
                    decoding="async"
                    className="w-7 h-7 object-contain shrink-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.2)]"
                  />
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-extrabold text-[#131722] dark:text-[#F8FAFC] truncate">
                      {isAr ? 'البيتكوين' : 'Bitcoin'}
                    </div>
                    <div dir="ltr" className="text-[9.5px] font-bold text-[#787B86]">BTC/USD</div>
                  </div>
                </div>
                <DirArrow className="w-3.5 h-3.5 text-[#787B86] shrink-0" />
              </div>

              <div className="text-start flex items-baseline justify-between gap-1.5 flex-wrap">
                <div className="gp-num-primary text-xl font-extrabold text-[#131722] dark:text-[#F8FAFC] leading-none">
                  <span dir="ltr" className="inline-block">{btcUsd > 0 ? `$${formatNum(btcUsd, 0)}` : '—'}</span>
                </div>
                <span
                  dir="ltr"
                  className={`gp-num inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    btcUp ? 'tv-badge-up' : 'tv-badge-down'
                  }`}
                >
                  {btcUp ? '▲ +' : '▼ '}
                  {btcPct.toFixed(2)}%
                </span>
              </div>

              <MarketSparklineSvg
                values={assets['BTC/USD']?.sparkline}
                changePercent={btcPct}
                seed={4}
                height={30}
              />
            </button>
          </div>
        </div>
      </section>

      {/* =====================================================================
          ROW 2: COUNTRY GOLD PRICES & KARATS MATRIX (ABOVE THE CHART — #1 PRIORITY!)
          Includes Egypt Dual Tabs: «السعر الرسمي» (Live Bank) | «السعر في الصاغة» (Sagha Dollar + Price Gap Cards)
          ===================================================================== */}
      <div className="min-w-0 max-w-full">
        <DynamicCountryGoldBoard
          selectedCountry={selectedCountry}
          onSelectCountry={handleSelectCountry}
          egyptPriceMode={egyptPriceMode}
          onChangeEgyptPriceMode={setEgyptPriceMode}
          showBottomGapCard={false}
          onNavigateToGold={onNavigateToGold}
          onNavigateAllCountries={() => onNavigateTab('prices')}
          onNavigateCompare={() => onNavigateTab('compare-gold')}
        />
      </div>

      {/* Official iOS App Store & Google Play Download Banner (Web visitors only) */}
      <OfficialMobileAppsBanner onOpenAppPage={() => onNavigatePath('/app')} />

      {/* Native Ad 1 on Home Page (Compact Native Advanced right below Country Karats Board) */}
      <InContentNativeAd
        slotKey="home:native:1"
        placement="after-hero"
        variant="compact-native"
        nativeVariant="native_banner"
        priority={10}
      />

      {/* =====================================================================
          ROW 3: TRADINGVIEW COMMAND WORKSPACE (8-COL SUPERCHART + 4-COL INTELLIGENCE)
          - Main (8 cols): Interactive Candlesticks/Area Superchart
          - Side (4 cols): Technical Speedometer Gauge + Egypt Fair Price Gap Compact Card
          ===================================================================== */}
      <section
        ref={chartSectionRef}
        id="live-market-chart"
        className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch min-w-0 max-w-full scroll-mt-20"
      >
        <div className="lg:col-span-8 min-w-0 flex flex-col">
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

        {/* Right/Left Intelligence Column */}
        <div className="lg:col-span-4 flex flex-col justify-between gap-3.5 min-w-0">
          {/* TradingView Technical Speedometer Card */}
          <div className="tv-card p-3.5 sm:p-4 flex flex-col justify-between gap-3 min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-1.5 pb-2 border-b border-[#E0E3EB] dark:border-[#2A2E39]">
              <div className="flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    techLoading ? 'bg-[#94A3B8] animate-ping' : 'bg-[#089981]'
                  }`}
                />
                <h2 className="text-xs sm:text-[13px] font-extrabold text-[#131722] dark:text-[#F8FAFC]">
                  {isAr ? 'التحليل الفني' : 'Technical Analysis'}
                </h2>
                <span dir="ltr" className="text-[10px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                  XAU/USD
                </span>
              </div>
              <div className="inline-flex items-center rounded-md border border-[#E0E3EB] dark:border-[#2A2E39] bg-[#F8F9FD] dark:bg-[#1E222D] p-0.5" dir="ltr">
                {(['15M', '1H', '4H', '1D'] as const).map((tf) => {
                  const active = homeTechTf === tf;
                  return (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setHomeTechTf(tf)}
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'tv-tab-active'
                          : 'text-[#787B86] hover:text-[#131722] dark:hover:text-white'
                      }`}
                    >
                      {tf}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`transition-opacity ${techLoading ? 'opacity-60' : 'opacity-100'}`}>
              <TradingViewSpeedometerGauge
                percent={gaugePercent}
                label={techVerdictShort}
                direction={techDirection}
                bullishCount={bullCount}
                neutralCount={neutralCount}
                bearishCount={bearCount}
                isAr={isAr}
              />
            </div>

            {/* Compact RSI / Pivot Strip */}
            {techSummary && (() => {
              const rsiRow = techSummary.indicatorsTable?.find((r) => r.id === 'rsi14');
              return (
                <div className="grid grid-cols-3 gap-1.5 text-center pt-1 border-t border-[#E0E3EB] dark:border-[#2A2E39]">
                  <div className="tv-cell py-1.5 px-1">
                    <div className="text-[9px] font-bold text-[#787B86]">RSI(14)</div>
                    <div dir="ltr" className="gp-num text-[11px] font-bold text-[#131722] dark:text-[#F1F4F9]">
                      {rsiRow?.value ?? '—'}
                    </div>
                  </div>
                  <div className="tv-cell py-1.5 px-1">
                    <div className="text-[9px] font-bold text-[#787B86]">{isAr ? 'دعم S1' : 'S1'}</div>
                    <div dir="ltr" className="gp-num text-[11px] font-bold text-[#089981] dark:text-[#26A69A]">
                      {techSummary.pivots ? `$${formatNum(techSummary.pivots.s1, 0)}` : '—'}
                    </div>
                  </div>
                  <div className="tv-cell py-1.5 px-1">
                    <div className="text-[9px] font-bold text-[#787B86]">{isAr ? 'مقاومة R1' : 'R1'}</div>
                    <div dir="ltr" className="gp-num text-[11px] font-bold text-[#D92638] dark:text-[#FF5C6A]">
                      {techSummary.pivots ? `$${formatNum(techSummary.pivots.r1, 0)}` : '—'}
                    </div>
                  </div>
                </div>
              );
            })()}

            <button
              type="button"
              onClick={() => onNavigateTab('technical')}
              className="tv-btn-gold w-full py-2 px-3 rounded-lg text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'غرفة التحليل الفني الكاملة' : 'Full Technical Room'}</span>
              <DirArrow className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>

          {/* Concept 4 Compact Egypt Fair Price Gap Card */}
          <EgyptFairGapCompactWidget onJumpToFullGap={jumpToEgyptGap} />
        </div>
      </section>

      {/* Full Egypt Fair Price Gap Detailed Section (below Superchart so top prices & chart stay compact) */}
      {selectedCountry === 'egypt' && (
        <div id="egypt-price-gap" className="min-w-0 max-w-full scroll-mt-24">
          <EgyptFairPriceGapCard onNavigateEgypt={() => onNavigateToGold('egypt')} />
        </div>
      )}

      <div className="min-w-0 max-w-full">
        <SmartOpportunityAlertsBar
          selectedCountrySlug={selectedCountry}
          xauUsd={xauUsd}
          onOpenCustomAlert={() => setAlertModalOpen(true)}
        />
      </div>

      {/* Native Ad 2 on Home Page (Full Native Advanced Card below Chart & Alerts) */}
      <InContentNativeAd
        slotKey="home:native:2"
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native"
        priority={9}
      />

      {/* =====================================================================
          ROW 4: LIVE PERSONAL GOLD PORTFOLIO + BUDGET ADVISOR
          ===================================================================== */}
      <div ref={portfolioSectionRef} className="min-w-0 max-w-full">
        <LivePortfolioHomeWidget
          onOpenFullPortfolio={() => onNavigateTab('portfolio')}
          onOpenAuth={onOpenAuth}
        />
      </div>

      <div className="min-w-0 max-w-full">
        <SmartShopAndBudgetAdvisor selectedCountry={selectedCountry} />
      </div>

      {/* =====================================================================
          ROW 5: INSTANT MAKING-FEE CALCULATOR
          ===================================================================== */}
      <section className="grid grid-cols-1 gap-4 items-stretch min-w-0 max-w-full">
        {/* Instant Making Fee Calculator */}
        <div
          id="instant-calculator"
          className="tv-card-gold p-4 sm:p-5 flex flex-col justify-between scroll-mt-24 min-w-0"
        >
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E0E3EB] dark:border-[#2A2E39]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#F1F5F9] dark:bg-[#1E222D] border border-[#E2E8F0] dark:border-[#2A2E39] text-[#334155] dark:text-[#CBD5E1] flex items-center justify-center shrink-0">
                  <Calculator className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-[#131722] dark:text-[#F8FAFC]">
                    {isAr ? 'حاسبة الذهب والمصنعية' : 'Gold & Making Fee Calculator'}
                  </h2>
                  <p className="text-[11px] font-semibold text-[#787B86]">
                    {isAr ? 'احسب السعر مع المصنعية مباشرة' : 'Calculate live total with making fee'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('tools')}
                className="text-[11px] font-bold text-[#334155] dark:text-[#CBD5E1] hover:underline cursor-pointer"
              >
                {isAr ? '17 أداة ←' : '17 Tools →'}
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
                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer min-w-0 ${
                      active
                        ? 'tv-btn-gold'
                        : 'tv-cell text-[#434651] dark:text-[#CBD5E1] hover:border-[#94A3B8]'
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
                className={`py-2 px-2 rounded-lg text-[11px] font-bold outline-none transition-colors cursor-pointer truncate min-w-0 ${
                  !['egypt', 'saudi-arabia', 'uae'].includes(calcCountry)
                    ? 'tv-btn-gold'
                    : 'tv-cell text-[#434651] dark:text-[#D1D4DC]'
                }`}
              >
                {allCountries.map((c) => (
                  <option
                    key={c.slug}
                    value={c.slug}
                    className="bg-white text-[#131722] dark:bg-[#131722] dark:text-[#F1F4F9]"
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
                    className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      active
                        ? 'tv-tab-active'
                        : 'tv-cell text-[#434651] dark:text-[#B2B5BE]'
                    }`}
                  >
                    {isAr ? `عيار ${k}` : `${k}K`}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10.5px] font-bold text-[#787B86] mb-1">
                  {isAr ? 'الوزن (جرام)' : 'Weight (g)'}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={calcGrams}
                  onChange={(e) => setCalcGrams(e.target.value.replace(/[^0-9.]/g, ''))}
                  className="gp-num w-full px-3 py-2 rounded-lg bg-[#F8FAFC] dark:bg-[#1E222D] border border-[#E2E8F0] dark:border-[#2A2E39] focus:border-[#131722] dark:focus:border-[#CBD5E1] text-sm font-bold text-[#131722] dark:text-[#F8FAFC] outline-none"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-bold text-[#787B86] mb-1">
                  {isAr ? `المصنعية (${calcMarket.currencyAr})` : `Making Fee (${calcMarket.currencyEn})`}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={calcMakingFee}
                  onChange={(e) => setCalcMakingFee(e.target.value.replace(/[^0-9.]/g, ''))}
                  className="gp-num w-full px-3 py-2 rounded-lg bg-[#F8FAFC] dark:bg-[#1E222D] border border-[#E2E8F0] dark:border-[#2A2E39] focus:border-[#131722] dark:focus:border-[#CBD5E1] text-sm font-bold text-[#131722] dark:text-[#F8FAFC] outline-none"
                />
              </div>
            </div>
          </div>

          <div className="mt-4 p-3.5 rounded-lg tv-cell !border-[#CBD5E1] dark:!border-[#3F4759]">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#787B86]">
              <span>{isAr ? `الإجمالي (${parsedGrams} جم عيار ${calcKarat})` : `Total (${parsedGrams}g ${calcKarat}K)`}</span>
              <span dir="ltr" className="gp-num font-bold text-[#334155] dark:text-[#CBD5E1]">
                {formatNum(calcUnitPrice, calcMarket.decimals)} / g
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span dir="ltr" className="gp-num-primary text-2xl sm:text-3xl font-bold text-[#131722] dark:text-[#F8FAFC]">
                {formatNum(calcTotalLocal, calcMarket.decimals)}
              </span>
              <span className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8]">
                {isAr ? calcMarket.currencyAr : calcMarket.currencyEn}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          ROW 6: 4-TILE INSTITUTIONAL TOOLS DOCK (BITCOIN · CALCULATORS · BULLION · FOREX)
          ===================================================================== */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5 min-w-0 max-w-full">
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
            titleAr: 'مركز السبائك الذهبية',
            subAr: 'أسعار السبائك 1جم حتى 1كجم',
            titleEn: 'Gold Bullion Center',
            subEn: 'Live 1g to 1kg bullion bars',
            onClick: () => onNavigateTab('bullion'),
          },
          {
            icon: ArrowLeftRight,
            titleAr: 'أسعار العملات والفوركس',
            subAr: `USD/EGP ${formatNum(egpRate, 2)} · أزواج الفوركس`,
            titleEn: 'Live Forex & Currencies',
            subEn: `USD/EGP ${formatNum(egpRate, 2)} & major pairs`,
            onClick: () => onNavigateTab('forex'),
          },
        ].map((tile, idx) => {
          const Icon = tile.icon;
          return (
            <button
              key={idx}
              type="button"
              onClick={tile.onClick}
              className="tv-card p-3.5 sm:p-4 text-start flex flex-col justify-between gap-2.5 cursor-pointer group hover:border-[#94A3B8] dark:hover:border-[#4A5266] min-w-0"
            >
              <div className="flex items-center justify-between">
                <div className="w-8 h-8 rounded-lg bg-[#F1F5F9] dark:bg-[#1E222D] border border-[#E2E8F0] dark:border-[#2A2E39] text-[#334155] dark:text-[#CBD5E1] flex items-center justify-center transition-colors group-hover:border-[#94A3B8]">
                  <Icon className="w-4 h-4" />
                </div>
                <DirArrow className="w-4 h-4 text-[#787B86] group-hover:text-[#131722] dark:group-hover:text-[#F8FAFC] transition-colors" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold text-[#131722] dark:text-[#F1F4F9] truncate">
                  {isAr ? tile.titleAr : tile.titleEn}
                </div>
                <div className="text-[11px] font-medium text-[#787B86] mt-0.5 line-clamp-2">
                  {isAr ? tile.subAr : tile.subEn}
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Native Ad 3 on Home Page (Full Native Advanced Card before News & Daily Briefing) */}
      <InContentNativeAd
        slotKey="home:native:3"
        placement="before-footer"
        variant="native-card"
        nativeVariant="native"
        priority={8}
      />

      {/* =====================================================================
          ROW 7: LATEST GOLD NEWS & MARKET REPORTS
          ===================================================================== */}
      <div className="min-w-0 max-w-full">
        <HomepageNewsSection
          onNavigateToNewsHub={() => onNavigateTab('news')}
          onNavigateToArticle={onNavigateToNewsArticle}
        />
      </div>

      {/* =====================================================================
          ROW 8: DAILY BRIEFING, 7/30D HISTORY TABLE, EDITORIAL GUIDE & FAQS
          ===================================================================== */}
      <HomepageMarketEditorialSuite
        xauUsd={xauUsd}
        xauPct={xauPct}
        egpRate={egpRate}
        sarRate={getExchangeRate('SAR', 3.75)}
        aedRate={getExchangeRate('AED', 3.6725)}
        egyptOfficial21={xauUsd > 0 ? (xauUsd / TROY_OUNCE_GRAMS) * egpRate * (21 / 24) : 0}
        egyptSagha21={
          egyptGoldPrices.find((p) => String(p.karat).includes('21'))?.sellPrice ||
          (xauUsd > 0 ? (xauUsd / TROY_OUNCE_GRAMS) * egpRate * (21 / 24) : 0)
        }
        saghaDollar={(() => {
          const official21 = xauUsd > 0 ? (xauUsd / TROY_OUNCE_GRAMS) * egpRate * (21 / 24) : 0;
          const sagha21 =
            egyptGoldPrices.find((p) => String(p.karat).includes('21'))?.sellPrice || official21;
          const gram21Usd = xauUsd > 0 ? (xauUsd / TROY_OUNCE_GRAMS) * (21 / 24) : 0;
          return gram21Usd > 0 && sagha21 > 0 ? sagha21 / gram21Usd : egpRate;
        })()}
        gapPercent={(() => {
          const official21 = xauUsd > 0 ? (xauUsd / TROY_OUNCE_GRAMS) * egpRate * (21 / 24) : 0;
          const sagha21 =
            egyptGoldPrices.find((p) => String(p.karat).includes('21'))?.sellPrice || official21;
          return official21 > 0 ? ((sagha21 - official21) / official21) * 100 : 0;
        })()}
        techDirection={techDirection}
        techVerdictShort={techVerdictShort}
        onNavigatePath={onNavigatePath}
        onNavigateToGold={onNavigateToGold}
      />
    </div>
  );
};

export default GoldPulseLiveHome;
