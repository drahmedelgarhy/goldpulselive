import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bitcoin,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Coins,
  Compass,
  Globe,
  Grid,
  LineChart,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  Store,
  TrendingDown,
  TrendingUp,
  X,
  Minus,
} from 'lucide-react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig, useTheme } from '../../providers/AppConfigProvider';
import {
  ALL_COUNTRIES,
  PRIORITY_COUNTRY_SLUGS,
  TROY_OUNCE_GRAMS,
  fetchCountryGoldQuote,
  getCountryBySlug,
  type CountryGoldApiQuote,
} from '../../data/countriesData';
import { safeGetLocalStorage, safeSetLocalStorage } from '../../utils/safeStorage';
import { useGoldDirectionPulse } from '../../services/technicalSummaryService';
import { admobService } from '../../services/admobService';
import { InContentNativeAd } from '../ads/InContentNativeAd';
import { RewardedGoldDirectionCard } from './RewardedGoldDirectionCard';

const PREFERRED_COUNTRY_KEY = 'gp_preferred_country_slug';

export interface AndroidAppHomeDashboardProps {
  onDashboardNavigate: (params: {
    tileKey: string;
    targetRouteType: string;
    perform: () => void;
  }) => void;
  onNavigateTab: (tabId: string, slug?: string) => void;
  onNavigateCountryGold: (slug: string) => void;
  onNavigateGlobalGold: () => void;
  onNavigateBitcoin: () => void;
  onOpenAllSections: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

export const AndroidAppHomeDashboard: React.FC<AndroidAppHomeDashboardProps> = ({
  onDashboardNavigate,
  onNavigateTab,
  onNavigateCountryGold,
  onNavigateGlobalGold,
  onNavigateBitcoin,
  onOpenAllSections,
  onOpenAuth,
}) => {
  const { assets, liveMarketAssets, egyptGoldPrices, getExchangeRate, refreshData, isLoading } =
    useMarketData();
  const { language } = useAppConfig();
  const { resolvedTheme } = useTheme();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';

  const [selectedCountrySlug, setSelectedCountrySlug] = useState<string>(() => {
    const saved = safeGetLocalStorage(PREFERRED_COUNTRY_KEY);
    return saved && getCountryBySlug(saved) ? saved : 'egypt';
  });
  const [countryQuote, setCountryQuote] = useState<CountryGoldApiQuote | null>(null);
  const [isCountrySheetOpen, setIsCountrySheetOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');

  const selectedCountry = useMemo(
    () => getCountryBySlug(selectedCountrySlug) || getCountryBySlug('egypt')!,
    [selectedCountrySlug]
  );

  // Lightweight single quote fetch for selected country
  useEffect(() => {
    let cancelled = false;
    fetchCountryGoldQuote(selectedCountry.slug)
      .then((q) => {
        if (!cancelled && q) setCountryQuote(q);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [selectedCountry.slug]);

  // Do NOT preload Interstitial blindly on cold boot (avoids wasted requests during cold-start AppOpen 180s cooldown);
  // onDashboardTileTransition preloads just-in-time on real tile engagement near cooldown eligibility.

  const { direction: goldDirection, score: goldScore } = useGoldDirectionPulse(true);

  const detailedXau = liveMarketAssets.find((a) => a.symbol === 'XAU/USD');
  const ssrLive =
    (typeof window !== 'undefined' && (window as any).__GP_SSR_INIT__?.liveMarket) || null;
  const xauPrice =
    (detailedXau?.price && detailedXau.price > 500 ? detailedXau.price : 0) ||
    (assets['XAU/USD']?.price && assets['XAU/USD'].price > 500 ? assets['XAU/USD'].price : 0) ||
    Number(ssrLive?.xauUsd || 0);
  const xauChange = detailedXau?.changePercent ?? assets['XAU/USD']?.changePercent ?? 0;

  const btcAsset = assets['BTC/USD'] || liveMarketAssets.find((a) => a.symbol === 'BTC/USD');
  const btcPrice = btcAsset?.price && btcAsset.price > 0 ? btcAsset.price : 0;
  const btcChange = btcAsset?.changePercent ?? 0;

  const local21kPrice = useMemo(() => {
    if (selectedCountry.slug === 'egypt') {
      const match21 = egyptGoldPrices.find(
        (item) => String(item.karat || '').replace(/[^0-9]/g, '') === '21'
      );
      if (match21?.sellPrice && match21.sellPrice > 0) {
        return Math.round(match21.sellPrice);
      }
    }
    const spotUsd =
      countryQuote?.spotUsd && countryQuote.spotUsd > 500 ? countryQuote.spotUsd : xauPrice;
    if (!spotUsd || spotUsd <= 0) return 0;
    const fx =
      selectedCountry.slug === 'egypt'
        ? assets['USD/EGP']?.price || getExchangeRate('EGP', 50.15)
        : countryQuote?.fxRate && countryQuote.fxRate > 0
          ? countryQuote.fxRate
          : selectedCountry.currencyCode === 'USD'
            ? 1
            : getExchangeRate(selectedCountry.currencyCode, selectedCountry.defaultExchangeRate);
    return ((spotUsd * fx) / TROY_OUNCE_GRAMS) * (21 / 24);
  }, [selectedCountry, egyptGoldPrices, countryQuote, xauPrice, assets, getExchangeRate]);

  const formatLocal21k = (val: number): string => {
    if (!val || val <= 0) return '—';
    const decimals = selectedCountry.currencyDecimals ?? (val >= 500 ? 0 : 2);
    return val.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  };

  const formatSignedPct = (pct: number): string => `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`;

  const trendBadge =
    goldDirection === 'bullish'
      ? {
          text: isAr ? 'صعود ▲' : 'Bullish ▲',
          cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
          Icon: TrendingUp,
        }
      : goldDirection === 'bearish'
        ? {
            text: isAr ? 'هبوط ▼' : 'Bearish ▼',
            cls: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
            Icon: TrendingDown,
          }
        : {
            text: goldDirection === 'neutral' ? (isAr ? 'محايد ◆' : 'Neutral ◆') : (isAr ? 'مباشر •' : 'Live •'),
            cls: 'bg-[#C9A24B]/15 text-[#DFBE6F] border-[#C9A24B]/35',
            Icon: Minus,
          };
  const TrendIcon = trendBadge.Icon;
  const ArrowDirIcon = isAr ? ChevronLeft : ChevronRight;

  const priorityCountries = useMemo(
    () =>
      PRIORITY_COUNTRY_SLUGS.map((s) => getCountryBySlug(s)).filter(
        (c): c is NonNullable<ReturnType<typeof getCountryBySlug>> => Boolean(c)
      ),
    []
  );

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return ALL_COUNTRIES;
    return ALL_COUNTRIES.filter(
      (c) =>
        c.nameAr.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.currencyCode.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q)
    );
  }, [countrySearch]);

  const handleSelectCountryAndGo = (slug: string) => {
    setSelectedCountrySlug(slug);
    safeSetLocalStorage(PREFERRED_COUNTRY_KEY, slug);
    setIsCountrySheetOpen(false);
    setCountrySearch('');
    onDashboardNavigate({
      tileKey: `gold/${slug}`,
      targetRouteType: 'gold',
      perform: () => onNavigateCountryGold(slug),
    });
  };

  const tiles = [
    {
      id: 'select-country',
      testId: 'app-tile-country',
      titleAr: 'اختيار دولتك',
      titleEn: 'Select Your Country',
      subtitleAr: `${selectedCountry.flag} ${selectedCountry.nameAr} • عيار 21`,
      subtitleEn: `${selectedCountry.flag} ${selectedCountry.nameEn} • 21K`,
      metric:
        local21kPrice > 0
          ? `${formatLocal21k(local21kPrice)} ${isAr ? selectedCountry.symbolNative : selectedCountry.currencyCode}`
          : isAr
            ? 'اختر الدولة'
            : 'Pick Country',
      metricCls: 'text-[#DFBE6F]',
      Icon: MapPin,
      featuredGold: false,
      onClick: () => setIsCountrySheetOpen(true),
    },
    {
      id: 'global-gold',
      testId: 'app-tile-global-gold',
      titleAr: 'سعر الذهب عالميًا',
      titleEn: 'Global Gold Price',
      subtitleAr: 'الأونصة الفورية XAU/USD',
      subtitleEn: 'Live Spot Ounce XAU/USD',
      metric: xauPrice > 0 ? `$${xauPrice.toLocaleString('en-US', { maximumFractionDigits: 2 })}` : '—',
      badge: xauPrice > 0 ? formatSignedPct(xauChange) : undefined,
      badgeCls:
        xauChange >= 0
          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
          : 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      metricCls: 'text-[#F5F6F8]',
      Icon: Globe,
      featuredGold: false,
      onClick: () =>
        onDashboardNavigate({
          tileKey: 'prices/gold-spot',
          targetRouteType: 'market-asset',
          perform: onNavigateGlobalGold,
        }),
    },
    {
      id: 'technical',
      testId: 'app-tile-technical',
      titleAr: 'التحليل الفني',
      titleEn: 'Technical Analysis',
      subtitleAr: 'المؤشرات والدعوم والمقاومات',
      subtitleEn: 'Live Indicators & S/R Levels',
      metric: trendBadge.text,
      badge: goldScore !== null ? `${goldScore > 0 ? '+' : ''}${goldScore}` : undefined,
      badgeCls: trendBadge.cls,
      metricCls:
        goldDirection === 'bullish'
          ? 'text-emerald-300'
          : goldDirection === 'bearish'
            ? 'text-rose-300'
            : 'text-[#DFBE6F]',
      Icon: Compass,
      featuredGold: false,
      onClick: () =>
        onDashboardNavigate({
          tileKey: 'technical',
          targetRouteType: 'technical',
          perform: () => onNavigateTab('technical'),
        }),
    },
    {
      id: 'cryptocurrencies',
      testId: 'app-tile-crypto',
      titleAr: 'العملات المشفرة',
      titleEn: 'Cryptocurrencies',
      subtitleAr: 'أسعار السوق الرقمي مباشر',
      subtitleEn: 'Live Crypto Market Hub',
      metric: 'BTC • ETH • SOL',
      metricCls: 'text-[#D4D7DE]',
      Icon: Coins,
      featuredGold: false,
      onClick: () =>
        onDashboardNavigate({
          tileKey: 'crypto-hub',
          targetRouteType: 'crypto-hub',
          perform: () => onNavigateTab('crypto-hub'),
        }),
    },
    {
      id: 'bitcoin',
      testId: 'app-tile-bitcoin',
      titleAr: 'البيتكوين',
      titleEn: 'Bitcoin',
      subtitleAr: 'سعر BTC/USD لحظة بلحظة',
      subtitleEn: 'Real-Time BTC/USD Spot',
      metric: btcPrice > 0 ? `$${btcPrice.toLocaleString('en-US', { maximumFractionDigits: 0 })}` : 'BTC/USD',
      badge: btcPrice > 0 ? formatSignedPct(btcChange) : undefined,
      badgeCls:
        btcChange >= 0
          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
          : 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      metricCls: 'text-[#F5F6F8]',
      Icon: Bitcoin,
      featuredGold: false,
      onClick: () =>
        onDashboardNavigate({
          tileKey: 'cryptocurrencies/bitcoin',
          targetRouteType: 'crypto-coin',
          perform: onNavigateBitcoin,
        }),
    },
    {
      id: 'signals',
      testId: 'app-tile-signals',
      titleAr: 'إشارات التداول',
      titleEn: 'Trading Signals',
      subtitleAr: 'نقاط الدخول والأهداف المباشرة',
      subtitleEn: 'Live Entries, TP & SL',
      metric: isAr ? 'مباشر • XAU' : 'Live • XAU',
      metricCls: 'text-[#DFBE6F]',
      Icon: Activity,
      featuredGold: false,
      onClick: () =>
        onDashboardNavigate({
          tileKey: 'signals',
          targetRouteType: 'signals',
          perform: () => onNavigateTab('signals'),
        }),
    },
    {
      id: 'chart-analyst',
      testId: 'app-tile-chart',
      titleAr: 'تحليل الشارت',
      titleEn: 'Chart Analysis',
      subtitleAr: 'قراءة الشارت بالذكاء الاصطناعي',
      subtitleEn: 'Upload & Analyze Any Chart',
      metric: isAr ? 'محلل الشارت AI' : 'AI Workspace',
      metricCls: 'text-[#D4D7DE]',
      Icon: LineChart,
      featuredGold: false,
      onClick: () =>
        onDashboardNavigate({
          tileKey: 'chart-analyst',
          targetRouteType: 'chart-analyst',
          perform: () => onNavigateTab('chart-analyst'),
        }),
    },
    {
      id: 'gold-up-or-down',
      testId: 'app-tile-gold-direction',
      titleAr: 'الذهب صعود أم هبوط؟',
      titleEn: 'Gold: Up or Down?',
      subtitleAr: 'تحليل الشارت بالذكاء الاصطناعي',
      subtitleEn: 'AI Chart Direction & Verdict',
      metric: trendBadge.text,
      badge: 'AI',
      badgeCls: 'bg-[#050506]/70 text-[#DFBE6F] border-[#DFBE6F]/45',
      metricCls:
        goldDirection === 'bullish'
          ? 'text-emerald-300'
          : goldDirection === 'bearish'
            ? 'text-rose-300'
            : 'text-[#F2DF9F]',
      Icon: Sparkles,
      featuredGold: true,
      onClick: () =>
        onDashboardNavigate({
          tileKey: 'chart-analyst',
          targetRouteType: 'chart-analyst',
          perform: () => onNavigateTab('chart-analyst'),
        }),
    },
  ];

  return (
    <section
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="android-app-home-dashboard"
      aria-label={isAr ? 'لوحة تطبيق نبض الذهب مباشر السريعة' : 'GoldPulse Live Quick App Dashboard'}
      className="w-full max-w-2xl mx-auto space-y-3 pb-2 select-none"
    >
      {/* 1. Compact Live Gold & Country Status Strip */}
      <div className="goldprice-panel px-3.5 py-3 rounded-2xl border border-[#C9A24B]/30 flex items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() =>
            onDashboardNavigate({
              tileKey: `gold/${selectedCountry.slug}`,
              targetRouteType: 'gold',
              perform: () => onNavigateCountryGold(selectedCountry.slug),
            })
          }
          className="flex items-center gap-2.5 min-w-0 text-start cursor-pointer group"
        >
          <span className="text-2xl leading-none shrink-0">{selectedCountry.flag}</span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-[#8A8F99] truncate">
                {isAr ? `ذهب 21 • ${selectedCountry.nameAr}` : `21K • ${selectedCountry.nameEn}`}
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            </div>
            <p className="text-sm sm:text-base font-mono font-black text-[#F5F6F8] truncate" dir="ltr">
              {local21kPrice > 0
                ? `${formatLocal21k(local21kPrice)} ${selectedCountry.currencyCode}`
                : '—'}
            </p>
          </div>
        </button>

        <div className="h-8 w-px bg-white/10 shrink-0" />

        <div className="flex items-center gap-2 min-w-0">
          <div className="text-end min-w-0">
            <span className="block text-[10px] font-mono font-bold text-[#8A8F99]">XAU/USD</span>
            <div className="flex items-center justify-end gap-1" dir="ltr">
              <span className="text-xs sm:text-sm font-mono font-black text-[#DFBE6F]">
                {xauPrice > 0 ? `$${xauPrice.toLocaleString('en-US', { maximumFractionDigits: 1 })}` : '—'}
              </span>
              {xauPrice > 0 && (
                <span
                  className={`text-[10px] font-mono font-bold ${
                    xauChange >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatSignedPct(xauChange)}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => refreshData()}
            aria-label={isAr ? 'تحديث الأسعار' : 'Refresh live prices'}
            className="w-8 h-8 rounded-xl bg-[#111217] hover:bg-[#171820] border border-white/10 hover:border-[#C9A24B]/45 flex items-center justify-center text-[#C9A24B] shrink-0 cursor-pointer active:scale-95 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 2. Core 8-Tile App Navigation Grid */}
      <div
        data-testid="android-dashboard-grid"
        className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3"
      >
        {tiles.map((tile) => {
          const TileIcon = tile.Icon;
          return (
            <button
              key={tile.id}
              type="button"
              data-testid={tile.testId}
              onClick={tile.onClick}
              className={`relative min-w-0 min-h-[104px] p-3 rounded-2xl text-start flex flex-col justify-between gap-2 transition-all duration-150 active:scale-[0.98] cursor-pointer overflow-hidden ${
                tile.featuredGold
                  ? 'goldprice-card-21k-3d border-[#DFBE6F]/65'
                  : 'goldprice-card hover:border-[#C9A24B]/45'
              }`}
            >
              <div className="flex items-start justify-between gap-1.5 w-full min-w-0">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                    tile.featuredGold
                      ? 'bg-[#C9A24B]/22 border-[#DFBE6F]/55 text-[#F2DF9F]'
                      : isLight
                        ? 'bg-[#F6EFE0] border-[#DECDA9] text-[#8F6516]'
                        : 'bg-[#171821] border-white/10 text-[#C9A24B]'
                  }`}
                >
                  <TileIcon className="w-4 h-4" />
                </div>

                {tile.badge ? (
                  <span
                    dir="ltr"
                    className={`px-1.5 py-0.5 rounded-full border text-[9.5px] font-mono font-black leading-none shrink-0 ${tile.badgeCls}`}
                  >
                    {tile.badge}
                  </span>
                ) : (
                  <ArrowDirIcon className="w-3.5 h-3.5 text-[#8A8F99] shrink-0 mt-1" />
                )}
              </div>

              <div className="space-y-0.5 min-w-0 w-full">
                <h2 className="text-[12.5px] sm:text-[13px] font-black text-[#F5F6F8] leading-snug truncate">
                  {isAr ? tile.titleAr : tile.titleEn}
                </h2>
                <p className="text-[10px] text-[#8A8F99] font-medium truncate">
                  {isAr ? tile.subtitleAr : tile.subtitleEn}
                </p>
              </div>

              <div className="pt-1 border-t border-white/[0.06] flex items-center justify-between gap-1 w-full min-w-0">
                <span
                  dir="ltr"
                  className={`text-[11px] font-mono font-extrabold truncate ${tile.metricCls}`}
                >
                  {tile.metric}
                </span>
                {tile.featuredGold && <TrendIcon className="w-3.5 h-3.5 text-[#DFBE6F] shrink-0" />}
              </div>
            </button>
          );
        })}
      </div>

      {/* 3. Secondary Quick Shortcuts + Full Directory Trigger */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() =>
            onDashboardNavigate({
              tileKey: 'al-sagha/stores',
              targetRouteType: 'al-sagha',
              perform: () => onNavigateTab('al-sagha', 'stores'),
            })
          }
          className="h-9 px-2 rounded-xl bg-[#111217] hover:bg-[#171820] border border-white/10 text-[10.5px] font-bold text-[#D4D7DE] flex items-center justify-center gap-1 min-w-0 cursor-pointer"
        >
          <Store className="w-3.5 h-3.5 text-[#C9A24B] shrink-0" />
          <span className="truncate">{isAr ? 'الصاغة' : 'Stores'}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onDashboardNavigate({
              tileKey: 'tools',
              targetRouteType: 'tools',
              perform: () => onNavigateTab('tools'),
            })
          }
          className="h-9 px-2 rounded-xl bg-[#111217] hover:bg-[#171820] border border-white/10 text-[10.5px] font-bold text-[#D4D7DE] flex items-center justify-center gap-1 min-w-0 cursor-pointer"
        >
          <Calculator className="w-3.5 h-3.5 text-[#C9A24B] shrink-0" />
          <span className="truncate">{isAr ? 'الحاسبات' : 'Tools'}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('buy-tokens')}
          className="h-9 px-2 rounded-xl bg-[#111217] hover:bg-[#171820] border border-[#C9A24B]/35 text-[10.5px] font-bold text-[#DFBE6F] flex items-center justify-center gap-1 min-w-0 cursor-pointer"
        >
          <Coins className="w-3.5 h-3.5 text-[#C9A24B] shrink-0" />
          <span className="truncate">{isAr ? 'التوكنز' : 'Tokens'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenAllSections}
          className="h-9 px-2 rounded-xl bg-[#111217] hover:bg-[#171820] border border-white/12 text-[10.5px] font-bold text-[#F5F6F8] flex items-center justify-center gap-1 min-w-0 cursor-pointer"
        >
          <Grid className="w-3.5 h-3.5 text-[#C9A24B] shrink-0" />
          <span className="truncate">{isAr ? 'كل الأقسام' : 'More'}</span>
        </button>
      </div>

      {/* 4. Single-Video Rewarded Gold Direction Analysis Card */}
      <RewardedGoldDirectionCard
        compact
        onOpenTechnicalAnalysis={() => onNavigateTab('technical')}
      />

      {/* 5. Single Compact In-Content Native Ad (Sticky Bottom Bar stays independent above MobileBottomNav) */}
      <InContentNativeAd
        slotKey="app-home:dashboard-native"
        placement="content-slot-1"
        variant="compact-native"
        nativeVariant="native_banner"
        priority={9}
      />

      {/* Instant Country Picker Sheet */}
      {isCountrySheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-gp-overlay="true"
          aria-label={isAr ? 'اختيار دولتك' : 'Select Your Country'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCountrySheetOpen(false);
          }}
          className="fixed inset-0 z-[85] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fadeIn"
        >
          <div
            dir={isAr ? 'rtl' : 'ltr'}
            className="w-full sm:max-w-md max-h-[82vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0B0B0F] border-t sm:border border-[#C9A24B]/40 shadow-2xl overflow-hidden pb-safe"
          >
            <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-4 h-4 text-[#C9A24B] shrink-0" />
                <h3 className="text-sm font-black text-[#F5F6F8] truncate">
                  {isAr ? 'اختر دولتك لعرض أسعار الذهب' : 'Select Your Country for Gold Prices'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCountrySheetOpen(false)}
                aria-label={isAr ? 'إغلاق' : 'Close'}
                className="w-8 h-8 rounded-xl bg-[#14151C] border border-white/10 flex items-center justify-center text-[#C8CBD2] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 border-b border-white/8 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-[#8A8F99] absolute top-1/2 -translate-y-1/2 start-3" />
                <input
                  type="search"
                  value={countrySearch}
                  onChange={(e) => setCountrySearch(e.target.value)}
                  placeholder={isAr ? 'ابحث باسم الدولة أو العملة...' : 'Search country or currency...'}
                  className="w-full ps-9 pe-3 py-2 rounded-xl bg-[#12131A] border border-white/12 focus:border-[#C9A24B] text-xs text-[#F5F6F8] outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {!countrySearch.trim() && (
                <div className="space-y-1.5">
                  <p className="text-[10.5px] font-extrabold text-[#C9A24B] px-1">
                    {isAr ? 'الأسواق العربية الرئيسية' : 'Top Arab Gold Markets'}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {priorityCountries.map((c) => {
                      const active = c.slug === selectedCountry.slug;
                      return (
                        <button
                          key={`prio_${c.slug}`}
                          type="button"
                          onClick={() => handleSelectCountryAndGo(c.slug)}
                          className={`p-2.5 rounded-xl border text-start flex items-center justify-between gap-2 cursor-pointer transition ${
                            active
                              ? 'bg-[#C9A24B]/18 border-[#C9A24B]/60 text-[#F5F6F8]'
                              : 'bg-[#12131A] hover:bg-[#171821] border-white/10 text-[#E5E7EC]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="text-lg leading-none shrink-0">{c.flag}</span>
                            <span className="text-xs font-bold truncate">
                              {isAr ? c.nameAr : c.nameEn}
                            </span>
                          </span>
                          <span className="text-[10px] font-mono text-[#8A8F99] shrink-0">
                            {c.currencyCode}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <p className="text-[10.5px] font-bold text-[#8A8F99] px-1">
                  {isAr ? 'جميع الدول المدعومة' : 'All Supported Countries'}
                </p>
                <div className="divide-y divide-white/6 rounded-2xl border border-white/8 bg-[#101117] overflow-hidden">
                  {filteredCountries.map((c) => {
                    const active = c.slug === selectedCountry.slug;
                    return (
                      <button
                        key={c.slug}
                        type="button"
                        onClick={() => handleSelectCountryAndGo(c.slug)}
                        className={`w-full px-3 py-2.5 flex items-center justify-between gap-2 text-start cursor-pointer transition ${
                          active ? 'bg-[#C9A24B]/15 text-[#F5F6F8]' : 'hover:bg-white/[0.04] text-[#D4D7DE]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span className="text-base leading-none shrink-0">{c.flag}</span>
                          <span className="text-xs font-bold truncate">
                            {isAr ? c.nameAr : c.nameEn}
                          </span>
                        </span>
                        <span className="text-[10.5px] font-mono text-[#8A8F99] shrink-0">
                          {c.currencyCode}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
