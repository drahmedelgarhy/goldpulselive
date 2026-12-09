import React, { useState } from'react';
import {
  History,
  Search,
  Filter,
  Download,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  DollarSign,
  Activity,
  Zap,
  RefreshCw
} from'lucide-react';
import { AiUsageLog } from'../../../../types/aiStudio';
import { aiService } from'../../../../services/aiService';

interface AiUsageLogsTabProps {
  logs: AiUsageLog[];
  onLogsChange: (logs: AiUsageLog[]) => void;
  onSuccessToast: (msg: string) => void;
  onRefreshLogs: () => void;
}

export const AiUsageLogsTab: React.FC<AiUsageLogsTabProps> = ({
  logs,
  onLogsChange,
  onSuccessToast,
  onRefreshLogs,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' |'success' |'error'>('all');
  const [selectedLog, setSelectedLog] = useState<AiUsageLog | null>(null);

  const safeLogs = logs || [];

  const filteredLogs = safeLogs.filter((log) => {
    const matchesStatus = statusFilter ==='all' || log.status === statusFilter;
    const matchesQuery =
      (log.promptName ||'').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.user ||'').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.model ||'').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.promptText && log.promptText.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesStatus && matchesQuery;
  });

  const totalTokens = safeLogs.reduce((acc, l) => acc + (l.totalTokens || 0), 0);
  const totalCost = safeLogs.reduce((acc, l) => acc + (l.estimatedCostUsd || 0), 0);
  const avgLatency = safeLogs.length > 0
    ? Math.round(safeLogs.reduce((acc, l) => acc + (l.responseTimeMs || 0), 0) / safeLogs.length)
    : 0;

  const handleExportCsv = () => {
    if (logs.length === 0) {
      alert('لا توجد سجلات لتصديرها');
      return;
    }

    const headers = ['ID','Timestamp','User','Prompt Name','Category','Provider','Model','Input Tokens','Output Tokens','Total Tokens','Latency Ms','Status','Cost USD'];
    const rows = logs.map(l => [
      l.id,
      l.timestamp,
`"${l.user}"`,
`"${l.promptName}"`,
`"${l.category}"`,
`"${l.provider}"`,
      l.model,
      l.inputTokens,
      l.outputTokens,
      l.totalTokens,
      l.responseTimeMs,
      l.status,
      l.estimatedCostUsd
    ]);

    const csvContent ='data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download',`goldpulse_ai_logs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onSuccessToast('تم تصدير سجلات الاستهلاك بتنسيق CSV �');
  };

  const handleClearLogs = () => {
    if (confirm('هل أنت متاكد من مسح كافة سجلات استهلاك الذكاء الاصطناعي؟')) {
      aiService.clearLogs();
      onLogsChange([]);
      setSelectedLog(null);
      onSuccessToast('تم مسح سجلات الاستهلاك بنجاح');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Stats */}
      <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-white flex items-center gap-2">
            <History className="w-5 h-5 text-[#F5F6F8]" />
            <span>سجلات استهلاك واستهداف الذكاء الاصطناعي (AI Usage Logs)</span>
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            سجل شامل ومفصل لكل عمليات التوليد، زَمَن الاستجابة، عدد التوكنات، والتكلفة التقديرية لكل طلب
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={onRefreshLogs}
            className="p-2.5 rounded-2xl bg-[#111115] hover:bg-[#17171D] text-gray-300 hover:text-white border border-white/15 transition cursor-pointer"
            title="تحديث السجلات"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            onClick={handleExportCsv}
            className="px-4 py-2.5 rounded-2xl bg-[#17171D] hover:bg-[#17171D] text-white font-bold text-xs flex items-center gap-2 border border-white/15 transition cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#F5F6F8]" />
            <span>تصدير CSV</span>
          </button>

          <button
            onClick={handleClearLogs}
            className="px-4 py-2.5 rounded-2xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] font-bold text-xs flex items-center gap-2 border border-white/15 transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>مسح السجلات</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-400 block">إجمالي عمليات التوليد المسجلة</span>
            <span className="text-xl font-black text-white">{(logs?.length || 0).toLocaleString('ar-EG')}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#111115] text-[#F5F6F8]">
            <Activity className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-400 block">التوكنات المعالجة الإجمالية</span>
            <span className="text-xl font-black text-white">{(totalTokens || 0).toLocaleString('ar-EG')} Tokens</span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#111115] text-[#F5F6F8]">
            <Zap className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-400 block">التكلفة الإجمالية التقديرية</span>
            <span className="text-xl font-black text-[#F5F6F8]">${totalCost.toFixed(5)} USD</span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#17171D] text-[#F5F6F8]">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search & Filters Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 bg-[#111115] p-1.5 rounded-2xl border border-white/15 shrink-0">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              statusFilter ==='all' ?'bg-[#C9A24B] text-[#111115]' :'text-gray-400 hover:text-white'
            }`}
          >
            الكل ({safeLogs.length})
          </button>
          <button
            onClick={() => setStatusFilter('success')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              statusFilter ==='success' ?'bg-[#17171D] text-white' :'text-gray-400 hover:text-white'
            }`}
          >
            الناجحة ({safeLogs.filter((l) => l.status ==='success').length})
          </button>
          <button
            onClick={() => setStatusFilter('error')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              statusFilter ==='error' ?'bg-[#17171D] text-white' :'text-gray-400 hover:text-white'
            }`}
          >
            الأخطاء ({safeLogs.filter((l) => l.status ==='error').length})
          </button>
        </div>

        <div className="relative shrink-0 w-full sm:w-72">
          <Search className="w-4 h-4 text-gray-500 absolute top-1/2 right-3 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بالمستخدم، النموذج، أو المهمة..."
            className="w-full pr-9 pl-4 py-2.5 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
          />
        </div>
      </div>

      {/* Logs Table */}
      <div className="p-6 rounded-3xl bg-[#111115] border border-white/15">
        {filteredLogs.length === 0 ? (
          <div className="p-12 text-center text-gray-500 text-xs">
            لا توجد سجلات تطابق معايير البحث الحالية.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-white/15 text-gray-400">
                  <th className="py-3.5 px-3">الوقت والتاريخ</th>
                  <th className="py-3.5 px-3">المستخدم</th>
                  <th className="py-3.5 px-3">اسم الأمر / القالب</th>
                  <th className="py-3.5 px-3">المزود والنموذج</th>
                  <th className="py-3.5 px-3">التوكنات</th>
                  <th className="py-3.5 px-3">الزمن (ms)</th>
                  <th className="py-3.5 px-3">التكلفة</th>
                  <th className="py-3.5 px-3">الحالة</th>
                  <th className="py-3.5 px-3 text-center">التفاصيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#111115]/60 transition">
                    <td className="py-3 px-3 text-gray-400 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString('ar-EG', {
                        month:'short',
                        day:'numeric',
                        hour:'2-digit',
                        minute:'2-digit',
                        second:'2-digit',
                      })}
                    </td>
                    <td className="py-3 px-3 font-bold text-gray-300 whitespace-nowrap">
                      {log.user}
                    </td>
                    <td className="py-3 px-3 font-bold text-white">
                      {log.promptName}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="font-mono text-[#F5F6F8] font-bold">{log.model}</span>
                    </td>
                    <td className="py-3 px-3 font-mono text-gray-300">
                      {log.totalTokens}
                    </td>
                    <td className="py-3 px-3 font-mono text-gray-300">
                      {log.responseTimeMs} ms
                    </td>
                    <td className="py-3 px-3 font-mono text-[#F5F6F8]">
                      ${log.estimatedCostUsd}
                    </td>
                    <td className="py-3 px-3">
                      {log.status ==='success' ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#17171D] text-[#F5F6F8] font-bold text-[10px]">
                          نجاح
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] font-bold text-[10px]">
                          فشل
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        onClick={() => setSelectedLog(log)}
                        className="px-2.5 py-1 rounded-xl bg-[#111115] hover:bg-[#17171D] text-gray-300 hover:text-white text-[11px] font-bold cursor-pointer"
                      >
                        معاينة
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Log Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-2xl rounded-3xl bg-[#111115] border border-white/15 p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <History className="w-5 h-5 text-[#F5F6F8]" />
                <span>تفاصيل سجل التوليد #{selectedLog.id}</span>
              </h3>
              <button
                onClick={() => setSelectedLog(null)}
                className="p-1.5 rounded-xl bg-[#111115] text-gray-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#111115] space-y-1">
                <span className="text-gray-400 block">اسم المهمة:</span>
                <span className="font-bold text-white">{selectedLog.promptName}</span>
              </div>
              <div className="p-3 rounded-xl bg-[#111115] space-y-1">
                <span className="text-gray-400 block">النموذج والمزود:</span>
                <span className="font-mono text-[#F5F6F8]">{selectedLog.provider} ({selectedLog.model})</span>
              </div>
              <div className="p-3 rounded-xl bg-[#111115] space-y-1">
                <span className="text-gray-400 block">التوكنات:</span>
                <span className="font-mono text-white">Input: {selectedLog.inputTokens} | Output: {selectedLog.outputTokens}</span>
              </div>
              <div className="p-3 rounded-xl bg-[#111115] space-y-1">
                <span className="text-gray-400 block">السرعة والكلفة:</span>
                <span className="font-mono text-[#F5F6F8]">{selectedLog.responseTimeMs} ms (${selectedLog.estimatedCostUsd})</span>
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-bold text-gray-300 block">معاينة النص المرسل (Prompt Preview):</span>
              <div className="p-3 rounded-xl bg-[#111115] border border-white/15 text-xs font-mono text-gray-300 leading-relaxed max-h-32 overflow-y-auto">
                {selectedLog.promptText}
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-bold text-[#F5F6F8] block">معاينة الاستجابة المولدة (Response Preview):</span>
              <div className="p-3 rounded-xl bg-[#111115] border border-white/15 text-xs font-sans text-white leading-relaxed max-h-48 overflow-y-auto whitespace-pre-wrap">
                {selectedLog.responseTextPreview}
              </div>
            </div>

            <div className="pt-2 text-left">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-5 py-2 rounded-xl bg-[#17171D] text-white font-bold text-xs"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
