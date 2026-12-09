import React from'react';
import {
  Crosshair,
  Zap,
  Activity,
  DollarSign,
  Cpu,
  Brain,
  Server,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Play,
  FileText,
  Sliders,
  History
} from'lucide-react';
import { aiService, DEFAULT_AI_PROVIDERS } from'../../../../services/aiService';
import { AiConfig, AiUsageLog } from'../../../../types/aiStudio';
import { AiAgentOsCommandCenter } from'../AiAgentOsCommandCenter';

interface AiDashboardTabProps {
  config: AiConfig;
  logs: AiUsageLog[];
  onNavigateTab: (tabId: string) => void;
  onSuccessToast: (msg: string) => void;
  onTestConnection: () => void;
  isTesting: boolean;
}

export const AiDashboardTab: React.FC<AiDashboardTabProps> = ({
  config,
  logs = [],
  onNavigateTab,
  onSuccessToast,
  onTestConnection,
  isTesting,
}) => {
  const safeLogs = logs || [];
  const totalCalls = safeLogs.length;
  const totalTokens = safeLogs.reduce((acc, log) => acc + (log?.totalTokens || 0), 0);
  const totalCost = safeLogs.reduce((acc, log) => acc + (log?.estimatedCostUsd || 0), 0);
  const avgResponseTime = safeLogs.length > 0
    ? Math.round(safeLogs.reduce((acc, log) => acc + (log?.responseTimeMs || 0), 0) / safeLogs.length)
    : 0;

  const successRate = safeLogs.length > 0
    ? Math.round((safeLogs.filter(l => l && l.status ==='success').length / safeLogs.length) * 100)
    : 100;

  return (
    <div className="space-y-6">
      {/* GoldPulse Live AI OS Natural Language Agent Command Center */}
      <AiAgentOsCommandCenter onSuccessToast={onSuccessToast} />

      {/* Hero Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#111115] via-[#111115] to-[#111115] border border-white/15 p-6 md:p-8">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#111115] rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8] text-xs font-bold">
              <Crosshair className="w-3.5 h-3.5" />
              <span>محرك الذكاء الاصطناعي المركزي - GoldPulse Live AI Studio</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-white tracking-wide">
              مركز إدارة وتوليد المحتوى بالذكاء الاصطناعي
            </h1>
            <p className="text-sm text-gray-400 max-w-2xl leading-relaxed">
              بنية معمارية قائمة على النماذج الذكية القابلة للاستبدال (Provider Pattern)، تعمل بمحرك Google Gemini 3.6 الرسمي المربوط مباشرة بخدمات الموقع ونشرة الأخبار ومبني الموقع المرئي.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={onTestConnection}
              disabled={isTesting}
              className="px-5 py-3 rounded-2xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#111115] font-extrabold text-sm flex items-center gap-2 shadow-lg shadow-black/40 transition cursor-pointer disabled:opacity-50"
            >
              <Zap className={`w-4 h-4 ${isTesting ?'animate-spin' :''}`} />
              <span>{isTesting ?'جاري الفحص...' :'اختبار اتصال المزود'}</span>
            </button>

            <button
              onClick={() => onNavigateTab('settings')}
              className="px-4 py-3 rounded-2xl bg-[#17171D] hover:bg-[#17171D] text-white font-bold text-sm flex items-center gap-2 border border-white/15 transition cursor-pointer"
            >
              <Sliders className="w-4 h-4 text-gray-400" />
              <span>إعدادات المزود</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[#111115] border border-white/15 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400">إجمالي عمليات التوليد</span>
            <div className="w-9 h-9 rounded-xl bg-[#111115] text-[#F5F6F8] flex items-center justify-center">
              <Cpu className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-white">{(totalCalls || 0).toLocaleString('ar-EG')}</span>
            <span className="text-xs text-gray-400 mr-2">عملية</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-[#F5F6F8]">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>معدل نجاح {successRate}%</span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111115] border border-white/15 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400">التوكنات المعالجة (Tokens)</span>
            <div className="w-9 h-9 rounded-xl bg-[#111115] text-[#F5F6F8] flex items-center justify-center">
              <Activity className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-white">{(totalTokens || 0).toLocaleString('ar-EG')}</span>
            <span className="text-xs text-gray-400 mr-2">توكن</span>
          </div>
          <div className="mt-2 text-xs text-gray-400">
            مدخلات ومخرجات المحتوى
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111115] border border-white/15 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400">متوسط وقت الاستجابة</span>
            <div className="w-9 h-9 rounded-xl bg-[#111115] text-[#F5F6F8] flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-white">{avgResponseTime}</span>
            <span className="text-xs text-gray-400 mr-2">مللي ثانية (ms)</span>
          </div>
          <div className="mt-2 text-xs text-[#F5F6F8] flex items-center gap-1">
            <Zap className="w-3.5 h-3.5" />
            <span>سرعةائقة عبر Cloud Proxy</span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111115] border border-white/15 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400">التكلفة التقديرية</span>
            <div className="w-9 h-9 rounded-xl bg-[#17171D] text-[#F5F6F8] flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-white">${totalCost.toFixed(4)}</span>
            <span className="text-xs text-gray-400 mr-2">USD</span>
          </div>
          <div className="mt-2 text-xs text-gray-400">
            محتسبة بدقة استهلاك Gemini API
          </div>
        </div>
      </div>

      {/* AI Providers Architecture Status (Provider Pattern) */}
      <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Cpu className="w-5 h-5 text-[#F5F6F8]" />
              <span>مزودو الخدمة المعماريون (Provider Pattern Architecture)</span>
            </h2>
            <p className="text-xs text-gray-400">
              المحرك الحالي نشط على Google Gemini ويمكن تبديل المزود مستقبلاً بسلاسة دون مساس بالأنظمة
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#17171D] text-[#F5F6F8] text-xs font-bold border border-[#C9A24B]/35">
            1 Active Provider
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {DEFAULT_AI_PROVIDERS.map((p) => {
            const isActive = p.id === config.activeProvider;
            return (
              <div
                key={p.id}
                className={`p-4 rounded-2xl border transition-all ${
                  isActive
                    ?'bg-[#111115] border-[#C9A24B]/35 ring-1 ring-[#C9A24B]/30'
                    :'bg-[#111115]/50 border-white/15 opacity-80 hover:opacity-100'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`p-2.5 rounded-xl ${isActive ?'bg-[#111115] text-[#F5F6F8]' :'bg-[#111115] text-gray-400'}`}>
                      {p.id ==='google_gemini' &&<Crosshair className="w-5 h-5" />}
                      {p.id ==='openai' &&<Cpu className="w-5 h-5" />}
                      {p.id ==='claude' &&<Brain className="w-5 h-5" />}
                      {p.id ==='deepseek' &&<Zap className="w-5 h-5" />}
                      {p.id ==='local_ollama' &&<Server className="w-5 h-5" />}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">{p.nameAr}</h3>
                      <span className="text-[11px] text-gray-400">{p.name}</span>
                    </div>
                  </div>

                  {isActive ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#17171D] text-[#F5F6F8] text-[10px] font-extrabold border border-[#C9A24B]/35">
                      مفعل حالياً 
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-gray-800 text-gray-400 text-[10px] font-bold">
                      {p.status ==='available' ?'جاهز للتفعيل' :'قيد التطوير'}
                    </span>
                  )}
                </div>

                <p className="mt-3 text-xs text-gray-400 leading-relaxed line-clamp-2">
                  {p.descriptionAr}
                </p>

                <div className="mt-3 pt-3 border-t border-white/15 flex items-center justify-between text-xs">
                  <span className="text-gray-400">النموذج الافتراضي:</span>
                  <span className="font-mono text-[#F5F6F8] font-bold">{p.defaultModel}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Launch Generators */}
      <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Play className="w-5 h-5 text-[#F5F6F8]" />
          <span>التوليد السريع وأدوات AI Studio</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <button
            onClick={() => onNavigateTab('articles')}
            className="p-4 rounded-2xl bg-[#111115]/60 border border-white/15 hover:border-[#C9A24B]/45 hover:bg-[#111115] transition text-right group cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-xl bg-[#111115] text-[#F5F6F8]">
                <FileText className="w-5 h-5" />
              </div>
              <ArrowUpRight className="w-4 h-4 text-gray-500 group-hover:text-[#F5F6F8] transition" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-white">منشئ المقالات والتحليلات</h3>
            <p className="mt-1 text-xs text-gray-400">توليد تقارير مالية صحفية مجهزة مباشرة للربط مع CMS الأخبار.</p>
          </button>

          <button
            onClick={() => onNavigateTab('prompts')}
            className="p-4 rounded-2xl bg-[#111115]/60 border border-white/15 hover:border-[#C9A24B]/45 hover:bg-[#111115] transition text-right group cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-xl bg-[#111115] text-[#F5F6F8]">
                <Crosshair className="w-5 h-5" />
              </div>
              <ArrowUpRight className="w-4 h-4 text-gray-500 group-hover:text-[#F5F6F8] transition" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-white">مكتبة الأوامر (Prompt Library)</h3>
            <p className="mt-1 text-xs text-gray-400">10 قوالب مالية وتسويقية مجهزة قابلة للتعديل والإنشاء المخصص.</p>
          </button>

          <button
            onClick={() => onNavigateTab('pages')}
            className="p-4 rounded-2xl bg-[#111115]/60 border border-white/15 hover:border-[#C9A24B]/45 hover:bg-[#111115] transition text-right group cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-xl bg-[#111115] text-[#F5F6F8]">
                <Server className="w-5 h-5" />
              </div>
              <ArrowUpRight className="w-4 h-4 text-gray-500 group-hover:text-[#F5F6F8] transition" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-white">منشئ صفحات وأقسام الموقع</h3>
            <p className="mt-1 text-xs text-gray-400">إنشاء أجزاء وأقسام مرئية جديدة تضاف مباشرة لمُنشئ الموقع.</p>
          </button>

          <button
            onClick={() => onNavigateTab('seo')}
            className="p-4 rounded-2xl bg-[#111115]/60 border border-white/15 hover:border-[#C9A24B]/45 hover:bg-[#111115] transition text-right group cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-xl bg-[#17171D] text-[#F5F6F8]">
                <Zap className="w-5 h-5" />
              </div>
              <ArrowUpRight className="w-4 h-4 text-gray-500 group-hover:text-[#F5F6F8] transition" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-white">مولد الميتا و SEO</h3>
            <p className="mt-1 text-xs text-gray-400">توليد عناوين وأوصاف متوافقة مع معايير محركات البحث بشكل آلي.</p>
          </button>

          <button
            onClick={() => onNavigateTab('translation')}
            className="p-4 rounded-2xl bg-[#111115]/60 border border-white/15 hover:border-[#C9A24B]/45 hover:bg-[#111115] transition text-right group cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-xl bg-[#17171D] text-[#F5F6F8]">
                <Activity className="w-5 h-5" />
              </div>
              <ArrowUpRight className="w-4 h-4 text-gray-500 group-hover:text-[#F5F6F8] transition" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-white">مركز الترجمة المالية</h3>
            <p className="mt-1 text-xs text-gray-400">ترجمة فورية للنشرات والتقارير المالية مع الحفاظ على المصطلحات.</p>
          </button>

          <button
            onClick={() => onNavigateTab('logs')}
            className="p-4 rounded-2xl bg-[#111115]/60 border border-white/15 hover:border-[#C9A24B]/45 hover:bg-[#111115] transition text-right group cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-xl bg-[#111115] text-[#D4D7DE]">
                <History className="w-5 h-5" />
              </div>
              <ArrowUpRight className="w-4 h-4 text-gray-500 group-hover:text-[#F5F6F8] transition" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-white">سجلات الاستهلاك (Usage Logs)</h3>
            <p className="mt-1 text-xs text-gray-400">متابعة التكاليف، التوكنات، سرعة الاستجابة، وتاريخ الاستخدام.</p>
          </button>
        </div>
      </div>

      {/* Recent Usage Activity Table Preview */}
      <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <History className="w-5 h-5 text-[#F5F6F8]" />
            <span>آخر نشاطات التوليد عبر الذكاء الاصطناعي</span>
          </h2>
          <button
            onClick={() => onNavigateTab('logs')}
            className="text-xs text-[#F5F6F8] hover:underline font-bold"
          >
            عرض كافة السجلات ({logs.length})
          </button>
        </div>

        {logs.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">
            لا توجد سجلات استهلاك حتى الآن. استخدم أحد المولدات لبدء التسجيل.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-white/15 text-gray-400">
                  <th className="py-3 px-3">التاريخ والوقت</th>
                  <th className="py-3 px-3">الأمر / المهمة</th>
                  <th className="py-3 px-3">المزود والنموذج</th>
                  <th className="py-3 px-3">التوكنات</th>
                  <th className="py-3 px-3">زمن الاستجابة</th>
                  <th className="py-3 px-3">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {logs.slice(0, 5).map((log) => (
                  <tr key={log.id} className="hover:bg-[#111115]/50">
                    <td className="py-3 px-3 text-gray-400">
                      {new Date(log.timestamp).toLocaleTimeString('ar-EG', { hour:'2-digit', minute:'2-digit', second:'2-digit' })}
                    </td>
                    <td className="py-3 px-3 font-bold text-white">
                      {log.promptName}
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-mono text-[#F5F6F8]">{log.model}</span>
                    </td>
                    <td className="py-3 px-3 text-gray-300">
                      {log.totalTokens} Tokens
                    </td>
                    <td className="py-3 px-3 text-gray-300">
                      {log.responseTimeMs} ms
                    </td>
                    <td className="py-3 px-3">
                      {log.status ==='success' ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#17171D] text-[#F5F6F8] font-bold text-[10px]">
                          نجاح 
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] font-bold text-[10px]">
                          فشل
                        </span>
                      )}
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
