import React, { useState } from 'react';
import { Copy, RefreshCw, Share2, CheckCircle2 } from 'lucide-react';
import { useAppConfig } from '../../../providers/AppConfigProvider';
import { DecimalInput } from '../../common/DecimalInput';

interface GoldMakingFeeCalculatorProps {
  liveKarat24: number;
  liveKarat21: number;
  liveKarat18: number;
}

export const GoldMakingFeeCalculator: React.FC<GoldMakingFeeCalculatorProps> = ({
  liveKarat24,
  liveKarat21,
  liveKarat18,
}) => {
  const { language, dir } = useAppConfig();
  const isAr = language === 'ar';
  const curr = isAr ? 'ج.م' : 'EGP';

  const [goldKarat, setGoldKarat] = useState<'24K' | '21K' | '18K'>('21K');
  const [goldWeight, setGoldWeight] = useState<number>(10);
  const [goldMakingFee, setGoldMakingFee] = useState<number>(110);
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  const selectedLivePrice =
    goldKarat === '24K' ? liveKarat24 : goldKarat === '18K' ? liveKarat18 : liveKarat21;

  const goldBasePrice = goldWeight * selectedLivePrice;
  const goldTotalMaking = goldWeight * goldMakingFee;
  const goldTotalVat = goldTotalMaking * 0.14;
  const goldGrandTotal = goldBasePrice + goldTotalMaking + goldTotalVat;

  const handleReset = () => {
    setGoldKarat('21K');
    setGoldWeight(10);
    setGoldMakingFee(110);
  };

  const getSummaryText = () =>
    isAr
      ? `فاتورة شراء الذهب (${goldKarat}):\n` +
        `- الوزن: ${goldWeight} جرام\n` +
        `- سعر الخام: ${selectedLivePrice.toLocaleString('en-US')} ج.م/جم\n` +
        `- إجمالي الذهب الخام: ${goldBasePrice.toLocaleString('en-US')} ج.م\n` +
        `- إجمالي المصنعية: ${goldTotalMaking.toLocaleString('en-US')} ج.م\n` +
        `- ضريبة القيمة المضافة (14%): ${goldTotalVat.toFixed(2)} ج.م\n` +
        `الإجمالي الشامل النهائي: ${goldGrandTotal.toLocaleString('en-US', { maximumFractionDigits: 2 })} ج.م\n` +
        `حُسب بواسطة GoldPulse Live`
      : `Gold Purchase Estimate (${goldKarat}):\n` +
        `- Weight: ${goldWeight} g\n` +
        `- Raw Gold Rate: ${selectedLivePrice.toLocaleString('en-US')} EGP/g\n` +
        `- Raw Metal Total: ${goldBasePrice.toLocaleString('en-US')} EGP\n` +
        `- Making Fee Total: ${goldTotalMaking.toLocaleString('en-US')} EGP\n` +
        `- VAT (14% on Making Fee): ${goldTotalVat.toFixed(2)} EGP\n` +
        `Grand Total: ${goldGrandTotal.toLocaleString('en-US', { maximumFractionDigits: 2 })} EGP\n` +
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
          title: isAr ? 'حاسبة مصنعية الذهب والضريبة - GoldPulse Live' : 'Gold Making Fee & VAT Calculator - GoldPulse Live',
          text: getSummaryText(),
        })
        .catch(() => {});
    } else {
      handleCopy();
    }
  };

  return (
    <div dir={dir} className="space-y-5 animate-in fade-in duration-200">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-bold">
        <div>
          <label className="block text-[#B0B5BF] mb-1">{isAr ? 'العيار' : 'Karat'}</label>
          <select
            value={goldKarat}
            onChange={(e) => setGoldKarat(e.target.value as any)}
            className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white font-bold text-xs focus:outline-none focus:border-[#C9A24B]"
          >
            <option value="24K">{isAr ? `عيار 24 (${(liveKarat24 || 0).toLocaleString('en-US')} ج.م)` : `24K (${(liveKarat24 || 0).toLocaleString('en-US')} EGP)`}</option>
            <option value="21K">{isAr ? `عيار 21 (${(liveKarat21 || 0).toLocaleString('en-US')} ج.م)` : `21K (${(liveKarat21 || 0).toLocaleString('en-US')} EGP)`}</option>
            <option value="18K">{isAr ? `عيار 18 (${(liveKarat18 || 0).toLocaleString('en-US')} ج.م)` : `18K (${(liveKarat18 || 0).toLocaleString('en-US')} EGP)`}</option>
          </select>
        </div>

        <div>
          <label className="block text-[#B0B5BF] mb-1">{isAr ? 'الوزن (جرام)' : 'Weight (Grams)'}</label>
          <DecimalInput
            min={0}
            value={goldWeight}
            onValueChange={(_, num) => setGoldWeight(Math.max(0, num))}
            className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
          />
        </div>

        <div>
          <label className="block text-[#B0B5BF] mb-1">{isAr ? 'المصنعية/جرام (ج.م)' : 'Making Fee / Gram (EGP)'}</label>
          <DecimalInput
            min={0}
            value={goldMakingFee}
            onValueChange={(_, num) => setGoldMakingFee(Math.max(0, num))}
            className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
          />
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-3 font-bold text-xs">
        <div className="flex justify-between">
          <span className="text-[#8A8F99]">{isAr ? `سعر جرام الخام (${goldKarat}):` : `Raw Gram Rate (${goldKarat}):`}</span>
          <span className="font-mono text-white">{(selectedLivePrice || 0).toLocaleString('en-US')} {curr}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#8A8F99]">{isAr ? `إجمالي الذهب الخام (${goldWeight} جم):` : `Raw Metal Value (${goldWeight} g):`}</span>
          <span className="font-mono text-white">{(goldBasePrice || 0).toLocaleString('en-US')} {curr}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#8A8F99]">{isAr ? 'إجمالي قيمة المصنعية:' : 'Total Making Fee:'}</span>
          <span className="font-mono text-white">{(goldTotalMaking || 0).toLocaleString('en-US')} {curr}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#8A8F99]">{isAr ? 'ضريبة القيمة المضافة (14% للمصنعية):' : 'VAT (14% on Making Fee):'}</span>
          <span className="font-mono text-white">{(goldTotalVat || 0).toFixed(2)} {curr}</span>
        </div>

        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
          <span className="text-white font-black text-sm">{isAr ? 'الإجمالي الشامل النهائي:' : 'Estimated Grand Total:'}</span>
          <span className="font-mono text-xl sm:text-2xl font-black text-[#DFBE6F]">
            {(goldGrandTotal || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} {curr}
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

export default GoldMakingFeeCalculator;
