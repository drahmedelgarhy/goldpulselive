import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Clock,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Layers,
  Monitor,
  RefreshCw,
  Repeat,
  Smartphone,
  TrendingDown,
  TrendingUp,
  Users,
  Activity,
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
  ComposedChart,
  Line,
} from 'recharts';
import { masterApiFetch } from '../master/masterApiClient';
import { resolveApiUrl } from '../../../services/capacitorRuntimeBridge';

export type ArticleDateRangeKey = 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'custom';

interface ArticleAnalyticsDetailViewProps {
  articleId: string;
  range: ArticleDateRangeKey;
  customStart: string;
  customEnd: string;
  onChangeRange: (r: ArticleDateRangeKey, start?: string, end?: string) => void;
  onBack: () => void;
  onSuccessToast?: (msg: string) => void;
}

const SOURCE_LABELS_AR: Record<string, string> = {
  push_notification: 'إشعارات Push',
  search: 'محركات البحث',
  social: 'التواصل الاجتماعي',
  direct: 'مباشر',
  external_referral: 'مصادر خارجية',
  internal_web: 'تصفح داخلي بالموقع',
  in_app: 'تصفح داخلي بالتطبيق',
};

const DEVICE_LABELS_AR: Record<string, string> = {
  mobile: 'هاتف محمول',
  desktop: 'كمبيوتر',
  tablet: 'جهاز لوحي',
};

const PIE_COLORS = ['#DFBE6F', '#34D399', '#38BDF8', '#A78BFA', '#FB7185', '#F59E0B', '#94A3B8'];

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

export const ArticleAnalyticsDetailView: React.FC<ArticleAnalyticsDetailViewProps> = ({
  articleId,
  range,
  customStart,
  customEnd,
  onChangeRange,
  onBack,
  onSuccessToast,
}) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const buildQuery = useCallback(() => {
    const sp = new URLSearchParams();
    sp.set('range', range);
    if (range === 'custom' && customStart && customEnd) {
      sp.set('startDate', customStart);
      sp.set('endDate', customEnd);
    }
    return sp.toString();
  }, [range, customStart, customEnd]);

  const loadDetail = useCallback(
    async (notify = false) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await masterApiFetch(`/analytics/articles/${encodeURIComponent(articleId)}?${buildQuery()}`);
        setData(res);
        if (notify && onSuccessToast) {
          onSuccessToast('تم تحديث تقرير المقال التفصيلي');
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'تعذر تحميل تفاصيل تحليلات المقال.');
      } finally {
        setLoading(false);
      }
    },
    [articleId, buildQuery, onSuccessToast]
  );

  useEffect(() => {
    void loadDetail(false);
  }, [loadDetail]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const token = getAdminAuthToken();
      const url = resolveApiUrl(
        `/api/admin/master/analytics/articles/export.csv?scope=article&articleId=${encodeURIComponent(articleId)}&${buildQuery()}`
      );
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = `goldprice-article-${articleId}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(dlUrl);
      onSuccessToast?.('تم تصدير تقرير المقال بصيغة CSV بنجاح');
    } catch {
      setErrorMsg('تعذر تصدير ملف CSV للمقال.');
    } finally {
      setExporting(false);
    }
  };

  const article = data?.article || {};
  const kpis = data?.kpis || {};
  const dailySeries = Array.isArray(data?.dailySeries) ? data.dailySeries : [];
  const hourlySeries = Array.isArray(data?.hourlySeries) ? data.hourlySeries : [];
  const trafficSources = Array.isArray(data?.trafficSources) ? data.trafficSources : [];
  const platformDistribution = Array.isArray(data?.platformDistribution) ? data.platformDistribution : [];
  const referralSources = Array.isArray(data?.referralSources) ? data.referralSources : [];
  const notificationCampaigns = Array.isArray(data?.notificationCampaigns) ? data.notificationCampaigns : [];
  const deviceDistribution = Array.isArray(data?.deviceDistribution) ? data.deviceDistribution : [];

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Top Bar */}
      <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#15151B] hover:bg-[#1E1E27] border border-white/10 text-xs font-bold text-[#F5F6F8] cursor-pointer transition"
          >
            <ArrowRight className="w-4 h-4 text-[#DFBE6F]" />
            <span>العودة إلى لوحة تحليلات المقالات</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {(['today', 'yesterday', '7d', '30d', '90d'] as ArticleDateRangeKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => onChangeRange(key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  range === key
                    ? 'bg-[#C9A24B] text-[#050506]'
                    : 'bg-[#13131A] text-[#B0B5BF] border border-white/10 hover:text-white'
                }`}
              >
                {key === 'today'
                  ? 'اليوم'
                  : key === 'yesterday'
                    ? 'أمس'
                    : key === '7d'
                      ? '7 أيام'
                      : key === '30d'
                        ? '30 يومًا'
                        : '90 يومًا'}
              </button>
            ))}

            <button
              type="button"
              onClick={() => void handleExportCsv()}
              disabled={exporting || loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير CSV</span>
            </button>

            <button
              type="button"
              onClick={() => void loadDetail(true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#15151B] hover:bg-[#1D1D26] border border-white/15 text-xs font-bold text-[#F5F6F8] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-white/10">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#9EA4B0] mb-1.5">
              <span className="px-2 py-0.5 rounded-lg bg-[#C9A24B]/15 text-[#DFBE6F] border border-[#C9A24B]/30 font-bold">
                {article.category || 'عام'}
              </span>
              <span>الكاتب: {article.author || 'GoldPulse Live Editorial Desk'}</span>
              {article.publishedAt && (
                <span>• نُشر: {new Date(article.publishedAt).toLocaleDateString('ar-EG')}</span>
              )}
              {data?.window && (
                <span className="text-[#DFBE6F]">
                  • الفترة: {data.window.startDate} ← {data.window.endDate}
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8] leading-snug">
              {article.title || articleId}
            </h2>
          </div>

          {article.path && (
            <a
              href={article.path}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#14141B] hover:bg-[#1D1D27] border border-white/10 text-xs font-bold text-[#DFBE6F] shrink-0"
            >
              <span>معاينة المقال</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          {
            label: 'إجمالي المشاهدات',
            val: Number(kpis.totalViews || 0).toLocaleString('en-US'),
            sub:
              kpis.trend?.direction === 'up'
                ? `+${kpis.trend.pct}% مقارنة بالفترة السابقة`
                : kpis.trend?.direction === 'down'
                  ? `${kpis.trend.pct}% مقارنة بالفترة السابقة`
                  : kpis.trend?.direction === 'new'
                    ? 'نشاط جديد في الفترة'
                    : 'مستقر',
            icon: Eye,
            accent: 'text-[#DFBE6F]',
          },
          {
            label: 'القراء الفريدون',
            val: Number(kpis.uniqueViewers || 0).toLocaleString('en-US'),
            sub: `${Number(kpis.sessions || 0).toLocaleString('en-US')} جلسة قراءة`,
            icon: Users,
            accent: 'text-sky-300',
          },
          {
            label: 'الموقع / Android / iOS',
            val: `${Number(kpis.websiteViews || 0)} / ${Number(kpis.androidViews || 0)} / ${Number(kpis.iosViews || 0)}`,
            sub: 'المنصة الفعلية للقراءة',
            icon: Smartphone,
            accent: 'text-emerald-300',
          },
          {
            label: 'زيارات من إشعارات Push',
            val: Number(kpis.pushAttributedViews || 0).toLocaleString('en-US'),
            sub: 'زيارات فعلية عبر روابط الحملات',
            icon: Bell,
            accent: 'text-amber-300',
          },
          {
            label: 'متوسط القراءة النشطة',
            val: formatDuration(Number(kpis.avgReadingTimeSec || 0)),
            sub: `عمق التمرير ${Number(kpis.avgScrollDepthPct || 0)}% • تفاعل ${Number(kpis.engagementRate || 0)}%`,
            icon: Clock,
            accent: 'text-violet-300',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-[#0A0A0D] border border-white/10 rounded-2xl p-4 flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#9EA4B0]">{card.label}</span>
                <Icon className={`w-4 h-4 ${card.accent}`} />
              </div>
              <div className="text-xl font-black text-[#F5F6F8] tabular-nums">{card.val}</div>
              <div className="text-[11px] text-[#8E95A3]">{card.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Returning Visitors + Engagement Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bg-[#0A0A0D] border border-white/10 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-[#9EA4B0] font-bold">الزوار العائدون مقابل الجدد</div>
            <div className="text-lg font-black text-[#F5F6F8] mt-1">
              {Number(kpis.returningViewers || 0)} عائد / {Number(kpis.newViewers || 0)} جديد
            </div>
            <div className="text-[11px] text-emerald-300 mt-0.5">
              نسبة العائدين: {Number(kpis.returningRatePct || 0)}%
            </div>
          </div>
          <Repeat className="w-6 h-6 text-emerald-400/80" />
        </div>

        <div className="bg-[#0A0A0D] border border-white/10 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-[#9EA4B0] font-bold">عمق التمرير (Scroll Depth)</div>
            <div className="text-lg font-black text-[#F5F6F8] mt-1">{Number(kpis.avgScrollDepthPct || 0)}%</div>
            <div className="w-40 h-1.5 rounded-full bg-white/10 mt-2 overflow-hidden">
              <div
                className="h-full bg-[#DFBE6F] rounded-full"
                style={{ width: `${Math.min(100, Number(kpis.avgScrollDepthPct || 0))}%` }}
              />
            </div>
          </div>
          <Layers className="w-6 h-6 text-[#DFBE6F]/80" />
        </div>

        <div className="bg-[#0A0A0D] border border-white/10 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-[#9EA4B0] font-bold">معدل التفاعل الإجمالي</div>
            <div className="text-lg font-black text-[#F5F6F8] mt-1">{Number(kpis.engagementRate || 0)}%</div>
            <div className="text-[11px] text-[#8E95A3] mt-0.5">قراءة نشطة ≥ 15ث أو تمرير ≥ 50%</div>
          </div>
          <Activity className="w-6 h-6 text-sky-400/80" />
        </div>
      </div>

      {/* Charts Row 1: Daily Views & Engagement Over Time + Hourly Distribution */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-5 min-w-0">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-black text-[#F5F6F8]">المشاهدات اليومية وتطور التفاعل بمرور الوقت</h3>
            <span className="text-[11px] text-[#8E95A3]">يوميًا (UTC)</span>
          </div>
          <div className="w-full h-64 min-w-0" dir="ltr">
            {loading ? (
              <div className="w-full h-full rounded-2xl bg-white/[0.03] animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height={256} minWidth={0}>
                <ComposedChart data={dailySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" tick={{ fill: '#9EA4B0', fontSize: 10 }} tickFormatter={(v) => String(v).slice(5)} />
                  <YAxis yAxisId="left" tick={{ fill: '#9EA4B0', fontSize: 10 }} allowDecimals={false} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fill: '#38BDF8', fontSize: 10 }} unit="%" domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111118',
                      borderColor: 'rgba(201,162,75,0.35)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#F5F6F8',
                    }}
                  />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="views"
                    name="المشاهدات"
                    stroke="#DFBE6F"
                    fill="rgba(223,190,111,0.22)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="engagementRate"
                    name="معدل التفاعل %"
                    stroke="#38BDF8"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#38BDF8' }}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-5 min-w-0">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-black text-[#F5F6F8]">التوزيع الساعي للزيارات (00:00 – 23:00)</h3>
            <span className="text-[11px] text-[#8E95A3]">توقيت UTC</span>
          </div>
          <div className="w-full h-64 min-w-0" dir="ltr">
            {loading ? (
              <div className="w-full h-full rounded-2xl bg-white/[0.03] animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height={256} minWidth={0}>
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
                  <Bar dataKey="views" name="المشاهدات" fill="#C9A24B" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Charts Row 2: Platform Distribution + Traffic Sources + Devices */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-5 min-w-0">
          <h3 className="text-sm font-black text-[#F5F6F8] mb-3">توزيع المنصات (Platform)</h3>
          <div className="w-full h-48 min-w-0" dir="ltr">
            {loading ? (
              <div className="w-full h-full rounded-2xl bg-white/[0.03] animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height={192} minWidth={0}>
                <PieChart>
                  <Pie
                    data={platformDistribution}
                    dataKey="views"
                    nameKey="labelAr"
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={72}
                    paddingAngle={3}
                    isAnimationActive={false}
                  >
                    {platformDistribution.map((_: any, i: number) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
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
            )}
          </div>
          <div className="space-y-1.5 mt-2">
            {platformDistribution.map((p: any, i: number) => (
              <div key={p.key} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                  <span className="text-[#D4D8E0] font-bold">{p.labelAr}</span>
                </div>
                <span className="font-black text-[#F5F6F8] tabular-nums">{Number(p.views || 0).toLocaleString('en-US')}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-5">
          <h3 className="text-sm font-black text-[#F5F6F8] mb-3">مصادر الزيارات (Acquisition Sources)</h3>
          {trafficSources.length === 0 ? (
            <div className="text-xs text-[#8E95A3] py-10 text-center">لا توجد زيارات مسجلة في هذه الفترة</div>
          ) : (
            <div className="space-y-2.5">
              {trafficSources.map((src: any) => (
                <div key={src.source} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#E5E8EE]">{SOURCE_LABELS_AR[src.source] || src.source}</span>
                    <span className="text-[#DFBE6F] font-black tabular-nums">
                      {src.views} ({src.sharePct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full bg-[#C9A24B] rounded-full" style={{ width: `${Math.min(100, src.sharePct)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-5">
          <h3 className="text-sm font-black text-[#F5F6F8] mb-3">المصادر المحيلة والأجهزة</h3>
          <div className="space-y-2 mb-4">
            <div className="text-[11px] font-bold text-[#9EA4B0]">أبرز النطاقات المحيلة (Referrers)</div>
            {referralSources.length === 0 ? (
              <div className="text-xs text-[#8E95A3]">لا توجد إحالات مسجلة بعد</div>
            ) : (
              referralSources.slice(0, 6).map((ref: any) => (
                <div key={ref.domain} className="flex items-center justify-between text-xs py-1 border-b border-white/5">
                  <span className="text-[#D4D8E0] truncate max-w-[180px]" dir="ltr">
                    {ref.domain}
                  </span>
                  <span className="font-bold text-[#F5F6F8] tabular-nums">
                    {ref.views} ({ref.sharePct}%)
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="pt-2 border-t border-white/10">
            <div className="text-[11px] font-bold text-[#9EA4B0] mb-2">نوع الجهاز</div>
            <div className="flex flex-wrap gap-2">
              {deviceDistribution.map((dev: any) => (
                <div
                  key={dev.device}
                  className="px-3 py-1.5 rounded-xl bg-[#14141B] border border-white/10 text-xs flex items-center gap-1.5"
                >
                  <Monitor className="w-3.5 h-3.5 text-[#DFBE6F]" />
                  <span className="text-[#D4D8E0] font-bold">{DEVICE_LABELS_AR[dev.device] || dev.device}:</span>
                  <span className="text-white font-black tabular-nums">{dev.views}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Notification Campaign Performance for this Article */}
      <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#DFBE6F]" />
            <h3 className="text-sm font-black text-[#F5F6F8]">أداء حملات الإشعارات المرتبطة بهذا المقال</h3>
          </div>
          <span className="text-[11px] text-[#8E95A3]">
            تُحتسب فقط الزيارات الفعلية الناتجة عن النقر على رابط الحملة المتتبّع
          </span>
        </div>

        {notificationCampaigns.length === 0 ? (
          <div className="text-xs text-[#8E95A3] py-6 text-center bg-[#111116] rounded-2xl border border-white/5">
            لا توجد زيارات موثقة من حملات إشعارات لهذا المقال ضمن النطاق الزمني المختار.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead>
                <tr className="border-b border-white/10 text-[#9EA4B0]">
                  <th className="py-2.5 px-3 font-bold">الحملة</th>
                  <th className="py-2.5 px-3 font-bold">المُرسل</th>
                  <th className="py-2.5 px-3 font-bold">الزيارات الفعلية</th>
                  <th className="py-2.5 px-3 font-bold">قراء فريدون</th>
                  <th className="py-2.5 px-3 font-bold">Web / Android / iOS</th>
                  <th className="py-2.5 px-3 font-bold">متوسط القراءة</th>
                  <th className="py-2.5 px-3 font-bold">التفاعل</th>
                  <th className="py-2.5 px-3 font-bold">نسبة الزيارة</th>
                </tr>
              </thead>
              <tbody>
                {notificationCampaigns.map((c: any) => (
                  <tr key={c.campaignId} className="border-b border-white/5 hover:bg-white/[0.02]">
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-[#F5F6F8]">{c.title}</div>
                      <div className="text-[10px] text-[#8E95A3] font-mono">{c.campaignId}</div>
                    </td>
                    <td className="py-2.5 px-3 tabular-nums text-[#D4D8E0]">
                      {c.sentCount !== null ? c.sentCount.toLocaleString('en-US') : '—'}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums font-black text-[#DFBE6F]">{c.views}</td>
                    <td className="py-2.5 px-3 tabular-nums text-[#F5F6F8]">{c.uniqueViewers}</td>
                    <td className="py-2.5 px-3 tabular-nums text-[#D4D8E0]">
                      {c.webViews} / {c.androidViews} / {c.iosViews}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums text-[#D4D8E0]">{formatDuration(c.avgReadingTimeSec)}</td>
                    <td className="py-2.5 px-3 tabular-nums text-emerald-300 font-bold">{c.engagementRate}%</td>
                    <td className="py-2.5 px-3 tabular-nums text-sky-300 font-bold">
                      {c.visitRatePct !== null ? `${c.visitRatePct}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
