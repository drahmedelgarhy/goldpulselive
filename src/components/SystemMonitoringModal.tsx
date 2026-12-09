import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  X, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  Zap, 
  Server, 
  Database, 
  Clock, 
  Terminal, 
  ShieldCheck, 
  Trash2,
  SlidersHorizontal
} from 'lucide-react';
import { healthCheckService, ChannelHealth } from '../services/healthCheckService';
import { logger, LogEntry } from '../services/logger';
import { cacheService } from '../services/cacheService';

interface SystemMonitoringModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SystemMonitoringModal: React.FC<SystemMonitoringModalProps> = ({ isOpen, onClose }) => {
  const [healthMap, setHealthMap] = useState<Record<string, ChannelHealth>>(healthCheckService.getHealthMap());
  const [logs, setLogs] = useState<LogEntry[]>(logger.getLogs());
  const [logFilter, setLogFilter] = useState<'all' | 'error' | 'warn' | 'info'>('all');
  const [cacheStats, setCacheStats] = useState(cacheService.getStats());

  useEffect(() => {
    const unsubHealth = healthCheckService.subscribe((h) => setHealthMap(h));
    const unsubLogs = logger.subscribe((l) => setLogs(l));

    const interval = setInterval(() => {
      setCacheStats(cacheService.getStats());
    }, 2000);

    return () => {
      unsubHealth();
      unsubLogs();
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filteredLogs = logFilter === 'all' ? logs : logs.filter((l) => l.level === logFilter);

  return (
    <div 
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in dir-rtl"
      dir="rtl"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="bg-[#0A0A0D] rounded-3xl border border-white/10 w-full max-w-5xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col"
      >
        
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-white/10 flex items-center justify-between bg-[#111115]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#17171D] border border-[#C9A24B]/35 flex items-center justify-center text-[#D4D7DE]">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-[#F5F6F8]">
                  لوحة مراقبة جودة البيانات والربط المباشر
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#17171D] text-[#D4D7DE] border border-[#C9A24B]/35">
                  مباشر Live Monitoring
                </span>
              </div>
              <p className="text-xs text-[#8A8F99] mt-0.5">
                متابعة زمن الاستجابة (Latency)، مسار التغذية النشط، التحويل للنسخ الاحتياطية وسجل الأخطاء.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-[#8A8F99] hover:text-[#F5F6F8] bg-[#17171D] border border-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          
          {/* Data Channels Health Cards Grid */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#8A8F99] flex items-center gap-2">
                <Server className="w-4 h-4 text-[#D4D7DE]" />
                قنوات التغذية ومسارات المزودين (Data Channels & Routing)
              </h3>
              <span className="text-[11px] font-mono text-[#8A8F99]">
                إجمالي القنوات: {Object.keys(healthMap).length}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(Object.values(healthMap) as ChannelHealth[]).map((ch) => (
                <div
                  key={ch.channelKey}
                  className="p-4 rounded-2xl bg-[#111115] border border-white/10 relative overflow-hidden"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-extrabold text-sm text-[#F5F6F8]">
                        {ch.channelName}
                      </h4>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-[#8A8F99]">المزود النشط:</span>
                        <span className="text-xs font-bold text-[#F5F6F8] bg-[#17171D] border border-white/10 px-2 py-0.5 rounded-md font-mono">
                          {ch.activeProvider.name} ({ch.activeProvider.type})
                        </span>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <div className="flex items-center gap-1.5">
                      {ch.status === 'healthy' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F5F6F8] bg-[#17171D] px-2.5 py-1 rounded-full border border-[#C9A24B]/40">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#D4D7DE]" />
                          مستقر
                        </span>
                      )}
                      {ch.status === 'degraded' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D4D7DE] bg-[#17171D] px-2.5 py-1 rounded-full border border-[#C9A24B]/35">
                          <AlertTriangle className="w-3.5 h-3.5 text-[#D4D7DE]" />
                          احتياطي (Fallback)
                        </span>
                      )}
                      {ch.status === 'failing' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B0B5BF] bg-[#0A0A0D] px-2.5 py-1 rounded-full border border-white/15">
                          <XCircle className="w-3.5 h-3.5" />
                          انقطاع
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Channel Telemetry Grid */}
                  <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-white/10 text-center font-mono text-xs">
                    <div className="bg-[#0A0A0D] p-2 rounded-xl border border-white/10">
                      <span className="text-[10px] text-[#8A8F99] block font-sans">زمن الاستجابة (Latency)</span>
                      <span className={`font-bold ${ch.latencyMs > 100 ? 'text-[#D4D7DE]' : 'text-[#F5F6F8]'}`}>
                        {ch.latencyMs} ms
                      </span>
                    </div>

                    <div className="bg-[#0A0A0D] p-2 rounded-xl border border-white/10">
                      <span className="text-[10px] text-[#8A8F99] block font-sans">آخر فحص</span>
                      <span className="font-bold text-[#D4D7DE]">
                        {ch.lastCheckTime}
                      </span>
                    </div>

                    <div className="bg-[#0A0A0D] p-2 rounded-xl border border-white/10">
                      <span className="text-[10px] text-[#8A8F99] block font-sans">النجاح / الأخطاء</span>
                      <span className="font-bold text-[#D4D7DE]">
                        <span className="text-[#F5F6F8]">{ch.successCount}</span> / <span className="text-[#8A8F99]">{ch.errorCount}</span>
                      </span>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  {ch.activeProvider.type !== 'primary' && (
                    <div className="mt-3 pt-2 flex items-center justify-between text-xs">
                      <span className="text-[#D4D7DE] text-[11px]">تم استخدام المحرك الاحتياطي تلقائياً</span>
                      <button
                        onClick={() => healthCheckService.resetProviderToPrimary(ch.channelKey)}
                        className="text-[11px] font-bold text-[#F5F6F8] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        إعادة فحص المزود الرئيسي
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Smart Cache & System Memory Section */}
          <div className="p-4 rounded-2xl bg-[#111115] border border-white/10">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#D4D7DE]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#8A8F99]">
                  الذاكرة المؤقتة الذكية (Smart InMemory Cache)
                </h3>
              </div>
              <button
                onClick={() => cacheService.clear()}
                className="text-[11px] font-bold text-[#8A8F99] hover:text-[#F5F6F8] flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                تفريغ الكاش (Clear Cache)
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {cacheStats.length === 0 ? (
                <span className="text-xs text-[#8A8F99] italic">لا توجد عناصر مخزنة حالياً في الكاش.</span>
              ) : (
                cacheStats.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0A0A0D] border border-white/10 text-xs font-mono"
                  >
                    <span className="font-bold text-[#D4D7DE]">{item.key}:</span>
                    <span className="text-[#8A8F99]">{item.ageSeconds}s ago</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded ${
                        item.isStale
                          ? 'bg-[#17171D] text-[#B0B5BF]'
                          : 'bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8]'
                      }`}
                    >
                      {item.isStale ? 'Stale' : 'Fresh'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Realtime System Logs Feed */}
          <div className="p-4 rounded-2xl bg-[#050506] text-[#D4D7DE] font-mono text-xs border border-white/10">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-[#D4D7DE]" />
                <span className="font-bold font-sans text-[#F5F6F8] text-sm">سجل العمليات والأخطاء المباشر (Real-time Logs)</span>
              </div>

              {/* Log Filters */}
              <div className="flex items-center gap-1 bg-[#111115] border border-white/10 p-1 rounded-lg text-[10px] font-sans">
                <button
                  onClick={() => setLogFilter('all')}
                  className={`px-2 py-0.5 rounded font-bold transition-colors cursor-pointer ${
                    logFilter === 'all' ? 'bg-[#C9A24B] text-[#050506]' : 'text-[#8A8F99] hover:text-[#F5F6F8]'
                  }`}
                >
                  الكل ({logs.length})
                </button>
                <button
                  onClick={() => setLogFilter('error')}
                  className={`px-2 py-0.5 rounded font-bold transition-colors cursor-pointer ${
                    logFilter === 'error' ? 'bg-[#17171D] text-[#F5F6F8] border border-white/30' : 'text-[#8A8F99] hover:text-[#F5F6F8]'
                  }`}
                >
                  الأخطاء ({logs.filter((l) => l.level === 'error').length})
                </button>
                <button
                  onClick={() => setLogFilter('warn')}
                  className={`px-2 py-0.5 rounded font-bold transition-colors cursor-pointer ${
                    logFilter === 'warn' ? 'bg-[#C9A24B] text-[#050506]' : 'text-[#8A8F99] hover:text-[#F5F6F8]'
                  }`}
                >
                  تحذيرات
                </button>
              </div>
            </div>

            {/* Log Messages Output Console */}
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {filteredLogs.length === 0 ? (
                <div className="text-[#8A8F99] italic py-4 text-center font-sans">
                  لا توجد سجلات تنطبق على هذا الفلتر.
                </div>
              ) : (
                filteredLogs.map((log) => (
                  <div key={log.id} className="flex items-start gap-2 text-[11px] leading-relaxed">
                    <span className="text-[#8A8F99] shrink-0">[{log.timestamp}]</span>
                    <span
                      className={`font-bold uppercase text-[10px] px-1.5 rounded shrink-0 border ${
                        log.level === 'error'
                          ? 'bg-[#17171D] border-white/25 text-[#F5F6F8]'
                          : log.level === 'warn'
                          ? 'bg-[#17171D] border-[#C9A24B]/35 text-[#D4D7DE]'
                          : 'bg-[#111115] border-white/10 text-[#B0B5BF]'
                      }`}
                    >
                      {log.level}
                    </span>
                    <span className="text-[#D4D7DE] font-bold shrink-0">[{log.source}]</span>
                    <span className="text-[#F5F6F8]">{log.message}</span>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-white/10 bg-[#111115] flex items-center justify-between text-xs text-[#8A8F99]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#D4D7DE]" />
            <span>نظام الحماية والربط المتعدد يعمل بجاهزية 100%</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#17171D] hover:bg-[#1E1E26] border border-white/15 text-[#F5F6F8] font-bold text-xs transition-colors cursor-pointer"
          >
            إغلاق النافذة
          </button>
        </div>

      </div>
    </div>
  );
};
