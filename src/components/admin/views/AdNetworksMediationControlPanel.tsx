import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  History,
  Radio,
  RefreshCw,
  Save,
  ShieldCheck,
  Sliders,
  ToggleLeft,
  ToggleRight,
  AlertTriangle,
} from 'lucide-react';
import { authService } from '../../../services/authService';
import { adminService } from '../../../services/adminService';

interface AdNetworksControlConfig {
  version: number;
  networks: {
    admob: { enabled: boolean; appId: string; role: string };
    meta: { enabled: boolean; appId: string; adapterClass: string; role: string };
    unity: {
      enabled: boolean;
      gameId: string;
      adapterClass: string;
      placements?: {
        banner: string;
        interstitial: string;
        rewarded: string;
      };
      role: string;
    };
  };
  formats: {
    banner: boolean;
    native: boolean;
    interstitial: boolean;
    rewarded: boolean;
    rewardedInterstitial: boolean;
    appOpen: boolean;
  };
  placements: {
    homeBanner: boolean;
    articleInlineNative: boolean;
    communityFeedNative: boolean;
    goldDirectionRewarded: boolean;
    naturalTransitionInterstitial: boolean;
    coldWarmAppOpen: boolean;
  };
  frequencyCaps: {
    interstitialCooldownSec: number;
    interstitialMaxPerSession: number;
    appOpenCooldownSec: number;
    rewardedGraceSec: number;
  };
  premiumAdSuppressionEnabled: boolean;
  updatedAt: string;
  updatedBy: string;
}

interface ProviderTelemetry {
  provider: 'admob' | 'meta' | 'unity';
  requests: number;
  fills: number;
  impressions: number;
  noFills: number;
  errors: number;
  adapterInitErrors: number;
  fillRatePct: number;
  matchRatePct: number;
  avgLatencyMs: number;
  testEventsCount: number;
}

interface AuditEntry {
  id: number;
  actor: string;
  action: string;
  reason: string;
  createdAt: string;
}

interface Props {
  onSuccessToast?: (msg: string) => void;
}

function getAdminHeaders(): Record<string, string> {
  const token = authService.getAuthToken() || adminService.getAdminAuthToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export const AdNetworksMediationControlPanel: React.FC<Props> = ({ onSuccessToast }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [config, setConfig] = useState<AdNetworksControlConfig | null>(null);
  const [telemetry, setTelemetry] = useState<{
    windowHours: number;
    productionByProvider: Record<'admob' | 'meta' | 'unity', ProviderTelemetry>;
    testEventsTotal: number;
    revenueDisclaimer: string;
  } | null>(null);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([]);
  const [reason, setReason] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/ads/networks-config?windowHours=24', {
        headers: getAdminHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      setConfig(data.config);
      setTelemetry(data.telemetry);
      setAuditLog(Array.isArray(data.auditLog) ? data.auditLog : []);
    } catch (e: any) {
      setError(e?.message || 'تعذر تحميل إعدادات شبكات الإعلانات');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleSave = async () => {
    if (!config || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/ads/networks-config', {
        method: 'PUT',
        headers: getAdminHeaders(),
        body: JSON.stringify({
          networks: config.networks,
          formats: config.formats,
          placements: config.placements,
          frequencyCaps: config.frequencyCaps,
          premiumAdSuppressionEnabled: config.premiumAdSuppressionEnabled,
          reason: reason.trim() || 'Admin mediation settings update',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      setConfig(data.config);
      setReason('');
      if (data.auditEntry) {
        setAuditLog((prev) => [data.auditEntry, ...prev].slice(0, 30));
      }
      onSuccessToast?.('تم حفظ إعدادات شبكات الإعلانات الثلاث وتحديث السجل الرقابي بنجاح');
    } catch (e: any) {
      setError(e?.message || 'فشل حفظ الإعدادات');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !config) {
    return (
      <div className="p-6 rounded-3xl bg-[#0A0A0D] border border-white/15 flex items-center gap-3 text-xs text-gray-300">
        <RefreshCw className="w-4 h-4 animate-spin text-[#C9A24B]" />
        <span>جاري تحميل مركز التحكم في شبكات الإعلانات (AdMob + Meta + Unity Ads)...</span>
      </div>
    );
  }

  return (
    <div
      data-testid="admin-three-network-mediation-panel"
      className="rounded-3xl bg-[#0A0A0D] border border-[#C9A24B]/35 p-5 sm:p-6 space-y-6 shadow-2xl"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#C9A24B]/15 border border-[#C9A24B]/40 flex items-center justify-center text-[#DFBE6F] shrink-0">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-black text-white">
                مركز التحكم في شبكات الإعلانات الثلاث (AdMob + Meta + Unity Ads)
              </h2>
              {config && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-mono font-bold">
                  v{config.version}
                </span>
              )}
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              تحكم عن بُعد بتشغيل/إيقاف كل شبكة، الصيغ، حدود التكرار، وإخفاء الإعلانات لمشتركي Premium بدون الحاجة لإصدار Android جديد.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end md:self-auto">
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-gray-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || !config}
            className="px-4 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {config && (
        <>
          {/* Mediation Network Switches */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {(
              [
                {
                  key: 'admob',
                  title: 'Google AdMob (المنسق الرئيسي)',
                  subtitle: `App ID: ${config.networks.admob.appId}`,
                  badge: 'Primary Mediation',
                },
                {
                  key: 'meta',
                  title: 'Meta Audience Network',
                  subtitle: `App ID: ${config.networks.meta.appId}`,
                  badge: 'RTB Bidding',
                },
                {
                  key: 'unity',
                  title: 'Unity Ads Mediation',
                  subtitle: `Game ID: ${config.networks.unity.gameId} | UnityMediationAdapter`,
                  badge: 'In-App Bidding',
                },
              ] as const
            ).map((net) => {
              const currentNetwork = config.networks[net.key];
              if (!currentNetwork) return null;
              const enabled = currentNetwork.enabled;
              const stats = telemetry?.productionByProvider?.[net.key];
              return (
                <div
                  key={net.key}
                  className={`p-4 rounded-2xl border transition ${
                    enabled
                      ? 'bg-[#111218] border-[#C9A24B]/40'
                      : 'bg-[#09090D] border-white/10 opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[#DFBE6F]">
                        {net.badge}
                      </span>
                      <h3 className="text-sm font-black text-white mt-1.5">{net.title}</h3>
                      <p className="text-[11px] font-mono text-gray-400 mt-0.5 break-all">{net.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) =>
                          prev && prev.networks[net.key]
                            ? {
                                ...prev,
                                networks: {
                                  ...prev.networks,
                                  [net.key]: {
                                    ...prev.networks[net.key]!,
                                    enabled: !prev.networks[net.key]!.enabled,
                                  },
                                },
                              }
                            : prev
                        )
                      }
                      className="cursor-pointer shrink-0"
                      aria-label={`Toggle ${net.key}`}
                    >
                      {enabled ? (
                        <ToggleRight className="w-8 h-8 text-emerald-400" />
                      ) : (
                        <ToggleLeft className="w-8 h-8 text-gray-500" />
                      )}
                    </button>
                  </div>

                  {/* Per-Provider Live Telemetry */}
                  {stats && (
                    <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-white/10 text-center">
                      <div className="p-2 rounded-xl bg-black/40">
                        <div className="text-[10px] text-gray-400">الطلبات / التعبئة</div>
                        <div className="text-xs font-mono font-black text-white">
                          {stats.requests}/{stats.fills}
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-black/40">
                        <div className="text-[10px] text-gray-400">Fill Rate</div>
                        <div className="text-xs font-mono font-black text-[#DFBE6F]">
                          {stats.fillRatePct}%
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-black/40">
                        <div className="text-[10px] text-gray-400">زمن الاستجابة</div>
                        <div className="text-xs font-mono font-black text-gray-200">
                          {stats.avgLatencyMs}ms
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Formats + Frequency Caps + Premium Suppression */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[#111218] border border-white/10 space-y-3">
              <div className="flex items-center gap-2 text-xs font-black text-white">
                <Sliders className="w-4 h-4 text-[#DFBE6F]" />
                <span>التحكم في صيغ الإعلانات (Ad Formats)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(
                  [
                    ['banner', 'Banner'],
                    ['native', 'Native'],
                    ['interstitial', 'Interstitial'],
                    ['rewarded', 'Rewarded'],
                    ['rewardedInterstitial', 'Rewarded Inter.'],
                    ['appOpen', 'App Open'],
                  ] as const
                ).map(([key, label]) => {
                  const active = config.formats[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        setConfig((prev) =>
                          prev
                            ? {
                                ...prev,
                                formats: { ...prev.formats, [key]: !prev.formats[key] },
                              }
                            : prev
                        )
                      }
                      className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer transition ${
                        active
                          ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                          : 'bg-black/40 border-white/10 text-gray-400'
                      }`}
                    >
                      <span>{label}</span>
                      <CheckCircle2 className={`w-3.5 h-3.5 ${active ? 'opacity-100' : 'opacity-25'}`} />
                    </button>
                  );
                })}
              </div>

              {/* Premium Suppression */}
              <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#DFBE6F] shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-white">إخفاء جميع الإعلانات لمشتركي Premium</div>
                    <div className="text-[11px] text-gray-400">
                      يوقف AdMob وMeta وUnity Ads وAdSense فوراً طوال مدة الاشتراك الفعال.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setConfig((prev) =>
                      prev
                        ? { ...prev, premiumAdSuppressionEnabled: !prev.premiumAdSuppressionEnabled }
                        : prev
                    )
                  }
                  className="cursor-pointer shrink-0"
                >
                  {config.premiumAdSuppressionEnabled ? (
                    <ToggleRight className="w-8 h-8 text-emerald-400" />
                  ) : (
                    <ToggleLeft className="w-8 h-8 text-gray-500" />
                  )}
                </button>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#111218] border border-white/10 space-y-3">
              <div className="flex items-center gap-2 text-xs font-black text-white">
                <Activity className="w-4 h-4 text-[#DFBE6F]" />
                <span>حدود التكرار وحماية تجربة المستخدم (Frequency Caps)</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-gray-400 block">فترة الانتظار Interstitial (ثانية)</span>
                  <input
                    type="number"
                    min={30}
                    max={1800}
                    value={config.frequencyCaps.interstitialCooldownSec}
                    onChange={(e) =>
                      setConfig((prev) =>
                        prev
                          ? {
                              ...prev,
                              frequencyCaps: {
                                ...prev.frequencyCaps,
                                interstitialCooldownSec: Number(e.target.value) || 180,
                              },
                            }
                          : prev
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-white font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-gray-400 block">الحد الأقصى Interstitial/جلسة</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={config.frequencyCaps.interstitialMaxPerSession}
                    onChange={(e) =>
                      setConfig((prev) =>
                        prev
                          ? {
                              ...prev,
                              frequencyCaps: {
                                ...prev.frequencyCaps,
                                interstitialMaxPerSession: Number(e.target.value) || 6,
                              },
                            }
                          : prev
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-white font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-gray-400 block">فترة الانتظار App Open (ثانية)</span>
                  <input
                    type="number"
                    min={60}
                    max={3600}
                    value={config.frequencyCaps.appOpenCooldownSec}
                    onChange={(e) =>
                      setConfig((prev) =>
                        prev
                          ? {
                              ...prev,
                              frequencyCaps: {
                                ...prev.frequencyCaps,
                                appOpenCooldownSec: Number(e.target.value) || 240,
                              },
                            }
                          : prev
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-white font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-gray-400 block">مهلة حماية بعد Rewarded (ثانية)</span>
                  <input
                    type="number"
                    min={30}
                    max={600}
                    value={config.frequencyCaps.rewardedGraceSec}
                    onChange={(e) =>
                      setConfig((prev) =>
                        prev
                          ? {
                              ...prev,
                              frequencyCaps: {
                                ...prev.frequencyCaps,
                                rewardedGraceSec: Number(e.target.value) || 90,
                              },
                            }
                          : prev
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-white font-mono"
                  />
                </label>
              </div>
              <input
                type="text"
                placeholder="سبب التعديل (يُسجل في سجل التدقيق Audit Log)..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-xs text-white placeholder-gray-500"
              />
            </div>
          </div>

          {/* Honest Telemetry Disclaimer + Recent Audit Log */}
          <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 text-[11px] text-gray-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>
              {telemetry?.revenueDisclaimer ||
                'القياسات تعكس أحداث SDK الحقيقية فقط (مع فصل إعلانات الاختبار). الأرباح المالية الفعلية وeCPM تُراجع مباشرة في لوحات AdMob وMeta وUnity Ads.'}
            </span>
            <span className="font-mono text-gray-500 shrink-0">
              Test Events (24h): {telemetry?.testEventsTotal ?? 0}
            </span>
          </div>

          {auditLog.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-black text-gray-300">
                <History className="w-3.5 h-3.5 text-[#DFBE6F]" />
                <span>آخر تعديلات شبكات الإعلانات (Audit Log)</span>
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {auditLog.slice(0, 6).map((entry) => (
                  <div
                    key={entry.id}
                    className="px-3 py-2 rounded-xl bg-black/40 border border-white/5 text-[11px] flex flex-wrap items-center justify-between gap-2 text-gray-300"
                  >
                    <span>
                      <strong className="text-[#DFBE6F]">{entry.actor}</strong> — {entry.reason}
                    </span>
                    <span className="font-mono text-gray-500">
                      {new Date(entry.createdAt).toLocaleString('ar-EG')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
