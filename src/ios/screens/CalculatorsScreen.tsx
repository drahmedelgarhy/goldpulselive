import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Check, Coins, Copy, RotateCcw, Scale, Share2 } from 'lucide-react';
import { getIosCountry } from '../countries';
import type { CountryGoldSnapshot, EgyptLocalSnapshot, IosLang, KaratKey } from '../types';
import { IosNativeAdSlot } from '../components/IosNativeAdSlot';
import { shareTextNative, triggerHaptic } from '../native/bridges';

interface CalculatorsScreenProps {
  lang: IosLang;
  countrySlug: string;
  egypt: EgyptLocalSnapshot | null;
  countryGold: CountryGoldSnapshot | null;
  initialMode?: 'gram' | 'bullion' | 'zakat';
}

const BULLION_WEIGHTS = [1, 2.5, 5, 10, 20, 31.1035, 50, 100, 1000];

export const CalculatorsScreen: React.FC<CalculatorsScreenProps> = ({
  lang,
  countrySlug,
  egypt,
  countryGold,
  initialMode = 'gram',
}) => {
  const isAr = lang === 'ar';
  const country = getIosCountry(countrySlug);
  const [mode, setMode] = useState<'gram' | 'bullion' | 'zakat'>(initialMode);
  const [karat, setKarat] = useState<KaratKey>(country.defaultKarat);
  const [grams, setGrams] = useState('10');
  const [makingFee, setMakingFee] = useState('110');
  const [zakatGrams, setZakatGrams] = useState('100');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const prices = useMemo(() => {
    if (countrySlug === 'egypt' && egypt) {
      return {
        '24': egypt.karats.k24.sell,
        '22': egypt.karats.k22.sell,
        '21': egypt.karats.k21.sell,
        '18': egypt.karats.k18.sell,
        '14': egypt.karats.k14.sell,
      } as Record<KaratKey, number>;
    }
    if (countryGold?.prices) {
      return {
        '24': countryGold.prices.k24,
        '22': countryGold.prices.k22,
        '21': countryGold.prices.k21,
        '18': countryGold.prices.k18,
        '14': countryGold.prices.k14,
      } as Record<KaratKey, number>;
    }
    return { '24': 0, '22': 0, '21': 0, '18': 0, '14': 0 } as Record<KaratKey, number>;
  }, [countrySlug, egypt, countryGold]);

  const currLabel = isAr ? country.symbolAr : country.symbolEn;
  const fmt = (v: number, dec = country.decimals) =>
    v.toLocaleString('en-US', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    });

  const g = Math.max(0, parseFloat(grams) || 0);
  const fee = Math.max(0, parseFloat(makingFee) || 0);
  const unitPrice = prices[karat] || 0;
  const rawTotal = g * unitPrice;
  const feeTotal = g * fee;
  const taxOnFee = countrySlug === 'egypt' ? feeTotal * 0.14 : 0;
  const grandTotal = rawTotal + feeTotal + taxOnFee;

  const zg = Math.max(0, parseFloat(zakatGrams) || 0);
  const pure24Grams = zg * (Number(karat) / 24);
  const nisabMet = pure24Grams >= 85;
  const zakatAmount = nisabMet ? pure24Grams * prices['24'] * 0.025 : 0;

  const buildSummaryText = () =>
    isAr
      ? `حاسبة الذهب — نبض الذهب مباشر (${country.nameAr})\nالعيار: عيار ${karat} (${fmt(unitPrice)} ${currLabel}/جم)\nالوزن: ${g} جم\nقيمة الذهب الخام: ${fmt(rawTotal)} ${currLabel}\nالمصنعية والضريبة: ${fmt(feeTotal + taxOnFee)} ${currLabel}\nالإجمالي الشامل النهائي: ${fmt(grandTotal)} ${currLabel}`
      : `Gold Calculator — GoldPulse Live (${country.nameEn})\nKarat: ${karat}K (${fmt(unitPrice)} ${currLabel}/g)\nWeight: ${g}g\nRaw Gold: ${fmt(rawTotal)} ${currLabel}\nMaking Fee: ${fmt(feeTotal + taxOnFee)} ${currLabel}\nFinal Total: ${fmt(grandTotal)} ${currLabel}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildSummaryText());
      setCopied(true);
      void triggerHaptic('light');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleShareCalc = async () => {
    void triggerHaptic('light');
    await shareTextNative(
      isAr ? 'حاسبة نبض الذهب مباشر' : 'GoldPulse Live Calculator',
      buildSummaryText(),
      'https://goldpulselive.com'
    );
  };

  return (
    <div className="space-y-3 pb-6">
      {/* Concept 1 3-Segment Gold Capsule (المصنعية | السبائك | الزكاة) */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#ECE9DF] dark:bg-[#0C0F15] border border-black/5 dark:border-white/[0.08]">
        {(
          [
            { id: 'gram', labelAr: 'المصنعية', labelEn: 'Making Fee', icon: Calculator },
            { id: 'bullion', labelAr: 'السبائك', labelEn: 'Bullion', icon: Coins },
            { id: 'zakat', labelAr: 'الزكاة', labelEn: 'Zakat', icon: Scale },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = mode === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setMode(t.id);
                void triggerHaptic('light');
              }}
              className={`py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                active
                  ? 'bg-gradient-to-br from-[#F6DC8B] via-[#D4AF37] to-[#A57A14] text-[#0B0802] shadow-[0_4px_14px_rgba(212,175,55,0.28)]'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{isAr ? t.labelAr : t.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* ==================================================================== */}
      {/* MODE 1: MAKING FEE RECEIPT CALCULATOR (حاسبة المصنعية والضريبة)      */}
      {/* ==================================================================== */}
      {mode === 'gram' && (
        <div className="rounded-[22px] p-4 bg-white dark:bg-[#10131B] border border-[#E5DEC9] dark:border-[#D4AF37]/28 space-y-3.5 shadow-sm">
          <label className="block space-y-1.5 text-xs font-extrabold">
            <span className="text-[#475569] dark:text-[#CBD5E1]">{isAr ? 'العيار' : 'Karat'}</span>
            <select
              value={karat}
              onChange={(e) => setKarat(e.target.value as KaratKey)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-white/[0.04] border border-[#D4AF37]/35 text-[13.5px] font-black text-[#131722] dark:text-white"
            >
              {(['24', '22', '21', '18', '14'] as KaratKey[]).map((k) => (
                <option key={k} value={k} className="bg-[#10131B] text-white">
                  {isAr
                    ? `عيار ${k} (${fmt(prices[k] || 0)} ${currLabel})`
                    : `${k}K Gold (${fmt(prices[k] || 0)} ${currLabel})`}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1.5 text-xs font-extrabold">
              <span className="text-[#475569] dark:text-[#CBD5E1]">
                {isAr ? 'الوزن (جرام)' : 'Weight (g)'}
              </span>
              <input
                type="number"
                inputMode="decimal"
                value={grams}
                onChange={(e) => setGrams(e.target.value)}
                dir="ltr"
                className="gp-num w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-white/[0.04] border border-black/10 dark:border-white/12 text-sm font-black"
              />
            </label>
            <label className="space-y-1.5 text-xs font-extrabold">
              <span className="text-[#475569] dark:text-[#CBD5E1]">
                {isAr ? `المصنعية / جم (${currLabel})` : `Fee / g (${currLabel})`}
              </span>
              <input
                type="number"
                inputMode="decimal"
                value={makingFee}
                onChange={(e) => setMakingFee(e.target.value)}
                dir="ltr"
                className="gp-num w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-white/[0.04] border border-black/10 dark:border-white/12 text-sm font-black"
              />
            </label>
          </div>

          {/* Itemized Dark-Gold Receipt Box */}
          <div className="rounded-2xl p-3.5 bg-[#0A0C11] text-white border border-[#D4AF37]/28 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#94A3B8] font-bold">
                {isAr ? `سعر جرام الخام (${karat}K):` : `Raw gram (${karat}K):`}
              </span>
              <span className="gp-num font-extrabold text-[#F1F5F9]">
                {fmt(unitPrice)} {currLabel}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#94A3B8] font-bold">
                {isAr ? `إجمالي الذهب الخام (${g} جم):` : `Raw gold (${g}g):`}
              </span>
              <span className="gp-num font-extrabold text-[#F1F5F9]">
                {fmt(rawTotal)} {currLabel}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#94A3B8] font-bold">
                {isAr ? 'إجمالي قيمة المصنعية:' : 'Total making fee:'}
              </span>
              <span className="gp-num font-extrabold text-[#F1F5F9]">
                {fmt(feeTotal)} {currLabel}
              </span>
            </div>
            {countrySlug === 'egypt' && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#94A3B8] font-bold">
                  {isAr ? 'ضريبة القيمة المضافة والدمغة (14% للمصنعية):' : 'VAT on making fee (14%):'}
                </span>
                <span className="gp-num font-extrabold text-[#F1F5F9]">
                  {fmt(taxOnFee)} {currLabel}
                </span>
              </div>
            )}
            <div className="h-px bg-[#D4AF37]/22 my-1" />
            <div className="flex items-baseline justify-between pt-0.5">
              <span className="text-[13.5px] font-black text-white">
                {isAr ? 'الإجمالي الشامل النهائي:' : 'Final Grand Total:'}
              </span>
              <span className="gp-num text-xl font-black text-[#F4D57A]">
                {fmt(grandTotal)} <small className="text-xs">{currLabel}</small>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => void handleShareCalc()}
              className="col-span-6 py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#F6DC8B] via-[#D4AF37] to-[#A57A14] text-[#0B0802] text-xs font-black inline-flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'مشاركة النتائج' : 'Share'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="col-span-4 py-2.5 px-2.5 rounded-xl bg-black/5 dark:bg-white/[0.06] border border-black/10 dark:border-white/12 text-xs font-extrabold inline-flex items-center justify-center gap-1"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
            </button>
            <button
              type="button"
              aria-label={isAr ? 'إعادة تعيين' : 'Reset'}
              onClick={() => {
                setGrams('10');
                setMakingFee(countrySlug === 'egypt' ? '110' : '0');
              }}
              className="col-span-2 py-2.5 rounded-xl bg-black/5 dark:bg-white/[0.06] border border-black/10 dark:border-white/12 inline-flex items-center justify-center"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODE 2: BULLION BARS (أسعار السبائك 24K ثلاثية الأبعاد)               */}
      {/* ==================================================================== */}
      {mode === 'bullion' && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
          {BULLION_WEIGHTS.map((w) => {
            const label =
              w === 31.1035
                ? isAr
                  ? 'أونصة (31.1 جم)'
                  : '1 oz (31.1g)'
                : w === 1000
                ? isAr
                  ? 'سبيكة 1 كيلو'
                  : '1 kg Ingot'
                : `${isAr ? 'سبيكة' : 'Bar'} ${w} ${isAr ? 'جم' : 'g'}`;
            return (
              <div
                key={w}
                className="rounded-2xl p-3 bg-white dark:bg-[#10131B] border border-[#E5DEC9] dark:border-[#D4AF37]/24 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-black text-[#131722] dark:text-white">{label}</span>
                  <img
                    src="/assets/goldprice/cards3d/karat-24-bar.webp"
                    alt="24K"
                    className="w-7 h-7 object-contain shrink-0"
                  />
                </div>
                <span className="gp-num text-[9.5px] font-extrabold text-[#9A7418] dark:text-[#D4AF37]">
                  24K • 999.9
                </span>
                <div dir="ltr" className="gp-num text-base font-black text-[#131722] dark:text-white text-end">
                  {fmt(w * prices['24'])}{' '}
                  <span className="text-[10.5px] font-bold text-[#9A7418] dark:text-[#D4AF37]">
                    {currLabel}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODE 3: GOLD ZAKAT (حاسبة زكاة الذهب الشرعية 85 جم عيار 24)          */}
      {/* ==================================================================== */}
      {mode === 'zakat' && (
        <div className="rounded-[22px] p-4 bg-white dark:bg-[#10131B] border border-[#E5DEC9] dark:border-[#D4AF37]/28 space-y-3.5">
          <div className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
            {isAr
              ? 'نصاب زكاة الذهب هو 85 جرام من الذهب الخالص (عيار 24) بعد مرور حول هجري كامل، بنسبة 2.5%.'
              : 'Gold Zakat nisab is 85g of pure 24K gold held for one lunar year, at 2.5%.'}
          </div>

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

          <label className="block space-y-1.5 text-xs font-extrabold">
            <span className="text-[#475569] dark:text-[#CBD5E1]">
              {isAr ? 'وزن الذهب لديك (جرام)' : 'Your gold weight (g)'}
            </span>
            <input
              type="number"
              inputMode="decimal"
              value={zakatGrams}
              onChange={(e) => setZakatGrams(e.target.value)}
              dir="ltr"
              className="gp-num w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-white/[0.04] border border-black/10 dark:border-white/12 text-sm font-black"
            />
          </label>

          <div className="rounded-2xl p-4 bg-[#0A0C11] text-white border border-[#D4AF37]/32 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#94A3B8]">
                {isAr ? 'المكافئ عيار 24 خالص:' : 'Pure 24K equivalent:'}
              </span>
              <span className="gp-num font-black text-white">
                {pure24Grams.toFixed(2)} {isAr ? 'جم' : 'g'}
              </span>
            </div>
            <div className={`text-xs font-extrabold ${nisabMet ? 'text-[#34D399]' : 'text-amber-300'}`}>
              {nisabMet
                ? isAr
                  ? '✓ بلغ النصاب الشرعي — تجب الزكاة (2.5%)'
                  : '✓ Nisab reached — Zakat due (2.5%)'
                : isAr
                ? 'لم يبلغ النصاب الشرعي (أقل من 85 جم عيار 24)'
                : 'Below 85g 24K Nisab threshold'}
            </div>
            <div dir="ltr" className="gp-num text-2xl font-black text-[#F4D57A] pt-1 text-end">
              {fmt(zakatAmount)} <span className="text-xs text-white">{currLabel}</span>
            </div>
          </div>
        </div>
      )}

      {/* Native Ad 1 & 2 on Calculators Screen */}
      <IosNativeAdSlot slotKey="ios:calc:1" variant="full" priority={10} />
      <IosNativeAdSlot slotKey="ios:calc:2" variant="compact" priority={9} />
    </div>
  );
};
