import React, { useMemo, useState } from 'react';
import { Calculator, Coins, Scale } from 'lucide-react';
import { getIosCountry } from '../countries';
import type { CountryGoldSnapshot, EgyptLocalSnapshot, IosLang, KaratKey } from '../types';
import { IosNativeAdSlot } from '../components/IosNativeAdSlot';

interface CalculatorsScreenProps {
  lang: IosLang;
  countrySlug: string;
  egypt: EgyptLocalSnapshot | null;
  countryGold: CountryGoldSnapshot | null;
}

const BULLION_WEIGHTS = [1, 2.5, 5, 10, 20, 31.1035, 50, 100, 1000];

export const CalculatorsScreen: React.FC<CalculatorsScreenProps> = ({
  lang,
  countrySlug,
  egypt,
  countryGold,
}) => {
  const isAr = lang === 'ar';
  const country = getIosCountry(countrySlug);
  const [mode, setMode] = useState<'gram' | 'bullion' | 'zakat'>('gram');
  const [karat, setKarat] = useState<KaratKey>(country.defaultKarat);
  const [grams, setGrams] = useState('10');
  const [makingFee, setMakingFee] = useState('0');
  const [zakatGrams, setZakatGrams] = useState('100');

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

  const fmt = (v: number) =>
    v.toLocaleString('en-US', {
      minimumFractionDigits: country.decimals,
      maximumFractionDigits: country.decimals,
    });

  const g = Math.max(0, parseFloat(grams) || 0);
  const fee = Math.max(0, parseFloat(makingFee) || 0);
  const unitPrice = prices[karat] || 0;
  const rawTotal = g * unitPrice;
  const grandTotal = rawTotal + g * fee;

  const zg = Math.max(0, parseFloat(zakatGrams) || 0);
  const pure24Grams = zg * (Number(karat) / 24);
  const nisabMet = pure24Grams >= 85;
  const zakatAmount = nisabMet ? pure24Grams * prices['24'] * 0.025 : 0;

  return (
    <div className="space-y-4 pb-6">
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#EEF2F6] dark:bg-[#151921] border border-[#E2E8F0] dark:border-white/10">
        {([
          { id: 'gram', labelAr: 'المصنعية', labelEn: 'Making Fee', icon: Calculator },
          { id: 'bullion', labelAr: 'السبائك', labelEn: 'Bullion', icon: Coins },
          { id: 'zakat', labelAr: 'الزكاة', labelEn: 'Zakat', icon: Scale },
        ] as const).map((t) => {
          const Icon = t.icon;
          const active = mode === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setMode(t.id)}
              className={`py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 ${
                active
                  ? 'bg-gradient-to-r from-[#C89B2B] to-[#E6C45B] text-[#110D03]'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{isAr ? t.labelAr : t.labelEn}</span>
            </button>
          );
        })}
      </div>

      {mode === 'gram' && (
        <div className="rounded-3xl p-4 sm:p-5 bg-white dark:bg-[#151921] border border-[#E5E7EB] dark:border-white/10 space-y-4">
          <div className="grid grid-cols-5 gap-1.5">
            {(['24', '22', '21', '18', '14'] as KaratKey[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKarat(k)}
                className={`py-2 rounded-xl text-xs font-extrabold border ${
                  karat === k
                    ? 'bg-[#12161E] text-[#F3D26B] border-[#D4AF37]'
                    : 'bg-[#F8FAFC] dark:bg-white/5 border-transparent'
                }`}
              >
                {k}K
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-bold">
              <span className="text-[#64748B] dark:text-[#94A3B8]">{isAr ? 'الوزن (جرام)' : 'Weight (g)'}</span>
              <input
                type="number"
                inputMode="decimal"
                value={grams}
                onChange={(e) => setGrams(e.target.value)}
                dir="ltr"
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 font-bold tabular-nums"
              />
            </label>
            <label className="space-y-1 text-xs font-bold">
              <span className="text-[#64748B] dark:text-[#94A3B8]">{isAr ? `المصنعية/جم (${country.symbolAr})` : `Fee/g (${country.symbolEn})`}</span>
              <input
                type="number"
                inputMode="decimal"
                value={makingFee}
                onChange={(e) => setMakingFee(e.target.value)}
                dir="ltr"
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 font-bold tabular-nums"
              />
            </label>
          </div>
          <div className="rounded-2xl p-4 bg-gradient-to-br from-[#12161E] to-[#1E2430] text-white border border-[#D4AF37]/40 space-y-1">
            <div className="text-[11px] text-[#94A3B8]">
              {isAr ? `الإجمالي (${g} جم عيار ${karat})` : `Total (${g}g ${karat}K)`}
            </div>
            <div dir="ltr" className="text-3xl font-black tabular-nums text-[#F3D26B]">
              {fmt(grandTotal)} <span className="text-sm text-white">{isAr ? country.symbolAr : country.symbolEn}</span>
            </div>
            <div className="text-[11px] text-[#CBD5E1]">
              {isAr ? `سعر الذهب الخام: ${fmt(rawTotal)} · المصنعية: ${fmt(g * fee)}` : `Raw gold: ${fmt(rawTotal)} · Fee: ${fmt(g * fee)}`}
            </div>
          </div>
        </div>
      )}

      {mode === 'bullion' && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
          {BULLION_WEIGHTS.map((w) => {
            const label = w === 31.1035 ? (isAr ? 'أونصة (31.1 جم)' : '1 oz (31.1g)') : w === 1000 ? (isAr ? '1 كيلو' : '1 kg') : `${w} ${isAr ? 'جم' : 'g'}`;
            return (
              <div key={w} className="rounded-2xl p-3.5 bg-white dark:bg-[#151921] border border-[#E5E7EB] dark:border-white/10">
                <div className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8]">{label} · 24K</div>
                <div dir="ltr" className="text-lg font-black tabular-nums mt-1">
                  {fmt(w * prices['24'])} <span className="text-[10.5px] font-bold text-[#94A3B8]">{isAr ? country.symbolAr : country.symbolEn}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {mode === 'zakat' && (
        <div className="rounded-3xl p-4 sm:p-5 bg-white dark:bg-[#151921] border border-[#E5E7EB] dark:border-white/10 space-y-4">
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
                    ? 'bg-[#12161E] text-[#F3D26B] border-[#D4AF37]'
                    : 'bg-[#F8FAFC] dark:bg-white/5 border-transparent'
                }`}
              >
                {k}K
              </button>
            ))}
          </div>
          <label className="block space-y-1 text-xs font-bold">
            <span className="text-[#64748B] dark:text-[#94A3B8]">{isAr ? 'وزن الذهب لديك (جرام)' : 'Your gold weight (g)'}</span>
            <input
              type="number"
              inputMode="decimal"
              value={zakatGrams}
              onChange={(e) => setZakatGrams(e.target.value)}
              dir="ltr"
              className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 font-bold tabular-nums"
            />
          </label>
          <div className="rounded-2xl p-4 bg-gradient-to-br from-[#12161E] to-[#1E2430] text-white border border-[#D4AF37]/40 space-y-1">
            <div className="text-xs font-bold">
              {isAr ? `المكافئ عيار 24: ${pure24Grams.toFixed(2)} جم` : `24K equivalent: ${pure24Grams.toFixed(2)}g`}
            </div>
            <div className={`text-xs font-extrabold ${nisabMet ? 'text-emerald-400' : 'text-amber-300'}`}>
              {nisabMet ? (isAr ? 'بلغ النصاب — تجب الزكاة' : 'Nisab reached — Zakat due') : isAr ? 'أقل من النصاب (85 جم عيار 24)' : 'Below nisab (85g 24K)'}
            </div>
            <div dir="ltr" className="text-3xl font-black tabular-nums text-[#F3D26B] pt-1">
              {fmt(zakatAmount)} <span className="text-sm text-white">{isAr ? country.symbolAr : country.symbolEn}</span>
            </div>
          </div>
        </div>
      )}

      <IosNativeAdSlot slotKey="ios:calc:1" variant="compact" priority={10} />
      <IosNativeAdSlot slotKey="ios:calc:2" variant="full" priority={9} />
    </div>
  );
};
