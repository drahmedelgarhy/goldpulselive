import React, { useState } from 'react';
import { Copy, RefreshCw, Share2, CheckCircle2 } from 'lucide-react';
import { useAppConfig } from '../../../providers/AppConfigProvider';
import { DecimalInput } from '../../common/DecimalInput';

interface GoldZakatCalculatorProps {
  liveKarat24: number;
}

export const GoldZakatCalculator: React.FC<GoldZakatCalculatorProps> = ({ liveKarat24 }) => {
  const { language, dir } = useAppConfig();
  const isAr = language === 'ar';
  const curr = isAr ? 'ج.م' : 'EGP';

  const [grams24, setGrams24] = useState<number>(60);
  const [grams22, setGrams22] = useState<number>(0);
  const [grams21, setGrams21] = useState<number>(50);
  const [grams18, setGrams18] = useState<number>(0);
  const [zakatCashEgp, setZakatCashEgp] = useState<number>(50000);
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  const equivalentPure24Grams =
    grams24 +
    grams22 * (22 / 24) +
    grams21 * (21 / 24) +
    grams18 * (18 / 24);

  const zakatNisabGrams = 85;
  const zakatNisabEgpValue = zakatNisabGrams * liveKarat24;
  const zakatGoldEgpValue = equivalentPure24Grams * liveKarat24;
  const zakatTotalPoolEgp = zakatGoldEgpValue + zakatCashEgp;
  const zakatIsEligible = equivalentPure24Grams >= zakatNisabGrams || zakatTotalPoolEgp >= zakatNisabEgpValue;
  const zakatDueAmountEgp = zakatIsEligible ? zakatTotalPoolEgp * 0.025 : 0;

  const handleReset = () => {
    setGrams24(60);
    setGrams22(0);
    setGrams21(50);
    setGrams18(0);
    setZakatCashEgp(50000);
  };

  const getSummaryText = () =>
    isAr
      ? `حساب الزكاة الشرعية للذهب والمال:\n` +
        `- أوزان الذهب المدخرة: 24K (${grams24}جم)، 22K (${grams22}جم)، 21K (${grams21}جم)، 18K (${grams18}جم)\n` +
        `- إجمالي المكافئ الصافي (عيار 24): ${equivalentPure24Grams.toFixed(2)} جرام (بقيمة ${zakatGoldEgpValue.toLocaleString('en-US')} ج.م)\n` +
        `- السيولة النقدية المدخرة: ${zakatCashEgp.toLocaleString('en-US')} ج.م\n` +
        `- النصاب الشرعي (85 جرام عيار 24): ${zakatNisabEgpValue.toLocaleString('en-US')} ج.م\n` +
        `- حالة بلوغ النصاب: ${zakatIsEligible ? 'بلغ النصاب (تجب الزكاة 2.5%)' : 'لم يبلغ النصاب'}\n` +
        `مقدار الزكاة الواجب إخراجها: ${zakatDueAmountEgp.toLocaleString('en-US')} ج.م\n` +
        `حُسب بواسطة GoldPulse Live`
      : `Gold & Cash Zakat Calculation:\n` +
        `- Gold Held: 24K (${grams24}g), 22K (${grams22}g), 21K (${grams21}g), 18K (${grams18}g)\n` +
        `- Pure 24K Equivalent: ${equivalentPure24Grams.toFixed(2)}g (${zakatGoldEgpValue.toLocaleString('en-US')} EGP)\n` +
        `- Cash Savings: ${zakatCashEgp.toLocaleString('en-US')} EGP\n` +
        `- Nisab Threshold (85g 24K): ${zakatNisabEgpValue.toLocaleString('en-US')} EGP\n` +
        `- Status: ${zakatIsEligible ? 'Eligible (2.5% Zakat Due)' : 'Below Nisab'}\n` +
        `Total Zakat Due: ${zakatDueAmountEgp.toLocaleString('en-US')} EGP\n` +
        `Calculated via GoldPulse Live`;

  const handleCopy = () => {
    navigator.clipboard.writeText(getSummaryText());
    setCopiedSuccess(true);
    setTimeout(() => setCopiedSuccess(false), 2000);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator
        .share({
          title: isAr ? 'حاسبة زكاة الذهب والمال - GoldPulse Live' : 'Gold Zakat Calculator - GoldPulse Live',
          text: getSummaryText(),
        })
        .catch(() => {});
    } else {
      handleCopy();
    }
  };

  return (
    <div dir={dir} className="space-y-5 animate-in fade-in duration-200">
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs font-bold">
        <div>
          <label className="block text-[#B0B5BF] mb-1">{isAr ? 'عيار 24 (جرام)' : '24K (Grams)'}</label>
          <DecimalInput
            min={0}
            value={grams24}
            onValueChange={(_, num) => setGrams24(Math.max(0, num))}
            className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
          />
        </div>
        <div>
          <label className="block text-[#B0B5BF] mb-1">{isAr ? 'عيار 22 (جرام)' : '22K (Grams)'}</label>
          <DecimalInput
            min={0}
            value={grams22}
            onValueChange={(_, num) => setGrams22(Math.max(0, num))}
            className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
          />
        </div>
        <div>
          <label className="block text-[#B0B5BF] mb-1">{isAr ? 'عيار 21 (جرام)' : '21K (Grams)'}</label>
          <DecimalInput
            min={0}
            value={grams21}
            onValueChange={(_, num) => setGrams21(Math.max(0, num))}
            className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
          />
        </div>
        <div>
          <label className="block text-[#B0B5BF] mb-1">{isAr ? 'عيار 18 (جرام)' : '18K (Grams)'}</label>
          <DecimalInput
            min={0}
            value={grams18}
            onValueChange={(_, num) => setGrams18(Math.max(0, num))}
            className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
          />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label className="block text-[#B0B5BF] mb-1">{isAr ? 'النقد المدخر (ج.م)' : 'Cash Savings (EGP)'}</label>
          <DecimalInput
            min={0}
            value={zakatCashEgp}
            onValueChange={(_, num) => setZakatCashEgp(Math.max(0, num))}
            className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
          />
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-3 font-bold text-xs">
        <div className="flex justify-between">
          <span className="text-[#8A8F99]">{isAr ? 'المكافئ الصافي للذهب (محول لعيار 24):' : 'Pure 24K Equivalent Weight:'}</span>
          <span className="font-mono text-[#D4D7DE]">{equivalentPure24Grams.toFixed(2)} {isAr ? 'جرام' : 'g'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#8A8F99]">{isAr ? 'حد النصاب الشرعي (85 جرام عيار 24 ≈ 97.14 جم عيار 21):' : 'Nisab Threshold (85g 24K ≈ 97.14g 21K):'}</span>
          <span className="font-mono text-white">{(zakatNisabEgpValue || 0).toLocaleString('en-US')} {curr}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#8A8F99]">{isAr ? 'إجمالي الوعاء الزكوي (ذهب + مال):' : 'Total Zakatable Pool (Gold + Cash):'}</span>
          <span className="font-mono text-white">{(zakatTotalPoolEgp || 0).toLocaleString('en-US')} {curr}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#8A8F99]">{isAr ? 'حالة النصاب الشرعي:' : 'Nisab Status:'}</span>
          <span className={`font-black ${zakatIsEligible ? 'text-emerald-400' : 'text-[#B0B5BF]'}`}>
            {zakatIsEligible
              ? isAr ? 'بلغ النصاب الشرعي (تجب الزكاة)' : 'Above Nisab (Zakat Due)'
              : isAr ? 'دون النصاب الشرعي' : 'Below Nisab Threshold'}
          </span>
        </div>

        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
          <span className="text-white font-black text-sm">{isAr ? 'مقدار الزكاة الواجب إخراجها (2.5%):' : 'Total Zakat Due (2.5%):'}</span>
          <span className="font-mono text-xl sm:text-2xl font-black text-[#DFBE6F]">
            {(zakatDueAmountEgp || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} {curr}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/10">
        <button
          onClick={handleReset}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 text-[#B0B5BF] hover:text-white font-extrabold text-xs transition cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{isAr ? 'إعادة تعيين' : 'Reset'}</span>
        </button>

        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] hover:text-white border border-[#C9A24B]/35 font-extrabold text-xs transition cursor-pointer"
        >
          {copiedSuccess ? <CheckCircle2 className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedSuccess ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ النتائج' : 'Copy Result')}</span>
        </button>

        <button
          onClick={handleShare}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs shadow transition cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{isAr ? 'مشاركة النتائج' : 'Share Result'}</span>
        </button>
      </div>
    </div>
  );
};

export default GoldZakatCalculator;
