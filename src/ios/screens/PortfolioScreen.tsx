import React, { useEffect, useMemo, useState } from 'react';
import { Briefcase, LayoutGrid, Lock, Plus, Trash2, Unlock } from 'lucide-react';
import { getIosCountry } from '../countries';
import type {
  CountryGoldSnapshot,
  EgyptLocalSnapshot,
  IosLang,
  KaratKey,
  LocalPortfolioItem,
} from '../types';
import { IosNativeAdSlot } from '../components/IosNativeAdSlot';
import { triggerHaptic } from '../native/bridges';

interface PortfolioScreenProps {
  lang: IosLang;
  countrySlug: string;
  egypt: EgyptLocalSnapshot | null;
  countryGold: CountryGoldSnapshot | null;
  items: LocalPortfolioItem[];
  locked: boolean;
  biometryType: 'faceID' | 'touchID' | 'none';
  externalAddTrigger?: number;
  onUnlock: () => Promise<void>;
  onLock: () => void;
  onSaveItems: (items: LocalPortfolioItem[]) => void;
  onNavigateSettings?: () => void;
}

const KARAT_IMG: Record<KaratKey, string> = {
  '24': '/assets/goldprice/cards3d/karat-24-bar.webp',
  '22': '/assets/goldprice/cards3d/karat-22-rings.webp',
  '21': '/assets/goldprice/cards3d/gold-pound-coin.webp',
  '18': '/assets/goldprice/cards3d/karat-18-ring.webp',
  '14': '/assets/goldprice/cards3d/karat-14-ring.webp',
};

export const PortfolioScreen: React.FC<PortfolioScreenProps> = ({
  lang,
  countrySlug,
  egypt,
  countryGold,
  items,
  locked,
  biometryType,
  externalAddTrigger = 0,
  onUnlock,
  onLock,
  onSaveItems,
  onNavigateSettings,
}) => {
  const isAr = lang === 'ar';
  const country = getIosCountry(countrySlug);
  const [label, setLabel] = useState('');
  const [karat, setKarat] = useState<KaratKey>(country.defaultKarat);
  const [grams, setGrams] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (externalAddTrigger > 0 && !locked) {
      setAdding((v) => !v);
    }
  }, [externalAddTrigger, locked]);

  const liveUnitPrice = useMemo(() => {
    const map: Record<KaratKey, number> =
      countrySlug === 'egypt' && egypt
        ? {
            '24': egypt.karats.k24.buy || egypt.karats.k24.sell,
            '22': egypt.karats.k22.buy || egypt.karats.k22.sell,
            '21': egypt.karats.k21.buy || egypt.karats.k21.sell,
            '18': egypt.karats.k18.buy || egypt.karats.k18.sell,
            '14': egypt.karats.k14.buy || egypt.karats.k14.sell,
          }
        : {
            '24': countryGold?.prices?.k24 || 0,
            '22': countryGold?.prices?.k22 || 0,
            '21': countryGold?.prices?.k21 || 0,
            '18': countryGold?.prices?.k18 || 0,
            '14': countryGold?.prices?.k14 || 0,
          };
    return map;
  }, [countrySlug, egypt, countryGold]);

  const fmt = (v: number) =>
    v.toLocaleString('en-US', {
      minimumFractionDigits: country.decimals,
      maximumFractionDigits: country.decimals,
    });

  if (locked) {
    const bioLabel =
      biometryType === 'faceID'
        ? 'Face ID'
        : biometryType === 'touchID'
        ? 'Touch ID'
        : isAr
        ? 'رمز الجهاز'
        : 'Passcode';
    return (
      <div className="min-h-[62dvh] flex flex-col items-center justify-center text-center px-6 space-y-5">
        <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-[#12161E] to-[#0A0C11] border border-[#D4AF37]/45 flex items-center justify-center shadow-[0_12px_28px_rgba(212,175,55,0.2)]">
          <Lock className="w-9 h-9 text-[#F4D57A]" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-black">{isAr ? 'محفظة الذهب محمية' : 'Gold Portfolio Locked'}</h2>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-xs leading-relaxed">
            {isAr
              ? `مقتنياتك محفوظة بأمان على جهازك فقط. افتحها باستخدام ${bioLabel}.`
              : `Your holdings stay private on this device. Unlock with ${bioLabel}.`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onUnlock()}
          className="px-6 py-3 rounded-2xl bg-gradient-to-r from-[#F6DC8B] via-[#D4AF37] to-[#A57A14] text-[#0B0802] font-black text-sm flex items-center gap-2 shadow-lg"
        >
          <Unlock className="w-4 h-4" />
          <span>{isAr ? `فتح بـ ${bioLabel}` : `Unlock with ${bioLabel}`}</span>
        </button>
      </div>
    );
  }

  const totalCost = items.reduce((s, it) => s + it.grams * it.buyPricePerGram, 0);
  const totalValue = items.reduce(
    (s, it) => s + it.grams * (liveUnitPrice[it.karat] || it.buyPricePerGram),
    0
  );
  const totalGrams = items.reduce((s, it) => s + it.grams, 0);
  const pnl = totalValue - totalCost;
  const pnlPct = totalCost > 0 ? (pnl / totalCost) * 100 : 0;
  const currLabel = isAr ? country.symbolAr : country.symbolEn;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const g = parseFloat(grams);
    const bp = parseFloat(buyPrice) || liveUnitPrice[karat] || 0;
    if (!Number.isFinite(g) || g <= 0 || bp <= 0) return;
    const next: LocalPortfolioItem[] = [
      {
        id: `p_${Date.now().toString(36)}`,
        label: label.trim() || (isAr ? `ذهب عيار ${karat}` : `${karat}K Gold`),
        karat,
        grams: g,
        buyPricePerGram: bp,
        countrySlug,
        currency: country.currencyCode,
        purchasedAt: new Date().toISOString(),
      },
      ...items,
    ];
    onSaveItems(next);
    setLabel('');
    setGrams('');
    setBuyPrice('');
    setAdding(false);
    void triggerHaptic('medium');
  };

  return (
    <div className="space-y-3 pb-6">
      {/* Concept 1 Net Holdings Value Hero Card */}
      <div className="rounded-[22px] p-4 bg-[#10131B] text-white border border-[#D4AF37]/38 shadow-[0_12px_28px_rgba(0,0,0,0.45)] space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#94A3B8]">
            {isAr ? 'القيمة الحالية الصافية' : 'Net Portfolio Value'}
          </span>
          <div className="flex items-center gap-2">
            <span
              dir="ltr"
              className={`gp-num px-2.5 py-0.5 rounded-full text-[11px] font-black border ${
                pnl >= 0
                  ? 'bg-[#10B981]/16 border-[#10B981]/40 text-[#34D399]'
                  : 'bg-rose-500/16 border-rose-500/40 text-rose-300'
              }`}
            >
              {pnlPct >= 0 ? '+' : ''}
              {pnlPct.toFixed(1)}% {pnl >= 0 ? '▲' : '▼'}
            </span>
            {biometryType !== 'none' && (
              <button
                type="button"
                onClick={onLock}
                className="text-[10.5px] font-bold text-[#CBD5E1] flex items-center gap-1 bg-white/8 border border-white/10 px-2.5 py-1 rounded-full"
              >
                <Lock className="w-3 h-3 text-[#D4AF37]" />
                <span>{isAr ? 'قفل' : 'Lock'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-baseline justify-end gap-1.5" dir="ltr">
          <span className="text-sm font-extrabold text-[#D4AF37]" dir={isAr ? 'rtl' : 'ltr'}>
            {currLabel}
          </span>
          <span className="gp-num text-[33px] font-black leading-none text-white">
            {fmt(totalValue)}
          </span>
        </div>

        {/* 3 Inner Metric Boxes: Net Profit | Cost | Net Weight */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl p-2.5 bg-white/[0.04] border border-white/[0.07] text-center">
            <div className="text-[10px] font-bold text-[#94A3B8]">
              {isAr ? 'الربح / الخسارة' : 'Profit / Loss'}
            </div>
            <div
              dir="ltr"
              className={`gp-num text-xs sm:text-sm font-black mt-1 ${
                pnl >= 0 ? 'text-[#34D399]' : 'text-rose-400'
              }`}
            >
              {pnl >= 0 ? '+' : ''}
              {fmt(pnl)}
            </div>
          </div>
          <div className="rounded-xl p-2.5 bg-white/[0.04] border border-white/[0.07] text-center">
            <div className="text-[10px] font-bold text-[#94A3B8]">
              {isAr ? 'التكلفة' : 'Total Cost'}
            </div>
            <div dir="ltr" className="gp-num text-xs sm:text-sm font-black text-white mt-1">
              {fmt(totalCost)}
            </div>
          </div>
          <div className="rounded-xl p-2.5 bg-white/[0.04] border border-white/[0.07] text-center">
            <div className="text-[10px] font-bold text-[#94A3B8]">
              {isAr ? 'الوزن الصافي' : 'Net Weight'}
            </div>
            <div className="gp-num text-xs sm:text-sm font-black text-[#F4D57A] mt-1">
              {totalGrams.toFixed(1)} {isAr ? 'جم' : 'g'}
            </div>
          </div>
        </div>
      </div>

      {/* Home Screen Portfolio Widget Info Card */}
      <button
        type="button"
        onClick={() => onNavigateSettings?.()}
        className="w-full rounded-2xl px-3.5 py-3 bg-white dark:bg-[#10131B] border border-[#E5DEC9] dark:border-[#D4AF37]/24 flex items-center justify-between gap-3 text-start"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/14 border border-[#D4AF37]/30 flex items-center justify-center text-[#9A7418] dark:text-[#F4D57A] shrink-0">
            <LayoutGrid className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black text-[#131722] dark:text-white truncate">
              {isAr ? 'ويدجيت المحفظة على الشاشة الرئيسية' : 'Home Screen Portfolio Widget'}
            </div>
            <div className="text-[10.5px] font-bold text-[#64748B] dark:text-[#94A3B8] truncate">
              {isAr
                ? 'تابع قيمة ذهبك وأرباحك لحظياً بدون فتح التطبيق'
                : 'Track live value & profit right from your Home Screen'}
            </div>
          </div>
        </div>
        <span className="text-xs font-black text-[#9A7418] dark:text-[#D4AF37] shrink-0">↖</span>
      </button>

      {adding && (
        <form
          onSubmit={handleAdd}
          className="rounded-2xl p-4 bg-white dark:bg-[#10131B] border border-[#D4AF37]/35 space-y-3"
        >
          <input
            type="text"
            placeholder={isAr ? 'اسم القطعة (مثلاً: سبيكة BTC 10 جم)' : 'Label (e.g. 10g Swiss Bar)'}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#07090E] border border-black/10 dark:border-white/12 text-xs font-bold"
          />
          <div className="grid grid-cols-5 gap-1.5">
            {(['24', '22', '21', '18', '14'] as KaratKey[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKarat(k)}
                className={`py-2 rounded-xl text-xs font-extrabold border ${
                  karat === k
                    ? 'bg-gradient-to-r from-[#F6DC8B] to-[#D4AF37] text-[#0B0802] border-[#F6DC8B]'
                    : 'bg-[#F8FAFC] dark:bg-white/[0.04] border-transparent text-[#64748B] dark:text-[#CBD5E1]'
                }`}
              >
                {k}K
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="number"
              inputMode="decimal"
              required
              placeholder={isAr ? 'الوزن بالجرام' : 'Weight (g)'}
              value={grams}
              onChange={(e) => setGrams(e.target.value)}
              dir="ltr"
              className="gp-num w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#07090E] border border-black/10 dark:border-white/12 text-xs font-bold"
            />
            <input
              type="number"
              inputMode="decimal"
              placeholder={
                isAr
                  ? `سعر الشراء/جم (${fmt(liveUnitPrice[karat] || 0)})`
                  : `Buy price/g (${fmt(liveUnitPrice[karat] || 0)})`
              }
              value={buyPrice}
              onChange={(e) => setBuyPrice(e.target.value)}
              dir="ltr"
              className="gp-num w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#07090E] border border-black/10 dark:border-white/12 text-xs font-bold"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#F6DC8B] via-[#D4AF37] to-[#A57A14] text-[#0B0802] text-xs font-black"
          >
            {isAr ? 'حفظ القطعة في المحفظة' : 'Save Gold Holding'}
          </button>
        </form>
      )}

      {/* Native Ad 1 */}
      <IosNativeAdSlot slotKey="ios:portfolio:1" variant="compact" priority={10} />

      <div className="flex items-center justify-between px-1 pt-0.5">
        <span className="text-xs font-black text-[#131722] dark:text-[#E2E8F0]">
          {isAr ? `الحيازات المسجلة (${items.length})` : `Holdings (${items.length})`}
        </span>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="text-[11px] font-extrabold text-[#9A7418] dark:text-[#F4D57A] inline-flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isAr ? 'إضافة قطعة' : 'Add Holding'}</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-3xl p-6 bg-white dark:bg-[#10131B] border border-[#E5DEC9] dark:border-[#D4AF37]/24 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/14 border border-[#D4AF37]/30 flex items-center justify-center mx-auto text-[#D4AF37]">
            <Briefcase className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <div className="text-sm font-black text-[#131722] dark:text-white">
              {isAr ? 'ابدأ بتسجيل أول قطعة ذهب أو سبيكة' : 'Record your first gold bar or coin'}
            </div>
            <p className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8] max-w-xs mx-auto leading-relaxed">
              {isAr
                ? 'سيتم حساب أرباحك وخسائرك لحظياً حسب سعر السوق الحالي مع حماية كاملة على جهازك.'
                : 'Your live profit and loss will update automatically in real time.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#F6DC8B] via-[#D4AF37] to-[#A57A14] text-[#0B0802] text-xs font-black shadow-md"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>{isAr ? 'إضافة حيازة الآن' : 'Add Holding Now'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((it) => {
            const curUnit = liveUnitPrice[it.karat] || it.buyPricePerGram;
            const curVal = it.grams * curUnit;
            const diff = curVal - it.grams * it.buyPricePerGram;
            return (
              <div
                key={it.id}
                className="rounded-2xl p-3.5 bg-white dark:bg-[#10131B] border border-[#E5DEC9] dark:border-[#D4AF37]/24 flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={KARAT_IMG[it.karat] || KARAT_IMG['21']}
                    alt={`${it.karat}K`}
                    className="w-9 h-9 object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-[13px] font-black text-[#131722] dark:text-white truncate">
                      {it.label}
                    </div>
                    <div className="gp-num text-[10.5px] font-bold text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                      {it.grams} {isAr ? 'جم' : 'g'} • {it.karat}K •{' '}
                      {isAr ? 'شراء' : 'Buy'} {fmt(it.buyPricePerGram)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="text-end">
                    <div dir="ltr" className="gp-num text-sm font-black text-[#131722] dark:text-white">
                      {fmt(curVal)} {currLabel}
                    </div>
                    <div
                      dir="ltr"
                      className={`gp-num text-[11px] font-extrabold ${
                        diff >= 0 ? 'text-[#34D399]' : 'text-rose-400'
                      }`}
                    >
                      {diff >= 0 ? '+' : ''}
                      {fmt(diff)} {diff >= 0 ? '▲' : '▼'}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={isAr ? 'حذف' : 'Delete'}
                    onClick={() => onSaveItems(items.filter((x) => x.id !== it.id))}
                    className="p-2 rounded-xl text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Native Ad 2 */}
      <IosNativeAdSlot slotKey="ios:portfolio:2" variant="full" priority={9} />
    </div>
  );
};
