import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Coins,
  Cpu,
  FileText,
  Lock,
  Newspaper,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { EDITORIAL_FORMATS_META, MASTER_UI, masterApiFetch } from './masterApiClient';

interface MasterNewsroomAndGoldViewProps {
  initialTab?: 'newsroom' | 'gold' | 'scheduler' | 'local-ai';
  onSuccessToast?: (msg: string) => void;
}

const NEWSROOM_11_FORMATS = EDITORIAL_FORMATS_META.filter(
  (f) => f.id !== 'academy_lesson' && f.id !== 'landing_page'
);

const TASK_LABELS_AR: Record<string, string> = {
  news_discovery: 'رصد الأخبار (News Discovery)',
  arabic_writing: 'الصياغة العربية (Arabic Writing)',
  english_writing: 'الصياغة الإنجليزية (English Writing)',
  editing: 'التحرير والمراجعة (Editing)',
  seo_metadata: 'بيانات السيو (SEO Metadata)',
  duplicate_detection: 'كشف التكرار (Deduplication)',
  translation: 'الترجمة المسودة (Translation)',
  summarization: 'التلخيص التحليلي (Summarization)',
};

export const MasterNewsroomAndGoldView: React.FC<MasterNewsroomAndGoldViewProps> = ({
  initialTab = 'newsroom',
  onSuccessToast,
}) => {
  const [activeTab, setActiveTab] = useState<'newsroom' | 'gold' | 'scheduler' | 'local-ai'>(
    initialTab
  );

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // =========================================================================
  // 1. AUTOMATED NEWSROOM STATE
  // =========================================================================
  const [sources, setSources] = useState<any[]>([]);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [candStatusFilter, setCandStatusFilter] = useState<string>('all');
  const [scanResult, setScanResult] = useState<any>(null);
  const [scanning, setScanning] = useState<boolean>(false);
  const [sourceModalOpen, setSourceModalOpen] = useState<boolean>(false);
  const [sourceForm, setSourceForm] = useState<any>({
    name: '',
    website: '',
    endpoint: '',
    sourceKind: 'rss',
    language: 'en',
    region: 'global',
    categoriesText: 'global-spot-metals',
    pollingMinutes: 30,
    usageRestriction: 'Public open metadata & links only — synthesize original prose.',
    enabled: true,
  });
  const [composeModalCand, setComposeModalCand] = useState<any>(null);
  const [composeFormat, setComposeFormat] = useState<string>('daily_market_news');
  const [composeLang, setComposeLang] = useState<'ar' | 'en'>('ar');
  const [composePublishIfVerified, setComposePublishIfVerified] = useState<boolean>(false);
  const [composeResult, setComposeResult] = useState<any>(null);
  const [composing, setComposing] = useState<boolean>(false);

  // =========================================================================
  // 2. GOLD PUBLISHER STATE
  // =========================================================================
  const [goldConfig, setGoldConfig] = useState<any>(null);
  const [goldBusy, setGoldBusy] = useState<boolean>(false);
  const [goldGenStatus, setGoldGenStatus] = useState<'published' | 'draft'>('published');
  const [goldGenDate, setGoldGenDate] = useState<string>('');
  const [goldGenResult, setGoldGenResult] = useState<any>(null);

  // =========================================================================
  // 3. EDITORIAL SCHEDULER STATE
  // =========================================================================
  const [jobs, setJobs] = useState<any[]>([]);
  const [jobHistory, setJobHistory] = useState<any[]>([]);
  const [schedulerBusy, setSchedulerBusy] = useState<boolean>(false);
  const [newJobOpen, setNewJobOpen] = useState<boolean>(false);
  const [newJobForm, setNewJobForm] = useState<any>({
    nameAr: '',
    nameEn: '',
    jobType: 'gold_daily',
    cadence: 'daily',
    timeCairo: '00:05',
    intervalMinutes: 60,
    maxRetries: 3,
  });

  // =========================================================================
  // 4. LOCAL AI STATE
  // =========================================================================
  const [localAiStatus, setLocalAiStatus] = useState<any>(null);
  const [ollamaInput, setOllamaInput] = useState<string>('http://127.0.0.1:11434');
  const [llamaCppInput, setLlamaCppInput] = useState<string>('http://127.0.0.1:8080');
  const [testTask, setTestTask] = useState<string>('arabic_writing');
  const [testPrompt, setTestPrompt] = useState<string>(
    'XAU/USD trades near $2,745/oz ahead of Federal Reserve policy guidance.'
  );
  const [testOutput, setTestOutput] = useState<any>(null);
  const [aiBusy, setAiBusy] = useState<boolean>(false);

  // Loaders
  const loadNewsroom = useCallback(async () => {
    setErrorMsg(null);
    try {
      const qs = candStatusFilter !== 'all' ? `?status=${encodeURIComponent(candStatusFilter)}` : '';
      const [srcRes, candRes] = await Promise.all([
        masterApiFetch<{ sources: any[] }>('/newsroom/sources'),
        masterApiFetch<{ candidates: any[] }>(`/newsroom/candidates${qs}`),
      ]);
      setSources(srcRes.sources || []);
      setCandidates(candRes.candidates || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل بيانات غرفة الأخبار.');
    }
  }, [candStatusFilter]);

  const loadGoldPublisher = useCallback(async () => {
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<{ config: any }>('/gold-publisher/config');
      setGoldConfig(res.config);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل إعدادات نشر الذهب.');
    }
  }, []);

  const loadScheduler = useCallback(async () => {
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<{ jobs: any[]; history: any[] }>('/scheduler/jobs');
      setJobs(res.jobs || []);
      setJobHistory(res.history || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل المجدول التحريري.');
    }
  }, []);

  const loadLocalAi = useCallback(async () => {
    setErrorMsg(null);
    try {
      const res = await masterApiFetch('/local-ai/status');
      setLocalAiStatus(res);
      if (res.config?.runtimePreferences) {
        setOllamaInput(res.config.runtimePreferences.ollamaEndpoint || 'http://127.0.0.1:11434');
        setLlamaCppInput(res.config.runtimePreferences.llamaCppEndpoint || 'http://127.0.0.1:8080');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل حالة الذكاء المحلي.');
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'newsroom') void loadNewsroom();
    if (activeTab === 'gold') void loadGoldPublisher();
    if (activeTab === 'scheduler') void loadScheduler();
    if (activeTab === 'local-ai') void loadLocalAi();
  }, [activeTab, loadNewsroom, loadGoldPublisher, loadScheduler, loadLocalAi]);

  // Newsroom Actions
  const handleSaveSource = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await masterApiFetch('/newsroom/sources', {
        method: 'POST',
        body: {
          ...sourceForm,
          categories: String(sourceForm.categoriesText || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        },
      });
      setSourceModalOpen(false);
      onSuccessToast?.('تم حفظ المصدر الإخباري');
      await loadNewsroom();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ المصدر.');
    }
  };

  const handleToggleSource = async (src: any) => {
    try {
      await masterApiFetch(`/newsroom/sources/${src.id}/toggle`, {
        method: 'PATCH',
        body: { enabled: !src.enabled },
      });
      await loadNewsroom();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تبديل حالة المصدر.');
    }
  };

  const handleDeleteSource = async (id: string) => {
    try {
      await masterApiFetch(`/newsroom/sources/${id}`, { method: 'DELETE' });
      onSuccessToast?.('تم حذف المصدر');
      await loadNewsroom();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حذف المصدر.');
    }
  };

  const handleRunScan = async (dryRun: boolean) => {
    setScanning(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch('/newsroom/scan', {
        method: 'POST',
        body: { dryRun },
      });
      setScanResult(res);
      onSuccessToast?.(dryRun ? 'اكتمل المسح التجريبي (Dry Run)' : 'اكتمل مسح المصادر الحي');
      await loadNewsroom();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تشغيل المسح الإخباري.');
    } finally {
      setScanning(false);
    }
  };

  const handleUpdateCandidateStatus = async (id: string, verificationStatus: string) => {
    try {
      await masterApiFetch(`/newsroom/candidates/${id}/status`, {
        method: 'PATCH',
        body: { verificationStatus },
      });
      onSuccessToast?.('تم تحديث حالة المرشح');
      await loadNewsroom();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحديث حالة المرشح.');
    }
  };

  const handleComposeCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeModalCand) return;
    setComposing(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch(
        `/newsroom/candidates/${composeModalCand.id}/compose`,
        {
          method: 'POST',
          body: {
            format: composeFormat,
            language: composeLang,
            publishIfVerified: composePublishIfVerified,
          },
        }
      );
      setComposeResult(res);
      onSuccessToast?.('تمت صياغة المسودة وتقييمها عبر بوابة الجودة ذات الـ 11 معياراً');
      await loadNewsroom();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر صياغة المسودة.');
    } finally {
      setComposing(false);
    }
  };

  // Gold Publisher Actions
  const handleSaveGoldConfig = async () => {
    if (!goldConfig) return;
    setGoldBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<{ config: any }>('/gold-publisher/config', {
        method: 'PUT',
        body: goldConfig,
      });
      setGoldConfig(res.config);
      onSuccessToast?.('تم حفظ إعدادات محرك نشر أسعار الذهب');
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ إعدادات نشر الذهب.');
    } finally {
      setGoldBusy(false);
    }
  };

  const handleGenerateGoldReports = async () => {
    setGoldBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch('/gold-publisher/generate', {
        method: 'POST',
        body: {
          publishStatus: goldGenStatus,
          ...(goldGenDate.trim() ? { dateKeyCairo: goldGenDate.trim() } : {}),
        },
      });
      setGoldGenResult(res);
      onSuccessToast?.('تم تنفيذ دورة توليد تقارير الذهب بنجاح');
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر توليد تقارير الذهب.');
    } finally {
      setGoldBusy(false);
    }
  };

  // Scheduler Actions
  const handleTogglePauseJob = async (job: any) => {
    try {
      await masterApiFetch(`/scheduler/jobs/${job.id}/pause`, {
        method: 'PATCH',
        body: { paused: !job.paused },
      });
      onSuccessToast?.(!job.paused ? 'تم إيقاف المهمة مؤقتاً' : 'تم استئناف المهمة');
      await loadScheduler();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تغيير حالة المهمة.');
    }
  };

  const handleRunJobNow = async (jobId: string) => {
    setSchedulerBusy(true);
    setErrorMsg(null);
    try {
      await masterApiFetch(`/scheduler/jobs/${jobId}/run`, {
        method: 'POST',
        body: {},
      });
      onSuccessToast?.('تم تشغيل المهمة المجدولة فوراً');
      await loadScheduler();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تشغيل المهمة.');
    } finally {
      setSchedulerBusy(false);
    }
  };

  const handleRecoverScheduler = async () => {
    setSchedulerBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<{ recoveredCount: number }>('/scheduler/recover', {
        method: 'POST',
        body: {},
      });
      onSuccessToast?.(`اكتمل فحص الاستعادة التلقائية (${res.recoveredCount} مهام مستحقة)`);
      await loadScheduler();
    } catch (err: any) {
      setErrorMsg(err?.message || 'فشل فحص الاستعادة.');
    } finally {
      setSchedulerBusy(false);
    }
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await masterApiFetch('/scheduler/jobs', {
        method: 'POST',
        body: newJobForm,
      });
      setNewJobOpen(false);
      onSuccessToast?.('تم حفظ المهمة المجدولة');
      await loadScheduler();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ المهمة.');
    }
  };

  // Local AI Actions
  const handleSaveRuntime = async () => {
    setAiBusy(true);
    setErrorMsg(null);
    try {
      await masterApiFetch('/local-ai/runtime', {
        method: 'PUT',
        body: {
          ollamaEndpoint: ollamaInput,
          llamaCppEndpoint: llamaCppInput,
          allowPaidApis: false,
        },
      });
      onSuccessToast?.('تم حفظ إعدادات محركات الذكاء المحلية');
      await loadLocalAi();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ إعدادات المحرك المحلي.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleAssignModel = async (task: string, modelId: string) => {
    setAiBusy(true);
    setErrorMsg(null);
    try {
      await masterApiFetch('/local-ai/assign', {
        method: 'PUT',
        body: { task, modelId },
      });
      onSuccessToast?.(`تم تعيين النموذج (${modelId}) لمهمة ${task}`);
      await loadLocalAi();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تعيين النموذج.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleRunLocalTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch('/local-ai/run', {
        method: 'POST',
        body: { task: testTask, promptInput: testPrompt },
      });
      setTestOutput(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تشغيل الاختبار المحلي.');
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="space-y-5 text-right dir-rtl">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-[#F5F6F8]">
            غرفة الأخبار الآلية، نشر الذهب، الجدولة والذكاء المحلي
          </h1>
          <p className="text-xs text-[#B0B5BF] mt-0.5">
            إدارة مصادر الرصد، التحقق ذو الـ 10 خطوات، بوابة الجودة، تقارير الذهب اليومية بتوقيت القاهرة، ومحركات النصوص المحلية.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'newsroom', label: 'غرفة الأخبار (#8)', icon: Newspaper },
            { id: 'gold', label: 'نشر الذهب (#9)', icon: Coins },
            { id: 'scheduler', label: 'المجدول (#11)', icon: CalendarClock },
            { id: 'local-ai', label: 'الذكاء المحلي (#12)', icon: Cpu },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as any)}
                className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  activeTab === t.id ? MASTER_UI.pillActive : MASTER_UI.pillInactive
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-[#111115] border border-white/20 text-xs font-bold text-[#F5F6F8] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: AUTOMATED NEWSROOM */}
      {/* ===================================================================== */}
      {activeTab === 'newsroom' && (
        <div className="space-y-5 text-xs">
          {/* Scan Toolbar */}
          <div className={`${MASTER_UI.cardGoldBorder} p-4 flex flex-wrap items-center justify-between gap-3`}>
            <div>
              <div className="font-black text-sm text-[#F5F6F8]">محرك الرصد والتحقق الإخباري (10 خطوات)</div>
              <div className="text-[#B0B5BF] mt-0.5">
                رصد GDELT و RSS والبنوك المركزية، مطابقة الأرقام بين المصادر، ومنع التكرار قبل الصياغة.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={scanning}
                onClick={() => void handleRunScan(true)}
                className={MASTER_UI.btnSecondary}
              >
                <Activity className="w-3.5 h-3.5" />
                <span>مسح تجريبي (Dry Run)</span>
              </button>
              <button
                type="button"
                disabled={scanning}
                onClick={() => void handleRunScan(false)}
                className={MASTER_UI.btnGold}
              >
                <Radio className={`w-3.5 h-3.5 ${scanning ? 'animate-pulse' : ''}`} />
                <span>{scanning ? 'جارٍ الرصد...' : 'تشغيل الرصد الحي (Live Scan)'}</span>
              </button>
            </div>
          </div>

          {scanResult && (
            <div className={`${MASTER_UI.surface} p-3.5 flex flex-wrap items-center justify-between gap-3`}>
              <div className="font-bold text-[#F5F6F8]">
                نتيجة المسح ({scanResult.dryRun ? 'اختبار / Dry Run' : 'حي / Live'}): مصادر مفحوصة{' '}
                {scanResult.scannedSources ?? 0} • مرشحون جدد {scanResult.newCandidates ?? 0} • مكرر متجاوز{' '}
                {scanResult.duplicatesSkipped ?? 0}
              </div>
              <button type="button" onClick={() => setScanResult(null)} className="text-[#8A8F99]">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Sources Management */}
          <div className={`${MASTER_UI.card} p-4 space-y-3`}>
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <span className="text-sm font-black text-[#F5F6F8]">
                المصادر الموثوقة ({sources.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  setSourceForm({
                    name: '',
                    website: '',
                    endpoint: '',
                    sourceKind: 'rss',
                    language: 'en',
                    region: 'global',
                    categoriesText: 'global-spot-metals',
                    pollingMinutes: 30,
                    usageRestriction: 'Public open metadata & links only.',
                    enabled: true,
                  });
                  setSourceModalOpen(true);
                }}
                className={MASTER_UI.btnSecondary}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة مصدر</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {sources.map((src) => (
                <div key={src.id} className={`${MASTER_UI.surface} p-3 space-y-2`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-black text-[#F5F6F8]">{src.name}</div>
                      <div className="text-[10px] font-mono text-[#8A8F99] break-all mt-0.5">
                        {src.sourceKind.toUpperCase()} • {src.language.toUpperCase()} • {src.endpoint}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono border border-white/15 bg-[#17171D] text-[#D4D7DE]">
                      {src.healthStatus}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#B0B5BF]">{src.usageRestriction}</div>
                  <div className="flex items-center justify-between pt-2 border-t border-white/5">
                    <button
                      type="button"
                      onClick={() => void handleToggleSource(src)}
                      className={src.enabled ? MASTER_UI.pillActive + ' px-2.5 py-1 rounded-lg border font-bold cursor-pointer' : MASTER_UI.btnSubtle}
                    >
                      {src.enabled ? 'مفعل' : 'معطل'}
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSourceForm({
                            ...src,
                            categoriesText: (src.categories || []).join(', '),
                          });
                          setSourceModalOpen(true);
                        }}
                        className={MASTER_UI.btnSubtle}
                      >
                        تعديل
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteSource(src.id)}
                        className={MASTER_UI.btnSubtle}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 10-Step Verification Candidates Queue */}
          <div className={`${MASTER_UI.card} p-4 space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <span className="text-sm font-black text-[#F5F6F8]">
                طابور المرشحين والتحقق ذو الـ 10 خطوات ({candidates.length})
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {['all', 'verified_multi_source', 'awaiting_review', 'duplicate', 'rejected'].map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setCandStatusFilter(st)}
                      className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${
                        candStatusFilter === st ? MASTER_UI.pillActive : MASTER_UI.pillInactive
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>
            </div>

            {candidates.length === 0 ? (
              <div className="py-8 text-center text-[#8A8F99]">
                لا يوجد مرشحو أخبار في هذا الفلتر حالياً. قم بتشغيل الرصد لاكتشاف أخبار جديدة.
              </div>
            ) : (
              <div className="space-y-3">
                {candidates.map((cand) => (
                  <div key={cand.id} className={`${MASTER_UI.surface} p-3.5 space-y-2.5`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="font-black text-[#F5F6F8] text-sm">{cand.title}</div>
                        <div className="text-[10px] font-mono text-[#8A8F99] mt-0.5">
                          {cand.sourceName} • {new Date(cand.publishedAt).toLocaleString('ar-EG')} • تأكيد متعدد: {cand.corroboratedBy?.length || 0}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full border border-[#C9A24B]/35 bg-[#17171D] text-[#F5F6F8] font-mono text-[10px] font-bold">
                        {cand.verificationStatus}
                      </span>
                    </div>

                    <p className="text-[#D4D7DE] leading-relaxed">{cand.snippet}</p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                      <div className="bg-[#0A0A0D] p-2 rounded-lg border border-white/10">
                        <span className="text-[#8A8F99] block">الأرقام المرصودة:</span>
                        <span className="font-mono text-[#F5F6F8]">
                          {cand.numericClaims?.length ? cand.numericClaims.join(' • ') : 'لا يوجد'}
                        </span>
                      </div>
                      <div className="bg-[#0A0A0D] p-2 rounded-lg border border-white/10">
                        <span className="text-[#8A8F99] block">التعارضات:</span>
                        <span className="text-[#F5F6F8]">
                          {cand.conflicts?.length ? cand.conflicts.join(' | ') : 'لا توجد تعارضات'}
                        </span>
                      </div>
                      <div className="bg-[#0A0A0D] p-2 rounded-lg border border-white/10">
                        <span className="text-[#8A8F99] block">فحوصات التحقق:</span>
                        <span className="font-mono text-[#F5F6F8]">
                          {cand.verificationDetails
                            ? `${cand.verificationDetails.checksPassed}/${cand.verificationDetails.checksTotal} (overlap ${cand.verificationDetails.duplicateScore})`
                            : 'تم الفحص'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {cand.verificationStatus !== 'duplicate' &&
                          cand.verificationStatus !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => {
                                setComposeModalCand(cand);
                                setComposeResult(null);
                              }}
                              className={MASTER_UI.btnGold}
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>صياغة مقال أصلي (11 قالباً)</span>
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={() =>
                            void handleUpdateCandidateStatus(cand.id, 'verified_multi_source')
                          }
                          className={MASTER_UI.btnSubtle}
                        >
                          توثيق يدوي
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleUpdateCandidateStatus(cand.id, 'rejected')}
                          className={MASTER_UI.btnSubtle}
                        >
                          رفض
                        </button>
                      </div>
                      {cand.draftArticleId && (
                        <span className="font-mono text-[10px] text-[#D4D7DE]">
                          المسودة المنشأة: {cand.draftArticleId}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: GOLD PRICE PUBLISHING ENGINE */}
      {/* ===================================================================== */}
      {activeTab === 'gold' && goldConfig && (
        <div className="space-y-4 text-xs">
          <div className={`${MASTER_UI.card} p-5 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h2 className="text-sm font-black text-[#F5F6F8]">
                  إعدادات محرك نشر أسعار الذهب اليومي (12:05 ص بتوقيت القاهرة)
                </h2>
                <p className="text-[#B0B5BF] mt-0.5">
                  توليد تلقائي لـ 6 نطاقات إقليمية وعالمية مع منع التكرار اليومي وتضمين إقرار الضريبة والدمغة.
                </p>
              </div>
              <button
                type="button"
                disabled={goldBusy}
                onClick={() => void handleSaveGoldConfig()}
                className={MASTER_UI.btnGold}
              >
                <Save className="w-3.5 h-3.5" />
                <span>حفظ الإعدادات</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="text-[#B0B5BF] font-bold">تفعيل المحرك</label>
                <select
                  value={goldConfig.enabled ? 'true' : 'false'}
                  onChange={(e) =>
                    setGoldConfig({ ...goldConfig, enabled: e.target.value === 'true' })
                  }
                  className={MASTER_UI.input}
                >
                  <option value="true">مفعل (Enabled)</option>
                  <option value="false">متوقف (Disabled)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[#B0B5BF] font-bold">توقيت النشر (Africa/Cairo)</label>
                <input
                  type="text"
                  value={goldConfig.publishTimeCairo}
                  onChange={(e) =>
                    setGoldConfig({ ...goldConfig, publishTimeCairo: e.target.value })
                  }
                  className={`${MASTER_UI.input} font-mono`}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[#B0B5BF] font-bold">المنطقة الزمنية</label>
                <input
                  type="text"
                  disabled
                  value={goldConfig.timezone}
                  className={`${MASTER_UI.input} font-mono opacity-70`}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[#B0B5BF] font-bold">سياسة غياب البيانات</label>
                <select
                  value={goldConfig.unavailableDataPolicy}
                  onChange={(e) =>
                    setGoldConfig({
                      ...goldConfig,
                      unavailableDataPolicy: e.target.value as 'skip' | 'publish_notice',
                    })
                  }
                  className={MASTER_UI.input}
                >
                  <option value="skip">تخطي التقرير (Skip - بدون أرقام وهمية)</option>
                  <option value="publish_notice">نشر تنويه بعدم توفر السعر (Publish Notice)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[#B0B5BF] font-bold">إقرار الضريبة والمصنعية الإلزامي</label>
              <input
                type="text"
                value={goldConfig.taxDisclaimer}
                onChange={(e) =>
                  setGoldConfig({ ...goldConfig, taxDisclaimer: e.target.value })
                }
                className={MASTER_UI.input}
              />
            </div>

            {/* 6 Target Scopes */}
            <div className="space-y-2">
              <div className="font-black text-[#F5F6F8]">التقارير المستهدفة (6 نطاقات)</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {(goldConfig.targetReports || []).map((rep: any, idx: number) => (
                  <div
                    key={rep.key}
                    className={`${MASTER_UI.surface} p-3 flex items-center justify-between gap-2`}
                  >
                    <div className="flex-1 space-y-1">
                      <div className="font-mono text-[10px] text-[#8A8F99]">
                        {rep.scope} • {rep.language.toUpperCase()}
                      </div>
                      <input
                        type="text"
                        value={rep.titleTemplate}
                        onChange={(e) => {
                          const next = [...goldConfig.targetReports];
                          next[idx] = { ...next[idx], titleTemplate: e.target.value };
                          setGoldConfig({ ...goldConfig, targetReports: next });
                        }}
                        className={MASTER_UI.input}
                      />
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(rep.enabled)}
                      onChange={(e) => {
                        const next = [...goldConfig.targetReports];
                        next[idx] = { ...next[idx], enabled: e.target.checked };
                        setGoldConfig({ ...goldConfig, targetReports: next });
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Manual Verified Gold Report Generation */}
          <div className={`${MASTER_UI.cardGoldBorder} p-5 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-[#F5F6F8]">
                  تشغيل يدوي فوري لتقارير الذهب الموثقة
                </h3>
                <p className="text-[#B0B5BF] mt-0.5">
                  يجلب الأسعار الحية من مزود الخادم مباشرة، ويفحص منع التكرار ليوم القاهرة.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={goldGenStatus}
                  onChange={(e) => setGoldGenStatus(e.target.value as 'published' | 'draft')}
                  className={`${MASTER_UI.input} max-w-[140px]`}
                >
                  <option value="published">نشر فوري</option>
                  <option value="draft">حفظ كمسودة</option>
                </select>
                <input
                  type="text"
                  value={goldGenDate}
                  onChange={(e) => setGoldGenDate(e.target.value)}
                  placeholder="YYYY-MM-DD (اختياري)"
                  className={`${MASTER_UI.input} max-w-[160px] font-mono`}
                />
                <button
                  type="button"
                  disabled={goldBusy}
                  onClick={() => void handleGenerateGoldReports()}
                  className={MASTER_UI.btnGold}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{goldBusy ? 'جارٍ التوليد...' : 'توليد التقارير الآن'}</span>
                </button>
              </div>
            </div>

            {goldGenResult && (
              <div className={`${MASTER_UI.surface} p-4 space-y-2`}>
                <div className="font-black text-[#F5F6F8] font-mono">
                  Date: {goldGenResult.dateKeyCairo} • Spot XAU/USD:{' '}
                  {goldGenResult.spotUsd ?? 'غير متاح'} • Source: {goldGenResult.dataSource} • Timestamp:{' '}
                  {goldGenResult.updatedAt || '—'}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <div className="font-bold text-[#F5F6F8] mb-1">
                      تقارير تم إنشاؤها ({goldGenResult.createdArticles?.length || 0})
                    </div>
                    {(goldGenResult.createdArticles || []).map((a: any) => (
                      <div key={a.id} className="text-[11px] text-[#D4D7DE]">
                        • {a.title} ({a.status})
                      </div>
                    ))}
                  </div>
                  <div>
                    <div className="font-bold text-[#B0B5BF] mb-1">
                      تقارير تم تخطيها / منع تكرار ({goldGenResult.skipped?.length || 0})
                    </div>
                    {(goldGenResult.skipped || []).map((s: any, i: number) => (
                      <div key={i} className="text-[11px] font-mono text-[#8A8F99]">
                        • {s.scope}: {s.reason} ({s.publicationKey})
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: EDITORIAL SCHEDULER */}
      {/* ===================================================================== */}
      {activeTab === 'scheduler' && (
        <div className="space-y-4 text-xs">
          <div className={`${MASTER_UI.card} p-4 flex flex-wrap items-center justify-between gap-3`}>
            <div>
              <h2 className="text-sm font-black text-[#F5F6F8]">
                المجدول التحريري الدائم (Persistent Editorial Scheduler)
              </h2>
              <p className="text-[#B0B5BF] mt-0.5">
                إدارة المهام الدورية، الاستعادة بعد التوقف (Crash Recovery)، وسجل التنفيذ التاريخي.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={schedulerBusy}
                onClick={() => void handleRecoverScheduler()}
                className={MASTER_UI.btnSecondary}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>استعادة المهام المستحقة</span>
              </button>
              <button
                type="button"
                onClick={() => setNewJobOpen(true)}
                className={MASTER_UI.btnGold}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>جدولة مهمة جديدة</span>
              </button>
            </div>
          </div>

          {/* Jobs Table */}
          <div className={`${MASTER_UI.card} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead className="bg-[#111115] border-b border-white/10 text-[#B0B5BF]">
                  <tr>
                    <th className="py-3 px-3">المهمة</th>
                    <th className="py-3 px-3">النمط / القاهرة</th>
                    <th className="py-3 px-3">التشغيل القادم (nextRunAt)</th>
                    <th className="py-3 px-3">آخر تشغيل / إعادة المحاولة</th>
                    <th className="py-3 px-3">الحالة / الخطأ</th>
                    <th className="py-3 px-3">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {jobs.map((job) => (
                    <tr key={job.id} className="hover:bg-[#111115]/70">
                      <td className="py-3 px-3">
                        <div className="font-bold text-[#F5F6F8]">{job.nameAr}</div>
                        <div className="text-[10px] font-mono text-[#8A8F99]">{job.id}</div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[#D4D7DE]">
                        {job.cadence} ({job.timeCairo || `${job.intervalMinutes}m`})
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-[#F5F6F8]">
                        {new Date(job.nextRunAt).toLocaleString('ar-EG')}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-[#B0B5BF]">
                        <div>
                          {job.lastRunAt ? new Date(job.lastRunAt).toLocaleString('ar-EG') : 'لم يعمل بعد'}
                        </div>
                        <div>
                          retries: {job.retryCount ?? 0}/{job.maxRetries ?? 3}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            job.paused
                              ? 'bg-[#111115] border-white/15 text-[#8A8F99]'
                              : 'bg-[#C9A24B]/15 border-[#C9A24B]/40 text-[#F5F6F8]'
                          }`}
                        >
                          {job.paused ? 'متوقف مؤقتاً' : 'نشط'}
                        </span>
                        {job.lastError && (
                          <div className="text-[10px] text-[#D4D7DE] mt-1">{job.lastError}</div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleTogglePauseJob(job)}
                            className={MASTER_UI.btnSubtle}
                          >
                            {job.paused ? (
                              <>
                                <Play className="w-3 h-3" />
                                <span>استئناف</span>
                              </>
                            ) : (
                              <>
                                <Pause className="w-3 h-3" />
                                <span>إيقاف</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={schedulerBusy}
                            onClick={() => void handleRunJobNow(job.id)}
                            className={MASTER_UI.btnGold}
                          >
                            تشغيل الآن
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Execution History Log */}
          <div className={`${MASTER_UI.card} p-4 space-y-2.5`}>
            <div className="font-black text-[#F5F6F8] border-b border-white/10 pb-2">
              سجل التنفيذ التاريخي ({jobHistory.length})
            </div>
            {jobHistory.length === 0 ? (
              <div className="py-6 text-center text-[#8A8F99]">لا توجد عمليات تشغيل مسجلة بعد.</div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {jobHistory.map((run) => (
                  <div
                    key={run.id}
                    className={`${MASTER_UI.surface} p-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]`}
                  >
                    <div>
                      <span className="text-[#F5F6F8] font-bold">{run.jobId}</span> •{' '}
                      <span className="text-[#B0B5BF]">
                        {new Date(run.startedAt).toLocaleString('ar-EG')}
                      </span>
                    </div>
                    <div className="text-[#D4D7DE]">
                      status: {run.status} • created: {run.createdArticleIds?.length || 0} • skipped:{' '}
                      {run.skippedKeys?.length || 0}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: LOCAL AI MODEL MANAGER */}
      {/* ===================================================================== */}
      {activeTab === 'local-ai' && localAiStatus && (
        <div className="space-y-4 text-xs">
          {/* Hardware Specs & Runtime Status */}
          <div className={`${MASTER_UI.cardGoldBorder} p-4 space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-black text-sm text-[#F5F6F8]">
                <Cpu className="w-4 h-4" />
                <span>مواصفات الخادم الحقيقية وحالة المحركات المحلية</span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8] font-bold flex items-center gap-1">
                <Lock className="w-3 h-3" />
                <span>واجهات الذكاء المدفوعة ممنوعة (allowPaidApis: false)</span>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className={`${MASTER_UI.surface} p-3`}>
                <div className="text-[#8A8F99]">المعالج</div>
                <div className="font-bold text-[#F5F6F8] mt-1 truncate">
                  {localAiStatus.hardware?.cpuModel}
                </div>
                <div className="font-mono text-[10px] text-[#B0B5BF]">
                  {localAiStatus.hardware?.cpuCores} Cores / {localAiStatus.hardware?.cpuThreads} Threads
                </div>
              </div>
              <div className={`${MASTER_UI.surface} p-3`}>
                <div className="text-[#8A8F99]">الذاكرة العشوائية (RAM)</div>
                <div className="font-mono font-bold text-[#F5F6F8] mt-1">
                  {localAiStatus.hardware?.freeRamGB} GB متاح / {localAiStatus.hardware?.totalRamGB} GB
                </div>
              </div>
              <div className={`${MASTER_UI.surface} p-3`}>
                <div className="text-[#8A8F99]">القرص الصلب</div>
                <div className="font-mono font-bold text-[#F5F6F8] mt-1">
                  {localAiStatus.hardware?.diskFreeGB ?? '—'} GB متاح /{' '}
                  {localAiStatus.hardware?.diskTotalGB ?? '—'} GB
                </div>
              </div>
              <div className={`${MASTER_UI.surface} p-3`}>
                <div className="text-[#8A8F99]">حالة المحركات</div>
                <div className="font-mono font-bold text-[#F5F6F8] mt-1">
                  Ollama: {localAiStatus.ollamaOnline ? 'Online' : 'Offline'}
                </div>
                <div className="font-mono text-[10px] text-[#B0B5BF]">
                  llama.cpp: {localAiStatus.llamaCppOnline ? 'Online' : 'Offline'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-2 border-t border-white/10">
              <input
                type="text"
                value={ollamaInput}
                onChange={(e) => setOllamaInput(e.target.value)}
                placeholder="Ollama Endpoint"
                className={`${MASTER_UI.input} font-mono`}
              />
              <input
                type="text"
                value={llamaCppInput}
                onChange={(e) => setLlamaCppInput(e.target.value)}
                placeholder="llama.cpp Endpoint"
                className={`${MASTER_UI.input} font-mono`}
              />
              <button
                type="button"
                disabled={aiBusy}
                onClick={() => void handleSaveRuntime()}
                className={MASTER_UI.btnSecondary}
              >
                <Save className="w-3.5 h-3.5" />
                <span>حفظ نقاط الاتصال المحلية</span>
              </button>
            </div>
          </div>

          {/* Recommended Compact Models (Honest Hardware Fit) */}
          <div className={`${MASTER_UI.card} p-4 space-y-3`}>
            <h3 className="text-sm font-black text-[#F5F6F8] border-b border-white/10 pb-2">
              النماذج الموصى بها والمتوفرة (بدون تنزيل وهمي)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(localAiStatus.recommendedModels || []).map((m: any) => (
                <div key={m.id} className={`${MASTER_UI.surface} p-3 space-y-1.5`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-[#F5F6F8]">{m.name}</span>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#17171D] border border-white/15 text-[#D4D7DE]">
                      {m.status}
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-[#8A8F99]">
                    Provider: {m.provider} • Quant: {m.quantization} • Min RAM: {m.minRamGB} GB • Disk:{' '}
                    {m.minDiskGB} GB
                  </div>
                  <div className="text-[11px] text-[#D4D7DE]">
                    {m.fitsCurrentHardware ? 'ملائم لعتاد الخادم الحالي' : 'غير ملائم لعتاد الخادم'}:{' '}
                    {m.fitReason}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 8-Task Assignment Matrix */}
          <div className={`${MASTER_UI.card} p-4 space-y-3`}>
            <h3 className="text-sm font-black text-[#F5F6F8] border-b border-white/10 pb-2">
              توزيع المهام التحريرية الـ 8 على النماذج المحلية
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {Object.entries(localAiStatus.config?.taskAssignments || {}).map(
                ([taskKey, assignedModelId]) => (
                  <div
                    key={taskKey}
                    className={`${MASTER_UI.surface} p-3 flex items-center justify-between gap-3`}
                  >
                    <div>
                      <div className="font-bold text-[#F5F6F8]">
                        {TASK_LABELS_AR[taskKey] || taskKey}
                      </div>
                      <div className="font-mono text-[10px] text-[#8A8F99]">{taskKey}</div>
                    </div>
                    <select
                      value={String(assignedModelId)}
                      onChange={(e) => void handleAssignModel(taskKey, e.target.value)}
                      className={`${MASTER_UI.input} max-w-[210px] font-mono`}
                    >
                      {(localAiStatus.config?.models || []).map((mod: any) => (
                        <option key={mod.id} value={mod.id}>
                          {mod.id} ({mod.provider})
                        </option>
                      ))}
                    </select>
                  </div>
                )
              )}
            </div>
          </div>

          {/* Sample Local Test Composer */}
          <form onSubmit={handleRunLocalTest} className={`${MASTER_UI.card} p-4 space-y-3`}>
            <div className="flex items-center gap-2 font-black text-sm text-[#F5F6F8]">
              <Terminal className="w-4 h-4" />
              <span>مختبر التشغيل المحلي السريع (Local Model Runner)</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <select
                value={testTask}
                onChange={(e) => setTestTask(e.target.value)}
                className={MASTER_UI.input}
              >
                {Object.keys(TASK_LABELS_AR).map((k) => (
                  <option key={k} value={k}>
                    {TASK_LABELS_AR[k]}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={testPrompt}
                onChange={(e) => setTestPrompt(e.target.value)}
                className={`${MASTER_UI.input} md:col-span-2`}
              />
              <button type="submit" disabled={aiBusy} className={MASTER_UI.btnGold}>
                <span>تشغيل الاختبار المحلي</span>
              </button>
            </div>
            {testOutput && (
              <div className={`${MASTER_UI.surface} p-3 space-y-1.5`}>
                <div className="font-mono text-[10px] text-[#8A8F99]">
                  Model: {testOutput.modelUsed} • Provider: {testOutput.providerUsed} • Fallback:{' '}
                  {String(testOutput.fallbackUsed)} • Latency: {testOutput.latencyMs}ms
                </div>
                <div className="text-[#F5F6F8] leading-relaxed whitespace-pre-wrap">
                  {testOutput.output}
                </div>
              </div>
            )}
          </form>
        </div>
      )}

      {/* Source Add/Edit Modal */}
      {sourceModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl">
          <form
            onSubmit={handleSaveSource}
            className="bg-[#0A0A0D] border border-[#C9A24B]/35 rounded-2xl w-full max-w-lg p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h3 className="text-sm font-black text-[#F5F6F8]">إضافة / تعديل مصدر إخباري</h3>
              <button type="button" onClick={() => setSourceModalOpen(false)}>
                <X className="w-4 h-4 text-[#8A8F99]" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="اسم المصدر (مثال: Federal Reserve RSS)"
              value={sourceForm.name}
              onChange={(e) => setSourceForm({ ...sourceForm, name: e.target.value })}
              className={MASTER_UI.input}
            />
            <input
              type="url"
              required
              placeholder="رابط الموقع الرسمي (https://...)"
              value={sourceForm.website}
              onChange={(e) => setSourceForm({ ...sourceForm, website: e.target.value })}
              className={`${MASTER_UI.input} font-mono`}
            />
            <input
              type="url"
              required
              placeholder="رابط Feed / API Endpoint"
              value={sourceForm.endpoint}
              onChange={(e) => setSourceForm({ ...sourceForm, endpoint: e.target.value })}
              className={`${MASTER_UI.input} font-mono`}
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={sourceForm.sourceKind}
                onChange={(e) => setSourceForm({ ...sourceForm, sourceKind: e.target.value })}
                className={MASTER_UI.input}
              >
                <option value="rss">RSS</option>
                <option value="gdelt">GDELT</option>
                <option value="official_json">Official JSON</option>
              </select>
              <select
                value={sourceForm.language}
                onChange={(e) => setSourceForm({ ...sourceForm, language: e.target.value })}
                className={MASTER_UI.input}
              >
                <option value="en">EN</option>
                <option value="ar">AR</option>
              </select>
              <input
                type="number"
                value={sourceForm.pollingMinutes}
                onChange={(e) =>
                  setSourceForm({ ...sourceForm, pollingMinutes: Number(e.target.value) })
                }
                className={`${MASTER_UI.input} font-mono`}
              />
            </div>
            <input
              type="text"
              placeholder="قيود الاستخدام والترخيص"
              value={sourceForm.usageRestriction}
              onChange={(e) => setSourceForm({ ...sourceForm, usageRestriction: e.target.value })}
              className={MASTER_UI.input}
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSourceModalOpen(false)}
                className={MASTER_UI.btnSecondary}
              >
                إلغاء
              </button>
              <button type="submit" className={MASTER_UI.btnGold}>
                حفظ المصدر
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Compose Original Draft + 11-Point Quality Gate Modal */}
      {composeModalCand && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl">
          <div className="bg-[#0A0A0D] border border-[#C9A24B]/35 rounded-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden text-xs">
            <div className="p-4 border-b border-white/10 flex items-center justify-between bg-[#111115]">
              <span className="text-sm font-black text-[#F5F6F8]">
                صياغة مقال أصلي وفحص بوابة الجودة (11 معياراً)
              </span>
              <button type="button" onClick={() => setComposeModalCand(null)}>
                <X className="w-4 h-4 text-[#8A8F99]" />
              </button>
            </div>

            <form onSubmit={handleComposeCandidate} className="p-5 overflow-y-auto space-y-4">
              <div className="font-bold text-[#F5F6F8]">{composeModalCand.title}</div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[#B0B5BF]">القالب التحريري (11 قالباً)</label>
                  <select
                    value={composeFormat}
                    onChange={(e) => setComposeFormat(e.target.value)}
                    className={MASTER_UI.input}
                  >
                    {NEWSROOM_11_FORMATS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.labelAr} ({f.labelEn})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[#B0B5BF]">لغة الصياغة</label>
                  <select
                    value={composeLang}
                    onChange={(e) => setComposeLang(e.target.value as 'ar' | 'en')}
                    className={MASTER_UI.input}
                  >
                    <option value="ar">العربية (AR)</option>
                    <option value="en">الإنجليزية (EN)</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-[#D4D7DE] font-bold">
                <input
                  type="checkbox"
                  checked={composePublishIfVerified}
                  onChange={(e) => setComposePublishIfVerified(e.target.checked)}
                />
                <span>
                  نشر مباشر فقط إذا كان الخبر موثقاً من مصادر متعددة (verified_multi_source) واجتاز الجودة &ge; 75
                </span>
              </label>

              <button type="submit" disabled={composing} className={MASTER_UI.btnGold}>
                <span>{composing ? 'جارٍ الصياغة والتقييم...' : 'توليد المسودة وتقييم الجودة'}</span>
              </button>

              {composeResult && (
                <div className={`${MASTER_UI.surface} p-4 space-y-3`}>
                  <div className="flex items-center justify-between">
                    <span className="font-black text-[#F5F6F8]">
                      النتيجة: {composeResult.article?.title}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full border border-[#C9A24B]/40 bg-[#17171D] text-[#F5F6F8] font-mono">
                      Score: {composeResult.qualityChecks?.score}/100 ({composeResult.article?.status})
                    </span>
                  </div>
                  <div className="space-y-1">
                    {(composeResult.qualityChecks?.checks || []).map((chk: any) => (
                      <div
                        key={chk.key}
                        className="flex items-center justify-between text-[11px] border-b border-white/5 pb-1"
                      >
                        <span className="text-[#D4D7DE] flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{chk.label}</span>
                        </span>
                        <span className="font-mono text-[#B0B5BF]">
                          {chk.passed ? `+${chk.points}` : '0'} ({chk.message})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* New Scheduler Job Modal */}
      {newJobOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl">
          <form
            onSubmit={handleCreateJob}
            className="bg-[#0A0A0D] border border-[#C9A24B]/35 rounded-2xl w-full max-w-md p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h3 className="text-sm font-black text-[#F5F6F8]">إضافة مهمة جدولة تحريرية</h3>
              <button type="button" onClick={() => setNewJobOpen(false)}>
                <X className="w-4 h-4 text-[#8A8F99]" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="اسم المهمة بالعربية"
              value={newJobForm.nameAr}
              onChange={(e) => setNewJobForm({ ...newJobForm, nameAr: e.target.value })}
              className={MASTER_UI.input}
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newJobForm.jobType}
                onChange={(e) => setNewJobForm({ ...newJobForm, jobType: e.target.value })}
                className={MASTER_UI.input}
              >
                <option value="gold_daily">gold_daily</option>
                <option value="news_discovery">news_discovery</option>
                <option value="weekly_review">weekly_review</option>
                <option value="monthly_review">monthly_review</option>
                <option value="custom_campaign">custom_campaign</option>
              </select>
              <select
                value={newJobForm.cadence}
                onChange={(e) => setNewJobForm({ ...newJobForm, cadence: e.target.value })}
                className={MASTER_UI.input}
              >
                <option value="daily">يومي (daily)</option>
                <option value="weekly">أسبوعي (weekly)</option>
                <option value="monthly">شهري (monthly)</option>
                <option value="interval">فاصل دقائق (interval)</option>
              </select>
            </div>
            <input
              type="text"
              placeholder="التوقيت (HH:mm مثال 00:05)"
              value={newJobForm.timeCairo}
              onChange={(e) => setNewJobForm({ ...newJobForm, timeCairo: e.target.value })}
              className={`${MASTER_UI.input} font-mono`}
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewJobOpen(false)}
                className={MASTER_UI.btnSecondary}
              >
                إلغاء
              </button>
              <button type="submit" className={MASTER_UI.btnGold}>
                حفظ المهمة
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
