import React, { useState, useEffect } from 'react';
import {
  Calculator,
  DollarSign,
  ShieldAlert,
  Percent,
  Coins,
  Scale,
  RefreshCw,
} from 'lucide-react';
import { useMarketData } from '../../providers/MarketDataProvider';

export const ToolsTab: React.FC = () => {
  const { getAsset, egyptGoldPrices } = useMarketData();

  const liveXauPrice = getAsset('XAU/USD')?.price || 0;
  const xauUsdPerGram24 = liveXauPrice > 0 ? liveXauPrice / 31.1035 : 0;

  // Tool 1: Position Size & Risk Calculator
  const [accountBalance, setAccountBalance] = useState(5000);
  const [riskPercent, setRiskPercent] = useState(1.5);
  const [stopLossPips, setStopLossPips] = useState(50);
  const [entryPrice, setEntryPrice] = useState<string>('');
  const [pipValue, setPipValue] = useState(10);

  useEffect(() => {
    if (liveXauPrice > 0 && !entryPrice) {
      setEntryPrice(liveXauPrice.toFixed(2));
    }
  }, [liveXauPrice, entryPrice]);

  const riskAmountUsd = (accountBalance * riskPercent) / 100;
  const lotSize =
    stopLossPips > 0 && pipValue > 0 ? riskAmountUsd / (stopLossPips * pipValue) : 0;
  const miniLots = lotSize * 10;
  const microLots = lotSize * 100;

  // Tool 2: Live Gold Karat & Bullion Value Calculator
  const [weightGrams, setWeightGrams] = useState<number>(10);
  const [karat, setKarat] = useState<'24K' | '22K' | '21K' | '18K'>('21K');
  const [currencyMode, setCurrencyMode] = useState<'USD' | 'EGP'>('EGP');

  const purityMap: Record<'24K' | '22K' | '21K' | '18K', number> = {
    '24K': 1,
    '22K': 22 / 24,
    '21K': 21 / 24,
    '18K': 18 / 24,
  };

  const liveUnitPrice = (() => {
    if (currencyMode === 'EGP') {
      const fromDirect = egyptGoldPrices?.[karat];
      if (fromDirect && fromDirect > 0) return fromDirect;
      const k24 = egyptGoldPrices?.['24K'] || 0;
      return k24 > 0 ? k24 * purityMap[karat] : 0;
    }
    return xauUsdPerGram24 > 0 ? xauUsdPerGram24 * purityMap[karat] : 0;
  })();

  const estimatedTotalValue = liveUnitPrice * Math.max(0, weightGrams);

  return (
    <div className="space-y-6 max-w-5xl mx-auto dir-rtl font-sans">
      {/* Header */}
      <div className="p-6 rounded-3xl bg-[#0A0A0D] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black text-[#F5F6F8]">
              أدوات وحاسبات GoldPulse Live المتقدمة
            </h2>
            <p className="text-xs text-[#8A8F99] mt-0.5">
              حاسبة حجم اللوت وإدارة المخاطر وحاسبة قيمة السبائك والعيارات وفق الأسعار الحية
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#050506] border border-white/10 text-xs font-mono">
          <span className="text-[#8A8F99]">أونصة الذهب:</span>
          <span className="text-[#F5F6F8] font-black">
            {liveXauPrice > 0 ? `$${liveXauPrice.toFixed(2)}` : 'جاري التحديث...'}
          </span>
        </div>
      </div>

      {/* Tool 1: Risk & Lot Size Calculator */}
      <div className="bg-[#0A0A0D] rounded-3xl p-6 sm:p-8 border border-white/10 shadow-xl space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-2 border-b border-white/10 pb-4">
          <div>
            <h3 className="text-sm sm:text-base font-black text-[#F5F6F8] flex items-center gap-2">
              <Percent className="w-4 h-4 text-[#D4D7DE]" />
              <span>1. حاسبة إدارة المخاطر وحجم الصفقة (Lot Size)</span>
            </h3>
            <p className="text-[11px] text-[#8A8F99] mt-0.5">
              احسب الحجم الدقيق للعقد قبل فتح الصفقة لحماية رأس المال
            </p>
          </div>
          {liveXauPrice > 0 && (
            <button
              type="button"
              onClick={() => setEntryPrice(liveXauPrice.toFixed(2))}
              className="px-3 py-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] border border-[#C9A24B]/35 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition"
            >
              <RefreshCw className="w-3 h-3" />
              <span>تحديث بسعر الذهب اللحظي</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-[#D4D7DE] font-bold flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-[#D4D7DE]" />
                <span>رأس المال الإجمالي (USD)</span>
              </label>
              <input
                type="number"
                min={1}
                value={accountBalance}
                onChange={(e) => setAccountBalance(Number(e.target.value) || 0)}
                className="w-full p-3.5 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] font-mono focus:border-[#C9A24B] outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[#D4D7DE] font-bold flex items-center gap-1.5">
                  <Percent className="w-3.5 h-3.5 text-[#D4D7DE]" />
                  <span>نسبة المخاطرة (%)</span>
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  value={riskPercent}
                  onChange={(e) => setRiskPercent(Number(e.target.value) || 0)}
                  className="w-full p-3.5 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] font-mono focus:border-[#C9A24B] outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[#D4D7DE] font-bold block">سعر الدخول المرجعي</label>
                <input
                  type="text"
                  value={entryPrice}
                  onChange={(e) => setEntryPrice(e.target.value)}
                  placeholder="XAU/USD"
                  className="w-full p-3.5 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] font-mono focus:border-[#C9A24B] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[#D4D7DE] font-bold flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#B0B5BF]" />
                  <span>وقف الخسارة (نقطة Pips)</span>
                </label>
                <input
                  type="number"
                  min={1}
                  value={stopLossPips}
                  onChange={(e) => setStopLossPips(Number(e.target.value) || 0)}
                  className="w-full p-3.5 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] font-mono focus:border-[#C9A24B] outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[#D4D7DE] font-bold block">قيمة النقطة (Standard Lot $)</label>
                <input
                  type="number"
                  min={1}
                  value={pipValue}
                  onChange={(e) => setPipValue(Number(e.target.value) || 1)}
                  className="w-full p-3.5 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] font-mono focus:border-[#C9A24B] outline-none"
                />
              </div>
            </div>
          </div>

          {/* Calculation Results */}
          <div className="bg-[#050506] p-6 rounded-2xl border border-white/10 flex flex-col justify-center space-y-5 text-center">
            <div>
              <span className="text-xs font-bold text-[#8A8F99] block mb-1">
                حجم العقد القياسي المناسب (Standard Lots)
              </span>
              <span className="text-4xl font-black text-[#F5F6F8] font-mono">
                {lotSize.toFixed(2)}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-4 border-t border-white/10 text-xs">
              <div>
                <span className="text-[#8A8F99] block mb-0.5">المخاطرة ($)</span>
                <span className="font-mono font-black text-[#D4D7DE] text-sm">
                  ${riskAmountUsd.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-[#8A8F99] block mb-0.5">عقد ميني (Mini)</span>
                <span className="font-mono font-black text-[#D4D7DE] text-sm">
                  {miniLots.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-[#8A8F99] block mb-0.5">عقد ميكرو (Micro)</span>
                <span className="font-mono font-black text-[#F5F6F8] text-sm">
                  {microLots.toFixed(1)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tool 2: Live Gold Bullion & Karat Valuation */}
      <div className="bg-[#0A0A0D] rounded-3xl p-6 sm:p-8 border border-white/10 shadow-xl space-y-6">
        <div className="border-b border-white/10 pb-4">
          <h3 className="text-sm sm:text-base font-black text-[#F5F6F8] flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#D4D7DE]" />
            <span>2. حاسبة تقييم السبائك والذهب الفورية</span>
          </h3>
          <p className="text-[11px] text-[#8A8F99] mt-0.5">
            حساب القيمة السوقية الفورية للسبائك والمشغولات وفق أحدث أسعار الذهب المباشرة على GoldPulse Live
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="space-y-1.5">
              <label className="text-[#D4D7DE] font-bold block">الوزن (جرام)</label>
              <input
                type="number"
                min={0.1}
                step="0.1"
                value={weightGrams}
                onChange={(e) => setWeightGrams(Number(e.target.value) || 0)}
                className="w-full p-3.5 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] font-mono focus:border-[#C9A24B] outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[#D4D7DE] font-bold block">العيار</label>
              <select
                value={karat}
                onChange={(e) => setKarat(e.target.value as any)}
                className="w-full p-3.5 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] font-bold focus:border-[#C9A24B] outline-none"
              >
                <option value="24K">عيار 24 (نقي 999.9)</option>
                <option value="22K">عيار 22</option>
                <option value="21K">عيار 21 (الأكثر تداولاً)</option>
                <option value="18K">عيار 18</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[#D4D7DE] font-bold block">السوق / العملة</label>
              <select
                value={currencyMode}
                onChange={(e) => setCurrencyMode(e.target.value as 'USD' | 'EGP')}
                className="w-full p-3.5 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] font-bold focus:border-[#C9A24B] outline-none"
              >
                <option value="EGP">السوق المصري (جنيه)</option>
                <option value="USD">السوق العالمي (دولار)</option>
              </select>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#050506] border border-white/10 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-xs font-bold text-[#8A8F99] block">
                القيمة الإجمالية التقديرية
              </span>
              <span className="text-2xl sm:text-3xl font-black text-[#F5F6F8] font-mono">
                {estimatedTotalValue > 0
                  ? `${estimatedTotalValue.toLocaleString('en-US', {
                      maximumFractionDigits: 2,
                    })} ${currencyMode}`
                  : 'بانتظار السعر المباشر'}
              </span>
              <span className="block text-[11px] text-[#8A8F99] font-mono">
                سعر الجرام ({karat}):{' '}
                {liveUnitPrice > 0
                  ? `${liveUnitPrice.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${currencyMode}`
                  : '—'}
              </span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-center text-[#D4D7DE] shrink-0">
              <Coins className="w-6 h-6" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
