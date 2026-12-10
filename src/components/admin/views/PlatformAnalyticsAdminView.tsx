import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Clock,
  Coins,
  Cpu,
  Globe,
  Layers,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  Users,
  Wallet,
  AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import { masterApiFetch } from '../master/masterApiClient';

type DateRangeKey = 'today' | '7d' | '30d' | '90d';

interface PlatformAnalyticsAdminViewProps {
  onNavigateView?: (viewKey: string) => void;
  onSuccessToast?: (msg: string) => void;
}

const RANGE_OPTIONS: Array<{ key: DateRangeKey; labelAr: string }> = [
  { key: 'today', labelAr: 'اليوم' },
  { key: '7d', labelAr: 'آخر 7 أيام' },
  { key: '30d', labelAr: 'آخر 30 يومًا' },
  { key: '90d', labelAr: 'آخر 90 يومًا' },
];

export const PlatformAnalyticsAdminView: React.FC<PlatformAnalyticsAdminViewProps> = ({
  onNavigateView,
  onSuccessToast,
}) => {
  const [range, setRange] = useState<DateRangeKey>('7d');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAnalytics = useCallback(
    async (selectedRange: DateRangeKey, notify = false) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await masterApiFetch(`/analytics/platform-overview?range=${selectedRange}`);
        setData(res);
        if (notify && onSuccessToast) {
          onSuccessToast('تم تحديث مركز التحليلات بنجاح');
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'تعذر تحميل بيانات التحليلات من الخادم.');
      } finally {
        setLoading(false);
      }
    },
    [onSuccessToast]
  );

  useEffect(() => {
    void loadAnalytics(range, false);
  }, [range, loadAnalytics]);

  const activeNow = data?.activeNow || { total: 0, web: 0, androidApp: 0 };
  const totals = data?.totals || { pageViews: 0, sessions: 0, uniqueVisitors: 0 };
  const webMetrics = data?.platforms?.web || { pageViews: 0, sessions: 0, uniqueVisitors: 0 };
  const appMetrics = data?.platforms?.androidApp || { pageViews: 0, sessions: 0, uniqueVisitors: 0 };
  const timeSeries = Array.isArray(data?.timeSeries) ? data.timeSeries : [];
  const topCountries = Array.isArray(data?.topCountries) ? data.topCountries : [];
  const devices = Array.isArray(data?.devices) ? data.devices : [];
  const trafficSources = Array.isArray(data?.trafficSources) ? data.trafficSources : [];
  const topPages = Array.isArray(data?.topPages) ? data.topPages : [];
  const topKarats = Array.isArray(data?.topKarats) ? data.topKarats : [];
  const topTools = Array.isArray(data?.topTools) ? data.topTools : [];
  const eventsSummary = data?.eventsSummary || {};
  const monetization = data?.monetization || {};
  const integrations = data?.integrations || {};

  const signUpCount = Number(eventsSummary.sign_up || 0);
  const loginCount = Number(eventsSummary.login || 0);
  const calcCount = Number(eventsSummary.calculator_used || 0);
  const walletCount = Number(eventsSummary.wallet_action || 0);
  const beginCheckoutCount = Number(eventsSummary.begin_checkout || 0);
  const purchasedCount = Number(eventsSummary.purchase_purchased || 0);

  return (
    <div className="space-y-6 text-right dir-rtl" dir="rtl">
      {/* Header & Range Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#0A0A0D] border border-white/10 rounded-3xl p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="p-3 rounded-2xl bg-[#14141A] border border-[#C9A24B]/35 text-[#DFBE6F] shrink-0">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#F5F6F8]">
              مركز تحليلات المنصة الموحد — الموقع وتطبيق Android
            </h1>
            <p className="text-xs text-[#B0B5BF] mt-1 leading-relaxed">
              بيانات فعلية ومجهّلة الهوية (Zero PII) من سجل أحداث الخادم وارتباطات GA4 / Firebase Analytics (`goldprice-55a8f`) بدون أي أرقام تقديرية أو وهمية.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-2xl bg-[#111116] border border-white/10">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setRange(opt.key)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                  range === opt.key
                    ? 'bg-[#C9A24B] text-[#050506] shadow-sm'
                    : 'text-[#B0B5BF] hover:text-[#F5F6F8]'
                }`}
              >
                {opt.labelAr}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadAnalytics(range, true)}
            disabled={loading}
            className="px-4 py-2 rounded-2xl bg-[#15151B] hover:bg-[#1C1C24] border border-white/15 text-xs font-bold text-[#F5F6F8] flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Explicit 3-Way Data Source & Monetization Governance Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3" data-testid="analytics-source-distinction">
        <div className="p-4 rounded-2xl bg-[#0D0D14] border border-[#C9A24B]/35 space-y-1">
          <div className="text-xs font-black text-[#DFBE6F]">
            1. البيانات المجمعة داخلياً (مصدر أرقام هذه اللوحة)
          </div>
          <p className="text-[11px] text-[#B0B5BF] leading-relaxed">
            كافة المؤشرات والرسوم البيانية المعروضة أدناه مجمّعة محلياً من سجل أحداث الخادم الداخلي (POST /api/analytics/collect) للموقع وتطبيق Android بدون حفظ أي بيانات شخصية (Zero PII).
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#0D0D14] border border-sky-500/30 space-y-1">
          <div className="text-xs font-black text-sky-300">
            2. بيانات Google Analytics 4 & Firebase ({integrations?.ga4?.measurementId || 'G-1660MMZ452'})
          </div>
          <p className="text-[11px] text-[#B0B5BF] leading-relaxed">
            تُرسل الأحداث بالتوازي إلى Google (gtag / GTM للويب وFirebase Analytics SDK للتطبيق) بدون تكرار page_view، وتُفحص مباشرة في شاشات GA4 Realtime وDebugView دون خلط أرقامها مع العداد الداخلي.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#0D0D14] border border-emerald-500/30 space-y-1">
          <div className="text-xs font-black text-emerald-300">
            3. الإيرادات المباشرة مقابل أرباح شبكات الإعلانات
          </div>
          <p className="text-[11px] text-[#B0B5BF] leading-relaxed">
            تُعرض هنا فقط المبيعات الموثقة خادمياً (PayPal / Kashier / Google Play). أما أرباح شبكات الإعلانات (AdMob / AdSense / Meta Audience Network) فهي منفصلة كلياً وتُقرأ حصرياً من لوحات الناشرين الرسمية (صفر تقديرات مصطنعة).
          </p>
        </div>
      </div>

      {/* Integration Status Strip (GA4 Web + Firebase Android + GTM + GSC) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-[#0D0D12] border border-white/10 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-[#8A8F99]">GA4 Web Stream</div>
            <div className="text-xs font-black text-[#F5F6F8] font-mono mt-0.5" dir="ltr">
              {integrations?.ga4?.measurementId || 'Awaiting G-ID'}
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${
              integrations?.ga4?.status === 'Connected'
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
            }`}
          >
            {integrations?.ga4?.status === 'Connected' ? 'متصل' : 'بانتظار المعرف'}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-[#0D0D12] border border-white/10 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-[#8A8F99]">Firebase Android SDK</div>
            <div className="text-xs font-black text-[#F5F6F8] font-mono mt-0.5" dir="ltr">
              {integrations?.firebaseAndroid?.packageName || 'com.goldpulselive.app'}
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
            متصل (Native)
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-[#0D0D12] border border-white/10 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-[#8A8F99]">منع ازدواج GTM / gtag</div>
            <div className="text-xs font-black text-[#F5F6F8] mt-0.5">
              {integrations?.gtm?.configured
                ? `GTM حصري (${integrations.gtm.containerId})`
                : 'مسار gtag مباشر منفرد'}
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-[#17171F] text-[#DFBE6F] border border-[#C9A24B]/35">
            بدون تكرار
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-[#0D0D12] border border-white/10 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-[#8A8F99]">Google Search Console</div>
            <div className="text-xs font-black text-[#F5F6F8] font-mono mt-0.5" dir="ltr">
              {integrations?.searchConsole?.siteUrl || 'sc-domain:goldpulselive.com'}
            </div>
          </div>
          {onNavigateView && (
            <button
              type="button"
              onClick={() => onNavigateView('google-services')}
              className="px-2.5 py-1 rounded-lg bg-[#17171F] hover:bg-[#20202B] text-[10px] font-bold text-[#DFBE6F] border border-[#C9A24B]/30 cursor-pointer"
            >
              إدارة الربط
            </button>
          )}
        </div>
      </div>

      {/* Primary KPI Cards (Active Now, Visitors, Sessions, PageViews, Web vs Android Split) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-[#15120A] to-[#0A0A0D] border border-[#C9A24B]/40">
          <div className="flex items-center justify-between text-[#DFBE6F]">
            <span className="text-xs font-bold">النشطون الآن (5 د)</span>
            <Activity className="w-4 h-4" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#F5F6F8] font-mono mt-2 tabular-nums">
            {activeNow.total}
          </div>
          <div className="text-[11px] text-[#B0B5BF] mt-1 font-bold">
            ويب: {activeNow.web} • تطبيق: {activeNow.androidApp}
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-3xl bg-[#0D0D12] border border-white/10">
          <div className="flex items-center justify-between text-[#B0B5BF]">
            <span className="text-xs font-bold">الزوار الفريدون</span>
            <Users className="w-4 h-4 text-[#C9A24B]" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#F5F6F8] font-mono mt-2 tabular-nums">
            {totals.uniqueVisitors.toLocaleString('en-US')}
          </div>
          <div className="text-[11px] text-[#8A8F99] mt-1 font-bold">
            ويب: {webMetrics.uniqueVisitors} • تطبيق: {appMetrics.uniqueVisitors}
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-3xl bg-[#0D0D12] border border-white/10">
          <div className="flex items-center justify-between text-[#B0B5BF]">
            <span className="text-xs font-bold">الجلسات (Sessions)</span>
            <Clock className="w-4 h-4 text-[#C9A24B]" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#F5F6F8] font-mono mt-2 tabular-nums">
            {totals.sessions.toLocaleString('en-US')}
          </div>
          <div className="text-[11px] text-[#8A8F99] mt-1 font-bold">
            ويب: {webMetrics.sessions} • تطبيق: {appMetrics.sessions}
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-3xl bg-[#0D0D12] border border-white/10">
          <div className="flex items-center justify-between text-[#B0B5BF]">
            <span className="text-xs font-bold">مشاهدات الصفحات والشاشات</span>
            <Layers className="w-4 h-4 text-[#C9A24B]" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#F5F6F8] font-mono mt-2 tabular-nums">
            {totals.pageViews.toLocaleString('en-US')}
          </div>
          <div className="text-[11px] text-[#8A8F99] mt-1 font-bold">
            ويب: {webMetrics.pageViews} • تطبيق: {appMetrics.pageViews}
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 p-4 sm:p-5 rounded-3xl bg-[#0D0D12] border border-white/10">
          <div className="flex items-center justify-between text-[#B0B5BF]">
            <span className="text-xs font-bold">الإيرادات المباشرة الموثقة</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-400 font-mono mt-2 tabular-nums" dir="ltr">
            ${Number(monetization.verifiedDirectRevenueUsd || 0).toFixed(2)}
          </div>
          <div className="text-[11px] text-[#8A8F99] mt-1 font-bold">
            طلبات مكتملة: {monetization.verifiedCompletedOrdersCount || 0} • اشتراكات نشطة:{' '}
            {monetization.activePaidSubscriptionsCount || 0}
          </div>
        </div>
      </div>

      {/* Web vs Android App Side-by-Side Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-3xl bg-[#0D0D12] border border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Monitor className="w-4 h-4 text-[#DFBE6F]" />
              <h2 className="text-sm font-black text-[#F5F6F8]">أداء الموقع الإلكتروني (Website)</h2>
            </div>
            <span className="text-xs font-mono font-bold text-[#DFBE6F]">
              {webMetrics.pageViews} مشاهدة
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-[#13131A] border border-white/5">
              <div className="text-[10px] text-[#8A8F99] font-bold">الزوار</div>
              <div className="text-base font-black text-[#F5F6F8] font-mono">{webMetrics.uniqueVisitors}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#13131A] border border-white/5">
              <div className="text-[10px] text-[#8A8F99] font-bold">الجلسات</div>
              <div className="text-base font-black text-[#F5F6F8] font-mono">{webMetrics.sessions}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#13131A] border border-white/5">
              <div className="text-[10px] text-[#8A8F99] font-bold">إيرادات الويب</div>
              <div className="text-base font-black text-emerald-400 font-mono" dir="ltr">
                ${Number(monetization.verifiedWebGatewayRevenueUsd || 0).toFixed(2)}
              </div>
            </div>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-[#0D0D12] border border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#DFBE6F]" />
              <h2 className="text-sm font-black text-[#F5F6F8]">أداء تطبيق Android (`com.goldpulselive.app`)</h2>
            </div>
            <span className="text-xs font-mono font-bold text-[#DFBE6F]">
              {appMetrics.pageViews} شاشة
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-[#13131A] border border-white/5">
              <div className="text-[10px] text-[#8A8F99] font-bold">مستخدمو التطبيق</div>
              <div className="text-base font-black text-[#F5F6F8] font-mono">{appMetrics.uniqueVisitors}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#13131A] border border-white/5">
              <div className="text-[10px] text-[#8A8F99] font-bold">الجلسات</div>
              <div className="text-base font-black text-[#F5F6F8] font-mono">{appMetrics.sessions}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#13131A] border border-white/5">
              <div className="text-[10px] text-[#8A8F99] font-bold">Google Play موثق</div>
              <div className="text-base font-black text-emerald-400 font-mono" dir="ltr">
                ${Number(monetization.verifiedGooglePlayRevenueUsd || 0).toFixed(2)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Time-Series Chart: Web Views vs Android App Screens & Conversions */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#0D0D12] border border-white/10 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-[#F5F6F8]">منحنى الزيارات والتفاعل عبر الزمن</h2>
            <p className="text-xs text-[#8A8F99]">مقارنة مشاهدات الموقع الإلكتروني بشاشات تطبيق Android يوميًا</p>
          </div>
          <div className="flex items-center gap-4 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 text-[#DFBE6F]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C9A24B]" /> مشاهدات الموقع
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-400">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> شاشات تطبيق Android
            </span>
          </div>
        </div>

        <div className="h-64 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={timeSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="gpWebGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#C9A24B" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#C9A24B" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gpAppGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#34D399" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#34D399" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="date" stroke="#8A8F99" tick={{ fontSize: 11 }} />
              <YAxis stroke="#8A8F99" tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111116',
                  borderColor: 'rgba(201,162,75,0.35)',
                  borderRadius: '14px',
                  fontSize: '12px',
                  color: '#F5F6F8',
                }}
              />
              <Area
                type="monotone"
                dataKey="webViews"
                name="Website Views"
                stroke="#C9A24B"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#gpWebGrad)"
              />
              <Area
                type="monotone"
                dataKey="appViews"
                name="Android App Screens"
                stroke="#34D399"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#gpAppGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Conversions & Key Platform Events */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'تسجيلات جديدة (Sign Up)', val: signUpCount, icon: Users },
          { label: 'تسجيل دخول (Login)', val: loginCount, icon: CheckCircle2 },
          { label: 'استخدام الحاسبات', val: calcCount, icon: Cpu },
          { label: 'تفاعلات المحفظة (Wallet)', val: walletCount, icon: Wallet },
          { label: 'بدء الدفع (Checkout)', val: beginCheckoutCount, icon: TrendingUp },
          { label: 'شراء مكتمل (Purchased)', val: purchasedCount, icon: Coins },
        ].map((ev, idx) => (
          <div key={idx} className="p-3.5 rounded-2xl bg-[#0D0D12] border border-white/10">
            <div className="flex items-center justify-between text-[#8A8F99]">
              <span className="text-[11px] font-bold">{ev.label}</span>
              <ev.icon className="w-3.5 h-3.5 text-[#C9A24B]" />
            </div>
            <div className="text-xl font-black text-[#F5F6F8] font-mono mt-1.5 tabular-nums">
              {ev.val}
            </div>
          </div>
        ))}
      </div>

      {/* Breakdown Grids: Top Pages, Countries, Sources & Devices, Karats & Tools */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Top Pages */}
        <div className="p-5 rounded-3xl bg-[#0D0D12] border border-white/10 space-y-3">
          <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#DFBE6F]" />
            <span>أهم الصفحات والشاشات زيارة</span>
          </h3>
          {topPages.length === 0 ? (
            <p className="text-xs text-[#8A8F99] py-6 text-center">لا توجد سجلات صفحات بعد في هذه الفترة.</p>
          ) : (
            <div className="space-y-2">
              {topPages.slice(0, 8).map((item: any) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#13131A] border border-white/5 text-xs"
                >
                  <span className="font-mono text-[#D4D7DE] truncate" dir="ltr">
                    {item.key}
                  </span>
                  <span className="font-mono font-black text-[#DFBE6F] shrink-0">{item.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Countries & Devices */}
        <div className="p-5 rounded-3xl bg-[#0D0D12] border border-white/10 space-y-4">
          <div className="space-y-2.5">
            <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#DFBE6F]" />
              <span>أعلى الدول متابعة للذهب</span>
            </h3>
            {topCountries.length === 0 ? (
              <p className="text-xs text-[#8A8F99] py-3 text-center">بانتظار بيانات الدول.</p>
            ) : (
              <div className="space-y-1.5">
                {topCountries.slice(0, 5).map((c: any) => (
                  <div
                    key={c.key}
                    className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#13131A] text-xs"
                  >
                    <span className="font-bold text-[#D4D7DE]">{c.key}</span>
                    <span className="font-mono font-black text-[#DFBE6F]">{c.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-white/10 space-y-2">
            <h4 className="text-xs font-black text-[#B0B5BF]">توزيع الأجهزة ومصادر الزيارات</h4>
            <div className="flex flex-wrap gap-1.5">
              {devices.map((d: any) => (
                <span
                  key={d.key}
                  className="px-2.5 py-1 rounded-lg bg-[#16161E] border border-white/10 text-[11px] font-bold text-[#D4D7DE]"
                >
                  {d.key}: <strong className="text-[#DFBE6F] font-mono">{d.count}</strong>
                </span>
              ))}
              {trafficSources.map((s: any) => (
                <span
                  key={s.key}
                  className="px-2.5 py-1 rounded-lg bg-[#15120A] border border-[#C9A24B]/30 text-[11px] font-bold text-[#DFBE6F]"
                >
                  {s.key}: <strong className="font-mono">{s.count}</strong>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Most Viewed Karats & Tools + Honest Ad Telemetry */}
        <div className="p-5 rounded-3xl bg-[#0D0D12] border border-white/10 space-y-4">
          <div>
            <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2 mb-2">
              <Coins className="w-4 h-4 text-[#DFBE6F]" />
              <span>الأعيرة والأدوات الأكثر طلباً</span>
            </h3>
            {topKarats.length > 0 ? (
              <div className="h-32 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topKarats.slice(0, 5)}>
                    <XAxis dataKey="key" stroke="#8A8F99" tick={{ fontSize: 11 }} />
                    <YAxis stroke="#8A8F99" tick={{ fontSize: 10 }} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111116',
                        borderColor: 'rgba(201,162,75,0.35)',
                        borderRadius: '10px',
                        fontSize: '11px',
                      }}
                    />
                    <Bar dataKey="count" name="Views" fill="#C9A24B" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-xs text-[#8A8F99] py-3">بانتظار تفاعلات الأعيرة (24K / 21K / 18K).</p>
            )}
            {topTools.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {topTools.slice(0, 5).map((t: any) => (
                  <span
                    key={t.key}
                    className="px-2.5 py-1 rounded-lg bg-[#13131A] border border-white/10 text-[11px] font-bold text-[#D4D7DE]"
                  >
                    {t.key}: <strong className="text-[#DFBE6F] font-mono">{t.count}</strong>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-white/10 space-y-1.5">
            <div className="text-xs font-black text-[#F5F6F8]">إشعار نزاهة بيانات الإعلانات والأرباح</div>
            <div className="text-[11px] text-[#B0B5BF] leading-relaxed">
              {monetization.externalAdNetworkNoteAr ||
                'تُعرض فقط الإيرادات المباشرة الموثقة من الخادم. عوائد AdSense / AdMob / Meta Audience Network تُقرأ حصرياً من حسابات الناشرين الرسمية دون أي تقديرات مصطنعة.'}
            </div>
            <div className="flex flex-wrap gap-2 pt-1 text-[10.5px] font-mono text-[#8A8F99]">
              <span>Ad Loaded: {monetization?.technicalAdEvents?.adLoaded || 0}</span>
              <span>•</span>
              <span>No Fill: {monetization?.technicalAdEvents?.adNoFill || 0}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
