import React, { useState, useEffect, useMemo } from 'react';
import {
  Zap,
  TrendingUp,
  Coins,
  CheckCircle2,
  Award,
  Users,
  PieChart,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  ChevronLeft,
  Maximize2,
  Minimize2,
  ShieldCheck,
  Briefcase,
  Eye,
  Copy,
  Check,
  Wallet,
  RefreshCw,
  Clock,
  Activity,
} from 'lucide-react';
import { UserProfile, SubscriptionDetail, AffiliateMetrics } from '../../types/dashboard';
import { TradingSignal } from '../../types';
import { UserAvatar } from '../UserAvatar';
import { signalsService } from '../../services/signalsService';
import { chartAnalystService } from '../../services/chartAnalystService';
import { authService } from '../../services/authService';
import { portfolioService, VirtualHolding } from '../../services/portfolioService';
import { watchlistService, WatchlistItem } from '../../services/watchlistService';
import {
  economicCalendarService,
  EconomicCalendarEvent,
} from '../../services/economicCalendarService';
import { useMarketData } from '../../providers/MarketDataProvider';
import { PremiumUpgradeBanner } from '../premium/PremiumUpgradeBanner';

interface OverviewTabProps {
  user: UserProfile;
  subscription: SubscriptionDetail;
  affiliate: AffiliateMetrics;
  onNavigateTab: (tabId: string) => void;
}

const PRESET_CHART_SYMBOLS = [
  { label: 'الذهب Gold Spot', symbol: 'OANDA:XAUUSD' },
  { label: 'الفضة Silver', symbol: 'OANDA:XAGUSD' },
  { label: 'اليورو دولار EUR/USD', symbol: 'FX:EURUSD' },
  { label: 'بيتكوين BTC/USD', symbol: 'BITSTAMP:BTCUSD' },
  { label: 'مؤشر الدولار DXY', symbol: 'TVC:DXY' },
  { label: 'النفط الخام USOIL', symbol: 'TVC:USOIL' },
];

const CHART_TIMEFRAMES = [
  { value: '1', label: '1m' },
  { value: '5', label: '5m' },
  { value: '15', label: '15m' },
  { value: '60', label: '1H' },
  { value: '240', label: '4H' },
  { value: 'D', label: '1D' },
  { value: 'W', label: '1W' },
];

export const OverviewTab: React.FC<OverviewTabProps> = ({
  user,
  subscription,
  affiliate,
  onNavigateTab,
}) => {
  const { egyptGoldPrices, getLiveAsset, getAsset, isLive } = useMarketData();

  const [selectedSymbol, setSelectedSymbol] = useState('OANDA:XAUUSD');
  const [selectedInterval, setSelectedInterval] = useState('60');
  const [chartHeight, setChartHeight] = useState<460 | 600>(460);
  const [isChartLoading, setIsChartLoading] = useState(true);
  const [copiedReferral, setCopiedReferral] = useState(false);

  // Live signals state
  const [signals, setSignals] = useState<TradingSignal[]>(() =>
    signalsService.getSignals(
      authService.isAdminUser(user) ? 'admin' : user.membershipPlan || 'free'
    )
  );

  // Live server token balance state
  const [tokenStats, setTokenStats] = useState(() => {
    const local = chartAnalystService.getUserUsage();
    return {
      balance: local?.coinsBalance ?? 0,
      totalUsed: local?.totalCreditsUsed ?? 0,
      hasUnlimited: Boolean(local?.hasUnlimitedCoins),
    };
  });

  // Portfolio & Watchlist live state
  const [holdings, setHoldings] = useState<VirtualHolding[]>(() =>
    portfolioService.getHoldings()
  );
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>(() =>
    watchlistService.getItems()
  );

  // Economic calendar state
  const [calendarEvents, setCalendarEvents] = useState<EconomicCalendarEvent[]>([]);
  const [calendarLoading, setCalendarLoading] = useState<boolean>(true);

  useEffect(() => {
    const tier = authService.isAdminUser(user) ? 'admin' : user.membershipPlan || 'free';
    signalsService.fetchSignals(tier);
    const unsubSignals = signalsService.subscribe(() => {
      setSignals([...signalsService.getSignals(tier)]);
    });

    void portfolioService.loadForCurrentUser();
    const unsubPortfolio = portfolioService.subscribe(() => {
      setHoldings([...portfolioService.getHoldings()]);
    });
    const unsubWatchlist = watchlistService.subscribe((next) => {
      setWatchlist([...next]);
    });

    // Fetch live server token balance
    fetch(`/api/tokens/balance?userId=${encodeURIComponent(user.id)}`, {
      headers: { ...authService.getAuthHeaders() },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data.tokenData) {
          setTokenStats({
            balance: Number(data.tokenData.balance ?? 0),
            totalUsed: Number(data.tokenData.totalUsed ?? 0),
            hasUnlimited: Boolean(data.tokenData.hasUnlimited),
          });
        }
      })
      .catch(() => {});

    // Fetch real economic calendar
    setCalendarLoading(true);
    economicCalendarService
      .fetchEvents()
      .then((res) => {
        setCalendarEvents(Array.isArray(res?.events) ? res.events : []);
      })
      .finally(() => setCalendarLoading(false));

    return () => {
      unsubSignals();
      unsubPortfolio();
      unsubWatchlist();
    };
  }, [user]);

  const activeSignalsCount = useMemo(
    () =>
      signals.filter(
        (s) =>
          s &&
          !['closed', 'closed_won', 'closed_lost', 'cancelled', 'expired', 'sl_hit', 'stopped'].includes(
            s.status
          )
      ).length,
    [signals]
  );

  const wonSignalsCount = useMemo(
    () =>
      signals.filter(
        (s) =>
          s &&
          [
            'closed_won',
            'tp1_hit',
            'tp2_hit',
            'tp3_hit',
            'tp4_hit',
            'tp5_hit',
            'tp6_hit',
            'tp_hit',
          ].includes(s.status)
      ).length,
    [signals]
  );

  const isFreePlan =
    !subscription?.planName ||
    subscription.planName.toLowerCase().includes('free') ||
    subscription.planName.includes('مجانية');

  // Compute real Virtual Gold Portfolio summary using live gold feed
  const portfolioSummary = useMemo(() => {
    const totalGrams = holdings.reduce(
      (acc, h) => acc + Number(h.weightGrams || 0) * Math.max(1, Number(h.qtyCount || 1)),
      0
    );
    const totalCost = holdings.reduce(
      (acc, h) =>
        acc +
        (Number(h.buyPrice || 0) + Number(h.workmanshipPaid || 0)) *
          Math.max(1, Number(h.qtyCount || 1)),
      0
    );

    const xauSpot = getAsset('XAU/USD')?.price || 0;
    const usdPerGram24 = xauSpot > 0 ? xauSpot / 31.1035 : 0;

    let currentValue = 0;
    holdings.forEach((h) => {
      const qty = Math.max(1, Number(h.qtyCount || 1));
      const weight = Number(h.weightGrams || 0) * qty;
      if (weight <= 0) return;
      const karat = (h.karat || '24K').toUpperCase();
      const purity =
        typeof h.purity === 'number' && h.purity > 0 && h.purity <= 1
          ? h.purity
          : karat.includes('21')
            ? 0.875
            : karat.includes('18')
              ? 0.75
              : karat.includes('22')
                ? 0.9167
                : 1;

      if ((h.currency || '').toUpperCase() === 'EGP' || h.countrySlug === 'egypt') {
        const egpGram =
          karat.includes('21')
            ? egyptGoldPrices?.['21K'] || (egyptGoldPrices?.['24K'] ? egyptGoldPrices['24K'] * 0.875 : 0)
            : karat.includes('18')
            ? egyptGoldPrices?.['18K'] || (egyptGoldPrices?.['24K'] ? egyptGoldPrices['24K'] * 0.75 : 0)
            : egyptGoldPrices?.['24K'] || 0;
        currentValue +=
          egpGram > 0
            ? egpGram * weight
            : (Number(h.buyPrice || 0) + Number(h.workmanshipPaid || 0)) * qty;
      } else if (usdPerGram24 > 0) {
        currentValue += usdPerGram24 * purity * weight;
      } else {
        currentValue += (Number(h.buyPrice || 0) + Number(h.workmanshipPaid || 0)) * qty;
      }
    });

    const pnl = currentValue - totalCost;
    const pnlPercent = totalCost > 0 ? (pnl / totalCost) * 100 : 0;

    return {
      totalGrams,
      totalCost,
      currentValue,
      pnl,
      pnlPercent,
      count: holdings.length,
    };
  }, [holdings, egyptGoldPrices, getAsset]);

  // Top 5 Calendar events prioritizing high/medium impact
  const topCalendarEvents = useMemo(() => {
    const sorted = [...calendarEvents].sort((a, b) => {
      const score = (imp: string) =>
        imp?.toLowerCase() === 'high' ? 3 : imp?.toLowerCase() === 'medium' || imp?.toLowerCase() === 'med' ? 2 : 1;
      return score(b.impact) - score(a.impact);
    });
    return sorted.slice(0, 5);
  }, [calendarEvents]);

  const handleCopyReferral = () => {
    if (!user.referralCode) return;
    navigator.clipboard.writeText(user.referralCode);
    setCopiedReferral(true);
    setTimeout(() => setCopiedReferral(false), 2000);
  };

  const tradingViewUrl = `https://s.tradingview.com/widgetembed/?frameElementId=tradingview_dashboard&symbol=${encodeURIComponent(
    selectedSymbol
  )}&interval=${encodeURIComponent(
    selectedInterval
  )}&hidesidetoolbar=0&symboledit=1&saveimage=1&toolbarbg=081226&studies=%5B%5D&theme=dark&style=1&timezone=Etc%2FUTC&withdateranges=1&showpopupbutton=1&studies_overrides=%7B%7D&overrides=%7B%7D&enabled_features=%5B%5D&disabled_features=%5B%5D&locale=ar_AE`;

  const formatImpactBadge = (impact: string) => {
    const norm = (impact || '').toLowerCase();
    if (norm === 'high') {
      return (
        <span className="px-2 py-0.5 rounded-full bg-[#141418] text-[#B0B5BF] border border-white/20 text-[10px] font-black">
          تأثير قوي
        </span>
      );
    }
    if (norm === 'medium' || norm === 'med') {
      return (
        <span className="px-2 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 text-[10px] font-black">
          متوسط
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] border border-white/15 text-[10px] font-bold">
        منخفض
      </span>
    );
  };

  return (
    <div className="space-y-6 dir-rtl font-sans">
      <PremiumUpgradeBanner context="dashboard" onUpgradeClick={() => onNavigateTab('subscription')} />

      {/* 1. Executive Account Overview Banner */}
      <div className="relative rounded-3xl bg-gradient-to-l from-[#111115] via-[#0B0B0F] to-[#070709] p-6 sm:p-8 border border-white/15 shadow-2xl overflow-hidden">
        <div className="absolute -top-20 -left-20 w-72 h-72 bg-[#111115] rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 right-1/4 w-72 h-72 bg-[#C9A24B]/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="relative shrink-0">
              <UserAvatar
                user={user}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-2 border-[#C9A24B]/70 shadow-xl"
                textClassName="text-xl font-black"
              />
              <span
                title={user.isEmailVerified ? 'البريد موثق' : 'البريد غير موثق'}
                className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-[#0B0B0F] bg-[#C9A24B]"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-[#F5F6F8]">
                  مرحباً، {user.fullName}
                </h1>
                <span className="text-xs font-mono text-[#D4D7DE] bg-[#111115] px-2.5 py-0.5 rounded-lg border border-white/15">
                  @{user.username}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8] text-[11px] font-black">
                  <Award className="w-3 h-3 text-[#D4D7DE]" />
                  <span>
                    {user.membershipPlan && !/^(super[\s_-]*admin|admin)$/i.test(user.membershipPlan.trim())
                      ? user.membershipPlan
                      : 'Free'}
                  </span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#D4D7DE]">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#D4D7DE]" />
                  <span>{user.isEmailVerified ? 'البريد الإلكتروني موثق' : 'بانتظار توثيق البريد'}</span>
                </span>

                <span className="flex items-center gap-1.5 text-[#8A8F99]">
                  <Clock className="w-3.5 h-3.5 text-[#D4D7DE]" />
                  <span>
                    {isFreePlan
                      ? 'الباقة الأساسية المجانية'
                      : `متبقي ${user.daysRemainingInSubscription ?? 0} يوم بالباقة`}
                  </span>
                </span>

                <span className="flex items-center gap-1.5 text-[#8A8F99] font-mono text-[11px]">
                  انضمام: {user.createdAt ? new Date(user.createdAt).toLocaleDateString('ar-EG') : 'حساب نشط'}
                </span>

                {user.referralCode && (
                  <button
                    onClick={handleCopyReferral}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#070709] hover:bg-[#17171D] border border-white/15 text-[11px] font-mono text-[#D4D7DE] transition cursor-pointer"
                  >
                    <span>كود الإحالة: {user.referralCode}</span>
                    {copiedReferral ? (
                      <Check className="w-3 h-3 text-[#F5F6F8]" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => onNavigateTab('buy-tokens')}
              className="px-4 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition shadow-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Coins className="w-4 h-4" />
              <span>شحن التوكنز</span>
            </button>
            <button
              onClick={() => onNavigateTab('wallet')}
              className="px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] border border-white/15 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <Wallet className="w-4 h-4" />
              <span>المحفظة والفواتير</span>
            </button>
            <button
              onClick={() => onNavigateTab('subscription')}
              className="px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] border border-white/15 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <Award className="w-4 h-4 text-[#D4D7DE]" />
              <span>إدارة الباقة</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. 8 Real Operational KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => onNavigateTab('buy-tokens')}
          className="rounded-2xl bg-[#0B0B0F] border border-white/15 hover:border-[#C9A24B]/45 p-5 shadow-lg transition cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#8A8F99]">رصيد التوكنز المتاح</span>
            <Coins className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">
            {tokenStats.hasUnlimited ? 'غير محدود' : tokenStats.balance.toLocaleString('en-US')}
          </div>
          <div className="text-[11px] text-[#D4D7DE] font-bold mt-1 flex items-center gap-1 group-hover:underline">
            <span>شحن أو عرض السجل</span>
            <ChevronLeft className="w-3 h-3" />
          </div>
        </div>

        <div className="rounded-2xl bg-[#0B0B0F] border border-white/15 p-5 shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#8A8F99]">التوكنز المستهلكة</span>
            <Activity className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-[#D4D7DE] font-mono">
            {tokenStats.totalUsed.toLocaleString('en-US')}
          </div>
          <div className="text-[11px] text-[#8A8F99] mt-1">إجمالي استهلاك التحليل والأدوات</div>
        </div>

        <div
          onClick={() => onNavigateTab('signals')}
          className="rounded-2xl bg-[#0B0B0F] border border-white/15 hover:border-[#C9A24B]/45 p-5 shadow-lg transition cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#8A8F99]">التوصيات النشطة حالياً</span>
            <Zap className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">{activeSignalsCount}</div>
          <div className="text-[11px] text-[#D4D7DE] font-bold mt-1">
            متاحة حسب باقة حسابك
          </div>
        </div>

        <div
          onClick={() => onNavigateTab('signals-performance')}
          className="rounded-2xl bg-[#0B0B0F] border border-white/15 hover:border-[#C9A24B]/45 p-5 shadow-lg transition cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#8A8F99]">التوصيات المحققة للأهداف</span>
            <CheckCircle2 className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">{wonSignalsCount}</div>
          <div className="text-[11px] text-[#8A8F99] mt-1">
            من أصل {signals.length} توصية مسجلة
          </div>
        </div>

        <div
          onClick={() => onNavigateTab('portfolio')}
          className="rounded-2xl bg-[#0B0B0F] border border-white/15 hover:border-[#C9A24B]/45 p-5 shadow-lg transition cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#8A8F99]">حيازات محفظة الذهب</span>
            <Briefcase className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">
            {portfolioSummary.count}
          </div>
          <div className="text-[11px] text-[#8A8F99] mt-1">
            الوزن الإجمالي: <span className="text-[#D4D7DE] font-mono font-bold">{portfolioSummary.totalGrams.toFixed(1)} جم</span>
          </div>
        </div>

        <div
          onClick={() => onNavigateTab('watchlist')}
          className="rounded-2xl bg-[#0B0B0F] border border-white/15 hover:border-[#C9A24B]/45 p-5 shadow-lg transition cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#8A8F99]">أصول قائمة المراقبة</span>
            <Eye className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">{watchlist.length}</div>
          <div className="text-[11px] text-[#8A8F99] mt-1">
            تحديث الأسعار: {isLive ? 'متصل مباشر' : 'مزامنة تلقائية'}
          </div>
        </div>

        <div
          onClick={() => onNavigateTab('affiliate')}
          className="rounded-2xl bg-[#0B0B0F] border border-white/15 hover:border-[#C9A24B]/45 p-5 shadow-lg transition cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#8A8F99]">أرباح التسويق بالعمولة</span>
            <TrendingUp className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono dir-ltr text-right">
            ${Number(affiliate?.totalEarnedUsd ?? affiliate?.lifetimeEarnings ?? 0).toFixed(2)}
          </div>
          <div className="text-[11px] text-[#8A8F99] mt-1">
            زيارات الرابط: <span className="text-[#F5F6F8] font-mono font-bold">{affiliate?.totalClicks || 0}</span>
          </div>
        </div>

        <div
          onClick={() => onNavigateTab('profile')}
          className="rounded-2xl bg-[#0B0B0F] border border-white/15 hover:border-[#C9A24B]/45 p-5 shadow-lg transition cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#8A8F99]">المتابعون وحالة الحساب</span>
            <Users className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">
            {user.followersCount || 0}
          </div>
          <div className="text-[11px] text-[#D4D7DE] font-bold mt-1">
            {isFreePlan ? 'الباقة المجانية مفعلة' : 'اشتراك مفعل'}
          </div>
        </div>
      </div>

      {/* 3. Live TradingView Chart + Real Economic Calendar */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Interactive TradingView Chart */}
        <div className="xl:col-span-2 rounded-3xl bg-[#0B0B0F] border border-white/15 p-5 shadow-2xl space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C9A24B]" />
              <h3 className="text-sm sm:text-base font-black text-[#F5F6F8]">
                الرسم البياني التفاعلي المباشر
              </h3>
              <span className="px-2 py-0.5 rounded-md bg-[#111115] text-[#D4D7DE] text-[11px] font-mono font-bold border border-white/15">
                {selectedSymbol}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Timeframes */}
              <div className="flex items-center bg-[#070709] p-1 rounded-xl border border-white/15">
                {CHART_TIMEFRAMES.map((tf) => (
                  <button
                    key={tf.value}
                    onClick={() => {
                      if (tf.value !== selectedInterval) {
                        setIsChartLoading(true);
                        setSelectedInterval(tf.value);
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-black transition cursor-pointer ${
                      selectedInterval === tf.value
                        ? 'bg-[#C9A24B] text-[#050506] shadow'
                        : 'text-[#8A8F99] hover:text-[#F5F6F8]'
                    }`}
                  >
                    {tf.label}
                  </button>
                ))}
              </div>

              <button
                onClick={() => setChartHeight((h) => (h === 460 ? 600 : 460))}
                className="p-2 rounded-xl bg-[#070709] hover:bg-[#17171D] border border-white/15 text-[#D4D7DE] hover:text-[#F5F6F8] transition cursor-pointer"
                title={chartHeight === 460 ? 'توسيع الرسم البياني' : 'الحجم الافتراضي'}
              >
                {chartHeight === 460 ? (
                  <Maximize2 className="w-4 h-4" />
                ) : (
                  <Minimize2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Instrument Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {PRESET_CHART_SYMBOLS.map((sym) => (
              <button
                key={sym.symbol}
                onClick={() => {
                  if (sym.symbol !== selectedSymbol) {
                    setIsChartLoading(true);
                    setSelectedSymbol(sym.symbol);
                  }
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer border ${
                  selectedSymbol === sym.symbol
                    ? 'bg-[#111115] text-[#F5F6F8] border-[#C9A24B]/45'
                    : 'bg-[#070709] text-[#8A8F99] hover:text-[#F5F6F8] border-white/15'
                }`}
              >
                {sym.label}
              </button>
            ))}
          </div>

          {/* TradingView Iframe with Clean Loading Overlay */}
          <div
            className="relative rounded-2xl overflow-hidden border border-white/15 bg-[#070709]"
            style={{ height: `${chartHeight}px` }}
          >
            {isChartLoading && (
              <div className="absolute inset-0 z-10 bg-[#070709]/90 flex flex-col items-center justify-center gap-2">
                <div className="w-8 h-8 border-2 border-[#C9A24B] border-t-transparent rounded-full animate-spin" />
                <span className="text-xs font-bold text-[#8A8F99]">
                  جاري تحميل الشارت المباشر ({selectedSymbol})...
                </span>
              </div>
            )}
            <iframe
              key={`${selectedSymbol}_${selectedInterval}`}
              title={`TradingView Chart ${selectedSymbol}`}
              src={tradingViewUrl}
              onLoad={() => setIsChartLoading(false)}
              className="w-full h-full border-0"
              allowTransparency
            />
          </div>
        </div>

        {/* Real Economic Calendar Feed */}
        <div className="rounded-3xl bg-[#0B0B0F] border border-white/15 p-5 shadow-2xl flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-black text-[#F5F6F8] flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#D4D7DE]" />
                <span>المفكرة الاقتصادية اليوم</span>
              </h3>
              <button
                onClick={() => {
                  setCalendarLoading(true);
                  economicCalendarService
                    .fetchEvents()
                    .then((res) => setCalendarEvents(Array.isArray(res?.events) ? res.events : []))
                    .finally(() => setCalendarLoading(false));
                }}
                aria-label="تحديث المفكرة"
                className="p-1.5 rounded-lg bg-[#070709] border border-white/15 text-[#D4D7DE] hover:text-[#F5F6F8] transition cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${calendarLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {calendarLoading ? (
              <div className="py-12 text-center text-xs text-[#8A8F99] space-y-2">
                <div className="w-6 h-6 border-2 border-white/15 border-t-transparent rounded-full animate-spin mx-auto" />
                <p>جاري مزامنة الأحداث الاقتصادية الحقيقية...</p>
              </div>
            ) : topCalendarEvents.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#070709] border border-white/15 text-center text-xs text-[#8A8F99]">
                لا توجد أحداث اقتصادية مجدولة متاحة حالياً من المزود.
              </div>
            ) : (
              <div className="space-y-2.5">
                {topCalendarEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3.5 rounded-2xl bg-[#070709] border border-white/15 hover:border-[#C9A24B]/45 transition space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono font-bold text-[#D4D7DE]">
                        {ev.currency} • {ev.time || ev.date}
                      </span>
                      {formatImpactBadge(ev.impact)}
                    </div>
                    <p className="text-xs font-bold text-[#F5F6F8] leading-snug line-clamp-2">
                      {ev.eventAr || ev.eventEn}
                    </p>
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#8A8F99] pt-1 border-t border-white/15">
                      <span>السابق: {ev.previous || '—'}</span>
                      <span>التقدير: {ev.forecast || '—'}</span>
                      <span className="text-[#F5F6F8] font-bold">الفعلي: {ev.actual || '—'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => onNavigateTab('calendar')}
            className="w-full py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] border border-white/15 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>عرض المفكرة الاقتصادية الكاملة</span>
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 4. Real Virtual Gold Portfolio & Live Watchlist */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Portfolio Widget */}
        <div className="rounded-3xl bg-[#0B0B0F] border border-white/15 p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-black text-[#F5F6F8] flex items-center gap-2">
              <PieChart className="w-4 h-4 text-[#D4D7DE]" />
              <span>محفظة الذهب الافتراضية</span>
            </h3>
            <button
              onClick={() => onNavigateTab('portfolio')}
              className="text-xs font-bold text-[#D4D7DE] hover:text-[#F5F6F8] flex items-center gap-1 cursor-pointer"
            >
              <span>إدارة المحفظة</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          {holdings.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#070709] border border-white/15 text-center space-y-3">
              <Briefcase className="w-8 h-8 text-[#8A8F99] mx-auto" />
              <p className="text-xs font-bold text-[#D4D7DE]">
                محفظتك الافتراضية فارغة حالياً.
              </p>
              <p className="text-[11px] text-[#8A8F99]">
                أضف سبائكك أو جنيهاتك الذهبية لتتبع الربح والخسارة وفق أسعار الذهب المباشرة.
              </p>
              <button
                onClick={() => onNavigateTab('portfolio')}
                className="px-4 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs cursor-pointer transition"
              >
                إضافة أول حيازة ذهب
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-2xl bg-[#070709] border border-white/15">
                  <span className="block text-[10px] text-[#8A8F99]">إجمالي الوزن</span>
                  <span className="text-sm font-black font-mono text-[#F5F6F8]">
                    {portfolioSummary.totalGrams.toFixed(2)} جم
                  </span>
                </div>
                <div className="p-3 rounded-2xl bg-[#070709] border border-white/15">
                  <span className="block text-[10px] text-[#8A8F99]">التكلفة الدفترية</span>
                  <span className="text-sm font-black font-mono text-[#D4D7DE]">
                    {portfolioSummary.totalCost.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="p-3 rounded-2xl bg-[#070709] border border-white/15">
                  <span className="block text-[10px] text-[#8A8F99]">صافي العائد</span>
                  <span
                    className={`text-sm font-black font-mono flex items-center gap-1 ${
                      portfolioSummary.pnl >= 0 ? 'text-[#F5F6F8]' : 'text-[#8A8F99]'
                    }`}
                  >
                    {portfolioSummary.pnl >= 0 ? '+' : ''}
                    {portfolioSummary.pnlPercent.toFixed(2)}%
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {holdings.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-2xl bg-[#070709] border border-white/15 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#F5F6F8] block">{item.title}</span>
                      <span className="text-[11px] text-[#8A8F99] font-mono">
                        {item.weightGrams} جم • عيار {item.karat || '24K'}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-[#F5F6F8]">
                      {Number(item.buyPrice || 0).toLocaleString('en-US')} {item.currency || 'USD'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Live Watchlist Widget */}
        <div className="rounded-3xl bg-[#0B0B0F] border border-white/15 p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-black text-[#F5F6F8] flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#D4D7DE]" />
              <span>قائمة المراقبة والأسعار اللحظية</span>
            </h3>
            <button
              onClick={() => onNavigateTab('watchlist')}
              className="text-xs font-bold text-[#D4D7DE] hover:text-[#F5F6F8] flex items-center gap-1 cursor-pointer"
            >
              <span>تخصيص القائمة</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          {watchlist.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#070709] border border-white/15 text-center space-y-2">
              <p className="text-xs text-[#8A8F99]">قائمة المراقبة الشخصية فارغة.</p>
              <button
                onClick={() => onNavigateTab('watchlist')}
                className="px-4 py-2 rounded-xl bg-[#111115] text-[#D4D7DE] border border-white/15 font-bold text-xs cursor-pointer"
              >
                إضافة أصول للمراقبة
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {watchlist.slice(0, 5).map((item) => {
                const live = getLiveAsset(item.symbol) || getAsset(item.symbol);
                const priceNum = Number((live as any)?.price ?? (live as any)?.rawPrice ?? 0);
                const changePct = Number((live as any)?.changePercent ?? 0);
                const isPos = changePct >= 0;

                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl bg-[#070709] border border-white/15 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-[#F5F6F8]">
                          {item.nameAr || item.name}
                        </span>
                        <span className="text-[10px] font-mono text-[#D4D7DE] bg-[#111115] px-2 py-0.5 rounded border border-white/15">
                          {item.symbol}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#8A8F99]">
                        {(live as any)?.unitAr || 'السعر المباشر'}
                      </span>
                    </div>

                    <div className="text-left">
                      <div className="text-sm font-black font-mono text-[#F5F6F8]">
                        {priceNum > 0
                          ? priceNum.toLocaleString('en-US', {
                              minimumFractionDigits: priceNum < 100 ? 2 : 2,
                              maximumFractionDigits: priceNum < 10 ? 4 : 2,
                            })
                          : 'جاري التحديث...'}
                      </div>
                      <div
                        className={`text-[11px] font-mono font-bold flex items-center justify-end gap-0.5 ${
                          isPos ? 'text-[#F5F6F8]' : 'text-[#8A8F99]'
                        }`}
                      >
                        {isPos ? (
                          <ArrowUpRight className="w-3 h-3" />
                        ) : (
                          <ArrowDownRight className="w-3 h-3" />
                        )}
                        <span>
                          {isPos ? '+' : ''}
                          {changePct.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
