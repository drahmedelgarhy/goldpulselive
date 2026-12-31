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
  Smartphone,
  ToggleLeft,
  ToggleRight,
  AlertTriangle,
} from 'lucide-react';
import { authService } from '../../../services/authService';
import { adminService } from '../../../services/adminService';

type ProviderKey = 'admob' | 'meta' | 'unity' | 'liftoff' | 'yandex';

interface PlatformAdMobUnitsConfig {
  appOpen: string;
  banner: string;
  interstitial: string;
  rewarded: string;
  rewardedInterstitial: string;
  native1: string;
  native2: string;
  native3: string;
}

interface PlatformYandexUnitsConfig {
  appOpen: string;
  banner: string;
  native: string;
  interstitial: string;
  rewarded: string;
}

interface AdNetworksControlConfig {
  version: number;
  activeMobileOrchestrator: 'admob' | 'yandex' | 'admob_then_yandex';
  iosReviewSafeMode: boolean;
  networks: {
    admob: {
      enabled: boolean;
      appId: string;
      androidAppId: string;
      iosAppId: string;
      pricingFloorPolicy?: string;
      adUnits: {
        android: PlatformAdMobUnitsConfig;
        ios: PlatformAdMobUnitsConfig;
      };
      role: string;
    };
    meta: { enabled: boolean; appId: string; iosAppId?: string; adapterClass: string; role: string };
    unity: {
      enabled: boolean;
      gameId: string;
      iosGameId?: string;
      adapterClass: string;
      placements?: {
        banner: string;
        interstitial: string;
        rewarded: string;
        iosBanner?: string;
        iosInterstitial?: string;
        iosRewarded?: string;
      };
      role: string;
    };
    liftoff?: {
      enabled: boolean;
      appId: string;
      iosAppId?: string;
      adapterClass: string;
      excludeBannerFormat: true;
      role: string;
    };
    yandex?: {
      enabled: boolean;
      ownershipVerified: boolean;
      ssvSupported: false;
      allowUnverifiedTokenRewards: false;
      appId: string;
      iosAppId?: string;
      publisherClientId: string;
      sdkClass: string;
      adUnits: PlatformYandexUnitsConfig;
      iosAdUnits?: PlatformYandexUnitsConfig;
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
    stickyBottomBanner?: boolean;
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
  provider: ProviderKey;
  requests: number;
  fills: number;
  impressions: number;
  noFills: number;
  errors: number;
  adapterInitErrors: number;
  fillRatePct: number;
  matchRatePct: number;
  avgLatencyMs: number;
  estimatedIlrdRevenueUsd?: number;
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
    productionByProvider: Record<ProviderKey, ProviderTelemetry>;
    testEventsTotal: number;
    revenueDisclaimer: string;
  } | null>(null);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([]);
  const [reason, setReason] = useState('');
  const [unitEditorOpen, setUnitEditorOpen] = useState(false);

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
          activeMobileOrchestrator: config.activeMobileOrchestrator || 'admob_then_yandex',
          iosReviewSafeMode: Boolean(config.iosReviewSafeMode),
          networks: config.networks,
          formats: config.formats,
          placements: config.placements,
          frequencyCaps: config.frequencyCaps,
          premiumAdSuppressionEnabled: config.premiumAdSuppressionEnabled,
          reason: reason.trim() || 'Admin 5-network mediation & iOS review safe mode update',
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
      onSuccessToast?.('تم حفظ إعدادات منظومة الإعلانات الخماسية وتحديث السجل الرقابي فوراً');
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
        <span>جاري تحميل مركز التحكم في منظومة المزايدة الخماسية (AdMob + Liftoff + Unity + Meta + Yandex)...</span>
      </div>
    );
  }

  return (
    <div
      data-testid="admin-five-network-mediation-panel"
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
                مركز التحكم في المزايدة الخماسية (AdMob + Liftoff + Unity + Meta + Yandex)
              </h2>
              {config && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-mono font-bold">
                  v{config.version}
                </span>
              )}
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              تحكم حي فوري في منسق Android/iOS الهجين، وضع مراجعة أبل الآمن، الوحدات الإعلانية، وحدود التكرار بدون الحاجة لرفع بناء جديد.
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
          {/* Apple App Review Safe Mode Remote Switch (iosReviewSafeMode) */}
          <div
            data-testid="ios-review-safe-mode-card"
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
              config.iosReviewSafeMode
                ? 'bg-amber-500/10 border-amber-400/40'
                : 'bg-emerald-500/10 border-emerald-500/35'
            }`}
          >
            <div className="flex items-start gap-3">
              <Smartphone
                className={`w-5 h-5 mt-0.5 shrink-0 ${
                  config.iosReviewSafeMode ? 'text-amber-300' : 'text-emerald-400'
                }`}
              />
              <div>
                <div className="text-xs sm:text-sm font-black text-white flex items-center gap-2">
                  <span>وضع مراجعة أبل الآمن لتطبيق الآيفون (`iosReviewSafeMode`)</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      config.iosReviewSafeMode
                        ? 'bg-amber-400/20 text-amber-200'
                        : 'bg-emerald-400/20 text-emerald-200'
                    }`}
                  >
                    {config.iosReviewSafeMode ? 'مفعّل للمراجعة الآمنة' : 'إنتاج كامل (Full eCPM)'}
                  </span>
                </div>
                <p className="text-[11px] text-gray-300 mt-1 leading-relaxed">
                  {config.iosReviewSafeMode
                    ? 'نشط الآن: يوقف إعلان App Open عند أول فتح بارد (Cold-Start) على الآيفون ويخفف وتيرة الإعلانات الكاملة لضمان اجتياز مراجعة Apple (Guideline 2.5.18 / 4.0) من أول مرة. فور قبول أبل للتحديث، أغلق هذا المفتاح لتفعيل القوة الكاملة في نفس الثانية بدون رفع IPA جديد.'
                    : 'القوة الإنتاجية الكاملة للآيفون نشطة: يعمل Cold-Start App Open فوراً (0ms) مع كامل مجموعات المزايدة والانتقالات الطبيعية.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setConfig((prev) =>
                  prev ? { ...prev, iosReviewSafeMode: !prev.iosReviewSafeMode } : prev
                )
              }
              className="cursor-pointer shrink-0 self-end sm:self-center"
              aria-label="Toggle iosReviewSafeMode"
            >
              {config.iosReviewSafeMode ? (
                <ToggleRight className="w-9 h-9 text-amber-400" />
              ) : (
                <ToggleLeft className="w-9 h-9 text-emerald-400" />
              )}
            </button>
          </div>

          {/* Active Mobile Ad Orchestrator Selector */}
          <div
            data-testid="active-mobile-orchestrator-selector"
            className="p-4 rounded-2xl bg-[#111218] border border-[#C9A24B]/30 flex flex-col gap-3"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-black text-white">
                  منسق إعلانات الموبايل الهجين (Android & iOS Hybrid Orchestrator)
                </div>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  الوضع الاحترافي يطلب AdMob + مجموعات المزايدة (Liftoff + Unity + Meta) أولاً، وعند No-Fill يعوض Yandex نفس الخانة تلقائياً بنسبة ملء تقارب 99%.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    ['admob_then_yandex', '★ الوضع الهجين: AdMob ⬅ Yandex عند No Fill'],
                    ['admob', 'AdMob + المزايدة فقط'],
                    ['yandex', 'Yandex فقط'],
                  ] as const
                ).map(([orchKey, orchLabel]) => {
                  const isSelected = (config.activeMobileOrchestrator || 'admob_then_yandex') === orchKey;
                  return (
                    <button
                      key={orchKey}
                      type="button"
                      onClick={() =>
                        setConfig((prev) =>
                          prev
                            ? {
                                ...prev,
                                activeMobileOrchestrator: orchKey,
                                networks: {
                                  ...prev.networks,
                                  ...(orchKey === 'admob_then_yandex' || orchKey === 'admob'
                                    ? { admob: { ...prev.networks.admob, enabled: true } }
                                    : {}),
                                  ...((orchKey === 'yandex' || orchKey === 'admob_then_yandex') &&
                                  prev.networks.yandex
                                    ? { yandex: { ...prev.networks.yandex, enabled: true } }
                                    : {}),
                                },
                              }
                            : prev
                        )
                      }
                      className={`px-3.5 py-2 rounded-xl border text-xs font-black cursor-pointer transition ${
                        isSelected
                          ? 'bg-[#C9A24B] border-[#DFBE6F] text-[#050506]'
                          : 'bg-black/40 border-white/15 text-gray-300 hover:bg-white/5'
                      }`}
                    >
                      {orchLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 5 Mediation Network Switches */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3.5">
            {(
              [
                {
                  key: 'admob' as const,
                  title: 'Google AdMob',
                  subtitle: `Android: ${config.networks.admob.androidAppId}\niOS: ${config.networks.admob.iosAppId}`,
                  badge: 'Primary + All Prices',
                },
                {
                  key: 'liftoff' as const,
                  title: 'Liftoff Monetize',
                  subtitle: 'AppOpen • Interstitial • Rewarded • Native (مستبعد من البانر)',
                  badge: 'No-Banner Rule ★',
                },
                {
                  key: 'unity' as const,
                  title: 'Unity Ads Bidding',
                  subtitle: `Android ID: ${config.networks.unity.gameId || 'بانتظار الربط'} | iOS: ${config.networks.unity.iosGameId || 'بانتظار الربط'}`,
                  badge: 'In-App Bidding',
                },
                {
                  key: 'meta' as const,
                  title: 'Meta Audience Network',
                  subtitle: `App ID: ${config.networks.meta.appId || 'بانتظار الربط'}`,
                  badge: 'RTB Bidding',
                },
                {
                  key: 'yandex' as const,
                  title: 'Yandex Hybrid Fallback',
                  subtitle: `Client: ${config.networks.yandex?.publisherClientId || '336729685'} | Android: ${config.networks.yandex?.appId || 'Demo/Pending'}`,
                  badge: config.networks.yandex?.ownershipVerified ? 'Verified' : 'No-Fill Fallback',
                },
              ]
            ).map((net) => {
              const currentNetwork = config.networks[net.key];
              if (!currentNetwork) return null;
              const enabled = currentNetwork.enabled;
              const stats = telemetry?.productionByProvider?.[net.key];
              return (
                <div
                  key={net.key}
                  className={`p-3.5 rounded-2xl border transition flex flex-col justify-between ${
                    enabled
                      ? 'bg-[#111218] border-[#C9A24B]/40'
                      : 'bg-[#09090D] border-white/10 opacity-75'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[#DFBE6F]">
                        {net.badge}
                      </span>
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
                          <ToggleRight className="w-7 h-7 text-emerald-400" />
                        ) : (
                          <ToggleLeft className="w-7 h-7 text-gray-500" />
                        )}
                      </button>
                    </div>
                    <h3 className="text-xs font-black text-white mt-1.5">{net.title}</h3>
                    <p className="text-[10.5px] font-mono text-gray-400 mt-1 whitespace-pre-line break-all">
                      {net.subtitle}
                    </p>
                  </div>

                  {stats && (
                    <div className="grid grid-cols-2 gap-1.5 mt-3 pt-2.5 border-t border-white/10 text-center">
                      <div className="p-1.5 rounded-xl bg-black/40">
                        <div className="text-[9.5px] text-gray-400">Req / Fill</div>
                        <div className="text-[11px] font-mono font-black text-white">
                          {stats.requests}/{stats.fills}
                        </div>
                      </div>
                      <div className="p-1.5 rounded-xl bg-black/40">
                        <div className="text-[9.5px] text-gray-400">Fill Rate</div>
                        <div className="text-[11px] font-mono font-black text-[#DFBE6F]">
                          {stats.fillRatePct}%
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Live Ad Unit & Network ID Editor (Android + iOS) */}
          <div className="p-4 rounded-2xl bg-[#111218] border border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-black text-white">
                معرّفات الوحدات الإعلانية الحية (Android & iOS Live Unit IDs — com.goldpulselive.live)
              </div>
              <button
                type="button"
                onClick={() => setUnitEditorOpen((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-[11px] font-bold text-[#DFBE6F] cursor-pointer"
              >
                {unitEditorOpen ? 'إخفاء المعرّفات' : 'تعديل / إضافة وحدات Banner & Rewarded & Yandex'}
              </button>
            </div>

            {unitEditorOpen && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-white/10 text-xs">
                {/* Android Units */}
                <div className="space-y-2 p-3 rounded-xl bg-black/40 border border-white/10">
                  <div className="font-black text-emerald-300">Android (`ca-app-pub-6585513721433011~3864588659`)</div>
                  {(
                    [
                      ['appOpen', 'AdMob App Open'],
                      ['banner', 'AdMob Sticky Adaptive Banner'],
                      ['interstitial', 'AdMob Interstitial'],
                      ['rewarded', 'AdMob Rewarded (SSV)'],
                      ['rewardedInterstitial', 'AdMob Rewarded Interstitial'],
                      ['native1', 'AdMob Native #1'],
                      ['native2', 'AdMob Native #2'],
                      ['native3', 'AdMob Native #3'],
                    ] as const
                  ).map(([uKey, uLabel]) => (
                    <label key={uKey} className="block space-y-0.5">
                      <span className="text-[10.5px] text-gray-400">{uLabel}</span>
                      <input
                        type="text"
                        dir="ltr"
                        placeholder="ca-app-pub-6585513721433011/..."
                        value={config.networks.admob.adUnits.android[uKey] || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setConfig((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  networks: {
                                    ...prev.networks,
                                    admob: {
                                      ...prev.networks.admob,
                                      adUnits: {
                                        ...prev.networks.admob.adUnits,
                                        android: {
                                          ...prev.networks.admob.adUnits.android,
                                          [uKey]: val,
                                        },
                                      },
                                    },
                                  },
                                }
                              : prev
                          );
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black/60 border border-white/15 text-white font-mono text-[11px]"
                      />
                    </label>
                  ))}
                </div>

                {/* iOS Units */}
                <div className="space-y-2 p-3 rounded-xl bg-black/40 border border-white/10">
                  <div className="font-black text-[#DFBE6F]">iOS (`ca-app-pub-6585513721433011~7246182469` — ID 6845749095)</div>
                  {(
                    [
                      ['appOpen', 'AdMob iOS App Open'],
                      ['banner', 'AdMob iOS Sticky Adaptive Banner'],
                      ['interstitial', 'AdMob iOS Interstitial'],
                      ['rewarded', 'AdMob iOS Rewarded (SSV)'],
                      ['rewardedInterstitial', 'AdMob iOS Rewarded Interstitial'],
                      ['native1', 'AdMob iOS Native #1'],
                      ['native2', 'AdMob iOS Native #2'],
                      ['native3', 'AdMob iOS Native #3'],
                    ] as const
                  ).map(([uKey, uLabel]) => (
                    <label key={uKey} className="block space-y-0.5">
                      <span className="text-[10.5px] text-gray-400">{uLabel}</span>
                      <input
                        type="text"
                        dir="ltr"
                        placeholder="ca-app-pub-6585513721433011/..."
                        value={config.networks.admob.adUnits.ios[uKey] || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setConfig((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  networks: {
                                    ...prev.networks,
                                    admob: {
                                      ...prev.networks.admob,
                                      adUnits: {
                                        ...prev.networks.admob.adUnits,
                                        ios: {
                                          ...prev.networks.admob.adUnits.ios,
                                          [uKey]: val,
                                        },
                                      },
                                    },
                                  },
                                }
                              : prev
                          );
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black/60 border border-white/15 text-white font-mono text-[11px]"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}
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
                    ['banner', 'Sticky Banner'],
                    ['native', 'Clipped Native'],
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

              <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#DFBE6F] shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-white">إخفاء جميع الإعلانات لمشتركي نبض الذهب بلس ($1.99)</div>
                    <div className="text-[11px] text-gray-400">
                      يوقف AdMob وLiftoff وUnity وMeta وYandex فوراً على Android وiOS.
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
                  <span className="text-gray-400 block">فترة التهدئة Interstitial (ثانية)</span>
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
                                interstitialCooldownSec: Number(e.target.value) || 60,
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
                                interstitialMaxPerSession: Number(e.target.value) || 8,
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

          <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 text-[11px] text-gray-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>{telemetry?.revenueDisclaimer}</span>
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
