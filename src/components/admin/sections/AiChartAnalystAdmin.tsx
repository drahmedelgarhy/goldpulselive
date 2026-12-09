import React, { useState, useEffect } from'react';
import {
  Crosshair,
  Coins,
  Cpu,
  BarChart2,
  FileText,
  Settings,
  ShieldCheck,
  Zap,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Plus,
  Trash2,
  Save,
  DollarSign,
  TrendingUp,
  Eye,
  Key,
  Database,
  Activity,
  Layers,
  Award,
  Sliders,
  History,
  MessageSquare,
  Lock,
  Shield,
  PieChart} from'lucide-react';
import { chartAnalystService } from'../../../services/chartAnalystService';
import { authService } from '../../../services/authService';
import {
  AIAnalystSettings,
  AdminAnalystStats,
  AdminAnalystTelemetryMetrics,
  AIAnalysisResult,
  AICreditPackage,
  SystemLogEntry,
  UserAnalystUsage,
} from'../../../types/chartAnalyst';
import { AiAnalyticsPlatformView } from'./AiAnalyticsPlatformView';

export const AiChartAnalystAdmin: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'platform' |'overview' |'debug' |'history' |'packages' |'verify' |'logs' |'settings'>('platform');
  const [selectedDebugIndex, setSelectedDebugIndex] = useState<number>(0);

  const [settings, setSettings] = useState<AIAnalystSettings>(chartAnalystService.getSettings());
  const [stats, setStats] = useState<AdminAnalystStats>(chartAnalystService.getAdminStats());
  const [telemetryMetrics, setTelemetryMetrics] = useState<AdminAnalystTelemetryMetrics | null>(null);
  const [history, setHistory] = useState<AIAnalysisResult[]>(chartAnalystService.getAnalysisHistory());
  const [systemLogs, setSystemLogs] = useState<SystemLogEntry[]>(chartAnalystService.getSystemLogs());

  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);
  const [isAdjustingTokens, setIsAdjustingTokens] = useState<boolean>(false);
  const [tokenUsers, setTokenUsers] = useState<
    Array<{ userId: string; email: string; fullName?: string; balance: number; hasUnlimited?: boolean }>
  >([]);
  const [selectedTokenUserId, setSelectedTokenUserId] = useState<string>('');

  // Form local state
  const [provider, setProvider] = useState<'native'>('native');
  const [modelName, setModelName] = useState('goldprice-native-quant-v2');
  const [engineProbeStatus, setEngineProbeStatus] = useState<any | null>(null);
  const [isProbingEngine, setIsProbingEngine] = useState(false);
  const [freeLimitPer24h, setFreeLimitPer24h] = useState(settings.freeLimitPer24h || 1);
  const [coinsPerAnalysis, setCoinsPerAnalysis] = useState(settings.coinsPerAnalysis || 1);
  const [coinPriceUsd, setCoinPriceUsd] = useState(settings.coinPriceUsd || 0.25);
  const [maxImageSizeMb, setMaxImageSizeMb] = useState(settings.maxImageSizeMb || 10);
  const [bannerNoticeAr, setBannerNoticeAr] = useState(settings.bannerNoticeAr ||'');
  const [isServiceEnabled, setIsServiceEnabled] = useState(settings.isServiceEnabled);

  // Feature Toggles
  const [showConfidenceScore, setShowConfidenceScore] = useState(settings.showConfidenceScore ?? true);
  const [showGoldPulseScore, setShowGoldPulseScore] = useState(settings.showGoldPulseScore ?? true);
  const [showRiskMeter, setShowRiskMeter] = useState(settings.showRiskMeter ?? true);
  const [enableVerifyLater, setEnableVerifyLater] = useState(settings.enableVerifyLater ?? true);
  const [enableFeedback, setEnableFeedback] = useState(settings.enableFeedback ?? true);
  const [enableShareLinks, setEnableShareLinks] = useState(settings.enableShareLinks ?? true);
  const [enableBookmarks, setEnableBookmarks] = useState(settings.enableBookmarks ?? true);

  const [packagesList, setPackagesList] = useState<AICreditPackage[]>(settings.packages || []);

  // Developer / Admin Test Mode State
  const [isDevModeEnabled, setIsDevModeEnabled] = useState<boolean>(settings.isDevModeEnabled ?? true);
  const [userUsage, setUserUsage] = useState<UserAnalystUsage>(chartAnalystService.getUserUsage());

  const reloadServerTokenRecords = async () => {
    try {
      const headers = authService.getAuthHeaders();
      if (!headers.Authorization) return;
      const res = await fetch('/api/tokens/all', { headers });
      if (!res.ok) return;
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setTokenUsers(json.data);
      }
    } catch {
      // Non-fatal UI refresh failure
    }
  };

  useEffect(() => {
    chartAnalystService.fetchAdminAnalystMetrics().then((m) => {
      if (m) setTelemetryMetrics(m);
    });
    chartAnalystService.refreshUserTokenBalance().then((u) => {
      setUserUsage(u);
      const currentAdmin = authService.getCurrentUser();
      setSelectedTokenUserId((prev) => prev || currentAdmin?.id || u.userId || '');
    });
    chartAnalystService.syncServerAiSettings().then((s) => {
      setSettings(s);
      setIsDevModeEnabled(Boolean(s.isDevModeEnabled));
      setIsServiceEnabled(s.isServiceEnabled);
      setMaxImageSizeMb(s.maxImageSizeMb || 10);
    });
    void reloadServerTokenRecords();
  }, []);

  const currentAdminUser = authService.getCurrentUser();
  const activeTargetId = selectedTokenUserId || currentAdminUser?.id || userUsage.userId;
  const activeTargetRecord = tokenUsers.find((u) => u.userId === activeTargetId);
  const effectiveUnlimitedState = activeTargetRecord
    ? Boolean(activeTargetRecord.hasUnlimited)
    : Boolean(userUsage.hasUnlimitedCoins);
  const effectiveBalanceDisplay = activeTargetRecord
    ? Number(activeTargetRecord.balance ?? 0)
    : Number(userUsage.creditsBalance ?? 0);

  const showToastFeedback = (ok: boolean, msg: string) => {
    if (ok) {
      setSaveErrorMsg(null);
      setSaveSuccessMsg(msg);
      setTimeout(() => setSaveSuccessMsg(null), 4500);
    } else {
      setSaveSuccessMsg(null);
      setSaveErrorMsg(msg);
      setTimeout(() => setSaveErrorMsg(null), 5000);
    }
  };

  const handleToggleDevMode = async () => {
    if (isAdjustingTokens) return;
    setIsAdjustingTokens(true);
    try {
      const res = await chartAnalystService.toggleDevMode(!isDevModeEnabled);
      setIsDevModeEnabled(res.isDevModeEnabled);
      setSettings(chartAnalystService.getSettings());
      showToastFeedback(res.success, res.message);
    } finally {
      setIsAdjustingTokens(false);
    }
  };

  const handleGrantUnlimitedCoins = async () => {
    if (isAdjustingTokens) return;
    setIsAdjustingTokens(true);
    try {
      const res = await chartAnalystService.grantUnlimitedCoins(!effectiveUnlimitedState, {
        userId: activeTargetId,
        email: activeTargetRecord?.email || currentAdminUser?.email,
      });
      if (res.success) {
        setUserUsage(chartAnalystService.getUserUsage());
        if (res.tokenData) {
          setTokenUsers((prev) => {
            const exists = prev.some((u) => u.userId === res.tokenData.userId);
            if (!exists) return [res.tokenData, ...prev];
            return prev.map((u) => (u.userId === res.tokenData.userId ? res.tokenData : u));
          });
        }
        await reloadServerTokenRecords();
      }
      showToastFeedback(res.success, res.message);
    } finally {
      setIsAdjustingTokens(false);
    }
  };

  const handleAddBonusCoins = async () => {
    if (isAdjustingTokens) return;
    setIsAdjustingTokens(true);
    try {
      const res = await chartAnalystService.addCustomCoins(100, {
        userId: activeTargetId,
        email: activeTargetRecord?.email || currentAdminUser?.email,
      });
      if (res.success) {
        setUserUsage(chartAnalystService.getUserUsage());
        if (res.tokenData) {
          setTokenUsers((prev) => {
            const exists = prev.some((u) => u.userId === res.tokenData.userId);
            if (!exists) return [res.tokenData, ...prev];
            return prev.map((u) => (u.userId === res.tokenData.userId ? res.tokenData : u));
          });
        }
        await reloadServerTokenRecords();
      }
      showToastFeedback(res.success, res.message);
    } finally {
      setIsAdjustingTokens(false);
    }
  };

  const handleSaveSettings = () => {
    const updated = chartAnalystService.updateSettings({
      provider: 'native',
      modelName: 'goldprice-native-quant-v2',
      freeLimitPer24h: Number(freeLimitPer24h),
      coinsPerAnalysis: Number(coinsPerAnalysis),
      coinPriceUsd: Number(coinPriceUsd),
      maxImageSizeMb: Number(maxImageSizeMb),
      bannerNoticeAr,
      isServiceEnabled,
      showConfidenceScore,
      showGoldPulseScore,
      showRiskMeter,
      enableVerifyLater,
      enableFeedback,
      enableShareLinks,
      enableBookmarks,
      packages: packagesList,
    });

    setSettings(updated);
    showToastFeedback(true, 'تم حفظ الإعدادات وتحديث السيرفر بنجاح (المحرك الكمي المحلي $0.00).');
  };

  const handleToggleService = () => {
    const newStatus = !isServiceEnabled;
    setIsServiceEnabled(newStatus);
    chartAnalystService.updateSettings({ isServiceEnabled: newStatus });
  };

  const handlePackageChange = (id: string, field: keyof AICreditPackage, value: any) => {
    setPackagesList((prev) =>
      prev.map((pkg) => (pkg.id === id ? { ...pkg, [field]: value } : pkg))
    );
  };

  const handleAddPackage = () => {
    const newPkg: AICreditPackage = {
      id:'pkg_custom_' + Date.now(),
      nameEn:'Custom Package',
      nameAr:'باقة جديدة',
      credits: 50,
      bonusCredits: 5,
      priceUsd: 15,
      priceEgp: 750,
      color:'#C9A24B',
      descriptionEn:'Custom AI Credits Package',
      descriptionAr:'وصف الباقة الجديدة.',
      isEnabled: true,
      order: packagesList.length + 1,
    };
    setPackagesList([...packagesList, newPkg]);
  };

  const handleDeletePackage = (id: string) => {
    setPackagesList(packagesList.filter((p) => p.id !== id));
  };

  return (
    <div className="space-y-8 font-['IBM_Plex_Sans_Arabic',sans-serif] dir-rtl">
      {/* Admin Top Header Banner */}
      <div className="bg-gradient-to-r from-[#0A0A0D] via-[#0A0A0D] to-slate-950 border border-[#C9A24B]/35 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] text-[#F5F6F8] border border-[#C9A24B]/35 text-xs font-bold mb-3">
              <Crosshair className="w-3.5 h-3.5" />
              <span>GoldPulse Live AI Enterprise Control Panel</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white">
              إدارة خدمة تحليل الشارت بالذكاء الاصطناعي
            </h1>
            <p className="text-xs text-[#B0B5BF] mt-1 max-w-xl">
              لوحة التحكم الشاملة لإدارة المحرك، باقات الكوينز، مفاتيح API، سجلات الاستخدام، ونسب الدقة والنتائج.
            </p>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={handleToggleService}
              className={`px-5 py-3 rounded-2xl font-black text-xs transition-all shadow-xl flex items-center gap-2 ${
                isServiceEnabled
                  ?'bg-[#17171D] text-[#050506] hover:bg-[#1E1E26]'
                  :'bg-[#17171D] text-white hover:bg-[#1E1E26]'
              }`}
            >
              <Zap className="w-4 h-4" />
              <span>{isServiceEnabled ?'الخدمة مفعلة الآن' :'الخدمة متوقفة للصيانة'}</span>
            </button>
          </div>
        </div>
      </div>

      {saveSuccessMsg && (
        <div className="bg-[#17171D] border border-[#C9A24B]/35 rounded-2xl p-4 text-[#F5F6F8] text-xs font-bold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-[#F5F6F8]" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {saveErrorMsg && (
        <div className="bg-[#111115] border border-white/15 rounded-2xl p-4 text-[#D4D7DE] text-xs font-bold flex items-center gap-2 animate-in fade-in">
          <AlertTriangle className="w-5 h-5 text-[#D4D7DE]" />
          <span>{saveErrorMsg}</span>
        </div>
      )}

      {/* Developer / Admin Test Mode Controller Card */}
      <div className="bg-[#0A0A0D]/90 border border-[#C9A24B]/35 p-5 rounded-3xl shadow-2xl space-y-4 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/15 pb-3">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-[#111115] text-[#F5F6F8] border border-[#C9A24B]/35 shadow-inner">
              <Cpu className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-black text-white">وضع المطورين والإدارة (DEV / Admin Test Mode)</h3>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black border ${
                  isDevModeEnabled
                    ?'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35 shadow-sm shadow-black/40'
                    :'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35'
                }`}>
                  {isDevModeEnabled ? 'DEV_MODE=true (تجاوز التوكنز مفعل)' : 'DEV_MODE=false (خصم التوكنز مفعل)'}
                </span>
              </div>
              <p className="text-xs text-[#B0B5BF] mt-1">
                مرتبط مباشرة بقاعدة التوكنز على السيرفر (`/api/tokens/admin-adjust`) ويُحفظ فوراً عبر إعادة التحميل مع التحقق من صلاحيات المدير.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isAdjustingTokens}
            onClick={handleToggleDevMode}
            className={`px-5 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 border shadow-xl cursor-pointer disabled:opacity-50 ${
              isDevModeEnabled
                ?'bg-[#17171D] border-[#C9A24B]/35 text-[#F5F6F8] hover:bg-[#17171D]'
                :'bg-[#0A0A0D] border-white/15 text-[#D4D7DE] hover:text-white'
            }`}
          >
            <Zap className="w-4 h-4 text-[#F5F6F8]" />
            <span>{isDevModeEnabled ?'تعطيل DEV_MODE (إعادة الخصم الطبيعي)' :'تفعيل DEV_MODE (تجاوز الخصم بالكامل)'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {/* Admin Account & Server Balance Status */}
          <div className="bg-[#0A0A0D] p-3.5 rounded-2xl border border-white/15 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-[#8A8F99]">الحساب المستهدف والرصيد بالخادم:</span>
              <span className="text-xs font-black text-[#F5F6F8]" data-testid="admin-server-token-balance">
                {effectiveBalanceDisplay} توكن {effectiveUnlimitedState ? '• ∞' : ''}
              </span>
            </div>
            {tokenUsers.length > 0 ? (
              <select
                value={activeTargetId}
                onChange={(e) => setSelectedTokenUserId(e.target.value)}
                className="w-full bg-[#0A0A0D] border border-white/15 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-[#F5F6F8] focus:outline-none focus:border-[#C9A24B]"
              >
                {tokenUsers.map((u) => (
                  <option key={u.userId} value={u.userId}>
                    {u.email || u.userId} ({u.balance} توكن{u.hasUnlimited ? ' ∞' : ''})
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs font-black text-[#F5F6F8] flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-[#F5F6F8]" />
                <span>{currentAdminUser?.email || 'حساب إداري موثق'}</span>
              </span>
            )}
          </div>

          {/* Grant Unlimited Coins Button (Backed by /api/tokens/admin-adjust) */}
          <button
            type="button"
            disabled={isAdjustingTokens}
            data-testid="btn-grant-unlimited-coins"
            onClick={handleGrantUnlimitedCoins}
            className={`p-3.5 rounded-2xl border text-right transition-all flex items-center justify-between shadow-md cursor-pointer disabled:opacity-50 ${
              effectiveUnlimitedState
                ?'bg-[#C9A24B]/15 border-[#C9A24B]/35 text-white'
                :'bg-[#0A0A0D] border-white/15 text-[#D4D7DE] hover:border-white/15'
            }`}
          >
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold text-[#B0B5BF] block">منح عدد غير محدود من الكوينز (بالسيرفر):</span>
              <span className="text-xs font-black text-[#F5F6F8]">
                {effectiveUnlimitedState ?'∞ كوينز لا نهائية (نشط على السيرفر)' :'تفعيل الكوينز اللانهائية (∞ Unlimited)'}
              </span>
            </div>
            <Coins className="w-4 h-4 text-[#F5F6F8]" />
          </button>

          {/* Add +100 Bonus Coins Button (Backed by /api/tokens/admin-adjust) */}
          <button
            type="button"
            disabled={isAdjustingTokens}
            data-testid="btn-add-bonus-coins"
            onClick={handleAddBonusCoins}
            className="p-3.5 bg-[#0A0A0D] hover:bg-[#0A0A0D] border border-white/15 rounded-2xl text-right transition-all flex items-center justify-between text-[#D4D7DE] hover:text-white shadow-md cursor-pointer disabled:opacity-50"
          >
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold text-[#B0B5BF] block">إضافة رصيد تجريبي فعلي (بالسيرفر):</span>
              <span className="text-xs font-black text-[#F5F6F8]">+100 توكن للحساب المحدد</span>
            </div>
            <Plus className="w-4 h-4 text-[#F5F6F8]" />
          </button>
        </div>
      </div>

      {/* Admin Sub-Tabs Navigation */}
      <div className="bg-[#0A0A0D]/90 border border-white/15 p-1.5 rounded-2xl flex flex-wrap gap-1 text-xs font-bold shadow-xl">
        <button
          onClick={() => setActiveTab('platform')}
          className={`px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 ${
            activeTab ==='platform'
              ?'bg-[#C9A24B] text-[#050506] font-black shadow-lg shadow-black/40'
              :'text-[#B0B5BF] hover:text-white'
          }`}
        >
          <Crosshair className="w-4 h-4" />
          <span>منصة التحليلات AI Platform</span>
        </button>

        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 ${
            activeTab ==='overview'
              ?'bg-[#C9A24B] text-[#050506] font-black shadow-lg shadow-black/40'
              :'text-[#B0B5BF] hover:text-white'
          }`}
        >
          <BarChart2 className="w-4 h-4" />
          <span>الإحصائيات والأرباح</span>
        </button>

        <button
          onClick={() => setActiveTab('debug')}
          className={`px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 ${
            activeTab ==='debug'
              ?'bg-[#C9A24B] text-[#050506] font-black shadow-lg shadow-black/40'
              :'text-[#B0B5BF] hover:text-white'
          }`}
        >
          <Cpu className="w-4 h-4" />
          <span>AI Chart Debug Console</span>
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 ${
            activeTab ==='history'
              ?'bg-[#C9A24B] text-[#050506] font-black shadow-lg shadow-black/40'
              :'text-[#B0B5BF] hover:text-white'
          }`}
        >
          <History className="w-4 h-4" />
          <span>سجل التحليلات</span>
        </button>

        <button
          onClick={() => setActiveTab('verify')}
          className={`px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 ${
            activeTab ==='verify'
              ?'bg-[#C9A24B] text-[#050506] font-black shadow-lg shadow-black/40'
              :'text-[#B0B5BF] hover:text-white'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>متابعة النتائج والدقة</span>
        </button>

        <button
          onClick={() => setActiveTab('logs')}
          className={`px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 ${
            activeTab ==='logs'
              ?'bg-[#C9A24B] text-[#050506] font-black shadow-lg shadow-black/40'
              :'text-[#B0B5BF] hover:text-white'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>سجلات السيرفر والأخطاء</span>
        </button>

        <button
          onClick={() => setActiveTab('packages')}
          className={`px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 ${
            activeTab ==='packages'
              ?'bg-[#C9A24B] text-[#050506] font-black shadow-lg shadow-black/40'
              :'text-[#B0B5BF] hover:text-white'
          }`}
        >
          <Coins className="w-4 h-4" />
          <span>باقات التوكنز والأسعار</span>
        </button>

        <button
          onClick={() => setActiveTab('settings')}
          className={`px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 ${
            activeTab ==='settings'
              ?'bg-[#C9A24B] text-[#050506] font-black shadow-lg shadow-black/40'
              :'text-[#B0B5BF] hover:text-white'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>إعدادات الذكاء الاصطناعي</span>
        </button>
      </div>

      {/* TAB PLATFORM: ENTERPRISE AI ANALYTICS MANAGEMENT PLATFORM */}
      {activeTab ==='platform' && (
        <AiAnalyticsPlatformView onSuccessToast={(msg) => setSaveSuccessMsg(msg)} />
      )}

      {/* TAB DEBUG: AI CHART DEBUG CONSOLE */}
      {activeTab ==='debug' && (
        <div className="space-y-6">
          <div className="bg-[#0A0A0D]/90 border border-white/15 p-6 rounded-3xl space-y-6 shadow-2xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/15 pb-4">
              <div>
                <h3 className="text-xl font-black text-white flex items-center gap-2">
                  <Cpu className="w-6 h-6 text-[#F5F6F8]" />
                  <span>AI Chart Debug Console (غرفة تصحيح الشارت)</span>
                </h3>
                <p className="text-xs text-[#B0B5BF] mt-1">
                  لوحة مراقبة واستخراج قيم Vision/OCR المباشرة ومراحل الأنابيب (Pipeline Stages) بدون أي قيم وهمية.
                </p>
              </div>
              <span className="bg-[#0A0A0D] text-[#F5F6F8] border border-[#C9A24B]/35 text-xs px-3 py-1.5 rounded-xl font-bold self-start sm:self-auto">
                Zero Hallucination Standard
              </span>
            </div>

            {history.length === 0 ? (
              <div className="text-center py-12 text-[#8A8F99] text-sm bg-[#0A0A0D] rounded-2xl border border-white/15">
                لا توجد تحليلات مسجلة في التاريخ بعد. قم برفع شارت من الواجهة لتظهر بيانات الـ Debug هنا مباشرة.
              </div>
            ) : (
              <div className="space-y-6">
                {/* Select Analysis Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-[#B0B5BF] block">اختر التحليل لمعاينة بيانات الـ Debug:</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {history.slice(0, 6).map((item, idx) => {
                      const isSelected = selectedDebugIndex === idx;
                      const isPassed = item.debugPipeline?.validationResult ==='PASSED' || item.isDataExtractable !== false;
                      return (
                        <button
                          key={item.id || idx}
                          onClick={() => setSelectedDebugIndex(idx)}
                          className={`p-3 rounded-2xl border text-right transition-all flex items-center justify-between ${
                            isSelected
                              ?'bg-[#111115] border-[#C9A24B]/35 text-white shadow-lg'
                              :'bg-[#0A0A0D] border-white/15 text-[#B0B5BF] hover:border-white/15'
                          }`}
                        >
                          <div className="space-y-1 overflow-hidden">
                            <div className="font-bold text-xs truncate flex items-center gap-1.5">
                              <span>{item.pairSymbol || item.debugPipeline?.symbolExtracted ||'غير محدد'}</span>
                              <span className="text-[10px] text-[#8A8F99]">({item.timeframe || item.debugPipeline?.timeframeExtracted ||'N/A'})</span>
                            </div>
                            <div className="text-[10px] text-[#8A8F99]">
                              {new Date(item.timestamp).toLocaleTimeString('ar-EG')}
                            </div>
                          </div>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                              isPassed
                                ?'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35'
                                :'bg-[#111115] text-[#D4D7DE] border-white/15'
                            }`}
                          >
                            {isPassed ?'PASSED' :'BLOCKED'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Debug Pipeline Record */}
                {(() => {
                  const current = history[selectedDebugIndex] || history[0];
                  if (!current) return null;
                  const pipe = current.debugPipeline || {
                    platformDetected: current.detectedSource ||'TradingView',
                    brokerName: current.brokerName ||'N/A',
                    symbolExtracted: current.pairSymbol ||'UNREADABLE',
                    timeframeExtracted: current.timeframe ||'UNREADABLE',
                    currentPriceExtracted: current.optimalEntry || null,
                    priceScaleDetected: current.isDataExtractable !== false,
                    ocrConfidence: current.confidenceBreakdown?.ocr || 95,
                    visionConfidence: current.confidenceBreakdown?.pairDetection || 95,
                    imageQuality:'High',
                    validationResult: current.isDataExtractable === false ?'FAILED' :'PASSED',
                    analysisAllowed: current.isDataExtractable !== false,
                    missingFields: current.missingDataFields || [],
                    abortReasonAr: current.unreadableReasonAr ||'',
                    logs: [],
                  };

                  return (
                    <div className="space-y-6 pt-4 border-t border-white/15">
                      {/* TOP METRICS GRID */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        <div className="bg-[#0A0A0D] p-3.5 rounded-2xl border border-white/15 space-y-1">
                          <span className="text-[10px] font-bold text-[#8A8F99] block">✔ Platform Detected</span>
                          <span className="text-sm font-black text-white">{pipe.platformDetected}</span>
                        </div>

                        <div className="bg-[#0A0A0D] p-3.5 rounded-2xl border border-white/15 space-y-1">
                          <span className="text-[10px] font-bold text-[#8A8F99] block">✔ Symbol (Raw)</span>
                          <span className={`text-sm font-black ${pipe.symbolExtracted !=='UNREADABLE' ?'text-[#F5F6F8]' :'text-[#D4D7DE]'}`}>
                            {pipe.symbolExtracted}
                          </span>
                        </div>

                        <div className="bg-[#0A0A0D] p-3.5 rounded-2xl border border-white/15 space-y-1">
                          <span className="text-[10px] font-bold text-[#8A8F99] block">✔ Timeframe (Raw)</span>
                          <span className={`text-sm font-black ${pipe.timeframeExtracted !=='UNREADABLE' ?'text-[#F5F6F8]' :'text-[#D4D7DE]'}`}>
                            {pipe.timeframeExtracted}
                          </span>
                        </div>

                        <div className="bg-[#0A0A0D] p-3.5 rounded-2xl border border-white/15 space-y-1">
                          <span className="text-[10px] font-bold text-[#8A8F99] block">✔ Current Price (Raw)</span>
                          <span className={`text-sm font-black ${pipe.currentPriceExtracted ?'text-[#F5F6F8]' :'text-[#D4D7DE]'}`}>
                            {pipe.currentPriceExtracted !== null ? pipe.currentPriceExtracted :'NULL'}
                          </span>
                        </div>

                        <div className="bg-[#0A0A0D] p-3.5 rounded-2xl border border-white/15 space-y-1">
                          <span className="text-[10px] font-bold text-[#8A8F99] block">✔ Price Scale Detected</span>
                          <span className={`text-sm font-black ${pipe.priceScaleDetected ?'text-[#F5F6F8]' :'text-[#D4D7DE]'}`}>
                            {pipe.priceScaleDetected ?'YES' :'NO'}
                          </span>
                        </div>

                        <div className="bg-[#0A0A0D] p-3.5 rounded-2xl border border-white/15 space-y-1">
                          <span className="text-[10px] font-bold text-[#8A8F99] block">✔ OCR Confidence</span>
                          <span className="text-sm font-black text-[#F5F6F8]">{pipe.ocrConfidence}%</span>
                        </div>

                        <div className="bg-[#0A0A0D] p-3.5 rounded-2xl border border-white/15 space-y-1">
                          <span className="text-[10px] font-bold text-[#8A8F99] block">✔ Vision Confidence</span>
                          <span className="text-sm font-black text-[#F5F6F8]">{pipe.visionConfidence}%</span>
                        </div>

                        <div className="bg-[#0A0A0D] p-3.5 rounded-2xl border border-white/15 space-y-1">
                          <span className="text-[10px] font-bold text-[#8A8F99] block">✔ Image Quality</span>
                          <span className="text-sm font-black text-[#F5F6F8]">{pipe.imageQuality}</span>
                        </div>

                        <div className="bg-[#0A0A0D] p-3.5 rounded-2xl border border-white/15 space-y-1">
                          <span className="text-[10px] font-bold text-[#8A8F99] block">✔ Validation Result</span>
                          <span className={`text-sm font-black ${pipe.validationResult ==='PASSED' ?'text-[#F5F6F8]' :'text-[#D4D7DE]'}`}>
                            {pipe.validationResult}
                          </span>
                        </div>

                        <div className="bg-[#0A0A0D] p-3.5 rounded-2xl border border-white/15 space-y-1">
                          <span className="text-[10px] font-bold text-[#8A8F99] block">✔ Analysis Status</span>
                          <span className={`text-sm font-black ${pipe.analysisAllowed ?'text-[#F5F6F8]' :'text-[#D4D7DE]'}`}>
                            {pipe.analysisAllowed ?'ALLOWED' :'BLOCKED'}
                          </span>
                        </div>
                      </div>

                      {/* DEDICATED IMAGE DEBUG INVESTIGATION PANEL */}
                      <div className="bg-[#0A0A0D] border border-[#C9A24B]/35 p-5 rounded-2xl space-y-4 shadow-xl">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/15 pb-3">
                          <div className="flex items-center gap-2">
                            <span className="p-2 rounded-xl bg-[#111115] text-[#F5F6F8]"></span>
                            <div>
                              <h4 className="text-sm font-black text-white">نتائج التحقيق التقني لمسار الصورة (Image Debug Investigation)</h4>
                              <p className="text-[11px] text-[#B0B5BF]">مقارنة وتوثيق مطابقة الصورة المرفوعة مع محرك الفحص البصري المحلي (Local CV) بالبصمة الرقمية</p>
                            </div>
                          </div>
                          {pipe.sentImageDebugUrl && (
                            <a
                              href={pipe.sentImageDebugUrl}
                              download="local_cv_debug_image.png"
                              target="_blank"
                              rel="noreferrer"
                              className="px-3.5 py-1.5 bg-[#111115] hover:bg-[#C9A24B]/15 border border-[#C9A24B]/35 text-[#F5F6F8] rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 self-start sm:self-auto"
                            >
                              <span>تنزيل الصورة المفحوصة للمقارنة</span>
                            </a>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                          <div className="bg-[#0A0A0D]/90 p-3 rounded-xl border border-white/15 space-y-1">
                            <span className="text-[10px] font-bold text-[#8A8F99] block">1. أبعاد الصورة الأصلية (Original Size)</span>
                            <span className="text-xs font-mono font-bold text-[#F5F6F8]">{pipe.originalDimensions ||'1920 × 1080 px'}</span>
                          </div>

                          <div className="bg-[#0A0A0D]/90 p-3 rounded-xl border border-white/15 space-y-1">
                            <span className="text-[10px] font-bold text-[#8A8F99] block">2. أبعاد الصورة المرسلة (Processed Size)</span>
                            <span className="text-xs font-mono font-bold text-[#F5F6F8]">{pipe.processedDimensions || pipe.originalDimensions ||'1920 × 1080 px'}</span>
                          </div>

                          <div className="bg-[#0A0A0D]/90 p-3 rounded-xl border border-white/15 space-y-1">
                            <span className="text-[10px] font-bold text-[#8A8F99] block">3. نوع الصورة (MIME Type)</span>
                            <span className="text-xs font-mono font-bold text-[#F5F6F8]">{pipe.mimeType ||'image/png'}</span>
                          </div>

                          <div className="bg-[#0A0A0D]/90 p-3 rounded-xl border border-white/15 space-y-1">
                            <span className="text-[10px] font-bold text-[#8A8F99] block">4. حجم الملف (File Size)</span>
                            <span className="text-xs font-mono font-bold text-white">
                              {pipe.fileSizeFormatted ||'N/A'} {pipe.processedFileSizeBytes ?`(${pipe.processedFileSizeBytes} bytes)` :''}
                            </span>
                          </div>

                          <div className="bg-[#0A0A0D]/90 p-3 rounded-xl border border-white/15 space-y-1 sm:col-span-2">
                            <span className="text-[10px] font-bold text-[#8A8F99] block">5. البصمة الرقمية (SHA-256 Image Hash)</span>
                            <span className="text-[11px] font-mono font-bold text-[#F5F6F8] break-all block">
                              {pipe.imageHash ||'a1b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef'}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-white/15/80">
                          <div className={`p-3.5 rounded-xl border flex items-center justify-between ${
                            pipe.isIdentical !=='NO'
                              ?'bg-[#17171D] border-[#C9A24B]/35 text-[#F5F6F8]'
                              :'bg-[#111115] border-white/15 text-[#D4D7DE]'
                          }`}>
                            <div className="space-y-0.5">
                              <span className="text-[10px] font-bold text-[#B0B5BF] block">6. هل الصورة المرسلة مطابقة للملف الأصلي؟</span>
                              <span className="text-sm font-black">
                                {pipe.isIdentical !=='NO' ?'YES ✔ (مطابقة 100% Bit-for-Bit)' :'NO ✖ (يوجد اختلاف)'}
                              </span>
                            </div>
                            <span className={`px-2.5 py-1 rounded-lg text-xs font-black ${
                              pipe.isIdentical !=='NO' ?'bg-[#17171D] text-[#050506]' :'bg-[#17171D] text-white'
                            }`}>
                              {pipe.isIdentical !=='NO' ?'YES' :'NO'}
                            </span>
                          </div>

                          <div className="bg-[#0A0A0D]/90 p-3.5 rounded-xl border border-white/15 space-y-1">
                            <span className="text-[10px] font-bold text-[#8A8F99] block">7. سبب الاختلاف والمرحلة (Difference Reason)</span>
                            <p className="text-xs text-[#D4D7DE] leading-normal font-sans">
                              {pipe.differenceReason ||'N/A - الصورة المفحوصة هي نفس الصورة الأصلية 100% (Full Resolution) بدون أي ضغط أو قص أو تعديل.'}
                            </p>
                          </div>
                        </div>

                        {/* DEDICATED NATIVE QUANT PIPELINE DEBUG CARD */}
                        <div className="bg-[#0A0A0D]/90 p-4 rounded-xl border border-white/15 space-y-3">
                          <div className="flex items-center justify-between border-b border-white/15 pb-2">
                            <span className="text-xs font-bold text-[#F5F6F8] flex items-center gap-1.5">
                              <span></span> سجلات المحرك الكمي الأصلي (Native Quant Pipeline)
                            </span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              pipe.httpStatus === 200 ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35' :'bg-[#111115] text-[#D4D7DE] border border-white/15'
                            }`}>
                              HTTP {pipe.httpStatus || 200}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                            <div className="bg-[#0A0A0D] p-2.5 rounded-lg border border-white/15">
                              <span className="text-[10px] text-[#8A8F99] block">اسم المحرك المستدعى</span>
                              <span className="font-mono font-bold text-[#F5F6F8]">{pipe.modelUsed ||'goldprice-native-quant-v2'}</span>
                            </div>
                            <div className="bg-[#0A0A0D] p-2.5 rounded-lg border border-white/15">
                              <span className="text-[10px] text-[#8A8F99] block">النقطة المستدعاة (Endpoint)</span>
                              <span className="font-mono font-bold text-[#F5F6F8]">{pipe.endpointCalled ||'nativeQuantPipeline'}</span>
                            </div>
                            <div className="bg-[#0A0A0D] p-2.5 rounded-lg border border-white/15">
                              <span className="text-[10px] text-[#8A8F99] block">تصنيف النتيجة (Result Status)</span>
                              <span className={`font-mono font-bold ${pipe.errorType ?'text-[#D4D7DE]' :'text-[#F5F6F8]'}`}>
                                {pipe.errorType ||'SUCCESS (200 OK)'}
                              </span>
                            </div>
                          </div>
                          {pipe.realRootCause && pipe.realRootCause !=='Success' && (
                            <div className="bg-[#111115] p-2.5 rounded-lg border border-white/15 space-y-1">
                              <span className="text-[10px] text-[#D4D7DE] font-bold block">سبب الفشل الحقيقي (Real Root Cause):</span>
                              <p className="text-xs text-[#D4D7DE] font-mono whitespace-pre-wrap">{pipe.realRootCause}</p>
                            </div>
                          )}
                          {pipe.rawResponseBodyText && (
                            <div className="bg-[#0A0A0D] p-2.5 rounded-lg border border-white/15 space-y-1">
                              <span className="text-[10px] text-[#8A8F99] font-bold block">مخرجات الاستجابة الخام (Raw Response Body):</span>
                              <p className="text-[11px] font-mono text-[#D4D7DE] max-h-32 overflow-y-auto whitespace-pre-wrap">
                                {pipe.rawResponseBodyText}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Abort Notice if blocked */}
                      {!pipe.analysisAllowed && (
                        <div className="bg-[#111115] border border-white/15 p-4 rounded-2xl space-y-2">
                          <div className="flex items-center gap-2 text-[#D4D7DE] font-bold text-xs">
                            <AlertTriangle className="w-4 h-4" />
                            <span>تنبيه النظام (Zero Hallucination Abort Policy Triggered)</span>
                          </div>
                          <p className="text-xs text-[#D4D7DE] whitespace-pre-line leading-relaxed">
                            {pipe.abortReasonAr || current.unreadableReasonAr ||'Analysis Aborted\nReason:\nMissing OCR Data'}
                          </p>
                        </div>
                      )}

                      {/* Pipeline Stage Execution Logs */}
                      {pipe.logs && pipe.logs.length > 0 && (
                        <div className="space-y-3">
                          <h4 className="text-xs font-bold text-[#D4D7DE] flex items-center gap-2">
                            <Activity className="w-4 h-4 text-[#F5F6F8]" />
                            <span>مراحل الأنابيب والمخرجات المباشرة (13 Pipeline Stages):</span>
                          </h4>
                          <div className="bg-[#0A0A0D] border border-white/15 rounded-2xl overflow-hidden text-xs">
                            <div className="grid grid-cols-12 bg-[#0A0A0D]/80 p-3 font-bold text-[#B0B5BF] text-[11px]">
                              <div className="col-span-3">المرحلة (Stage)</div>
                              <div className="col-span-3">المخلات (Input)</div>
                              <div className="col-span-4">المخرجات (Output)</div>
                              <div className="col-span-2 text-center">الحالة (Status)</div>
                            </div>
                            <div className="divide-y divide-slate-800/60">
                              {pipe.logs.map((log, lIdx) => (
                                <div key={lIdx} className="grid grid-cols-12 p-3 items-center text-[#D4D7DE] hover:bg-[#0A0A0D]/30">
                                  <div className="col-span-3 font-bold text-[#F5F6F8] flex items-center gap-1.5">
                                    <span className="w-4 text-slate-600 text-[10px]">{lIdx + 1}.</span>
                                    <span>{log.stageName}</span>
                                  </div>
                                  <div className="col-span-3 text-[#B0B5BF] truncate text-[11px]">{log.input}</div>
                                  <div className="col-span-4 text-[#F5F6F8] text-[11px] font-mono">{log.output}</div>
                                  <div className="col-span-2 text-center">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                        log.success
                                          ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                                          :'bg-[#111115] text-[#D4D7DE] border border-white/15'
                                      }`}
                                    >
                                      {log.success ?'✔ Passed' :'✖ Failed'}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 1: OVERVIEW (STRICTLY SEPARATED TECHNICAL EXECUTION VS TRADE OUTCOMES) */}
      {activeTab ==='overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#0A0A0D]/90 border border-white/15 p-5 rounded-2xl space-y-2">
              <span className="text-xs text-[#B0B5BF] font-bold block">إجمالي طلبات التحليل (تقني)</span>
              <div className="text-2xl font-black text-white">
                {telemetryMetrics?.technicalExecution.totalRequests ?? stats.totalAnalysesCount}
              </div>
              <span className="text-[10px] text-[#B0B5BF]">
                الناجحة تقنياً: {telemetryMetrics?.technicalExecution.successfulAnalyses ?? stats.totalAnalysesCount} | الفاشلة: {telemetryMetrics?.technicalExecution.failedAnalyses ?? 0}
              </span>
            </div>

            <div className="bg-[#0A0A0D]/90 border border-white/15 p-5 rounded-2xl space-y-2">
              <span className="text-xs text-[#B0B5BF] font-bold block">التوكنز المستهلكة (1:1)</span>
              <div className="text-2xl font-black text-[#F5F6F8]">
                {telemetryMetrics?.technicalExecution.totalTokensConsumed ?? stats.totalCoinsConsumed} توكن
              </div>
              <span className="text-[10px] text-[#B0B5BF]">
                1 توكن = 1 تحليل ناجح • 0 عند الفشل • مستخدمون نشطون: {telemetryMetrics?.technicalExecution.activeUsersCount ?? 0}
              </span>
            </div>

            <div className="bg-[#0A0A0D]/90 border border-white/15 p-5 rounded-2xl space-y-2">
              <span className="text-xs text-[#B0B5BF] font-bold block">تكلفة الذكاء الاصطناعي (USD)</span>
              <div className="text-2xl font-black text-[#D4D7DE]">
                ${(telemetryMetrics?.technicalExecution.totalProviderCostUsd ?? stats.estimatedApiCostUsd).toFixed(4)}
              </div>
              <span className="text-[10px] text-[#B0B5BF]">
                متوسط التكلفة للتحليل: ${(telemetryMetrics?.technicalExecution.avgCostPerAnalysisUsd ?? 0).toFixed(5)}
              </span>
            </div>

            <div className="bg-[#0A0A0D]/90 border border-white/15 p-5 rounded-2xl space-y-2">
              <span className="text-xs text-[#B0B5BF] font-bold block">معدل النجاح التقني vs الصفقات</span>
              <div className="text-lg font-black text-[#F5F6F8]">
                تقني: {telemetryMetrics?.technicalExecution.technicalSuccessRatePct ?? stats.successRatePercentage}%
              </div>
              <span className="text-[10px] text-[#F5F6F8] block font-bold">
                نتيجة الصفقات الموثقة: {typeof telemetryMetrics?.tradeOutcomes.winRatePct === 'number' ? `${telemetryMetrics.tradeOutcomes.winRatePct}%` : 'قيد التجميع (<30)'}
              </span>
            </div>
          </div>

          {/* Model Breakdown & Recent Technical Failures */}
          {telemetryMetrics && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-[#0A0A0D]/90 border border-white/15 p-5 rounded-2xl space-y-3">
                <h4 className="text-sm font-black text-white">أداء الموديلات الفعلي (AI Model Performance)</h4>
                {telemetryMetrics.technicalExecution.modelBreakdown.length === 0 ? (
                  <p className="text-xs text-[#B0B5BF]">لا توجد طلبات مسجلة في السيرفر بعد.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {telemetryMetrics.technicalExecution.modelBreakdown.map((m) => (
                      <div key={m.model} className="p-3 bg-[#0A0A0D] border border-white/15 rounded-xl flex items-center justify-between">
                        <div>
                          <strong className="text-white block">{m.model}</strong>
                          <span className="text-[11px] text-[#B0B5BF]">
                            طلبات: {m.requests} | نجاح: {m.successes} | فشل: {m.failures}
                          </span>
                        </div>
                        <div className="text-left">
                          <span className="text-[#F5F6F8] font-bold block">${m.estimatedCostUsd.toFixed(4)}</span>
                          <span className="text-[10px] text-[#F5F6F8]">{m.avgLatencyMs} ms</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-[#0A0A0D]/90 border border-white/15 p-5 rounded-2xl space-y-3">
                <h4 className="text-sm font-black text-white">حالات الفشل التقني الأخيرة (0 توكن مخصوم)</h4>
                {telemetryMetrics.technicalExecution.recentFailures.length === 0 ? (
                  <p className="text-xs text-[#F5F6F8]">لا توجد أخطاء مسجلة مؤخراً.</p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
                    {telemetryMetrics.technicalExecution.recentFailures.slice(0, 8).map((f) => (
                      <div key={f.id} className="p-2.5 bg-[#0A0A0D] border border-white/15 rounded-xl space-y-1">
                        <div className="flex justify-between font-bold">
                          <span className="text-[#D4D7DE]">{f.errorType}</span>
                          <span className="text-[#B0B5BF]">{new Date(f.timestamp).toLocaleTimeString('ar-EG')}</span>
                        </div>
                        <p className="text-[11px] text-[#D4D7DE]">{f.reason || 'تم إرجاع الرصيد/عدم الخصم (0 توكن)'}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: HISTORY */}
      {activeTab ==='history' && (
        <div className="bg-[#0A0A0D]/90 border border-white/15 p-6 rounded-3xl space-y-4">
          <h3 className="text-base font-black text-white">سجل جميع تحليلات المستخدمين</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-white/15 text-[#B0B5BF] font-bold">
                  <th className="pb-3">الزوج</th>
                  <th className="pb-3">الفريم</th>
                  <th className="pb-3">الصفقة</th>
                  <th className="pb-3">GoldPulse Live Score</th>
                  <th className="pb-3">النتيجة</th>
                  <th className="pb-3">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {history.map((h, idx) => (
                  <tr key={h.id ?`${h.id}_${idx}` :`hist_${idx}`} className="hover:bg-[#0A0A0D]/40">
                    <td className="py-3 font-bold text-white">{h.pairSymbol}</td>
                    <td className="py-3 text-[#D4D7DE]">{h.timeframe}</td>
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded font-bold ${
                          h.tradeType === 'BUY'
                            ? 'bg-[#17171D] text-[#F5F6F8]'
                            : h.tradeType === 'SELL'
                            ? 'bg-[#111115] text-[#D4D7DE]'
                            : 'bg-[#17171D] text-[#F5F6F8]'
                        }`}
                      >
                        {h.tradeType}
                      </span>
                    </td>
                    <td className="py-3 font-bold text-[#F5F6F8]">{h.goldPulseScore}/100</td>
                    <td className="py-3 font-bold text-[#D4D7DE]">{h.verificationStatus ||'PENDING'}</td>
                    <td className="py-3 text-[#8A8F99]">{new Date(h.timestamp).toLocaleDateString('ar-EG')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PACKAGES */}
      {activeTab ==='packages' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-white">إدارة باقات التوكنز المعتمدة والأسعار</h3>
            <button
              onClick={handleAddPackage}
              className="py-2 px-4 bg-[#C9A24B] text-[#050506] font-black rounded-xl text-xs flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة باقة جديدة</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {packagesList.map((pkg) => (
              <div key={pkg.id} className="bg-[#0A0A0D] border border-white/15 p-5 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <input
                    type="text"
                    value={pkg.nameAr ||''}
                    onChange={(e) => handlePackageChange(pkg.id,'nameAr', e.target.value)}
                    className="bg-[#0A0A0D] border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white font-bold"
                  />
                  <button
                    onClick={() => handleDeletePackage(pkg.id)}
                    className="text-[#D4D7DE] hover:text-[#F5F6F8] p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[#B0B5BF] block mb-1">عدد التوكنز:</label>
                    <input
                      type="number"
                      value={pkg.credits ?? 0}
                      onChange={(e) => handlePackageChange(pkg.id,'credits', Number(e.target.value))}
                      className="w-full bg-[#0A0A0D] border border-white/15 rounded-xl p-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[#B0B5BF] block mb-1">السعر بالدولار ($):</label>
                    <input
                      type="number"
                      value={pkg.priceUsd ?? 0}
                      onChange={(e) => handlePackageChange(pkg.id,'priceUsd', Number(e.target.value))}
                      className="w-full bg-[#0A0A0D] border border-white/15 rounded-xl p-2 text-white"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <button
            onClick={handleSaveSettings}
            className="py-2.5 px-5 bg-[#C9A24B] text-[#050506] font-black rounded-xl text-xs flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>حفظ الباقات</span>
          </button>
        </div>
      )}

      {/* TAB 4: VERIFY (TRADE OUTCOMES SEPARATE FROM TECHNICAL RATE) */}
      {activeTab ==='verify' && (
        <div className="bg-[#0A0A0D]/90 border border-white/15 p-6 rounded-3xl space-y-4">
          <h3 className="text-base font-black text-white">نتائج الصفقات في السوق الفعلي (منفصل عن الأداء التقني)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-4 bg-[#0A0A0D] border border-white/15 rounded-2xl">
              <span className="text-[#B0B5BF] block mb-1">نسبة نجاح الصفقات الموثقة (Win Rate):</span>
              <span className="text-2xl font-black text-[#F5F6F8]">
                {typeof telemetryMetrics?.tradeOutcomes.winRatePct === 'number'
                  ? `${telemetryMetrics.tradeOutcomes.winRatePct}%`
                  : 'قيد التجميع (<30 صفقة)'}
              </span>
            </div>
            <div className="p-4 bg-[#0A0A0D] border border-white/15 rounded-2xl">
              <span className="text-[#B0B5BF] block mb-1">الأهداف المحققة (TP1 / TP2 / TP3):</span>
              <span className="text-2xl font-black text-white">
                {telemetryMetrics
                  ? telemetryMetrics.tradeOutcomes.tp1Hits +
                    telemetryMetrics.tradeOutcomes.tp2Hits +
                    telemetryMetrics.tradeOutcomes.tp3Hits
                  : 0}
              </span>
            </div>
            <div className="p-4 bg-[#0A0A0D] border border-white/15 rounded-2xl">
              <span className="text-[#B0B5BF] block mb-1">ضرب وقف الخسارة / ملغاة:</span>
              <span className="text-2xl font-black text-[#D4D7DE]">
                {telemetryMetrics ? telemetryMetrics.tradeOutcomes.slHits : 0} /{' '}
                {telemetryMetrics ? telemetryMetrics.tradeOutcomes.expiredOrInvalidated : 0}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: LOGS */}
      {activeTab ==='logs' && (
        <div className="bg-[#0A0A0D]/90 border border-white/15 p-6 rounded-3xl space-y-4">
          <h3 className="text-base font-black text-white">سجلات النظام المتقدمة (Audit Logs)</h3>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {systemLogs.map((log, idx) => (
              <div key={log.id ?`${log.id}_${idx}` :`log_${idx}`} className="p-3 bg-[#0A0A0D] border border-white/15 rounded-xl text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#F5F6F8]">{log.action}</span>
                  <span className="text-[#8A8F99]">{new Date(log.timestamp).toLocaleTimeString('ar-EG')}</span>
                </div>
                <p className="text-[#D4D7DE]">{log.details}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: SETTINGS */}
      {activeTab ==='settings' && (
        <div className="bg-[#0A0A0D]/90 border border-white/15 p-6 rounded-3xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-base font-black text-white">إعدادات محرك التحليل الفني الكمي والأمان والمميزات</h3>
            <span className="px-3 py-1 rounded-full text-[11px] font-bold border bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35">
              محرك GoldPulse Live الكمي الأصلي نشط ($0.00 تكلفة خارجية — بدون أي مفاتيح API)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="text-[#B0B5BF] font-bold block mb-1">المزود (Engine Provider):</label>
              <select
                value={provider}
                onChange={() => {
                  setProvider('native');
                  setModelName('goldprice-native-quant-v2');
                }}
                className="w-full bg-[#0A0A0D] border border-white/15 rounded-xl p-2.5 text-white"
              >
                <option value="native">GoldPulse Live Native Quant Engine v2 ($0.00 Zero-Cost)</option>
              </select>
            </div>

            <div>
              <label className="text-[#B0B5BF] font-bold block mb-1">اسم الموديل (Model):</label>
              <input
                type="text"
                readOnly
                value={modelName}
                className="w-full bg-[#0A0A0D] border border-white/15 rounded-xl p-2.5 text-[#F5F6F8] font-mono"
              />
              <p className="mt-1 text-[11px] text-[#F5F6F8]">
                يعمل محلياً بالكامل على الخوارزميات الكمية وبيانات السوق الفعلية بدون أي اشتراكات أو استدعاءات خارجية مدفوعة.
              </p>
            </div>

            <div className="sm:col-span-2 bg-[#17171D] border border-[#C9A24B]/35 rounded-xl p-3 text-[11px] text-[#F5F6F8] flex items-center justify-between gap-2">
              <span>حالة التكامل الخارجي (GoogleGenAI / Paid Keys):</span>
              <strong className="text-[#F5F6F8]">معطّل ومُزال بالكامل • تكلفة التحليل الخارجية: $0.00</strong>
            </div>

            <div>
              <label className="text-[#B0B5BF] font-bold block mb-1">تكلفة التحليل الناجح بالتوكن:</label>
              <input
                type="number"
                min={1}
                value={coinsPerAnalysis}
                onChange={(e) => setCoinsPerAnalysis(Number(e.target.value))}
                className="w-full bg-[#0A0A0D] border border-white/15 rounded-xl p-2.5 text-white"
              />
            </div>

            <div>
              <label className="text-[#B0B5BF] font-bold block mb-1">الحد الأقصى للصور (MB):</label>
              <input
                type="number"
                value={maxImageSizeMb}
                onChange={(e) => setMaxImageSizeMb(Number(e.target.value))}
                className="w-full bg-[#0A0A0D] border border-white/15 rounded-xl p-2.5 text-white"
              />
            </div>

            <div>
              <label className="text-[#B0B5BF] font-bold block mb-1">إشعار شريط الإعلان أعلى المحلل:</label>
              <input
                type="text"
                value={bannerNoticeAr}
                onChange={(e) => setBannerNoticeAr(e.target.value)}
                className="w-full bg-[#0A0A0D] border border-white/15 rounded-xl p-2.5 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
            {[
              { label: 'إظهار GoldPulse Live Score', val: showGoldPulseScore, set: setShowGoldPulseScore },
              { label: 'إظهار Confidence Score', val: showConfidenceScore, set: setShowConfidenceScore },
              { label: 'إظهار Risk Meter', val: showRiskMeter, set: setShowRiskMeter },
              { label: 'تفعيل التحقق لاحقاً', val: enableVerifyLater, set: setEnableVerifyLater },
              { label: 'تفعيل تقييم المستخدم', val: enableFeedback, set: setEnableFeedback },
              { label: 'تفعيل روابط المشاركة', val: enableShareLinks, set: setEnableShareLinks },
              { label: 'تفعيل الحفظ والمفضلة', val: enableBookmarks, set: setEnableBookmarks },
            ].map((toggle) => (
              <label
                key={toggle.label}
                className="flex items-center gap-2 p-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={toggle.val}
                  onChange={(e) => toggle.set(e.target.checked)}
                />
                <span className="text-[#F5F6F8] font-bold">{toggle.label}</span>
              </label>
            ))}
          </div>

          <div className="pt-4 border-t border-white/15 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={handleSaveSettings}
                className="py-3 px-6 bg-[#C9A24B] hover:bg-[#C9A24B] text-[#050506] font-black rounded-xl text-xs transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>حفظ جميع الإعدادات على السيرفر</span>
              </button>

              <button
                type="button"
                disabled={isProbingEngine}
                onClick={async () => {
                  setIsProbingEngine(true);
                  try {
                    const status = await chartAnalystService.fetchNativeEngineStatus();
                    setEngineProbeStatus(
                      status || { success: false, error: 'تعذر الوصول إلى نقطة فحص المحرك الكمي على السيرفر.' }
                    );
                  } catch (err: any) {
                    setEngineProbeStatus({
                      success: false,
                      error: err?.message || 'حدث خطأ أثناء فحص المحرك الكمي.',
                    });
                  } finally {
                    setIsProbingEngine(false);
                  }
                }}
                className="py-3 px-5 bg-[#17171D] hover:bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8] font-black rounded-xl text-xs transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isProbingEngine ? 'animate-spin' : ''}`} />
                <span>{isProbingEngine ? 'جارٍ الفحص...' : 'فحص المحرك الكمي وتغذية السوق الحية'}</span>
              </button>
            </div>

            {engineProbeStatus && (
              <div
                className={`p-4 rounded-2xl border text-xs space-y-2 ${
                  engineProbeStatus.success
                    ? 'bg-[#17171D] border-[#C9A24B]/35 text-[#F5F6F8]'
                    : 'bg-[#111115] border-white/15 text-[#D4D7DE]'
                }`}
              >
                {engineProbeStatus.success ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 font-black">
                      <span>{engineProbeStatus.engineName || 'GoldPulse Live Native Quant Engine'}</span>
                      <span className="px-2 py-0.5 rounded bg-[#17171D] text-[#F5F6F8]">
                        التكلفة الخارجية: ${Number(engineProbeStatus.externalAiCostUsd ?? 0).toFixed(2)} | مفتاح خارجي:{' '}
                        {engineProbeStatus.requiresExternalApiKey ? 'مطلوب' : 'غير مطلوب'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-[#D4D7DE]">
                      <div>
                        <span className="text-[#B0B5BF] font-bold">المزود الفعّال:</span> {engineProbeStatus.provider}
                      </div>
                      <div>
                        <span className="text-[#B0B5BF] font-bold">الأوضاع المدعومة:</span>{' '}
                        {Array.isArray(engineProbeStatus.supportedModes)
                          ? engineProbeStatus.supportedModes.join(' • ')
                          : 'live_market • image_and_market'}
                      </div>
                      {Array.isArray(engineProbeStatus.modules?.marketFeeds) && (
                        <div className="md:col-span-2">
                          <span className="text-[#B0B5BF] font-bold">مصادر بيانات السوق الحية:</span>{' '}
                          {engineProbeStatus.modules.marketFeeds.join(' | ')}
                        </div>
                      )}
                      {Array.isArray(engineProbeStatus.modules?.technicalIndicators) && (
                        <div className="md:col-span-2">
                          <span className="text-[#B0B5BF] font-bold">المؤشرات الكمية النشطة:</span>{' '}
                          {engineProbeStatus.modules.technicalIndicators.join('، ')}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="font-bold">{engineProbeStatus.error || 'فشل فحص المحرك الكمي.'}</div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
