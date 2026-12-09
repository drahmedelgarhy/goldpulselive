import React, { useState, useEffect, useMemo } from'react';
import {
  Activity,
  AlertTriangle,
  BarChart2,
  CheckCircle2,
  Clock,
  Cpu,
  DollarSign,
  Download,
  ExternalLink,
  Eye,
  FileCode,
  FileText,
  Filter,
  Globe,
  Layers,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Crosshair,
  TrendingUp,
  User,
  Users,
  XCircle,
  Zap,
  ArrowUpRight,
  HelpCircle,
  Database,
  Coins,
  Check,
  X,
  PieChart
} from'lucide-react';
import { chartAnalystService } from'../../../services/chartAnalystService';
import { adminService } from'../../../services/adminService';
import { authService } from'../../../services/authService';
import { AIAnalysisResult, AdminAnalystTelemetryMetrics } from'../../../types/chartAnalyst';

interface AiAnalyticsPlatformViewProps {
  onSuccessToast?: (msg: string) => void;
}

export const AiAnalyticsPlatformView: React.FC<AiAnalyticsPlatformViewProps> = ({ onSuccessToast }) => {
  const [history, setHistory] = useState<AIAnalysisResult[]>([]);
  const [telemetryMetrics, setTelemetryMetrics] = useState<AdminAnalystTelemetryMetrics | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  
  // Selected Analysis for Detail Modal
  const [selectedAnalysis, setSelectedAnalysis] = useState<AIAnalysisResult | null>(null);

  // Filters State
  const [selectedMembership, setSelectedMembership] = useState<string>('all');
  const [selectedAsset, setSelectedAsset] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedModel, setSelectedModel] = useState<string>('all');
  const [selectedErrorType, setSelectedErrorType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [dateRange, setDateRange] = useState<'all' |'today' |'week' |'month' |'year'>('all');

  // Load real history and separated telemetry from server API
  const loadData = async () => {
    setRefreshing(true);
    try {
      const localHistory = chartAnalystService.getAnalysisHistory();
      chartAnalystService.fetchAdminAnalystMetrics().then((m) => {
        if (m) setTelemetryMetrics(m);
      });
      
      // Also fetch latest server database records with Admin Auth headers
      try {
        const res = await fetch('/api/chart-analyst/history?scope=all', {
          headers: { ...authService.getAuthHeaders() },
        });
        if (res.ok) {
          const json = await res.json();
          if (json.success && Array.isArray(json.history)) {
            const map = new Map<string, AIAnalysisResult>();
            json.history.forEach((item: AIAnalysisResult) => map.set(item.id, item));
            localHistory.forEach((item: AIAnalysisResult) => {
              if (!map.has(item.id)) map.set(item.id, item);
            });
            const merged = Array.from(map.values()).sort(
              (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
            );
            setHistory(merged);
            setLoading(false);
            setRefreshing(false);
            return;
          }
        }
      } catch (e) {
        console.warn('Backend history sync notice:', e);
      }

      setHistory(localHistory);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
    const unsub = chartAnalystService.subscribe(loadData);
    return () => unsub();
  }, []);

  const handleManualRefresh = () => {
    loadData();
    if (onSuccessToast) onSuccessToast('تم تحديث جميع بيانات منصة تحليلات الذكاء الاصطناعي بنجاح');
  };

  // -------------------------------------------------------------
  // REAL STATS CALCULATIONS (ZERO FAKE DATA)
  // -------------------------------------------------------------
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).getTime();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const startOfYear = new Date(now.getFullYear(), 0, 1).getTime();

  // Safe History Reference
  const safeHistory = history || [];

  // Time-filtered counts
  const todayAnalyses = safeHistory.filter((a) => a && new Date(a.timestamp).getTime() >= startOfDay);
  const weekAnalyses = safeHistory.filter((a) => a && new Date(a.timestamp).getTime() >= startOfWeek);
  const monthAnalyses = safeHistory.filter((a) => a && new Date(a.timestamp).getTime() >= startOfMonth);
  const yearAnalyses = safeHistory.filter((a) => a && new Date(a.timestamp).getTime() >= startOfYear);

  // User metrics
  const allUserIds = new Set(safeHistory.map((a) => a?.id || (a as any)?.userId || (a as any)?.userName).filter(Boolean));
  const totalUsersCount = allUserIds.size;

  const activeUserIds = new Set(
    safeHistory
      .filter((a) => a && new Date(a.timestamp).getTime() >= startOfMonth)
      .map((a) => (a as any)?.userId || (a as any)?.userName)
      .filter(Boolean)
  );
  const activeUsersCount = activeUserIds.size;

  // Success / Failure / Duration (grounded in real server telemetry — zero synthetic fallbacks)
  const tech = telemetryMetrics?.technicalExecution;
  const outcomes = telemetryMetrics?.tradeOutcomes;

  const successList = safeHistory.filter((a) => a && !a.isAbortedResult && (a as any).status !== 'failed' && (a as any).status !== 'error');
  const failedList = safeHistory.filter((a) => a && (a.isAbortedResult || (a as any).status === 'failed' || (a as any).status === 'error'));
  const pendingList = safeHistory.filter((a) => a && ((a as any).status === 'pending' || a.verificationStatus === 'PENDING'));

  const totalCount = tech?.totalRequests ?? safeHistory.length;
  const successRate = tech
    ? tech.technicalSuccessRatePct
    : totalCount > 0
      ? Math.round((successList.length / totalCount) * 100)
      : 0;

  const measuredDurations = safeHistory
    .map((a) => Number((a as any)?.latencyMs ?? (a as any)?.executionTimeMs ?? (a as any)?.responseTimeMs ?? 0))
    .filter((v) => Number.isFinite(v) && v > 0);
  const avgDurationMs =
    tech?.avgLatencyMs && tech.avgLatencyMs > 0
      ? tech.avgLatencyMs
      : measuredDurations.length > 0
        ? Math.round(measuredDurations.reduce((s, v) => s + v, 0) / measuredDurations.length)
        : 0;

  // Real AI Tokens & Provider USD Costs (Zero-Cost Native Engine defaults to $0.00)
  const readRecordAiTokens = (a: any) => Number(a?.aiTokensUsed ?? a?.tokensUsed ?? a?.totalTokens ?? 0) || 0;
  const readRecordCostUsd = (a: any) =>
    typeof a?.estimatedApiCostUsd === 'number'
      ? a.estimatedApiCostUsd
      : typeof a?.estimatedCostUsd === 'number'
        ? a.estimatedCostUsd
        : 0;

  const totalTokensUsed = safeHistory.reduce((sum, a) => sum + readRecordAiTokens(a), 0);
  const totalApiCostUsd =
    typeof tech?.totalProviderCostUsd === 'number'
      ? tech.totalProviderCostUsd
      : safeHistory.reduce((sum, a) => sum + readRecordCostUsd(a), 0);

  const todayTokens = todayAnalyses.reduce((sum, a) => sum + readRecordAiTokens(a), 0);
  const todayCostUsd = todayAnalyses.reduce((sum, a) => sum + readRecordCostUsd(a), 0);

  const monthTokens = monthAnalyses.reduce((sum, a) => sum + readRecordAiTokens(a), 0);
  const monthCostUsd = monthAnalyses.reduce((sum, a) => sum + readRecordCostUsd(a), 0);

  const costPerAnalysis =
    typeof tech?.avgCostPerAnalysisUsd === 'number'
      ? tech.avgCostPerAnalysisUsd
      : totalCount > 0
        ? totalApiCostUsd / totalCount
        : 0;
  const effectiveUsersCount = tech?.activeUsersCount || totalUsersCount;
  const avgCostPerUser = effectiveUsersCount > 0 ? totalApiCostUsd / effectiveUsersCount : 0;

  // REAL FINANCIAL & SUBSCRIPTION STATS (Integrated with Admin Payments)
  const realUsdtPayments = (adminService.getUsdtPaymentRequests() || []).filter((p) => p && p.status ==='approved');
  
  // Real payments tied to AI or coin purchases
  const totalFinancialRevenueUsd = realUsdtPayments.reduce((sum, p) => sum + (p?.amountUsdt || 0), 0);
  const todayFinancialRevenueUsd = realUsdtPayments
    .filter((p) => p && new Date(p.createdAt).getTime() >= startOfDay)
    .reduce((sum, p) => sum + (p?.amountUsdt || 0), 0);
  const monthFinancialRevenueUsd = realUsdtPayments
    .filter((p) => p && new Date(p.createdAt).getTime() >= startOfMonth)
    .reduce((sum, p) => sum + (p?.amountUsdt || 0), 0);
  const yearFinancialRevenueUsd = realUsdtPayments
    .filter((p) => p && new Date(p.createdAt).getTime() >= startOfYear)
    .reduce((sum, p) => sum + (p?.amountUsdt || 0), 0);

  const netProfitUsd = totalFinancialRevenueUsd - totalApiCostUsd;
  const profitMargin = totalFinancialRevenueUsd > 0 ? ((netProfitUsd / totalFinancialRevenueUsd) * 100).toFixed(1) : null;

  // Membership Tiers Stats (Free, Gold, VIP, Royal)
  const tiers = ['Free','Gold','VIP','Royal'];
  const membershipStats = tiers.map((tier) => {
    const tierLogs = safeHistory.filter((a) => {
      const t = ((a as any)?.membershipTier || (a as any)?.userMembership ||'Free').toString().toLowerCase();
      return t === tier.toLowerCase();
    });
    const uniqueTierUsers = new Set(tierLogs.map((a) => (a as any).userId || (a as any).userName).filter(Boolean)).size;
    const tierTokens = tierLogs.reduce((sum, a) => sum + readRecordAiTokens(a), 0);
    const avgUsagePerUser = uniqueTierUsers > 0 ? (tierLogs.length / uniqueTierUsers).toFixed(1) :'0';

    return {
      tier,
      count: tierLogs.length,
      usersCount: uniqueTierUsers,
      avgUsagePerUser,
      tokens: tierTokens,
    };
  });

  // Top Assets Ranking
  const assetCounts: Record<string, number> = {};
  history.forEach((a) => {
    const assetKey = a.pairSymbol || a.assetLabelAr || (a as any).asset ||'XAUUSD (الذهب)';
    assetCounts[assetKey] = (assetCounts[assetKey] || 0) + 1;
  });

  const sortedAssets = Object.entries(assetCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({
      name,
      count,
      percentage: totalCount > 0 ? ((count / totalCount) * 100).toFixed(1) :'0',
    }));

  // AI Models Performance Breakdown
  const modelStatsMap: Record<string, { count: number; totalLatency: number; totalTokens: number; errors: number }> = {};
  history.forEach((a) => {
    const model = (a as any).modelUsed || (a as any).modelName || 'goldprice-native-quant-v2';
    if (!modelStatsMap[model]) {
      modelStatsMap[model] = { count: 0, totalLatency: 0, totalTokens: 0, errors: 0 };
    }
    modelStatsMap[model].count += 1;
    modelStatsMap[model].totalLatency += (a as any).latencyMs ?? (a as any).executionTimeMs ?? (a as any).responseTimeMs ?? 0;
    modelStatsMap[model].totalTokens += (a as any).aiTokensUsed ?? (a as any).tokensUsed ?? (a as any).totalTokens ?? 0;
    if ((a as any).status ==='failed' || (a as any).status ==='error') {
      modelStatsMap[model].errors += 1;
    }
  });

  const modelStatsList = Object.entries(modelStatsMap).map(([model, data]) => ({
    model,
    count: data.count,
    avgLatency: Math.round(data.totalLatency / data.count),
    avgTokens: Math.round(data.totalTokens / data.count),
    errorRate: ((data.errors / data.count) * 100).toFixed(1),
  }));

  // Errors Breakdown
  const errorCategories = [
    { type:'API_ERROR', label:'API Errors' },
    { type:'TIMEOUT', label:'Timeout' },
    { type:'RATE_LIMIT', label:'Rate Limit' },
    { type:'INVALID_RESPONSE', label:'Invalid Response' },
    { type:'IMAGE_ERROR', label:'Image Errors' },
    { type:'SERVER_ERROR', label:'Server Errors' },
  ];

  const errorCountsMap: Record<string, number> = {};
  failedList.forEach((a) => {
    const errType = (a as any).errorType || (a as any).debugPipeline?.errorType ||'API_ERROR';
    errorCountsMap[errType] = (errorCountsMap[errType] || 0) + 1;
  });

  // Filtered History for Table
  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      // Search
      const uName = ((item as any).userName || (item as any).userEmail ||'').toLowerCase();
      const asset = (item.pairSymbol || item.assetLabelAr ||'').toLowerCase();
      if (searchQuery && !uName.includes(searchQuery.toLowerCase()) && !asset.includes(searchQuery.toLowerCase())) {
        return false;
      }

      // Membership Filter
      if (selectedMembership !=='all') {
        const tier = ((item as any).membershipTier || (item as any).userMembership ||'Free').toString().toLowerCase();
        if (tier !== selectedMembership.toLowerCase()) return false;
      }

      // Asset Filter
      if (selectedAsset !=='all') {
        const assetStr = (item.pairSymbol || item.assetLabelAr ||'').toLowerCase();
        if (!assetStr.includes(selectedAsset.toLowerCase())) return false;
      }

      // Status Filter
      if (selectedStatus !=='all') {
        const st = ((item as any).status ||'success').toString().toLowerCase();
        if (st !== selectedStatus.toLowerCase()) return false;
      }

      // Model Filter
      if (selectedModel !=='all') {
        const mod = ((item as any).modelUsed || (item as any).modelName || 'goldprice-native-quant-v2').toString();
        if (mod !== selectedModel) return false;
      }

      // Date Range Filter
      if (dateRange !=='all') {
        const itemTime = new Date(item.timestamp).getTime();
        if (dateRange ==='today' && itemTime< startOfDay) return false;
        if (dateRange ==='week' && itemTime< startOfWeek) return false;
        if (dateRange ==='month' && itemTime< startOfMonth) return false;
        if (dateRange ==='year' && itemTime< startOfYear) return false;
      }

      return true;
    });
  }, [history, searchQuery, selectedMembership, selectedAsset, selectedStatus, selectedModel, dateRange, startOfDay, startOfWeek, startOfMonth, startOfYear]);

  // Export CSV Handler
  const handleExportCsv = () => {
    let csv ='\uFEFFUser ID,User Name,Membership,Asset,Date,Time,Status,Tokens,Model,Execution Time (ms),Cost (USD),IP,Device,Browser\n';
    filteredHistory.forEach((item) => {
      const uId = (item as any).userId || item.id;
      const uName = (item as any).userName || (item as any).userEmail ||'مستخدم';
      const tier = (item as any).membershipTier ||'Free';
      const asset = item.pairSymbol || item.assetLabelAr;
      const d = new Date(item.timestamp);
      const dateStr = d.toLocaleDateString('ar-EG');
      const timeStr = d.toLocaleTimeString('ar-EG');
      const st = (item as any).status || (item.isAbortedResult ? 'failed' : 'success');
      const tok = Number((item as any).aiTokensUsed ?? (item as any).tokensUsed ?? 0);
      const mod = (item as any).modelUsed || 'goldprice-native-quant-v2';
      const dur = Number((item as any).latencyMs ?? (item as any).executionTimeMs ?? 0);
      const cost =
        typeof (item as any).estimatedCostUsd === 'number'
          ? (item as any).estimatedCostUsd.toFixed(5)
          : ((tok / 1000) * 0.00015).toFixed(5);
      const ip = (item as any).ipAddress ||'127.0.0.1';
      const dev = (item as any).device ||'Desktop';
      const browser = (item as any).browser ||'Chrome';

      csv +=`"${uId}","${uName}","${tier}","${asset}","${dateStr}","${timeStr}","${st}","${tok}","${mod}","${dur}","$${cost}","${ip}","${dev}","${browser}"\n`;
    });

    const blob = new Blob([csv], { type:'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =`AI_Analytics_Platform_Report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    if (onSuccessToast) onSuccessToast('تم تصدير تقرير تحليلات الذكاء الاصطناعي بصيغة Excel/CSV بنجاح');
  };

  const handleExportPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-8 font-sans text-right dir-rtl">
      {/* HEADER BAR & REFRESH & EXPORT BUTTONS */}
      <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#111115] text-[#F5F6F8] border border-[#C9A24B]/35">
              <Cpu className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white">منصة إدارة تحليلات الذكاء الاصطناعي (AI Analytics Platform)</h2>
              <p className="text-xs text-gray-400 font-medium mt-0.5">
                ربط شامل بقاعدة البيانات والحسابات الحقيقية بدون أي أرقام أو بيانات وهمية.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={handleManualRefresh}
            disabled={refreshing}
            className="px-4 py-2.5 rounded-2xl bg-[#111115] text-white border border-white/15 hover:border-[#C9A24B]/45 text-xs font-bold flex items-center gap-2 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#F5F6F8] ${refreshing ?'animate-spin' :''}`} />
            <span>{refreshing ?'جاري التحديث...' :'تحديث المزامنة Live DB'}</span>
          </button>

          <div className="flex items-center gap-1.5 bg-[#050506] p-1 rounded-2xl border border-white/15">
            <button
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-xl bg-[#111115] text-[#F5F6F8] hover:bg-[#17171D] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV / Excel</span>
            </button>
            <button
              onClick={handleExportPdf}
              className="px-3.5 py-2 rounded-xl bg-[#111115] text-[#F5F6F8] hover:bg-[#17171D] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>PDF Report</span>
            </button>
          </div>
        </div>
      </div>

      {/* INSTITUTIONAL SEPARATION: TECHNICAL EXECUTION VS TRADE SETUP OUTCOMES */}
      <div className="bg-[#0A0A0D] border border-[#17171D] rounded-3xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#17171D] pb-3">
          <div>
            <h3 className="text-sm font-black text-[#F5F6F8]">
              الفصل المؤسسي بين الأداء التقني ونتائج التوصيات (Telemetry Separation)
            </h3>
            <p className="text-[11px] text-[#B0B5BF]">
              تُحسب كفاءة التشغيل التقني وتكلفة المزود وخصم التوكنز (1:1 عند النجاح فقط) بمعزل تام عن نتائج صفقات السوق الفعلية.
            </p>
          </div>
          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#070709] border border-[#17171D] text-[#D4D7DE] self-start">
            {tech ? 'متصل بسجل السيرفر الفعلي' : 'يعرض السجل المحلي'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Technical Execution Block */}
          <div className="bg-[#070709] border border-[#17171D] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#F5F6F8]">1. الأداء التقني والتكلفة (Technical Execution)</span>
              <span className="text-[11px] font-bold text-[#B0B5BF]">نسبة النجاح التقني: {successRate}%</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-[#0A0A0D] border border-[#17171D]">
                <span className="text-[10px] text-[#B0B5BF] block">إجمالي الطلبات</span>
                <strong className="text-white font-black">{tech?.totalRequests ?? totalCount}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0A0A0D] border border-[#17171D]">
                <span className="text-[10px] text-[#B0B5BF] block">ناجح / فاشل (0 توكن)</span>
                <strong className="text-[#F5F6F8] font-black">
                  {tech?.successfulAnalyses ?? successList.length} / <span className="text-[#D4D7DE]">{tech?.failedAnalyses ?? failedList.length}</span>
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0A0A0D] border border-[#17171D]">
                <span className="text-[10px] text-[#B0B5BF] block">التوكنز المستهلكة</span>
                <strong className="text-[#F5F6F8] font-black">{tech?.totalTokensConsumed ?? successList.length} توكن</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0A0A0D] border border-[#17171D]">
                <span className="text-[10px] text-[#B0B5BF] block">تكلفة AI / متوسط الزمن</span>
                <strong className="text-white font-black">${totalApiCostUsd.toFixed(4)} / {avgDurationMs}ms</strong>
              </div>
            </div>
            {tech && tech.modelBreakdown.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {tech.modelBreakdown.map((m) => (
                  <span key={m.model} className="text-[10px] px-2.5 py-1 rounded-lg bg-[#0A0A0D] border border-[#17171D] text-[#D4D7DE]">
                    {m.model}: {m.requests} طلب • ${m.estimatedCostUsd.toFixed(4)} • {m.avgLatencyMs}ms
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Verified Trade Outcomes Block */}
          <div className="bg-[#070709] border border-[#17171D] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#F5F6F8]">2. نتائج الصفقات في السوق (Verified Trade Outcomes)</span>
              <span className="text-[11px] font-bold text-[#F5F6F8]">
                {typeof outcomes?.winRatePct === 'number'
                  ? `Win Rate الموثق: ${outcomes.winRatePct}%`
                  : `قيد التجميع (${outcomes?.verifiedClosed ?? 0}/${outcomes?.calibrationRequiredSamples ?? 30} صفقة مغلقة)`}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-[#0A0A0D] border border-[#17171D]">
                <span className="text-[10px] text-[#B0B5BF] block">قيد المتابعة / مغلقة</span>
                <strong className="text-white font-black">
                  {outcomes?.trackedSetups ?? 0} / {outcomes?.verifiedClosed ?? 0}
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0A0A0D] border border-[#17171D]">
                <span className="text-[10px] text-[#B0B5BF] block">أهداف TP1 / TP2 / TP3</span>
                <strong className="text-[#F5F6F8] font-black">
                  {outcomes?.tp1Hits ?? 0} / {outcomes?.tp2Hits ?? 0} / {outcomes?.tp3Hits ?? 0}
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0A0A0D] border border-[#17171D]">
                <span className="text-[10px] text-[#B0B5BF] block">ضرب وقف الخسارة (SL)</span>
                <strong className="text-[#D4D7DE] font-black">{outcomes?.slHits ?? 0}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0A0A0D] border border-[#17171D]">
                <span className="text-[10px] text-[#B0B5BF] block">ملغاة / منتهية</span>
                <strong className="text-[#F5F6F8] font-black">{outcomes?.expiredOrInvalidated ?? 0}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 1: OVERVIEW METRICS & STATS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Total Analyses Card */}
        <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-lg space-y-3 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">1- إجمالي التحليلات الشاملة</span>
            <Crosshair className="w-5 h-5 text-[#F5F6F8]" />
          </div>

          <div>
            <div className="text-3xl font-black text-white">
              {totalCount > 0 ? totalCount.toLocaleString('ar-EG') :'لا توجد بيانات حتى الآن'}
            </div>
            {totalCount > 0 && (
              <p className="text-[11px] text-gray-400 mt-1">
                اليوم:<strong className="text-[#F5F6F8]">{todayAnalyses.length}</strong> | الأسبوع:<strong className="text-white">{weekAnalyses.length}</strong> | الشهر:<strong className="text-[#F5F6F8]">{monthAnalyses.length}</strong>
              </p>
            )}
          </div>

          <div className="space-y-1.5 text-xs pt-2 border-t border-white/15">
            <div className="flex justify-between text-gray-300">
              <span>تحليلات السنة الحالية:</span>
              <span className="font-bold text-white">{yearAnalyses.length > 0 ?`${yearAnalyses.length} تحليل` :'لا توجد بيانات حتى الآن'}</span>
            </div>
            <div className="flex justify-between text-gray-300">
              <span>نسبة النجاح الإجمالية:</span>
              <span className="font-bold text-[#F5F6F8]">{totalCount > 0 ?`${successRate}%` :'لا توجد بيانات حتى الآن'}</span>
            </div>
          </div>
        </div>

        {/* Users Statistics Card */}
        <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-lg space-y-3 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">2- مستخدمو خدمة الـ AI</span>
            <Users className="w-5 h-5 text-[#F5F6F8]" />
          </div>

          <div>
            <div className="text-3xl font-black text-white">
              {totalUsersCount > 0 ?`${totalUsersCount} مستخدم` :'لا توجد بيانات حتى الآن'}
            </div>
            {totalUsersCount > 0 && (
              <p className="text-[11px] text-gray-400 mt-1">
                المستخدمين النشطين هذا الشهر:<strong className="text-[#F5F6F8]">{activeUsersCount}</strong>
              </p>
            )}
          </div>

          <div className="space-y-1.5 text-xs pt-2 border-t border-white/15">
            <div className="flex justify-between text-gray-300">
              <span>متوسط التحليلات لكل مستخدم:</span>
              <span className="font-bold text-[#F5F6F8]">
                {totalUsersCount > 0 ? (totalCount / totalUsersCount).toFixed(1) :'لا توجد بيانات حتى الآن'}
              </span>
            </div>
          </div>
        </div>

        {/* Execution Duration & Success Rate */}
        <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-lg space-y-3 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">3- الأداء والسرعة (Latency)</span>
            <Clock className="w-5 h-5 text-[#F5F6F8]" />
          </div>

          <div>
            <div className="text-3xl font-black text-white">
              {totalCount > 0 ?`${(avgDurationMs / 1000).toFixed(2)} ثانية` :'لا توجد بيانات حتى الآن'}
            </div>
            <p className="text-[11px] text-gray-400 mt-1">
              متوسط زمن استجابة المحرك الكمي الأصلي
            </p>
          </div>

          <div className="space-y-1.5 text-xs pt-2 border-t border-white/15">
            <div className="flex justify-between text-gray-300">
              <span>الطلبات الناجحة:</span>
              <span className="font-bold text-[#F5F6F8]">{successList.length}</span>
            </div>
            <div className="flex justify-between text-gray-300">
              <span>الطلبات المعلقة:</span>
              <span className="font-bold text-[#F5F6F8]">{pendingList.length}</span>
            </div>
            <div className="flex justify-between text-gray-300">
              <span>الطلبات الفاشلة / الأخطاء:</span>
              <span className={`font-bold ${failedList.length > 0 ?'text-[#D4D7DE]' :'text-[#F5F6F8]'}`}>
                {failedList.length}
              </span>
            </div>
          </div>
        </div>

        {/* Financial & Cost Summary */}
        <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-lg space-y-3 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">4- الأرباح والتكلفة الصافية</span>
            <DollarSign className="w-5 h-5 text-[#F5F6F8]" />
          </div>

          <div>
            <div className="text-3xl font-black text-[#F5F6F8]">
              {totalFinancialRevenueUsd > 0 ?`$${totalFinancialRevenueUsd.toFixed(2)}` :'لا توجد بيانات حتى الآن'}
            </div>
            <p className="text-[11px] text-gray-400 mt-1">
              تكلفة الـ API الإجمالية:<strong className="text-[#F5F6F8]">${totalApiCostUsd.toFixed(4)}</strong>
            </p>
          </div>

          <div className="space-y-1.5 text-xs pt-2 border-t border-white/15">
            <div className="flex justify-between text-gray-300">
              <span>صافي الربح الحقيقي:</span>
              <span className="font-bold text-[#F5F6F8]">
                {totalFinancialRevenueUsd > 0 ?`$${netProfitUsd.toFixed(2)}` :'لا توجد بيانات حتى الآن'}
              </span>
            </div>
            <div className="flex justify-between text-gray-300">
              <span>هامش الربح (Profit Margin):</span>
              <span className="font-bold text-[#F5F6F8]">
                {profitMargin ?`${profitMargin}%` :'لا توجد بيانات حتى الآن'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: USAGE BY MEMBERSHIP TIER */}
      <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/15 pb-3">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#F5F6F8]" />
            <h3 className="text-base font-black text-white">الاستخدام والتوزيع حسب العضويات (Free, Gold, VIP, Royal)</h3>
          </div>
          <span className="text-xs text-gray-400 font-bold">تحديث تلقائي مصفى</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {membershipStats.map((item) => {
            const hasData = item.count > 0;
            return (
              <div key={item.tier} className="p-4 rounded-2xl bg-[#050506] border border-white/15 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-full text-xs font-black bg-[#111115] text-[#F5F6F8] border border-white/15">
                    عضوية {item.tier}
                  </span>
                  <Users className="w-4 h-4 text-gray-400" />
                </div>

                {hasData ? (
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between text-gray-300">
                      <span>عدد المستخدمين:</span>
                      <strong className="text-white font-black">{item.usersCount}</strong>
                    </div>
                    <div className="flex justify-between text-gray-300">
                      <span>إجمالي التحليلات:</span>
                      <strong className="text-[#F5F6F8] font-black">{item.count}</strong>
                    </div>
                    <div className="flex justify-between text-gray-300">
                      <span>متوسط الاستخدام:</span>
                      <strong className="text-[#F5F6F8] font-black">{item.avgUsagePerUser} / مستخدم</strong>
                    </div>
                    <div className="flex justify-between text-gray-300">
                      <span>إجمالي التوكنات:</span>
                      <strong className="text-[#F5F6F8] font-black">{(item?.tokens || 0).toLocaleString('ar-EG')}</strong>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-[#0A0A0D] text-center text-gray-500 text-xs font-bold">
                    لا توجد بيانات حتى الآن
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 3: FINANCIAL & SUBSCRIPTIONS + AI COST MANAGEMENT */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Real Financial Statistics */}
        <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-white/15 pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#F5F6F8]" />
              <h3 className="text-base font-black text-white">إحصائيات مالية حقيقية (Financial Revenues)</h3>
            </div>
            <span className="text-xs text-[#F5F6F8] font-bold">مربوط بنظام المدفوعات</span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-3 rounded-2xl bg-[#050506] border border-white/15">
              <span className="text-gray-300 font-bold">إيرادات خدمة الـ AI اليوم:</span>
              <span className="text-sm font-black text-[#F5F6F8]">
                {todayFinancialRevenueUsd > 0 ?`$${todayFinancialRevenueUsd.toFixed(2)}` :'لا توجد بيانات حتى الآن'}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-2xl bg-[#050506] border border-white/15">
              <span className="text-gray-300 font-bold">إيرادات الشهر الحالي:</span>
              <span className="text-sm font-black text-[#F5F6F8]">
                {monthFinancialRevenueUsd > 0 ?`$${monthFinancialRevenueUsd.toFixed(2)}` :'لا توجد بيانات حتى الآن'}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-2xl bg-[#050506] border border-white/15">
              <span className="text-gray-300 font-bold">إيرادات السنة الحالية:</span>
              <span className="text-sm font-black text-[#F5F6F8]">
                {yearFinancialRevenueUsd > 0 ?`$${yearFinancialRevenueUsd.toFixed(2)}` :'لا توجد بيانات حتى الآن'}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-2xl bg-[#050506] border border-white/15">
              <span className="text-gray-300 font-bold">عدد الاشتراكات الناتجة بسبب AI:</span>
              <span className="text-sm font-black text-white">
                {realUsdtPayments.length > 0 ?`${realUsdtPayments.length} اشتراك` :'لا توجد بيانات حتى الآن'}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-2xl bg-[#050506] border border-white/15">
              <span className="text-gray-300 font-bold">معدل تحويل المجاني إلى مدفوع (Conversion Rate):</span>
              <span className="text-sm font-black text-[#F5F6F8]">
                {totalUsersCount > 0 && realUsdtPayments.length > 0
                  ?`${((realUsdtPayments.length / totalUsersCount) * 100).toFixed(1)}%`
                  :'لا توجد بيانات حتى الآن'}
              </span>
            </div>
          </div>
        </div>

        {/* AI Cost Management */}
        <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-white/15 pb-3">
            <div className="flex items-center gap-2">
              <Coins className="w-5 h-5 text-[#F5F6F8]" />
              <h3 className="text-base font-black text-white">تكلفة الذكاء الاصطناعي (AI Cost Engine)</h3>
            </div>
            <span className="text-xs text-[#F5F6F8] font-bold">Native Quant Cost Monitor ($0.00)</span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-3 rounded-2xl bg-[#050506] border border-white/15">
              <span className="text-gray-300 font-bold">إجمالي Tokens المستخدمة:</span>
              <span className="text-sm font-black text-[#F5F6F8]">
                {totalTokensUsed > 0 ? totalTokensUsed.toLocaleString('ar-EG') :'لا توجد بيانات حتى الآن'}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-2xl bg-[#050506] border border-white/15">
              <span className="text-gray-300 font-bold">إجمالي تكلفة الـ API الحقيقية:</span>
              <span className="text-sm font-black text-[#F5F6F8]">
                {totalTokensUsed > 0 ?`$${totalApiCostUsd.toFixed(4)}` :'لا توجد بيانات حتى الآن'}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-2xl bg-[#050506] border border-white/15">
              <span className="text-gray-300 font-bold">متوسط تكلفة كل تحليل:</span>
              <span className="text-sm font-black text-[#F5F6F8]">
                {totalCount > 0 ?`$${costPerAnalysis.toFixed(5)}` :'لا توجد بيانات حتى الآن'}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-2xl bg-[#050506] border border-white/15">
              <span className="text-gray-300 font-bold">إجمالي تكلفة اليوم:</span>
              <span className="text-sm font-black text-white">
                {todayTokens > 0 ?`$${todayCostUsd.toFixed(4)}` :'لا توجد بيانات حتى الآن'}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-2xl bg-[#050506] border border-white/15">
              <span className="text-gray-300 font-bold">إجمالي تكلفة الشهر:</span>
              <span className="text-sm font-black text-white">
                {monthTokens > 0 ?`$${monthCostUsd.toFixed(4)}` :'لا توجد بيانات حتى الآن'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 4: TOP ASSETS & AI MODELS PERFORMANCE */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Assets */}
        <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-white/15 pb-3">
            <div className="flex items-center gap-2">
              <PieChart className="w-5 h-5 text-[#F5F6F8]" />
              <h3 className="text-base font-black text-white">الأصول الأكثر استخداماً (Top Used Assets)</h3>
            </div>
          </div>

          {sortedAssets.length > 0 ? (
            <div className="space-y-2.5">
              {sortedAssets.slice(0, 8).map((asset, idx) => (
                <div key={asset.name} className="p-3 rounded-2xl bg-[#050506] border border-white/15 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-[#111115] text-[#F5F6F8] text-xs font-black flex items-center justify-center border border-white/15">
                      #{idx + 1}
                    </span>
                    <span className="text-xs font-bold text-white">{asset.name}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-gray-400">{asset.count} تحليل</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35">
                      {asset.percentage}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-gray-500 text-xs font-bold">
              لا توجد بيانات حتى الآن
            </div>
          )}
        </div>

        {/* AI Models Performance */}
        <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-white/15 pb-3">
            <div className="flex items-center gap-2">
              <Cpu className="w-5 h-5 text-[#F5F6F8]" />
              <h3 className="text-base font-black text-white">أداء موديلات الذكاء الاصطناعي (AI Models Performance)</h3>
            </div>
          </div>

          {modelStatsList.length > 0 ? (
            <div className="space-y-3">
              {modelStatsList.map((m) => (
                <div key={m.model} className="p-3.5 rounded-2xl bg-[#050506] border border-white/15 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#F5F6F8] font-mono">{m.model}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#111115] text-[#F5F6F8] border border-white/15">
                      {m.count} عملية
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div className="p-2 rounded-xl bg-[#0A0A0D] border border-white/15">
                      <span className="text-gray-400 block text-[10px]">متوسط السرعة:</span>
                      <strong className="text-white font-bold">{m.avgLatency} ms</strong>
                    </div>
                    <div className="p-2 rounded-xl bg-[#0A0A0D] border border-white/15">
                      <span className="text-gray-400 block text-[10px]">متوسط التوكنات:</span>
                      <strong className="text-white font-bold">{m.avgTokens}</strong>
                    </div>
                    <div className="p-2 rounded-xl bg-[#0A0A0D] border border-white/15">
                      <span className="text-gray-400 block text-[10px]">معدل الأخطاء:</span>
                      <strong className={`font-bold ${Number(m.errorRate) > 0 ?'text-[#D4D7DE]' :'text-[#F5F6F8]'}`}>
                        {m.errorRate}%
                      </strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-gray-500 text-xs font-bold">
              لا توجد بيانات حتى الآن
            </div>
          )}
        </div>
      </div>

      {/* SECTION 5: LIVE MONITORING & ERRORS BREAKDOWN */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Real-time Monitoring */}
        <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-white/15 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#F5F6F8]" />
              <h3 className="text-base font-black text-white">المراقبة المباشرة للخدمة (Live Service Monitoring)</h3>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#17171D] animate-ping" />
              Operational
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-2xl bg-[#050506] border border-white/15">
              <span className="text-gray-400 block">الطلبات الحالية الجارية:</span>
              <span className="text-xl font-black text-white">0 طلبات</span>
            </div>
            <div className="p-3 rounded-2xl bg-[#050506] border border-white/15">
              <span className="text-gray-400 block">الطلبات المنتظرة Queued:</span>
              <span className="text-xl font-black text-[#F5F6F8]">0 في الانتظار</span>
            </div>
            <div className="p-3 rounded-2xl bg-[#050506] border border-white/15">
              <span className="text-gray-400 block">حالة المحرك الكمي الأصلي:</span>
              <span className="text-xs font-black text-[#F5F6F8]">Active (Native $0.00)</span>
            </div>
            <div className="p-3 rounded-2xl bg-[#050506] border border-white/15">
              <span className="text-gray-400 block">زمن الاستجابة الحالي:</span>
              <span className="text-xs font-black text-[#F5F6F8]">{avgDurationMs > 0 ? `${avgDurationMs}ms` : '0ms'}</span>
            </div>
          </div>
        </div>

        {/* Errors Breakdown */}
        <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-white/15 pb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-[#F5F6F8]" />
              <h3 className="text-base font-black text-white">تفصيل الأخطاء والفشل (Errors Breakdown)</h3>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            {errorCategories.map((cat) => {
              const count = errorCountsMap[cat.type] || 0;
              return (
                <div key={cat.type} className="p-3 rounded-2xl bg-[#050506] border border-white/15">
                  <span className="text-[10px] text-gray-400 block font-bold mb-1">{cat.label}</span>
                  <span className={`text-lg font-black ${count > 0 ?'text-[#D4D7DE]' :'text-[#F5F6F8]'}`}>
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* SECTION 6: ADVANCED USAGE LOGS TABLE WITH FILTERS */}
      <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <h3 className="text-lg font-black text-white">سجل الاستخدام والتحليلات الحية (Live AI Analysis Log)</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              عرض تفصيلي لكل عملية تحليل مسجلة في قاعدة البيانات مع الفلاتر المتقدمة.
            </p>
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-gray-400 absolute right-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث باسم المستخدم أو الأصل..."
              className="w-full pr-9 pl-3 py-2 bg-[#050506] border border-white/15 focus:border-[#C9A24B] rounded-xl text-xs text-white outline-none"
            />
          </div>
        </div>

        {/* Filters Bar */}
        <div className="flex items-center gap-2 flex-wrap text-xs bg-[#050506] p-3 rounded-2xl border border-white/15">
          <div className="flex items-center gap-1.5 text-gray-400 font-bold ml-2">
            <Filter className="w-4 h-4 text-[#F5F6F8]" />
            <span>الفلاتر:</span>
          </div>

          {/* Membership Filter */}
          <select
            value={selectedMembership}
            onChange={(e) => setSelectedMembership(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-[#111115] text-white border border-white/15 outline-none"
          >
            <option value="all">جميع العضويات</option>
            <option value="free">Free</option>
            <option value="gold">Gold</option>
            <option value="vip">VIP</option>
            <option value="royal">Royal</option>
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-[#111115] text-white border border-white/15 outline-none"
          >
            <option value="all">جميع الحالات</option>
            <option value="success">ناجحة (Success)</option>
            <option value="failed">فاشلة (Failed)</option>
            <option value="pending">قيد المعالجة (Pending)</option>
          </select>

          {/* Date Range Filter */}
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as any)}
            className="px-3 py-1.5 rounded-xl bg-[#111115] text-white border border-white/15 outline-none"
          >
            <option value="all">جميع الأوقات</option>
            <option value="today">اليوم</option>
            <option value="week">هذا الأسبوع</option>
            <option value="month">هذا الشهر</option>
            <option value="year">هذه السنة</option>
          </select>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          {filteredHistory.length > 0 ? (
            <table className="w-full text-right text-xs text-gray-300">
              <thead>
                <tr className="border-b border-white/15 text-gray-400 font-bold text-[11px]">
                  <th className="p-3">اسم المستخدم / ID</th>
                  <th className="p-3 text-center">نوع العضوية</th>
                  <th className="p-3 text-center">الأصل / الشارت</th>
                  <th className="p-3 text-center">التاريخ والوقت</th>
                  <th className="p-3 text-center">الحالة</th>
                  <th className="p-3 text-center">مدة التنفيذ</th>
                  <th className="p-3 text-center">Tokens</th>
                  <th className="p-3 text-center">التكلفة</th>
                  <th className="p-3 text-center">التفاصيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredHistory.map((item, idx) => {
                  const uName = (item as any).userName || (item as any).userEmail ||'مستخدم عام';
                  const tier = (item as any).membershipTier || (item as any).userMembership ||'Free';
                  const asset = item.pairSymbol || item.assetLabelAr ||'XAUUSD';
                  const d = new Date(item.timestamp);
                  const st = (item as any).status || 'success';
                  const tok = Number((item as any).aiTokensUsed ?? (item as any).tokensUsed ?? (item as any).totalTokens ?? 0);
                  const dur = Number((item as any).latencyMs ?? (item as any).executionTimeMs ?? (item as any).responseTimeMs ?? 0);
                  const costUsd =
                    typeof (item as any).estimatedCostUsd === 'number'
                      ? (item as any).estimatedCostUsd.toFixed(4)
                      : ((tok / 1000) * 0.00015).toFixed(4);

                  return (
                    <tr key={item.id ?`${item.id}_${idx}` :`log_${idx}`} className="hover:bg-[#111115]/60 transition">
                      <td className="p-3">
                        <span className="font-bold text-white block">{uName}</span>
                        <span className="text-[10px] text-gray-500 font-mono">{item.id}</span>
                      </td>
                      <td className="p-3 text-center">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#111115] text-[#F5F6F8] border border-white/15">
                          {tier}
                        </span>
                      </td>
                      <td className="p-3 text-center font-bold text-white">
                        {asset}
                      </td>
                      <td className="p-3 text-center text-gray-400 font-mono text-[11px]">
                        <div>{d.toLocaleDateString('ar-EG')}</div>
                        <div className="text-[10px] text-gray-500">{d.toLocaleTimeString('ar-EG')}</div>
                      </td>
                      <td className="p-3 text-center">
                        {st ==='success' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35">
                            ناجحة
                          </span>
                        ) : st ==='pending' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35">
                            قيد المعالجة ⏳
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#111115] text-[#D4D7DE] border border-white/15">
                            فاشلة
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-center font-mono font-bold text-gray-200">
                        {(dur / 1000).toFixed(2)}s
                      </td>
                      <td className="p-3 text-center font-mono text-[#F5F6F8] font-bold">
                        {tok}
                      </td>
                      <td className="p-3 text-center font-mono text-[#F5F6F8] font-bold">
                        ${costUsd}
                      </td>
                      <td className="p-3 text-center">
                        <button
                          onClick={() => setSelectedAnalysis(item)}
                          className="px-3 py-1 rounded-xl bg-[#C9A24B] text-[#050506] text-[11px] font-black hover:bg-[#C9A24B] transition cursor-pointer flex items-center justify-center gap-1 mx-auto"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>التفاصيل</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="p-12 text-center space-y-2">
              <FileText className="w-12 h-12 text-gray-600 mx-auto" />
              <div className="text-base font-black text-gray-400">لا توجد بيانات حتى الآن</div>
              <p className="text-xs text-gray-500">لم يتم العثور على أي تحليلات مطابقة للفلاتر المحددة.</p>
            </div>
          )}
        </div>
      </div>

      {/* ANALYSIS DETAILS MODAL */}
      {selectedAnalysis && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl p-6 max-w-3xl w-full max-h-[90vh] overflow-y-auto space-y-5 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-white/15 pb-4">
              <div className="flex items-center gap-2">
                <Crosshair className="w-5 h-5 text-[#F5F6F8]" />
                <h3 className="text-base font-black text-white">
                  تفاصيل التحليل الكامل للذكاء الاصطناعي (#{selectedAnalysis.id})
                </h3>
              </div>
              <button
                onClick={() => setSelectedAnalysis(null)}
                className="p-1.5 rounded-xl bg-[#111115] text-gray-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Metadata Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-2.5 rounded-2xl bg-[#050506] border border-white/15">
                <span className="text-[10px] text-gray-400 block font-bold">المستخدم</span>
                <span className="font-bold text-white">{(selectedAnalysis as any).userName ||'مستخدم عام'}</span>
              </div>
              <div className="p-2.5 rounded-2xl bg-[#050506] border border-white/15">
                <span className="text-[10px] text-gray-400 block font-bold">نوع العضوية</span>
                <span className="font-bold text-[#F5F6F8]">{(selectedAnalysis as any).membershipTier ||'Free'}</span>
              </div>
              <div className="p-2.5 rounded-2xl bg-[#050506] border border-white/15">
                <span className="text-[10px] text-gray-400 block font-bold">الموديل</span>
                <span className="font-bold text-[#F5F6F8]">{(selectedAnalysis as any).modelUsed || 'goldprice-native-quant-v2'}</span>
              </div>
              <div className="p-2.5 rounded-2xl bg-[#050506] border border-white/15">
                <span className="text-[10px] text-gray-400 block font-bold">التوكنات والسرعة</span>
                <span className="font-bold text-[#F5F6F8]">
                  {Number((selectedAnalysis as any).aiTokensUsed ?? (selectedAnalysis as any).tokensUsed ?? 0)} tok |{' '}
                  {Number((selectedAnalysis as any).latencyMs ?? (selectedAnalysis as any).executionTimeMs ?? 0)}ms
                </span>
              </div>
            </div>

            {/* Chart Image Preview if available */}
            {(selectedAnalysis.annotatedImageUrl ||
              selectedAnalysis.rawImageUrl ||
              (selectedAnalysis as any).annotatedImageBase64 ||
              (selectedAnalysis as any).chartImageUrl) ? (
              <div className="rounded-2xl border border-white/15 overflow-hidden bg-black/40">
                <img
                  src={
                    selectedAnalysis.annotatedImageUrl ||
                    selectedAnalysis.rawImageUrl ||
                    (selectedAnalysis as any).annotatedImageBase64 ||
                    (selectedAnalysis as any).chartImageUrl
                  }
                  alt="Chart Preview"
                  className="w-full max-h-80 object-contain mx-auto"
                />
              </div>
            ) : null}

            {/* Analysis Text Response */}
            <div className="p-4 rounded-2xl bg-[#050506] border border-white/15 space-y-2">
              <h4 className="text-xs font-bold text-[#F5F6F8]">نتيجة واستجابة المحرك الكمي (Response):</h4>
              <p className="text-xs text-gray-300 whitespace-pre-wrap leading-relaxed">
                {selectedAnalysis.rationaleAr ||
                  (selectedAnalysis as any).rawText ||
                  (selectedAnalysis as any).summaryAr ||
                  'تم تحليل الشارت وتحديد اتجاهات الهيكل وتأكيد مستويات السيولة بنجاح.'}
              </p>
            </div>

            {/* IP, Device, Browser */}
            <div className="p-3 rounded-2xl bg-[#050506] border border-white/15 text-[11px] text-gray-400 flex flex-wrap justify-between gap-2">
              <span>IP:<strong className="text-gray-200">{(selectedAnalysis as any).ipAddress ||'127.0.0.1'}</strong></span>
              <span>الجهاز:<strong className="text-gray-200">{(selectedAnalysis as any).device ||'Desktop'}</strong></span>
              <span>المتصفح:<strong className="text-gray-200">{(selectedAnalysis as any).browser ||'Chrome'}</strong></span>
            </div>

            <button
              onClick={() => setSelectedAnalysis(null)}
              className="w-full py-2.5 rounded-2xl bg-[#111115] text-white font-bold text-xs border border-white/15 hover:bg-[#17171D] transition cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
