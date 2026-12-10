import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowUpLeft,
  ArrowUpRight,
  Check,
  Globe,
  Info,
  RefreshCw,
  Scale,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { useMarketData } from '../../providers/MarketDataProvider';
import { localGoldApi } from '../../services/localGoldApi';
import { authService } from '../../services/authService';
import { TROY_OUNCE_GRAMS } from '../../data/countriesData';
import { ArabFlagIcon } from '../brand/Gold3DAssets';

export interface EgyptFairPriceGapCardProps {
  onNavigateEgypt: () => void;
}

function fmtNum(val: number | null | undefined, decimals = 0): string {
  if (val === null || val === undefined || !Number.isFinite(val) || val <= 0) return '—';
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtSigned(val: number | null | undefined, decimals = 0): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  const prefix = val > 0 ? '+' : '';
  return `${prefix}${val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export const EgyptFairPriceGapCard: React.FC<EgyptFairPriceGapCardProps> = ({ onNavigateEgypt }) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const {
    assets,
    liveMarketAssets,
    egyptGoldPrices,
    egyptLocalSnapshot,
    refreshEgyptLocalSnapshot,
    getExchangeRate,
  } = useMarketData();

  const snapshot = egyptLocalSnapshot;
  const [loading, setLoading] = useState(false);
  const [showFormula, setShowFormula] = useState(false);

  // Admin-only inline 1-click Direct Sagha Dollar Rate Editor right on the homepage!
  const [isAdmin, setIsAdmin] = useState<boolean>(() => authService.isLoggedIn() && authService.isAdminUser());
  const [editorOpen, setEditorOpen] = useState(false);
  const [rateInput, setRateInput] = useState<string>('');
  const [spread21Input, setSpread21Input] = useState<string>('20');
  const [target21Input, setTarget21Input] = useState<string>('');
  const [savingDelta, setSavingDelta] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const syncAdmin = () => setIsAdmin(authService.isLoggedIn() && authService.isAdminUser());
    syncAdmin();
    return authService.subscribe(syncAdmin);
  }, []);

  useEffect(() => {
    if (!editorOpen && snapshot) {
      const explicitRate = snapshot.dynamicSaghaRateEgp ?? null;
      const legacyDelta = Number(snapshot.dynamicSaghaDeltaEgp ?? snapshot.gap?.saghaDollarDeltaEgp ?? 0);
      const bankUsd = Number(snapshot.globalReference?.bankUsdEgp || 0);
      if (explicitRate !== null && explicitRate !== undefined && Number(explicitRate) >= 10) {
        setRateInput(String(Number(explicitRate)));
      } else if (Math.abs(legacyDelta) >= 0.01 && bankUsd > 5) {
        setRateInput((bankUsd + legacyDelta).toFixed(2));
      } else {
        setRateInput('');
      }
      setSpread21Input(String(snapshot.dynamicSaghaSpread21Egp ?? snapshot.gap?.dealerSpread21kEgp ?? 20));
    }
  }, [snapshot, editorOpen]);

  const loadSnapshot = async () => {
    setLoading(true);
    try {
      await refreshEgyptLocalSnapshot();
    } finally {
      setLoading(false);
    }
  };

  // Live tick-by-tick values synced with MarketDataProvider & Admin Sagha Dollar
  const xauAsset = liveMarketAssets.find((a) => a.symbol === 'XAU/USD') || assets['XAU/USD'];
  const liveXauUsd = xauAsset?.price || snapshot?.globalReference?.xauUsd || 0;
  const liveBankUsd = getExchangeRate('EGP', snapshot?.globalReference?.bankUsdEgp || 50.15);

  const findEg = (k: string) => egyptGoldPrices.find((p) => String(p.karat).includes(k));
  const fair24 =
    liveXauUsd > 0 && liveBankUsd > 0
      ? (liveXauUsd / TROY_OUNCE_GRAMS) * liveBankUsd
      : snapshot?.globalReference?.k24 || 0;
  const fair21 = fair24 * (21 / 24);

  const isGlobalFallback =
    !snapshot || snapshot.mode === 'global_calculated' || snapshot.sourceId === 'global_reference';
  const isDynamicMode = snapshot?.sourceId === 'dynamic_sagha_delta';
  const activeSpread21 = Math.max(
    0,
    Math.round(Number(snapshot?.dynamicSaghaSpread21Egp ?? snapshot?.gap?.dealerSpread21kEgp ?? 20))
  );

  const local21Sell = isGlobalFallback
    ? findEg('21')?.sellPrice || Math.round(fair21)
    : isDynamicMode
      ? findEg('21')?.sellPrice || snapshot?.karats?.k21?.sell || fair21
      : snapshot?.karats?.k21?.sell || findEg('21')?.sellPrice || fair21;
  const local21Buy = isGlobalFallback
    ? findEg('21')?.buyPrice || Math.max(0, Math.round(local21Sell - activeSpread21))
    : isDynamicMode
      ? findEg('21')?.buyPrice || snapshot?.karats?.k21?.buy || local21Sell * 0.992
      : snapshot?.karats?.k21?.buy || findEg('21')?.buyPrice || local21Sell * 0.992;
  const local24Sell = isGlobalFallback
    ? findEg('24')?.sellPrice || Math.round(fair24)
    : isDynamicMode
      ? findEg('24')?.sellPrice || snapshot?.karats?.k24?.sell || fair24
      : snapshot?.karats?.k24?.sell || findEg('24')?.sellPrice || fair24;
  const localPound = isGlobalFallback || isDynamicMode
    ? local21Sell * 8
    : snapshot?.karats?.goldPound?.sell || local21Sell * 8;

  const isVerifiedLocal = !isGlobalFallback && Boolean(snapshot?.gap?.isVerifiedLocal);
  const gap21Egp = isGlobalFallback
    ? 0
    : isDynamicMode
      ? local21Sell > 0 && fair21 > 0
        ? Math.round(local21Sell - fair21)
        : 0
      : snapshot?.gap?.gap21Egp !== null && snapshot?.gap?.gap21Egp !== undefined
        ? snapshot.gap.gap21Egp
        : local21Sell > 0 && fair21 > 0
          ? local21Sell - fair21
          : 0;
  const gap24Egp = isGlobalFallback
    ? 0
    : isDynamicMode
      ? local24Sell > 0 && fair24 > 0
        ? Math.round(local24Sell - fair24)
        : 0
      : snapshot?.gap?.gap24Egp !== null && snapshot?.gap?.gap24Egp !== undefined
        ? snapshot.gap.gap24Egp
        : local24Sell > 0 && fair24 > 0
          ? local24Sell - fair24
          : 0;
  const gapPercent = isGlobalFallback
    ? 0
    : isDynamicMode
      ? fair21 > 0
        ? ((local21Sell - fair21) / fair21) * 100
        : 0
      : snapshot?.gap?.gapPercent !== null && snapshot?.gap?.gapPercent !== undefined
        ? snapshot.gap.gapPercent
        : fair21 > 0
          ? ((local21Sell - fair21) / fair21) * 100
          : 0;

  // Implied Sagha Dollar (explicit admin rate or Bank + offset when active, or Bank USD in global fallback)
  const activeDynamicRate =
    typeof snapshot?.dynamicSaghaRateEgp === 'number' && snapshot.dynamicSaghaRateEgp >= 10
      ? snapshot.dynamicSaghaRateEgp
      : null;
  const activeDynamicDelta = Number(snapshot?.dynamicSaghaDeltaEgp ?? 0);
  const saghaUsdEgp = isGlobalFallback
    ? liveBankUsd
    : isDynamicMode
      ? activeDynamicRate !== null
        ? activeDynamicRate
        : liveBankUsd + activeDynamicDelta
      : snapshot?.gap?.saghaUsdEgp !== null && snapshot?.gap?.saghaUsdEgp !== undefined
        ? snapshot.gap.saghaUsdEgp
        : liveXauUsd > 0 && local24Sell > 0
          ? (local24Sell * TROY_OUNCE_GRAMS) / liveXauUsd
          : liveBankUsd;
  const saghaDollarDelta = isGlobalFallback
    ? 0
    : isDynamicMode
      ? Math.round((saghaUsdEgp - liveBankUsd) * 100) / 100
      : snapshot?.gap?.saghaDollarDeltaEgp !== null && snapshot?.gap?.saghaDollarDeltaEgp !== undefined
        ? snapshot.gap.saghaDollarDeltaEgp
        : saghaUsdEgp - liveBankUsd;

  const hasDraftRateInput =
    rateInput.trim() !== '' && Number.isFinite(Number(rateInput)) && Number(rateInput) >= 10;
  const parsedDraftSpread = Number.isFinite(Number(spread21Input)) ? Math.max(0, Math.round(Number(spread21Input))) : 20;
  const draftSaghaUsd = hasDraftRateInput
    ? Math.max(10, Math.min(250, Number(rateInput)))
    : liveBankUsd;
  const draft24 = liveXauUsd > 0 && draftSaghaUsd > 0 ? Math.round((liveXauUsd * draftSaghaUsd) / TROY_OUNCE_GRAMS) : 0;
  const draft21 = Math.round((draft24 * 21) / 24);
  const draftGap21 = hasDraftRateInput && draft21 > 0 && fair21 > 0 ? Math.round(draft21 - fair21) : 0;

  const handleSaveQuickDelta = async (overrideVal?: number | null) => {
    let payloadRate: number | null = null;
    if (overrideVal !== undefined) {
      payloadRate = overrideVal;
    } else if (rateInput.trim() === '') {
      payloadRate = null;
    } else {
      const val = Number(rateInput);
      if (!Number.isFinite(val) || val < 10 || val > 250) {
        setSaveFeedback({
          type: 'err',
          text: isAr
            ? 'أدخل سعر دولار صاغة بين 10 و 250 ج.م أو اتركه فارغاً للسعر الرسمي العالمي'
            : 'Enter a Sagha USD rate between 10 and 250 EGP, or clear for Official Global Price',
        });
        return;
      }
      payloadRate = Math.round(val * 100) / 100;
    }

    setSavingDelta(true);
    setSaveFeedback(null);
    try {
      const res = await localGoldApi.updateSaghaDollarDelta({
        saghaDollarRateEgp: payloadRate,
        saghaBuySpread21Egp: parsedDraftSpread,
      });
      if (!res?.success) {
        setSaveFeedback({
          type: 'err',
          text: res?.error || (isAr ? 'تعذر الحفظ — تأكد من تسجيل الدخول بحساب الأدمن.' : 'Save failed — check admin sign-in.'),
        });
        return;
      }
      const savedRate = res.config?.saghaDollarRateEgp ?? payloadRate;
      setRateInput(savedRate !== null && savedRate !== undefined ? String(savedRate) : '');
      setSaveFeedback({
        type: 'ok',
        text:
          savedRate === null
            ? isAr
              ? 'تمت إزالة دولار الصاغة — السعر الرسمي العالمي الحي مفعّل الآن تلقائياً!'
              : 'Cleared! Now tracking live Official Global Price automatically.'
            : isAr
              ? `تم التحديث فوراً! الأسعار تتحرك الآن على دولار الصاغة (${Number(savedRate).toFixed(2)} ج.م)`
              : `Saved! Now tracking Sagha USD (${Number(savedRate).toFixed(2)} EGP)`,
      });
      setTimeout(() => {
        setSaveFeedback(null);
        setEditorOpen(false);
      }, 1400);
    } finally {
      setSavingDelta(false);
    }
  };

  const handleDeriveFrom21K = () => {
    const t21 = Number(target21Input);
    if (!Number.isFinite(t21) || t21 < 500 || liveXauUsd <= 500) return;
    const implied24 = (t21 * 24) / 21;
    const impliedUsd = Math.round(((implied24 * TROY_OUNCE_GRAMS) / liveXauUsd) * 100) / 100;
    setRateInput(Math.max(10, Math.min(250, impliedUsd)).toFixed(2));
  };

  const isHigherLocal = gap21Egp > 5;
  const isCheaperLocal = gap21Egp < -5;
  const egp = isAr ? 'ج.م' : 'EGP';
  const DirArrow = isAr ? ArrowUpLeft : ArrowUpRight;

  // Visual gauge ratio (centered at 50% when parity = 0%)
  const barPos = Math.max(8, Math.min(92, 50 + gapPercent * 4));

  return (
    <section
      aria-label={isAr ? 'الفجوة السعرية للذهب في مصر' : 'Egypt Gold Price Gap'}
      className="gpl-crystal-gold-slab p-4 sm:p-6 space-y-4"
    >
      {/* Header Strip */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#D5CFC2]/50 dark:border-white/10">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="gpl-crystal-pill inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-black text-[#7B5610] dark:text-[#F3DC96]">
              <ArabFlagIcon code="EG" className="w-4 h-3" />
              <Scale className="w-3.5 h-3.5 text-[#9E731C]" />
              <span>{isAr ? 'مؤشر الفجوة السعرية في مصر' : 'EGYPT FAIR PRICE GAP'}</span>
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                isVerifiedLocal
                  ? 'gpl-emerald-gem'
                  : 'gpl-crystal-pill text-[#6E6A62]'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
              <span>
                {isVerifiedLocal
                  ? isAr
                    ? snapshot?.modeLabelAr || 'صاغة حي'
                    : snapshot?.modeLabelEn || 'Live Sagha'
                  : isAr
                    ? 'مرجع عالمي رسمي حي'
                    : 'Live Official Global'}
              </span>
            </span>
          </div>

          <h2 className="text-base sm:text-xl font-black text-[#141416] dark:text-[#FFFDF7] leading-snug">
            {isAr
              ? 'الفرق بين السعر العادل العالمي الحي وسعر الذهب في مصر'
              : 'Egypt Sagha Price vs. Live Global Fair Price'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setSaveFeedback(null);
                setEditorOpen((v) => !v);
              }}
              className="gpl-gold3d-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-black cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{isAr ? 'تحديد دولار الصاغة' : 'Set Sagha USD'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowFormula((v) => !v)}
            className="gpl-crystal-pill inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-extrabold text-[#7B5610] dark:text-[#F3DC96] cursor-pointer"
          >
            <Info className="w-3.5 h-3.5" />
            <span>{isAr ? 'كيف تُحسب؟' : 'Formula'}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadSnapshot()}
            aria-label={isAr ? 'تحديث الفجوة' : 'Refresh Gap'}
            className="gpl-crystal-pill w-8 h-8 rounded-full inline-flex items-center justify-center text-[#7B5610] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Admin-Only Inline 1-Click Direct Sagha Dollar Rate Control */}
      {isAdmin && editorOpen && (
        <div className="rounded-2xl bg-white/85 dark:bg-[#151310]/90 border-2 border-[#C99B35]/60 p-3.5 sm:p-4 space-y-3 shadow-[0_12px_30px_rgba(180,132,32,0.14)]">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-black text-[#7B5610] dark:text-[#F3DC96] flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? 'تحكم الأدمن السريع — سعر دولار الصاغة (أو إزالته للسعر الرسمي العالمي)'
                  : 'Admin Quick Control — Direct Sagha USD Rate'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="w-6 h-6 rounded-full gpl-crystal-pill inline-flex items-center justify-center text-[#6E6A62] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Preset Pills relative to live Bank USD */}
          <div className="flex flex-wrap gap-1.5" dir="ltr">
            {[-0.5, 0.5, 1, 1.5, 2, 3].map((offset) => {
              const target = liveBankUsd > 0 ? Math.round((liveBankUsd + offset) * 100) / 100 : null;
              const active =
                target !== null &&
                rateInput.trim() !== '' &&
                Math.abs(Number(rateInput) - target) < 0.02;
              return (
                <button
                  key={offset}
                  type="button"
                  disabled={target === null}
                  onClick={() => {
                    if (target !== null) setRateInput(target.toFixed(2));
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-black gp-num cursor-pointer transition-all disabled:opacity-50 ${
                    active
                      ? 'gpl-gold3d-btn'
                      : 'gpl-crystal-pill text-[#18181B] dark:text-[#FFFDF7]'
                  }`}
                >
                  {target !== null
                    ? `${target.toFixed(2)} (${offset > 0 ? '+' : ''}${offset})`
                    : `${offset > 0 ? '+' : ''}${offset}`}
                </button>
              );
            })}
          </div>

          {/* Inputs Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <label className="text-[10.5px] font-extrabold text-[#57534E] dark:text-[#D9D1C0] block">
                {isAr ? 'سعر دولار الصاغة (ج.م)' : 'Sagha USD Rate (EGP)'}
              </label>
              <div className="flex items-center gap-1" dir="ltr">
                <button
                  type="button"
                  onClick={() => {
                    const base = rateInput.trim() !== '' && Number.isFinite(Number(rateInput))
                      ? Number(rateInput)
                      : liveBankUsd || 50;
                    setRateInput(Math.max(10, Math.round((base - 0.25) * 100) / 100).toFixed(2));
                  }}
                  className="gpl-crystal-pill px-2 py-1.5 rounded-lg text-[11px] font-black text-[#18181B] cursor-pointer"
                >
                  -0.25
                </button>
                <input
                  type="number"
                  step="0.05"
                  min="10"
                  max="250"
                  data-testid="gap-card-sagha-rate-input"
                  placeholder={isAr ? 'فارغ = الرسمي العالمي' : 'Empty = Official Global'}
                  value={rateInput}
                  onChange={(e) => setRateInput(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#1E1C18] border border-[#C99B35]/50 text-xs font-black gp-num text-center text-[#141416] dark:text-[#FFFDF7] outline-none placeholder:text-[10px] placeholder:font-normal"
                />
                <button
                  type="button"
                  onClick={() => {
                    const base = rateInput.trim() !== '' && Number.isFinite(Number(rateInput))
                      ? Number(rateInput)
                      : liveBankUsd || 50;
                    setRateInput(Math.min(250, Math.round((base + 0.25) * 100) / 100).toFixed(2));
                  }}
                  className="gpl-crystal-pill px-2 py-1.5 rounded-lg text-[11px] font-black text-[#18181B] cursor-pointer"
                >
                  +0.25
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10.5px] font-extrabold text-[#57534E] dark:text-[#D9D1C0] block">
                {isAr ? 'أو اكتب سعر عيار 21 الفعلي الآن' : 'Or enter live 21K Sagha price'}
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  dir="ltr"
                  placeholder={draft21 ? String(draft21) : '5850'}
                  value={target21Input}
                  onChange={(e) => setTarget21Input(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#1E1C18] border border-[#D5CFC2] dark:border-white/15 text-xs font-bold gp-num text-[#141416] dark:text-[#FFFDF7] outline-none"
                />
                <button
                  type="button"
                  onClick={handleDeriveFrom21K}
                  className="gpl-crystal-pill px-2.5 py-1.5 rounded-xl text-[10.5px] font-black text-[#7B5610] shrink-0 cursor-pointer"
                >
                  {isAr ? 'احسب' : 'Calc'}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10.5px] font-extrabold text-[#57534E] dark:text-[#D9D1C0] block">
                {isAr ? 'فرق البيع والشراء (عيار 21)' : '21K Buy/Sell Spread (EGP)'}
              </label>
              <input
                type="number"
                step="5"
                min="0"
                max="200"
                dir="ltr"
                value={spread21Input}
                onChange={(e) => setSpread21Input(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#1E1C18] border border-[#D5CFC2] dark:border-white/15 text-xs font-black gp-num text-center text-[#141416] dark:text-[#FFFDF7] outline-none"
              />
            </div>
          </div>

          {/* Live Preview + Action */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#D5CFC2]/50 dark:border-white/10">
            <div className="text-[11px] font-bold text-[#4A4742] dark:text-[#D9D1C0]">
              {isAr ? (
                <>
                  معاينة فورية: {hasDraftRateInput ? 'دولار الصاغة' : 'دولار البنك'}{' '}
                  <strong dir="ltr" className="gp-num text-[#7B5610] dark:text-[#F3DC96]">
                    {draftSaghaUsd.toFixed(2)} ج.م
                  </strong>{' '}
                  · عيار 21:{' '}
                  <strong dir="ltr" className="gp-num text-[#141416] dark:text-white">
                    {fmtNum(draft21, 0)} ج.م
                  </strong>{' '}
                  · الفجوة:{' '}
                  <strong dir="ltr" className="gp-num text-rose-600">
                    {fmtSigned(draftGap21, 0)} ج.م
                  </strong>
                </>
              ) : (
                <>
                  Preview: {hasDraftRateInput ? 'Sagha USD' : 'Bank USD'} <strong>{draftSaghaUsd.toFixed(2)}</strong> · 21K:{' '}
                  <strong>{fmtNum(draft21, 0)} EGP</strong> · Gap:{' '}
                  <strong>{fmtSigned(draftGap21, 0)} EGP</strong>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={savingDelta}
                data-testid="gap-card-clear-rate-btn"
                onClick={() => {
                  setRateInput('');
                  void handleSaveQuickDelta(null);
                }}
                className="gpl-crystal-pill px-3 py-1.5 rounded-full text-[11px] font-extrabold text-[#57534E] cursor-pointer"
              >
                {isAr ? 'إزالة (السعر الرسمي العالمي)' : 'Clear (Official Global)'}
              </button>
              <button
                type="button"
                disabled={savingDelta}
                data-testid="gap-card-save-rate-btn"
                onClick={() => void handleSaveQuickDelta()}
                className="gpl-gold3d-btn inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[11.5px] font-black cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {savingDelta
                    ? isAr ? 'جاري الحفظ...' : 'Saving...'
                    : rateInput.trim() === ''
                      ? isAr ? 'اعتماد الرسمي العالمي' : 'Use Official Global'
                      : isAr ? 'حفظ وتطبيق فوراً' : 'Apply Now'}
                </span>
              </button>
            </div>
          </div>

          {saveFeedback && (
            <div
              className={`rounded-xl px-3 py-2 text-[11px] font-black ${
                saveFeedback.type === 'ok'
                  ? 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/35'
                  : 'bg-rose-500/15 text-rose-700 border border-rose-500/35'
              }`}
            >
              {saveFeedback.text}
            </div>
          )}
        </div>
      )}

      {/* 3-Column Live Comparison Strip (Local Egypt vs Global Fair vs Live Gap) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* 1. Local Egypt Sagha 21K */}
        <div className="gpl-crystal-pill rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-[#7B5610] dark:text-[#F3DC96]">
              {isAr ? 'السعر داخل مصر (عيار 21)' : 'Egypt Local Price (21K)'}
            </span>
            <span className="gpl-gold3d-pill px-2 py-0.5 rounded-full text-[9.5px] font-black">
              {isAr ? 'الصاغة' : 'Sagha'}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span dir="ltr" className="gp-num-primary text-2xl sm:text-[26px] font-black text-[#141416] dark:text-[#FFFDF7]">
              {fmtNum(local21Sell, 0)}
            </span>
            <span className="text-xs font-extrabold text-[#8A6214]">{egp}</span>
          </div>
          <div className="flex items-center justify-between text-[11px] font-bold text-[#64605A] pt-1.5 border-t border-[#D5CFC2]/45 dark:border-white/10">
            <span>
              {isAr ? 'شراء:' : 'Buy:'}{' '}
              <strong dir="ltr" className="gp-num text-[#18181B] dark:text-[#FFFDF7]">
                {fmtNum(local21Buy, 0)}
              </strong>
            </span>
            <span>
              {isAr ? 'الجنيه:' : 'Pound:'}{' '}
              <strong dir="ltr" className="gp-num text-[#18181B] dark:text-[#FFFDF7]">
                {fmtNum(localPound, 0)}
              </strong>
            </span>
          </div>
        </div>

        {/* 2. Live Global Fair Price (Bank USD) */}
        <div className="gpl-crystal-pill rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-[#4A4742] dark:text-[#D9D1C0] flex items-center gap-1">
              <Globe className="w-3.5 h-3.5 text-[#9E731C]" />
              <span>{isAr ? 'السعر العادل العالمي الحي (21)' : 'Live Fair Price (21K)'}</span>
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span dir="ltr" className="gp-num-primary text-2xl sm:text-[26px] font-black text-[#141416] dark:text-[#FFFDF7]">
              {fmtNum(fair21, 0)}
            </span>
            <span className="text-xs font-extrabold text-[#6E6A62]">{egp}</span>
          </div>
          <div className="flex items-center justify-between text-[11px] font-bold text-[#64605A] pt-1.5 border-t border-[#D5CFC2]/45 dark:border-white/10">
            <span>
              {isAr ? 'الأونصة:' : 'Ounce:'}{' '}
              <strong dir="ltr" className="gp-num text-[#18181B] dark:text-[#FFFDF7]">
                ${fmtNum(liveXauUsd, 0)}
              </strong>
            </span>
            <span>
              {isAr ? 'البنك:' : 'Bank:'}{' '}
              <strong dir="ltr" className="gp-num text-[#18181B] dark:text-[#FFFDF7]">
                {fmtNum(liveBankUsd, 2)}
              </strong>
            </span>
          </div>
        </div>

        {/* 3. Live Gap & Implied Sagha Dollar */}
        <div className="gpl-crystal-pill !border-[#C99B35]/55 rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-[#7B5610] dark:text-[#F3DC96]">
              {isAr ? 'الفجوة السعرية (للجرام 21)' : 'Live 21K Price Gap'}
            </span>
            <span
              dir="ltr"
              className={`gp-num px-2.5 py-0.5 rounded-full text-[10.5px] font-black ${
                isHigherLocal
                  ? 'gpl-ruby-gem'
                  : isCheaperLocal
                    ? 'gpl-emerald-gem'
                    : 'gpl-gold3d-pill'
              }`}
            >
              {fmtSigned(gapPercent, 2)}%
            </span>
          </div>

          <div className="flex items-baseline gap-1.5">
            <span
              dir="ltr"
              className={`gp-num-primary text-2xl sm:text-[26px] font-black inline-flex items-center gap-1 ${
                isHigherLocal
                  ? 'text-rose-600'
                  : isCheaperLocal
                    ? 'text-emerald-700'
                    : 'text-[#141416] dark:text-[#FFFDF7]'
              }`}
            >
              {isHigherLocal ? (
                <TrendingUp className="w-4 h-4 shrink-0" />
              ) : isCheaperLocal ? (
                <TrendingDown className="w-4 h-4 shrink-0" />
              ) : (
                <Activity className="w-4 h-4 shrink-0 text-[#9E731C]" />
              )}
              <span>{fmtSigned(gap21Egp, 0)}</span>
            </span>
            <span className="text-xs font-extrabold text-[#6E6A62]">
              {egp} / {isAr ? 'جم' : 'g'}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] font-bold text-[#64605A] pt-1.5 border-t border-[#D5CFC2]/45 dark:border-white/10">
            <span>{isAr ? 'دولار الصاغة:' : 'Sagha USD:'}</span>
            <span dir="ltr" className="gp-num font-black text-[#7B5610] dark:text-[#F3DC96]">
              {fmtNum(saghaUsdEgp, 2)} {egp}{' '}
              <span className="text-[10px] text-[#6E6A62]">
                ({fmtSigned(saghaDollarDelta, 2)})
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Compact Visual Fair-vs-Local Meter + Verdict */}
      <div className="rounded-2xl bg-white/60 dark:bg-white/[0.03] border border-white/90 dark:border-white/10 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold">
          <span className="text-emerald-700">
            {isAr ? 'أرخص من العالمي (فرصة)' : 'Discount vs Global'}
          </span>
          <span className="text-[#141416] dark:text-[#FFFDF7]">
            {isHigherLocal
              ? isAr
                ? `السوق المصري أعلى من السعر العادل بـ ${fmtNum(Math.abs(gap21Egp), 0)} ${egp}/جم (عيار 24: ${fmtSigned(gap24Egp, 0)} ${egp})`
                : `Local market trades +${fmtNum(Math.abs(gap21Egp), 0)} EGP/g above global parity`
              : isCheaperLocal
                ? isAr
                  ? `السوق المصري أرخص من السعر العادل بـ ${fmtNum(Math.abs(gap21Egp), 0)} ${egp}/جم`
                  : `Local market trades ${fmtNum(Math.abs(gap21Egp), 0)} EGP/g below global parity`
                : isAr
                  ? 'السوق المصري متوازن حالياً مع السعر العادل العالمي'
                  : 'Egypt gold is currently aligned with live global fair parity'}
          </span>
          <span className="text-rose-600">
            {isAr ? 'أعلى من العالمي (علاوة)' : 'Local Premium'}
          </span>
        </div>

        <div className="relative h-2.5 rounded-full bg-gradient-to-r from-emerald-400 via-[#DFBA5D] to-rose-400">
          <span
            aria-hidden="true"
            className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full gpl-gold3d-orb !border-2 !border-white transition-all duration-500"
            style={{ left: `calc(${barPos}% - 8px)` }}
          />
        </div>
      </div>

      {/* Expandable Formula Note */}
      {showFormula && (
        <div className="gpl-crystal-pill rounded-2xl p-3.5 text-xs text-[#4A4742] dark:text-[#D9D1C0] leading-relaxed space-y-1">
          <div className="font-black text-[#7B5610] dark:text-[#F3DC96]">
            {isAr ? 'معادلة الفجوة السعرية ودولار الصاغة:' : 'How Fair Price & Gap Are Calculated:'}
          </div>
          <p>
            {isAr
              ? 'السعر العادل لجرام 24 = (سعر الأونصة العالمية XAU/USD ÷ 31.1035) × سعر الدولار البنكي الرسمي. الفجوة السعرية = سعر الصاغة المحلي − السعر العادل العالمي (بدون مصنعية أو دمغة).'
              : 'Global Fair 24K = (XAU/USD ÷ 31.1035) × Official Bank USD/EGP. Price Gap = Egypt Local Sagha Price − Global Fair Price (excluding making fees & stamp taxes).'}
          </p>
        </div>
      )}

      {/* Footer CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <span className="text-[11px] font-semibold text-[#6E6A62]">
          {isAr
            ? `عيار 24 المحلي: ${fmtNum(local24Sell, 0)} ${egp} · العادل العالمي: ${fmtNum(fair24, 0)} ${egp}`
            : `Local 24K: ${fmtNum(local24Sell, 0)} EGP · Global Fair 24K: ${fmtNum(fair24, 0)} EGP`}
        </span>
        <button
          type="button"
          onClick={onNavigateEgypt}
          className="gpl-crystal-pill inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-black text-[#18181B] dark:text-[#FFFDF7] cursor-pointer"
        >
          <span>{isAr ? 'تحليل سوق مصر والصاغة الكامل' : 'Full Egypt Market & Gap'}</span>
          <DirArrow className="w-3.5 h-3.5 text-[#9E731C]" />
        </button>
      </div>
    </section>
  );
};

export default EgyptFairPriceGapCard;
