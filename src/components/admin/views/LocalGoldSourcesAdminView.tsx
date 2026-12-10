import React, { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coins,
  History,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
} from 'lucide-react';
import { localGoldApi } from '../../../services/localGoldApi';

interface LocalGoldSourcesAdminViewProps {
  onSuccessToast: (msg: string) => void;
}

function fmtDate(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('ar-EG', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function statusPill(status: string): { label: string; cls: string } {
  switch (status) {
    case 'healthy':
      return { label: 'يعمل ✓', cls: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' };
    case 'stale':
      return { label: 'متأخر ⚠', cls: 'bg-amber-500/15 border-amber-500/40 text-amber-300' };
    case 'degraded':
    case 'error':
      return { label: 'متوقف / خطأ ✗', cls: 'bg-rose-500/15 border-rose-500/40 text-rose-300' };
    case 'unconfigured':
      return { label: 'غير مهيأ (بحاجة مفتاح)', cls: 'bg-white/10 border-white/15 text-[#B0B5BF]' };
    case 'disabled':
      return { label: 'معطّل', cls: 'bg-white/5 border-white/10 text-[#8A8F99]' };
    default:
      return { label: status, cls: 'bg-white/10 border-white/15 text-[#D4D7DE]' };
  }
}

export const LocalGoldSourcesAdminView: React.FC<LocalGoldSourcesAdminViewProps> = ({
  onSuccessToast,
}) => {
  const [statusData, setStatusData] = useState<any | null>(null);
  const [historyRows, setHistoryRows] = useState<any[]>([]);
  const [auditRows, setAuditRows] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [savingCfg, setSavingCfg] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Editable config state
  const [cfg, setCfg] = useState<any | null>(null);

  // Direct Sagha Dollar Rate (Live 24/7 Auto-Tracking, empty = Official Global Price)
  const [saghaRateInput, setSaghaRateInput] = useState<string>('');
  const [saghaSpread21Input, setSaghaSpread21Input] = useState<string>('20');
  const [target21Input, setTarget21Input] = useState<string>('');
  const [savingDelta, setSavingDelta] = useState<boolean>(false);

  // Manual Override Form
  const [k21Sell, setK21Sell] = useState<string>('');
  const [k21Buy, setK21Buy] = useState<string>('');
  const [ttlMinutes, setTtlMinutes] = useState<number>(180);
  const [sourceLabelAr, setSourceLabelAr] = useState<string>('تسعيرة الصاغة المصرية — تحديث إداري معتمد');
  const [reason, setReason] = useState<string>('');
  const [submittingManual, setSubmittingManual] = useState<boolean>(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [st, hist] = await Promise.all([
        localGoldApi.getAdminStatus(),
        localGoldApi.getHistory(60),
      ]);
      if (st?.success) {
        setStatusData(st);
        setCfg(st.config);
        const explicitRate = st.config?.saghaDollarRateEgp ?? st.snapshot?.dynamicSaghaRateEgp ?? null;
        const legacyDelta = Number(st.config?.saghaDollarDeltaEgp ?? st.snapshot?.dynamicSaghaDeltaEgp ?? 0);
        const bankUsd = Number(st.snapshot?.globalReference?.bankUsdEgp || 0);
        if (explicitRate !== null && explicitRate !== undefined && Number(explicitRate) >= 10) {
          setSaghaRateInput(String(Number(explicitRate)));
        } else if (Math.abs(legacyDelta) >= 0.01 && bankUsd > 5) {
          setSaghaRateInput((bankUsd + legacyDelta).toFixed(2));
        } else {
          setSaghaRateInput('');
        }
        setSaghaSpread21Input(String(st.config?.saghaBuySpread21Egp ?? st.snapshot?.dynamicSaghaSpread21Egp ?? 20));
      }
      if (hist?.success) {
        setHistoryRows(hist.history || []);
        setAuditRows(hist.audit || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveConfig = async () => {
    if (!cfg) return;
    setSavingCfg(true);
    setErrorMsg(null);
    try {
      const res = await localGoldApi.updateAdminConfig(cfg);
      if (!res?.success) {
        setErrorMsg(res?.error || 'تعذر حفظ إعدادات مصادر التسعير.');
        return;
      }
      onSuccessToast('تم حفظ إعدادات محرك تسعير الذهب المحلي بنجاح.');
      await loadAll();
    } finally {
      setSavingCfg(false);
    }
  };

  const handleForceRefresh = async () => {
    setRefreshing(true);
    setErrorMsg(null);
    try {
      const res = await localGoldApi.forceRefresh();
      if (res?.success) {
        onSuccessToast('تم تحديث حالة المصادر وإعادة حساب السعر المحلي والفجوة السعرية.');
        await loadAll();
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleCreateManualOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const sell = Number(k21Sell);
    const buy = Number(k21Buy);
    if (!Number.isFinite(sell) || sell <= 0 || !Number.isFinite(buy) || buy <= 0) {
      setErrorMsg('يرجى إدخال سعر بيع وشراء صحيح لعيار 21.');
      return;
    }
    if (buy > sell) {
      setErrorMsg('لا يمكن أن يكون سعر الشراء أعلى من سعر البيع.');
      return;
    }
    if (reason.trim().length < 3) {
      setErrorMsg('يرجى كتابة سبب/مرجع التحديث اليدوي لسجل التدقيق.');
      return;
    }
    setSubmittingManual(true);
    try {
      const res = await localGoldApi.createManualOverride({
        k21Sell: sell,
        k21Buy: buy,
        ttlMinutes,
        sourceLabelAr: sourceLabelAr.trim(),
        reason: reason.trim(),
      });
      if (!res?.success) {
        setErrorMsg(res?.error || 'تعذر حفظ السعر اليدوي.');
        return;
      }
      onSuccessToast('تم اعتماد السعر المحلي اليدوي بنجاح مع تسجيله في سجل التدقيق.');
      setReason('');
      await loadAll();
    } finally {
      setSubmittingManual(false);
    }
  };

  const handleRevokeManual = async () => {
    const res = await localGoldApi.revokeManualOverride();
    if (res?.success) {
      onSuccessToast('تم إلغاء السعر اليدوي والعودة للتدفق التلقائي للمصادر.');
      await loadAll();
    }
  };

  const handleClearSaghaRate = async () => {
    setErrorMsg(null);
    const parsedSpread = Number(saghaSpread21Input);
    const cleanSpread = Number.isFinite(parsedSpread) ? Math.max(0, Math.min(200, Math.round(parsedSpread))) : 20;
    setSavingDelta(true);
    try {
      const res = await localGoldApi.updateSaghaDollarDelta({
        saghaDollarRateEgp: null,
        saghaBuySpread21Egp: cleanSpread,
      });
      if (!res?.success) {
        setErrorMsg(res?.error || 'تعذر إزالة سعر دولار الصاغة.');
        return;
      }
      setSaghaRateInput('');
      setSaghaSpread21Input(String(res.config?.saghaBuySpread21Egp ?? cleanSpread));
      onSuccessToast('تمت إزالة دولار الصاغة — الموقع يعرض الآن السعر الرسمي العالمي الحي تلقائياً.');
      await loadAll();
    } finally {
      setSavingDelta(false);
    }
  };

  const handleSaveSaghaDelta = async () => {
    setErrorMsg(null);
    const trimmed = saghaRateInput.trim();
    const parsedSpread = Number(saghaSpread21Input);
    const cleanSpread = Number.isFinite(parsedSpread) ? Math.max(0, Math.min(200, Math.round(parsedSpread))) : 20;

    if (trimmed === '') {
      await handleClearSaghaRate();
      return;
    }

    const parsedRate = Number(trimmed);
    if (!Number.isFinite(parsedRate) || parsedRate < 10 || parsedRate > 250) {
      setErrorMsg('يرجى إدخال سعر دولار صاغة صحيح بين 10 و 250 ج.م، أو اترك الخانة فارغة للعودة للسعر الرسمي العالمي.');
      return;
    }

    const cleanRate = Math.round(parsedRate * 100) / 100;
    setSavingDelta(true);
    try {
      const res = await localGoldApi.updateSaghaDollarDelta({
        saghaDollarRateEgp: cleanRate,
        saghaBuySpread21Egp: cleanSpread,
      });
      if (!res?.success) {
        setErrorMsg(res?.error || 'تعذر حفظ سعر دولار الصاغة.');
        return;
      }
      setSaghaRateInput(String(res.config?.saghaDollarRateEgp ?? cleanRate));
      setSaghaSpread21Input(String(res.config?.saghaBuySpread21Egp ?? cleanSpread));
      onSuccessToast(
        `تم تفعيل التسعير التلقائي على دولار الصاغة (${cleanRate.toFixed(2)} ج.م) — الأسعار والفجوة تتحرك الآن مع الأونصة العالمية!`
      );
      await loadAll();
    } finally {
      setSavingDelta(false);
    }
  };

  const handleDeriveDeltaFromTarget21 = () => {
    const t21 = Number(target21Input);
    const xau = Number(statusData?.snapshot?.globalReference?.xauUsd || 0);
    if (!Number.isFinite(t21) || t21 < 500 || xau <= 500) {
      setErrorMsg('يرجى إدخال سعر عيار 21 صحيح وتوفر الأونصة العالمية لحساب دولار الصاغة تلقائياً.');
      return;
    }
    setErrorMsg(null);
    const implied24 = (t21 * 24) / 21;
    const impliedUsd = Math.round(((implied24 * 31.1034768) / xau) * 100) / 100;
    setSaghaRateInput(Math.max(10, Math.min(250, impliedUsd)).toFixed(2));
  };

  const snap = statusData?.snapshot;
  const activeManual = statusData?.activeManualOverride;
  const adapters = statusData?.adapters || [];

  const activeExplicitRate =
    typeof cfg?.saghaDollarRateEgp === 'number' && cfg.saghaDollarRateEgp >= 10
      ? cfg.saghaDollarRateEgp
      : typeof snap?.dynamicSaghaRateEgp === 'number' && snap.dynamicSaghaRateEgp >= 10
        ? snap.dynamicSaghaRateEgp
        : null;
  const activeEffectiveDelta = Number(snap?.gap?.saghaDollarDeltaEgp ?? snap?.dynamicSaghaDeltaEgp ?? cfg?.saghaDollarDeltaEgp ?? 0);

  // Live preview of Direct Sagha Dollar Rate (or Bank USD when cleared)
  const previewBankUsd = Number(snap?.globalReference?.bankUsdEgp || 0);
  const previewXauUsd = Number(snap?.globalReference?.xauUsd || 0);
  const hasDraftCustomRate =
    saghaRateInput.trim() !== '' && Number.isFinite(Number(saghaRateInput)) && Number(saghaRateInput) >= 10;
  const previewSpread21 = Number.isFinite(Number(saghaSpread21Input)) ? Math.max(0, Math.round(Number(saghaSpread21Input))) : 20;
  const previewSaghaUsd = hasDraftCustomRate
    ? Math.max(10, Math.min(250, Number(saghaRateInput)))
    : previewBankUsd;
  const previewDelta = previewBankUsd > 0 ? Math.round((previewSaghaUsd - previewBankUsd) * 100) / 100 : 0;
  const previewK24 = previewXauUsd > 0 && previewSaghaUsd > 0 ? Math.round((previewXauUsd * previewSaghaUsd) / 31.1034768) : 0;
  const previewK21 = Math.round((previewK24 * 21) / 24);
  const previewFair21 = Number(snap?.globalReference?.k21 || 0);
  const previewGap21 = previewK21 > 0 && previewFair21 > 0 ? Math.round(previewK21 - previewFair21) : 0;
  const previewGapPct = previewFair21 > 0 ? ((previewK21 - previewFair21) / previewFair21) * 100 : 0;

  return (
    <div dir="rtl" className="space-y-6" data-testid="local-gold-admin-view">
      {/* Header */}
      <div className="rounded-3xl bg-[#0B0B0E] border border-[#C9A24B]/35 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#111115] border border-[#C9A24B]/45 flex items-center justify-center shrink-0">
              <Coins className="w-5 h-5 text-[#C9A24B]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-xl font-black text-[#F5F6F8] leading-snug">
                <span>إدارة تسعير الذهب المحلي في مصر</span>{' '}
                <span dir="ltr" className="inline-block text-xs sm:text-sm font-bold text-[#8A8F99]">
                  (Local Gold Pricing Engine)
                </span>
              </h2>
              <p className="text-xs text-[#8A8F99]">
                معمارية Adapters مرنة • تحكم كامل بالمصادر الأساسية والاحتياطية • إدخال يدوي بمدة صلاحية • كشف الشذوذ والتقادم
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleForceRefresh()}
              disabled={refreshing}
              className="px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-xs font-bold text-[#F5F6F8] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#C9A24B]' : ''}`} />
              <span>فحص وتحديث الآن</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSaveConfig()}
              disabled={savingCfg || !cfg}
              className="px-4 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingCfg ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
            </button>
          </div>
        </div>

        {/* Live Snapshot Summary Strip */}
        {snap && (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <div className="rounded-2xl bg-[#111115] border border-white/10 p-3.5">
              <div className="text-[10.5px] text-[#8A8F99]">الوضع النشط الآن</div>
              <div className="font-black text-[#DFBE6F] mt-1">{snap.modeLabelAr}</div>
            </div>
            <div className="rounded-2xl bg-[#111115] border border-white/10 p-3.5">
              <div className="text-[10.5px] text-[#8A8F99]">عيار 21 (بيع / شراء)</div>
              <div className="font-black font-mono text-[#F5F6F8] mt-1" dir="ltr">
                {snap.karats.k21.sell} / {snap.karats.k21.buy} EGP
              </div>
            </div>
            <div className="rounded-2xl bg-[#111115] border border-white/10 p-3.5">
              <div className="text-[10.5px] text-[#8A8F99]">المرجع العالمي عيار 24</div>
              <div className="font-black font-mono text-[#D4D7DE] mt-1" dir="ltr">
                {snap.globalReference.k24} EGP
              </div>
            </div>
            <div className="rounded-2xl bg-[#111115] border border-white/10 p-3.5">
              <div className="text-[10.5px] text-[#8A8F99]">الفجوة السعرية (عيار 24)</div>
              <div className="font-black font-mono text-[#F5F6F8] mt-1" dir="ltr">
                {snap.gap.gap24Egp !== null ? `${snap.gap.gap24Egp > 0 ? '+' : ''}${snap.gap.gap24Egp} (${snap.gap.gapPercent}%)` : '—'}
              </div>
            </div>
            <div className="rounded-2xl bg-[#111115] border border-white/10 p-3.5">
              <div className="text-[10.5px] text-[#8A8F99]">دولار الصاغة الضمني</div>
              <div className="font-black font-mono text-[#DFBE6F] mt-1" dir="ltr">
                {snap.gap.saghaUsdEgp !== null ? `${snap.gap.saghaUsdEgp.toFixed(2)} EGP` : 'مخفي (غير موثّق)'}
              </div>
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/35 text-rose-300 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Direct Sagha Dollar Rate Control — Live 24/7 Auto-Tracking or Official Global Fallback */}
      <div className="rounded-3xl bg-gradient-to-br from-[#14120C] via-[#0E0D0B] to-[#0B0B0E] border-2 border-[#C9A24B]/55 p-5 sm:p-6 space-y-5 shadow-[0_16px_40px_rgba(201,162,75,0.12)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/40 text-[11px] font-black text-[#F3DC96]">
              <span>
                {activeExplicitRate !== null
                  ? `⚡ مفعّل الآن: التسعير التلقائي على دولار الصاغة (${activeExplicitRate.toFixed(2)} ج.م)`
                  : activeEffectiveDelta !== 0
                    ? `⚡ مفعّل الآن: فارق دولار الصاغة (${activeEffectiveDelta > 0 ? '+' : ''}${activeEffectiveDelta.toFixed(2)} ج.م)`
                    : `🌍 مفعّل الآن: السعر الرسمي العالمي الحي تلقائياً (دولار البنك ${previewBankUsd > 0 ? previewBankUsd.toFixed(2) : '—'} ج.م)`}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-black text-[#FFFDF7]">
              تحديد سعر دولار الصاغة (أو تركه فارغاً للسعر الرسمي العالمي)
            </h3>
            <p className="text-xs text-[#B0B5BF] leading-relaxed">
              اكتب <strong className="text-[#F3DC96]">سعر دولار الصاغة</strong> مباشرة (مثلاً <strong dir="ltr">51.50</strong> ج.م)، وسيحسب الموقع فوراً أسعار جميع العيارات (24، 22، 21، 18، 14، الجنيه الذهب والسبائك) ويحدّثها تلقائياً مع حركة الأونصة العالمية والفجوة السعرية. وعند مسح السعر أو الضغط على <strong>إزالة</strong> يعود الموقع فوراً إلى <strong>السعر الرسمي العالمي الحي</strong>.
            </p>
          </div>
          <button
            type="button"
            disabled={savingDelta}
            onClick={() => void handleClearSaghaRate()}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-[11px] font-bold text-[#D4D7DE] cursor-pointer shrink-0"
          >
            إزالة دولار الصاغة (السعر الرسمي العالمي)
          </button>
        </div>

        {/* Quick Preset Pills relative to live Bank USD */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold text-[#B0B5BF]">
            أو اختر سريعاً بناءً على دولار البنك الحالي ({previewBankUsd > 0 ? `${previewBankUsd.toFixed(2)} ج.م` : '—'}):
          </div>
          <div className="flex flex-wrap gap-2" dir="ltr">
            {[-0.5, 0.5, 1, 1.5, 2, 3, 5].map((offset) => {
              const targetPreset =
                previewBankUsd > 0 ? Math.round((previewBankUsd + offset) * 100) / 100 : null;
              const active =
                targetPreset !== null &&
                saghaRateInput.trim() !== '' &&
                Math.abs(Number(saghaRateInput) - targetPreset) < 0.02;
              return (
                <button
                  key={offset}
                  type="button"
                  disabled={targetPreset === null}
                  onClick={() => {
                    if (targetPreset !== null) setSaghaRateInput(targetPreset.toFixed(2));
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black font-mono transition-all cursor-pointer border disabled:opacity-50 ${
                    active
                      ? 'bg-[#C9A24B] text-[#050506] border-[#F3DC96] shadow-[0_0_16px_rgba(201,162,75,0.4)]'
                      : 'bg-[#15151B] hover:bg-[#1E1E26] text-[#F5F6F8] border-white/15'
                  }`}
                >
                  {targetPreset !== null
                    ? `${targetPreset.toFixed(2)} (البنك ${offset > 0 ? '+' : ''}${offset})`
                    : `البنك ${offset > 0 ? '+' : ''}${offset}`}
                </button>
              );
            })}
          </div>
        </div>

        {/* Direct Rate + Spread + Reverse 21K Calculator */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-[#111116] border border-[#C9A24B]/35 p-3.5 space-y-2">
            <label className="text-[11px] font-bold text-[#DFBE6F] block">
              سعر دولار الصاغة (ج.م)
            </label>
            <div className="flex items-center gap-1.5" dir="ltr">
              <button
                type="button"
                onClick={() => {
                  const base = saghaRateInput.trim() !== '' && Number.isFinite(Number(saghaRateInput))
                    ? Number(saghaRateInput)
                    : previewBankUsd || 50;
                  setSaghaRateInput(Math.max(10, Math.round((base - 0.25) * 100) / 100).toFixed(2));
                }}
                className="px-2.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-black text-white cursor-pointer"
              >
                -0.25
              </button>
              <input
                type="number"
                step="0.05"
                min="10"
                max="250"
                data-testid="admin-sagha-rate-input"
                placeholder="اتركه فارغاً للسعر الرسمي العالمي"
                value={saghaRateInput}
                onChange={(e) => setSaghaRateInput(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#08080B] border border-[#C9A24B]/45 text-sm font-black font-mono text-center text-[#FFFDF7] outline-none placeholder:text-[10px] placeholder:font-sans placeholder:text-[#8A8F99]"
              />
              <button
                type="button"
                onClick={() => {
                  const base = saghaRateInput.trim() !== '' && Number.isFinite(Number(saghaRateInput))
                    ? Number(saghaRateInput)
                    : previewBankUsd || 50;
                  setSaghaRateInput(Math.min(250, Math.round((base + 0.25) * 100) / 100).toFixed(2));
                }}
                className="px-2.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-black text-white cursor-pointer"
              >
                +0.25
              </button>
            </div>
            <div className="text-[10px] text-[#8A8F99]">
              اترك الخانة فارغة إذا أردت عرض السعر الرسمي العالمي للناس
            </div>
          </div>

          <div className="rounded-2xl bg-[#111116] border border-white/10 p-3.5 space-y-2">
            <label className="text-[11px] font-bold text-[#D4D7DE] block">
              هامش البيع والشراء لعيار 21 (ج.م)
            </label>
            <input
              type="number"
              step="5"
              min="0"
              max="200"
              dir="ltr"
              value={saghaSpread21Input}
              onChange={(e) => setSaghaSpread21Input(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#08080B] border border-white/15 text-sm font-black font-mono text-center text-[#FFFDF7] outline-none"
            />
            <div className="text-[10px] text-[#8A8F99]">الافتراضي في الصاغة المصرية 20 ج.م بين البيع والشراء</div>
          </div>

          <div className="rounded-2xl bg-[#111116] border border-white/10 p-3.5 space-y-2">
            <label className="text-[11px] font-bold text-[#D4D7DE] block">
              أو اكتب سعر عيار 21 الفعلي لحساب دولار الصاغة تلقائياً
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                dir="ltr"
                placeholder={previewK21 ? String(previewK21) : '5850'}
                value={target21Input}
                onChange={(e) => setTarget21Input(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#08080B] border border-white/15 text-sm font-bold font-mono text-[#FFFDF7] outline-none"
              />
              <button
                type="button"
                onClick={handleDeriveDeltaFromTarget21}
                className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-black text-[#F3DC96] shrink-0 cursor-pointer"
              >
                احسب
              </button>
            </div>
          </div>
        </div>

        {/* Live Preview + 1-Click Save */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl bg-[#0A0A0D] border border-[#C9A24B]/30 p-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 text-xs">
            <div>
              <div className="text-[10px] text-[#8A8F99]">
                {hasDraftCustomRate ? 'دولار الصاغة المعتمد' : 'دولار البنك الرسمي (عالمي)'}
              </div>
              <div dir="ltr" className="font-mono font-black text-[#F3DC96] mt-0.5">
                {previewSaghaUsd > 0 ? `${previewSaghaUsd.toFixed(2)} EGP` : '—'}
              </div>
              <div className="text-[10px] text-[#8A8F99]" dir="ltr">
                البنك: {previewBankUsd.toFixed(2)} ({previewDelta > 0 ? '+' : ''}{previewDelta.toFixed(2)})
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#8A8F99]">عيار 21 الظاهر للناس (بيع / شراء)</div>
              <div dir="ltr" className="font-mono font-black text-white mt-0.5">
                {previewK21 > 0 ? `${previewK21.toLocaleString('en-US')} / ${Math.max(0, previewK21 - previewSpread21).toLocaleString('en-US')}` : '—'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#8A8F99]">عيار 24 / الجنيه</div>
              <div dir="ltr" className="font-mono font-black text-[#D4D7DE] mt-0.5">
                {previewK24 > 0 ? `${previewK24.toLocaleString('en-US')} / ${(previewK21 * 8).toLocaleString('en-US')}` : '—'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#8A8F99]">الفجوة المتوقعة (عيار 21)</div>
              <div
                dir="ltr"
                className={`font-mono font-black mt-0.5 ${
                  previewGap21 > 5 ? 'text-rose-400' : previewGap21 < -5 ? 'text-emerald-400' : 'text-[#DFBE6F]'
                }`}
              >
                {previewGap21 > 0 ? '+' : ''}{previewGap21} EGP ({previewGapPct > 0 ? '+' : ''}{previewGapPct.toFixed(2)}%)
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={savingDelta}
            data-testid="admin-save-sagha-rate-btn"
            onClick={() => void handleSaveSaghaDelta()}
            className="px-5 py-3 rounded-xl bg-gradient-to-r from-[#C9A24B] via-[#E8C974] to-[#B88926] hover:brightness-105 text-[#080705] text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 shadow-[0_8px_24px_rgba(201,162,75,0.35)]"
          >
            <Save className="w-4 h-4" />
            <span>
              {savingDelta
                ? 'جاري الحفظ...'
                : saghaRateInput.trim() === ''
                  ? 'حفظ والعودة للسعر الرسمي العالمي'
                  : 'حفظ وتفعيل سعر دولار الصاغة فوراً'}
            </span>
          </button>
        </div>
      </div>

      {/* Adapters Status & Controls + Guardrail Settings */}
      {cfg && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Adapters List (7 cols) */}
          <div className="xl:col-span-7 rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#C9A24B]" />
                <span>مصادر بيانات الصاغة (Adapters) وحالتها الحية</span>
              </h3>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#D4D7DE] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(cfg.enabled)}
                  onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })}
                  className="accent-[#C9A24B] w-4 h-4"
                />
                <span>تفعيل محرك التسعير المحلي</span>
              </label>
            </div>

            <div className="space-y-3">
              {adapters.map((a: any) => {
                const pill = statusPill(a.status);
                const isEnabled = Boolean(cfg.sources?.[a.id]?.enabled);
                return (
                  <div
                    key={a.id}
                    className="rounded-2xl bg-[#111115] border border-white/10 p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={isEnabled}
                          onChange={(e) =>
                            setCfg({
                              ...cfg,
                              sources: {
                                ...cfg.sources,
                                [a.id]: { ...cfg.sources[a.id], enabled: e.target.checked },
                              },
                            })
                          }
                          className="accent-[#C9A24B] w-4 h-4 cursor-pointer"
                        />
                        <div>
                          <div className="text-xs font-black text-[#F5F6F8]">{a.nameAr}</div>
                          <div className="text-[10.5px] font-mono text-[#8A8F99]">{a.id}</div>
                        </div>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${pill.cls}`}>
                        {pill.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#B0B5BF] leading-relaxed">{a.commercialNotesAr}</p>
                    <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-[#8A8F99] font-mono">
                      <span>عيار 21: {a.lastK21Sell ?? '—'}</span>
                      <span>زمن الاستجابة: {a.lastLatencyMs ? `${a.lastLatencyMs}ms` : '—'}</span>
                      {a.envVarsRequired?.length > 0 && (
                        <span>المتغيرات: {a.envVarsRequired.join(', ')}</span>
                      )}
                      {a.lastError && <span className="text-amber-300">ملاحظة: {a.lastError}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Priority, Anomaly Thresholds & Manual Override Form (5 cols) */}
          <div className="xl:col-span-5 space-y-5">
            {/* Priority & Guardrails */}
            <div className="rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 space-y-3.5 text-xs">
              <div className="font-black text-[#F5F6F8] flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#C9A24B]" />
                <span>أولوية المصادر وحدود الحماية من الشذوذ والتقادم</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-[#8A8F99] font-bold">المصدر الأساسي (Primary)</label>
                  <select
                    value={cfg.primarySourceId}
                    onChange={(e) => setCfg({ ...cfg, primarySourceId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 text-xs text-[#F5F6F8]"
                  >
                    {adapters.map((a: any) => (
                      <option key={a.id} value={a.id}>{a.nameAr}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#8A8F99] font-bold">المصدر الاحتياطي (Fallback)</label>
                  <select
                    value={cfg.fallbackSourceId}
                    onChange={(e) => setCfg({ ...cfg, fallbackSourceId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 text-xs text-[#F5F6F8]"
                  >
                    {adapters.map((a: any) => (
                      <option key={a.id} value={a.id}>{a.nameAr}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[#8A8F99] font-bold">وضع التجميع</label>
                <select
                  value={cfg.aggregationMode}
                  onChange={(e) => setCfg({ ...cfg, aggregationMode: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 text-xs text-[#F5F6F8]"
                >
                  <option value="primary_with_fallback">المصدر الأساسي مع التحويل للاحتياطي تلقائيًا</option>
                  <option value="median_active">الوسيط الحسابي (Median) للمصادر المفعّلة</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-[#8A8F99] font-bold">معدل التحديث (ثانية)</label>
                  <input
                    type="number"
                    min={30}
                    max={3600}
                    value={cfg.refreshIntervalSec}
                    onChange={(e) => setCfg({ ...cfg, refreshIntervalSec: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 font-mono text-[#F5F6F8]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#8A8F99] font-bold">حد التقادم الأقصى (دقيقة)</label>
                  <input
                    type="number"
                    min={5}
                    max={1440}
                    value={cfg.maxStaleMinutes}
                    onChange={(e) => setCfg({ ...cfg, maxStaleMinutes: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 font-mono text-[#F5F6F8]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#8A8F99] font-bold">أقصى قفزة مفاجئة (%)</label>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={cfg.maxJumpPercent}
                    onChange={(e) => setCfg({ ...cfg, maxJumpPercent: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 font-mono text-[#F5F6F8]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#8A8F99] font-bold">أقصى فجوة مقبولة (%)</label>
                  <input
                    type="number"
                    min={5}
                    max={50}
                    value={cfg.maxGapPercent}
                    onChange={(e) => setCfg({ ...cfg, maxGapPercent: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 font-mono text-[#F5F6F8]"
                  />
                </div>
              </div>
            </div>

            {/* Approved Manual Local Price Override Form */}
            <form
              onSubmit={handleCreateManualOverride}
              className="rounded-3xl bg-[#0B0B0E] border border-[#C9A24B]/35 p-5 space-y-3.5 text-xs"
            >
              <div className="flex items-center justify-between">
                <div className="font-black text-[#F5F6F8] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#C9A24B]" />
                  <span>إدخال سعر محلي معتمد يدويًا (مع TTL وتدقيق)</span>
                </div>
                {activeManual && (
                  <button
                    type="button"
                    onClick={() => void handleRevokeManual()}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-300 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>إلغاء اليدوي</span>
                  </button>
                )}
              </div>

              {activeManual && (
                <div className="rounded-xl bg-sky-500/10 border border-sky-500/30 p-3 text-[11px] text-sky-200 space-y-1">
                  <div className="font-black">سعر يدوي نشط حاليًا: عيار 21 بيع {activeManual.k21Sell} / شراء {activeManual.k21Buy} ج.م</div>
                  <div>ينتهي تلقائيًا في: {fmtDate(activeManual.expiresAt)} • السبب: {activeManual.reason}</div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-[#B0B5BF] font-bold">عيار 21 — سعر البيع (ج.م)</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={k21Sell}
                    onChange={(e) => setK21Sell(e.target.value)}
                    placeholder="مثال: 5745"
                    className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 font-mono text-[#F5F6F8]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#B0B5BF] font-bold">عيار 21 — سعر الشراء (ج.م)</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={k21Buy}
                    onChange={(e) => setK21Buy(e.target.value)}
                    placeholder="مثال: 5715"
                    className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 font-mono text-[#F5F6F8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-[#B0B5BF] font-bold">مدة الصلاحية (TTL)</label>
                  <select
                    value={ttlMinutes}
                    onChange={(e) => setTtlMinutes(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 text-[#F5F6F8]"
                  >
                    <option value={60}>ساعة واحدة (60 دقيقة)</option>
                    <option value={180}>3 ساعات (180 دقيقة)</option>
                    <option value={360}>6 ساعات</option>
                    <option value={720}>12 ساعة</option>
                    <option value={1440}>24 ساعة (الحد الأقصى)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#B0B5BF] font-bold">وصف المصدر الظاهر</label>
                  <input
                    type="text"
                    value={sourceLabelAr}
                    onChange={(e) => setSourceLabelAr(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 text-[#F5F6F8]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[#B0B5BF] font-bold">سبب التحديث (إلزامي لسجل التدقيق)</label>
                <input
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="مثال: تحديث سعر الصاغة المسائي وفق تسعيرة الشعبة"
                  className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/15 text-[#F5F6F8]"
                />
              </div>

              <button
                type="submit"
                disabled={submittingManual}
                className="w-full py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs cursor-pointer disabled:opacity-60"
              >
                {submittingManual ? 'جاري الاعتماد...' : 'اعتماد السعر المحلي اليدوي (يُشتق منه 24/18/14 تلقائيًا)'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Price History Table */}
      <div className="rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
            <History className="w-4 h-4 text-[#C9A24B]" />
            <span>سجل تغيرات الأسعار ومحاولات الشذوذ المرفوضة ({historyRows.length})</span>
          </h3>
          {loading && <RefreshCw className="w-4 h-4 animate-spin text-[#C9A24B]" />}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[11px] text-[#8A8F99]">
                <th className="py-2 px-2.5 text-start">الوقت</th>
                <th className="py-2 px-2.5 text-start">الوضع / المصدر</th>
                <th className="py-2 px-2.5 text-start">عيار 21 (بيع/شراء)</th>
                <th className="py-2 px-2.5 text-start">عيار 24</th>
                <th className="py-2 px-2.5 text-start">العالمي 24</th>
                <th className="py-2 px-2.5 text-start">الفجوة</th>
                <th className="py-2 px-2.5 text-start">دولار الصاغة</th>
                <th className="py-2 px-2.5 text-start">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono">
              {historyRows.slice(0, 25).map((r) => (
                <tr key={r.id} className="hover:bg-white/[0.02]">
                  <td className="py-2.5 px-2.5 text-[11px] text-[#B0B5BF] font-sans">{fmtDate(r.recordedAt)}</td>
                  <td className="py-2.5 px-2.5 font-sans">
                    <div className="font-bold text-[#F5F6F8]">{r.sourceLabelAr}</div>
                    <div className="text-[10px] text-[#8A8F99]">{r.mode}</div>
                  </td>
                  <td className="py-2.5 px-2.5 text-[#DFBE6F]">{r.k21Sell} / {r.k21Buy}</td>
                  <td className="py-2.5 px-2.5 text-[#F5F6F8]">{r.k24Sell}</td>
                  <td className="py-2.5 px-2.5 text-[#B0B5BF]">{r.globalK24Egp}</td>
                  <td className="py-2.5 px-2.5">
                    {r.gap24Egp !== null ? `${r.gap24Egp > 0 ? '+' : ''}${r.gap24Egp} (${r.gapPercent}%)` : '—'}
                  </td>
                  <td className="py-2.5 px-2.5 text-[#DFBE6F]">{r.saghaUsdEgp ?? '—'}</td>
                  <td className="py-2.5 px-2.5 font-sans">
                    {r.anomalyRejected ? (
                      <span className="px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/35 text-rose-300 text-[10px] font-bold inline-flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3" /> مرفوض (شذوذ)
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-bold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> مقبول
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {historyRows.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-6 text-center font-sans text-[#8A8F99]">
                    لا توجد سجلات تغير أسعار بعد.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Admin Audit Log */}
      <div className="rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 space-y-3">
        <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#C9A24B]" />
          <span>سجل تدقيق تعديلات الإدارة ({auditRows.length})</span>
        </h3>
        <div className="space-y-2 text-xs">
          {auditRows.slice(0, 15).map((a) => (
            <div
              key={a.id}
              className="rounded-xl bg-[#111115] border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2"
            >
              <div>
                <span className="font-black text-[#DFBE6F]">{a.action}</span>
                <span className="text-[#8A8F99] mx-2">•</span>
                <span className="text-[#D4D7DE]">{a.actorEmail}</span>
                {a.details?.reason && (
                  <span className="text-[#B0B5BF] ms-2">— {a.details.reason}</span>
                )}
              </div>
              <span className="text-[10.5px] text-[#8A8F99]">{fmtDate(a.createdAt)}</span>
            </div>
          ))}
          {auditRows.length === 0 && (
            <div className="text-center text-[#8A8F99] py-4">لا توجد إجراءات إدارية مسجّلة بعد.</div>
          )}
        </div>
      </div>
    </div>
  );
};
