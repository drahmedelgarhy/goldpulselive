import React, { useState } from'react';
import {
  Terminal,
  Play,
  CheckCircle2,
  AlertCircle,
  Crosshair,
  Zap,
  Sliders,
  Database,
  Layers,
  Newspaper,
  Send,
  BookOpen,
  DollarSign,
  ShieldCheck,
  Eye,
  RefreshCw,
  Cpu,
  Brain,
  ArrowRight,
  Info,
  RotateCcw,
  Globe,
  FileText,
  Clock
} from'lucide-react';
import { goldPulseAiOS, AgentPlan, ToolDefinition } from'../../../ai';

interface AiAgentOsCommandCenterProps {
  onSuccessToast?: (msg: string) => void;
}

export const AiAgentOsCommandCenter: React.FC<AiAgentOsCommandCenterProps> = ({ onSuccessToast }) => {
  const [promptInput, setPromptInput] = useState<string>('');
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [currentPlan, setCurrentPlan] = useState<AgentPlan | null>(null);
  const [showCostAnalysis, setShowCostAnalysis] = useState<boolean>(false);
  const [showSnapshots, setShowSnapshots] = useState<boolean>(false);
  const [showAuditLogs, setShowAuditLogs] = useState<boolean>(false);
  const [forcePublish, setForcePublish] = useState<boolean>(false);
  const [activeTabLang, setActiveTabLang] = useState<'ar' |'en'>('ar');

  const availableTools = goldPulseAiOS.getAvailableTools();
  const snapshots = goldPulseAiOS.getSnapshots();
  const auditLogs = goldPulseAiOS.getAuditLogs();
  const memoryContext = goldPulseAiOS.getMemoryContext();

  const costReport = {
    titleAr:'تقرير تحليل تكلفة تشغيل GoldPulse Live AI OS',
    expectedCostPer1000TasksUsd:'0.05$ - 0.15$',
    freeTierComponents: [
'أدوات تنفيذ الخدمات المباشرة (newsService, adminService, signalsService) - مجانية 100%',
'إشعارات النظام وبث المحتوى المباشر - مجانية 100%',
'إدارة النسخ الاحتياطية والـ Rollback والـ Audit Logs - مجانية 100%'
    ],
    paidComponents: [
'توليد المقالات والنصوص المتقدمة عبر Google Gemini 3.6 Flash (~0.00015$ لكل 1000 توكن)',
'نماذج الاستدلال والتفكير العميق DeepSeek R1 / OpenAI (عند الطلب المالي المعقد)'
    ]
  };

  const handleRunCommand = async (commandText?: string) => {
    const promptToRun = commandText || promptInput;
    if (!promptToRun || !promptToRun.trim()) return;

    setIsExecuting(true);
    setCurrentPlan(null);

    try {
      const plan = await goldPulseAiOS.executeNaturalLanguageCommand(
        promptToRun,
'administrator',
'admin@goldpulselive.com',
        forcePublish
      );
      setCurrentPlan(plan);

      if (onSuccessToast) {
        onSuccessToast(`تم تحليل الأمر وتنفيذ الخطوات بنجاح بواسطة GoldPulse Live AI OS`);
      }
    } catch (e: any) {
      alert('حدث خطأ أثناء معالجة الأمر:' + e.message);
    } finally {
      setIsExecuting(false);
    }
  };

  const handleApprovePlan = () => {
    if (currentPlan) {
      goldPulseAiOS.approvePlan(currentPlan.id);
      setCurrentPlan({
        ...currentPlan,
        status:'completed',
        requiresApproval: false
      });
      if (onSuccessToast) {
        onSuccessToast('تم الاعتماد والنشر المباشر بنجاح على نظام GoldPulse Live Live');
      }
    }
  };

  const handleRollback = (snapshotId: string) => {
    const res = goldPulseAiOS.rollbackToSnapshot(snapshotId);
    if (res.success) {
      if (onSuccessToast) onSuccessToast(res.message);
    } else {
      alert(res.message);
    }
  };

  const quickPrompts = [
    { label:'أنشئ صفحة هبوط لاشتراك Gold VIP', icon: Layers },
    { label:'أنشئ خبر عاجل عن أسعار الذهب والفيدرالي', icon: Newspaper },
    { label:'أنشئ درس جديد بالأكاديمية عن قراءة الشموع اليابانية', icon: BookOpen },
    { label:'أنشئ توصية جديدة شراء XAUUSD مع التليجرام', icon: Zap },
    { label:'أنشئ كوبون خصم VIP بنسبة 30%', icon: DollarSign },
    { label:'أرسل إشعاراً عاجلاً للعملاء بفرص التداول اليوم', icon: Send },
    { label:'أنشئ نسخة احتياطية كاملة لقاعدة البيانات وتأمينها', icon: Database },
  ];

  return (
    <div className="space-y-6 dir-rtl text-right">
      {/* Top Banner: GoldPulse Live AI OS Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0A0A0D] via-[#17171D] to-[#050506] border-2 border-[#C9A24B]/35 p-6 md:p-8 shadow-2xl">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#111115] rounded-full blur-3xl pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/35 text-[#F5F6F8] text-xs font-black tracking-wider">
                <Terminal className="w-3.5 h-3.5" />
                <span>GOLDPULSE AI OS (OPERATING SYSTEM) v2.0</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8] text-[11px] font-bold">
                <span className="w-2 h-2 rounded-full bg-[#17171D] animate-ping" />
                <span>مفعل ونشط للتحكم المباشر بالموقع</span>
              </span>
            </div>

            <h2 className="text-2xl md:text-3xl font-black text-white tracking-wide">
              نظام تشغيل وإدارة الموقع باللغة الطبيعية (Agent Architecture)
            </h2>

            <p className="text-xs md:text-sm text-gray-300 max-w-3xl leading-relaxed">
              اكتب أمرك باللغة العربية أو الإنجليزية وسيقوم وكيل الذكاء الاصطناعي بتحليله إلى مهام وتسلسل متتابع واستدعاء الأدوات المربوطة بـ CMS، الأخبار، الأكاديمية، التوصيات، العضويات، الـ SEO، والإشعارات تلقائياً.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => setShowCostAnalysis(!showCostAnalysis)}
              className="px-4 py-2.5 rounded-2xl bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] font-extrabold text-xs flex items-center gap-2 border border-[#C9A24B]/35 transition cursor-pointer"
            >
              <Cpu className="w-4 h-4 text-[#F5F6F8]" />
              <span>تحليل التكلفة والمزودين �</span>
            </button>

            <button
              onClick={() => setShowSnapshots(!showSnapshots)}
              className="px-4 py-2.5 rounded-2xl bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] font-extrabold text-xs flex items-center gap-2 border border-[#C9A24B]/35 transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-[#F5F6F8]" />
              <span>الرجوع والتراجع (Rollback) �</span>
            </button>

            <button
              onClick={() => setShowAuditLogs(!showAuditLogs)}
              className="px-4 py-2.5 rounded-2xl bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] font-extrabold text-xs flex items-center gap-2 border border-[#C9A24B]/35 transition cursor-pointer"
            >
              <Clock className="w-4 h-4 text-[#F5F6F8]" />
              <span>سجل التدقيق (Audit Log) �</span>
            </button>
          </div>
        </div>

        {/* Natural Language Input Form */}
        <div className="mt-6 pt-6 border-t border-white/15 space-y-4">
          <div className="relative">
            <textarea
              rows={3}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="اكتب أمرك هنا مثل:'أنشئ صفحة هبوط جديدة لاشتراك Gold VIP مع زر الدفع والتوصيات الحية'..."
              className="w-full bg-[#111115]/90 border-2 border-white/15 focus:border-[#C9A24B] rounded-2xl p-4 pr-11 text-sm text-white placeholder-gray-500 focus:outline-none transition resize-none font-medium leading-relaxed"
            />
            <Crosshair className="absolute top-4 right-4 w-5 h-5 text-[#F5F6F8]" />

            <div className="mt-3 flex flex-col sm:flex-row items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-gray-400 font-bold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={forcePublish}
                  onChange={(e) => setForcePublish(e.target.checked)}
                  className="rounded border-white/15 text-[#F5F6F8] focus:ring-[#C9A24B] bg-[#111115]"
                />
                <span>تخطي خطوة المعاينة والنشر المباشر فوراً (Publish Immediately)</span>
              </label>

              <button
                onClick={() => handleRunCommand()}
                disabled={isExecuting || !promptInput.trim()}
                className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-gradient-to-r from-[#C9A24B] to-[#C9A24B] hover:from-[#C9A24B] hover:to-[#8C6A22] text-[#050506] font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-black/40 transition cursor-pointer disabled:opacity-50"
              >
                {isExecuting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>جاري تخطيط وتنفيذ المهام...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>تشغيل نظام AI OS لتنفيذ الأمر</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Quick Shortcuts */}
          <div className="space-y-2">
            <span className="text-[11px] font-bold text-gray-400 block">أوامر سريعة للبدء الفوري:</span>
            <div className="flex flex-wrap gap-2">
              {quickPrompts.map((qp, idx) => {
                const IconComponent = qp.icon;
                return (
                  <button
                    key={idx}
                    onClick={() => {
                      setPromptInput(qp.label);
                      handleRunCommand(qp.label);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#17171D] hover:bg-[#17171D] border border-white/15 hover:border-[#C9A24B]/45 text-gray-300 hover:text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <IconComponent className="w-3.5 h-3.5 text-[#F5F6F8]" />
                    <span>{qp.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Cost Analysis Report Drawer/Section */}
      {showCostAnalysis && (
        <div className="p-6 rounded-3xl bg-[#17171D] border border-white/15 space-y-4 animate-fadeIn">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Cpu className="w-5 h-5 text-[#F5F6F8]" />
              <span>{costReport.titleAr}</span>
            </h3>
            <span className="px-3 py-1 rounded-full bg-[#111115] text-[#F5F6F8] font-mono font-bold text-xs">
              التكلفة التقديرية لكل 1000 عملية: {costReport.expectedCostPer1000TasksUsd}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 space-y-2">
              <h4 className="font-bold text-[#F5F6F8] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>العناصر المجانية المضمونة داخل النظام (Free Tier):</span>
              </h4>
              <ul className="space-y-1.5 text-gray-300 pr-4 list-disc">
                {costReport.freeTierComponents.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 space-y-2">
              <h4 className="font-bold text-[#F5F6F8] flex items-center gap-1.5">
                <Info className="w-4 h-4" />
                <span>العناصر القائمة على استهلاك توكنز AI API:</span>
              </h4>
              <ul className="space-y-1.5 text-gray-300 pr-4 list-disc">
                {costReport.paidComponents.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#17171D]/50 text-gray-300 text-xs flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#F5F6F8] shrink-0" />
            <span>نصيحة تحسين التكلفة: النظام يوجه المهام النصية والروتينية تلقائياً نحو النماذج فائقة السرعة والمنخفضة التكلفة (DeepSeek / Gemini 3.6 Flash) لتخفيض النفقات بنسبة تصل لـ 90%.</span>
          </div>
        </div>
      )}

      {/* Rollback Snapshots Drawer */}
      {showSnapshots && (
        <div className="p-6 rounded-3xl bg-[#17171D] border border-white/15 space-y-4 animate-fadeIn">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-[#F5F6F8]" />
              <span>إدارة النسخ الاحتياطية واستعادة الحالة (Rollback Snapshots):</span>
            </h3>
            <span className="text-xs text-gray-400 font-mono">{snapshots.length} نسخ متوفرة</span>
          </div>

          <div className="space-y-2.5">
            {snapshots.length === 0 ? (
              <p className="text-xs text-gray-400">لا توجد نسخ احتياطية مسجلة بعد. سيتم إنشاؤها تلقائياً قبل أي تعديل.</p>
            ) : (
              snapshots.map((snap) => (
                <div key={snap.id} className="p-3.5 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold text-white block">{snap.descriptionAr}</span>
                    <span className="text-[11px] text-gray-400 font-mono">
                      التاريخ: {new Date(snap.timestamp).toLocaleString('ar-EG')} | ID: {snap.id}
                    </span>
                  </div>

                  <button
                    onClick={() => handleRollback(snap.id)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#17171D] hover:bg-[#17171D] text-[#D4D7DE] hover:text-[#F5F6F8] text-xs font-bold border border-white/15 transition cursor-pointer shrink-0"
                  >
                    استعادة هذه النسخة �
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Audit Logs Drawer */}
      {showAuditLogs && (
        <div className="p-6 rounded-3xl bg-[#17171D] border border-white/15 space-y-4 animate-fadeIn">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#F5F6F8]" />
              <span>سجل التدقيق للأوامر والتنفيذ الحقيقي (Audit Log):</span>
            </h3>
            <span className="text-xs text-gray-400 font-mono">{auditLogs.length} سجل مالي وأمني</span>
          </div>

          <div className="space-y-2 overflow-x-auto">
            {auditLogs.length === 0 ? (
              <p className="text-xs text-gray-400">لا توجد سجلات تدقيق بعد.</p>
            ) : (
              auditLogs.map((log) => (
                <div key={log.id} className="p-3 rounded-xl bg-[#111115] border border-white/15 text-xs font-mono flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <span className="text-white font-bold block">{log.prompt}</span>
                    <span className="text-gray-400 text-[11px]">
                      المستخدم: {log.userEmail} ({log.userRole}) | أدوات: {log.toolsUsed.join(',') ||'N/A'}
                    </span>
                  </div>
                  <div className="text-left shrink-0">
                    <span className="text-[#F5F6F8] font-bold block">{log.status}</span>
                    <span className="text-gray-400 text-[10px]">{log.executionDurationMs}ms | ${log.costUsd}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Real-time Agent Execution Workflow & Results */}
      {currentPlan && (
        <div className="p-6 rounded-3xl bg-[#17171D] border border-white/15 space-y-6 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/15">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#111115] text-[#F5F6F8] text-xs font-bold">
                  خطط المحرك (Planner Output)
                </span>
                <span className="text-xs font-mono text-gray-400">ID: {currentPlan.id}</span>
              </div>
              <h3 className="text-lg font-black text-white mt-1">{currentPlan.intentSummaryAr}</h3>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-left font-mono text-xs">
                <span className="text-gray-400 block">المزود المستجيب:</span>
                <span className="text-[#F5F6F8] font-bold">{currentPlan.providerUsed}</span>
              </div>

              {currentPlan.requiresApproval && currentPlan.status ==='awaiting_approval' && (
                <button
                  onClick={handleApprovePlan}
                  className="px-5 py-2.5 rounded-2xl bg-[#17171D] hover:bg-[#1E1E26] text-white font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-black/40 transition cursor-pointer animate-pulse"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>اعتماد ونشر التغييرات المباشرة</span>
                </button>
              )}
            </div>
          </div>

          {/* Pipeline Steps Tracker */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2 text-center text-xs">
            <div className="p-3 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8] font-bold">
              1. تحليل الأمر (Planner) ✅
            </div>
            <div className="p-3 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8] font-bold">
              2. تحليل المهام (Analyzer) ✅
            </div>
            <div className="p-3 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8] font-bold">
              3. تحديد الأدوات (Tools) ✅
            </div>
            <div className="p-3 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8] font-bold">
              4. التنفيذ البرمجي (Execution) ✅
            </div>
            <div className={`p-3 rounded-2xl bg-[#111115] border font-bold ${
              currentPlan.status ==='completed'
                ?'border-[#C9A24B]/35 text-[#F5F6F8]'
                :'border-[#C9A24B]/35 text-[#F5F6F8] animate-pulse'
            }`}>
              5. الاعتماد والنشر (Approval) {currentPlan.status ==='completed' ?'✅' :'⏳'}
            </div>
          </div>

          {/* Tasks Detailed List */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-gray-400">تفاصيل المهام المنفذة بواسطة الأدوات:</h4>
            <div className="space-y-2.5">
              {currentPlan.tasks.map((task) => (
                <div
                  key={task.id}
                  className="p-4 rounded-2xl bg-[#111115] border border-white/15 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-sm text-white">{task.taskTitleAr}</span>
                      <span className="px-2 py-0.5 rounded bg-[#17171D] text-[10px] font-mono text-[#F5F6F8]">
                        Tool: {task.toolName}()
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        task.sensitivity ==='critical' || task.sensitivity ==='high'
                          ?'bg-[#17171D] text-[#F5F6F8]'
                          :'bg-[#111115] text-[#F5F6F8]'
                      }`}>
                        حساسية: {task.sensitivity}
                      </span>
                    </div>

                    {task.resultPreview && (
                      <p className="text-xs text-gray-300 font-mono bg-[#17171D]/60 p-2 rounded-xl mt-2 overflow-x-auto">
                        {typeof task.resultPreview ==='object'
                          ? JSON.stringify(task.resultPreview, null, 2)
                          : String(task.resultPreview)}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0">
                    {task.status ==='completed' ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#17171D] text-[#F5F6F8] font-bold text-xs border border-[#C9A24B]/35">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>تم بنجاح</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#17171D] text-[#F5F6F8] font-bold text-xs border border-[#C9A24B]/35">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>قيد المعالجة</span>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Available Tools Registry Overview */}
      <div className="p-6 rounded-3xl bg-[#17171D] border border-white/15 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#F5F6F8]" />
            <span>سجل أدوات النظام المتاحة لاستدعاء الذكاء الاصطناعي (Tools Registry):</span>
          </h3>
          <span className="text-xs text-gray-400 font-mono">{availableTools.length} أدوات مسجلة ومربوطة بـ Services</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {availableTools.map((tool) => (
            <div
              key={tool.name}
              className="p-3.5 rounded-2xl bg-[#111115] border border-white/15 space-y-1.5 hover:border-[#C9A24B]/45 transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-white font-mono">{tool.name}()</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#17171D] text-[#F5F6F8]">
                  {tool.category}
                </span>
              </div>
              <p className="text-[11px] text-gray-400 leading-relaxed">{tool.descriptionAr}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
