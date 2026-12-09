import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowUpDown,
  BarChart3,
  Bell,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FileText,
  Filter,
  Globe,
  History,
  RefreshCw,
  Repeat,
  Search,
  ShieldCheck,
  Smartphone,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { masterApiFetch } from '../master/masterApiClient';
import { resolveApiUrl } from '../../../services/capacitorRuntimeBridge';
import {
  ArticleAnalyticsDetailView,
  type ArticleDateRangeKey,
} from './ArticleAnalyticsDetailView';

interface ArticleAnalyticsAdminViewProps {
  onSuccessToast?: (msg: string) => void;
}

const RANGE_OPTIONS: Array<{ key: ArticleDateRangeKey; labelAr: string }> = [
  { key: 'today', labelAr: 'اليوم' },
  { key: 'yesterday', labelAr: 'أمس' },
  { key: '7d', labelAr: 'آخر 7 أيام' },
  { key: '30d', labelAr: 'آخر 30 يومًا' },
  { key: '90d', labelAr: 'آخر 90 يومًا' },
  { key: 'custom', labelAr: 'نطاق مخصص' },
];

const PIE_COLORS = ['#DFBE6F', '#34D399', '#38BDF8', '#A78BFA', '#FB7185'];

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m === 0) return `${rem} ث`;
  return `${m} د ${rem} ث`;
}

function getAdminAuthToken(): string {
  try {
    return (
      localStorage.getItem('goldpulse_admin_token') ||
      localStorage.getItem('goldpulse_auth_token') ||
      localStorage.getItem('gp_token') ||
      ''
    );
  } catch {
    return '';
  }
}

export const ArticleAnalyticsAdminView: React.FC<ArticleAnalyticsAdminViewProps> = ({
  onSuccessToast,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const weekAgoIso = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);

  const [range, setRange] = useState<ArticleDateRangeKey>('7d');
  const [customStart, setCustomStart] = useState<string>(weekAgoIso);
  const [customEnd, setCustomEnd] = useState<string>(todayIso);
  const [appliedCustom, setAppliedCustom] = useState<{ start: string; end: string }>({
    start: weekAgoIso,
    end: todayIso,
  });

  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);

  const [overview, setOverview] = useState<any>(null);
  const [tableData, setTableData] = useState<any>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [loadingTable, setLoadingTable] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exportingScope, setExportingScope] = useState<string | null>(null);

  // Table query controls
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [authorFilter, setAuthorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [articleTypeFilter, setArticleTypeFilter] = useState('all');
  const [onlyWithViews, setOnlyWithViews] = useState(false);
  const [sortBy, setSortBy] = useState('totalViews');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  // Debounce search input
  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 280);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const buildDateParams = useCallback(() => {
    const sp = new URLSearchParams();
    sp.set('range', range);
    if (range === 'custom') {
      sp.set('startDate', appliedCustom.start);
      sp.set('endDate', appliedCustom.end);
    }
    return sp;
  }, [range, appliedCustom]);

  const loadOverview = useCallback(
    async (notify = false) => {
      setLoadingOverview(true);
      setErrorMsg(null);
      try {
        const sp = buildDateParams();
        const res = await masterApiFetch(`/analytics/articles/overview?${sp.toString()}`);
        setOverview(res);
        if (notify) onSuccessToast?.('تم تحديث لوحة تحليلات المقالات بنجاح');
      } catch (err: any) {
        setErrorMsg(err?.message || 'تعذر تحميل ملخص تحليلات المقالات من الخادم.');
      } finally {
        setLoadingOverview(false);
      }
    },
    [buildDateParams, onSuccessToast]
  );

  const loadTable = useCallback(async () => {
    setLoadingTable(true);
    try {
      const sp = buildDateParams();
      if (searchQuery) sp.set('search', searchQuery);
      if (categoryFilter !== 'all') sp.set('category', categoryFilter);
      if (authorFilter !== 'all') sp.set('author', authorFilter);
      if (statusFilter !== 'all') sp.set('status', statusFilter);
      if (articleTypeFilter !== 'all') sp.set('articleType', articleTypeFilter);
      if (onlyWithViews) sp.set('onlyWithViews', 'true');
      sp.set('sortBy', sortBy);
      sp.set('sortDir', sortDir);
      sp.set('page', String(page));
      sp.set('pageSize', String(pageSize));
      const res = await masterApiFetch(`/analytics/articles/list?${sp.toString()}`);
      setTableData(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل جدول أداء المقالات.');
    } finally {
      setLoadingTable(false);
    }
  }, [
    buildDateParams,
    searchQuery,
    categoryFilter,
    authorFilter,
    statusFilter,
    articleTypeFilter,
    onlyWithViews,
    sortBy,
    sortDir,
    page,
  ]);

  useEffect(() => {
    if (!selectedArticleId) {
      void loadOverview(false);
    }
  }, [loadOverview, selectedArticleId]);

  useEffect(() => {
    if (!selectedArticleId) {
      void loadTable();
    }
  }, [loadTable, selectedArticleId]);

  const handleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
    setPage(1);
  };

  const handleExportCsv = async (scope: 'articles' | 'sources') => {
    setExportingScope(scope);
    try {
      const sp = buildDateParams();
      sp.set('scope', scope);
      if (scope === 'articles') {
        if (searchQuery) sp.set('search', searchQuery);
        if (categoryFilter !== 'all') sp.set('category', categoryFilter);
        if (authorFilter !== 'all') sp.set('author', authorFilter);
        if (statusFilter !== 'all') sp.set('status', statusFilter);
        if (articleTypeFilter !== 'all') sp.set('articleType', articleTypeFilter);
        if (onlyWithViews) sp.set('onlyWithViews', 'true');
      }
      const token = getAdminAuthToken();
      const url = resolveApiUrl(`/api/admin/master/analytics/articles/export.csv?${sp.toString()}`);
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download =
        scope === 'sources'
          ? `goldprice-article-sources-${range}.csv`
          : `goldprice-articles-performance-${range}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(dlUrl);
      onSuccessToast?.('تم تصدير ملف CSV بنجاح');
    } catch {
      setErrorMsg('تعذر تصدير ملف CSV.');
    } finally {
      setExportingScope(null);
    }
  };

  if (selectedArticleId) {
    return (
      <ArticleAnalyticsDetailView
        articleId={selectedArticleId}
        range={range}
        customStart={appliedCustom.start}
        customEnd={appliedCustom.end}
        onChangeRange={(nextRange, s, e) => {
          setRange(nextRange);
          if (s && e) setAppliedCustom({ start: s, end: e });
        }}
        onBack={() => setSelectedArticleId(null)}
        onSuccessToast={onSuccessToast}
      />
    );
  }

  const kpis = overview?.kpis || {};
  const charts = overview?.charts || {};
  const historical = overview?.historicalData || {};
  const dailySeries = Array.isArray(charts.dailySeries) ? charts.dailySeries : [];
  const hourlySeries = Array.isArray(charts.hourlySeries) ? charts.hourlySeries : [];
  const websiteVsAppVsPush = (Array.isArray(charts.websiteVsAppVsPush) ? charts.websiteVsAppVsPush : []).map((row: any) => ({
    ...row,
    shortLabel: row.key === 'website' ? 'الموقع' : row.key === 'app' ? 'التطبيق' : 'Push',
  }));
  const androidVsIos = Array.isArray(charts.androidVsIos) ? charts.androidVsIos : [];
  const channelMix = Array.isArray(charts.channelMix) ? charts.channelMix : [];
  const newVsReturning = charts.newVsReturning || { newVisitors: 0, returningVisitors: 0 };
  const topCampaigns = Array.isArray(overview?.topCampaigns) ? overview.topCampaigns : [];

  const items = Array.isArray(tableData?.items) ? tableData.items : [];
  const facets = tableData?.facets || { categories: [], authors: [], statuses: [] };
  const pagination = tableData?.pagination || { page: 1, totalPages: 1, totalCount: 0, pageSize };

  const newVsReturningChartData = [
    { name: 'زوار جدد', value: Number(newVsReturning.newVisitors || 0) },
    { name: 'زوار عائدون', value: Number(newVsReturning.returningVisitors || 0) },
  ];

  const kpiCards = [
    {
      label: 'إجمالي مشاهدات المقالات',
      value: Number(kpis.totalViews || 0).toLocaleString('en-US'),
      sub:
        kpis.trends?.totalViews?.direction === 'up'
          ? `+${kpis.trends.totalViews.pct}% مقارنة بالفترة السابقة`
          : kpis.trends?.totalViews?.direction === 'down'
            ? `${kpis.trends.totalViews.pct}% مقارنة بالفترة السابقة`
            : `${Number(kpis.sessions || 0).toLocaleString('en-US')} جلسة قراءة`,
      icon: Eye,
      color: 'text-[#DFBE6F]',
    },
    {
      label: 'القراء الفريدون',
      value: Number(kpis.uniqueViewers || 0).toLocaleString('en-US'),
      sub: `${Number(newVsReturning.returningVisitors || 0)} عائد • ${Number(newVsReturning.newVisitors || 0)} جديد`,
      icon: Users,
      color: 'text-sky-300',
    },
    {
      label: 'مشاهدات الموقع (Web)',
      value: Number(kpis.websiteViews || 0).toLocaleString('en-US'),
      sub:
        Number(kpis.totalViews || 0) > 0
          ? `${((Number(kpis.websiteViews || 0) / Number(kpis.totalViews || 1)) * 100).toFixed(1)}% من الإجمالي`
          : '0% من الإجمالي',
      icon: Globe,
      color: 'text-emerald-300',
    },
    {
      label: 'مشاهدات Android',
      value: Number(kpis.androidViews || 0).toLocaleString('en-US'),
      sub: 'القراءة داخل تطبيق Android',
      icon: Smartphone,
      color: 'text-lime-300',
    },
    {
      label: 'مشاهدات iOS',
      value: Number(kpis.iosViews || 0).toLocaleString('en-US'),
      sub: 'القراءة داخل تطبيق iOS',
      icon: Smartphone,
      color: 'text-cyan-300',
    },
    {
      label: 'مشاهدات عبر إشعارات Push',
      value: Number(kpis.pushAttributedViews || 0).toLocaleString('en-US'),
      sub: 'مصدر استحواذ (لا يُجمع مرتين مع المنصة)',
      icon: Bell,
      color: 'text-amber-300',
    },
    {
      label: 'متوسط وقت القراءة النشط',
      value: formatDuration(Number(kpis.avgReadingTimeSec || 0)),
      sub: `متوسط التمرير ${Number(kpis.avgScrollDepthPct || 0)}% (دون وقت الخمول)`,
      icon: Clock,
      color: 'text-violet-300',
    },
    {
      label: 'معدل التفاعل',
      value: `${Number(kpis.engagementRate || 0)}%`,
      sub: 'قراءة ≥ 15ث أو تمرير ≥ 50%',
      icon: Activity,
      color: 'text-rose-300',
    },
  ];

  return (
    <div className="space-y-6 text-right" dir="rtl" data-testid="article-analytics-dashboard">
      {/* Header & Date Filters */}
      <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-3 rounded-2xl bg-[#14141A] border border-[#C9A24B]/35 text-[#DFBE6F] shrink-0">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-[#F5F6F8]">
                تحليلات المقالات المتقدمة — المصادر والمنصات والإشعارات
              </h1>
              <p className="text-xs text-[#B0B5BF] mt-1 leading-relaxed">
                تتبع مستقل ودقيق لأداء كل مقال عبر الموقع وAndroid وiOS وحملات Push بدون عدّ مزدوج وبدون تخزين بيانات شخصية (Zero PII).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportCsv('articles')}
              disabled={exportingScope !== null}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير المقالات CSV</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportCsv('sources')}
              disabled={exportingScope !== null}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير المصادر CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void loadOverview(true);
                void loadTable();
              }}
              disabled={loadingOverview || loadingTable}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#15151B] hover:bg-[#1E1E28] border border-white/15 text-xs font-bold text-[#F5F6F8] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        {/* Date Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
          <div className="inline-flex flex-wrap items-center p-1 rounded-2xl bg-[#111116] border border-white/10 gap-1">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setRange(opt.key);
                  setPage(1);
                }}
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

          {range === 'custom' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs text-[#B0B5BF]">
                <Calendar className="w-3.5 h-3.5 text-[#DFBE6F]" />
                <span>من</span>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="bg-[#14141B] border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white"
                />
                <span>إلى</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="bg-[#14141B] border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setAppliedCustom({ start: customStart, end: customEnd });
                  setPage(1);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-xs font-black cursor-pointer"
              >
                تطبيق النطاق
              </button>
            </div>
          )}

          {overview?.window && (
            <div className="text-[11px] font-bold text-[#9EA4B0]">
              النطاق النشط:{' '}
              <span className="text-[#DFBE6F] font-mono">
                {overview.window.startDate} → {overview.window.endDate}
              </span>{' '}
              ({overview.window.daysCount} يوم)
            </div>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Attribution Integrity & Historical Data Distinction Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="p-4 rounded-2xl bg-[#0D0D14] border border-[#C9A24B]/30 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#DFBE6F] shrink-0 mt-0.5" />
          <div className="text-[11px] text-[#C8CDD6] leading-relaxed">
            <span className="font-black text-[#DFBE6F] block mb-0.5">
              إسناد دقيق بدون عدّ مزدوج (Single-Event Dual-Axis Attribution)
            </span>
            كل زيارة مقال تُسجّل كحدث فريد واحد (<code className="text-[#DFBE6F]">event_id</code>). عند فتح المقال من إشعار Push، يُسجّل الإشعار كـ<strong>مصدر استحواذ</strong> بينما تُسجّل منصة القراءة الفعلية (Web أو Android أو iOS) بشكل منفصل، ولا يُحتسب إرسال الإشعار كمشاهدة.
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#0D0D14] border border-sky-500/25 flex items-start gap-3">
          <History className="w-5 h-5 text-sky-300 shrink-0 mt-0.5" />
          <div className="text-[11px] text-[#C8CDD6] leading-relaxed">
            <span className="font-black text-sky-300 block mb-0.5">
              فصل البيانات التاريخية عن التتبع الجديد الدقيق
            </span>
            بدأ التتبع المفصّل بالمصادر والمنصات بتاريخ:{' '}
            <span className="font-mono text-white">
              {historical.trackingStartedAt ? String(historical.trackingStartedAt).slice(0, 10) : todayIso}
            </span>
            . المشاهدات التاريخية غير مُسنَدة المصدر سابقًا:{' '}
            <span className="font-black text-white">
              {Number(historical.legacyUnattributedViews || 0).toLocaleString('en-US')}
            </span>{' '}
            (مفصولة تمامًا ولا يتم تخمين مصدرها أو خلطها بالأرقام الجديدة).
          </div>
        </div>
      </div>

      {/* 8 Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="bg-[#0A0A0D] border border-white/10 hover:border-[#C9A24B]/35 rounded-2xl p-4 transition flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#9EA4B0]">{c.label}</span>
                <Icon className={`w-4 h-4 shrink-0 ${c.color}`} />
              </div>
              <div className="text-2xl font-black text-[#F5F6F8] tabular-nums">{c.value}</div>
              <div className="text-[11px] text-[#8E95A3] leading-snug">{c.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Charts Section 1: Daily Views + Hourly Views */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-black text-[#F5F6F8]">المشاهدات اليومية للمقالات (الموقع vs التطبيق vs Push)</h2>
            <span className="text-[11px] text-[#8E95A3]">يوميًا</span>
          </div>
          <div className="h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="date" tick={{ fill: '#9EA4B0', fontSize: 10 }} tickFormatter={(v) => String(v).slice(5)} />
                <YAxis tick={{ fill: '#9EA4B0', fontSize: 10 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111118',
                    borderColor: 'rgba(201,162,75,0.35)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F5F6F8',
                  }}
                />
                <Area type="monotone" dataKey="views" name="الإجمالي" stroke="#DFBE6F" fill="rgba(223,190,111,0.18)" strokeWidth={2} />
                <Area type="monotone" dataKey="web" name="الموقع" stroke="#34D399" fill="rgba(52,211,153,0.12)" strokeWidth={1.5} />
                <Area type="monotone" dataKey="app" name="التطبيق" stroke="#38BDF8" fill="rgba(56,189,248,0.12)" strokeWidth={1.5} />
                <Area type="monotone" dataKey="push" name="إشعارات Push" stroke="#F59E0B" fill="rgba(245,158,11,0.10)" strokeWidth={1.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-black text-[#F5F6F8]">التوزيع الساعي لمشاهدات المقالات (24 ساعة)</h2>
            <span className="text-[11px] text-[#8E95A3]">UTC 00:00 – 23:00</span>
          </div>
          <div className="h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="label" tick={{ fill: '#9EA4B0', fontSize: 10 }} interval={2} />
                <YAxis tick={{ fill: '#9EA4B0', fontSize: 10 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111118',
                    borderColor: 'rgba(201,162,75,0.35)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F5F6F8',
                  }}
                />
                <Bar dataKey="web" stackId="a" name="الموقع" fill="#34D399" radius={[0, 0, 0, 0]} />
                <Bar dataKey="app" stackId="a" name="التطبيق" fill="#38BDF8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Section 2: Website vs App vs Push | Android vs iOS | Channel Mix | New vs Returning */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Website vs App vs Push */}
        <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-5">
          <h3 className="text-xs font-black text-[#F5F6F8] mb-1">الموقع مقابل التطبيق مقابل Push</h3>
          <p className="text-[10px] text-[#8E95A3] mb-3">Push مصدر استحواذ متقاطع مع المنصة</p>
          <div className="h-44 min-w-0" dir="ltr">
            <ResponsiveContainer width="100%" height={176} minWidth={0}>
              <BarChart data={websiteVsAppVsPush} layout="vertical" margin={{ left: 10, right: 12 }}>
                <XAxis type="number" tick={{ fill: '#9EA4B0', fontSize: 10 }} allowDecimals={false} />
                <YAxis type="category" dataKey="shortLabel" tick={{ fill: '#D4D8E0', fontSize: 11 }} width={58} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111118',
                    borderColor: 'rgba(201,162,75,0.35)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="views" name="المشاهدات" radius={[0, 6, 6, 0]} isAnimationActive={false}>
                  {websiteVsAppVsPush.map((_: any, i: number) => (
                    <Cell key={i} fill={['#34D399', '#38BDF8', '#DFBE6F'][i % 3]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Android vs iOS */}
        <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-5">
          <h3 className="text-xs font-black text-[#F5F6F8] mb-1">تطبيق Android مقابل iOS</h3>
          <p className="text-[10px] text-[#8E95A3] mb-3">توزيع القراءة داخل تطبيقات الجوال</p>
          <div className="h-36" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={androidVsIos} dataKey="views" nameKey="labelAr" cx="50%" cy="50%" innerRadius={34} outerRadius={58} paddingAngle={4}>
                  <Cell fill="#84CC16" />
                  <Cell fill="#38BDF8" />
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111118',
                    borderColor: 'rgba(201,162,75,0.35)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-around text-xs mt-2">
            <div className="text-center">
              <div className="text-[#9EA4B0] text-[10px]">Android</div>
              <div className="font-black text-lime-300 tabular-nums">{Number(kpis.androidViews || 0)}</div>
            </div>
            <div className="text-center">
              <div className="text-[#9EA4B0] text-[10px]">iOS</div>
              <div className="font-black text-cyan-300 tabular-nums">{Number(kpis.iosViews || 0)}</div>
            </div>
          </div>
        </div>

        {/* Search vs Social vs Direct vs Push vs Referral */}
        <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-5">
          <h3 className="text-xs font-black text-[#F5F6F8] mb-1">محركات البحث vs السوشيال vs المباشر</h3>
          <p className="text-[10px] text-[#8E95A3] mb-3">توزيع مصادر الزيارات</p>
          <div className="space-y-2.5 mt-2">
            {channelMix.map((ch: any, idx: number) => {
              const total = Number(kpis.totalViews || 0);
              const pct = total > 0 ? Math.round((Number(ch.views || 0) / total) * 100) : 0;
              return (
                <div key={ch.key} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#E5E8EE]">{ch.labelAr}</span>
                    <span className="font-black text-[#DFBE6F] tabular-nums">
                      {ch.views} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, pct)}%`,
                        backgroundColor: PIE_COLORS[idx % PIE_COLORS.length],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* New vs Returning Visitors */}
        <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-5">
          <h3 className="text-xs font-black text-[#F5F6F8] mb-1">الزوار الجدد مقابل العائدين</h3>
          <p className="text-[10px] text-[#8E95A3] mb-3">قياس ولاء القراء للمحتوى</p>
          <div className="h-36" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={newVsReturningChartData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={34} outerRadius={58} paddingAngle={4}>
                  <Cell fill="#DFBE6F" />
                  <Cell fill="#A78BFA" />
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111118',
                    borderColor: 'rgba(201,162,75,0.35)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-around text-xs mt-2">
            <div className="text-center">
              <div className="text-[#9EA4B0] text-[10px]">جدد</div>
              <div className="font-black text-[#DFBE6F] tabular-nums">{Number(newVsReturning.newVisitors || 0)}</div>
            </div>
            <div className="text-center">
              <div className="text-[#9EA4B0] text-[10px]">عائدون</div>
              <div className="font-black text-violet-300 tabular-nums">{Number(newVsReturning.returningVisitors || 0)}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Top Push Campaigns Driving Article Views */}
      {topCampaigns.length > 0 && (
        <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#DFBE6F]" />
              <h2 className="text-sm font-black text-[#F5F6F8]">أبرز حملات الإشعارات الجالبة لقراءات المقالات</h2>
            </div>
            <span className="text-[11px] text-[#8E95A3]">زيارات موثّقة فقط عبر روابط الحملات</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead>
                <tr className="border-b border-white/10 text-[#9EA4B0]">
                  <th className="py-2 px-3">الحملة</th>
                  <th className="py-2 px-3">الزيارات الفعلية</th>
                  <th className="py-2 px-3">القراء الفريدون</th>
                  <th className="py-2 px-3">Web / Android / iOS</th>
                  <th className="py-2 px-3">متوسط القراءة</th>
                  <th className="py-2 px-3">معدل التفاعل</th>
                </tr>
              </thead>
              <tbody>
                {topCampaigns.slice(0, 6).map((c: any) => (
                  <tr key={c.campaignId} className="border-b border-white/5 hover:bg-white/[0.02]">
                    <td className="py-2 px-3">
                      <div className="font-bold text-[#F5F6F8]">{c.title}</div>
                      <div className="text-[10px] text-[#8E95A3] font-mono">{c.campaignId}</div>
                    </td>
                    <td className="py-2 px-3 font-black text-[#DFBE6F] tabular-nums">{c.views}</td>
                    <td className="py-2 px-3 tabular-nums text-white">{c.uniqueViewers}</td>
                    <td className="py-2 px-3 tabular-nums text-[#C8CDD6]">
                      {c.webViews} / {c.androidViews} / {c.iosViews}
                    </td>
                    <td className="py-2 px-3 tabular-nums text-[#C8CDD6]">{formatDuration(c.avgReadingTimeSec)}</td>
                    <td className="py-2 px-3 tabular-nums font-bold text-emerald-300">{c.engagementRate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Articles Performance Table */}
      <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#DFBE6F]" />
            <h2 className="text-base font-black text-[#F5F6F8]">جدول أداء المقالات ({pagination.totalCount})</h2>
            <span className="text-[11px] text-[#8E95A3] hidden sm:inline">• اضغط على أي مقال لعرض تقريره التفصيلي</span>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#C8CDD6] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyWithViews}
              onChange={(e) => {
                setOnlyWithViews(e.target.checked);
                setPage(1);
              }}
              className="rounded border-white/20 bg-[#14141B] accent-[#C9A24B]"
            />
            <span>إظهار المقالات ذات المشاهدات فقط</span>
          </label>
        </div>

        {/* Search & Filter Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8E95A3] absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ابحث بعنوان المقال أو الرابط..."
              className="w-full pr-9 pl-3 py-2 rounded-xl bg-[#13131A] border border-white/10 text-xs text-white placeholder-[#7A818E] focus:outline-none focus:border-[#C9A24B]/60"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-[#13131A] border border-white/10 text-xs text-white"
          >
            <option value="all">جميع التصنيفات</option>
            {facets.categories.map((c: string) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={authorFilter}
            onChange={(e) => {
              setAuthorFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-[#13131A] border border-white/10 text-xs text-white"
          >
            <option value="all">جميع الكتّاب</option>
            {facets.authors.map((a: string) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-[#13131A] border border-white/10 text-xs text-white"
          >
            <option value="all">جميع حالات النشر</option>
            {facets.statuses.map((s: string) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={articleTypeFilter}
            onChange={(e) => {
              setArticleTypeFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-[#13131A] border border-white/10 text-xs text-white"
          >
            <option value="all">كل أنواع المحتوى</option>
            <option value="cms_news">أخبار ومقالات CMS</option>
            <option value="encyclopedia">الموسوعة المالية</option>
            <option value="academy">الأكاديمية والأدلة</option>
            <option value="knowledge">مركز المعرفة</option>
          </select>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[#9EA4B0] bg-[#101016]">
                {[
                  { key: 'title', label: 'المقال' },
                  { key: 'publishedAt', label: 'تاريخ النشر' },
                  { key: 'totalViews', label: 'المشاهدات' },
                  { key: 'uniqueViewers', label: 'فريدون' },
                  { key: 'websiteViews', label: 'الموقع' },
                  { key: 'androidViews', label: 'Android' },
                  { key: 'iosViews', label: 'iOS' },
                  { key: 'pushViews', label: 'Push' },
                  { key: 'avgReadingTimeSec', label: 'متوسط القراءة' },
                  { key: 'engagementRate', label: 'التفاعل' },
                  { key: 'trendPct', label: 'الاتجاه' },
                ].map((col) => (
                  <th key={col.key} className="py-3 px-2.5 font-bold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      className={`inline-flex items-center gap-1 cursor-pointer hover:text-white ${
                        sortBy === col.key ? 'text-[#DFBE6F]' : ''
                      }`}
                    >
                      <span>{col.label}</span>
                      <ArrowUpDown className="w-3 h-3 opacity-70" />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loadingTable ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-[#8E95A3]">
                    جارٍ تحميل بيانات أداء المقالات...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-[#8E95A3]">
                    لا توجد مقالات مطابقة لمعايير التصفية الحالية.
                  </td>
                </tr>
              ) : (
                items.map((row: any) => (
                  <tr
                    key={row.articleId}
                    onClick={() => setSelectedArticleId(row.articleId)}
                    className="border-b border-white/5 hover:bg-[#C9A24B]/[0.07] cursor-pointer transition"
                  >
                    <td className="py-3 px-2.5 max-w-[280px]">
                      <div className="font-bold text-[#F5F6F8] line-clamp-1">{row.title}</div>
                      <div className="text-[10px] text-[#8E95A3] mt-0.5 flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-white/5 text-[#C8CDD6]">{row.category}</span>
                        <span className="truncate">{row.author}</span>
                      </div>
                    </td>
                    <td className="py-3 px-2.5 whitespace-nowrap text-[#B0B5BF] tabular-nums">
                      {row.publishedAt ? new Date(row.publishedAt).toLocaleDateString('ar-EG') : '—'}
                    </td>
                    <td className="py-3 px-2.5 font-black text-[#DFBE6F] tabular-nums">
                      {Number(row.totalViews || 0).toLocaleString('en-US')}
                    </td>
                    <td className="py-3 px-2.5 font-bold text-white tabular-nums">
                      {Number(row.uniqueViewers || 0).toLocaleString('en-US')}
                    </td>
                    <td className="py-3 px-2.5 text-emerald-300 tabular-nums">{row.websiteViews}</td>
                    <td className="py-3 px-2.5 text-lime-300 tabular-nums">{row.androidViews}</td>
                    <td className="py-3 px-2.5 text-cyan-300 tabular-nums">{row.iosViews}</td>
                    <td className="py-3 px-2.5 text-amber-300 font-bold tabular-nums">{row.pushViews}</td>
                    <td className="py-3 px-2.5 text-[#D4D8E0] whitespace-nowrap tabular-nums">
                      {formatDuration(row.avgReadingTimeSec)}
                    </td>
                    <td className="py-3 px-2.5 font-bold text-sky-300 tabular-nums">{row.engagementRate}%</td>
                    <td className="py-3 px-2.5 whitespace-nowrap">
                      {row.trendDirection === 'up' && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 font-bold tabular-nums">
                          <TrendingUp className="w-3 h-3" />+{row.trendPct}%
                        </span>
                      )}
                      {row.trendDirection === 'down' && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-300 font-bold tabular-nums">
                          <TrendingDown className="w-3 h-3" />
                          {row.trendPct}%
                        </span>
                      )}
                      {row.trendDirection === 'new' && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#C9A24B]/20 text-[#DFBE6F] font-bold">
                          جديد
                        </span>
                      )}
                      {row.trendDirection === 'flat' && (
                        <span className="text-[#7A818E] font-bold">0%</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs text-[#B0B5BF]">
            <div>
              صفحة <span className="text-white font-black">{pagination.page}</span> من{' '}
              <span className="text-white font-black">{pagination.totalPages}</span> (إجمالي {pagination.totalCount} مقال)
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#15151B] border border-white/10 hover:bg-[#1E1E28] disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
                <span>السابق</span>
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#15151B] border border-white/10 hover:bg-[#1E1E28] disabled:opacity-40 cursor-pointer"
              >
                <span>التالي</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ArticleAnalyticsAdminView;
