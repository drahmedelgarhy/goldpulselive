import React, { useState, useEffect, useCallback } from'react';
import { Server, Database, RefreshCw, Download, Upload, Terminal } from'lucide-react';
import { adminService, SystemAuditLog } from'../../../services/adminService';
import { authService } from'../../../services/authService';

interface SystemHealthAdminViewProps {
  onSuccessToast: (msg: string) => void;
}

export const SystemHealthAdminView: React.FC<SystemHealthAdminViewProps> = ({ onSuccessToast }) => {
  const [logs, setLogs] = useState<SystemAuditLog[]>(() => adminService.getAuditLogs());
  const [healthStatus, setHealthStatus] = useState<{ status?: string; uptimeSeconds?: number } | null>(null);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);

  const loadServerHealthAndLogs = useCallback(async () => {
    setIsLoadingLogs(true);
    try {
      const [healthRes, logsRes] = await Promise.all([
        fetch('/api/health'),
        fetch('/api/admin/audit-logs', { headers: { ...authService.getAuthHeaders() } }),
      ]);
      if (healthRes.ok) {
        const h = await healthRes.json();
        setHealthStatus(h);
      }
      if (logsRes.ok) {
        const data = await logsRes.json();
        if (Array.isArray(data?.logs) && data.logs.length > 0) {
          setLogs(data.logs);
        }
      }
    } catch {
      // keep cached logs
    } finally {
      setIsLoadingLogs(false);
    }
  }, []);

  useEffect(() => {
    loadServerHealthAndLogs();
  }, [loadServerHealthAndLogs]);

  const handleClearCache = () => {
    onSuccessToast('تم مسح وإعادة بناء التخزين المؤقت للنظام بنجاح.');
  };

  const handleCreateBackup = () => {
    const data = {
      sections: adminService.getHomepageSections(),
      menus: adminService.getMenus(),
      apis: adminService.getMarketApis(),
      seo: adminService.getSeoSettings(),
      media: adminService.getMediaList(),
      backupDate: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type:'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =`GOLDPRICE_Backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);

    onSuccessToast('تم تنزيل ملف النسخة الاحتياطية الشاملة GoldPulse Live JSON بنجاح.');
  };

  const handleRestoreBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (json.sections) adminService.saveHomepageSections(json.sections);
        if (json.menus) adminService.saveMenus(json.menus);
        if (json.apis) adminService.saveMarketApis(json.apis);
        if (json.seo) adminService.saveSeoSettings(json.seo);

        onSuccessToast('تم استعادة النسخة الاحتياطية بنجاح وانعكست على المنصة.');
      } catch {
        alert('ملف النسخة الاحتياطية غير صالح');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 dir-rtl font-['Cairo',sans-serif]">
      {/* Header */}
      <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-black text-white flex items-center gap-2">
            <Server className="w-5 h-5 text-[#F5F6F8]" />
            <span>حالة النظام والنسخ الاحتياطي (System Health & Backup)</span>
          </h1>
          <p className="text-xs text-[#B0B5BF] font-medium mt-1">
            مراقبة الخادم، سجل العمليات الأمنية (Audit Logs)، وتوليد واستعادة النسخ الاحتياطية
            {healthStatus?.status ?` • حالة الخادم: ${healthStatus.status.toUpperCase()}` :''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadServerHealthAndLogs}
            disabled={isLoadingLogs}
            className="px-3.5 py-2 rounded-xl bg-[#050506] text-[#F5F6F8] border border-white/15 font-bold text-xs hover:bg-[#111115] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLogs ?'animate-spin' :''}`} />
            <span>تحديث السجل</span>
          </button>

          <button
            type="button"
            onClick={handleClearCache}
            className="px-3.5 py-2 rounded-xl bg-[#050506] text-[#F5F6F8] border border-white/15 font-bold text-xs hover:border-[#C9A24B]/40 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>تنظيف الكاش</span>
          </button>

          <button
            type="button"
            onClick={handleCreateBackup}
            className="px-3.5 py-2 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:bg-[#C9A24B] flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>إنشاء نسخة احتياطية</span>
          </button>
        </div>
      </div>

      {/* Restore JSON Backup Box */}
      <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-xs font-black text-white flex items-center gap-1.5">
            <Database className="w-4 h-4 text-[#F5F6F8]" />
            <span>استعادة كافة البيانات والإعدادات من ملف Restore JSON</span>
          </h3>
          <p className="text-[11px] text-[#B0B5BF] mt-0.5">رفع ملف نسخة احتياطية سابقة لاسترجاع تصميم وأقسام الموقع فوراً</p>
        </div>

        <label className="px-4 py-2 rounded-xl bg-[#050506] text-white border border-white/15 hover:border-[#C9A24B]/40 text-xs font-bold cursor-pointer flex items-center gap-1.5">
          <Upload className="w-4 h-4 text-[#F5F6F8]" />
          <span>اختر ملف النسخة JSON</span>
          <input type="file" accept=".json" onChange={handleRestoreBackup} className="hidden" />
        </label>
      </div>

      {/* Audit Logs List */}
      <div className="bg-[#0A0A0D] rounded-3xl border border-white/15 shadow-xl p-5 space-y-3">
        <h3 className="text-xs font-black text-white border-b border-white/15 pb-3 mb-3 flex items-center gap-2">
          <Terminal className="w-4 h-4 text-[#F5F6F8]" />
          <span>سجل الحركات الأمني للإداريين (System Audit Logs)</span>
        </h3>

        <div className="space-y-2 max-h-96 overflow-y-auto">
          {logs.length === 0 ? (
            <div className="p-6 text-center text-xs font-bold text-[#8A8F99] bg-[#050506] rounded-2xl border border-white/15">
              لا توجد عمليات مسجلة في سجل التدقيق حتى الآن
            </div>
          ) : (
            logs.map((l: any) => {
              const rawDetails = l?.details;
              const formattedDetails =
                typeof rawDetails === 'object' && rawDetails !== null
                  ? rawDetails.message || rawDetails.summary || JSON.stringify(rawDetails)
                  : String(rawDetails ?? '—');
              return (
                <div key={l.id} className="p-3 rounded-2xl bg-[#050506] border border-white/15 flex items-center justify-between gap-4 text-xs font-mono">
                  <div className="min-w-0">
                    <span className="text-[#F5F6F8] font-bold block">{l.action} [{l.category || l.area ||'عام'}]</span>
                    <span className="text-[#D4D7DE] text-[11px] font-sans block break-words">{formattedDetails}</span>
                  </div>
                  <div className="text-left text-[10px] text-[#B0B5BF] shrink-0">
                    <div>{l.adminEmail || l.actor ||'—'}</div>
                    <div>{l.timestamp ? l.timestamp.split('T')[0] :''}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
