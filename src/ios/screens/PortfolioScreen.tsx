import React, { useMemo, useState } from 'react';
import { Lock, Plus, Trash2, Unlock } from 'lucide-react';
import { getIosCountry } from '../countries';
import type { CountryGoldSnapshot, EgyptLocalSnapshot, IosLang, KaratKey, LocalPortfolioItem } from '../types';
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
  onUnlock: () => Promise<void>;
  onLock: () => void;
  onSaveItems: (items: LocalPortfolioItem[]) => void;
}

export const PortfolioScreen: React.FC<PortfolioScreenProps> = ({
  lang,
  countrySlug,
  egypt,
  countryGold,
  items,
  locked,
  biometryType,
  onUnlock,
  onLock,
  onSaveItems,
}) => {
  const isAr = lang === 'ar';
  const country = getIosCountry(countrySlug);
  const [label, setLabel] = useState('');
  const [karat, setKarat] = useState<KaratKey>(country.defaultKarat);
  const [grams, setGrams] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  const [adding, setAdding] = useState(false);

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
    v.toLocaleString('en-US', { minimumFractionDigits: country.decimals, maximumFractionDigits: country.decimals });

  if (locked) {
    const bioLabel =
      biometryType === 'faceID' ? 'Face ID' : biometryType === 'touchID' ? 'Touch ID' : isAr ? 'رمز الجهاز' : 'Passcode';
    return (
      <div className="min-h-[60dvh] flex flex-col items-center justify-center text-center px-6 space-y-5">
        <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-[#12161E] to-[#1E2430] border border-[#D4AF37]/45 flex items-center justify-center shadow-xl">
          <Lock className="w-9 h-9 text-[#F3D26B]" />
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
          className="px-6 py-3 rounded-2xl bg-gradient-to-r from-[#C89B2B] via-[#F2D16B] to-[#C89B2B] text-[#110D03] font-black text-sm flex items-center gap-2 shadow-lg"
        >
          <Unlock className="w-4 h-4" />
          <span>{isAr ? `فتح بـ ${bioLabel}` : `Unlock with ${bioLabel}`}</span>
        </button>
      </div>
    );
  }

  const totalCost = items.reduce((s, it) => s + it.grams * it.buyPricePerGram, 0);
  const totalValue = items.reduce((s, it) => s + it.grams * (liveUnitPrice[it.karat] || it.buyPricePerGram), 0);
  const totalGrams = items.reduce((s, it) => s + it.grams, 0);
  const pnl = totalValue - totalCost;
  const pnlPct = totalCost > 0 ? (pnl / totalCost) * 100 : 0;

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
    <div className="space-y-4 pb-6">
      <div className="rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-[#12161E] via-[#1B202B] to-[#0B0E11] text-white border border-[#D4AF37]/40 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-[#F3D26B]">{isAr ? 'القيمة الحالية للمقتنيات' : 'Current Holdings Value'}</span>
          <button
            type="button"
            onClick={onLock}
            className="text-[11px] font-bold text-[#CBD5E1] flex items-center gap-1 bg-white/10 px-2.5 py-1 rounded-full"
          >
            <Lock className="w-3 h-3" />
            <span>{isAr ? 'قفل' : 'Lock'}</span>
          </button>
        </div>
        <div dir="ltr" className="text-3xl font-black tabular-nums">
          {fmt(totalValue)} <span className="text-sm text-[#CBD5E1]">{isAr ? country.symbolAr : country.symbolEn}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#94A3B8]">{isAr ? `الوزن الكلي: ${totalGrams.toFixed(2)} جم` : `Total: ${totalGrams.toFixed(2)}g`}</span>
          <span dir="ltr" className={`font-extrabold tabular-nums ${pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {pnl >= 0 ? '+' : ''}
            {fmt(pnl)} ({pnlPct >= 0 ? '+' : ''}
            {pnlPct.toFixed(1)}%)
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setAdding((v) => !v)}
        className="w-full py-3 rounded-2xl border border-dashed border-[#D4AF37] text-[#7A580A] dark:text-[#F3D26B] text-xs font-black flex items-center justify-center gap-2 bg-[#D4AF37]/5"
      >
        <Plus className="w-4 h-4" />
        <span>{isAr ? 'إضافة قطعة ذهب' : 'Add Gold Holding'}</span>
      </button>

      {adding && (
        <form onSubmit={handleAdd} className="rounded-2xl p-4 bg-white dark:bg-[#151921] border border-[#E5E7EB] dark:border-white/10 space-y-3">
          <input
            type="text"
            placeholder={isAr ? 'اسم القطعة (مثلاً: سبيكة 10 جم)' : 'Label (e.g. 10g bar)'}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 text-xs font-bold"
          />
          <div className="grid grid-cols-5 gap-1.5">
            {(['24', '22', '21', '18', '14'] as KaratKey[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKarat(k)}
                className={`py-2 rounded-xl text-xs font-extrabold border ${
                  karat === k ? 'bg-[#12161E] text-[#F3D26B] border-[#D4AF37]' : 'bg-[#F8FAFC] dark:bg-white/5 border-transparent'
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
              className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 text-xs font-bold"
            />
            <input
              type="number"
              inputMode="decimal"
              placeholder={isAr ? `سعر الشراء/جم (${fmt(liveUnitPrice[karat] || 0)})` : `Buy price/g (${fmt(liveUnitPrice[karat] || 0)})`}
              value={buyPrice}
              onChange={(e) => setBuyPrice(e.target.value)}
              dir="ltr"
              className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 text-xs font-bold"
            />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#D4AF37] text-[#110D03] text-xs font-black">
            {isAr ? 'حفظ في المحفظة' : 'Save Holding'}
          </button>
        </form>
      )}

      {items.length === 0 ? (
        <div className="text-center py-10 text-xs text-[#64748B] dark:text-[#94A3B8]">
          {isAr ? 'لا توجد مقتنيات مسجلة بعد. أضف أول قطعة لمتابعة قيمتها لحظياً.' : 'No holdings yet. Add your first piece to track live value.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((it) => {
            const cur = it.grams * (liveUnitPrice[it.karat] || it.buyPricePerGram);
            const diff = cur - it.grams * it.buyPricePerGram;
            return (
              <div key={it.id} className="rounded-2xl p-3.5 bg-white dark:bg-[#151921] border border-[#E5E7EB] dark:border-white/10 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">{it.label}</div>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    {it.grams} {isAr ? 'جم' : 'g'} · {it.karat}K · {isAr ? 'شراء' : 'Buy'} {fmt(it.buyPricePerGram)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-end">
                    <div dir="ltr" className="text-sm font-black tabular-nums">{fmt(cur)}</div>
                    <div dir="ltr" className={`text-[10.5px] font-bold tabular-nums ${diff >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {diff >= 0 ? '+' : ''}
                      {fmt(diff)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSaveItems(items.filter((x) => x.id !== it.id))}
                    className="p-2 text-rose-500"
                    aria-label={isAr ? 'حذف' : 'Delete'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <IosNativeAdSlot slotKey="ios:portfolio:1" variant="compact" priority={10} />
      <IosNativeAdSlot slotKey="ios:portfolio:2" variant="full" priority={9} />
    </div>
  );
};
