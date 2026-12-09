import React, { useState } from 'react';
import { Copy, RefreshCw, Share2, CheckCircle2 } from 'lucide-react';
import { useAppConfig } from '../../../providers/AppConfigProvider';
import { DecimalInput } from '../../common/DecimalInput';

interface GoldSellingCalculatorProps {
  liveKarat24Buy: number;
  liveKarat21Buy: number;
  liveKarat18Buy: number;
  liveKarat24Sell?: number;
  liveKarat21Sell?: number;
  liveKarat18Sell?: number;
}

export const GoldSellingCalculator: React.FC<GoldSellingCalculatorProps> = ({
  liveKarat24Buy,
  liveKarat21Buy,
  liveKarat18Buy,
  liveKarat24Sell,
  liveKarat21Sell,
  liveKarat18Sell,
}) => {
  const { language, dir } = useAppConfig();
  const isAr = language === 'ar';
  const curr = isAr ? 'ج.م' : 'EGP';

  const [sellGoldKarat, setSellGoldKarat] = useState<'24K' | '21K' | '18K'>('21K');
  const [sellGoldWeight, setSellGoldWeight] = useState<number>(10);
  const [buyMakingFee, setBuyMakingFee] = useState<number>(120);
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  const selectedBuybackPrice =
    sellGoldKarat === '24K' ? liveKarat24Buy : sellGoldKarat === '18K' ? liveKarat18Buy : liveKarat21Buy;
  const selectedPurchasePrice =
    sellGoldKarat === '24K'
      ? liveKarat24Sell || liveKarat24Buy
      : sellGoldKarat === '18K'
        ? liveKarat18Sell || liveKarat18Buy
        : liveKarat21Sell || liveKarat21Buy;

  const totalGoldSellCash = sellGoldWeight * selectedBuybackPrice;
  const totalBuyCostWithFee = sellGoldWeight * selectedPurchasePrice + sellGoldWeight * buyMakingFee * 1.14;
  const buySellSpreadGap = Math.max(0, totalBuyCostWithFee - totalGoldSellCash);

  const handleReset = () => {
    setSellGoldKarat('21K');
    setSellGoldWeight(10);
    setBuyMakingFee(120);
  };

  const getSummaryText = () =>
    isAr
      ? `حاسبة بيع وشراء الذهب (${sellGoldKarat}):\n` +
        `- الوزن الصافي: ${sellGoldWeight} جرام\n` +
        `- قيمة البيع الكاش الفورية: ${totalGoldSellCash.toLocaleString('en-US')} ج.م\n` +
        `- تكلفة الشراء الجديدة التقديرية (بالمصنعية): ${Math.round(totalBuyCostWithFee).toLocaleString('en-US')} ج.م\n` +
        `- فارق الشراء والبيع: ${Math.round(buySellSpreadGap).toLocaleString('en-US')} ج.م\n` +
        `حُسب بواسطة GoldPulse Live`
      : `Buy & Sell Gold Estimate (${sellGoldKarat}):\n` +
        `- Net Weight: ${sellGoldWeight} g\n` +
        `- Instant Resale Cash Value: ${totalGoldSellCash.toLocaleString('en-US')} EGP\n` +
        `- New Retail Purchase Estimate: ${Math.round(totalBuyCostWithFee).toLocaleString('en-US')} EGP\n` +
        `- Buy/Sell Spread + Fee Gap: ${Math.round(buySellSpreadGap).toLocaleString('en-US')} EGP\n` +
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
          title: isAr ? 'حاسبة بيع وشراء الذهب - GoldPulse Live' : 'Buy & Sell Gold Calculator - GoldPulse Live',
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
            value={sellGoldKarat}
            onChange={(e) => setSellGoldKarat(e.target.value as any)}
            className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white font-bold text-xs focus:outline-none focus:border-[#C9A24B]"
          >
            <option value="24K">{isAr ? `عيار 24 (${(liveKarat24Buy || 0).toLocaleString('en-US')} ج.م)` : `24K (${(liveKarat24Buy || 0).toLocaleString('en-US')} EGP)`}</option>
            <option value="21K">{isAr ? `عيار 21 (${(liveKarat21Buy || 0).toLocaleString('en-US')} ج.م)` : `21K (${(liveKarat21Buy || 0).toLocaleString('en-US')} EGP)`}</option>
            <option value="18K">{isAr ? `عيار 18 (${(liveKarat18Buy || 0).toLocaleString('en-US')} ج.م)` : `18K (${(liveKarat18Buy || 0).toLocaleString('en-US')} EGP)`}</option>
          </select>
        </div>

        <div>
          <label className="block text-[#B0B5BF] mb-1">{isAr ? 'الوزن الصافي (جرام)' : 'Net Weight (Grams)'}</label>
          <DecimalInput
            min={0}
            value={sellGoldWeight}
            onValueChange={(_, num) => setSellGoldWeight(Math.max(0, num))}
            className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
          />
        </div>

        <div>
          <label className="block text-[#B0B5BF] mb-1">{isAr ? 'مصنعية الشراء للمقارنة (ج.م/جم)' : 'Making Fee to Compare (EGP/g)'}</label>
          <DecimalInput
            min={0}
            value={buyMakingFee}
            onValueChange={(_, num) => setBuyMakingFee(Math.max(0, num))}
            className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-[#C9A24B]/35 space-y-1">
          <span className="block text-[11px] font-bold text-[#DFBE6F]">
            {isAr ? 'صافي الكاش عند البيع (سعر الشراء):' : 'Instant Resale Cash Value:'}
          </span>
          <span className="font-mono text-xl font-black text-white">
            {(totalGoldSellCash || 0).toLocaleString('en-US')} {curr}
          </span>
          <span className="block text-[10px] text-[#8A8F99]">
            {isAr ? 'بدون خصم مصنعية إضافية على الخام' : 'Pure buyback rate (no prior making fee)'}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-1">
          <span className="block text-[11px] font-bold text-[#B0B5BF]">
            {isAr ? 'تكلفة الشراء الجديدة (شاملة المصنعية):' : 'Estimated New Retail Purchase:'}
          </span>
          <span className="font-mono text-xl font-black text-[#E5E7EB]">
            {Math.round(totalBuyCostWithFee || 0).toLocaleString('en-US')} {curr}
          </span>
          <span className="block text-[10px] text-[#8A8F99]">
            {isAr ? 'سعر البيع + المصنعية + 14% ضريبة' : 'Sell rate + making fee + 14% VAT'}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-1">
          <span className="block text-[11px] font-bold text-[#B0B5BF]">
            {isAr ? 'فارق الشراء والبيع الفوري:' : 'Immediate Buy/Sell Gap:'}
          </span>
          <span className="font-mono text-xl font-black text-amber-300">
            {Math.round(buySellSpreadGap || 0).toLocaleString('en-US')} {curr}
          </span>
          <span className="block text-[10px] text-[#8A8F99]">
            {isAr ? 'فارق السبريد + المصنعية والضريبة' : 'Spread + making fee & VAT difference'}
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

export default GoldSellingCalculator;
