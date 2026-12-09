import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Bell,
  CheckCircle2,
  Download,
  GitCompare,
  History,
  KeyRound,
  Lock,
  Megaphone,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { remoteFeatureFlagsService } from '../../../services/remoteFeatureFlagsService';
import {
  ALL_11_ROLES,
  AdminModuleId,
  AdminRoleName,
  MASTER_MODULES_26,
  MASTER_UI,
  PermissionAction,
  masterApiFetch,
} from './masterApiClient';

export type GovernanceTabId =
  | 'market-providers'
  | 'notifications'
  | 'app-downloads'
  | 'ads'
  | 'system-config'
  | 'audit-logs'
  | 'backup-restore'
  | 'roles-permissions';

interface MasterGovernanceAndSecurityViewProps {
  initialTab?: GovernanceTabId;
  onSuccessToast?: (msg: string) => void;
}

const CHANNELS_7 = [
  { id: 'in_app', label: 'داخل المنصة (In-App)' },
  { id: 'web_push', label: 'إشعارات المتصفح (Web Push)' },
  { id: 'trading_signal', label: 'إشارات التداول (Signals)' },
  { id: 'price_alert', label: 'تنبيهات الأسعار (Price Alert)' },
  { id: 'editorial', label: 'النشر التحريري (Editorial)' },
  { id: 'membership', label: 'العضويات والفواتير (Membership)' },
  { id: 'system', label: 'أمان النظام (System)' },
] as const;

const VERSION_DOMAINS = [
  'cms',
  'page_builder',
  'design',
  'navigation',
  'seo',
  'translations',
  'system_config',
] as const;

export const MasterGovernanceAndSecurityView: React.FC<
  MasterGovernanceAndSecurityViewProps
> = ({ initialTab = 'market-providers', onSuccessToast }) => {
  const [activeTab, setActiveTab] = useState<GovernanceTabId>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<boolean>(false);

  // 18. Market Providers & Signals Safety
  const [marketStatus, setMarketStatus] = useState<any>(null);
  const [signalsOverview, setSignalsOverview] = useState<any>(null);
  const [emergencyModal, setEmergencyModal] = useState<{
    emergencyStop: boolean;
    enabled: boolean;
  } | null>(null);

  // 19. Notifications Templates
  const [templates, setTemplates] = useState<any[]>([]);
  const [fcmSecretConfigured, setFcmSecretConfigured] = useState<boolean>(false);

  // 20. App Downloads
  const [appDownloads, setAppDownloads] = useState<any>(null);

  // 21. Ads & Banners
  const [adSlots, setAdSlots] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);

  // 23. System Config & Secrets
  const [platformConfig, setPlatformConfig] = useState<any>(null);
  const [secretsStatus, setSecretsStatus] = useState<any[]>([]);

  // 24. Audit Logs & Versions
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditModuleFilter, setAuditModuleFilter] = useState<string>('');
  const [auditStatusFilter, setAuditStatusFilter] = useState<string>('');
  const [auditSearch, setAuditSearch] = useState<string>('');
  const [versionDomainFilter, setVersionDomainFilter] = useState<string>('design');
  const [versionSnapshots, setVersionSnapshots] = useState<any[]>([]);
  const [versionDiff, setVersionDiff] = useState<string[] | null>(null);
  const [versionRestoreConflict, setVersionRestoreConflict] = useState<{
    id: string;
    message: string;
  } | null>(null);

  // 25. Backup & Restore
  const [backups, setBackups] = useState<any[]>([]);
  const [backupLabel, setBackupLabel] = useState<string>('');
  const [backupPreview, setBackupPreview] = useState<any>(null);
  const [restoreConfirmBackupId, setRestoreConfirmBackupId] = useState<string | null>(null);

  // 26. Roles & Permissions
  const [rbacMatrix, setRbacMatrix] = useState<Record<string, Record<string, PermissionAction[]>>>({});
  const [allActions, setAllActions] = useState<PermissionAction[]>([]);
  const [selectedRole, setSelectedRole] = useState<AdminRoleName>('Admin');
  const [pendingRoleSave, setPendingRoleSave] = useState<{
    role: AdminRoleName;
    module: AdminModuleId;
    actions: PermissionAction[];
  } | null>(null);

  const loadTab = useCallback(async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      if (activeTab === 'market-providers') {
        const [mRes, sRes] = await Promise.allSettled([
          masterApiFetch('/market-providers/status'),
          masterApiFetch('/signals/overview'),
        ]);
        if (mRes.status === 'fulfilled') setMarketStatus(mRes.value);
        if (sRes.status === 'fulfilled') setSignalsOverview(sRes.value);
      } else if (activeTab === 'notifications') {
        const [tRes, secRes] = await Promise.allSettled([
          masterApiFetch<{ templates: any[] }>('/notifications/templates'),
          masterApiFetch<{ secrets: any[] }>('/secrets-status'),
        ]);
        if (tRes.status === 'fulfilled') setTemplates(tRes.value.templates || []);
        if (secRes.status === 'fulfilled') {
          const hasFcm = (secRes.value.secrets || []).some(
            (s) => s.key === 'FIREBASE_SERVICE_ACCOUNT_JSON' && s.configured
          );
          setFcmSecretConfigured(hasFcm);
        }
      } else if (activeTab === 'app-downloads') {
        const res = await masterApiFetch<{ appDownloads: any }>('/app-downloads');
        setAppDownloads(res.appDownloads);
      } else if (activeTab === 'ads') {
        const res = await masterApiFetch<{ adSlots: any[]; banners: any[] }>('/ads');
        setAdSlots(res.adSlots || []);
        setBanners(res.banners || []);
      } else if (activeTab === 'system-config') {
        const [cfgRes, secRes] = await Promise.all([
          masterApiFetch<{ config: any }>('/platform-config'),
          masterApiFetch<{ secrets: any[] }>('/secrets-status'),
        ]);
        setPlatformConfig(cfgRes.config);
        setSecretsStatus(secRes.secrets || []);
      } else if (activeTab === 'audit-logs') {
        const params = new URLSearchParams();
        params.set('limit', '120');
        if (auditModuleFilter.trim()) params.set('module', auditModuleFilter.trim());
        if (auditStatusFilter.trim()) params.set('status', auditStatusFilter.trim());
        if (auditSearch.trim()) params.set('search', auditSearch.trim());
        const [logRes, verRes] = await Promise.all([
          masterApiFetch<{ logs: any[] }>(`/audit-logs?${params.toString()}`),
          masterApiFetch<{ snapshots: any[] }>(
            `/versions?domain=${encodeURIComponent(versionDomainFilter)}`
          ),
        ]);
        setAuditLogs(logRes.logs || []);
        setVersionSnapshots(verRes.snapshots || []);
      } else if (activeTab === 'backup-restore') {
        const res = await masterApiFetch<{ backups: any[] }>('/backups');
        setBackups(res.backups || []);
      } else if (activeTab === 'roles-permissions') {
        const res = await masterApiFetch<{
          matrix: Record<string, Record<string, PermissionAction[]>>;
          actions: PermissionAction[];
        }>('/roles/matrix');
        setRbacMatrix(res.matrix || {});
        setAllActions(res.actions || []);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل بيانات الحوكمة والأمان.');
    } finally {
      setBusy(false);
    }
  }, [activeTab, auditModuleFilter, auditStatusFilter, auditSearch, versionDomainFilter]);

  useEffect(() => {
    void loadTab();
  }, [loadTab]);

  // #18 Emergency Signal Config
  const handleConfirmEmergencySignals = async () => {
    if (!emergencyModal) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await masterApiFetch('/signals/emergency-config', {
        method: 'POST',
        body: emergencyModal,
        confirm: true,
      });
      setEmergencyModal(null);
      onSuccessToast?.('تم تطبيق إعدادات الطوارئ للإشارات (Paper Mode)');
      await loadTab();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تطبيق إعدادات طوارئ الإشارات.');
    } finally {
      setBusy(false);
    }
  };

  // #19 Save Notification Templates
  const handleSaveTemplates = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<{ templates: any[] }>('/notifications/templates', {
        method: 'PUT',
        body: { templates },
      });
      setTemplates(res.templates || []);
      onSuccessToast?.('تم حفظ قوالب الإشعارات بنجاح');
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ قوالب الإشعارات.');
    } finally {
      setBusy(false);
    }
  };

  // #20 Save App Downloads
  const handleSaveDownloads = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appDownloads) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<{ appDownloads: any }>('/app-downloads', {
        method: 'PUT',
        body: appDownloads,
      });
      setAppDownloads(res.appDownloads);
      onSuccessToast?.('تم حفظ روابط وإصدارات التطبيقات');
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ روابط التحميل.');
    } finally {
      setBusy(false);
    }
  };

  // #21 Save Ads & Banners
  const handleSaveAds = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<{ adSlots: any[]; banners: any[] }>('/ads', {
        method: 'PUT',
        body: { adSlots, banners },
      });
      setAdSlots(res.adSlots || []);
      setBanners(res.banners || []);
      onSuccessToast?.('تم حفظ الإعلانات والبنرات ومزامنتها');
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ الإعلانات والبنرات.');
    } finally {
      setBusy(false);
    }
  };

  // #23 Save Platform Config
  const handleSavePlatformConfig = async () => {
    if (!platformConfig) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<{ config: any }>('/platform-config', {
        method: 'PUT',
        body: platformConfig,
      });
      setPlatformConfig(res.config);
      const aiMeta = res.config?.featureFlagAudit?.aiAssistantEnabled;
      remoteFeatureFlagsService.applyAuthoritativeState({
        aiAssistantEnabled: res.config?.featureFlags?.aiAssistantEnabled === true,
        updatedAt: aiMeta?.updatedAt || res.config?.updatedAt || new Date().toISOString(),
        updatedBy: aiMeta?.updatedBy || null,
      });
      onSuccessToast?.('تم حفظ إعدادات النظام وأعلام الميزات');
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ إعدادات النظام.');
    } finally {
      setBusy(false);
    }
  };

  // #23 Instant Unified Remote Feature Flag Toggle for GoldPulse Live AI Assistant (Web & Android)
  const handleToggleAiAssistantFlag = async (nextEnabled: boolean) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<{
        aiAssistantEnabled: boolean;
        updatedAt: string;
        updatedBy: string | null;
        config: any;
      }>('/feature-flags/ai-assistant', {
        method: 'PUT',
        body: { aiAssistantEnabled: nextEnabled },
      });
      if (res.config) {
        setPlatformConfig(res.config);
      }
      remoteFeatureFlagsService.applyAuthoritativeState({
        aiAssistantEnabled: res.aiAssistantEnabled === true,
        updatedAt: res.updatedAt,
        updatedBy: res.updatedBy,
      });
      onSuccessToast?.(
        res.aiAssistantEnabled
          ? 'تم تفعيل المساعد الذكي (ON) على الموقع وتطبيق Android فورًا'
          : 'تم إيقاف وإخفاء المساعد الذكي (OFF) على الموقع وتطبيق Android فورًا'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحديث حالة المساعد الذكي.');
    } finally {
      setBusy(false);
    }
  };

  // #24 Export Audit Logs + Version Diff/Restore
  const handleExportAuditLogs = async () => {
    try {
      const res = await masterApiFetch('/audit-logs/export');
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `goldprice-audit-logs-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onSuccessToast?.('تم تصدير سجل التدقيق بصيغة JSON');
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تصدير السجل.');
    }
  };

  const handleDiffVersion = async (fromId: string) => {
    try {
      const res = await masterApiFetch<{ changes: string[] }>(
        `/versions/diff?domain=${encodeURIComponent(versionDomainFilter)}&fromId=${encodeURIComponent(fromId)}`
      );
      setVersionDiff(res.changes || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر مقارنة النسخ.');
    }
  };

  const handleRestoreVersion = async (id: string, force = false) => {
    setErrorMsg(null);
    try {
      await masterApiFetch(`/versions/${id}/restore`, {
        method: 'POST',
        body: { force },
        confirm: force,
      });
      setVersionRestoreConflict(null);
      onSuccessToast?.('تمت استعادة اللقطة بنجاح');
      await loadTab();
    } catch (err: any) {
      if (err?.status === 409) {
        setVersionRestoreConflict({ id, message: err.message });
      } else {
        setErrorMsg(err?.message || 'تعذر استعادة اللقطة.');
      }
    }
  };

  // #25 Backup & Restore
  const handleCreateBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      await masterApiFetch('/backups', {
        method: 'POST',
        body: { label: backupLabel || undefined },
      });
      setBackupLabel('');
      onSuccessToast?.('تم إنشاء نسخة احتياطية مشفرة بنجاح (AES-256-GCM)');
      await loadTab();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر إنشاء النسخة الاحتياطية.');
    } finally {
      setBusy(false);
    }
  };

  const handlePreviewBackup = async (id: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<{ preview: any }>(`/backups/${id}/preview`);
      setBackupPreview(res.preview);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر فحص النسخة الاحتياطية.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRestoreBackup = async () => {
    if (!restoreConfirmBackupId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<{ restoredFiles: string[]; safetyBackupId?: string }>(
        `/backups/${restoreConfirmBackupId}/restore`,
        {
          method: 'POST',
          body: { createSafetySnapshotFirst: true },
          confirm: true,
        }
      );
      setRestoreConfirmBackupId(null);
      setBackupPreview(null);
      onSuccessToast?.(
        `تمت استعادة ${res.restoredFiles?.length || 0} ملفات مع إنشاء نسخة أمان مسبقة`
      );
      await loadTab();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر استعادة النسخة الاحتياطية.');
    } finally {
      setBusy(false);
    }
  };

  // #26 Roles & Permissions
  const handleToggleRoleAction = (moduleId: AdminModuleId, action: PermissionAction) => {
    if (selectedRole === 'Super Admin') return;
    const current = rbacMatrix[selectedRole]?.[moduleId] || [];
    const next = current.includes(action)
      ? current.filter((a) => a !== action)
      : [...current, action];
    setPendingRoleSave({ role: selectedRole, module: moduleId, actions: next });
  };

  const handleConfirmRoleSave = async () => {
    if (!pendingRoleSave) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<{ matrix: any }>('/roles/permissions', {
        method: 'PUT',
        body: pendingRoleSave,
        confirm: true,
      });
      if (res.matrix) setRbacMatrix(res.matrix);
      setPendingRoleSave(null);
      onSuccessToast?.('تم تحديث صلاحيات الدور وتسجيلها في سجل التدقيق');
    } catch (err: any) {
      setErrorMsg(err?.message || 'تم رفض تعديل الصلاحية بموجب سياسة RBAC.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 text-right dir-rtl">
      {/* Header & Tabs */}
      <div className="flex flex-col gap-3">
        <div>
          <h1 className="text-xl font-black text-[#F5F6F8]">
            الحوكمة والأمان، المزودون، القنوات، النسخ الاحتياطي والصلاحيات
          </h1>
          <p className="text-xs text-[#B0B5BF] mt-0.5">
            مراقبة مزودي الأسعار، أمان الإشارات، قوالب الإشعارات، التطبيقات والإعلانات، المفاتيح، التدقيق، النسخ المشفرة، و11 دوراً.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'market-providers', label: 'المزودون والإشارات (#18)', icon: Radio },
              { id: 'notifications', label: 'الإشعارات (#19)', icon: Bell },
              { id: 'app-downloads', label: 'التطبيقات (#20)', icon: Smartphone },
              { id: 'ads', label: 'الإعلانات (#21)', icon: Megaphone },
              { id: 'system-config', label: 'النظام والمفاتيح (#23)', icon: Settings },
              { id: 'audit-logs', label: 'التدقيق والإصدارات (#24)', icon: History },
              { id: 'backup-restore', label: 'النسخ المشفر (#25)', icon: Archive },
              { id: 'roles-permissions', label: 'الأدوار والصلاحيات (#26)', icon: Users },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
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
      {/* #18 MARKET PROVIDERS & SIGNALS SAFETY */}
      {/* ===================================================================== */}
      {activeTab === 'market-providers' && (
        <div className="space-y-4 text-xs">
          <div className={`${MASTER_UI.cardGoldBorder} p-4 flex flex-wrap items-center justify-between gap-3`}>
            <div className="space-y-1">
              <div className="font-black text-sm text-[#F5F6F8] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" />
                <span>حالة الأمان الإلزامية للإشارات الآلية</span>
              </div>
              <div className="text-[#D4D7DE]">
                الوضع التشغيلي: <strong className="font-mono text-[#F5F6F8]">Paper Mode</strong> • النشر العام التلقائي:{' '}
                <strong className="font-mono text-[#F5F6F8]">Auto-Publish: OFF</strong> (محظور تفعيله من التحكم السريع)
              </div>
            </div>
            {signalsOverview?.config && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setEmergencyModal({
                      emergencyStop: !signalsOverview.config.emergencyStop,
                      enabled: Boolean(signalsOverview.config.enabled),
                    })
                  }
                  className={MASTER_UI.btnGold}
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>
                    {signalsOverview.config.emergencyStop
                      ? 'رفع إيقاف الطوارئ للإشارات'
                      : 'تفعيل إيقاف الطوارئ الفوري'}
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Market Data Providers */}
            <div className={`${MASTER_UI.card} p-4 space-y-3`}>
              <div className="font-black text-sm text-[#F5F6F8] border-b border-white/10 pb-2">
                مزودو بيانات السوق المعتمدون
              </div>
              <div className="space-y-2">
                <div className={`${MASTER_UI.surface} p-3 flex justify-between`}>
                  <span className="text-[#B0B5BF]">الذهب والمعادن الأساسي</span>
                  <span className="font-mono font-bold text-[#F5F6F8]">
                    {marketStatus?.marketProviders?.primaryGold || 'goldapi'}
                  </span>
                </div>
                <div className={`${MASTER_UI.surface} p-3 flex justify-between`}>
                  <span className="text-[#B0B5BF]">العملات الرقمية</span>
                  <span className="font-mono font-bold text-[#F5F6F8]">
                    {marketStatus?.marketProviders?.primaryCrypto || 'binance'}
                  </span>
                </div>
                <div className={`${MASTER_UI.surface} p-3 flex justify-between`}>
                  <span className="text-[#B0B5BF]">أسعار الصرف (FX)</span>
                  <span className="font-mono font-bold text-[#F5F6F8]">
                    {marketStatus?.marketProviders?.fxProvider || 'open_er_api'}
                  </span>
                </div>
                <div className={`${MASTER_UI.surface} p-3 flex justify-between`}>
                  <span className="text-[#B0B5BF]">منع الأرقام الوهمية (allowMockFallback)</span>
                  <span className="font-mono font-bold text-[#F5F6F8]">false (محمي)</span>
                </div>
              </div>
            </div>

            {/* Provider API Keys Masked Status */}
            <div className={`${MASTER_UI.card} p-4 space-y-3`}>
              <div className="font-black text-sm text-[#F5F6F8] border-b border-white/10 pb-2">
                جاهزية مفاتيح مزودي الأسعار (Boolean فقط)
              </div>
              <div className="space-y-2">
                {(marketStatus?.providerKeys || []).map((k: any) => (
                  <div key={k.key} className={`${MASTER_UI.surface} p-3 flex items-center justify-between`}>
                    <span className="font-mono text-[#F5F6F8]">{k.key}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        k.configured
                          ? 'bg-[#C9A24B]/15 border-[#C9A24B]/40 text-[#F5F6F8]'
                          : 'bg-[#111115] border-white/15 text-[#8A8F99]'
                      }`}
                    >
                      {k.configured ? 'Configured' : 'Not Configured'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* #19 NOTIFICATIONS CENTER */}
      {/* ===================================================================== */}
      {activeTab === 'notifications' && (
        <div className="space-y-4 text-xs">
          <div className={`${MASTER_UI.cardGoldBorder} p-4 flex flex-wrap items-center justify-between gap-3`}>
            <div className="space-y-1">
              <div className="font-black text-[#F5F6F8]">
                ملاحظة صريحة حول إشعارات الأجهزة المحمولة (FCM Physical Push)
              </div>
              <div className="text-[#D4D7DE]">
                إرسال إشعارات الدفع الفعلي للأجهزة عبر Firebase Cloud Messaging يتطلب تهيئة{' '}
                <code className="font-mono bg-[#111115] px-1.5 py-0.5 rounded">FIREBASE_SERVICE_ACCOUNT_JSON</code>{' '}
                على الخادم ({fcmSecretConfigured ? 'مهيأ حالياً' : 'غير مهيأ حالياً على البيئة'}).
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setTemplates((prev) => [
                    ...prev,
                    {
                      id: `tpl_${Date.now().toString(36)}`,
                      channel: 'in_app',
                      key: `notice_${prev.length + 1}`,
                      titleAr: 'إشعار جديد',
                      titleEn: 'New Notification',
                      bodyAr: 'نص الإشعار بالعربية...',
                      bodyEn: 'Notification text...',
                      enabled: true,
                      audience: 'all',
                      updatedAt: new Date().toISOString(),
                    },
                  ])
                }
                className={MASTER_UI.btnSecondary}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>قالب جديد</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveTemplates()}
                className={MASTER_UI.btnGold}
              >
                <Save className="w-3.5 h-3.5" />
                <span>حفظ القوالب</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {templates.length === 0 ? (
              <div className={`${MASTER_UI.card} py-10 text-center text-[#8A8F99]`}>
                لا توجد قوالب إشعارات محفوظة بعد. أضف قالباً لإحدى القنوات السبع.
              </div>
            ) : (
              templates.map((tpl, idx) => (
                <div key={tpl.id} className={`${MASTER_UI.card} p-4 space-y-3`}>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
                    <select
                      value={tpl.channel}
                      onChange={(e) => {
                        const next = [...templates];
                        next[idx] = { ...next[idx], channel: e.target.value };
                        setTemplates(next);
                      }}
                      className={MASTER_UI.input}
                    >
                      {CHANNELS_7.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={tpl.key}
                      onChange={(e) => {
                        const next = [...templates];
                        next[idx] = { ...next[idx], key: e.target.value };
                        setTemplates(next);
                      }}
                      placeholder="key"
                      className={`${MASTER_UI.input} font-mono`}
                    />
                    <select
                      value={tpl.audience}
                      onChange={(e) => {
                        const next = [...templates];
                        next[idx] = { ...next[idx], audience: e.target.value };
                        setTemplates(next);
                      }}
                      className={MASTER_UI.input}
                    >
                      <option value="all">الجميع (all)</option>
                      <option value="free">مجاني (free)</option>
                      <option value="pro">برو (pro)</option>
                      <option value="royal">رويال (royal)</option>
                      <option value="admin">الإدارة (admin)</option>
                    </select>
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 cursor-pointer text-[#D4D7DE]">
                        <input
                          type="checkbox"
                          checked={Boolean(tpl.enabled)}
                          onChange={(e) => {
                            const next = [...templates];
                            next[idx] = { ...next[idx], enabled: e.target.checked };
                            setTemplates(next);
                          }}
                        />
                        <span>مفعل</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setTemplates(templates.filter((_, i) => i !== idx))}
                        className={MASTER_UI.btnSubtle}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={tpl.titleAr}
                      onChange={(e) => {
                        const next = [...templates];
                        next[idx] = { ...next[idx], titleAr: e.target.value };
                        setTemplates(next);
                      }}
                      placeholder="العنوان بالعربية"
                      className={MASTER_UI.input}
                    />
                    <input
                      type="text"
                      value={tpl.titleEn}
                      onChange={(e) => {
                        const next = [...templates];
                        next[idx] = { ...next[idx], titleEn: e.target.value };
                        setTemplates(next);
                      }}
                      placeholder="Title (EN)"
                      className={MASTER_UI.input}
                    />
                    <textarea
                      rows={2}
                      value={tpl.bodyAr}
                      onChange={(e) => {
                        const next = [...templates];
                        next[idx] = { ...next[idx], bodyAr: e.target.value };
                        setTemplates(next);
                      }}
                      placeholder="نص الرسالة بالعربية"
                      className={MASTER_UI.input}
                    />
                    <textarea
                      rows={2}
                      value={tpl.bodyEn}
                      onChange={(e) => {
                        const next = [...templates];
                        next[idx] = { ...next[idx], bodyEn: e.target.value };
                        setTemplates(next);
                      }}
                      placeholder="Message body (EN)"
                      className={MASTER_UI.input}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* #20 APP DOWNLOADS */}
      {/* ===================================================================== */}
      {activeTab === 'app-downloads' && appDownloads && (
        <form onSubmit={handleSaveDownloads} className={`${MASTER_UI.card} p-5 space-y-4 text-xs`}>
          <div className="rounded-2xl bg-[#111115] border border-[#C9A24B]/40 p-3.5 flex flex-wrap items-center justify-between gap-2 text-[#D4D7DE]">
            <span>
              لإدارة تحديثات واجهة تطبيق Android التلقائية (OTA Web Bundles الموقّعة بـ ECDSA P-256) ومراقبة عدد الأجهزة والتراجع الفوري، افتح قسم{' '}
              <strong className="text-[#F5F6F8]">تحديثات التطبيق الفورية (OTA)</strong> من القائمة الجانبية.
            </span>
          </div>
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="text-sm font-black text-[#F5F6F8]">
              روابط وإصدارات تطبيقات المنصة (متزامنة مع Public Runtime Config)
            </h2>
            <button type="submit" disabled={busy} className={MASTER_UI.btnGold}>
              <Save className="w-3.5 h-3.5" />
              <span>حفظ التغييرات</span>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(
              [
                { prefix: 'windows', label: 'Windows Desktop' },
                { prefix: 'mac', label: 'macOS Desktop' },
                { prefix: 'android', label: 'Android APK / Play' },
                { prefix: 'ios', label: 'iOS App Store' },
              ] as const
            ).map((plat) => (
              <div key={plat.prefix} className={`${MASTER_UI.surface} p-4 space-y-2.5`}>
                <div className="flex items-center justify-between">
                  <span className="font-black text-[#F5F6F8]">{plat.label}</span>
                  <label className="flex items-center gap-1.5 cursor-pointer text-[#D4D7DE]">
                    <input
                      type="checkbox"
                      checked={Boolean(appDownloads[`${plat.prefix}Enabled`])}
                      onChange={(e) =>
                        setAppDownloads({
                          ...appDownloads,
                          [`${plat.prefix}Enabled`]: e.target.checked,
                        })
                      }
                    />
                    <span>متاح للتحميل</span>
                  </label>
                </div>
                <input
                  type="text"
                  placeholder="رابط التحميل (https://...)"
                  value={appDownloads[`${plat.prefix}Url`] || ''}
                  onChange={(e) =>
                    setAppDownloads({ ...appDownloads, [`${plat.prefix}Url`]: e.target.value })
                  }
                  className={`${MASTER_UI.input} font-mono`}
                />
                <input
                  type="text"
                  placeholder="الإصدار (مثال: 1.2.0)"
                  value={appDownloads[`${plat.prefix}Version`] || ''}
                  onChange={(e) =>
                    setAppDownloads({ ...appDownloads, [`${plat.prefix}Version`]: e.target.value })
                  }
                  className={`${MASTER_UI.input} font-mono`}
                />
              </div>
            ))}
          </div>
        </form>
      )}

      {/* ===================================================================== */}
      {/* #21 ADVERTISING & BANNERS */}
      {/* ===================================================================== */}
      {activeTab === 'ads' && (
        <div className="space-y-4 text-xs">
          <div className={`${MASTER_UI.card} p-4 flex flex-wrap items-center justify-between gap-2`}>
            <h2 className="text-sm font-black text-[#F5F6F8]">
              إدارة المساحات الإعلانية والبنرات الترويجية
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setAdSlots((prev) => [
                    ...prev,
                    {
                      id: `ad_${Date.now().toString(36)}`,
                      name: 'مساحة إعلانية جديدة',
                      placement: 'home_mid',
                      enabled: true,
                      imageUrl: '/assets/goldprice/gold-bullion-weights.png',
                      destination: '/buy-tokens',
                      altText: 'GoldPulse Live Offer',
                    },
                  ])
                }
                className={MASTER_UI.btnSecondary}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>مساحة إعلانية</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setBanners((prev) => [
                    ...prev,
                    {
                      id: `bnr_${Date.now().toString(36)}`,
                      titleAr: 'بنر إعلاني جديد',
                      titleEn: 'New Banner',
                      destination: '/downloads',
                      active: true,
                      placement: 'top',
                    },
                  ])
                }
                className={MASTER_UI.btnSecondary}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>بنر جديد</span>
              </button>
              <button type="button" disabled={busy} onClick={() => void handleSaveAds()} className={MASTER_UI.btnGold}>
                <Save className="w-3.5 h-3.5" />
                <span>حفظ ومزامنة</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Ad Slots */}
            <div className={`${MASTER_UI.card} p-4 space-y-3`}>
              <div className="font-black text-[#F5F6F8] border-b border-white/10 pb-2">
                المساحات الإعلانية ({adSlots.length})
              </div>
              {adSlots.map((slot, idx) => (
                <div key={slot.id} className={`${MASTER_UI.surface} p-3 space-y-2`}>
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={slot.name}
                      onChange={(e) => {
                        const next = [...adSlots];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setAdSlots(next);
                      }}
                      className={MASTER_UI.input}
                    />
                    <input
                      type="checkbox"
                      checked={Boolean(slot.enabled)}
                      onChange={(e) => {
                        const next = [...adSlots];
                        next[idx] = { ...next[idx], enabled: e.target.checked };
                        setAdSlots(next);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setAdSlots(adSlots.filter((_, i) => i !== idx))}
                      className={MASTER_UI.btnSubtle}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={slot.placement}
                      onChange={(e) => {
                        const next = [...adSlots];
                        next[idx] = { ...next[idx], placement: e.target.value };
                        setAdSlots(next);
                      }}
                      placeholder="placement"
                      className={`${MASTER_UI.input} font-mono`}
                    />
                    <input
                      type="text"
                      value={slot.destination || ''}
                      onChange={(e) => {
                        const next = [...adSlots];
                        next[idx] = { ...next[idx], destination: e.target.value };
                        setAdSlots(next);
                      }}
                      placeholder="/buy-tokens"
                      className={`${MASTER_UI.input} font-mono`}
                    />
                  </div>
                  <input
                    type="text"
                    value={slot.imageUrl || ''}
                    onChange={(e) => {
                      const next = [...adSlots];
                      next[idx] = { ...next[idx], imageUrl: e.target.value };
                      setAdSlots(next);
                    }}
                    placeholder="Image URL"
                    className={`${MASTER_UI.input} font-mono`}
                  />
                </div>
              ))}
            </div>

            {/* Banners */}
            <div className={`${MASTER_UI.card} p-4 space-y-3`}>
              <div className="font-black text-[#F5F6F8] border-b border-white/10 pb-2">
                البنرات الترويجية ({banners.length})
              </div>
              {banners.map((bnr, idx) => (
                <div key={bnr.id} className={`${MASTER_UI.surface} p-3 space-y-2`}>
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={bnr.titleAr}
                      onChange={(e) => {
                        const next = [...banners];
                        next[idx] = { ...next[idx], titleAr: e.target.value };
                        setBanners(next);
                      }}
                      className={MASTER_UI.input}
                    />
                    <input
                      type="checkbox"
                      checked={Boolean(bnr.active)}
                      onChange={(e) => {
                        const next = [...banners];
                        next[idx] = { ...next[idx], active: e.target.checked };
                        setBanners(next);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setBanners(banners.filter((_, i) => i !== idx))}
                      className={MASTER_UI.btnSubtle}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={bnr.placement}
                      onChange={(e) => {
                        const next = [...banners];
                        next[idx] = { ...next[idx], placement: e.target.value };
                        setBanners(next);
                      }}
                      className={MASTER_UI.input}
                    >
                      <option value="top">top</option>
                      <option value="home">home</option>
                      <option value="downloads">downloads</option>
                      <option value="signals">signals</option>
                    </select>
                    <input
                      type="text"
                      value={bnr.destination}
                      onChange={(e) => {
                        const next = [...banners];
                        next[idx] = { ...next[idx], destination: e.target.value };
                        setBanners(next);
                      }}
                      placeholder="/downloads"
                      className={`${MASTER_UI.input} font-mono`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* #23 SYSTEM CONFIG, FEATURE FLAGS & MASKED SECRETS STATUS */}
      {/* ===================================================================== */}
      {activeTab === 'system-config' && platformConfig && (
        <div className="space-y-4 text-xs">
          <div className={`${MASTER_UI.card} p-5 space-y-4`}>
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-sm font-black text-[#F5F6F8]">
                أعلام الميزات ووضع الصيانة وحدود العرض
              </h2>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSavePlatformConfig()}
                className={MASTER_UI.btnGold}
              >
                <Save className="w-3.5 h-3.5" />
                <span>حفظ التكوين</span>
              </button>
            </div>

            {/* Unified Remote Feature Flag Card — GoldPulse Live AI Assistant (Web & Android) */}
            {(() => {
              const aiEnabled = platformConfig.featureFlags?.aiAssistantEnabled === true;
              const aiAudit = platformConfig.featureFlagAudit?.aiAssistantEnabled;
              return (
                <div
                  data-testid="admin-ai-assistant-toggle-card"
                  className={`${MASTER_UI.surface} p-4 border ${
                    aiEnabled ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-amber-500/35 bg-amber-500/5'
                  } flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Sparkles className="w-4 h-4 text-[#DFBE6F] shrink-0" />
                      <span className="text-sm font-black text-[#F5F6F8]">
                        AI Assistant (GoldPulse Live) — التحكم المركزي للموقع وتطبيق Android
                      </span>
                      <span
                        data-testid="admin-ai-assistant-status-badge"
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                          aiEnabled
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : 'bg-red-500/15 text-red-300 border-red-500/40'
                        }`}
                      >
                        {aiEnabled ? 'ON — ظاهر ومفعّل' : 'OFF — مخفي ومعطّل'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#AEB4C0]">
                      ينعكس التغيير تلقائيًا على الموقع (Desktop & Mobile) وتطبيق Android المثبت دون تحديث APK، ومستقل تمامًا عن محلل الشارت (GoldPulse Live Chart Analyst).
                    </p>
                    {aiAudit && (
                      <div className="text-[10.5px] text-[#8A8F99] font-mono">
                        آخر تغيير: {aiAudit.updatedAt} • بواسطة: {aiAudit.updatedBy}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    data-testid="admin-ai-assistant-toggle"
                    disabled={busy}
                    onClick={() => void handleToggleAiAssistantFlag(!aiEnabled)}
                    className={`px-4 py-2 rounded-xl font-black text-xs border transition-all cursor-pointer shrink-0 ${
                      aiEnabled
                        ? 'bg-red-500/20 hover:bg-red-500/30 border-red-500/50 text-red-200'
                        : 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-500/50 text-emerald-200'
                    }`}
                  >
                    {aiEnabled ? 'إيقاف المساعد (OFF)' : 'تفعيل المساعد (ON)'}
                  </button>
                </div>
              );
            })()}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {Object.entries(platformConfig.featureFlags || {}).map(([flagKey, flagVal]) => {
                const lockedFalse = flagKey === 'autoSignalsPublicPublishing';
                return (
                  <label
                    key={flagKey}
                    className={`${MASTER_UI.surface} p-3 flex items-center justify-between gap-2 cursor-pointer`}
                  >
                    <span className="font-mono text-[#F5F6F8] truncate">{flagKey}</span>
                    {lockedFalse ? (
                      <span className="text-[10px] font-mono text-[#8A8F99] flex items-center gap-1">
                        <Lock className="w-3 h-3" /> OFF
                      </span>
                    ) : (
                      <input
                        type="checkbox"
                        checked={Boolean(flagVal)}
                        onChange={(e) =>
                          setPlatformConfig({
                            ...platformConfig,
                            featureFlags: {
                              ...platformConfig.featureFlags,
                              [flagKey]: e.target.checked,
                            },
                          })
                        }
                      />
                    )}
                  </label>
                );
              })}
            </div>

            {/* Maintenance Mode */}
            <div className={`${MASTER_UI.surface} p-4 space-y-2.5`}>
              <label className="flex items-center gap-2 font-black text-[#F5F6F8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(platformConfig.maintenanceMode?.enabled)}
                  onChange={(e) =>
                    setPlatformConfig({
                      ...platformConfig,
                      maintenanceMode: {
                        ...platformConfig.maintenanceMode,
                        enabled: e.target.checked,
                      },
                    })
                  }
                />
                <span>تفعيل وضع الصيانة المجدولة (Maintenance Mode)</span>
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={platformConfig.maintenanceMode?.messageAr || ''}
                  onChange={(e) =>
                    setPlatformConfig({
                      ...platformConfig,
                      maintenanceMode: {
                        ...platformConfig.maintenanceMode,
                        messageAr: e.target.value,
                      },
                    })
                  }
                  className={MASTER_UI.input}
                />
                <input
                  type="text"
                  value={platformConfig.maintenanceMode?.messageEn || ''}
                  onChange={(e) =>
                    setPlatformConfig({
                      ...platformConfig,
                      maintenanceMode: {
                        ...platformConfig.maintenanceMode,
                        messageEn: e.target.value,
                      },
                    })
                  }
                  className={MASTER_UI.input}
                />
              </div>
            </div>

            {/* Display Limits */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {Object.entries(platformConfig.displayLimits || {}).map(([limKey, limVal]) => (
                <div key={limKey} className="space-y-1">
                  <label className="font-mono text-[#B0B5BF]">{limKey}</label>
                  <input
                    type="number"
                    value={Number(limVal)}
                    onChange={(e) =>
                      setPlatformConfig({
                        ...platformConfig,
                        displayLimits: {
                          ...platformConfig.displayLimits,
                          [limKey]: Number(e.target.value),
                        },
                      })
                    }
                    className={`${MASTER_UI.input} font-mono`}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Masked Secrets Status (Boolean Only) */}
          <div className={`${MASTER_UI.card} p-4 space-y-3`}>
            <div className="flex items-center gap-2 font-black text-sm text-[#F5F6F8] border-b border-white/10 pb-2">
              <KeyRound className="w-4 h-4" />
              <span>حالة مفاتيح البيئة السرية (مقنّعة — Boolean Configured فقط)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {secretsStatus.map((sec) => (
                <div
                  key={sec.key}
                  className={`${MASTER_UI.surface} p-2.5 flex items-center justify-between gap-2`}
                >
                  <div>
                    <div className="font-mono font-bold text-[#F5F6F8]">{sec.key}</div>
                    <div className="text-[10px] text-[#8A8F99]">{sec.category}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                      sec.configured
                        ? 'bg-[#C9A24B]/15 border-[#C9A24B]/40 text-[#F5F6F8]'
                        : 'bg-[#111115] border-white/15 text-[#8A8F99]'
                    }`}
                  >
                    {sec.configured ? 'true' : 'false'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* #24 SECURITY AUDIT LOGS & VERSION ROLLBACK */}
      {/* ===================================================================== */}
      {activeTab === 'audit-logs' && (
        <div className="space-y-4 text-xs">
          {/* Audit Filter & Export */}
          <div className={`${MASTER_UI.card} p-4 space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <span className="text-sm font-black text-[#F5F6F8]">سجل التدقيق الأمني الشامل</span>
              <button
                type="button"
                onClick={() => void handleExportAuditLogs()}
                className={MASTER_UI.btnGold}
              >
                <Download className="w-3.5 h-3.5" />
                <span>تصدير JSON</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="بحث بالبريد أو الإجراء..."
                className={MASTER_UI.input}
              />
              <input
                type="text"
                value={auditModuleFilter}
                onChange={(e) => setAuditModuleFilter(e.target.value)}
                placeholder="الوحدة (cms_articles / design_theme)"
                className={`${MASTER_UI.input} font-mono`}
              />
              <select
                value={auditStatusFilter}
                onChange={(e) => setAuditStatusFilter(e.target.value)}
                className={MASTER_UI.input}
              >
                <option value="">كل الحالات</option>
                <option value="success">success</option>
                <option value="denied">denied</option>
                <option value="failed">failed</option>
              </select>
              <button type="button" onClick={() => void loadTab()} className={MASTER_UI.btnSecondary}>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>تحديث السجل</span>
              </button>
            </div>

            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-right">
                <thead className="bg-[#111115] border-b border-white/10 text-[#B0B5BF]">
                  <tr>
                    <th className="py-2 px-3">التوقيت</th>
                    <th className="py-2 px-3">المسؤول / الدور</th>
                    <th className="py-2 px-3">الوحدة</th>
                    <th className="py-2 px-3">الإجراء</th>
                    <th className="py-2 px-3">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#111115]">
                      <td className="py-2 px-3 font-mono text-[10px] text-[#B0B5BF]">
                        {new Date(log.timestamp).toLocaleString('ar-EG')}
                      </td>
                      <td className="py-2 px-3 font-mono text-[#F5F6F8]">
                        {log.actorEmail} ({log.actorRole})
                      </td>
                      <td className="py-2 px-3 font-mono text-[#D4D7DE]">{log.module}</td>
                      <td className="py-2 px-3 font-mono text-[#F5F6F8]">{log.action}</td>
                      <td className="py-2 px-3 font-mono">{log.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Domain Version History & Rollback */}
          <div className={`${MASTER_UI.card} p-4 space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
              <span className="text-sm font-black text-[#F5F6F8]">
                سجل الإصدارات والمقارنة والاستعادة حسب النطاق
              </span>
              <select
                value={versionDomainFilter}
                onChange={(e) => setVersionDomainFilter(e.target.value)}
                className={`${MASTER_UI.input} max-w-[200px] font-mono`}
              >
                {VERSION_DOMAINS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            {versionRestoreConflict && (
              <div className="p-3 rounded-xl bg-[#111115] border border-[#C9A24B]/45 space-y-2">
                <div className="font-bold text-[#F5F6F8]">{versionRestoreConflict.message}</div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleRestoreVersion(versionRestoreConflict.id, true)}
                    className={MASTER_UI.btnGold}
                  >
                    تأكيد الاستعادة القسرية (CONFIRM)
                  </button>
                  <button
                    type="button"
                    onClick={() => setVersionRestoreConflict(null)}
                    className={MASTER_UI.btnSecondary}
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            )}

            {versionDiff !== null && (
              <div className={`${MASTER_UI.surface} p-3 space-y-1`}>
                <div className="flex items-center justify-between font-bold text-[#F5F6F8]">
                  <span>الفروقات المسجلة</span>
                  <button type="button" onClick={() => setVersionDiff(null)}>
                    <X className="w-3.5 h-3.5 text-[#8A8F99]" />
                  </button>
                </div>
                {versionDiff.length === 0 ? (
                  <div className="text-[#8A8F99]">لا توجد اختلافات عن النسخة الحالية.</div>
                ) : (
                  versionDiff.map((line, i) => (
                    <div key={i} className="font-mono text-[11px] text-[#D4D7DE]">
                      • {line}
                    </div>
                  ))
                )}
              </div>
            )}

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {versionSnapshots.map((snap) => (
                <div
                  key={snap.id}
                  className={`${MASTER_UI.surface} p-3 flex flex-wrap items-center justify-between gap-2`}
                >
                  <div>
                    <div className="font-bold text-[#F5F6F8]">
                      v{snap.versionNumber} — {snap.summary}
                    </div>
                    <div className="font-mono text-[10px] text-[#8A8F99]">
                      {snap.actorEmail} • {new Date(snap.createdAt).toLocaleString('ar-EG')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDiffVersion(snap.id)}
                      className={MASTER_UI.btnSubtle}
                    >
                      <GitCompare className="w-3.5 h-3.5" />
                      <span>مقارنة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRestoreVersion(snap.id, false)}
                      className={MASTER_UI.btnSubtle}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>استعادة</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* #25 BACKUP & RESTORE CENTER */}
      {/* ===================================================================== */}
      {activeTab === 'backup-restore' && (
        <div className="space-y-4 text-xs">
          <form onSubmit={handleCreateBackup} className={`${MASTER_UI.cardGoldBorder} p-4 space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-black text-[#F5F6F8]">
                  مركز النسخ الاحتياطي المشفر (AES-256-GCM + SHA-256)
                </h2>
                <p className="text-[#D4D7DE] mt-0.5">
                  يشمل ملفات المحتوى والتصميم والقوائم والتكوين فقط — ويستثني بصرامة بيانات المستخدمين والمدفوعات والاشتراكات والمفاتيح والإشارات.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={backupLabel}
                onChange={(e) => setBackupLabel(e.target.value)}
                placeholder="تسمية النسخة (مثال: Pre-Release CMS Snapshot)"
                className={`${MASTER_UI.input} flex-1 min-w-[240px]`}
              />
              <button type="submit" disabled={busy} className={MASTER_UI.btnGold}>
                <Archive className="w-3.5 h-3.5" />
                <span>إنشاء نسخة مشفرة الآن</span>
              </button>
            </div>
          </form>

          {backupPreview && (
            <div className={`${MASTER_UI.card} p-4 space-y-3`}>
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <div className="font-black text-[#F5F6F8]">
                  معاينة الاستعادة وفحص البصمة: {backupPreview.label}
                </div>
                <button type="button" onClick={() => setBackupPreview(null)}>
                  <X className="w-4 h-4 text-[#8A8F99]" />
                </button>
              </div>
              <div className="font-mono text-[10px] text-[#B0B5BF] break-all">
                SHA-256: {backupPreview.manifestSha256}
              </div>
              <div className="space-y-1.5">
                {(backupPreview.files || []).map((f: any) => (
                  <div
                    key={f.fileName}
                    className={`${MASTER_UI.surface} p-2.5 flex items-center justify-between font-mono text-[11px]`}
                  >
                    <span className="text-[#F5F6F8]">{f.fileName}</span>
                    <span className="text-[#B0B5BF]">
                      {f.status} • backup: {f.backupRecordCount} vs local: {f.localRecordCount}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setRestoreConfirmBackupId(backupPreview.backupId)}
                  className={MASTER_UI.btnGold}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>تنفيذ الاستعادة الآمنة (CONFIRM)</span>
                </button>
              </div>
            </div>
          )}

          <div className={`${MASTER_UI.card} p-4 space-y-2.5`}>
            <div className="font-black text-[#F5F6F8] border-b border-white/10 pb-2">
              النسخ الاحتياطية المتوفرة ({backups.length})
            </div>
            {backups.length === 0 ? (
              <div className="py-8 text-center text-[#8A8F99]">لا توجد نسخ احتياطية مشفرة بعد.</div>
            ) : (
              backups.map((b) => (
                <div
                  key={b.id}
                  className={`${MASTER_UI.surface} p-3 flex flex-wrap items-center justify-between gap-2`}
                >
                  <div>
                    <div className="font-black text-[#F5F6F8]">{b.label}</div>
                    <div className="font-mono text-[10px] text-[#8A8F99]">
                      {b.id} • {b.fileCount} files • {Math.max(1, Math.round(b.encryptedSizeBytes / 1024))} KB •{' '}
                      {new Date(b.createdAt).toLocaleString('ar-EG')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handlePreviewBackup(b.id)}
                      className={MASTER_UI.btnSecondary}
                    >
                      معاينة الفروقات والبصمة
                    </button>
                    <button
                      type="button"
                      onClick={() => setRestoreConfirmBackupId(b.id)}
                      className={MASTER_UI.btnGold}
                    >
                      استعادة
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* #26 ROLES & PERMISSIONS (11 ROLES × 26 MODULES) */}
      {/* ===================================================================== */}
      {activeTab === 'roles-permissions' && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* 11 Roles List */}
            <div className={`${MASTER_UI.card} lg:col-span-4 p-3 space-y-2`}>
              <div className="font-black text-[#F5F6F8] px-2 py-1 border-b border-white/10">
                الأدوار الإدارية المعتمدة (11 دوراً)
              </div>
              {ALL_11_ROLES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRole(r.id)}
                  className={`w-full text-right p-2.5 rounded-xl border transition-all cursor-pointer ${
                    selectedRole === r.id ? MASTER_UI.pillActive : MASTER_UI.pillInactive
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-black text-[#F5F6F8]">{r.labelAr}</span>
                    {r.id === 'Super Admin' && <Lock className="w-3.5 h-3.5 text-[#D4D7DE]" />}
                  </div>
                  <div className="text-[10px] text-[#8A8F99] mt-0.5">{r.descriptionAr}</div>
                </button>
              ))}
            </div>

            {/* 26 Modules × Actions Matrix */}
            <div className={`${MASTER_UI.card} lg:col-span-8 p-4 space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                <span className="font-black text-sm text-[#F5F6F8]">
                  مصفوفة صلاحيات الدور: {selectedRole}
                </span>
                {selectedRole === 'Super Admin' && (
                  <span className="px-2.5 py-1 rounded-full bg-[#17171D] border border-[#C9A24B]/40 text-[#F5F6F8] font-bold flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>دور Super Admin محمي من التعديل أو الإضعاف</span>
                  </span>
                )}
              </div>

              <div className="overflow-x-auto max-h-[65vh]">
                <table className="w-full text-right">
                  <thead className="bg-[#111115] border-b border-white/10 text-[#B0B5BF]">
                    <tr>
                      <th className="py-2 px-2">الوحدة (26)</th>
                      {allActions.map((act) => (
                        <th key={act} className="py-2 px-1.5 text-center font-mono text-[10px]">
                          {act}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {MASTER_MODULES_26.map((mod) => {
                      const roleActions = rbacMatrix[selectedRole]?.[mod.moduleId] || [];
                      return (
                        <tr key={mod.moduleId} className="hover:bg-[#111115]">
                          <td className="py-2 px-2">
                            <div className="font-bold text-[#F5F6F8]">
                              #{mod.num} {mod.labelAr}
                            </div>
                            <div className="font-mono text-[9px] text-[#8A8F99]">{mod.moduleId}</div>
                          </td>
                          {allActions.map((act) => {
                            const has = roleActions.includes(act);
                            return (
                              <td key={act} className="py-2 px-1.5 text-center">
                                <input
                                  type="checkbox"
                                  disabled={selectedRole === 'Super Admin'}
                                  checked={has}
                                  onChange={() => handleToggleRoleAction(mod.moduleId, act)}
                                  className="cursor-pointer disabled:opacity-60"
                                />
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Emergency Signal Dialog */}
      {emergencyModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl">
          <div className="bg-[#0A0A0D] border border-[#C9A24B]/45 rounded-2xl w-full max-w-md p-5 space-y-4 text-xs">
            <div className="flex items-center gap-2 text-sm font-black text-[#F5F6F8]">
              <ShieldAlert className="w-4 h-4" />
              <span>تأكيد التحكم الطارئ في محرك الإشارات</span>
            </div>
            <p className="text-[#D4D7DE] leading-relaxed">
              هل تؤكد تحديث حالة إيقاف الطوارئ إلى{' '}
              <strong className="font-mono">{String(emergencyModal.emergencyStop)}</strong> مع بقاء المنصة في وضع{' '}
              <strong className="font-mono">Paper Mode (Auto-Publish: OFF)</strong>؟
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEmergencyModal(null)}
                className={MASTER_UI.btnSecondary}
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmEmergencySignals()}
                className={MASTER_UI.btnGold}
              >
                تأكيد التنفيذ (CONFIRM)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Backup Restore Dialog */}
      {restoreConfirmBackupId && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl">
          <div className="bg-[#0A0A0D] border border-[#C9A24B]/45 rounded-2xl w-full max-w-md p-5 space-y-4 text-xs">
            <div className="flex items-center gap-2 text-sm font-black text-[#F5F6F8]">
              <Archive className="w-4 h-4" />
              <span>تأكيد الاستعادة المعزولة من النسخة المشفرة</span>
            </div>
            <p className="text-[#D4D7DE] leading-relaxed">
              سيتم استعادة ملفات CMS والإعدادات فقط من النسخة{' '}
              <strong className="font-mono">{restoreConfirmBackupId}</strong> مع إنشاء نسخة أمان مسبقة تلقائياً، ولن يتم المساس ببيانات المستخدمين أو المدفوعات أو المفاتيح السرية.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRestoreConfirmBackupId(null)}
                className={MASTER_UI.btnSecondary}
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmRestoreBackup()}
                className={MASTER_UI.btnGold}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>تأكيد الاستعادة (CONFIRM)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Role Permission Edit Dialog */}
      {pendingRoleSave && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl">
          <div className="bg-[#0A0A0D] border border-[#C9A24B]/45 rounded-2xl w-full max-w-md p-5 space-y-4 text-xs">
            <div className="flex items-center gap-2 text-sm font-black text-[#F5F6F8]">
              <ShieldCheck className="w-4 h-4" />
              <span>تأكيد تعديل مصفوفة الصلاحيات (RBAC)</span>
            </div>
            <p className="text-[#D4D7DE] leading-relaxed">
              تعديل صلاحيات الدور <strong className="font-mono">{pendingRoleSave.role}</strong> على وحدة{' '}
              <strong className="font-mono">{pendingRoleSave.module}</strong> إلى:{' '}
              <span className="font-mono">
                [{pendingRoleSave.actions.join(', ') || 'بدون صلاحيات'}]
              </span>
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingRoleSave(null)}
                className={MASTER_UI.btnSecondary}
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmRoleSave()}
                className={MASTER_UI.btnGold}
              >
                تأكيد التعديل (CONFIRM)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
