import React, { useState } from 'react';
import { Copy, RefreshCw, Share2, CheckCircle2 } from 'lucide-react';
import { DecimalInput } from '../../common/DecimalInput';

interface BullionCostCalculatorProps {
  liveKarat24: number;
}

export const BullionCostCalculator: React.FC<BullionCostCalculatorProps> = ({ liveKarat24 }) => {
  const [bullionWeight, setBullionWeight] = useState<number>(10);
  const [bullionMakingFeePerGram, setBullionMakingFeePerGram] = useState<number>(65);
  const [bullionCashbackPerGram, setBullionCashbackPerGram] = useState<number>(28);
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  const totalBullionGoldPrice = bullionWeight * liveKarat24;
  const totalBullionMaking = bullionWeight * bullionMakingFeePerGram;
  const totalBullionCashback = bullionWeight * bullionCashbackPerGram;
  const totalBullionCost = totalBullionGoldPrice + totalBullionMaking;

  const handleReset = () => {
    setBullionWeight(10);
    setBullionMakingFeePerGram(65);
    setBullionCashbackPerGram(28);
  };

  const getSummaryText = () => {
    return `تكلفة سبيكة الذهب عيار 24 (${bullionWeight} جرام):\n` +
      `- سعر الذهب الخام: ${totalBullionGoldPrice.toLocaleString('en-US')} ج.م\n` +
      `- مصنعية ودمغة السبيكة: ${totalBullionMaking.toLocaleString('en-US')} ج.م\n` +
      `- إجمالي التكلفة الكلية للشراء: ${totalBullionCost.toLocaleString('en-US')} ج.م\n` +
      `- قيمة الكاش باك المسترد عند الإعادة: ${totalBullionCashback.toLocaleString('en-US')} ج.م\n` +
      `حُسب بواسطة GoldPulse Live Tools`;
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getSummaryText());
    setCopiedSuccess(true);
    setTimeout(() => setCopiedSuccess(false), 2000);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: 'حاسبة تكلفة السبائك المعتمدة والـ Cashback - GoldPulse Live',
        text: getSummaryText(),
      }).catch(() => {});
    } else {
      handleCopy();
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-bold">
        <div>
          <label className="block text-[#B0B5BF] mb-1">وزن السبيكة (جرام)</label>
          <DecimalInput
            min={0}
            value={bullionWeight}
            onValueChange={(_, num) => setBullionWeight(Math.max(0, num))}
            className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
          />
        </div>

        <div>
          <label className="block text-[#B0B5BF] mb-1">المصنعية/جرام (ج.م)</label>
          <DecimalInput
            min={0}
            value={bullionMakingFeePerGram}
            onValueChange={(_, num) => setBullionMakingFeePerGram(Math.max(0, num))}
            className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
          />
        </div>

        <div>
          <label className="block text-[#B0B5BF] mb-1">الكاش باك/جرام (ج.م)</label>
          <DecimalInput
            min={0}
            value={bullionCashbackPerGram}
            onValueChange={(_, num) => setBullionCashbackPerGram(Math.max(0, num))}
            className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
          />
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-3 font-bold text-xs">
        <div className="flex justify-between">
          <span className="text-[#8A8F99]">سعر جرام عيار 24 الصافي:</span>
          <span className="font-mono text-white">{(liveKarat24 || 0).toLocaleString('en-US')} ج.م</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#8A8F99]">إجمالي الذهب الصافي ({bullionWeight} جم):</span>
          <span className="font-mono text-white">{(totalBullionGoldPrice || 0).toLocaleString('en-US')} ج.م</span>
        </div>
        <div className="flex justify-between text-[#D4D7DE]">
          <span>الكاش باك المسترد عند إعادة البيع بالغلاف:</span>
          <span className="font-mono">+{(totalBullionCashback || 0).toLocaleString('en-US')} ج.م</span>
        </div>

        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
          <span className="text-white font-black text-sm">تكلفة الشراء الكلية:</span>
          <span className="font-mono text-xl sm:text-2xl font-black text-white">
            {(totalBullionCost || 0).toLocaleString('en-US')} ج.م
          </span>
        </div>
      </div>

      {/* ACTION BUTTONS BAR */}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/10">
        <button
          onClick={handleReset}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 text-[#B0B5BF] hover:text-white font-extrabold text-xs transition cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>إعادة تعيين</span>
        </button>

        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] hover:text-white border border-[#C9A24B]/35 font-extrabold text-xs transition cursor-pointer"
        >
          {copiedSuccess ? <CheckCircle2 className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedSuccess ? 'تم النسخ' : 'نسخ النتائج'}</span>
        </button>

        <button
          onClick={handleShare}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs shadow transition cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>مشاركة النتائج</span>
        </button>
      </div>
    </div>
  );
};

export default BullionCostCalculator;
