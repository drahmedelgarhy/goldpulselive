import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  GraduationCap,
  Maximize2,
  Newspaper,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Minus,
  ChevronLeft,
  ShieldAlert,
  Info,
  Globe,
  Compass,
  Coins,
  Bitcoin,
  Activity,
  LineChart,
  Sparkles,
  Grid,
} from 'lucide-react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { AssetMiniIcon } from '../layout/AssetMiniIcon';
import { CountrySelectorDropdown } from './CountrySelectorDropdown';
import { InContentNativeAd } from '../ads/InContentNativeAd';
import { lazyNamedWithRetry } from '../../utils/lazyWithRetry';
const RewardedGoldDirectionCard = lazyNamedWithRetry(
  () => import('./RewardedGoldDirectionCard'),
  'RewardedGoldDirectionCard'
);
import { ErrorBoundary } from '../ErrorBoundary';
import { ga4Service } from '../../services/ga4Service';
import { useGoldDirectionPulse } from '../../services/technicalSummaryService';
import { admobService } from '../../services/admobService';
import { type HomepageMarketTab } from '../../services/marketSwitcherInterstitial';
import {
  HomeForexDashboardPanel,
  HomeSilverDashboardPanel,
} from './HomeMarketSwitcherPanels';
import {
  CountryGoldApiQuote,
  TAX_STAMP_DISCLAIMER_AR,
  TROY_OUNCE_GRAMS,
  fetchCountryGoldQuote,
  fetchGlobalFxRates,
  formatCountryGoldPrice,
  getCountryBySlug,
} from '../../data/countriesData';

interface MobileHomeRedesignProps {
  onNavigateTab: (tabId: string, slug?: string) => void;
  onOpenSearch?: () => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onOpenAssetDetails: (symbol: string) => void;
  onOpenAllSections?: () => void;
  onNavigateGlobalGold?: () => void;
  onNavigateBitcoin?: () => void;
  isAndroidAppMode?: boolean;
}

const ALL_KARATS = [
  { key: '24', karat: '24K', labelAr: 'عيار 24', labelEn: '24K', purity: '999.9', ratio: 1 },
  {
    key: '21',
    karat: '21K',
    labelAr: 'عيار 21',
    labelEn: '21K',
    purity: '875',
    ratio: 21 / 24,
    isHighlighted21k: true,
  },
  { key: '22', karat: '22K', labelAr: 'عيار 22', labelEn: '22K', purity: '916.7', ratio: 22 / 24 },
  { key: '18', karat: '18K', labelAr: 'عيار 18', labelEn: '18K', purity: '750', ratio: 18 / 24 },
  { key: '14', karat: '14K', labelAr: 'عيار 14', labelEn: '14K', purity: '585', ratio: 14 / 24 },
  { key: '12', karat: '12K', labelAr: 'عيار 12', labelEn: '12K', purity: '500', ratio: 12 / 24 },
  { key: '9', karat: '9K', labelAr: 'عيار 9', labelEn: '9K', purity: '375', ratio: 9 / 24 },
];

export const MobileHomeRedesign: React.FC<MobileHomeRedesignProps> = ({
  onNavigateTab,
  onOpenAuth,
  onOpenAssetDetails,
  onOpenAllSections,
  onNavigateGlobalGold,
  onNavigateBitcoin,
  isAndroidAppMode = false,
}) => {
  const { assets, liveMarketAssets, egyptGoldPrices, getExchangeRate, refreshData, isLoading } = useMarketData();
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';

  const [heroSlide, setHeroSlide] = useState(0);
  // Gold selected by default in the 3-market interactive switcher (Gold | Silver | Forex)
  const [activeMarket, setActiveMarket] = useState<HomepageMarketTab>('gold');
  const [selectedSlug, setSelectedSlug] = useState<string>('egypt');
  const { direction: goldDirection } = useGoldDirectionPulse(true);

  const handleSelectHomepageMarket = (nextMarket: HomepageMarketTab) => {
    if (nextMarket === activeMarket) return;
    setActiveMarket(nextMarket);
  };

  // Do NOT preload Interstitial blindly on cold boot (avoids wasted requests during cold-start AppOpen 180s cooldown);
  // marketSwitcherInterstitial & navigationInterstitialCoordinator preload just-in-time on real user engagement.
  const [apiQuote, setApiQuote] = useState<CountryGoldApiQuote | null>(null);
  const [apiFxRates, setApiFxRates] = useState<Record<string, number> | null>(null);
  const [priceDelayedNotice, setPriceDelayedNotice] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setPriceDelayedNotice(true), 4500);
    return () => window.clearTimeout(timer);
  }, []);

  const selectedCountry = useMemo(
    () => getCountryBySlug(selectedSlug) || getCountryBySlug('egypt')!,
    [selectedSlug]
  );
  const isEgypt = selectedCountry.slug === 'egypt';

  // Fetch genuine USD-based FX & country gold pricing (never converting from Egypt EGP)
  useEffect(() => {
    let cancelled = false;
    setApiQuote(null);

    fetchCountryGoldQuote(selectedCountry.slug).then((q) => {
      if (!cancelled && q) setApiQuote(q);
    });
    ga4Service.trackGoldPriceView(selectedCountry.slug, '21K', selectedCountry.currencyCode);

    if (!isEgypt) {
      fetchGlobalFxRates().then((rates) => {
        if (!cancelled && rates) setApiFxRates(rates);
      });
    }

    return () => {
      cancelled = true;
    };
  }, [selectedCountry.slug, isEgypt]);

  const ssrLive =
    (typeof window !== 'undefined' && (window as any).__GP_SSR_INIT__?.liveMarket) || null;
  const detailedXau = liveMarketAssets.find((a) => a.symbol === 'XAU/USD');
  const rawGoldSpot =
    (detailedXau?.price && detailedXau.price > 500 ? detailedXau.price : 0) ||
    (assets['XAU/USD']?.price && assets['XAU/USD'].price > 500 ? assets['XAU/USD'].price : 0) ||
    Number(ssrLive?.xauUsd || 0);
  const goldChange = detailedXau?.changePercent ?? assets['XAU/USD']?.changePercent ?? 0;

  const usdEgpAsset = assets['USD/EGP'];
  const usdEgpRate =
    (usdEgpAsset?.price && usdEgpAsset.price > 0 ? usdEgpAsset.price : 0) ||
    getExchangeRate('EGP', 0);
  const usdEgpChange = usdEgpAsset?.changePercent ?? 0;

  const btcAsset = assets['BTC/USD'];
  const btcPrice = btcAsset?.price && btcAsset.price > 0 ? btcAsset.price : 0;
  const btcChange = btcAsset?.changePercent ?? 0;

  const xagAsset = assets['XAG/USD'];
  const xagPrice =
    (xagAsset?.price && xagAsset.price > 5 ? xagAsset.price : 0) || Number(ssrLive?.xagUsd || 0);
  const xagChange = xagAsset?.changePercent ?? 0;

  const apiSpotUsd = apiQuote?.spotUsd && apiQuote.spotUsd > 500 ? apiQuote.spotUsd : 0;
  const effectiveSpotUsd = !isEgypt
    ? apiSpotUsd || rawGoldSpot
    : rawGoldSpot > 500
      ? rawGoldSpot
      : apiSpotUsd;
  const goldSpot = effectiveSpotUsd;

  const effectiveFxRate = useMemo(() => {
    if (isEgypt) {
      return assets['USD/EGP']?.price || getExchangeRate('EGP', 50.15);
    }
    if (apiQuote?.fxRate && apiQuote.fxRate > 0) {
      return apiQuote.fxRate;
    }
    const code = selectedCountry.currencyCode.toUpperCase();
    if (code === 'USD') return 1.0;
    if (apiFxRates?.[code] && apiFxRates[code] > 0) {
      return apiFxRates[code];
    }
    return getExchangeRate(code, selectedCountry.defaultExchangeRate);
  }, [isEgypt, assets, getExchangeRate, selectedCountry, apiQuote, apiFxRates]);

  const gram24SpotLocal = (effectiveSpotUsd * effectiveFxRate) / TROY_OUNCE_GRAMS;

  const formatSignedPct = (pct: number) => `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`;

  const karatPrices = useMemo(() => {
    return ALL_KARATS.map((spec) => {
      if (isEgypt) {
        const match = egyptGoldPrices.find(
          (item) => String(item.karat || '').replace(/[^0-9]/g, '') === spec.key
        );
        const buy = match?.buyPrice
          ? Math.round(match.buyPrice)
          : Math.round(gram24SpotLocal * spec.ratio);
        const sell = match?.sellPrice
          ? Math.round(match.sellPrice)
          : Math.round(gram24SpotLocal * spec.ratio + Math.max(12, Math.round(25 * spec.ratio)));
        return {
          ...spec,
          buy,
          sell,
        };
      }

      // Non-Egypt country: strictly XAU/USD spot * country USD FX rate
      const apiKarat = apiQuote?.karats?.[spec.karat];
      const midPrice =
        apiKarat?.price && apiKarat.price > 0 ? apiKarat.price : gram24SpotLocal * spec.ratio;
      const buy =
        apiKarat?.buy && apiKarat.buy > 0 ? apiKarat.buy : midPrice * 0.9965;
      const sell =
        apiKarat?.sell && apiKarat.sell > 0 ? apiKarat.sell : midPrice * 1.0035;

      return {
        ...spec,
        buy,
        sell,
      };
    });
  }, [isEgypt, egyptGoldPrices, gram24SpotLocal, apiQuote]);

  const mobileFeaturedKarats = useMemo(() => {
    const order = ['24', '21', '18', '14'];
    return order
      .map((key) => karatPrices.find((k) => k.key === key))
      .filter((k): k is (typeof karatPrices)[number] => Boolean(k));
  }, [karatPrices]);
  const karat21 = karatPrices.find((k) => k.key === '21') || karatPrices[1];
  const goldPound =
    !isEgypt && apiQuote?.goldPoundLocal && apiQuote.goldPoundLocal > 0
      ? apiQuote.goldPoundLocal
      : karat21.buy * 8;
  const poundChangeAmount = (goldPound * goldChange) / 100;
  const isGoldUp = goldChange >= 0;

  const taxDisclaimerText = t('taxDisclaimer', {
    defaultValue: TAX_STAMP_DISCLAIMER_AR,
  });

  // Verified live SVG sparkline points from engine (never synthetic)
  const goldSparkline = assets['XAU/USD']?.sparkline;
  const hasRealChartPts = Array.isArray(goldSparkline) && goldSparkline.length >= 4;
  const chartPaths = useMemo(() => {
    if (!hasRealChartPts) return null;
    const vals = goldSparkline as number[];
    const min = Math.min(...vals) - 1;
    const max = Math.max(...vals) + 1;
    const span = max - min || 1;
    const width = 160;
    const height = 46;
    const pts = vals.map((v, idx) => {
      const x = (idx / (vals.length - 1)) * width;
      const y = height - 6 - ((v - min) / span) * (height - 12);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const line = `M ${pts.join(' L ')}`;
    const area = `${line} L ${width},${height} L 0,${height} Z`;
    const last = pts[pts.length - 1].split(',');
    return {
      line,
      area,
      endX: Number(last[0]),
      endY: Number(last[1]),
    };
  }, [hasRealChartPts, goldSparkline]);

  const heroSlides = [
    {
      titleTopAr: 'منصة أسعار الذهب',
      titleGoldAr: 'في مصر',
      titleRestAr: ' والعالم',
      titleEn: 'GoldPulse Live — Egypt & Global',
      subtitleAr: 'منصة عالمية • تحديث لحظي • GoldPulse Live',
      subtitleEn: 'Global Platform • Real-Time • GoldPulse Live',
      ctaAr: 'عرض الأسعار الآن',
      ctaEn: 'View Prices Now',
      tab: 'prices',
      primaryImg: '/assets/goldprice/gold-bullion-weights-sm.webp',
      backdropImg: '/assets/goldprice/processed/earth-globe-clean-sm.webp',
    },
    {
      titleTopAr: 'المعادن النفيسة',
      titleGoldAr: 'والأونصة',
      titleRestAr: ' العالمية',
      titleEn: 'Global Bullion & Spot Gold',
      subtitleAr: 'تغطية مباشرة لبورصات الذهب والفضة',
      subtitleEn: 'Direct global gold & silver feeds',
      ctaAr: 'استكشف الأسواق',
      ctaEn: 'Explore Markets',
      tab: 'signals',
      primaryImg: '/assets/goldprice/processed/golden-bull-clean-sm.webp',
      backdropImg: '/assets/goldprice/processed/earth-globe-clean-sm.webp',
    },
    {
      titleTopAr: 'الجنيه الذهب',
      titleGoldAr: 'والسبائك',
      titleRestAr: ' في مصر',
      titleEn: 'Egyptian Pound & Bullion',
      subtitleAr: 'حساب دقيق لجميع الأعيرة بالمصنعية',
      subtitleEn: 'All 7 karats & bullion premiums',
      ctaAr: 'أسعار مصر الآن',
      ctaEn: 'Egypt Gold Now',
      tab: 'egypt-gold',
      primaryImg: '/assets/goldprice/egyptian-gold-pound-sm.webp',
      backdropImg: '/assets/goldprice/pyramids-sphinx-sm.webp',
    },
  ];

  const activeHero = heroSlides[heroSlide];

  const handleOpenSelectedCountry = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    onNavigateTab('gold', selectedCountry.slug);
  };

  return (
    <div className="w-full max-w-md mx-auto space-y-2.5 select-none overflow-x-clip">
      {/* 1. BALANCED MOBILE HERO BANNER */}
      <section className="goldprice-panel relative overflow-hidden p-3.5 sm:p-4">
        <div className="pointer-events-none absolute -top-12 -left-10 w-40 h-40 rounded-full bg-[radial-gradient(circle,rgba(212,215,222,0.09)_0%,transparent_70%)]" />
        <div className="pointer-events-none absolute -bottom-10 right-0 w-36 h-36 rounded-full bg-[radial-gradient(circle,rgba(201,162,75,0.14)_0%,transparent_70%)]" />

        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="relative z-10 flex items-center justify-between gap-2.5 min-h-[118px]"
        >
          {/* Primary Copy & Inline Action Column (~62% width so Arabic/English titles never wrap awkwardly) */}
          <div className={`flex-1 min-w-0 ${isAr ? 'text-right' : 'text-left'} space-y-1.5`}>
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#16130C] border border-[#C9A24B]/30 max-w-full">
              <span className="w-1.5 h-1.5 rounded-full bg-[#DFBE6F] shrink-0" />
              <span className="text-[10px] font-bold text-[#DFBE6F] truncate">
                {isAr ? activeHero.subtitleAr : activeHero.subtitleEn}
              </span>
            </div>

            <h1 className="text-[18px] min-[380px]:text-[20px] font-black text-[#F5F6F8] leading-[1.24] tracking-tight">
              {isAr ? (
                <>
                  <span className="block">{activeHero.titleTopAr}</span>
                  <span className="goldprice-text-gradient">{activeHero.titleGoldAr}</span>
                  <span>{activeHero.titleRestAr}</span>
                </>
              ) : (
                activeHero.titleEn
              )}
            </h1>

            <div className="pt-0.5">
              <button
                type="button"
                onClick={() =>
                  activeHero.tab === 'egypt-gold'
                    ? onNavigateTab('gold', 'egypt')
                    : onNavigateTab(activeHero.tab)
                }
                className="goldprice-btn-gold inline-flex items-center justify-center gap-1.5 h-8.5 px-3.5 rounded-xl text-[11.5px] font-black cursor-pointer active:scale-95 transition max-w-full"
              >
                <TrendingUp className="w-3.5 h-3.5 text-[#050506] shrink-0" />
                <span className="truncate">{isAr ? activeHero.ctaAr : activeHero.ctaEn}</span>
              </button>
            </div>
          </div>

          {/* Sculpted Bullion & Globe Artwork Column (~36% width, unclipped & balanced) */}
          <div dir="ltr" className="relative w-[106px] min-[360px]:w-[118px] sm:w-[130px] h-[108px] shrink-0 flex items-center justify-center">
            <img
              src={activeHero.backdropImg}
              alt=""
              width={92}
              height={92}
              decoding="async"
              className="absolute right-1 top-0 w-20 min-[360px]:w-22 h-20 min-[360px]:h-22 object-contain opacity-75 pointer-events-none"
            />
            <img
              src={activeHero.primaryImg}
              alt="GoldPulse Live Bullion"
              width={124}
              height={96}
              decoding="async"
              className="relative z-10 w-25 min-[360px]:w-28 h-20 min-[360px]:h-22 object-contain translate-y-2 transition-transform duration-300"
            />
          </div>
        </div>

        {/* Sleek Pill Carousel Indicators */}
        <div dir="ltr" className="relative z-10 flex items-center justify-center gap-1.5 mt-2 pt-1">
          {heroSlides.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setHeroSlide(idx)}
              aria-label={`Slide ${idx + 1}`}
              className="p-1 cursor-pointer flex items-center justify-center"
            >
              <span
                className={`block rounded-full transition-all duration-200 ${
                  heroSlide === idx
                    ? 'w-4 h-1.5 bg-[#DFBE6F]'
                    : 'w-1.5 h-1.5 bg-[#8A8F99]/50 hover:bg-[#D4D7DE]'
                }`}
              />
            </button>
          ))}
        </div>
      </section>

      {/* Homepage Ad #1: Native / In-Content Ad immediately below Hero Slider & before BTC/XAU/XAG strip */}
      <ErrorBoundary silentOnError>
        <InContentNativeAd
          slotKey="home:after-hero"
          placement="after-hero"
          variant="compact-native"
          nativeVariant="native_banner"
          priority={11}
        />
      </ErrorBoundary>

      {/* Non-blocking live-data retry notice if spot feed is delayed/unavailable */}
      {priceDelayedNotice && goldSpot <= 0 && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="rounded-2xl bg-[#111217] border border-[#C9A24B]/40 px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
        >
          <span className="text-[#D4D7DE] font-semibold leading-snug">
            {isAr
              ? 'جارٍ الاتصال بمزود أسعار الذهب الحية — اضغط للتحديث إذا كان الاتصال بطيئاً.'
              : 'Connecting to live gold price feed — tap Retry if your network is slow.'}
          </span>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void refreshData()}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-[11px] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Retry'}</span>
          </button>
        </div>
      )}

      {/* 2. INTERACTIVE 3-MARKET SWITCHER (Gold [Default] | Silver | Forex — ZERO Reload / ZERO Page Leave) */}
      <section
        dir={isAr ? 'rtl' : 'ltr'}
        data-testid="mobile-market-switcher"
        role="tablist"
        aria-label={isAr ? 'اختيار السوق المباشر' : 'Live Market Switcher'}
        className="grid grid-cols-3 gap-2"
      >
        {/* 1. GOLD — Default Active */}
        <button
          type="button"
          role="tab"
          aria-selected={activeMarket === 'gold'}
          data-testid="market-switcher-gold"
          onClick={() => handleSelectHomepageMarket('gold')}
          className={`goldprice-card min-w-0 p-2.5 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 ${
            activeMarket === 'gold'
              ? 'goldprice-card-gold ring-1 ring-[#DFBE6F]/65 shadow-[0_6px_20px_rgba(201,162,75,0.22)]'
              : 'opacity-85 hover:opacity-100 hover:border-[#C9A24B]/40'
          }`}
        >
          <div className="flex items-center gap-1 min-w-0">
            <AssetMiniIcon symbol="XAU/USD" size={15} />
            <span className={`text-[10.5px] font-black truncate ${activeMarket === 'gold' ? 'text-[#F8E7B9]' : 'text-[#DFBE6F]'}`}>
              {isAr ? 'الذهب' : 'Gold'}
            </span>
          </div>
          <span className="text-[12.5px] sm:text-[13px] font-bold text-[#F5F6F8] gp-num font-mono mt-1 tabular-nums truncate max-w-full" dir="ltr">
            {goldSpot > 0
              ? `$${goldSpot.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : '—'}
          </span>
          <span
            dir="ltr"
            className={`text-[9.5px] font-semibold mt-0.5 gp-num tabular-nums ${
              isGoldUp ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {goldSpot > 0 ? `${isGoldUp ? '▲' : '▼'} ${formatSignedPct(goldChange)}` : 'XAU/USD'}
          </span>
        </button>

        {/* 2. SILVER */}
        <button
          type="button"
          role="tab"
          aria-selected={activeMarket === 'silver'}
          data-testid="market-switcher-silver"
          onClick={() => handleSelectHomepageMarket('silver')}
          className={`goldprice-card min-w-0 p-2.5 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 ${
            activeMarket === 'silver'
              ? 'bg-gradient-to-br from-[#1B1F28] via-[#12151C] to-[#0B0D12] border-[#C8D0DC]/65 ring-1 ring-[#C8D0DC]/45 shadow-[0_6px_18px_rgba(200,208,220,0.16)]'
              : 'opacity-85 hover:opacity-100 hover:border-[#C8D0DC]/40'
          }`}
        >
          <div className="flex items-center gap-1 min-w-0">
            <AssetMiniIcon symbol="XAG/USD" size={15} />
            <span className={`text-[10.5px] font-black truncate ${activeMarket === 'silver' ? 'text-[#F5F6F8]' : 'text-[#D4D7DE]'}`}>
              {isAr ? 'الفضة' : 'Silver'}
            </span>
          </div>
          <span className="text-[12.5px] sm:text-[13px] font-bold text-[#F5F6F8] gp-num font-mono mt-1 tabular-nums truncate max-w-full" dir="ltr">
            {xagPrice > 0
              ? `$${xagPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : '—'}
          </span>
          <span
            dir="ltr"
            className={`text-[9.5px] font-semibold mt-0.5 gp-num tabular-nums ${
              xagChange >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {xagPrice > 0 ? `${xagChange >= 0 ? '▲' : '▼'} ${formatSignedPct(xagChange)}` : 'XAG/USD'}
          </span>
        </button>

        {/* 3. FOREX (Replaces Bitcoin in these 3 switcher cards; Bitcoin pages elsewhere remain intact) */}
        <button
          type="button"
          role="tab"
          aria-selected={activeMarket === 'forex'}
          data-testid="market-switcher-forex"
          onClick={() => handleSelectHomepageMarket('forex')}
          className={`goldprice-card min-w-0 p-2.5 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 ${
            activeMarket === 'forex'
              ? 'bg-gradient-to-br from-[#0F1E1A] via-[#0D1415] to-[#090C0E] border-emerald-400/60 ring-1 ring-emerald-400/40 shadow-[0_6px_18px_rgba(16,185,129,0.16)]'
              : 'opacity-85 hover:opacity-100 hover:border-emerald-400/40'
          }`}
        >
          <div className="flex items-center gap-1 min-w-0">
            <Globe className={`w-3.5 h-3.5 shrink-0 ${activeMarket === 'forex' ? 'text-emerald-300' : 'text-emerald-400/80'}`} />
            <span className={`text-[10px] font-black truncate ${activeMarket === 'forex' ? 'text-emerald-200' : 'text-[#D4D7DE]'}`}>
              {isAr ? 'الفوركس' : 'Forex'}
            </span>
          </div>
          <span className="text-[12.5px] sm:text-[13px] font-bold text-[#F5F6F8] gp-num font-mono mt-1 tabular-nums truncate max-w-full" dir="ltr">
            {usdEgpRate > 0 ? usdEgpRate.toFixed(2) : '—'}
          </span>
          <span
            dir="ltr"
            className={`text-[9px] font-semibold mt-0.5 gp-num tabular-nums truncate max-w-full ${
              usdEgpChange >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {usdEgpRate > 0 ? `USD/EGP ${usdEgpChange >= 0 ? '▲' : '▼'}` : 'Forex FX'}
          </span>
        </button>
      </section>

      {/* 3. INTERACTIVE MARKET DASHBOARD PANEL (Gold / Silver / Forex) */}
      <section
        data-testid="mobile-gold-prices-section"
        data-active-market={activeMarket}
        className="gp-mobile-gold-prices goldprice-panel relative p-3 sm:p-3.5 space-y-2.5"
      >
        {/* 6.1 MOVED DISCLAIMER BAR — Directly ABOVE "أسعار الذهب في مصر" Header */}
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          data-testid="home-market-disclaimer-bar"
          className="relative z-20 space-y-1.5"
        >
          <div className="gp-mobile-tax-notice px-2.5 py-1.5 rounded-xl bg-[#111217]/90 border border-white/8 flex items-center justify-center gap-1.5 text-[10px] font-bold text-[#C8CBD2] text-center">
            <ShieldAlert className="w-3.5 h-3.5 text-[#C9A24B] shrink-0" />
            <span>{taxDisclaimerText}</span>
          </div>
          <div
            data-testid="mobile-sagha-gap-notice"
            className="gp-mobile-sagha-gap-card rounded-xl px-2.5 py-2 flex items-start gap-2 text-start"
          >
            <span className="mt-0.5 w-4.5 h-4.5 rounded-lg bg-[#C9A24B]/14 border border-[#C9A24B]/30 flex items-center justify-center shrink-0">
              <Info className="w-3 h-3 text-[#DFBE6F]" aria-hidden="true" />
            </span>
            <p className="text-[10.5px] leading-[1.55] font-medium text-[#D4D7DE]">
              {isAr ? (
                <>
                  الأسعار المعروضة هي الأسعار الرسمية العالمية، وقد تزيد الأسعار بمبلغ من{' '}
                  <span className="gp-mobile-sagha-gap-highlight">
                    <span className="gp-mg-num-sub">100</span> إلى{' '}
                    <span className="gp-mg-num-sub">250</span> جنيهًا
                  </span>
                  ، عبارة عن فجوة سعرية تضيفها الصاغة إلى الأسعار الحقيقية.
                </>
              ) : (
                <>
                  Displayed prices reflect official global spot rates and may increase by{' '}
                  <span className="gp-mobile-sagha-gap-highlight">
                    <span className="gp-mg-num-sub">100</span> to{' '}
                    <span className="gp-mg-num-sub">250</span> EGP
                  </span>
                  , representing a local market spread added by gold shops above true spot rates.
                </>
              )}
            </p>
          </div>
        </div>

        {/* Dynamic Panel Header based on Active Market (Gold | Silver | Forex) */}
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="relative z-30 flex items-center justify-between gap-1.5 pb-2 border-b border-white/10"
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {activeMarket === 'forex' ? (
              <Globe className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : activeMarket === 'silver' ? (
              <AssetMiniIcon symbol="XAG/USD" size={20} className="shrink-0" />
            ) : isEgypt ? (
              <AssetMiniIcon symbol="USD/EGP" size={20} className="shrink-0" />
            ) : (
              <span
                className="w-5 h-5 rounded-full bg-[#111217] border border-white/12 flex items-center justify-center text-xs leading-none shrink-0"
                aria-hidden="true"
              >
                {selectedCountry.flag}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <h2
                data-testid="home-market-panel-heading"
                className="text-[13.5px] min-[380px]:text-[15px] font-black text-[#F5F6F8] leading-snug"
              >
                {activeMarket === 'silver'
                  ? isAr
                    ? `أسعار الفضة في ${selectedCountry.nameAr}`
                    : `Silver Prices in ${selectedCountry.nameEn}`
                  : activeMarket === 'forex'
                    ? isAr
                      ? 'أسعار الفوركس | Forex'
                      : 'Forex Exchange Rates'
                    : isAr
                      ? `أسعار الذهب في ${selectedCountry.nameAr}`
                      : `Gold Prices in ${selectedCountry.nameEn}`}
              </h2>
              <p className="text-[9.5px] font-semibold text-[#8A8F99] truncate">
                {activeMarket === 'forex'
                  ? isAr
                    ? 'أسعار صرف العملات الأجنبية والعربية مباشر'
                    : 'Live international & regional FX rates'
                  : activeMarket === 'silver'
                    ? isAr
                      ? 'عيارات الفضة (999، 925، 958، 900، 800) والسبائك'
                      : 'Live Silver purities (999–800) & bullion bars'
                    : isEgypt
                      ? isAr
                        ? 'تحديث فوري ولحظي على مدار اليوم'
                        : 'Real-time updates all day'
                      : isAr
                      ? (
                          <>
                            بورصة XAU/USD • <span className="gp-mg-num-sub" dir="ltr">1$ = {effectiveFxRate < 2 ? effectiveFxRate.toFixed(3) : effectiveFxRate.toFixed(2)} {selectedCountry.currencyCode}</span>
                          </>
                        )
                      : (
                          <>
                            XAU/USD • <span className="gp-mg-num-sub" dir="ltr">1$ = {effectiveFxRate < 2 ? effectiveFxRate.toFixed(3) : effectiveFxRate.toFixed(2)} {selectedCountry.currencyCode}</span>
                          </>
                        )}
              </p>
            </div>
          </div>

          {activeMarket !== 'forex' && (
            <div className="flex items-center gap-1 shrink-0">
              <CountrySelectorDropdown
                selectedSlug={selectedCountry.slug}
                onSelectCountry={setSelectedSlug}
                compact
                align="end"
              />
              <button
                type="button"
                onClick={() => onNavigateTab('tools')}
                aria-label={isAr ? 'حاسبة الذهب' : 'Gold Calculator'}
                className="w-8 h-8 rounded-xl bg-[#111217] border border-white/12 hover:border-[#C9A24B]/50 text-[#DFBE6F] hover:text-[#F5F6F8] flex items-center justify-center cursor-pointer shrink-0 transition"
              >
                <Calculator className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Active Market Body: Gold (Default) | Silver | Forex */}
        {activeMarket === 'silver' ? (
          <HomeSilverDashboardPanel
            selectedCountrySlug={selectedCountry.slug}
            effectiveFxRate={effectiveFxRate}
            compact
            onNavigateSilverPage={() => onNavigateTab('silver', selectedCountry.slug)}
          />
        ) : activeMarket === 'forex' ? (
          <HomeForexDashboardPanel
            compact
            onOpenAssetDetails={onOpenAssetDetails}
            onNavigateForexPage={() => onNavigateTab('forex')}
          />
        ) : (
        <>

        {/* 2 Columns x 2 Rows Karat Grid — Strictly: Row 1 (24K, 21K), Row 2 (18K, 14K) */}
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          data-testid="mobile-karat-grid"
          className="relative z-10 grid grid-cols-2 gap-2.5"
        >
          {mobileFeaturedKarats.map((item) => {
            const is21k = Boolean(item.isHighlighted21k);
            const formattedSell =
              item.sell > 0
                ? formatCountryGoldPrice(
                    item.sell,
                    selectedCountry.currencyCode,
                    selectedCountry.currencyDecimals
                  )
                : '—';
            const formattedBuy =
              item.buy > 0
                ? formatCountryGoldPrice(
                    item.buy,
                    selectedCountry.currencyCode,
                    selectedCountry.currencyDecimals
                  )
                : '—';

            return (
              <button
                key={item.key}
                type="button"
                data-testid={`mobile-karat-card-${item.key}`}
                data-karat={item.key}
                data-sell-value={item.sell}
                data-buy-value={item.buy}
                onClick={() => handleOpenSelectedCountry()}
                className={`${
                  is21k
                    ? 'goldprice-card-21k-3d rounded-[15px]'
                    : 'goldprice-card rounded-[15px]'
                } min-w-0 p-2.5 min-[390px]:p-3 text-start flex flex-col justify-between gap-2 cursor-pointer active:scale-[0.98] transition`}
              >
                {/* Card Top: Karat Label & Calm Primary Indicator for 21K */}
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <AssetMiniIcon symbol="XAU/USD" size={14} className="shrink-0" />
                    <span
                      className={`text-[12px] min-[390px]:text-[13px] font-bold truncate ${
                        is21k ? 'text-[#E6CE8A]' : 'text-[#E5E7EC]'
                      }`}
                    >
                      {isAr ? (
                        <>
                          عيار <span className="gp-mg-num-sub">{item.key}</span>
                        </>
                      ) : (
                        <span className="gp-mg-num-sub">{item.labelEn}</span>
                      )}
                    </span>
                  </div>
                  {is21k ? (
                    <span className="px-1.5 py-0.5 rounded-md bg-[#C9A24B]/18 border border-[#C9A24B]/40 text-[9px] font-bold text-[#DFBE6F] shrink-0">
                      {isAr ? 'الأكثر تداولاً' : 'Primary'}
                    </span>
                  ) : (
                    <span className="text-[9.5px] text-[#8A8F99] gp-mg-num-sub shrink-0" dir="ltr">
                      {item.purity}
                    </span>
                  )}
                </div>

                {/* Main Prominent Price (Roboto 700 + tabular-nums + currency code) */}
                <div className="flex items-baseline justify-between gap-1 min-w-0 py-0.5">
                  <span
                    dir="ltr"
                    data-testid={`mobile-karat-main-price-${item.key}`}
                    className={`gp-mg-num-main text-[19px] min-[390px]:text-[21px] leading-none truncate ${
                      is21k ? 'gp-mg-k21-main text-[#F8E7B9]' : 'text-[#F5F6F8]'
                    }`}
                  >
                    {formattedSell}
                  </span>
                  <span
                    dir="ltr"
                    className={`gp-mg-num-sub text-[10px] shrink-0 ${
                      is21k ? 'text-[#DFBE6F]' : 'text-[#9CA3AF]'
                    }`}
                  >
                    {selectedCountry.currencyCode}
                  </span>
                </div>

                {/* Balanced Sell & Buy Breakdown (Fixed Order Across Every Card: Sell then Buy) */}
                <div
                  className={`grid grid-cols-2 gap-1.5 pt-2 border-t ${
                    is21k ? 'border-[#C9A24B]/28' : 'border-white/10'
                  }`}
                >
                  <div
                    className={`rounded-lg px-1.5 py-1 flex flex-col items-start min-w-0 ${
                      is21k ? 'bg-[#C9A24B]/[0.09]' : 'bg-white/[0.03]'
                    }`}
                  >
                    <span className="text-[9.5px] font-semibold text-[#9CA3AF] leading-tight">
                      {isAr ? 'سعر البيع' : 'Sell'}
                    </span>
                    <span
                      dir="ltr"
                      data-testid={`mobile-karat-sell-${item.key}`}
                      className={`gp-mg-num-sub text-[11.5px] min-[390px]:text-[12px] leading-snug mt-0.5 truncate max-w-full ${
                        is21k ? 'text-[#F5F6F8]' : 'text-[#E5E7EC]'
                      }`}
                    >
                      {formattedSell}
                    </span>
                  </div>

                  <div
                    className={`rounded-lg px-1.5 py-1 flex flex-col items-start min-w-0 ${
                      is21k ? 'bg-[#C9A24B]/[0.09]' : 'bg-white/[0.03]'
                    }`}
                  >
                    <span className="text-[9.5px] font-semibold text-[#9CA3AF] leading-tight">
                      {isAr ? 'سعر الشراء' : 'Buy'}
                    </span>
                    <span
                      dir="ltr"
                      data-testid={`mobile-karat-buy-${item.key}`}
                      className={`gp-mg-num-sub text-[11.5px] min-[390px]:text-[12px] leading-snug mt-0.5 truncate max-w-full ${
                        is21k ? 'text-[#DFBE6F]' : 'text-[#C8CBD2]'
                      }`}
                    >
                      {formattedBuy}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Full Country Page Link (Hosts Remaining Karats 22K, 12K, 9K with Full Data Intact) */}
        <a
          href={`/gold-prices/${selectedCountry.slug}`}
          data-testid="mobile-full-country-link"
          onClick={handleOpenSelectedCountry}
          className="relative z-10 w-full px-3 py-2 rounded-[14px] bg-[#111217] border border-white/10 hover:border-[#C9A24B]/50 flex items-center justify-between gap-2 text-[11px] cursor-pointer transition"
        >
          <span className="text-[#9CA3AF] font-semibold truncate">
            {isAr ? (
              <>
                باقي العيارات (<span className="gp-mg-num-sub text-[#D4D7DE]">22</span>،{' '}
                <span className="gp-mg-num-sub text-[#D4D7DE]">12</span>،{' '}
                <span className="gp-mg-num-sub text-[#D4D7DE]">9</span>)
              </>
            ) : (
              <>
                More karats (<span className="gp-mg-num-sub text-[#D4D7DE]">22K, 12K, 9K</span>)
              </>
            )}
          </span>
          <span className="inline-flex items-center gap-0.5 text-[11px] font-black text-[#DFBE6F] shrink-0">
            <span>
              {isAr
                ? `صفحة ${selectedCountry.nameAr} الكاملة`
                : `Full ${selectedCountry.nameEn} Page`}
            </span>
            <ChevronLeft className={`w-3.5 h-3.5 ${isAr ? '' : 'rotate-180'}`} />
          </span>
        </a>
        </>
        )}
      </section>

      {/* 3.5 SILVER PRICES & GLOBAL GOLD SPOT CARDS */}
      <section dir={isAr ? 'rtl' : 'ltr'} className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onNavigateTab('silver', selectedCountry.slug)}
          className="goldprice-card min-w-0 p-2.5 text-start flex flex-col justify-between gap-1 cursor-pointer transition hover:border-[#C9A24B]/45"
        >
          <div className="flex items-center justify-between gap-1.5 w-full">
            <span className="flex items-center gap-1.5 min-w-0">
              <AssetMiniIcon symbol="XAG/USD" size={16} className="shrink-0" />
              <span className="text-[11px] font-black text-[#F5F6F8] truncate">
                {isAr ? 'أسعار الفضة اليوم' : 'Silver Prices'}
              </span>
            </span>
            <ChevronLeft className={`w-3.5 h-3.5 text-[#8A8F99] shrink-0 ${isAr ? '' : 'rotate-180'}`} />
          </div>
          <div dir="ltr" className="text-[14px] font-medium gp-num font-mono text-[#F5F6F8] tabular-nums truncate">
            {xagPrice > 0
              ? `${formatCountryGoldPrice(
                  (xagPrice * effectiveFxRate) / TROY_OUNCE_GRAMS,
                  selectedCountry.currencyCode,
                  2
                )} ${selectedCountry.currencyCode}/g`
              : '—'}
          </div>
          <div dir="ltr" className="text-[9.5px] gp-num font-mono font-medium text-[#B0B5BF] truncate">
            {xagPrice > 0 ? `XAG $${xagPrice.toFixed(2)} (${formatSignedPct(xagChange)})` : 'XAG/USD'}
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            onNavigateGlobalGold ? onNavigateGlobalGold() : onOpenAssetDetails('XAU/USD')
          }
          className="goldprice-card min-w-0 p-2.5 text-start flex flex-col justify-between gap-1 cursor-pointer transition hover:border-[#C9A24B]/45"
        >
          <div className="flex items-center justify-between gap-1.5 w-full">
            <span className="flex items-center gap-1.5 min-w-0">
              <Globe className="w-4 h-4 text-[#DFBE6F] shrink-0" />
              <span className="text-[11px] font-semibold text-[#F5F6F8] truncate">
                {isAr ? 'السعر العالمي للذهب' : 'Global Gold Price'}
              </span>
            </span>
            <ChevronLeft className={`w-3.5 h-3.5 text-[#8A8F99] shrink-0 ${isAr ? '' : 'rotate-180'}`} />
          </div>
          <div dir="ltr" className="text-[14px] font-medium gp-num font-mono text-[#DFBE6F] tabular-nums truncate">
            {goldSpot > 0 ? `$${goldSpot.toLocaleString('en-US', { maximumFractionDigits: 2 })}` : '—'}
          </div>
          <div dir="ltr" className="text-[9.5px] gp-num font-mono font-medium text-[#B0B5BF] truncate">
            {goldSpot > 0
              ? `24K $${(goldSpot / TROY_OUNCE_GRAMS).toFixed(2)}/g (${formatSignedPct(goldChange)})`
              : 'XAU/USD'}
          </div>
        </button>
      </section>

      {/* Homepage Ad #2: Native / In-Content Ad after Global Gold & Silver cards and directly before Gold Pound Card */}
      <ErrorBoundary silentOnError>
        <InContentNativeAd
          slotKey="home:before-gold-pound"
          placement="before-gold-pound"
          variant="native-card"
          nativeVariant="native"
          priority={9}
        />
      </ErrorBoundary>

      {/* 4. DEDICATED GOLD POUND CARD (8g 21K in Selected Country Currency) */}
      <section
        onClick={() => handleOpenSelectedCountry()}
        className="goldprice-panel goldprice-panel-gold relative p-3 sm:p-3.5 cursor-pointer group overflow-hidden"
      >
        <div dir="ltr" className="flex items-center justify-between gap-2">
          <div className="w-15 sm:w-18 h-13 sm:h-15 shrink-0 flex items-center justify-center relative">
            <div className="absolute inset-0 bg-[radial-gradient(circle,rgba(201,162,75,0.20)_0%,transparent_70%)] rounded-full" />
            <img
              src="/assets/goldprice/egyptian-gold-pound-sm.webp"
              alt={isAr ? 'الجنيه الذهب' : 'Gold Pound'}
              width={72}
              height={58}
              loading="lazy"
              decoding="async"
              className="relative z-10 w-15 sm:w-18 h-13 sm:h-15 object-contain group-hover:scale-105 transition-transform"
            />
          </div>

          <div dir={isAr ? 'rtl' : 'ltr'} className="flex-1 min-w-0 text-center">
            <div className="flex items-center justify-center gap-1 text-[11.5px] sm:text-[12px] font-black text-[#F5F6F8]">
              <span className="truncate">
                {isAr
                  ? `الجنيه الذهب (${selectedCountry.nameAr})`
                  : `Gold Pound (${selectedCountry.nameEn})`}
              </span>
              <AssetMiniIcon symbol="XAU/USD" size={14} className="shrink-0" />
            </div>
            <div
              className="text-[18.5px] sm:text-[21px] font-semibold goldprice-text-gradient gp-num gp-num-primary font-mono leading-tight mt-0.5 tabular-nums truncate"
              dir="ltr"
            >
              {goldPound > 0
                ? formatCountryGoldPrice(
                    goldPound,
                    selectedCountry.currencyCode,
                    selectedCountry.currencyDecimals
                  )
                : '—'}
            </div>
            <div className="text-[9.5px] sm:text-[10px] font-semibold gp-mixed-num text-[#B0B5BF] truncate">
              {isAr
                ? `${selectedCountry.currencyNameAr} (8 جرام عيار 21)`
                : `${selectedCountry.currencyCode} (8g • 21K)`}
            </div>
          </div>

          <div className="shrink-0">
            <div
              dir="ltr"
              className={`px-2 py-1.5 rounded-xl border text-center ${
                isGoldUp
                  ? 'bg-[#16130C] border-[#C9A24B]/40 text-[#DFBE6F]'
                  : 'bg-[#141418] border-white/15 text-[#D4D7DE]'
              }`}
            >
              <div className="text-[10.5px] font-medium gp-num font-mono tabular-nums">
                {isGoldUp ? '▲' : '▼'} {formatSignedPct(goldChange)}
              </div>
              <div className="text-[9.5px] font-medium gp-num font-mono tabular-nums opacity-90">
                ({poundChangeAmount >= 0 ? '+' : ''}
                {formatCountryGoldPrice(
                  Math.abs(poundChangeAmount),
                  selectedCountry.currencyCode,
                  selectedCountry.currencyDecimals
                ).replace(/^/, poundChangeAmount < 0 ? '-' : '')})
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. 4 QUICK SERVICE BUTTONS ROW */}
      <section dir="ltr" className="grid grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => onNavigateTab('tools')}
          className="goldprice-card min-w-0 p-2.5 flex flex-col items-center justify-center text-center cursor-pointer transition group"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#171820] to-[#0B0B0F] border border-[#C9A24B]/30 flex items-center justify-center mb-1.5 group-hover:scale-105 transition-transform">
            <Calculator className="w-4 h-4 text-[#DFBE6F]" />
          </div>
          <span className="text-[9.5px] sm:text-[10px] font-extrabold text-[#D4D7DE] leading-tight truncate max-w-full">
            {isAr ? 'حاسبة الذهب' : 'Calculator'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('academy')}
          className="goldprice-card min-w-0 p-2.5 flex flex-col items-center justify-center text-center cursor-pointer transition group"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#171820] to-[#0B0B0F] border border-[#C9A24B]/30 flex items-center justify-center mb-1.5 group-hover:scale-105 transition-transform">
            <GraduationCap className="w-4 h-4 text-[#DFBE6F]" />
          </div>
          <span className="text-[9.5px] sm:text-[10px] font-extrabold text-[#D4D7DE] leading-tight truncate max-w-full">
            {isAr ? 'الأكاديمية' : 'Academy'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('signals')}
          className="goldprice-card min-w-0 p-2.5 flex flex-col items-center justify-center text-center cursor-pointer transition group"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#171820] to-[#0B0B0F] border border-[#C9A24B]/30 flex items-center justify-center mb-1.5 group-hover:scale-105 transition-transform">
            <TrendingUp className="w-4 h-4 text-[#DFBE6F]" />
          </div>
          <span className="text-[9.5px] sm:text-[10px] font-extrabold text-[#D4D7DE] leading-tight truncate max-w-full">
            {isAr ? 'تحليل الأسواق' : 'Markets'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('news')}
          className="goldprice-card min-w-0 p-2.5 flex flex-col items-center justify-center text-center cursor-pointer transition group"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#171820] to-[#0B0B0F] border border-[#C9A24B]/30 flex items-center justify-center mb-1.5 group-hover:scale-105 transition-transform">
            <Newspaper className="w-4 h-4 text-[#DFBE6F]" />
          </div>
          <span className="text-[9.5px] sm:text-[10px] font-extrabold text-[#D4D7DE] leading-tight truncate max-w-full">
            {isAr ? 'أخبار الذهب' : 'Gold News'}
          </span>
        </button>
      </section>

      {/* 6. LIVE GOLD CHART WIDGET CARD (isolated so chart errors never affect gold prices) */}
      <ErrorBoundary compact fallbackTitle={isAr ? 'تعذر عرض الرسم البياني المصغر حالياً' : 'Chart preview temporarily unavailable'}>
      <section
        onClick={() => onOpenAssetDetails('XAU/USD')}
        className="goldprice-panel p-3 sm:p-3.5 cursor-pointer group hover:border-[#C9A24B]/45 transition"
      >
        <div dir="ltr" className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
          <span className="p-1 rounded-lg bg-[#111217] border border-white/12 text-[#B0B5BF] group-hover:text-[#F5F6F8]">
            <Maximize2 className="w-3.5 h-3.5" />
          </span>
          <h3 className="text-[12px] sm:text-[12.5px] font-black text-[#F5F6F8]">
            {isAr ? 'الرسم البياني للذهب (XAU/USD)' : 'Gold Price Chart (XAU/USD)'}
          </h3>
        </div>

        <div dir="ltr" className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/assets/goldprice/gold-silver-bullion-sm.webp"
              alt="Gold Spot"
              width={48}
              height={44}
              loading="lazy"
              decoding="async"
              className="w-11 h-10 sm:w-12 sm:h-11 object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[16px] sm:text-[17px] font-semibold text-[#F5F6F8] gp-num gp-num-primary font-mono leading-tight tabular-nums truncate">
                {goldSpot > 0
                  ? goldSpot.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })
                  : '—'}
              </div>
              <div
                className={`text-[10.5px] sm:text-[11px] font-medium gp-num font-mono tabular-nums ${
                  isGoldUp ? 'text-[#DFBE6F]' : 'text-[#B0B5BF]'
                }`}
              >
                {formatSignedPct(goldChange)}
              </div>
            </div>
          </div>

          <div className="flex-1 max-w-[160px] h-12 min-w-0 flex items-center justify-end">
            {chartPaths ? (
              <svg viewBox="0 0 160 46" preserveAspectRatio="none" className="w-full h-full overflow-visible">
                <defs>
                  <linearGradient id="mobileChartGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={isGoldUp ? '#C9A24B' : '#B0B5BF'} stopOpacity="0.38" />
                    <stop offset="100%" stopColor={isGoldUp ? '#C9A24B' : '#B0B5BF'} stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={chartPaths.area} fill="url(#mobileChartGrad)" />
                <path
                  d={chartPaths.line}
                  fill="none"
                  stroke={isGoldUp ? '#DFBE6F' : '#D4D7DE'}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx={chartPaths.endX}
                  cy={chartPaths.endY}
                  r="3.2"
                  fill="#E6CE8A"
                  stroke="#050506"
                  strokeWidth="1.2"
                />
              </svg>
            ) : (
              <div className="flex flex-col items-end gap-0.5 w-full">
                <svg viewBox="0 0 160 16" className="w-full h-4">
                  <line x1="0" y1="8" x2="160" y2="8" stroke="rgba(212,215,222,0.22)" strokeWidth="1.5" strokeDasharray="3 3" />
                  <circle cx="155" cy="8" r="2.8" fill="#C9A24B" />
                </svg>
                <span dir={isAr ? 'rtl' : 'ltr'} className="text-[9.5px] font-semibold text-[#8A8F99]">
                  {isAr ? 'بانتظار نقاط الرسم' : 'Awaiting plot pts'}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>
      </ErrorBoundary>

      {/* 7. ADDITIONAL PLATFORM FUNCTIONS, TECHNICAL ANALYSIS, CRYPTO, SIGNALS & AI CHART */}
      <section dir={isAr ? 'rtl' : 'ltr'} className="goldprice-panel p-3 sm:p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
          <h3 className="text-[12.5px] sm:text-[13px] font-black text-[#F5F6F8]">
            {isAr ? 'الوظائف السريعة والتحليل والعملات والإشارات' : 'Quick Tools, Analysis, Crypto & Signals'}
          </h3>
          {onOpenAllSections && (
            <button
              type="button"
              onClick={onOpenAllSections}
              className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[#DFBE6F] cursor-pointer"
            >
              <Grid className="w-3 h-3" />
              <span>{isAr ? 'جميع الأقسام' : 'All Sections'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('technical')}
            className="goldprice-card min-w-0 p-2.5 flex items-center gap-2 text-start cursor-pointer"
          >
            <Compass className="w-4 h-4 text-[#DFBE6F] shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[11.5px] font-black text-[#F5F6F8] truncate">
                {isAr ? 'التحليل الفني' : 'Technical Analysis'}
              </div>
              <div className="text-[9.5px] text-[#8A8F99] truncate">
                {isAr ? 'المؤشرات والدعوم والمقاومات' : 'Live Indicators & Pivots'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('crypto-hub')}
            className="goldprice-card min-w-0 p-2.5 flex items-center gap-2 text-start cursor-pointer"
          >
            <Coins className="w-4 h-4 text-[#DFBE6F] shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[11.5px] font-black text-[#F5F6F8] truncate">
                {isAr ? 'العملات المشفرة' : 'Cryptocurrencies'}
              </div>
              <div className="text-[9.5px] text-[#8A8F99] truncate">BTC • ETH • SOL</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => (onNavigateBitcoin ? onNavigateBitcoin() : onOpenAssetDetails('BTC/USD'))}
            className="goldprice-card min-w-0 p-2.5 flex items-center gap-2 text-start cursor-pointer"
          >
            <Bitcoin className="w-4 h-4 text-[#DFBE6F] shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[11.5px] font-black text-[#F5F6F8] truncate">
                {isAr ? 'البيتكوين' : 'Bitcoin'}
              </div>
              <div dir="ltr" className="text-[9.5px] gp-num font-mono text-[#D4D7DE] truncate">
                {btcPrice > 0 ? `$${btcPrice.toLocaleString('en-US', { maximumFractionDigits: 0 })}` : 'BTC/USD'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('signals')}
            className="goldprice-card min-w-0 p-2.5 flex items-center gap-2 text-start cursor-pointer"
          >
            <Activity className="w-4 h-4 text-[#DFBE6F] shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[11.5px] font-black text-[#F5F6F8] truncate">
                {isAr ? 'إشارات التداول' : 'Trading Signals'}
              </div>
              <div className="text-[9.5px] text-[#8A8F99] truncate">
                {isAr ? 'الأهداف ونقاط الدخول' : 'Live Entries & Targets'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('chart-analyst')}
            className="goldprice-card min-w-0 p-2.5 flex items-center gap-2 text-start cursor-pointer"
          >
            <LineChart className="w-4 h-4 text-[#DFBE6F] shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[11.5px] font-black text-[#F5F6F8] truncate">
                {isAr ? 'تحليل الشارت' : 'Chart Analysis'}
              </div>
              <div className="text-[9.5px] text-[#8A8F99] truncate">
                {isAr ? 'قراءة الشارت بالذكاء الاصطناعي' : 'AI Chart Workspace'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('chart-analyst')}
            className="goldprice-card-21k-3d rounded-[14px] min-w-0 p-2.5 flex items-center gap-2 text-start cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#F2DF9F] shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[11.5px] font-black text-[#F5F6F8] truncate">
                {isAr ? 'الذهب صعود أم هبوط؟' : 'Gold: Up or Down?'}
              </div>
              <div className="text-[9.5px] font-extrabold text-[#DFBE6F] flex items-center gap-1 truncate">
                {goldDirection === 'bullish' ? (
                  <>
                    <TrendingUp className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span className="text-emerald-300">{isAr ? 'صعود ▲ • AI' : 'Bullish ▲ • AI'}</span>
                  </>
                ) : goldDirection === 'bearish' ? (
                  <>
                    <TrendingDown className="w-3 h-3 text-rose-400 shrink-0" />
                    <span className="text-rose-300">{isAr ? 'هبوط ▼ • AI' : 'Bearish ▼ • AI'}</span>
                  </>
                ) : (
                  <>
                    <Minus className="w-3 h-3 text-[#DFBE6F] shrink-0" />
                    <span>{isAr ? 'تحليل الاتجاه • AI' : 'AI Direction'}</span>
                  </>
                )}
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Single-Video Rewarded Gold Direction Analysis Card */}
      <React.Suspense fallback={<div className="min-h-[168px]" aria-hidden="true" />}>
        <RewardedGoldDirectionCard
          compact
          onOpenTechnicalAnalysis={() => onNavigateTab('technical')}
        />
      </React.Suspense>
    </div>
  );
};
