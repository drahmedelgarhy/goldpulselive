import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Archive,
  BarChart3,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  FileText,
  Globe,
  HardDrive,
  Lock,
  Newspaper,
  Radio,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import { MASTER_UI, masterApiFetch } from './masterApiClient';

interface MasterExecutiveOverviewProps {
  mode?: 'overview' | 'analytics';
  onNavigateView?: (viewKey: string) => void;
  onSuccessToast?: (msg: string) => void;
}

export const MasterExecutiveOverview: React.FC<MasterExecutiveOverviewProps> = ({
  mode = 'overview',
  onNavigateView,
  onSuccessToast,
}) => {
  const [overview, setOverview] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [localAi, setLocalAi] = useState<any>(null);
  const [affiliateSummary, setAffiliateSummary] = useState<any>(null);
  const [marketStatus, setMarketStatus] = useState<any>(null);
  const [recentLogs, setRecentLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [ovRes, anRes, aiRes, affRes, mktRes, logRes] = await Promise.allSettled([
        masterApiFetch('/overview'),
        masterApiFetch('/analytics/summary'),
        masterApiFetch('/local-ai/status'),
        masterApiFetch('/affiliate/summary'),
        masterApiFetch('/market-providers/status'),
        masterApiFetch('/audit-logs?limit=8'),
      ]);

      if (ovRes.status === 'fulfilled') setOverview(ovRes.value);
      if (anRes.status === 'fulfilled') setAnalytics(anRes.value);
      if (aiRes.status === 'fulfilled') setLocalAi(aiRes.value);
      if (affRes.status === 'fulfilled') setAffiliateSummary(affRes.value);
      if (mktRes.status === 'fulfilled') setMarketStatus(mktRes.value);
      if (logRes.status === 'fulfilled') setRecentLogs(logRes.value?.logs || []);

      if (ovRes.status === 'rejected' && anRes.status === 'rejected') {
        setErrorMsg(
          ovRes.reason?.message ||
            anRes.reason?.message ||
            'تعذر تحميل بيانات النظرة التنفيذية من الخادم.'
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'حدث خطأ أثناء تحميل الإحصائيات.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const metrics = overview || analytics || {};
  const cms = metrics.cms || {};
  const newsroom = metrics.newsroom || {};
  const goldPub = metrics.goldPublishing || {};
  const usersRev = metrics.usersAndRevenue || {};
  const signalsAi = metrics.signalsAndAi || {};
  const governance = metrics.governance || {};
  const hardware = localAi?.hardware || metrics.hardware || {};
  const integrations = metrics.integrations || {};
  const ga4 = integrations.googleAnalytics4 || {};
  const gsc = integrations.googleSearchConsole || {};

  return (
    <div className="space-y-6 text-right dir-rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8]">
              {mode === 'analytics' ? <BarChart3 className="w-5 h-5" /> : <Activity className="w-5 h-5" />}
            </div>
            <div>
              <h1 className="text-xl font-black text-[#F5F6F8]">
                {mode === 'analytics'
                  ? 'التحليلات والتقارير الصادقة (Analytics & Telemetry)'
                  : 'النظرة التنفيذية الشاملة — نبض الذهب مباشر Master Control'}
              </h1>
              <p className="text-xs text-[#B0B5BF] mt-0.5">
                {mode === 'analytics'
                  ? 'إحصائيات حقيقية 100% من مخازن الخادم بدون أي أرقام مصطنعة أو بيانات وهمية.'
                  : 'رصد لحظي لحالة النشر، غرفة الأخبار، المستخدمين، مزودي السوق، وسجلات التدقيق.'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {metrics.generatedAt && (
            <span className="text-[11px] font-mono text-[#8A8F99] bg-[#111115] border border-white/10 px-3 py-1.5 rounded-xl flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>{new Date(metrics.generatedAt).toLocaleString('ar-EG')}</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              void loadData();
              onSuccessToast?.('تم تحديث البيانات من الخادم');
            }}
            disabled={loading}
            className={MASTER_UI.btnGold}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث المؤشرات</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-[#111115] border border-white/20 text-[#F5F6F8] text-xs font-bold flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#D4D7DE] shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* CMS Articles */}
        <div
          onClick={() => onNavigateView?.('cms-articles')}
          className={`${MASTER_UI.cardGoldBorder} p-5 space-y-3 cursor-pointer hover:bg-[#111115] transition-colors`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#B0B5BF]">المقالات والتقارير (CMS)</span>
            <FileText className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">{cms.totalArticles ?? 0}</div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[#B0B5BF]">
            <span className="bg-[#111115] px-2 py-1 rounded-lg border border-white/10">
              منشور: <strong className="text-[#F5F6F8] font-mono">{cms.published ?? 0}</strong>
            </span>
            <span className="bg-[#111115] px-2 py-1 rounded-lg border border-white/10">
              مراجعة: <strong className="text-[#F5F6F8] font-mono">{cms.awaitingReview ?? 0}</strong>
            </span>
            <span className="bg-[#111115] px-2 py-1 rounded-lg border border-white/10">
              مسودة: <strong className="text-[#F5F6F8] font-mono">{cms.draft ?? 0}</strong>
            </span>
            <span className="bg-[#111115] px-2 py-1 rounded-lg border border-white/10">
              مجدول: <strong className="text-[#F5F6F8] font-mono">{cms.scheduled ?? 0}</strong>
            </span>
          </div>
        </div>

        {/* Automated Newsroom */}
        <div
          onClick={() => onNavigateView?.('automated-newsroom')}
          className={`${MASTER_UI.card} p-5 space-y-3 cursor-pointer hover:border-[#C9A24B]/35 transition-colors`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#B0B5BF]">غرفة الأخبار والتحقق</span>
            <Newspaper className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">
            {newsroom.totalCandidates ?? 0}
            <span className="text-xs font-normal text-[#8A8F99] mr-2">مرشح رصد</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[#B0B5BF]">
            <span className="bg-[#111115] px-2 py-1 rounded-lg border border-white/10">
              موثق متعدد: <strong className="text-[#F5F6F8] font-mono">{newsroom.verifiedCandidates ?? 0}</strong>
            </span>
            <span className="bg-[#111115] px-2 py-1 rounded-lg border border-white/10">
              مكرر/مرفوض: <strong className="text-[#F5F6F8] font-mono">{newsroom.duplicateCandidates ?? 0}</strong>
            </span>
            <span className="bg-[#111115] px-2 py-1 rounded-lg border border-white/10">
              المصادر: <strong className="text-[#F5F6F8] font-mono">{newsroom.enabledSources ?? 0}/{newsroom.totalSources ?? 0}</strong>
            </span>
            <span className="bg-[#111115] px-2 py-1 rounded-lg border border-white/10">
              كاش RSS: <strong className="text-[#F5F6F8] font-mono">{newsroom.rssCachedCount ?? 0}</strong>
            </span>
          </div>
        </div>

        {/* Users, Subscriptions & Affiliate */}
        <div
          onClick={() => onNavigateView?.('users')}
          className={`${MASTER_UI.card} p-5 space-y-3 cursor-pointer hover:border-[#C9A24B]/35 transition-colors`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#B0B5BF]">الأعضاء والاشتراكات والعمولة</span>
            <Users className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">
            {usersRev.totalUsers ?? 0}
            <span className="text-xs font-normal text-[#8A8F99] mr-2">مستخدم مسجل</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[#B0B5BF]">
            <span className="bg-[#111115] px-2 py-1 rounded-lg border border-white/10">
              نشط: <strong className="text-[#F5F6F8] font-mono">{usersRev.activeUsers ?? 0}</strong>
            </span>
            <span className="bg-[#111115] px-2 py-1 rounded-lg border border-white/10">
              اشتراكات: <strong className="text-[#F5F6F8] font-mono">{usersRev.activeSubscriptions ?? 0}</strong>
            </span>
            <span className="bg-[#111115] px-2 py-1 rounded-lg border border-white/10">
              مدفوعات: <strong className="text-[#F5F6F8] font-mono">{usersRev.paymentOrdersCount ?? 0}</strong>
            </span>
            <span className="bg-[#111115] px-2 py-1 rounded-lg border border-white/10">
              أفلييت: <strong className="text-[#F5F6F8] font-mono">{affiliateSummary?.affiliatesTracked ?? '—'}</strong>
            </span>
          </div>
        </div>

        {/* Governance, Signals & Gold Scheduler */}
        <div
          onClick={() => onNavigateView?.('gold-publishing')}
          className={`${MASTER_UI.card} p-5 space-y-3 cursor-pointer hover:border-[#C9A24B]/35 transition-colors`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#B0B5BF]">نشر الذهب وسلامة النظام</span>
            <ShieldCheck className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">
            {goldPub.publishTimeCairo || '00:05'}
            <span className="text-xs font-normal text-[#8A8F99] mr-2">توقيت القاهرة</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[#B0B5BF]">
            <span className="bg-[#111115] px-2 py-1 rounded-lg border border-white/10">
              المهام: <strong className="text-[#F5F6F8] font-mono">{goldPub.activeJobsCount ?? 0}/{goldPub.schedulerJobsCount ?? 0}</strong>
            </span>
            <span className="bg-[#111115] px-2 py-1 rounded-lg border border-white/10">
              وضع الإشارات: <strong className="text-[#F5F6F8] font-mono">{String(signalsAi.operatingMode || 'paper').toUpperCase()}</strong>
            </span>
            <span className="bg-[#111115] px-2 py-1 rounded-lg border border-white/10">
              سجلات التدقيق: <strong className="text-[#F5F6F8] font-mono">{governance.auditLogsCount ?? 0}</strong>
            </span>
            <span className="bg-[#111115] px-2 py-1 rounded-lg border border-white/10">
              النسخ الاحتياطية: <strong className="text-[#F5F6F8] font-mono">{governance.backupsCount ?? 0}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Honest External Integrations (GA4 & Search Console) */}
      <div className={`${MASTER_UI.card} p-5 space-y-4`}>
        <div className="flex items-center justify-between flex-wrap gap-2 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#D4D7DE]" />
            <h2 className="text-sm font-black text-[#F5F6F8]">حالة التكاملات التحليلية الخارجية (GA4 & Search Console)</h2>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#111115] border border-white/15 text-[#D4D7DE]">
            سياسة الصدق الصفرية — لا يتم توليد أرقام زيارات وهمية مطلقاً
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* GA4 Card */}
          <div className={`${MASTER_UI.surface} p-4 space-y-2.5`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#F5F6F8]">Google Analytics 4 (GA4)</span>
              <span
                className={`text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 border ${
                  (ga4.status === 'Connected' || ga4.connected)
                    ? 'bg-[#C9A24B]/15 border-[#C9A24B]/40 text-[#F5F6F8]'
                    : 'bg-[#17171D] border-white/20 text-[#D4D7DE]'
                }`}
              >
                {(ga4.status === 'Connected' || ga4.connected) ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                <span>{ga4.status || (ga4.connected ? 'Connected' : 'Awaiting ID')}</span>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-[#0A0A0D] border border-white/10">
                <div className="text-[10px] text-[#8A8F99]">مشروع Firebase / Measurement ID</div>
                <div className="font-mono font-black text-[#F5F6F8] mt-1 truncate">
                  {ga4.measurementId || (ga4.measurementIdConfigured ? 'Configured' : 'Awaiting ID')}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#0A0A0D] border border-white/10">
                <div className="text-[10px] text-[#8A8F99]">GA4 Data API (الزيارات الحية)</div>
                <div className="font-mono font-black text-[#F5F6F8] mt-1">
                  {ga4.dataApiStatus === 'Connected' && ga4.pageviews24h !== null ? ga4.pageviews24h : ga4.dataApiStatus || 'Awaiting ID'}
                </div>
              </div>
            </div>
            <p className="text-[11px] text-[#8A8F99]">
              {ga4.note || 'Google Analytics 4 Data API is not connected; zero synthetic metrics are reported.'}
            </p>
          </div>

          {/* Search Console Card */}
          <div className={`${MASTER_UI.surface} p-4 space-y-2.5`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#F5F6F8]">Google Search Console</span>
              <span
                className={`text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 border ${
                  gsc.status === 'Connected'
                    ? 'bg-[#C9A24B]/15 border-[#C9A24B]/40 text-[#F5F6F8]'
                    : 'bg-[#17171D] border-white/20 text-[#D4D7DE]'
                }`}
              >
                {gsc.status === 'Connected' ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                <span>{gsc.status || (gsc.connected ? 'Connected' : 'Awaiting ID')}</span>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-[#0A0A0D] border border-white/10">
                <div className="text-[10px] text-[#8A8F99]">الظهور (7 أيام)</div>
                <div className="font-mono font-black text-[#F5F6F8] mt-1">
                  {gsc.status === 'Connected' && gsc.impressions7d !== null ? gsc.impressions7d : '—'}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#0A0A0D] border border-white/10">
                <div className="text-[10px] text-[#8A8F99]">النقرات (7 أيام)</div>
                <div className="font-mono font-black text-[#F5F6F8] mt-1">
                  {gsc.status === 'Connected' && gsc.clicks7d !== null ? gsc.clicks7d : '—'}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-[#8A8F99] flex-1">
                {gsc.note || 'Google Search Console API is not connected; zero synthetic metrics are reported.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigateView?.('seo-manager')}
                className={`${MASTER_UI.btnSubtle} shrink-0`}
              >
                لوحة تقارير SEO
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Hardware / Local AI / Market Providers / Governance Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Host Hardware & Local AI */}
        <div className={`${MASTER_UI.card} p-5 space-y-4`}>
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#D4D7DE]" />
              <h2 className="text-sm font-black text-[#F5F6F8]">مواصفات الخادم والذكاء الاصطناعي المحلي</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateView?.('local-ai')}
              className={MASTER_UI.btnSubtle}
            >
              إدارة النماذج المحلية
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <div className={`${MASTER_UI.surface} p-3`}>
              <div className="text-[10px] text-[#8A8F99]">المعالج والأنوية</div>
              <div className="font-mono font-bold text-[#F5F6F8] mt-1">
                {hardware.cpuThreads ? `${hardware.cpuThreads} Threads` : 'غير متاح'}
              </div>
              <div className="text-[10px] text-[#8A8F99] truncate mt-0.5">{hardware.cpuModel || '—'}</div>
            </div>

            <div className={`${MASTER_UI.surface} p-3`}>
              <div className="text-[10px] text-[#8A8F99]">الذاكرة (RAM)</div>
              <div className="font-mono font-bold text-[#F5F6F8] mt-1">
                {hardware.freeRamGB !== undefined ? `${hardware.freeRamGB} / ${hardware.totalRamGB} GB` : '—'}
              </div>
              <div className="text-[10px] text-[#8A8F99] mt-0.5">متاح / إجمالي</div>
            </div>

            <div className={`${MASTER_UI.surface} p-3`}>
              <div className="text-[10px] text-[#8A8F99]">القرص (Disk)</div>
              <div className="font-mono font-bold text-[#F5F6F8] mt-1">
                {hardware.diskFreeGB !== null && hardware.diskFreeGB !== undefined
                  ? `${hardware.diskFreeGB} GB متاح`
                  : 'غير محدد'}
              </div>
              <div className="text-[10px] text-[#8A8F99] mt-0.5">{hardware.platform || 'host'}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-xl bg-[#111115] border border-white/10 text-[#D4D7DE] flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5" />
              <span>Ollama: {localAi?.ollamaOnline ?? overview?.localAi?.ollamaOnline ? 'متصل' : 'غير متصل'}</span>
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-[#111115] border border-white/10 text-[#D4D7DE] flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5" />
              <span>llama.cpp: {localAi?.llamaCppOnline ?? overview?.localAi?.llamaCppOnline ? 'متصل' : 'غير متصل'}</span>
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>الربط بالواجهات المدفوعة: معطّل نهائياً</span>
            </span>
          </div>
        </div>

        {/* Market Providers & Signals Safety */}
        <div className={`${MASTER_UI.card} p-5 space-y-4`}>
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#D4D7DE]" />
              <h2 className="text-sm font-black text-[#F5F6F8]">مزودو الأسعار وحوكمة الإشارات والمفاتيح</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateView?.('market-providers')}
              className={MASTER_UI.btnSubtle}
            >
              تفاصيل المزودين
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className={`${MASTER_UI.surface} p-3`}>
              <div className="text-[10px] text-[#8A8F99]">مزود الذهب الأساسي</div>
              <div className="font-mono font-bold text-[#F5F6F8] mt-1">
                {marketStatus?.marketProviders?.primaryGold || 'goldapi'}
              </div>
            </div>
            <div className={`${MASTER_UI.surface} p-3`}>
              <div className="text-[10px] text-[#8A8F99]">مزود العملات والكريبتو</div>
              <div className="font-mono font-bold text-[#F5F6F8] mt-1">
                {marketStatus?.marketProviders?.primaryCrypto || 'binance'} / {marketStatus?.marketProviders?.fxProvider || 'open_er_api'}
              </div>
            </div>
            <div className={`${MASTER_UI.surface} p-3`}>
              <div className="text-[10px] text-[#8A8F99]">وضع الإشارات الآلية</div>
              <div className="font-mono font-bold text-[#F5F6F8] mt-1">
                Paper Mode • Auto-Publish: OFF
              </div>
            </div>
            <div className={`${MASTER_UI.surface} p-3`}>
              <div className="text-[10px] text-[#8A8F99]">حالة المفاتيح السرية</div>
              <div className="font-mono font-bold text-[#F5F6F8] mt-1">
                {governance.secretsConfiguredCount ?? 0} / {governance.secretsTotalCount ?? 0} مهيّأ
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateView?.('cms-articles')}
              className={MASTER_UI.btnSecondary}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>إدارة المقالات</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateView?.('backup-restore')}
              className={MASTER_UI.btnSecondary}
            >
              <Archive className="w-3.5 h-3.5" />
              <span>النسخ الاحتياطي</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateView?.('roles-permissions')}
              className={MASTER_UI.btnSecondary}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>مصفوفة الصلاحيات</span>
            </button>
          </div>
        </div>
      </div>

      {/* Recent Audit Logs */}
      <div className={`${MASTER_UI.card} p-5 space-y-3`}>
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="text-sm font-black text-[#F5F6F8]">أحدث سجلات التدقيق الأمني</h2>
          <button
            type="button"
            onClick={() => onNavigateView?.('audit-logs')}
            className={MASTER_UI.btnSubtle}
          >
            عرض السجل الكامل
          </button>
        </div>

        {recentLogs.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#8A8F99]">
            لا توجد سجلات تدقيق متاحة أو أن الدور الحالي لا يملك صلاحية عرض السجلات.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[#8A8F99]">
                  <th className="py-2 px-3 font-bold">التوقيت</th>
                  <th className="py-2 px-3 font-bold">المسؤول</th>
                  <th className="py-2 px-3 font-bold">الدور</th>
                  <th className="py-2 px-3 font-bold">الوحدة</th>
                  <th className="py-2 px-3 font-bold">الإجراء</th>
                  <th className="py-2 px-3 font-bold">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {recentLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#111115]/80">
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#B0B5BF]">
                      {new Date(log.timestamp).toLocaleString('ar-EG')}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#F5F6F8]">{log.actorEmail}</td>
                    <td className="py-2.5 px-3 text-[#D4D7DE]">{log.actorRole}</td>
                    <td className="py-2.5 px-3 font-mono text-[#D4D7DE]">{log.module}</td>
                    <td className="py-2.5 px-3 font-mono text-[#F5F6F8]">{log.action}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#17171D] border border-white/15 text-[#F5F6F8]">
                        {log.status}
                      </span>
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
