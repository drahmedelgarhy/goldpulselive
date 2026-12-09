import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpLeft,
  ArrowUpRight,
  BarChart2,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Coins,
  Compass,
  Flame,
  HelpCircle,
  Layers,
  LineChart,
  Link2,
  Minus,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { updateHeadMetaData } from '../../utils/seo';
import { InContentNativeAd } from '../ads/InContentNativeAd';
import { GoldDirectionAnalysisResultCard } from '../home/RewardedGoldDirectionCard';
import {
  fetchGoldDirectionAnalysisSnapshot,
  type GoldDirectionAnalysisSnapshot,
} from '../../services/goldDirectionAnalysisService';
import {
  fetchTechnicalSummary,
  type TechnicalSummaryDto,
} from '../../services/technicalSummaryService';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { PremiumUpgradeBanner } from '../premium/PremiumUpgradeBanner';

interface TechnicalAnalysisLandingPageProps {
  onNavigateToTab?: (tabId: string) => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onNavigateToGold?: (slug: string) => void;
  onNavigateToSilver?: (slug: string) => void;
}

const getArcPath = (startDeg: number, endDeg: number, r = 110, cx = 150, cy = 135) => {
  const rad1 = (startDeg * Math.PI) / 180;
  const rad2 = (endDeg * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad1);
  const y1 = cy + r * Math.sin(rad1);
  const x2 = cx + r * Math.cos(rad2);
  const y2 = cy + r * Math.sin(rad2);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
};

const ASSETS_LIST = [
  { key: 'XAU/USD', nameAr: 'الذهب / دولار', nameEn: 'Gold Spot (XAU/USD)', symbol: 'XAU/USD', icon: '🟡' },
  { key: 'XAG/USD', nameAr: 'الفضة / دولار', nameEn: 'Silver Spot (XAG/USD)', symbol: 'XAG/USD', icon: '⚪' },
  { key: 'EUR/USD', nameAr: 'اليورو / دولار', nameEn: 'Euro / US Dollar', symbol: 'EUR/USD', icon: '💶' },
  { key: 'BTC/USD', nameAr: 'البيتكوين / دولار', nameEn: 'Bitcoin (BTC/USD)', symbol: 'BTC/USD', icon: '₿' },
  { key: 'USOIL', nameAr: 'النفط الخام WTI', nameEn: 'WTI Crude Oil', symbol: 'USOIL', icon: '🛢️' },
  { key: 'NAS100', nameAr: 'ناسداك 100', nameEn: 'Nasdaq 100', symbol: 'NAS100', icon: '📈' },
] as const;

const TIMEFRAMES = ['15M', '1H', '4H', '1D', '1W'] as const;

function formatPriceSmart(val: number | null | undefined, symbol: string): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  const decimals = symbol === 'EUR/USD' ? 4 : Math.abs(val) < 10 ? 3 : 2;
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export const TechnicalAnalysisLandingPage: React.FC<TechnicalAnalysisLandingPageProps> = ({
  onNavigateToTab,
  onOpenAuth,
  onNavigateToGold,
}) => {
  const { assets } = useMarketData();
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const DirArrow = isAr ? ArrowUpLeft : ArrowUpRight;

  const [selectedAssetKey, setSelectedAssetKey] = useState<string>('XAU/USD');
  const [timeframe, setTimeframe] = useState<string>('4H');
  const [summary, setSummary] = useState<TechnicalSummaryDto | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<boolean>(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [goldDirectionSnapshot, setGoldDirectionSnapshot] =
    useState<GoldDirectionAnalysisSnapshot | null>(null);
  const [goldDirectionRefreshing, setGoldDirectionRefreshing] = useState<boolean>(false);

  const loadGoldDirection = async (force = false) => {
    setGoldDirectionRefreshing(true);
    const snap = await fetchGoldDirectionAnalysisSnapshot(force);
    setGoldDirectionSnapshot(snap);
    setGoldDirectionRefreshing(false);
  };

  useEffect(() => {
    let active = true;
    void fetchGoldDirectionAnalysisSnapshot(false).then((snap) => {
      if (active) setGoldDirectionSnapshot(snap);
    });
    return () => {
      active = false;
    };
  }, []);

  const getAssetLiveData = (key: string) => {
    if (key === 'NAS100') return assets['NAS100'] || assets['NASDAQ'] || assets['US100'];
    if (key === 'USOIL') return assets['USOIL'] || assets['WTI'] || assets['OIL'];
    return assets[key];
  };

  const currentAsset = ASSETS_LIST.find((a) => a.key === selectedAssetKey) || ASSETS_LIST[0];
  const liveAssetObj = getAssetLiveData(currentAsset.key);

  const loadLiveSummary = async (force = false) => {
    setIsLoading(true);
    setFetchError(false);
    const data = await fetchTechnicalSummary(selectedAssetKey, timeframe, force);
    if (data) {
      setSummary(data);
      setFetchError(false);
    } else {
      setFetchError(true);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    void fetchTechnicalSummary(selectedAssetKey, timeframe).then((data) => {
      if (cancelled) return;
      if (data) {
        setSummary(data);
        setFetchError(false);
      } else {
        setFetchError(true);
      }
      setIsLoading(false);
    });
    const timer = window.setInterval(() => {
      void fetchTechnicalSummary(selectedAssetKey, timeframe, true).then((data) => {
        if (!cancelled && data) {
          setSummary(data);
          setFetchError(false);
        }
      });
    }, 45_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [selectedAssetKey, timeframe]);

  useEffect(() => {
    const canonicalPath = buildLocalizedPath('/technical-analysis', language);
    const canonical = `https://goldpulselive.com${canonicalPath}`;
    const title = isAr
      ? 'الذهب صعود أم هبوط؟ التحليل الفني المباشر للذهب والأسواق | نبض الذهب مباشر'
      : 'Gold Up or Down? Live Technical Analysis & Key Levels | نبض الذهب مباشر';
    const description = isAr
      ? 'اعرف فوراً هل الذهب صعود أم هبوط الآن عبر محرك التحليل الفني الحي من GoldPulse Live: مؤشرات RSI وMACD وEMA وADX الحقيقية، مستويات الدعم والمقاومة، وربط مباشر بمحلل الشارت بالذكاء الاصطناعي.'
      : 'Check live Gold (XAU/USD) direction — Bullish, Bearish, or Neutral — powered by real RSI, MACD, EMA, ADX, Pivot Points, Support & Resistance levels, and AI Chart Analyst.';

    updateHeadMetaData({
      title,
      description,
      canonicalUrl: canonical,
      lang: language,
      ogType: 'website',
    });
  }, [language, isAr]);

  const displayPrice = liveAssetObj?.price ?? summary?.currentPrice ?? 0;
  const displayChange = liveAssetObj?.changePercent ?? summary?.changePercent ?? 0;
  const score = summary?.verdict?.score ?? 0;
  const needleAngle = (score / 100) * 90;
  const direction = summary?.verdict?.direction ?? 'neutral';
  const statusColorHex =
    score >= 60 ? '#34D399' : score >= 20 ? '#C9A24B' : score <= -60 ? '#FB7185' : score <= -20 ? '#F87171' : '#D4D7DE';

  const computedDateObj = summary?.computedAt ? new Date(summary.computedAt) : null;
  const formattedTime = computedDateObj
    ? computedDateObj.toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '—';
  const formattedDate = computedDateObj
    ? computedDateObj.toLocaleDateString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : '—';

  const pivots = summary?.pivots;
  const primarySupport = summary?.supportLevels?.[0]?.price ?? pivots?.s1 ?? null;
  const secondarySupport = summary?.supportLevels?.[1]?.price ?? pivots?.s2 ?? null;
  const primaryResistance = summary?.resistanceLevels?.[0]?.price ?? pivots?.r1 ?? null;
  const secondaryResistance = summary?.resistanceLevels?.[1]?.price ?? pivots?.r2 ?? null;

  const faqsList = isAr
    ? [
        {
          q: 'كيف يحدد محرك GoldPulse Live ما إذا كان الذهب في صعود أم هبوط؟',
          a: 'يعتمد المحرك على الشموع السعرية الحقيقية المربوطة بالسعر الفوري (XAU/USD) ويحتسب لحظياً 7 مؤشرات كمية: RSI(14)، MACD(12,26,9)، المتوسطات الأسّية EMA(20/50/200)، المتوسطات البسيطة SMA، ستوكاستيك (14,3,3)، مؤشر قوة الاتجاه ADX(14)، ونقاط الارتكاز المحورية Pivot Points دون أي أرقام ثابتة.',
        },
        {
          q: 'لماذا قد تختلف النتيجة بين إطار 15 دقيقة وإطار 4 ساعات أو اليومي؟',
          a: 'الإطار القصير (15M و 1H) يقيس الزخم المضاربي السريع، بينما يقيس إطار 4H و 1D الاتجاه الهيكلي الأوسع للسوق. الجمع بين الإطارين يمنح رؤية أدق لنقاط الدخول.',
        },
        {
          q: 'متى أستخدم محلل الشارت بالذكاء الاصطناعي بعد مراجعة هذه الصفحة؟',
          a: 'عندما ترغب في تحليل لقطة شارت خاصة بك أو رسم مناطق الدخول ووقف الخسارة وجني الأرباح ونسبة العائد للمخاطرة (R:R) بدقة بصرية مباشرة على الرسم البياني.',
        },
      ]
    : [
        {
          q: 'How does GoldPulse Live determine whether Gold is Bullish, Bearish, or Neutral?',
          a: 'Our quantitative engine ingests real spot-aligned OHLCV market candles and computes 7 live technical indicators — RSI(14), MACD(12,26,9), EMA(20/50/200), SMA(20/50), Stochastic(14,3,3), Wilder ADX(14), and Floor Trader Pivot Points — aggregating weighted confluence votes in real time.',
        },
        {
          q: 'Why can the 15M signal differ from the 4H or Daily verdict?',
          a: 'Lower timeframes (15M, 1H) capture short-term intraday momentum, whereas 4H, 1D, and 1W reflect broader institutional market structure.',
        },
        {
          q: 'When should I launch the AI Chart Analyst from here?',
          a: 'Whenever you want to upload your own trading chart screenshot for automated SMC structure mapping, exact entry zones, stop-loss, targets, and R:R validation.',
        },
      ];

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-6 sm:space-y-8 pb-12 max-w-[1400px] mx-auto">
      {/* =====================================================================
          1. EXECUTIVE "الذهب صعود أم هبوط؟" LIVE VERDICT & AI ANALYST HERO
         ===================================================================== */}
      <section
        data-testid="gold-up-or-down-hero"
        className="goldprice-panel relative overflow-hidden rounded-3xl p-5 sm:p-7 lg:p-8 border border-[#C9A24B]/35 shadow-2xl"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -end-20 w-72 h-72 rounded-full bg-[#C9A24B]/12 blur-3xl"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/40 text-xs font-black text-[#C9A24B]">
              <Activity className="w-3.5 h-3.5 animate-pulse shrink-0" />
              <span>
                {isAr
                  ? 'الذهب صعود أم هبوط؟ · محرك التحليل الفني المباشر'
                  : 'Gold Up or Down? · Live Quantitative Technical Engine'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#F5F6F8] leading-tight">
              {selectedAssetKey === 'XAU/USD'
                ? summary
                  ? isAr
                    ? summary.verdict.headlineAr
                    : summary.verdict.headlineEn
                  : isAr
                    ? 'التحليل الفني المباشر لحركة الذهب والأسواق العالمية'
                    : 'Live Gold (XAU/USD) & Global Markets Technical Analysis'
                : isAr
                  ? `التحليل الفني المباشر: ${currentAsset.nameAr} (${currentAsset.symbol})`
                  : `Live Technical Analysis: ${currentAsset.nameEn}`}
            </h1>

            <p className="text-xs sm:text-sm text-[#C8CBD2] leading-relaxed">
              {isAr
                ? 'قراءة كمية حقيقية مبنية على بيانات السوق المباشرة — تعرض الاتجاه الحالي (صعود / هبوط / محايد)، المؤشرات الفنية الحية، مستويات الدعم والمقاومة، وتوقيت آخر تحديث لحظي.'
                : 'Real-time algorithmic confluence computed directly from live market candles — displaying current trend verdict, live indicators, support & resistance zones, and exact calculation timestamp.'}
            </p>

            {/* Primary Action Buttons: Bitcoin & Crypto Hub + Live Gold Portfolio */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigateToTab?.('crypto-hub')}
                className="px-5 py-3 rounded-xl text-xs sm:text-sm font-black text-[#050506] goldprice-btn-gold inline-flex items-center gap-2 cursor-pointer shadow-lg"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  {isAr
                    ? 'أسعار وتحرك البيتكوين والعملات الرقمية'
                    : 'Live Bitcoin & Crypto Prices'}
                </span>
                <DirArrow className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigateToTab?.('subscription')}
                data-testid="technical-go-premium-cta"
                className="px-4 py-3 rounded-xl text-xs sm:text-sm font-black border border-[#C9A24B]/45 bg-[#C9A24B]/10 hover:bg-[#C9A24B]/20 text-[#DFBE6F] inline-flex items-center gap-2 cursor-pointer transition"
              >
                <span>{isAr ? 'تصفّح بدون إعلانات (Premium)' : 'Go Ad-Free (Premium)'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  document.getElementById('live-indicators-table')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-4 py-3 rounded-xl text-xs sm:text-sm font-bold bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] border border-white/15 hover:border-[#C9A24B]/50 inline-flex items-center gap-2 transition cursor-pointer"
              >
                <LineChart className="w-4 h-4 text-[#C9A24B] shrink-0" />
                <span>{isAr ? 'جدول المؤشرات والدعم والمقاومة' : 'Live Indicators & S/R Levels'}</span>
              </button>
            </div>
          </div>

          {/* Instant Live Verdict Summary Box */}
          <div className="lg:w-[340px] shrink-0 rounded-2xl bg-[#0B0B0E] border border-[#C9A24B]/40 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#8A8F99]">
                {currentAsset.icon} {currentAsset.symbol} · {timeframe}
              </span>
              <button
                type="button"
                onClick={() => void loadLiveSummary(true)}
                disabled={isLoading}
                title={isAr ? 'تحديث التحليل الآن' : 'Refresh live analysis'}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#111115] hover:bg-[#17171D] border border-white/10 text-[11px] font-bold text-[#D4D7DE] cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin text-[#C9A24B]' : ''}`} />
                <span>{isAr ? 'تحديث' : 'Refresh'}</span>
              </button>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div className="text-2xl sm:text-3xl font-black font-mono text-[#F5F6F8]" dir="ltr">
                ${formatPriceSmart(displayPrice, currentAsset.symbol)}
              </div>
              <span
                dir="ltr"
                className={`px-2 py-0.5 rounded-lg text-xs font-mono font-black ${
                  displayChange >= 0
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                }`}
              >
                {displayChange >= 0 ? '+' : ''}
                {displayChange.toFixed(2)}%
              </span>
            </div>

            {/* Clear Direction Verdict Pill */}
            <div
              data-testid="live-direction-verdict-badge"
              className={`rounded-xl p-3 border flex items-center justify-between gap-2 ${
                direction === 'bullish'
                  ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-300'
                  : direction === 'bearish'
                    ? 'bg-rose-500/12 border-rose-500/40 text-rose-300'
                    : 'bg-[#17171D] border-[#C9A24B]/40 text-[#DFBE6F]'
              }`}
            >
              <div className="flex items-center gap-2 font-black text-sm">
                {direction === 'bullish' ? (
                  <TrendingUp className="w-5 h-5 shrink-0" />
                ) : direction === 'bearish' ? (
                  <TrendingDown className="w-5 h-5 shrink-0" />
                ) : (
                  <Minus className="w-5 h-5 shrink-0" />
                )}
                <span>
                  {summary
                    ? isAr
                      ? summary.verdict.labelAr
                      : summary.verdict.labelEn
                    : isLoading
                      ? isAr
                        ? 'جاري احتساب الاتجاه...'
                        : 'Computing trend...'
                      : isAr
                        ? 'محايد'
                        : 'Neutral'}
                </span>
              </div>
              <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-black/30" dir="ltr">
                {score > 0 ? `+${score}` : score}
              </span>
            </div>

            {/* Timestamp & Nearest S/R Quick Strip */}
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-xl bg-[#111115] border border-white/8 p-2.5">
                <span className="text-[#8A8F99] block font-bold">
                  {isAr ? 'أقرب دعم (Support)' : 'Key Support'}
                </span>
                <span className="font-mono font-black text-emerald-400 text-xs" dir="ltr">
                  ${formatPriceSmart(primarySupport, currentAsset.symbol)}
                </span>
              </div>
              <div className="rounded-xl bg-[#111115] border border-white/8 p-2.5">
                <span className="text-[#8A8F99] block font-bold">
                  {isAr ? 'أقرب مقاومة (Resist.)' : 'Key Resistance'}
                </span>
                <span className="font-mono font-black text-rose-400 text-xs" dir="ltr">
                  ${formatPriceSmart(primaryResistance, currentAsset.symbol)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#8A8F99] pt-1 border-t border-white/10">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#C9A24B]" />
                <span>{isAr ? 'آخر تحديث للتحليل:' : 'Last updated:'}</span>
              </span>
              <span className="font-mono font-bold text-[#F5F6F8]" dir="ltr">
                {formattedTime} · {formattedDate}
              </span>
            </div>
          </div>
        </div>

        {/* Asset & Timeframe Switcher Bar */}
        <div className="relative z-10 mt-6 pt-5 border-t border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {ASSETS_LIST.map((asset) => {
              const active = selectedAssetKey === asset.key;
              return (
                <button
                  key={asset.key}
                  type="button"
                  onClick={() => setSelectedAssetKey(asset.key)}
                  className={`px-3 py-2 rounded-xl border text-xs font-black whitespace-nowrap transition cursor-pointer shrink-0 ${
                    active
                      ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B]'
                      : 'bg-[#111115] text-[#D4D7DE] border-white/10 hover:border-[#C9A24B]/45'
                  }`}
                >
                  {asset.icon} {asset.symbol}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 bg-[#111115] p-1 rounded-xl border border-white/10 self-start md:self-auto shrink-0">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-black transition cursor-pointer ${
                  timeframe === tf
                    ? 'bg-[#C9A24B] text-[#050506]'
                    : 'text-[#8A8F99] hover:text-[#F5F6F8]'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      </section>

      <PremiumUpgradeBanner
        context="technical-analysis"
        onUpgradeClick={() => onNavigateToTab?.('subscription')}
      />

      {fetchError && !summary && (
        <div className="rounded-2xl bg-[#111115] border border-rose-500/40 p-4 flex items-center justify-between gap-3 text-xs font-bold text-[#F5F6F8]">
          <span>
            {isAr
              ? 'تعذر جلب بيانات الشموع اللحظية مؤقتاً. يرجى الضغط على إعادة المحاولة.'
              : 'Temporarily unable to load live candle telemetry. Please retry.'}
          </span>
          <button
            type="button"
            onClick={() => void loadLiveSummary(true)}
            className="px-3.5 py-2 rounded-xl bg-[#C9A24B] text-[#050506] font-black cursor-pointer shrink-0"
          >
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      )}

      {/* Multi-Timeframe Gold Direction Analysis Card + Exportable 1080×1350 PNG Snapshot */}
      {selectedAssetKey === 'XAU/USD' && goldDirectionSnapshot && (
        <GoldDirectionAnalysisResultCard
          snapshot={goldDirectionSnapshot}
          onRefresh={() => void loadGoldDirection(true)}
          refreshing={goldDirectionRefreshing}
        />
      )}

      {/* =====================================================================
          2. GAUGE METER + CONFLUENCE SUMMARY + DATA-DRIVEN REASONS
         ===================================================================== */}
      <section id="analysis-dashboard" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Semi-Circular Confluence Gauge */}
        <div className="lg:col-span-5 goldprice-panel rounded-2xl p-5 flex flex-col items-center justify-between gap-4 border border-white/10">
          <div className="w-full flex items-center justify-between">
            <span className="text-sm font-black text-[#F5F6F8]">
              {isAr ? 'عداد التوافق الكمي (Confluence)' : 'Quantitative Confluence Gauge'}
            </span>
            <span className="text-[11px] font-mono text-[#8A8F99]">{timeframe}</span>
          </div>

          <div className="relative w-full max-w-[300px] aspect-[2/1.12] flex items-center justify-center">
            <svg viewBox="0 0 300 170" className="w-full h-full overflow-visible">
              <path d={getArcPath(-178, -145)} fill="none" stroke="#FB7185" strokeWidth="16" strokeLinecap="round" opacity="0.75" />
              <path d={getArcPath(-143, -109)} fill="none" stroke="#F87171" strokeWidth="16" strokeLinecap="round" opacity="0.65" />
              <path d={getArcPath(-107, -73)} fill="none" stroke="#9CA3AF" strokeWidth="16" strokeLinecap="round" opacity="0.55" />
              <path d={getArcPath(-71, -37)} fill="none" stroke="#C9A24B" strokeWidth="16" strokeLinecap="round" />
              <path d={getArcPath(-35, -2)} fill="none" stroke="#34D399" strokeWidth="16" strokeLinecap="round" opacity="0.85" />

              <text x="22" y="148" textAnchor="middle" className="text-[10px] font-mono font-bold fill-[#8A8F99]">-100</text>
              <text x="150" y="18" textAnchor="middle" className="text-[10px] font-mono font-bold fill-[#8A8F99]">0</text>
              <text x="278" y="148" textAnchor="middle" className="text-[10px] font-mono font-bold fill-[#8A8F99]">+100</text>

              <g
                style={{
                  transform: `rotate(${needleAngle}deg)`,
                  transformOrigin: '150px 135px',
                  transition: 'transform 0.7s cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
              >
                <path d="M 146.5 135 L 153.5 135 L 151 46 L 149 46 Z" fill="#F5F6F8" />
                <circle cx="150" cy="45" r="4" fill={statusColorHex} />
              </g>
              <circle cx="150" cy="135" r="9" fill="#111115" stroke="#C9A24B" strokeWidth="2.5" />
              <text x="150" y="100" textAnchor="middle" className="text-2xl font-black font-mono fill-[#F5F6F8]">
                {score > 0 ? `+${score}` : score}
              </text>
            </svg>
          </div>

          <div className="w-full grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl bg-[#111115] border border-emerald-500/25 p-2.5">
              <div className="font-mono text-base font-black text-emerald-400">
                {summary?.verdict?.bullishCount ?? 0}
              </div>
              <div className="text-[10px] font-bold text-[#8A8F99]">{isAr ? 'شراء / صعود' : 'Bullish'}</div>
            </div>
            <div className="rounded-xl bg-[#111115] border border-white/10 p-2.5">
              <div className="font-mono text-base font-black text-[#D4D7DE]">
                {summary?.verdict?.neutralCount ?? 0}
              </div>
              <div className="text-[10px] font-bold text-[#8A8F99]">{isAr ? 'محايد' : 'Neutral'}</div>
            </div>
            <div className="rounded-xl bg-[#111115] border border-rose-500/25 p-2.5">
              <div className="font-mono text-base font-black text-rose-400">
                {summary?.verdict?.bearishCount ?? 0}
              </div>
              <div className="text-[10px] font-bold text-[#8A8F99]">{isAr ? 'بيع / هبوط' : 'Bearish'}</div>
            </div>
          </div>
        </div>

        {/* Live Confluence Reasons + AI Chart Analyst Deep-Dive Card */}
        <div className="lg:col-span-7 goldprice-panel rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 border border-white/10">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
              <h2 className="text-sm sm:text-base font-black text-[#F5F6F8] flex items-center gap-2">
                <Target className="w-4 h-4 text-[#C9A24B] shrink-0" />
                <span>
                  {isAr
                    ? `قراءة المحرك الكمي لـ ${currentAsset.nameAr}`
                    : `Live Quantitative Readout for ${currentAsset.symbol}`}
                </span>
              </h2>
              <span className="text-xs font-mono font-bold text-[#C9A24B]">
                {isAr ? `قوة التوافق: ${summary?.verdict?.signalStrength ?? 50}%` : `Strength: ${summary?.verdict?.signalStrength ?? 50}%`}
              </span>
            </div>

            <div className="space-y-2.5">
              {(summary ? (isAr ? summary.verdict.reasonsAr : summary.verdict.reasonsEn) : []).map((reason, i) => (
                <div
                  key={i}
                  className="p-3 rounded-xl bg-[#111115] border border-white/8 text-xs text-[#D4D7DE] leading-relaxed flex items-start gap-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#C9A24B] shrink-0 mt-0.5" />
                  <span>{reason}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Dedicated AI Chart Analyst Bridge Card */}
          <div className="rounded-2xl bg-gradient-to-r from-[#17171D] via-[#111115] to-[#17171D] border border-[#C9A24B]/45 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-black text-[#DFBE6F] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#C9A24B]" />
                <span>
                  {isAr ? 'تابع تحرك البيتكوين والأسواق البديلة لحظياً' : 'Track Live Bitcoin & Alternative Markets'}
                </span>
              </div>
              <p className="text-[11px] text-[#8A8F99]">
                {isAr
                  ? 'انتقل إلى مركز البيتكوين والعملات الرقمية أو محفظتك الذهبية لمتابعة الأسعار لحظة بلحظة.'
                  : 'Explore live Bitcoin & crypto movements or track your personal Gold Portfolio in real time.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateToTab?.('crypto-hub')}
              className="px-4 py-2.5 rounded-xl goldprice-btn-gold text-[#050506] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <span>{isAr ? 'أسعار وتحرك البيتكوين' : 'Live Bitcoin Prices'}</span>
              <ArrowRight className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. LIVE SUPPORT, RESISTANCE & PIVOT POINTS MATRIX
         ===================================================================== */}
      <section className="goldprice-panel rounded-2xl border border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <h2 className="text-sm sm:text-base font-black text-[#F5F6F8] flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#C9A24B]" />
            <span>
              {isAr
                ? `مستويات الدعم والمقاومة ونقاط الارتكاز الحية (${currentAsset.symbol} · ${timeframe})`
                : `Live Support, Resistance & Floor Pivot Levels (${currentAsset.symbol} · ${timeframe})`}
            </span>
          </h2>
          <span className="text-[11px] text-[#8A8F99] font-mono">
            {isAr ? 'محسوبة من الشموع الحقيقية السابقة' : 'Computed from prior completed market candle'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-center font-mono">
          {[
            { label: isAr ? 'مقاومة R3' : 'Resist. R3', val: pivots?.r3, tone: 'text-rose-400 border-rose-500/20' },
            { label: isAr ? 'مقاومة R2' : 'Resist. R2', val: secondaryResistance ?? pivots?.r2, tone: 'text-rose-400 border-rose-500/25' },
            { label: isAr ? 'مقاومة R1' : 'Resist. R1', val: primaryResistance ?? pivots?.r1, tone: 'text-rose-300 border-rose-500/30' },
            { label: isAr ? 'الارتكاز Pivot' : 'Pivot PP', val: pivots?.pivot, tone: 'text-[#DFBE6F] border-[#C9A24B]/55 bg-[#17171D]' },
            { label: isAr ? 'دعم S1' : 'Support S1', val: primarySupport ?? pivots?.s1, tone: 'text-emerald-300 border-emerald-500/30' },
            { label: isAr ? 'دعم S2' : 'Support S2', val: secondarySupport ?? pivots?.s2, tone: 'text-emerald-400 border-emerald-500/25' },
            { label: isAr ? 'دعم S3' : 'Support S3', val: pivots?.s3, tone: 'text-emerald-400 border-emerald-500/20' },
          ].map((lv, idx) => (
            <div
              key={idx}
              className={`p-3 rounded-xl bg-[#111115] border ${lv.tone} ${idx === 6 ? 'col-span-2 sm:col-span-1' : ''}`}
            >
              <span className="text-[10px] font-sans font-bold block text-[#8A8F99]">{lv.label}</span>
              <span className="text-sm font-black block mt-0.5" dir="ltr">
                ${formatPriceSmart(lv.val, currentAsset.symbol)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Technical Analysis In-Content Ad Slot #1 (After Support/Resistance & Pivots) */}
      <InContentNativeAd
        slotKey={`page:technical:${selectedAssetKey}:slot-1`}
        placement="content-slot-1"
        variant="native-card"
        nativeVariant="native"
        priority={8}
      />

      {/* =====================================================================
          4. LIVE TECHNICAL INDICATORS TABLE (RESPONSIVE CARDS + TABLE)
         ===================================================================== */}
      <section id="live-indicators-table" className="goldprice-panel rounded-2xl border border-white/10 p-5 sm:p-6 space-y-4 scroll-mt-20">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <h2 className="text-sm sm:text-base font-black text-[#F5F6F8] flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#C9A24B]" />
            <span>
              {isAr
                ? 'المؤشرات الفنية الحية (Live Quantitative Indicators)'
                : 'Live Quantitative Technical Indicators'}
            </span>
          </h2>
          <span className="text-[11px] font-mono text-[#8A8F99]">
            {summary ? `${summary.candleCount} ${isAr ? 'شمعة' : 'bars'} · ${summary.source}` : ''}
          </span>
        </div>

        {/* Desktop & Tablet Table */}
        <div className="hidden sm:block overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-xs">
            <thead className="bg-[#111115] text-[#8A8F99] border-b border-white/10">
              <tr>
                <th className="p-3 text-start font-extrabold">{isAr ? 'المؤشر الفني' : 'Indicator'}</th>
                <th className="p-3 text-start font-extrabold">{isAr ? 'القراءة الحية' : 'Live Reading'}</th>
                <th className="p-3 text-start font-extrabold">{isAr ? 'الحالة' : 'Signal'}</th>
                <th className="p-3 text-start font-extrabold">{isAr ? 'التفسير الفني' : 'Technical Context'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {(summary?.indicatorsTable || []).map((ind) => (
                <tr key={ind.id} className="hover:bg-white/[0.03] transition">
                  <td className="p-3 font-bold text-[#F5F6F8]">{isAr ? ind.nameAr : ind.nameEn}</td>
                  <td className="p-3 font-mono font-black text-[#D4D7DE]" dir="ltr">
                    {ind.value}
                  </td>
                  <td className="p-3">
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-full text-[10.5px] font-black border ${
                        ind.status === 'bullish'
                          ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-400'
                          : ind.status === 'bearish'
                            ? 'bg-rose-500/12 border-rose-500/35 text-rose-400'
                            : 'bg-[#17171D] border-white/15 text-[#D4D7DE]'
                      }`}
                    >
                      {isAr ? ind.signalAr : ind.signalEn}
                    </span>
                  </td>
                  <td className="p-3 text-[#8A8F99]">{isAr ? ind.noteAr : ind.noteEn}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Indicator Cards (Zero Horizontal Overflow on 320px-430px) */}
        <div className="sm:hidden space-y-2.5">
          {(summary?.indicatorsTable || []).map((ind) => (
            <div key={ind.id} className="rounded-xl bg-[#111115] border border-white/10 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-[#F5F6F8]">{isAr ? ind.nameAr : ind.nameEn}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black border shrink-0 ${
                    ind.status === 'bullish'
                      ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-400'
                      : ind.status === 'bearish'
                        ? 'bg-rose-500/12 border-rose-500/35 text-rose-400'
                        : 'bg-[#17171D] border-white/15 text-[#D4D7DE]'
                  }`}
                >
                  {isAr ? ind.signalAr : ind.signalEn}
                </span>
              </div>
              <div className="font-mono text-xs font-bold text-[#DFBE6F]" dir="ltr">
                {ind.value}
              </div>
              <p className="text-[11px] text-[#8A8F99] leading-relaxed">{isAr ? ind.noteAr : ind.noteEn}</p>
            </div>
          ))}
        </div>

        <div className="p-3 rounded-xl bg-[#111115] border border-white/10 text-[11px] text-[#8A8F99] flex items-center justify-center gap-1.5 text-center">
          <ShieldAlert className="w-4 h-4 text-[#C9A24B] shrink-0" />
          <span>
            {isAr
              ? 'جميع القراءات كمية وتعليمية وتُحدَّث آلياً من بيانات السوق الحية، وليست نصيحة استثمارية مباشرة.'
              : 'All quantitative readings are generated automatically from live market data for informational purposes only.'}
          </span>
        </div>
      </section>

      {/* =====================================================================
          5. FAQ & QUICK PLATFORM LINKS
         ===================================================================== */}
      <section className="goldprice-panel rounded-2xl border border-white/10 p-5 sm:p-6 space-y-4">
        <h2 className="text-sm sm:text-base font-black text-[#F5F6F8] flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-[#C9A24B]" />
          <span>{isAr ? 'الأسئلة الشائعة حول التحليل الفني المباشر' : 'Frequently Asked Questions'}</span>
        </h2>

        <div className="space-y-2.5">
          {faqsList.map((faq, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div key={idx} className="rounded-xl border border-white/10 overflow-hidden bg-[#111115]">
                <button
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  className="w-full p-3.5 text-start text-xs sm:text-sm font-black text-[#F5F6F8] flex items-center justify-between gap-3 cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown className={`w-4 h-4 text-[#C9A24B] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="px-3.5 pb-3.5 pt-2 text-xs text-[#C8CBD2] leading-relaxed border-t border-white/10">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Technical Analysis In-Content Ad Slot #2 (Below Indicators & Before Related Links) */}
      <InContentNativeAd
        slotKey={`page:technical:${selectedAssetKey}:slot-2`}
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <button
          type="button"
          onClick={() => onNavigateToTab?.('crypto-hub')}
          className="p-3.5 rounded-xl bg-[#111115] border border-[#C9A24B]/40 hover:border-[#C9A24B] transition text-start font-black text-[#DFBE6F] flex items-center justify-between cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#C9A24B]" />
            <span>{isAr ? 'أسعار وتحرك البيتكوين' : 'Live Bitcoin & Crypto'}</span>
          </span>
          <DirArrow className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateToTab?.('prices')}
          className="p-3.5 rounded-xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/50 transition text-start font-bold text-[#F5F6F8] flex items-center justify-between cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-[#C9A24B]" />
            <span>{isAr ? 'سعر الذهب عالميًا' : 'Global Gold Prices'}</span>
          </span>
          <DirArrow className="w-3.5 h-3.5 text-[#8A8F99]" />
        </button>

        <button
          type="button"
          onClick={() => (onNavigateToGold ? onNavigateToGold('egypt') : onNavigateToTab?.('egypt-gold'))}
          className="p-3.5 rounded-xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/50 transition text-start font-bold text-[#F5F6F8] flex items-center justify-between cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <span>🇪🇬</span>
            <span>{isAr ? 'أسعار الذهب في مصر' : 'Egypt Gold Prices'}</span>
          </span>
          <DirArrow className="w-3.5 h-3.5 text-[#8A8F99]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateToTab?.('community')}
          className="p-3.5 rounded-xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/50 transition text-start font-bold text-[#F5F6F8] flex items-center justify-between cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-[#C9A24B]" />
            <span>{isAr ? 'مجتمع نبض الذهب مباشر' : 'GoldPulse Live Community'}</span>
          </span>
          <DirArrow className="w-3.5 h-3.5 text-[#8A8F99]" />
        </button>
      </section>
    </div>
  );
};
