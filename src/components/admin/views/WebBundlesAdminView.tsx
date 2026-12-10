import React, { useState, useEffect, useCallback } from 'react';
import {
  Smartphone,
  ShieldCheck,
  RefreshCw,
  UploadCloud,
  RotateCcw,
  PowerOff,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Lock,
  Activity,
  Settings,
  Cpu,
} from 'lucide-react';
import { adminService } from '../../../services/adminService';
import { authService } from '../../../services/authService';

interface OtaReleaseItem {
  id: string;
  version: string;
  channel: string;
  status: 'active' | 'standby' | 'disabled';
  fileName: string;
  sizeBytes: number;
  fileCount: number;
  sha256: string;
  signature: string;
  keyId: string;
  minAndroidVersionCode: number;
  maxAndroidVersionCode: number;
  mandatory: boolean;
  releaseNotesAr: string;
  releaseNotesEn: string;
  publishedAt: string;
  publishedBy: string;
  disabledAt?: string;
  disabledReason?: string;
  installedDevicesCount: number;
  healthyDevicesCount: number;
  failedDevicesCount: number;
  rolledBackDevicesCount: number;
}

interface OtaConfigState {
  emergencyDisableOta: boolean;
  minSupportedAndroidVersionCode: number;
  recommendedAndroidVersionCode: number;
  playStoreUrl: string;
  autoApplyOnIdle: boolean;
  updatedAt: string;
}

interface WebBundlesAdminViewProps {
  onSuccessToast?: (msg: string) => void;
}

function getAuthHeaders(): Record<string, string> {
  const token = authService.getAuthToken() || adminService.getAdminAuthToken() || '';
  return token
    ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    : { 'Content-Type': 'application/json' };
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const WebBundlesAdminView: React.FC<WebBundlesAdminViewProps> = ({ onSuccessToast }) => {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [releases, setReleases] = useState<OtaReleaseItem[]>([]);
  const [config, setConfig] = useState<OtaConfigState>({
    emergencyDisableOta: false,
    minSupportedAndroidVersionCode: 1,
    recommendedAndroidVersionCode: 2,
    playStoreUrl: 'https://play.google.com/store/apps/details?id=com.goldpulselive.app',
    autoApplyOnIdle: true,
    updatedAt: '',
  });
  const [summary, setSummary] = useState({
    activeVersion: 'builtin',
    standbyVersion: 'builtin',
    totalReleases: 0,
    totalTrackedDevices: 0,
    healthyActiveDevices: 0,
  });
  const [signingInfo, setSigningInfo] = useState<{
    algorithm: string;
    curve: string;
    keyId: string;
    source: string;
  } | null>(null);

  // Publish Form
  const [versionInput, setVersionInput] = useState(
    () => `1.1.0-ota.${new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 10)}`
  );
  const [minVcInput, setMinVcInput] = useState<number>(1);
  const [maxVcInput, setMaxVcInput] = useState<number>(0);
  const [mandatoryInput, setMandatoryInput] = useState<boolean>(false);
  const [notesArInput, setNotesArInput] = useState<string>(
    'تحديث واجهة GoldPulse Live وتحسينات الأداء الفورية'
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ota/admin/overview', {
        method: 'GET',
        cache: 'no-store',
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error || `HTTP ${res.status}`);
      }
      setReleases(Array.isArray(json.releases) ? json.releases : []);
      if (json.config) setConfig(json.config);
      if (json.summary) setSummary(json.summary);
      if (json.signingInfo) setSigningInfo(json.signingInfo);
    } catch (e: any) {
      setErrorMsg(e?.message || 'تعذر تحميل بيانات تحديثات OTA');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handlePublishCurrentDist = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ota/admin/publish-dist', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          version: versionInput.trim(),
          minAndroidVersionCode: Number(minVcInput) || 1,
          maxAndroidVersionCode: Number(maxVcInput) || 0,
          mandatory: mandatoryInput,
          releaseNotesAr: notesArInput.trim(),
          activateNow: true,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error || 'فشل نشر حزمة الواجهة');
      }
      onSuccessToast?.(`تم توقيع ونشر حزمة OTA رقم ${json.release.version} بنجاح!`);
      setVersionInput(`1.1.0-ota.${new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 12)}`);
      await loadOverview();
    } catch (e: any) {
      setErrorMsg(e?.message || 'حدث خطأ أثناء إنشاء ونشر الحزمة');
    } finally {
      setBusy(false);
    }
  };

  const handleDisableRelease = async (item: OtaReleaseItem) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/ota/admin/releases/${encodeURIComponent(item.id)}/disable`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ reason: 'disabled_from_admin_panel' }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error || 'فشل إيقاف الإصدار');
      onSuccessToast?.(`تم إيقاف الإصدار ${item.version} وتفعيل التراجع التلقائي للنسخة السليمة.`);
      await loadOverview();
    } catch (e: any) {
      setErrorMsg(e?.message || 'تعذر إيقاف الإصدار');
    } finally {
      setBusy(false);
    }
  };

  const handleActivateRelease = async (item: OtaReleaseItem) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/ota/admin/releases/${encodeURIComponent(item.id)}/activate`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error || 'فشل تفعيل الإصدار');
      onSuccessToast?.(`تم تفعيل الإصدار ${item.version} ليكون الإصدار الحي.`);
      await loadOverview();
    } catch (e: any) {
      setErrorMsg(e?.message || 'تعذر تفعيل الإصدار');
    } finally {
      setBusy(false);
    }
  };

  const handleRollbackPrevious = async (target: 'standby' | 'builtin') => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ota/admin/rollback', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          target,
          reason: target === 'builtin' ? 'emergency_builtin_reset' : 'admin_rollback',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error || 'فشل تنفيذ التراجع');
      onSuccessToast?.(`تم التراجع الفوري إلى: ${json.restoredVersion}`);
      await loadOverview();
    } catch (e: any) {
      setErrorMsg(e?.message || 'تعذر تنفيذ التراجع');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRelease = async (item: OtaReleaseItem) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/ota/admin/releases/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error || 'فشل حذف الحزمة');
      onSuccessToast?.(`تم حذف الحزمة ${item.version}.`);
      await loadOverview();
    } catch (e: any) {
      setErrorMsg(e?.message || 'تعذر حذف الحزمة');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ota/admin/config', {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(config),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error || 'فشل حفظ إعدادات التوافق');
      onSuccessToast?.('تم حفظ إعدادات التوافق وإيقاف الطوارئ بنجاح.');
      await loadOverview();
    } catch (e: any) {
      setErrorMsg(e?.message || 'تعذر حفظ الإعدادات');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 text-right dir-rtl">
      {/* Header */}
      <div className="rounded-3xl bg-[#0A0A0D] border border-white/10 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-2xl bg-[#111115] border border-[#C9A24B]/40 text-[#C9A24B]">
              <Smartphone className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-base sm:text-lg font-black text-[#F5F6F8]">
                إدارة التحديثات الفورية للتطبيق (Self-Hosted Signed OTA Web Bundles)
              </h1>
              <p className="text-xs text-[#8A8F99]">
                تحديث واجهة تطبيق Android تلقائيًا بحزم موقّعة بتشفير ECDSA P-256 + SHA-256 دون تحديث Google Play لتعديلات الواجهة
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRollbackPrevious('standby')}
            className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>الرجوع للإصدار السابق</span>
          </button>

          <button
            type="button"
            disabled={busy || loading}
            onClick={() => void loadOverview()}
            className="px-3.5 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 text-[#F5F6F8] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/40 px-4 py-3 text-xs font-bold text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-4 space-y-1">
          <div className="text-[11px] text-[#8A8F99] font-bold flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>الإصدار النشط حاليًا</span>
          </div>
          <div className="text-base font-black font-mono text-[#F5F6F8] truncate">
            {summary.activeVersion}
          </div>
          <div className="text-[11px] text-[#8A8F99]">
            الاحتياطي: <span className="font-mono text-[#D4D7DE]">{summary.standbyVersion}</span>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-4 space-y-1">
          <div className="text-[11px] text-[#8A8F99] font-bold flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-[#C9A24B]" />
            <span>الأجهزة المتصلة والسليمة</span>
          </div>
          <div className="text-base font-black font-mono text-[#F5F6F8]">
            {summary.healthyActiveDevices} / {summary.totalTrackedDevices}
          </div>
          <div className="text-[11px] text-[#8A8F99]">أجهزة على الإصدار النشط</div>
        </div>

        <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-4 space-y-1">
          <div className="text-[11px] text-[#8A8F99] font-bold flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#C9A24B]" />
            <span>التوقيع المشفّر</span>
          </div>
          <div className="text-sm font-black font-mono text-[#F5F6F8]">
            {signingInfo?.algorithm || 'SHA256withECDSA'}
          </div>
          <div className="text-[11px] text-[#8A8F99] font-mono">
            KeyID: {signingInfo?.keyId || '—'} ({signingInfo?.curve || 'P-256'})
          </div>
        </div>

        <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-4 space-y-1">
          <div className="text-[11px] text-[#8A8F99] font-bold flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>توافق Google Play</span>
          </div>
          <div className="text-sm font-black text-[#F5F6F8]">
            Web Assets فقط (0 Native Binary)
          </div>
          <div className="text-[11px] text-[#8A8F99]">
            حظر تلقائي لـ `.dex`/`.so`/AdSense
          </div>
        </div>
      </div>

      {/* Publish + Compatibility Config Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Publish Current dist/ */}
        <form
          onSubmit={handlePublishCurrentDist}
          className="rounded-3xl bg-[#0A0A0D] border border-white/10 p-5 space-y-3.5 text-xs"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <span className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
              <UploadCloud className="w-4 h-4 text-[#C9A24B]" />
              <span>حزم ونشر بناء الويب الحالي (dist/) للتطبيق</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label className="block text-[#B0B5BF] font-bold mb-1">رقم إصدار الحزمة</label>
              <input
                type="text"
                required
                value={versionInput}
                onChange={(e) => setVersionInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 text-[#F5F6F8] font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-[#B0B5BF] font-bold mb-1">أدنى Android VersionCode</label>
              <input
                type="number"
                min={1}
                value={minVcInput}
                onChange={(e) => setMinVcInput(Number(e.target.value) || 1)}
                className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 text-[#F5F6F8] font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-[#B0B5BF] font-bold mb-1">أقصى VersionCode (0=الكل)</label>
              <input
                type="number"
                min={0}
                value={maxVcInput}
                onChange={(e) => setMaxVcInput(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 text-[#F5F6F8] font-mono text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[#B0B5BF] font-bold mb-1">ملاحظات الإصدار</label>
            <input
              type="text"
              value={notesArInput}
              onChange={(e) => setNotesArInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 text-[#F5F6F8] text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-[#D4D7DE] font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={mandatoryInput}
                onChange={(e) => setMandatoryInput(e.target.checked)}
              />
              <span>تطبيق فوري إلزامي داخل التطبيق</span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2.5 rounded-xl bg-[#C9A24B] hover:brightness-110 text-[#050506] font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <UploadCloud className="w-4 h-4" />
              <span>توقيع ونشر الحزمة الآن</span>
            </button>
          </div>
        </form>

        {/* Global Compatibility & Emergency Controls */}
        <form
          onSubmit={handleSaveConfig}
          className="rounded-3xl bg-[#0A0A0D] border border-white/10 p-5 space-y-3.5 text-xs"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <span className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
              <Settings className="w-4 h-4 text-[#C9A24B]" />
              <span>إعدادات التوافق ومفتاح الإيقاف الطارئ</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[#B0B5BF] font-bold mb-1">
                الحد الأدنى الإلزامي لإصدار Android (versionCode)
              </label>
              <input
                type="number"
                min={1}
                value={config.minSupportedAndroidVersionCode}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    minSupportedAndroidVersionCode: Number(e.target.value) || 1,
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 text-[#F5F6F8] font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-[#B0B5BF] font-bold mb-1">
                الإصدار الموصى به على Google Play
              </label>
              <input
                type="number"
                min={1}
                value={config.recommendedAndroidVersionCode}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    recommendedAndroidVersionCode: Number(e.target.value) || 2,
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 text-[#F5F6F8] font-mono text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[#B0B5BF] font-bold mb-1">رابط Google Play الرسمي</label>
            <input
              type="url"
              value={config.playStoreUrl}
              onChange={(e) => setConfig({ ...config, playStoreUrl: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 text-[#F5F6F8] font-mono text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-rose-300 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={config.emergencyDisableOta}
                onChange={(e) => setConfig({ ...config, emergencyDisableOta: e.target.checked })}
              />
              <span>إيقاف جميع تحديثات OTA مؤقتًا (Emergency Kill Switch)</span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-[#C9A24B]/45 text-[#F5F6F8] font-black text-xs cursor-pointer disabled:opacity-50"
            >
              حفظ الإعدادات
            </button>
          </div>
        </form>
      </div>

      {/* Releases Table */}
      <div className="rounded-3xl bg-[#0A0A0D] border border-white/10 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <h2 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#C9A24B]" />
            <span>سجل إصدارات Web Bundles ({releases.length})</span>
          </h2>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRollbackPrevious('builtin')}
            className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/40 text-[11px] font-bold text-[#D4D7DE] cursor-pointer"
          >
            إرجاع جميع الأجهزة للنسخة المدمجة (Built-in APK)
          </button>
        </div>

        {releases.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#8A8F99] font-bold">
            لا توجد حزم OTA منشورة بعد — يمكنك إنشاء ونشر أول حزمة من النموذج أعلاه بعد بناء `dist/`.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[#8A8F99] text-[11px]">
                  <th className="py-2.5 px-3 font-bold">رقم الإصدار</th>
                  <th className="py-2.5 px-3 font-bold">تاريخ النشر</th>
                  <th className="py-2.5 px-3 font-bold">الحالة</th>
                  <th className="py-2.5 px-3 font-bold">الأجهزة (سليم / فشل / تراجع)</th>
                  <th className="py-2.5 px-3 font-bold">التوافق والحجم</th>
                  <th className="py-2.5 px-3 font-bold">SHA-256</th>
                  <th className="py-2.5 px-3 font-bold">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {releases.map((rel) => {
                  const statusBadge =
                    rel.status === 'active'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      : rel.status === 'standby'
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                      : 'bg-rose-500/15 text-rose-300 border-rose-500/40';
                  const statusLabel =
                    rel.status === 'active'
                      ? 'نشط (Active)'
                      : rel.status === 'standby'
                      ? 'احتياطي (Standby)'
                      : 'متوقف (Disabled)';

                  return (
                    <tr key={rel.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-3 font-mono font-bold text-[#F5F6F8]">
                        <div>{rel.version}</div>
                        <div className="text-[10px] text-[#8A8F99] font-sans font-normal mt-0.5 line-clamp-1">
                          {rel.releaseNotesAr}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[11px] text-[#B0B5BF] font-mono whitespace-nowrap">
                        {new Date(rel.publishedAt).toLocaleString('en-GB', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[10px] font-black ${statusBadge}`}
                        >
                          {statusLabel}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] whitespace-nowrap">
                        <span className="font-black text-[#F5F6F8]">{rel.installedDevicesCount}</span>{' '}
                        <span className="text-[#8A8F99]">
                          ({rel.healthyDevicesCount} / {rel.failedDevicesCount} / {rel.rolledBackDevicesCount})
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[11px] text-[#D4D7DE] font-mono whitespace-nowrap">
                        <div>
                          VC {rel.minAndroidVersionCode}
                          {rel.maxAndroidVersionCode > 0 ? `–${rel.maxAndroidVersionCode}` : '+'}
                        </div>
                        <div className="text-[10px] text-[#8A8F99]">
                          {formatBytes(rel.sizeBytes)} · {rel.fileCount} files
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[10px] text-[#8A8F99]">
                        {rel.sha256.slice(0, 14)}…
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {rel.status !== 'disabled' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDisableRelease(rel)}
                              title="إيقاف الإصدار"
                              className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <PowerOff className="w-3 h-3" />
                              <span>إيقاف</span>
                            </button>
                          )}
                          {rel.status !== 'active' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleActivateRelease(rel)}
                              title="تفعيل هذا الإصدار"
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>تفعيل</span>
                            </button>
                          )}
                          {rel.status !== 'active' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDeleteRelease(rel)}
                              title="حذف الحزمة"
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-[#8A8F99] hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
