import React, { useState } from 'react';
import { Copy, RefreshCw, Share2, CheckCircle2 } from 'lucide-react';
import { DecimalInput } from '../../common/DecimalInput';

interface TradingCalculatorsProps {
  type: 'pnl' | 'lot' | 'capital' | 'pip';
  liveGoldSpotUsd: number;
}

export const TradingCalculators: React.FC<TradingCalculatorsProps> = ({ type, liveGoldSpotUsd }) => {
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  // --- 1. PNL State ---
  const [tradeEntry, setTradeEntry] = useState(liveGoldSpotUsd - 10);
  const [tradeExit, setTradeExit] = useState(liveGoldSpotUsd + 15);
  const [tradeLots, setTradeLots] = useState(0.1);
  const [tradeType, setTradeType] = useState<'BUY' | 'SELL'>('BUY');
  const pnlPoints = tradeType === 'BUY' ? tradeExit - tradeEntry : tradeEntry - tradeExit;
  const totalPnlUsd = pnlPoints * (tradeLots * 100);

  // --- 2. Lot Size State ---
  const [accountBalance, setAccountBalance] = useState(5000);
  const [riskPercent, setRiskPercent] = useState(2);
  const [slPips, setSlPips] = useState(50);
  const maxRiskAmount = (accountBalance * riskPercent) / 100;
  const calculatedLotSize = slPips > 0 ? (maxRiskAmount / (slPips * 10)).toFixed(2) : '0';

  // --- 3. Capital Risk Drawdown State ---
  const [totalCapitalUsd, setTotalCapitalUsd] = useState(10000);
  const [maxDrawdownPercent, setMaxDrawdownPercent] = useState(15);
  const maxDrawdownUsd = (totalCapitalUsd * maxDrawdownPercent) / 100;
  const safeAccountLevelUsd = totalCapitalUsd - maxDrawdownUsd;

  // --- 4. Pip Value State ---
  const [pipLotSize, setPipLotSize] = useState(1.0);
  const [pipAsset, setPipAsset] = useState<'XAUUSD' | 'EURUSD' | 'GBPUSD'>('XAUUSD');
  const pipValueUsd = pipAsset === 'XAUUSD' ? pipLotSize * 10 : pipLotSize * 10;

  const handleReset = () => {
    if (type === 'pnl') {
      setTradeEntry(liveGoldSpotUsd - 10);
      setTradeExit(liveGoldSpotUsd + 15);
      setTradeLots(0.1);
      setTradeType('BUY');
    } else if (type === 'lot') {
      setAccountBalance(5000);
      setRiskPercent(2);
      setSlPips(50);
    } else if (type === 'capital') {
      setTotalCapitalUsd(10000);
      setMaxDrawdownPercent(15);
    } else if (type === 'pip') {
      setPipLotSize(1.0);
      setPipAsset('XAUUSD');
    }
  };

  const getSummaryText = () => {
    if (type === 'pnl') {
      return `حاسبة الربح والخسارة بالتداول:\n` +
        `- نوع الصفقة: ${tradeType === 'BUY' ? 'شراء (BUY)' : 'بيع (SELL)'}\n` +
        `- سعر الدخول: $${tradeEntry}\n` +
        `- سعر الخروج: $${tradeExit}\n` +
        `- حجم العقد (Lots): ${tradeLots}\n` +
        `النتيجة المالية المتوقعة: ${totalPnlUsd >= 0 ? '+' : ''}$${totalPnlUsd.toFixed(2)}\n` +
        `حُسب بواسطة GoldPulse Live Tools`;
    } else if (type === 'lot') {
      return `حاسبة حجم اللوت العادل:\n` +
        `- رصيد الحساب: $${accountBalance}\n` +
        `- مخاطرة الصفقة (${riskPercent}%): $${maxRiskAmount}\n` +
        `- وقف الخسارة (Stop Loss): ${slPips} نقطة (Pips)\n` +
        `حجم العقد المناسب (Lot Size): ${calculatedLotSize} Lot\n` +
        `حُسب بواسطة GoldPulse Live Tools`;
    } else if (type === 'capital') {
      return `حاسبة إدارة مخاطر رأس المال:\n` +
        `- رأس المال الكلي: $${totalCapitalUsd}\n` +
        `- نسبة أقصى تراجع مسموح (${maxDrawdownPercent}%): $${maxDrawdownUsd}\n` +
        `مستوى الأمان لرصيد الحساب: $${safeAccountLevelUsd}\n` +
        `حُسب بواسطة GoldPulse Live Tools`;
    } else {
      return `حاسبة قيمة النقطة (Pip Value):\n` +
        `- الأصل المالي: ${pipAsset}\n` +
        `- حجم العقد: ${pipLotSize} Lot\n` +
        `قيمة النقطة الواحدة: $${pipValueUsd.toFixed(2)}\n` +
        `حُسب بواسطة GoldPulse Live Tools`;
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getSummaryText());
    setCopiedSuccess(true);
    setTimeout(() => setCopiedSuccess(false), 2000);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: 'حاسبة التداول المتقدمة - GoldPulse Live',
        text: getSummaryText(),
      }).catch(() => {});
    } else {
      handleCopy();
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* PNL CALCULATOR */}
      {type === 'pnl' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs font-bold">
            <div>
              <label className="block text-[#B0B5BF] mb-1">نوع الصفقة</label>
              <select
                value={tradeType}
                onChange={(e) => setTradeType(e.target.value as any)}
                className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white font-bold text-xs focus:outline-none focus:border-[#C9A24B]"
              >
                <option value="BUY">شراء (BUY)</option>
                <option value="SELL">بيع (SELL)</option>
              </select>
            </div>

            <div>
              <label className="block text-[#B0B5BF] mb-1">سعر الدخول ($)</label>
              <DecimalInput
                min={0}
                value={tradeEntry}
                onValueChange={(_, num) => setTradeEntry(num)}
                className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
              />
            </div>

            <div>
              <label className="block text-[#B0B5BF] mb-1">سعر الخروج ($)</label>
              <DecimalInput
                min={0}
                value={tradeExit}
                onValueChange={(_, num) => setTradeExit(num)}
                className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
              />
            </div>

            <div>
              <label className="block text-[#B0B5BF] mb-1">حجم العقد (Lot)</label>
              <DecimalInput
                min={0}
                value={tradeLots}
                onValueChange={(_, num) => setTradeLots(num || 0.01)}
                className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
              />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#0B0B0F] border border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="block font-black text-sm text-white">النتيجة المالية المتوقعة للصفقة:</span>
              <span className="text-[10px] text-[#8A8F99]">فارق النقاط: {pnlPoints.toFixed(2)} $</span>
            </div>
            <span className={`font-mono text-2xl font-black ${totalPnlUsd >= 0 ? 'text-white' : 'text-[#B0B5BF]'}`}>
              {totalPnlUsd >= 0 ? '+' : ''}${totalPnlUsd.toFixed(2)}
            </span>
          </div>
        </>
      )}

      {/* LOT SIZE CALCULATOR */}
      {type === 'lot' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-bold">
            <div>
              <label className="block text-[#B0B5BF] mb-1">رصيد الحساب ($)</label>
              <DecimalInput
                min={0}
                value={accountBalance}
                onValueChange={(_, num) => setAccountBalance(num)}
                className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
              />
            </div>

            <div>
              <label className="block text-[#B0B5BF] mb-1">نسبة المخاطرة (%)</label>
              <DecimalInput
                min={0}
                max={100}
                value={riskPercent}
                onValueChange={(_, num) => setRiskPercent(num)}
                className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
              />
            </div>

            <div>
              <label className="block text-[#B0B5BF] mb-1">وقف الخسارة SL (Pips)</label>
              <DecimalInput
                min={0}
                value={slPips}
                onValueChange={(_, num) => setSlPips(num)}
                className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
              />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-3 font-bold text-xs">
            <div className="flex justify-between">
              <span className="text-[#8A8F99]">مبلغ المخاطرة المسموح به (${riskPercent}%):</span>
              <span className="font-mono text-[#B0B5BF] font-bold">${maxRiskAmount.toFixed(2)}</span>
            </div>

            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <span className="text-white font-black text-sm">حجم العقد المناسب (Lot Size):</span>
              <span className="font-mono text-xl sm:text-2xl font-black text-white">
                {calculatedLotSize} Lot
              </span>
            </div>
          </div>
        </>
      )}

      {/* CAPITAL DRAWDOWN CALCULATOR */}
      {type === 'capital' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold">
            <div>
              <label className="block text-[#B0B5BF] mb-1">رأس المال الكلي ($)</label>
              <DecimalInput
                min={0}
                value={totalCapitalUsd}
                onValueChange={(_, num) => setTotalCapitalUsd(num)}
                className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
              />
            </div>

            <div>
              <label className="block text-[#B0B5BF] mb-1">أقصى نسبة تراجع مسموح Max Drawdown (%)</label>
              <DecimalInput
                min={0}
                max={100}
                value={maxDrawdownPercent}
                onValueChange={(_, num) => setMaxDrawdownPercent(num)}
                className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
              />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#0B0B0F] border border-white/10 space-y-3 font-bold text-xs">
            <div className="flex justify-between">
              <span className="text-[#8A8F99]">أقصى خسارة مالية مسموح بها (${maxDrawdownPercent}%):</span>
              <span className="font-mono text-[#B0B5BF] font-bold">${maxDrawdownUsd.toFixed(2)}</span>
            </div>

            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <span className="text-white font-black text-sm">مستوى الأمان لرصيد الحساب:</span>
              <span className="font-mono text-xl sm:text-2xl font-black text-white">
                ${safeAccountLevelUsd.toFixed(2)}
              </span>
            </div>
          </div>
        </>
      )}

      {/* PIP VALUE CALCULATOR */}
      {type === 'pip' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold">
            <div>
              <label className="block text-[#B0B5BF] mb-1">الأصل المالي</label>
              <select
                value={pipAsset}
                onChange={(e) => setPipAsset(e.target.value as any)}
                className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white font-bold text-xs focus:outline-none focus:border-[#C9A24B]"
              >
                <option value="XAUUSD">الذهب XAU/USD (100 oz)</option>
                <option value="EURUSD">اليورو/دولار EUR/USD</option>
                <option value="GBPUSD">الاسترليني/دولار GBP/USD</option>
              </select>
            </div>

            <div>
              <label className="block text-[#B0B5BF] mb-1">حجم العقد (Lot)</label>
              <DecimalInput
                min={0}
                value={pipLotSize}
                onValueChange={(_, num) => setPipLotSize(num || 0.01)}
                className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-xs focus:outline-none focus:border-[#C9A24B]"
              />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#0B0B0F] border border-[#C9A24B]/35 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="block font-black text-sm text-white">قيمة النقطة الواحدة (Pip Value):</span>
              <span className="text-[10px] text-[#8A8F99]">لكل تحرك قدره 1 Pip بحجم عقد {pipLotSize} Lot</span>
            </div>
            <span className="font-mono text-2xl font-black text-white">
              ${pipValueUsd.toFixed(2)}
            </span>
          </div>
        </>
      )}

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

export default TradingCalculators;
