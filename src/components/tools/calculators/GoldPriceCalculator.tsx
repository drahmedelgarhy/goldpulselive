import React, { useMemo, useState } from 'react';
import { Calculator, Coins, RefreshCw, Scale } from 'lucide-react';
import { useMarketData } from '../../../providers/MarketDataProvider';
import { useAppConfig } from '../../../providers/AppConfigProvider';
import { DecimalInput } from '../../common/DecimalInput';

const TROY_OZ = 31.1034768;

type CurrencyKey = 'EGP' | 'SAR' | 'AED' | 'KWD' | 'USD';
type UnitKey = 'gram' | 'pound' | 'ounce';

const KARATS = [24, 22, 21, 18, 14, 12, 9] as const;

export const GoldPriceCalculator: React.FC = () => {
  const { language, dir } = useAppConfig();
  const isAr = language === 'ar';
  const { getAsset, getExchangeRate } = useMarketData();

  const xauUsd = Number(getAsset('XAU/USD')?.price || 0);
  const hasLive = xauUsd > 500;

  const [currency, setCurrency] = useState<CurrencyKey>('EGP');
  const [karat, setKarat] = useState<number>(21);
  const [unit, setUnit] = useState<UnitKey>('gram');
  const [quantity, setQuantity] = useState<string>('10');
  const [makingFeePerGram, setMakingFeePerGram] = useState<string>('0');
  const [includeVat, setIncludeVat] = useState<boolean>(true);

  const fxRate = useMemo(() => {
    if (currency === 'USD') return 1;
    if (currency === 'EGP') return Number(getAsset('USD/EGP')?.price || getExchangeRate('EGP') || 0);
    if (currency === 'SAR') return Number(getAsset('USD/SAR')?.price || getExchangeRate('SAR') || 3.75);
    if (currency === 'AED') return Number(getAsset('USD/AED')?.price || getExchangeRate('AED') || 3.6725);
    return Number(getExchangeRate('KWD') || 0.307);
  }, [currency, getAsset, getExchangeRate]);

  const currencyLabel = useMemo(() => {
    const map: Record<CurrencyKey, { ar: string; en: string; dec: number }> = {
      EGP: { ar: 'ج.م', en: 'EGP', dec: 0 },
      SAR: { ar: 'ر.س', en: 'SAR', dec: 2 },
      AED: { ar: 'د.إ', en: 'AED', dec: 2 },
      KWD: { ar: 'د.ك', en: 'KWD', dec: 2 },
      USD: { ar: 'دولار', en: 'USD', dec: 2 },
    };
    return map[currency];
  }, [currency]);

  const calc = useMemo(() => {
    const qty = Math.max(0, Number(quantity) || 0);
    const fee = Math.max(0, Number(makingFeePerGram) || 0);
    const grams = unit === 'gram' ? qty : unit === 'pound' ? qty * 8 : qty * TROY_OZ;
    const effectiveKarat = unit === 'pound' ? 21 : unit === 'ounce' ? 24 : karat;
    const g24Local = hasLive && fxRate > 0 ? (xauUsd / TROY_OZ) * fxRate : 0;
    const gramRate = g24Local * (effectiveKarat / 24);
    const rawValue = gramRate * grams;
    const feeTotal = fee * grams;
    const vat = includeVat && currency === 'EGP' ? feeTotal * 0.14 : 0;
    const total = rawValue + feeTotal + vat;
    const pureGoldGrams = grams * (effectiveKarat / 24);
    return {
      grams,
      effectiveKarat,
      gramRate,
      rawValue,
      feeTotal,
      vat,
      total,
      pureGoldGrams,
    };
  }, [quantity, makingFeePerGram, unit, karat, hasLive, fxRate, xauUsd, includeVat, currency]);

  const fmt = (v: number) =>
    hasLive && fxRate > 0
      ? `${v.toLocaleString('en-US', {
          minimumFractionDigits: currencyLabel.dec,
          maximumFractionDigits: currencyLabel.dec,
        })} ${isAr ? currencyLabel.ar : currencyLabel.en}`
      : isAr
        ? 'جارٍ التحديث...'
        : 'Updating...';

  return (
    <div dir={dir} className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        <label className="space-y-1.5">
          <span className="text-xs font-bold text-[#C8CBD2]">{isAr ? 'العملة / السوق' : 'Currency / Market'}</span>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyKey)}
            className="w-full h-11 px-3.5 rounded-xl bg-[#0D0E12] border border-white/12 text-[#F5F6F8] text-xs font-bold"
          >
            <option value="EGP">{isAr ? 'مصر — الجنيه المصري (EGP)' : 'Egypt — EGP'}</option>
            <option value="SAR">{isAr ? 'السعودية — الريال السعودي (SAR)' : 'Saudi Arabia — SAR'}</option>
            <option value="AED">{isAr ? 'الإمارات — الدرهم الإماراتي (AED)' : 'UAE — AED'}</option>
            <option value="KWD">{isAr ? 'الكويت — الدينار الكويتي (KWD)' : 'Kuwait — KWD'}</option>
            <option value="USD">{isAr ? 'عالمي — الدولار الأمريكي (USD)' : 'Global — USD'}</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="text-xs font-bold text-[#C8CBD2]">{isAr ? 'وحدة الوزن' : 'Weight Unit'}</span>
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value as UnitKey)}
            className="w-full h-11 px-3.5 rounded-xl bg-[#0D0E12] border border-white/12 text-[#F5F6F8] text-xs font-bold"
          >
            <option value="gram">{isAr ? 'جرام (Gram)' : 'Gram (g)'}</option>
            <option value="pound">{isAr ? 'جنيه ذهب (8 جرام عيار 21)' : 'Gold Pound (8g 21K)'}</option>
            <option value="ounce">{isAr ? 'أونصة ترويسية (31.1035 جرام 24K)' : 'Troy Ounce (31.1035g 24K)'}</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="text-xs font-bold text-[#C8CBD2]">{isAr ? 'العيار' : 'Gold Karat'}</span>
          <select
            value={calc.effectiveKarat}
            disabled={unit !== 'gram'}
            onChange={(e) => setKarat(Number(e.target.value))}
            className="w-full h-11 px-3.5 rounded-xl bg-[#0D0E12] border border-white/12 text-[#F5F6F8] text-xs font-bold disabled:opacity-60"
          >
            {KARATS.map((k) => (
              <option key={k} value={k}>
                {isAr ? `عيار ${k} (${((k / 24) * 100).toFixed(1)}%)` : `${k}K (${((k / 24) * 100).toFixed(1)}%)`}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="text-xs font-bold text-[#C8CBD2]">
            {unit === 'gram'
              ? isAr ? 'الوزن بالجرام' : 'Weight in Grams'
              : unit === 'pound'
                ? isAr ? 'عدد الجنيهات الذهبية' : 'Number of Gold Pounds'
                : isAr ? 'عدد الأونصات' : 'Number of Ounces'}
          </span>
          <DecimalInput
            min={0}
            value={quantity}
            onValueChange={(val) => setQuantity(val)}
            className="w-full h-11 px-3.5 rounded-xl bg-[#0D0E12] border border-white/12 text-[#F5F6F8] gp-num font-mono font-medium text-sm"
          />
        </label>

        <label className="space-y-1.5">
          <span className="text-xs font-bold text-[#C8CBD2]">
            {isAr ? `مصنعية اختيارية لكل جرام (${currencyLabel.ar})` : `Optional Making Fee / g (${currencyLabel.en})`}
          </span>
          <DecimalInput
            min={0}
            value={makingFeePerGram}
            onValueChange={(val) => setMakingFeePerGram(val)}
            className="w-full h-11 px-3.5 rounded-xl bg-[#0D0E12] border border-white/12 text-[#F5F6F8] gp-num font-mono font-medium text-sm"
          />
        </label>

        <div className="flex items-end">
          <label className="flex items-center gap-2.5 h-11 px-3.5 rounded-xl bg-[#0D0E12] border border-white/12 w-full cursor-pointer">
            <input
              type="checkbox"
              checked={includeVat}
              onChange={(e) => setIncludeVat(e.target.checked)}
              className="accent-[#C9A24B] w-4 h-4"
            />
            <span className="text-xs font-bold text-[#D4D7DE]">
              {isAr ? 'إضافة ضريبة 14% على المصنعية (مصر)' : 'Add 14% VAT on making fee (Egypt)'}
            </span>
          </label>
        </div>
      </div>

      {/* Results Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-[#0D0E12] border border-white/10 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] text-[#9CA3AF]">
            <Coins className="w-3.5 h-3.5 text-[#DFBE6F]" />
            <span>{isAr ? `سعر جرام عيار ${calc.effectiveKarat} الآن` : `Live ${calc.effectiveKarat}K / Gram`}</span>
          </div>
          <div className="text-base sm:text-lg font-black font-mono text-[#F5F6F8]">{fmt(calc.gramRate)}</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#0D0E12] border border-white/10 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] text-[#9CA3AF]">
            <Scale className="w-3.5 h-3.5 text-[#DFBE6F]" />
            <span>{isAr ? 'قيمة الذهب الخام الصافي' : 'Pure Metal Raw Value'}</span>
          </div>
          <div className="text-base sm:text-lg font-black font-mono text-[#F5F6F8]">{fmt(calc.rawValue)}</div>
          <div className="text-[11px] text-[#8A8F99] font-mono">
            {isAr ? `ذهب خالص 24K: ${calc.pureGoldGrams.toFixed(2)} جم` : `Pure 24K equiv: ${calc.pureGoldGrams.toFixed(2)}g`}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#0D0E12] border border-white/10 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] text-[#9CA3AF]">
            <Calculator className="w-3.5 h-3.5 text-[#DFBE6F]" />
            <span>{isAr ? 'المصنعية + الضريبة' : 'Making Fee + VAT'}</span>
          </div>
          <div className="text-base sm:text-lg font-black font-mono text-[#D4D7DE]">{fmt(calc.feeTotal + calc.vat)}</div>
          <div className="text-[11px] text-[#8A8F99] font-mono">
            {isAr ? `الوزن الكلي: ${calc.grams.toFixed(2)} جم` : `Total weight: ${calc.grams.toFixed(2)}g`}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#C9A24B]/15 border border-[#C9A24B]/40 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#DFBE6F]">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{isAr ? 'السعر الإجمالي النهائي' : 'Final Estimated Total'}</span>
          </div>
          <div className="text-lg sm:text-xl font-black font-mono text-[#DFBE6F]">{fmt(calc.total)}</div>
        </div>
      </div>
    </div>
  );
};

export default GoldPriceCalculator;
