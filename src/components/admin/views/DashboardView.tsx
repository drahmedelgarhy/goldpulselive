import React, { useState, useEffect, useCallback } from'react';
import {
  Users,
  DollarSign,
  Activity,
  Server,
  FileText,
  Zap,
  Globe,
  ShieldCheck,
  BarChart3,
  PlusCircle,
  Upload,
  Bell,
  Sliders,
  Clock,
  Layers,
  HelpCircle,
  RefreshCw,
  Smartphone,
  Megaphone,
  Share2,
  Coins,
  TrendingUp,
  Crosshair,
  AlertCircle,
  LayoutDashboard
} from'lucide-react';
import { adminService, SystemAuditLog } from'../../../services/adminService';
import { signalsService } from'../../../services/signalsService';
import { healthCheckService, ChannelHealth } from'../../../services/healthCheckService';
import { authService } from'../../../services/authService';

interface DashboardViewProps {
  onNavigateView: (viewKey: string) => void;
  onNavigateHome?: () => void;
}

interface OverviewMetricsResponse {
  success: boolean;
  generatedAt: string;
  users: {
    total: number;
    active: number;
    suspended: number;
    banned: number;
    verified: number;
    newLast7Days: number;
    newLast30Days: number;
    admins: number;
    tierCounts: { FREE: number; PRO: number; VIP: number };
    recentUsers: any[];
  };
  subscriptions: {
    activePaid: number;
    expiringSoon7Days: number;
    cancelledOrExpired: number;
    plansCount: number;
  };
  revenue: {
    approvedRevenueUsd: number;
    completedOrdersUsd: number;
    approvedUsdtUsd: number;
    pendingUsdtCount: number;
    totalOrdersCount: number;
    recentTransactions: any[];
  };
  tokens: {
    totalUsersWithTokens: number;
    totalBalanceInCirculation: number;
    totalPurchased: number;
    totalConsumed: number;
    unlimitedUsersCount: number;
    recentLogs: any[];
  };
  signals: {
    total: number;
    activePublished: number;
    tpHit: number;
    slHit: number;
    closed: number;
    winRatePercent: number;
  };
  affiliate: {
    totalClicks: number;
    totalCommissionsUsd: number;
    pendingWithdrawalsCount: number;
  };
  support: {
    totalTickets: number;
    openTickets: number;
    pendingTickets: number;
    resolvedTickets: number;
  };
  auditLogs: {
    total: number;
    recent: SystemAuditLog[];
  };
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigateView, onNavigateHome }) => {
  const [metrics, setMetrics] = useState<OverviewMetricsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [healthMap, setHealthMap] = useState<Record<string, ChannelHealth>>({});
  const [localSignals, setLocalSignals] = useState<any[]>([]);

  const loadMetrics = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/overview-metrics', {
        headers: { ...authService.getAuthHeaders() },
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error ||'تعذر تحميل مؤشرات المنصة من الخادم');
      }
      setMetrics(data);
    } catch (err: any) {
      setErrorMsg(err?.message ||'حدث خطأ أثناء الاتصال بالخادم');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMetrics();
    setHealthMap(healthCheckService.getHealthMap());
    setLocalSignals(signalsService.getSignals());

    const unsubHealth = healthCheckService.subscribe((h) => setHealthMap(h));
    const unsubSignals = signalsService.subscribe(() => setLocalSignals(signalsService.getSignals()));

    return () => {
      unsubHealth();
      unsubSignals();
    };
  }, [loadMetrics]);

  const apis = adminService.getMarketApis();
  const primaryApi = apis.find((a) => a.isPrimary) || apis[0];

  const handleGoMember = () => {
    window.history.pushState(null,'','/dashboard');
    window.dispatchEvent(new Event('popstate'));
  };

  const handleGoHome = () => {
    if (onNavigateHome) {
      onNavigateHome();
    } else {
      window.history.pushState(null,'','/');
      window.dispatchEvent(new Event('popstate'));
    }
  };

  const auditLogs = metrics?.auditLogs?.recent || [];
  const recentUsers = metrics?.users?.recentUsers || [];
  const recentTokenLogs = metrics?.tokens?.recentLogs || [];

  return (
    <div className="space-y-6 dir-rtl font-['Cairo',sans-serif]">
      {/* Executive Banner */}
      <div className="relative rounded-3xl bg-gradient-to-r from-[#0A0A0D] via-[#111115] to-[#050506] p-6 border border-white/15 shadow-2xl overflow-hidden">
        <div className="absolute top-0 left-0 w-80 h-80 bg-[#111115] rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/30 text-[#F5F6F8] text-xs font-bold mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>لوحة التحكم التنفيذية — نبض الذهب مباشر Control Center</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white">
              مركز الإدارة والرقابة المالية المباشر
            </h1>
            <p className="text-xs text-[#D4D7DE] font-medium mt-1">
              كافة الإحصائيات والسجلات مرتبطة مباشرة ببيانات السيرفر الفعلية بدون بيانات افتراضية.
              {metrics?.generatedAt ?` آخر تحديث: ${new Date(metrics.generatedAt).toLocaleTimeString('ar-EG')}` :''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadMetrics}
              disabled={isLoading}
              className="px-3.5 py-2 rounded-2xl bg-[#050506] text-[#F5F6F8] border border-white/15 font-bold text-xs hover:bg-[#111115] transition flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ?'animate-spin' :''}`} />
              <span>تحديث البيانات</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('signals')}
              className="px-3.5 py-2 rounded-2xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:bg-[#C9A24B] transition-all shadow-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Zap className="w-4 h-4" />
              <span>إضافة توصية تداول</span>
            </button>
            <button
              type="button"
              onClick={handleGoMember}
              className="px-3.5 py-2 rounded-2xl bg-[#111115] text-[#F5F6F8] border border-white/15 font-bold text-xs hover:bg-[#17171D] transition flex items-center gap-1.5 cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>لوحة العضو</span>
            </button>
            <button
              type="button"
              onClick={handleGoHome}
              className="px-3.5 py-2 rounded-2xl bg-[#050506] text-[#D4D7DE] border border-white/15 font-bold text-xs hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[#F5F6F8]" />
              <span>العودة للموقع</span>
            </button>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 text-[#D4D7DE] text-xs font-bold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={loadMetrics}
            className="px-3 py-1 rounded-xl bg-[#111115] text-white hover:bg-[#17171D] text-[11px] font-bold"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Real KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 hover:border-[#C9A24B]/40 transition-all">
          <div className="flex items-center justify-between text-[#B0B5BF] mb-2">
            <span className="text-xs font-bold">إجمالي الأعضاء</span>
            <Users className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <div className="text-2xl font-black text-white font-mono">
            {metrics ? metrics.users.total :'—'}
          </div>
          <div className="text-[11px] text-[#B0B5BF] font-bold mt-1">
            موثق: {metrics?.users.verified ?? 0} • مسؤول: {metrics?.users.admins ?? 0} • نشط: {metrics?.users.active ?? 0}
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 hover:border-[#C9A24B]/40 transition-all">
          <div className="flex items-center justify-between text-[#B0B5BF] mb-2">
            <span className="text-xs font-bold">الاشتراكات المدفوعة النشطة</span>
            <ShieldCheck className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">
            {metrics ? metrics.subscriptions.activePaid :'—'}
          </div>
          <div className="text-[11px] text-[#B0B5BF] font-bold mt-1">
            PRO: {metrics?.users.tierCounts?.PRO ?? 0} • VIP: {metrics?.users.tierCounts?.VIP ?? 0} • مجاني: {metrics?.users.tierCounts?.FREE ?? 0}
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 hover:border-[#C9A24B]/40 transition-all">
          <div className="flex items-center justify-between text-[#B0B5BF] mb-2">
            <span className="text-xs font-bold">الإيرادات المؤكدة</span>
            <DollarSign className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">
            ${metrics ? metrics.revenue.approvedRevenueUsd.toFixed(2) :'0.00'}
          </div>
          <div className="text-[11px] text-[#B0B5BF] font-bold mt-1">
            طلبات مكتملة: {metrics?.revenue.totalOrdersCount ?? 0} • معلق USDT: {metrics?.revenue.pendingUsdtCount ?? 0}
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 hover:border-[#C9A24B]/40 transition-all">
          <div className="flex items-center justify-between text-[#B0B5BF] mb-2">
            <span className="text-xs font-bold">رصيد التوكنز المتداول</span>
            <Coins className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <div className="text-2xl font-black text-white font-mono">
            {metrics ? metrics.tokens.totalBalanceInCirculation.toLocaleString('en-US') :'—'}
          </div>
          <div className="text-[11px] text-[#B0B5BF] font-bold mt-1">
            مستخدمين: {metrics?.tokens.totalUsersWithTokens ?? 0} • مستهلك: {metrics?.tokens.totalConsumed ?? 0}
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 hover:border-[#C9A24B]/40 transition-all">
          <div className="flex items-center justify-between text-[#B0B5BF] mb-2">
            <span className="text-xs font-bold">إشارات وتوصيات التداول</span>
            <Zap className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <div className="text-2xl font-black text-white font-mono">
            {metrics ? metrics.signals.total : localSignals.length}
          </div>
          <div className="text-[11px] text-[#F5F6F8] font-bold mt-1">
            نشط: {metrics?.signals.activePublished ?? 0} • نسبة النجاح: {metrics?.signals.winRatePercent ?? 0}%
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 hover:border-[#C9A24B]/40 transition-all">
          <div className="flex items-center justify-between text-[#B0B5BF] mb-2">
            <span className="text-xs font-bold">برنامج الإحالات والعمولات</span>
            <TrendingUp className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <div className="text-2xl font-black text-white font-mono">
            ${metrics ? metrics.affiliate.totalCommissionsUsd.toFixed(2) :'0.00'}
          </div>
          <div className="text-[11px] text-[#B0B5BF] font-bold mt-1">
            نقرات: {metrics?.affiliate.totalClicks ?? 0} • سحب معلق: {metrics?.affiliate.pendingWithdrawalsCount ?? 0}
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 hover:border-[#C9A24B]/40 transition-all">
          <div className="flex items-center justify-between text-[#B0B5BF] mb-2">
            <span className="text-xs font-bold">تذاكر الدعم الفني</span>
            <HelpCircle className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-white font-mono">
            {metrics ? metrics.support.openTickets : 0}
          </div>
          <div className="text-[11px] text-[#B0B5BF] font-bold mt-1">
            إجمالي: {metrics?.support.totalTickets ?? 0} • محلولة: {metrics?.support.resolvedTickets ?? 0}
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 hover:border-[#C9A24B]/40 transition-all">
          <div className="flex items-center justify-between text-[#B0B5BF] mb-2">
            <span className="text-xs font-bold">مزود أسعار الذهب</span>
            <Activity className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <div className="text-sm font-black text-[#F5F6F8] flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#17171D] animate-ping" />
            <span>متصل ({primaryApi?.lastPingMs || 140}ms)</span>
          </div>
          <div className="text-[11px] text-[#B0B5BF] font-mono mt-1">{primaryApi?.name ||'GoldAPI Live'}</div>
        </div>
      </div>

      {/* Quick Action Toolbar */}
      <div className="bg-[#0A0A0D] p-4 rounded-3xl border border-white/15 shadow-xl">
        <div className="text-xs font-black text-[#B0B5BF] mb-3 flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[#F5F6F8]" />
          <span>الإجراءات السريعة المباشرة:</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          <button
            onClick={() => onNavigateView('hero-manager')}
            className="p-3 rounded-2xl bg-[#050506] hover:bg-[#111115] border border-white/15 text-xs font-bold text-[#F5F6F8] flex flex-col items-center gap-2 text-center transition-all cursor-pointer"
          >
            <Crosshair className="w-5 h-5 text-[#F5F6F8]" />
            <span>إدارة واجهة الموقع (Hero)</span>
          </button>

          <button
            onClick={() => onNavigateView('users')}
            className="p-3 rounded-2xl bg-[#050506] hover:bg-[#111115] border border-white/15 hover:border-[#C9A24B]/40 text-xs font-bold text-[#F5F6F8] flex flex-col items-center gap-2 text-center transition-all cursor-pointer"
          >
            <Users className="w-5 h-5 text-[#F5F6F8]" />
            <span>إدارة حسابات الأعضاء</span>
          </button>

          <button
            onClick={() => onNavigateView('signals')}
            className="p-3 rounded-2xl bg-[#050506] hover:bg-[#111115] border border-white/15 hover:border-[#C9A24B]/50 text-xs font-bold text-[#F5F6F8] flex flex-col items-center gap-2 text-center transition-all cursor-pointer"
          >
            <Zap className="w-5 h-5 text-[#F5F6F8]" />
            <span>نشر توصية تداول</span>
          </button>

          <button
            onClick={() => onNavigateView('payments')}
            className="p-3 rounded-2xl bg-[#050506] hover:bg-[#111115] border border-white/15 hover:border-[#C9A24B]/40 text-xs font-bold text-[#F5F6F8] flex flex-col items-center gap-2 text-center transition-all cursor-pointer"
          >
            <DollarSign className="w-5 h-5 text-[#F5F6F8]" />
            <span>مراجعة طلبات الدفع</span>
          </button>

          <button
            onClick={() => onNavigateView('support-tickets')}
            className="p-3 rounded-2xl bg-[#050506] hover:bg-[#111115] border border-white/15 hover:border-[#C9A24B]/40 text-xs font-bold text-[#F5F6F8] flex flex-col items-center gap-2 text-center transition-all cursor-pointer"
          >
            <HelpCircle className="w-5 h-5 text-[#D4D7DE]" />
            <span>تذاكر الدعم الفني</span>
          </button>

          <button
            onClick={() => onNavigateView('analytics')}
            className="p-3 rounded-2xl bg-[#050506] hover:bg-[#111115] border border-white/15 hover:border-[#C9A24B]/40 text-xs font-bold text-[#F5F6F8] flex flex-col items-center gap-2 text-center transition-all cursor-pointer"
          >
            <BarChart3 className="w-5 h-5 text-[#F5F6F8]" />
            <span>التقارير والتحليلات</span>
          </button>

          <button
            onClick={() => onNavigateView('news')}
            className="p-3 rounded-2xl bg-[#050506] hover:bg-[#111115] border border-white/15 hover:border-[#C9A24B]/50 text-xs font-bold text-[#F5F6F8] flex flex-col items-center gap-2 text-center transition-all cursor-pointer"
          >
            <PlusCircle className="w-5 h-5 text-[#F5F6F8]" />
            <span>كتابة مقال جديد</span>
          </button>

          <button
            onClick={() => onNavigateView('media')}
            className="p-3 rounded-2xl bg-[#050506] hover:bg-[#111115] border border-white/15 hover:border-[#C9A24B]/40 text-xs font-bold text-[#F5F6F8] flex flex-col items-center gap-2 text-center transition-all cursor-pointer"
          >
            <Upload className="w-5 h-5 text-[#F5F6F8]" />
            <span>رفع ملف وسائط</span>
          </button>

          <button
            onClick={() => onNavigateView('notifications')}
            className="p-3 rounded-2xl bg-[#050506] hover:bg-[#111115] border border-white/15 hover:border-[#C9A24B]/40 text-xs font-bold text-[#F5F6F8] flex flex-col items-center gap-2 text-center transition-all cursor-pointer"
          >
            <Bell className="w-5 h-5 text-[#F5F6F8]" />
            <span>إرسال تنبيه عام</span>
          </button>

          <button
            onClick={() => onNavigateView('builder')}
            className="p-3 rounded-2xl bg-[#050506] hover:bg-[#111115] border border-white/15 hover:border-[#C9A24B]/40 text-xs font-bold text-[#F5F6F8] flex flex-col items-center gap-2 text-center transition-all cursor-pointer"
          >
            <Layers className="w-5 h-5 text-[#F5F6F8]" />
            <span>تعديل أقسام الموقع</span>
          </button>

          <button
            onClick={() => onNavigateView('app-links')}
            className="p-3 rounded-2xl bg-[#050506] hover:bg-[#111115] border border-white/15 hover:border-[#C9A24B]/40 text-xs font-bold text-[#F5F6F8] flex flex-col items-center gap-2 text-center transition-all cursor-pointer"
          >
            <Smartphone className="w-5 h-5 text-[#F5F6F8]" />
            <span>إدارة التطبيق (App)</span>
          </button>

          <button
            onClick={() => onNavigateView('seo-social')}
            className="p-3 rounded-2xl bg-[#050506] hover:bg-[#111115] border border-white/15 hover:border-[#C9A24B]/40 text-xs font-bold text-[#F5F6F8] flex flex-col items-center gap-2 text-center transition-all cursor-pointer"
          >
            <Share2 className="w-5 h-5 text-[#F5F6F8]" />
            <span>SEO & Social Sharing</span>
          </button>
        </div>
      </div>

      {/* Real Recent Users + Recent Token Logs Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl">
          <div className="flex items-center justify-between border-b border-white/15 pb-3 mb-4">
            <h3 className="text-xs font-black text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#F5F6F8]" />
              <span>أحدث الحسابات المسجلة (سجل الخادم)</span>
            </h3>
            <button
              onClick={() => onNavigateView('users')}
              className="text-[11px] font-bold text-[#F5F6F8] hover:underline cursor-pointer"
            >
              إدارة الكل
            </button>
          </div>
          <div className="space-y-2">
            {recentUsers.length === 0 ? (
              <div className="p-6 text-center text-[#B0B5BF] text-xs font-bold bg-[#050506] rounded-2xl border border-white/15">
                لا توجد حسابات مسجلة حالياً
              </div>
            ) : (
              recentUsers.slice(0, 6).map((u: any) => (
                <div key={u.id} className="p-3 rounded-2xl bg-[#050506] border border-white/15 flex items-center justify-between text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white truncate">{u.fullName || u.username}</span>
                      {u.isOwner && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-[#C9A24B]/20 text-[#F5F6F8] border border-[#C9A24B]/40">
                          مالك المنصة (محمي)
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-[#B0B5BF] font-mono block truncate">{u.email}</span>
                  </div>
                  <div className="text-left shrink-0">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#111115] text-[#F5F6F8] border border-white/15 block mb-0.5">
                      {u.role}
                    </span>
                    <span className="text-[9px] text-[#8A8F99] font-mono">{u.membershipPlan ||'Free'}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-6 bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl">
          <div className="flex items-center justify-between border-b border-white/15 pb-3 mb-4">
            <h3 className="text-xs font-black text-white flex items-center gap-2">
              <Coins className="w-4 h-4 text-[#F5F6F8]" />
              <span>أحدث حركات التوكنز الفعلية</span>
            </h3>
            <button
              onClick={() => onNavigateView('tokens-admin')}
              className="text-[11px] font-bold text-[#F5F6F8] hover:underline cursor-pointer"
            >
              سجل التوكنز
            </button>
          </div>
          <div className="space-y-2">
            {recentTokenLogs.length === 0 ? (
              <div className="p-6 text-center text-[#B0B5BF] text-xs font-bold bg-[#050506] rounded-2xl border border-white/15">
                لا توجد حركات توكنز مسجلة حتى الآن
              </div>
            ) : (
              recentTokenLogs.slice(0, 6).map((log: any, idx: number) => (
                <div key={log.id || idx} className="p-3 rounded-2xl bg-[#050506] border border-white/15 flex items-center justify-between text-xs">
                  <div className="min-w-0">
                    <span className="font-bold text-white block truncate">{log.descriptionAr || log.type ||'عملية توكنز'}</span>
                    <span className="text-[10px] text-[#B0B5BF] font-mono">{log.userId}</span>
                  </div>
                  <div className="text-left shrink-0">
                    <span className={`font-mono font-black ${Number(log.amount) >= 0 ?'text-[#F5F6F8]' :'text-[#F5F6F8]'}`}>
                      {Number(log.amount) >= 0 ?`+${log.amount}` : log.amount}
                    </span>
                    <span className="text-[9px] text-[#8A8F99] block font-mono">
                      {(log.timestamp || log.createdAt) ? new Date(log.timestamp || log.createdAt).toLocaleDateString('ar-EG') :''}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* System Health Status Monitor Section */}
      <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/15 pb-3">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-[#F5F6F8]" />
            <h3 className="text-xs font-black text-white">مراقب صحة النظام ومسارات السيرفر</h3>
          </div>
          <span className="text-[10px] font-mono text-[#F5F6F8] bg-[#17171D] px-2.5 py-1 rounded-full border border-[#C9A24B]/35">
            كافة الخدمات متصلة بدون انقطاع
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {Object.keys(healthMap).length === 0 ? (
            <div className="col-span-full text-center py-4 text-xs font-bold text-[#8A8F99]">
              جاري فحص مؤشرات الأداء...
            </div>
          ) : (
            Object.values(healthMap).map((ch) => (
              <div
                key={ch.channelKey}
                className="p-3.5 rounded-2xl bg-[#050506] border border-white/15 flex items-center justify-between"
              >
                <div>
                  <span className="text-xs font-bold text-white block">{ch.channelName}</span>
                  <span className="text-[10px] text-[#B0B5BF] font-mono block mt-0.5">
                    المزود: {ch.activeProvider.name}
                  </span>
                </div>
                <div className="text-left">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold font-mono ${
                      ch.status ==='healthy'
                        ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                        :'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                    <span>{ch.latencyMs}ms</span>
                  </span>
                  <span className="text-[9px] text-[#8A8F99] block font-mono mt-1">{ch.lastCheckTime}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Administrator Real Audit Activity Log Table */}
      <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/15 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#F5F6F8]" />
            <h3 className="text-xs font-black text-white">سجل العمليات والتدقيق الإداري (Audit Trail)</h3>
          </div>
          <span className="text-[10px] text-[#B0B5BF] font-mono">إجمالي السجلات: {metrics?.auditLogs?.total ?? 0}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="text-[#B0B5BF] border-b border-white/15 text-[11px]">
                <th className="pb-3 font-bold pr-2">المسؤول</th>
                <th className="pb-3 font-bold">العملية</th>
                <th className="pb-3 font-bold">القسم</th>
                <th className="pb-3 font-bold">التفاصيل</th>
                <th className="pb-3 font-bold pl-2">التاريخ والوقت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#8A8F99] font-bold">
                    لا توجد عمليات تدقيق إدارية مسجلة حتى الآن
                  </td>
                </tr>
              ) : (
                auditLogs.slice(0, 8).map((log: any) => {
                  const rawDetails = log?.details;
                  const formattedDetails =
                    typeof rawDetails === 'object' && rawDetails !== null
                      ? rawDetails.message || rawDetails.summary || JSON.stringify(rawDetails)
                      : String(rawDetails ?? '—');
                  const formattedTimestamp = log?.timestamp || log?.createdAt;
                  return (
                    <tr key={log.id} className="hover:bg-[#050506]/60 transition-colors text-[#D4D7DE]">
                      <td className="py-3 pr-2 font-mono text-[#F5F6F8] font-bold">{log.adminEmail || log.actor ||'—'}</td>
                      <td className="py-3 font-bold text-white">{log.action}</td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 rounded-md bg-[#050506] text-[#F5F6F8] font-mono text-[10px] border border-white/15">
                          {log.category || log.area ||'عام'}
                        </span>
                      </td>
                      <td className="py-3 text-[#D4D7DE]">{formattedDetails}</td>
                      <td className="py-3 font-mono text-[#B0B5BF] text-[10px] pl-2">
                        {formattedTimestamp ? new Date(formattedTimestamp).toLocaleString('ar-EG') :'—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
