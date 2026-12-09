import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Activity,
  DollarSign,
  Users,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  ShieldAlert,
  RefreshCw,
  Save,
  Plus,
  Trash2,
  CheckCircle2,
  Lock,
  BookOpen,
  HelpCircle,
  Server,
  Pin,
  EyeOff,
  Check,
} from 'lucide-react';
import { aiExpertClient, type SuggestionCategory } from '../../../services/aiExpertClient';
import { remoteFeatureFlagsService } from '../../../services/remoteFeatureFlagsService';

interface AiExpertAdminViewProps {
  onSuccessToast?: (msg: string) => void;
}

type AdminTab =
  | 'overview'
  | 'providers'
  | 'personality'
  | 'knowledge'
  | 'suggestions'
  | 'security';

export const AiExpertAdminView: React.FC<AiExpertAdminViewProps> = ({ onSuccessToast }) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [probing, setProbing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [overviewData, setOverviewData] = useState<any>(null);
  const [settingsForm, setSettingsForm] = useState<any>(null);

  // Write-only secret fields (NEVER populated from server!)
  const [fallbackApiKeyInput, setFallbackApiKeyInput] = useState('');
  const [primaryBearerInput, setPrimaryBearerInput] = useState('');
  const [clearFallbackKey, setClearFallbackKey] = useState(false);

  // Knowledge & Suggestions state
  const [knowledgeList, setKnowledgeList] = useState<any[]>([]);
  const [newKnowledge, setNewKnowledge] = useState({
    titleAr: '',
    titleEn: '',
    category: 'gold',
    contentAr: '',
    contentEn: '',
    canonicalUrl: 'https://goldpulselive.com',
    priority: 75,
  });

  const [curatedSuggestions, setCuratedSuggestions] = useState<any[]>([]);
  const [popularAggregates, setPopularAggregates] = useState<any[]>([]);
  const [newSuggestion, setNewSuggestion] = useState<{
    questionAr: string;
    questionEg: string;
    questionEn: string;
    category: SuggestionCategory;
    contextRoute: string;
    isPinned: boolean;
    priority: number;
  }>({
    questionAr: '',
    questionEg: '',
    questionEn: '',
    category: 'today_market',
    contextRoute: '',
    isPinned: false,
    priority: 80,
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [ov, ks, sq] = await Promise.all([
        aiExpertClient.admin.getOverview(),
        aiExpertClient.admin.listKnowledge(),
        aiExpertClient.admin.listSuggestions(),
      ]);
      setOverviewData(ov);
      setSettingsForm(JSON.parse(JSON.stringify(ov.settings)));
      setKnowledgeList(ks.items || []);
      setCuratedSuggestions(sq.curated || []);
      setPopularAggregates(sq.aggregates || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل بيانات لوحة تحكم خبير الذكاء الاصطناعي.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveSettings = async () => {
    if (!settingsForm) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload: Record<string, unknown> = {
        ...settingsForm,
      };
      if (fallbackApiKeyInput.trim() || primaryBearerInput.trim() || clearFallbackKey) {
        payload.secrets = {
          fallbackApiKey: fallbackApiKeyInput.trim() || undefined,
          primaryBearerToken: primaryBearerInput.trim() || undefined,
          clearFallbackKey,
        };
      }
      const res = await aiExpertClient.admin.saveSettings(payload);
      setSettingsForm(res.settings);
      if (typeof res?.settings?.enabled === 'boolean') {
        remoteFeatureFlagsService.applyAuthoritativeState({
          aiAssistantEnabled: res.settings.enabled === true,
          updatedAt: new Date().toISOString(),
        });
      }
      setFallbackApiKeyInput('');
      setPrimaryBearerInput('');
      setClearFallbackKey(false);
      onSuccessToast?.('تم حفظ إعدادات خبير نبض الذهب الذكي بنجاح');
      void loadAll();
    } catch (err: any) {
      setErrorMsg(err?.message || 'فشل حفظ الإعدادات.');
    } finally {
      setSaving(false);
    }
  };

  const handleProbeProviders = async () => {
    setProbing(true);
    try {
      const res = await aiExpertClient.admin.testProviders();
      setOverviewData((prev: any) =>
        prev ? { ...prev, providerHealth: res.providerHealth } : prev
      );
      onSuccessToast?.('تم فحص اتصال المزودات بنجاح');
    } catch (err: any) {
      setErrorMsg(err?.message || 'فشل فحص المزودات');
    } finally {
      setProbing(false);
    }
  };

  const handleAddKnowledge = async () => {
    if (!newKnowledge.titleAr.trim() || !newKnowledge.contentAr.trim()) return;
    try {
      await aiExpertClient.admin.createKnowledge(newKnowledge);
      setNewKnowledge({
        titleAr: '',
        titleEn: '',
        category: 'gold',
        contentAr: '',
        contentEn: '',
        canonicalUrl: 'https://goldpulselive.com',
        priority: 75,
      });
      onSuccessToast?.('تمت إضافة المصدر المعرفي المعتمد');
      const ks = await aiExpertClient.admin.listKnowledge();
      setKnowledgeList(ks.items || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر إضافة المصدر');
    }
  };

  const handleToggleKnowledge = async (item: any) => {
    await aiExpertClient.admin.updateKnowledge(item.id, { isEnabled: !item.isEnabled });
    const ks = await aiExpertClient.admin.listKnowledge();
    setKnowledgeList(ks.items || []);
  };

  const handleDeleteKnowledge = async (id: string) => {
    await aiExpertClient.admin.deleteKnowledge(id);
    setKnowledgeList((prev) => prev.filter((x) => x.id !== id));
    onSuccessToast?.('تم حذف المصدر المعرفي');
  };

  const handleAddSuggestion = async () => {
    if (!newSuggestion.questionAr.trim()) return;
    try {
      await aiExpertClient.admin.createSuggestion(newSuggestion);
      setNewSuggestion({
        questionAr: '',
        questionEg: '',
        questionEn: '',
        category: 'today_market',
        contextRoute: '',
        isPinned: false,
        priority: 80,
      });
      onSuccessToast?.('تمت إضافة السؤال المقترح');
      const sq = await aiExpertClient.admin.listSuggestions();
      setCuratedSuggestions(sq.curated || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر إضافة السؤال');
    }
  };

  const handleDeleteSuggestion = async (id: string) => {
    await aiExpertClient.admin.deleteSuggestion(id);
    setCuratedSuggestions((prev) => prev.filter((x) => x.id !== id));
  };

  const handleCurateAggregate = async (
    normalizedKey: string,
    status: 'auto' | 'approved' | 'hidden'
  ) => {
    await aiExpertClient.admin.curateAggregate(normalizedKey, status);
    const sq = await aiExpertClient.admin.listSuggestions();
    setPopularAggregates(sq.aggregates || []);
    onSuccessToast?.('تم تحديث حالة السؤال الشائع');
  };

  if (loading && !overviewData) {
    return (
      <div className="p-10 rounded-3xl bg-[#0A0A0D] border border-white/10 text-center text-xs text-[#9BA1AE]">
        جارٍ تحميل مركز قيادة خبير نبض الذهب الذكي...
      </div>
    );
  }

  const kpis = overviewData?.kpis || {};
  const budget = overviewData?.budgetStatus || {};
  const health = overviewData?.providerHealth || {};
  const secretSummary = overviewData?.secretSummary || {};

  const dailyPct =
    budget.dailyLimitUsd > 0
      ? Math.min(100, Math.round((budget.todaySpendUsd / budget.dailyLimitUsd) * 100))
      : 0;
  const monthlyPct =
    budget.monthlyLimitUsd > 0
      ? Math.min(100, Math.round((budget.monthSpendUsd / budget.monthlyLimitUsd) * 100))
      : 0;

  return (
    <div
      data-testid="ai-expert-admin-root"
      className="space-y-5 font-['Cairo',sans-serif] text-right dir-rtl"
    >
      {/* Top Banner */}
      <div className="p-5 rounded-3xl bg-gradient-to-l from-[#13141C] via-[#0E0F15] to-[#0A0A0D] border border-[#C9A24B]/35 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#C9A24B]/18 border border-[#C9A24B]/45 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-[#DFBE6F]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-black text-[#F5F6F8]">
                خبير نبض الذهب الذكي (AI Expert Control Center)
              </h1>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-black border ${
                  settingsForm?.enabled
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                    : 'bg-red-500/15 text-red-300 border-red-500/35'
                }`}
              >
                {settingsForm?.enabled ? 'نشط للأعضاء المسجلين' : 'متوقف مؤقتاً'}
              </span>
            </div>
            <p className="text-xs text-[#9BA1AE] mt-0.5">
              وضع HYBRID: بيانات سوق حية للقراءة فقط + توجيه هجين بين النموذج المفتوح الخاص ومزود الطوارئ بحدود إنفاق صارمة.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {settingsForm && (
            <button
              type="button"
              onClick={() =>
                setSettingsForm((prev: any) => ({ ...prev, enabled: !prev.enabled }))
              }
              className={`px-3.5 py-2 rounded-2xl text-xs font-bold border cursor-pointer ${
                settingsForm.enabled
                  ? 'bg-[#151720] border-white/15 text-[#F5F6F8]'
                  : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200'
              }`}
            >
              {settingsForm.enabled ? 'إيقاف المساعد مؤقتاً' : 'تفعيل المساعد'}
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadAll()}
            className="p-2.5 rounded-2xl bg-[#14161F] hover:bg-[#1B1E2A] border border-white/10 text-[#D4D7DE] cursor-pointer"
            title="تحديث البيانات"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveSettings()}
            className="px-4 py-2 rounded-2xl bg-[#C9A24B] hover:brightness-110 text-[#050506] font-black text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-red-500/12 border border-red-500/35 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'overview', label: 'نظرة عامة والتكلفة', icon: Activity },
          { id: 'providers', label: 'المزودات والميزانية والحصص', icon: Server },
          { id: 'personality', label: 'الشخصية والتعليمات', icon: Sparkles },
          { id: 'knowledge', label: 'المصادر المعرفية', icon: BookOpen },
          { id: 'suggestions', label: 'الأسئلة المقترحة والشائعة', icon: HelpCircle },
          { id: 'security', label: 'الأمان وجودة الردود', icon: ShieldAlert },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as AdminTab)}
              className={`px-3.5 py-2 rounded-2xl text-xs font-bold flex items-center gap-2 border cursor-pointer transition-all ${
                active
                  ? 'bg-[#C9A24B]/18 border-[#C9A24B]/55 text-[#F5F6F8]'
                  : 'bg-[#0D0E14] border-white/10 text-[#9BA1AE] hover:text-[#F5F6F8]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-[#DFBE6F]" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & COST */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-2xl bg-[#0D0E14] border border-white/10">
              <div className="text-[11px] text-[#8A8F99] flex items-center justify-between">
                <span>الأعضاء والمحادثات</span>
                <Users className="w-4 h-4 text-[#C9A24B]" />
              </div>
              <div className="text-xl font-black text-[#F5F6F8] mt-1 font-mono">
                {kpis.uniqueUsers || 0} عضو / {kpis.totalConversations || 0} محادثة
              </div>
              <div className="text-[10.5px] text-[#9BA1AE] mt-1">
                نشط اليوم: {kpis.activeUsersToday || 0} عضو
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#0D0E14] border border-white/10">
              <div className="text-[11px] text-[#8A8F99] flex items-center justify-between">
                <span>إجمالي الرسائل والكاش</span>
                <MessageSquare className="w-4 h-4 text-[#C9A24B]" />
              </div>
              <div className="text-xl font-black text-[#F5F6F8] mt-1 font-mono">
                {kpis.totalMessages || 0}
              </div>
              <div className="text-[10.5px] text-emerald-300 mt-1">
                اليوم: {kpis.todayMessages || 0} • ردود من الكاش: {kpis.cachedHits || 0}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#0D0E14] border border-white/10">
              <div className="text-[11px] text-[#8A8F99] flex items-center justify-between">
                <span>التوكنز والتكلفة التشغيلية</span>
                <DollarSign className="w-4 h-4 text-[#C9A24B]" />
              </div>
              <div className="text-xl font-black text-[#DFBE6F] mt-1 font-mono">
                ${Number(kpis.totalCostUsd || 0).toFixed(4)}
              </div>
              <div className="text-[10.5px] text-[#9BA1AE] mt-1 font-mono">
                In: {kpis.totalInputTokens || 0} • Out: {kpis.totalOutputTokens || 0}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#0D0E14] border border-white/10">
              <div className="text-[11px] text-[#8A8F99] flex items-center justify-between">
                <span>تقييم الجودة والأخطاء</span>
                <ThumbsUp className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-xl font-black text-[#F5F6F8] mt-1 font-mono">
                +{kpis.positiveFeedback || 0} / -{kpis.negativeFeedback || 0}
              </div>
              <div className="text-[10.5px] text-[#9BA1AE] mt-1">
                فشل: {kpis.failedMessages || 0} • متوقف: {kpis.cancelledMessages || 0}
              </div>
            </div>
          </div>

          {/* Hard Budget Guardrails & Provider Health */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-5 rounded-3xl bg-[#0D0E14] border border-white/10 space-y-3">
              <h3 className="text-xs font-black text-[#F5F6F8]">
                مراقبة سقف ميزانية المزود الخارجي الاحتياطي (Hard Spending Caps)
              </h3>
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[#9BA1AE]">الإنفاق اليومي ({budget.todayDateUtc})</span>
                  <span className="font-mono font-bold text-[#F5F6F8]">
                    ${Number(budget.todaySpendUsd || 0).toFixed(4)} / $
                    {Number(budget.dailyLimitUsd || 0).toFixed(2)} ({dailyPct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#171923] overflow-hidden">
                  <div
                    className={`h-full ${dailyPct >= 90 ? 'bg-red-500' : 'bg-[#C9A24B]'}`}
                    style={{ width: `${dailyPct}%` }}
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#9BA1AE]">الإنفاق الشهري ({budget.monthUtc})</span>
                  <span className="font-mono font-bold text-[#F5F6F8]">
                    ${Number(budget.monthSpendUsd || 0).toFixed(4)} / $
                    {Number(budget.monthlyLimitUsd || 0).toFixed(2)} ({monthlyPct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#171923] overflow-hidden">
                  <div
                    className={`h-full ${monthlyPct >= 90 ? 'bg-red-500' : 'bg-emerald-400'}`}
                    style={{ width: `${monthlyPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-[#0D0E14] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black text-[#F5F6F8]">حالة المزودات الحية</h3>
                <button
                  type="button"
                  disabled={probing}
                  onClick={() => void handleProbeProviders()}
                  className="px-3 py-1 rounded-xl bg-[#161822] hover:bg-[#1E2130] border border-white/10 text-[11px] font-bold text-[#DFBE6F] cursor-pointer"
                >
                  {probing ? 'جارٍ الفحص...' : 'فحص الاتصال الآن'}
                </button>
              </div>
              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-2xl bg-[#13151F] border border-white/8 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-[#F5F6F8]">
                      المزود الأساسي (Open-Source Private)
                    </div>
                    <div className="text-[10.5px] text-[#9BA1AE] font-mono">
                      {settingsForm?.primaryProvider?.modelId} • {health?.primary?.detail}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      health?.primary?.reachable
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {health?.primary?.reachable ? 'متصل' : 'أوفلاين (توجيه تلقائي)'}
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-[#13151F] border border-white/8 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-[#F5F6F8]">المزود الاحتياطي والمُركّب الكمي</div>
                    <div className="text-[10.5px] text-[#9BA1AE]">
                      {health?.fallback?.detail}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C9A24B]/15 text-[#DFBE6F]">
                    جاهز
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Provider Usage Breakdown Table */}
          <div className="p-5 rounded-3xl bg-[#0D0E14] border border-white/10 space-y-3 overflow-x-auto">
            <h3 className="text-xs font-black text-[#F5F6F8]">
              سجل أداء وتكلفة المزودات (ai_provider_usage)
            </h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[#8A8F99] border-b border-white/10 text-right">
                  <th className="pb-2">الدور</th>
                  <th className="pb-2">المزود / النموذج</th>
                  <th className="pb-2">الطلبات (نجاح/فشل)</th>
                  <th className="pb-2">متوسط الاستجابة</th>
                  <th className="pb-2">التوكنز</th>
                  <th className="pb-2">التكلفة المقدرة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {(overviewData?.providerUsage || []).map((row: any, i: number) => (
                  <tr key={i} className="text-[#E5E7EC]">
                    <td className="py-2.5 font-bold">{row.providerRole}</td>
                    <td className="py-2.5 font-mono text-[11px]">
                      {row.providerId} / {row.modelId}
                    </td>
                    <td className="py-2.5 font-mono">
                      {row.requestCount} ({row.successCount}✓ / {row.failureCount}✗)
                    </td>
                    <td className="py-2.5 font-mono">{row.avgLatencyMs} ms</td>
                    <td className="py-2.5 font-mono">
                      {Number(row.inputTokens || 0) + Number(row.outputTokens || 0)}
                    </td>
                    <td className="py-2.5 font-mono text-[#DFBE6F]">
                      ${Number(row.estimatedCostUsd || 0).toFixed(5)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: PROVIDERS, BUDGETS & USER QUOTAS */}
      {activeTab === 'providers' && settingsForm && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Primary OSS Config */}
          <div className="p-5 rounded-3xl bg-[#0D0E14] border border-white/10 space-y-3">
            <h3 className="text-xs font-black text-[#DFBE6F]">
              1. النموذج الأساسي المفتوح المصدر (شبكة خاصة / محلية فقط)
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[#9BA1AE]">نوع البروتوكول</span>
                <select
                  value={settingsForm.primaryProvider.kind}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      primaryProvider: { ...settingsForm.primaryProvider, kind: e.target.value },
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8]"
                >
                  <option value="ollama">Ollama Native (/api/chat)</option>
                  <option value="openai_compatible_oss">vLLM / llama.cpp (/v1/chat/completions)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[#9BA1AE]">معرّف النموذج (Model ID)</span>
                <input
                  type="text"
                  value={settingsForm.primaryProvider.modelId}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      primaryProvider: { ...settingsForm.primaryProvider, modelId: e.target.value },
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8] font-mono"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-[#9BA1AE]">
                رابط نقطة الاستدلال الخاصة (يُرفض أي رابط إنترنت عام تلقائياً)
              </span>
              <input
                type="text"
                dir="ltr"
                value={settingsForm.primaryProvider.endpointUrl}
                onChange={(e) =>
                  setSettingsForm({
                    ...settingsForm,
                    primaryProvider: {
                      ...settingsForm.primaryProvider,
                      endpointUrl: e.target.value,
                    },
                  })
                }
                className="w-full p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8] font-mono text-left"
              />
            </label>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[#9BA1AE]">مهلة الطلب (ms)</span>
                <input
                  type="number"
                  value={settingsForm.primaryProvider.timeoutMs}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      primaryProvider: {
                        ...settingsForm.primaryProvider,
                        timeoutMs: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#9BA1AE]">تكلفة البنية لكل 1K توكن ($)</span>
                <input
                  type="number"
                  step="0.00001"
                  value={settingsForm.primaryProvider.estimatedCostPer1kTokensUsd}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      primaryProvider: {
                        ...settingsForm.primaryProvider,
                        estimatedCostPer1kTokensUsd: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8] font-mono"
                />
              </label>
            </div>
          </div>

          {/* Fallback & Write-Only Secret Vault */}
          <div className="p-5 rounded-3xl bg-[#0D0E14] border border-white/10 space-y-3">
            <h3 className="text-xs font-black text-[#DFBE6F]">
              2. المزود الخارجي الاحتياطي ومخزن المفاتيح المشفر (Write-Only)
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[#9BA1AE]">مزود الطوارئ</span>
                <select
                  value={settingsForm.fallbackProvider.kind}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      fallbackProvider: { ...settingsForm.fallbackProvider, kind: e.target.value },
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8]"
                >
                  <option value="gemini_external">Google Gemini API</option>
                  <option value="openai_external">OpenAI-Compatible HTTPS API</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[#9BA1AE]">معرّف النموذج الاحتياطي</span>
                <input
                  type="text"
                  value={settingsForm.fallbackProvider.modelId}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      fallbackProvider: {
                        ...settingsForm.fallbackProvider,
                        modelId: e.target.value,
                      },
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8] font-mono"
                />
              </label>
            </div>

            <div className="p-3 rounded-2xl bg-[#12141E] border border-white/8 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-bold text-[#F5F6F8]">
                  <Lock className="w-3.5 h-3.5 text-[#C9A24B]" />
                  <span>مفتاح API الاحتياطي (مخزن مشفر Write-Only خارج قاعدة البيانات)</span>
                </span>
                <span className="text-[10px] font-mono text-emerald-300">
                  {secretSummary.hasFallbackSecret
                    ? `محفوظ (${secretSummary.fallbackSecretSource})`
                    : 'غير مضبوط'}
                </span>
              </div>
              <input
                type="password"
                dir="ltr"
                autoComplete="new-password"
                value={fallbackApiKeyInput}
                onChange={(e) => setFallbackApiKeyInput(e.target.value)}
                placeholder="أدخل مفتاحاً جديداً للتحديث فقط (لا يُعرض المفتاح المحفوظ أبداً)"
                className="w-full p-2 rounded-xl bg-[#090A0E] border border-white/12 text-[#F5F6F8] font-mono text-left"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[#9BA1AE]">الحد الأقصى للإنفاق اليومي ($)</span>
                <input
                  type="number"
                  step="0.25"
                  value={settingsForm.fallbackProvider.dailyBudgetLimitUsd}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      fallbackProvider: {
                        ...settingsForm.fallbackProvider,
                        dailyBudgetLimitUsd: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#9BA1AE]">الحد الأقصى للإنفاق الشهري ($)</span>
                <input
                  type="number"
                  step="1"
                  value={settingsForm.fallbackProvider.monthlyBudgetLimitUsd}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      fallbackProvider: {
                        ...settingsForm.fallbackProvider,
                        monthlyBudgetLimitUsd: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8] font-mono"
                />
              </label>
            </div>
          </div>

          {/* Quotas & Caching */}
          <div className="lg:col-span-2 p-5 rounded-3xl bg-[#0D0E14] border border-white/10 space-y-3">
            <h3 className="text-xs font-black text-[#DFBE6F]">
              3. حصص الاستخدام المجاني للأعضاء وضوابط الكاش الآمن
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[#9BA1AE]">الرسائل المجانية يومياً/عضو</span>
                <input
                  type="number"
                  value={settingsForm.dailyMessagesPerUser}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      dailyMessagesPerUser: Number(e.target.value),
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#9BA1AE]">أقصى طلبات متزامنة/عضو</span>
                <input
                  type="number"
                  value={settingsForm.maxConcurrentRequestsPerUser}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      maxConcurrentRequestsPerUser: Number(e.target.value),
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#9BA1AE]">أقصى طول للسؤال (حرف)</span>
                <input
                  type="number"
                  value={settingsForm.maxPromptChars}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      maxPromptChars: Number(e.target.value),
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#9BA1AE]">أقصى توكنز للإجابة</span>
                <input
                  type="number"
                  value={settingsForm.maxOutputTokens}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      maxOutputTokens: Number(e.target.value),
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8] font-mono"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PERSONALITY & PROMPTS */}
      {activeTab === 'personality' && settingsForm && (
        <div className="p-5 rounded-3xl bg-[#0D0E14] border border-white/10 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[#9BA1AE]">اسم المساعد (عربي)</span>
              <input
                type="text"
                value={settingsForm.personality.assistantNameAr}
                onChange={(e) =>
                  setSettingsForm({
                    ...settingsForm,
                    personality: { ...settingsForm.personality, assistantNameAr: e.target.value },
                  })
                }
                className="w-full p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#9BA1AE]">Assistant Name (English)</span>
              <input
                type="text"
                dir="ltr"
                value={settingsForm.personality.assistantNameEn}
                onChange={(e) =>
                  setSettingsForm({
                    ...settingsForm,
                    personality: { ...settingsForm.personality, assistantNameEn: e.target.value },
                  })
                }
                className="w-full p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8] text-left"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[#9BA1AE]">توجيهات إضافية لشخصية المحلل (عربي)</span>
            <textarea
              rows={3}
              value={settingsForm.personality.systemPromptAddonAr}
              onChange={(e) =>
                setSettingsForm({
                  ...settingsForm,
                  personality: {
                    ...settingsForm.personality,
                    systemPromptAddonAr: e.target.value,
                  },
                })
              }
              className="w-full p-3 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8]"
            />
          </label>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsForm.personality.supportEgyptianDialect}
                onChange={(e) =>
                  setSettingsForm({
                    ...settingsForm,
                    personality: {
                      ...settingsForm.personality,
                      supportEgyptianDialect: e.target.checked,
                    },
                  })
                }
              />
              <span>دعم اللهجة المصرية المهنية تلقائياً (ar-EG)</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsForm.personality.enforceRiskDisclosure}
                onChange={(e) =>
                  setSettingsForm({
                    ...settingsForm,
                    personality: {
                      ...settingsForm.personality,
                      enforceRiskDisclosure: e.target.checked,
                    },
                  })
                }
              />
              <span>إلزام تنبيه المخاطر وعدم ضمان الأرباح في الإجابات المالية</span>
            </label>
          </div>
        </div>
      )}

      {/* TAB 4: KNOWLEDGE SOURCES */}
      {activeTab === 'knowledge' && (
        <div className="space-y-4">
          <div className="p-5 rounded-3xl bg-[#0D0E14] border border-white/10 space-y-3 text-xs">
            <h3 className="font-black text-[#DFBE6F]">إضافة مرجع معرفي موثق (ai_knowledge_sources)</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="العنوان بالعربية"
                value={newKnowledge.titleAr}
                onChange={(e) => setNewKnowledge({ ...newKnowledge, titleAr: e.target.value })}
                className="p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8]"
              />
              <input
                type="text"
                placeholder="التصنيف (gold / macro / education)"
                value={newKnowledge.category}
                onChange={(e) => setNewKnowledge({ ...newKnowledge, category: e.target.value })}
                className="p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8]"
              />
              <input
                type="text"
                dir="ltr"
                placeholder="الرابط المرجعي Canonical URL"
                value={newKnowledge.canonicalUrl}
                onChange={(e) =>
                  setNewKnowledge({ ...newKnowledge, canonicalUrl: e.target.value })
                }
                className="p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8] text-left"
              />
            </div>
            <textarea
              rows={2}
              placeholder="المحتوى المرجعي الموثق بالعربية..."
              value={newKnowledge.contentAr}
              onChange={(e) => setNewKnowledge({ ...newKnowledge, contentAr: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8]"
            />
            <button
              type="button"
              onClick={() => void handleAddKnowledge()}
              className="px-4 py-2 rounded-xl bg-[#C9A24B] text-[#050506] font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة المصدر</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {knowledgeList.map((ks) => (
              <div
                key={ks.id}
                className="p-4 rounded-2xl bg-[#0D0E14] border border-white/10 flex items-start justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-[#F5F6F8]">{ks.titleAr}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#161822] text-[10px] text-[#DFBE6F]">
                      {ks.category}
                    </span>
                  </div>
                  <p className="text-[#AEB4C0] leading-relaxed">{ks.contentAr}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleToggleKnowledge(ks)}
                    className={`px-2.5 py-1 rounded-xl text-[10.5px] font-bold cursor-pointer ${
                      ks.isEnabled
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-white/8 text-[#8A8F99]'
                    }`}
                  >
                    {ks.isEnabled ? 'مفعل' : 'معطل'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteKnowledge(ks.id)}
                    className="p-1.5 rounded-xl text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: SUGGESTIONS & REAL POPULAR AGGREGATES */}
      {activeTab === 'suggestions' && (
        <div className="space-y-5">
          <div className="p-5 rounded-3xl bg-[#0D0E14] border border-white/10 space-y-3 text-xs">
            <h3 className="font-black text-[#DFBE6F]">إضافة سؤال مقترح معتمد</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="السؤال بالعربية الفصحى"
                value={newSuggestion.questionAr}
                onChange={(e) =>
                  setNewSuggestion({ ...newSuggestion, questionAr: e.target.value })
                }
                className="p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8]"
              />
              <input
                type="text"
                placeholder="الصياغة باللهجة المصرية (اختياري)"
                value={newSuggestion.questionEg}
                onChange={(e) =>
                  setNewSuggestion({ ...newSuggestion, questionEg: e.target.value })
                }
                className="p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8]"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select
                value={newSuggestion.category}
                onChange={(e) =>
                  setNewSuggestion({
                    ...newSuggestion,
                    category: e.target.value as SuggestionCategory,
                  })
                }
                className="p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8]"
              >
                <option value="today_market">أسئلة اليوم (today_market)</option>
                <option value="contextual">حسب الصفحة (contextual)</option>
                <option value="beginner">للمبتدئين (beginner)</option>
                <option value="advanced">تحليل متقدم (advanced)</option>
                <option value="popular">مثبت في الشائعة (popular)</option>
              </select>
              <input
                type="text"
                dir="ltr"
                placeholder="مسار الصفحة مثلاً /gold-prices/egypt"
                value={newSuggestion.contextRoute}
                onChange={(e) =>
                  setNewSuggestion({ ...newSuggestion, contextRoute: e.target.value })
                }
                className="p-2.5 rounded-xl bg-[#141620] border border-white/12 text-[#F5F6F8] text-left"
              />
              <button
                type="button"
                onClick={() => void handleAddSuggestion()}
                className="px-4 py-2 rounded-xl bg-[#C9A24B] text-[#050506] font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة وتفعيل</span>
              </button>
            </div>
          </div>

          {/* Real User Popular Aggregates */}
          <div className="p-5 rounded-3xl bg-[#0D0E14] border border-white/10 space-y-3">
            <h3 className="text-xs font-black text-[#F5F6F8]">
              الأسئلة الفعلية الأكثر تكراراً من الأعضاء (بدون بيانات شخصية • لا تُزيف الشعبية أبداً)
            </h3>
            {popularAggregates.length === 0 ? (
              <p className="text-xs text-[#8A8F99]">
                لم تتراكم أسئلة مكررة من الأعضاء بعد — يظهر تبويب "الأكثر شيوعاً" تلقائياً فور تكرار الأسئلة الحقيقية.
              </p>
            ) : (
              <div className="space-y-2">
                {popularAggregates.map((agg) => (
                  <div
                    key={agg.normalizedKey}
                    className="p-3 rounded-2xl bg-[#13151F] border border-white/8 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#F5F6F8]">{agg.sampleQuestionAr}</p>
                      <p className="text-[10.5px] text-[#8A8F99] font-mono">
                        مستخدمون فريدون: {agg.uniqueUsersCount} • إجمالي المرات: {agg.totalAsks} •
                        تقييم: +{agg.positiveFeedbackCount}/-{agg.negativeFeedbackCount} • الحالة:{' '}
                        {agg.curatedStatus}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void handleCurateAggregate(agg.normalizedKey, 'approved')
                        }
                        className="px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-300 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>اعتماد</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCurateAggregate(agg.normalizedKey, 'hidden')}
                        className="px-2.5 py-1 rounded-xl bg-red-500/15 text-red-300 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <EyeOff className="w-3 h-3" />
                        <span>إخفاء</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Curated Questions List */}
          <div className="p-5 rounded-3xl bg-[#0D0E14] border border-white/10 space-y-2.5">
            <h3 className="text-xs font-black text-[#F5F6F8]">قائمة الأسئلة المقترحة المعتمدة</h3>
            {curatedSuggestions.map((sq) => (
              <div
                key={sq.id}
                className="p-3 rounded-2xl bg-[#13151F] border border-white/8 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    {Boolean(sq.isPinned) && <Pin className="w-3 h-3 text-[#C9A24B]" />}
                    <span className="font-bold text-[#F5F6F8]">{sq.questionAr}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#090A0E] text-[10px] text-[#DFBE6F]">
                      {sq.category}
                    </span>
                  </div>
                  {sq.contextRoute && (
                    <span className="text-[10px] font-mono text-[#8A8F99]">
                      Route: {sq.contextRoute}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteSuggestion(sq.id)}
                  className="p-1.5 rounded-xl text-red-400 hover:bg-red-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: SECURITY & FEEDBACK LOGS */}
      {activeTab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-5 rounded-3xl bg-[#0D0E14] border border-white/10 space-y-3">
            <h3 className="text-xs font-black text-[#F5F6F8]">
              سجل أحداث الأمان والحماية (Prompt Injection / IDOR / Rate Limits)
            </h3>
            {(overviewData?.recentSecurityEvents || []).length === 0 ? (
              <div className="py-8 text-center text-xs text-emerald-300 flex flex-col items-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                <span>لا توجد محاولات اختراق أو تجاوز صلاحيات مسجلة.</span>
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {(overviewData?.recentSecurityEvents || []).map((ev: any) => (
                  <div
                    key={ev.id}
                    className="p-3 rounded-2xl bg-[#13151F] border border-white/8 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-amber-300">{ev.eventType}</span>
                      <span className="text-[10px] text-[#8A8F99] font-mono">{ev.createdAt}</span>
                    </div>
                    <p className="text-[11px] text-[#D4D7DE]">{ev.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-5 rounded-3xl bg-[#0D0E14] border border-white/10 space-y-3">
            <h3 className="text-xs font-black text-[#F5F6F8]">آخر تقييمات جودة الردود من الأعضاء</h3>
            {(overviewData?.recentFeedbackItems || []).length === 0 ? (
              <p className="py-8 text-center text-xs text-[#8A8F99]">لا توجد تقييمات بعد.</p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {(overviewData?.recentFeedbackItems || []).map((fb: any) => (
                  <div
                    key={fb.id}
                    className="p-3 rounded-2xl bg-[#13151F] border border-white/8 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-bold flex items-center gap-1 ${
                          fb.rating === 1 ? 'text-emerald-300' : 'text-red-300'
                        }`}
                      >
                        {fb.rating === 1 ? (
                          <ThumbsUp className="w-3 h-3" />
                        ) : (
                          <ThumbsDown className="w-3 h-3" />
                        )}
                        <span>{fb.rating === 1 ? 'مفيد (+1)' : 'غير مفيد (-1)'}</span>
                      </span>
                      <span className="text-[10px] font-mono text-[#8A8F99]">
                        {fb.providerUsed}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#AEB4C0] line-clamp-2">{fb.messagePreview}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AiExpertAdminView;
