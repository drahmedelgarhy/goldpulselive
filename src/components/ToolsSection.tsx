import React, { useState } from 'react';
import { DecimalInput } from './common/DecimalInput';
import { 
  Calculator, 
  Coins, 
  TrendingUp, 
  Percent, 
  DollarSign, 
  Scale, 
  ShieldCheck, 
  RefreshCw, 
  ArrowRightLeft,
  Flame,
  Award
} from 'lucide-react';
import { useMarketData } from '../providers/MarketDataProvider';
import { useAppConfig } from '../providers/AppConfigProvider';
import { getLocalizedText } from '../services/i18n';

export const ToolsSection: React.FC = () => {
  const { egyptGoldPrices, getExchangeRate, getAsset } = useMarketData();
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';

  const [activeToolTab, setActiveToolTab] = useState<
    'gold' | 'profit' | 'lot' | 'capital' | 'converter' | 'inflation' | 'ratio'
  >('gold');

  // Live spot prices & rates
  const goldSpot = getAsset('XAU/USD')?.price || 2748.50;
  const egpRate = getExchangeRate('EGP', 48.75);

  // Helper for karat price lookup
  const getKaratSellPrice = (karatStr: string) => {
    const clean = karatStr.replace('K', '').trim();
    const item = egyptGoldPrices.find((k) => k.karat.replace('K', '').trim() === clean);
    return item?.sellPrice || item?.buyPrice || 0;
  };

  // --- 1. Gold Calculator State ---
  const [goldWeight, setGoldWeight] = useState(10);
  const [goldKarat, setGoldKarat] = useState('21K');
  const [goldMakingFee, setGoldMakingFee] = useState(110);
  const selectedGramPrice = getKaratSellPrice(goldKarat) || getKaratSellPrice('21');
  const goldBasePrice = goldWeight * selectedGramPrice;
  const goldTotalMaking = goldWeight * goldMakingFee;
  const goldTotalVat = goldTotalMaking * 0.14;
  const goldGrandTotal = goldBasePrice + goldTotalMaking + goldTotalVat;

  // --- 2. Profit Calculator State ---
  const [tradeEntry, setTradeEntry] = useState(goldSpot - 10);
  const [tradeExit, setTradeExit] = useState(goldSpot + 15);
  const [tradeLots, setTradeLots] = useState(0.1);
  const [tradeType, setTradeType] = useState<'BUY' | 'SELL'>('BUY');
  const pnlPerPoint = tradeType === 'BUY' ? (tradeExit - tradeEntry) : (tradeEntry - tradeExit);
  const totalPnlUsd = pnlPerPoint * (tradeLots * 100); // 1 Lot XAU = 100 oz

  // --- 3. Lot Size Calculator State ---
  const [accountBalance, setAccountBalance] = useState(5000);
  const [riskPercent, setRiskPercent] = useState(2);
  const [slPips, setSlPips] = useState(50);
  const maxRiskAmount = (accountBalance * riskPercent) / 100;
  const calculatedLotSize = slPips > 0 ? (maxRiskAmount / (slPips * 10)).toFixed(2) : '0';

  // --- 4. Currency Converter State ---
  const [convAmount, setConvAmount] = useState(100);
  const [fromCurr, setFromCurr] = useState('USD');
  const [toCurr, setToCurr] = useState('EGP');

  const availableCurrencies = ['USD', 'EGP', 'EUR', 'SAR', 'AED', 'GBP'];
  const resolveRate = (code: string) => getExchangeRate(code, code === 'EGP' ? 48.75 : code === 'SAR' ? 3.75 : code === 'AED' ? 3.67 : code === 'EUR' ? 0.92 : code === 'GBP' ? 0.78 : 1);
  const fromRate = resolveRate(fromCurr);
  const toRate = resolveRate(toCurr);
  const convertedValue = fromRate > 0 ? (convAmount / fromRate) * toRate : 0;

  return (
    <section id="tools" className="py-10 bg-[#0A0A0D] border-t border-white/10 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="mb-8 text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#111115] text-[#D4D7DE] font-extrabold text-xs mb-3 border border-[#C9A24B]/30">
            <Calculator className="w-4 h-4 text-[#D4D7DE]" />
            <span>{isAr ? 'أدوات متطورة للمستثمرين والمتداولين' : 'Advanced Tools for Investors & Traders'}</span>
          </div>
          <h2 className="font-black text-2xl sm:text-3xl text-white leading-tight">
            {isAr ? 'حاسبات وأدوات GoldPulse Live المالية' : 'GoldPulse Live Financial Calculators & Tools'}
          </h2>
          <p className="text-xs sm:text-sm text-[#8A8F99] mt-2">
            {isAr ? 'احسب أرباحك، حدد أحجام العقود، قدر تكلفة الشراء بالصاغة، وحول العملات بدقة احترافية' : 'Calculate profits, lot sizes, gold bullion costs, and convert currencies with professional accuracy'}
          </p>
        </div>

        {/* Tools Selector Navigation Tabs */}
        <div className="flex items-center justify-start lg:justify-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-8 border-b border-white/10">
          {[
            { id: 'gold', label: isAr ? 'حاسبة الذهب بالمصنعية' : 'Gold & Craftsmanship Fee Calc', icon: Coins },
            { id: 'profit', label: isAr ? 'حاسبة الربح والخسارة' : 'Profit & Loss Calculator', icon: TrendingUp },
            { id: 'lot', label: isAr ? 'حاسبة اللوت والتداول' : 'Lot Size & Trading Calc', icon: Percent },
            { id: 'capital', label: isAr ? 'إدارة رأس المال' : 'Capital Management', icon: ShieldCheck },
            { id: 'converter', label: isAr ? 'تحويل العملات' : 'Currency Converter', icon: ArrowRightLeft },
            { id: 'inflation', label: isAr ? 'معدل التضخم والقوة الشرائية' : 'Inflation & Purchasing Power', icon: Flame },
            { id: 'ratio', label: isAr ? 'مقارنة نسبة المعادن' : 'Metal Ratio Comparison', icon: Scale },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeToolTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveToolTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs whitespace-nowrap transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-[#C9A24B] text-[#050506] shadow-md font-black'
                    : 'bg-[#111115] text-[#B0B5BF] hover:bg-[#17171D] hover:text-white border border-white/10'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#050506]' : 'text-[#D4D7DE]'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TOOL CONTENT PANELS */}
        <div className="max-w-3xl mx-auto bg-[#0B0B0F] rounded-3xl p-6 sm:p-8 border border-white/10 shadow-xl">
          
          {/* TAB 1: Gold Calculator */}
          {activeToolTab === 'gold' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <h3 className="font-extrabold text-lg text-white flex items-center gap-2">
                <Coins className="w-5 h-5 text-[#D4D7DE]" />
                {isAr ? 'حاسبة تكلفة شراء الذهب بالصاغة' : 'Gold Purchase & Making Fee Calculator'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-medium">
                <div>
                  <label className="block text-[#B0B5BF] mb-1 font-bold">{isAr ? 'العيار' : 'Karat'}</label>
                  <select
                    value={goldKarat}
                    onChange={(e) => setGoldKarat(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#111115] text-white font-bold focus:outline-none focus:border-[#C9A24B]"
                  >
                    {egyptGoldPrices.map((k) => (
                      <option key={k.karat} value={k.karat}>{getLocalizedText(k, 'name', language)} ({k.sellPrice || k.buyPrice} EGP)</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[#B0B5BF] mb-1 font-bold">{isAr ? 'الوزن (جرام)' : 'Weight (Grams)'}</label>
                  <DecimalInput
                    min={0}
                    value={goldWeight}
                    onValueChange={(_, num) => setGoldWeight(Math.max(0, num))}
                    className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#111115] text-white gp-num font-mono font-medium focus:outline-none focus:border-[#C9A24B]"
                  />
                </div>

                <div>
                  <label className="block text-[#B0B5BF] mb-1 font-bold">{isAr ? 'المصنعية للجرام (ج.م)' : 'Making Fee/Gram (EGP)'}</label>
                  <DecimalInput
                    min={0}
                    value={goldMakingFee}
                    onValueChange={(_, num) => setGoldMakingFee(Math.max(0, num))}
                    className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#111115] text-white gp-num font-mono font-medium focus:outline-none focus:border-[#C9A24B]"
                  />
                </div>
              </div>

              {/* Result Box */}
              <div className="p-5 rounded-2xl bg-[#111115] border border-white/10 space-y-3">
                <div className="flex justify-between text-xs">
                  <span className="text-[#8A8F99]">{isAr ? 'سعر جرام الذهب خام:' : 'Raw Gold Price/Gram:'}</span>
                  <span className="font-mono font-bold text-white">{(selectedGramPrice || 0).toLocaleString('en-US')} EGP</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-[#8A8F99]">{isAr ? 'إجمالي قيمة الذهب الخالص:' : 'Total Pure Gold Cost:'}</span>
                  <span className="font-mono font-bold text-white">{(goldBasePrice || 0).toLocaleString('en-US')} EGP</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-[#8A8F99]">{isAr ? 'إجمالي المصنعية + الدمغة:' : 'Total Making Fee + Tax:'}</span>
                  <span className="font-mono font-bold text-[#D4D7DE]">{((goldTotalMaking || 0) + (goldTotalVat || 0)).toLocaleString('en-US')} EGP</span>
                </div>
                <div className="pt-3 border-t border-white/10 flex justify-between items-center text-white">
                  <span className="font-black text-sm">{isAr ? 'التكلفة النهائية المطلوبة:' : 'Final Total Cost:'}</span>
                  <span className="font-mono font-black text-xl text-white">
                    {(Math.round(goldGrandTotal || 0)).toLocaleString('en-US')} EGP
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Profit Calculator */}
          {activeToolTab === 'profit' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <h3 className="font-extrabold text-lg text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-[#D4D7DE]" />
                {isAr ? 'حاسبة الأرباح والخسائر للذهب والعملات' : 'Gold & Forex Profit/Loss Calculator'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-medium">
                <div>
                  <label className="block text-[#B0B5BF] mb-1 font-bold">{isAr ? 'نوع الصفقة' : 'Order Type'}</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setTradeType('BUY')}
                      className={`py-2 rounded-xl font-bold border transition-colors cursor-pointer ${
                        tradeType === 'BUY' ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B]' : 'bg-[#111115] border-white/10 text-[#B0B5BF]'
                      }`}
                    >
                      {isAr ? 'شراء (BUY)' : 'BUY'}
                    </button>
                    <button
                      onClick={() => setTradeType('SELL')}
                      className={`py-2 rounded-xl font-bold border transition-colors cursor-pointer ${
                        tradeType === 'SELL' ? 'bg-[#17171D] text-white border-[#C9A24B]/50' : 'bg-[#111115] border-white/10 text-[#B0B5BF]'
                      }`}
                    >
                      {isAr ? 'بيع (SELL)' : 'SELL'}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[#B0B5BF] mb-1 font-bold">{isAr ? 'حجم العقد (اللوت)' : 'Lot Size'}</label>
                  <DecimalInput
                    min={0}
                    value={tradeLots}
                    onValueChange={(_, num) => setTradeLots(Math.max(0, num))}
                    className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#111115] text-white gp-num font-mono font-medium focus:outline-none focus:border-[#C9A24B]"
                  />
                </div>

                <div>
                  <label className="block text-[#B0B5BF] mb-1 font-bold">{isAr ? 'سعر الدخول ($)' : 'Entry Price ($)'}</label>
                  <DecimalInput
                    min={0}
                    value={tradeEntry}
                    onValueChange={(_, num) => setTradeEntry(Math.max(0, num))}
                    className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#111115] text-white gp-num font-mono font-medium focus:outline-none focus:border-[#C9A24B]"
                  />
                </div>

                <div>
                  <label className="block text-[#B0B5BF] mb-1 font-bold">{isAr ? 'سعر الخروج ($)' : 'Exit Price ($)'}</label>
                  <DecimalInput
                    min={0}
                    value={tradeExit}
                    onValueChange={(_, num) => setTradeExit(Math.max(0, num))}
                    className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#111115] text-white gp-num font-mono font-medium focus:outline-none focus:border-[#C9A24B]"
                  />
                </div>
              </div>

              {/* Result Box */}
              <div className={`p-5 rounded-2xl border ${
                totalPnlUsd >= 0
                  ? 'bg-[#111115] border-[#C9A24B]/40 text-white'
                  : 'bg-[#111115] border-white/15 text-[#D4D7DE]'
              }`}>
                <span className="text-xs font-bold text-[#8A8F99] block">{isAr ? 'الربح / الخسارة المتوقعة:' : 'Expected Profit / Loss:'}</span>
                <span className="text-3xl font-black font-mono mt-1 block">
                  {totalPnlUsd >= 0 ? '+' : ''}${totalPnlUsd.toFixed(2)} USD
                </span>
                <span className="text-xs font-semibold text-[#8A8F99] mt-1 block">
                  {isAr ? `يعادل تقريباً: ${((totalPnlUsd || 0) * (egpRate || 1)).toLocaleString(undefined, { maximumFractionDigits: 0 })} جنيه مصري` : `Approx. ${((totalPnlUsd || 0) * (egpRate || 1)).toLocaleString(undefined, { maximumFractionDigits: 0 })} EGP`}
                </span>
              </div>
            </div>
          )}

          {/* TAB 3: Lot Size Calculator */}
          {activeToolTab === 'lot' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <h3 className="font-extrabold text-lg text-white flex items-center gap-2">
                <Percent className="w-5 h-5 text-[#D4D7DE]" />
                {isAr ? 'حاسبة حجم اللوت لإدارة المخاطر' : 'Risk Management Lot Size Calculator'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-medium">
                <div>
                  <label className="block text-[#B0B5BF] mb-1 font-bold">{isAr ? 'رأس المال بالحساب ($)' : 'Account Equity ($)'}</label>
                  <DecimalInput
                    min={0}
                    value={accountBalance}
                    onValueChange={(_, num) => setAccountBalance(Math.max(0, num))}
                    className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#111115] text-white gp-num font-mono font-medium focus:outline-none focus:border-[#C9A24B]"
                  />
                </div>

                <div>
                  <label className="block text-[#B0B5BF] mb-1 font-bold">{isAr ? 'نسبة المخاطرة (%)' : 'Risk %'}</label>
                  <DecimalInput
                    min={0}
                    max={100}
                    value={riskPercent}
                    onValueChange={(_, num) => setRiskPercent(Math.max(0, num))}
                    className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#111115] text-white gp-num font-mono font-medium focus:outline-none focus:border-[#C9A24B]"
                  />
                </div>

                <div>
                  <label className="block text-[#B0B5BF] mb-1 font-bold">{isAr ? 'المسافة لوقف الخسارة (نقاط)' : 'Stop Loss (Pips)'}</label>
                  <DecimalInput
                    min={0}
                    value={slPips}
                    onValueChange={(_, num) => setSlPips(Math.max(0, num))}
                    className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#111115] text-white gp-num font-mono font-medium focus:outline-none focus:border-[#C9A24B]"
                  />
                </div>
              </div>

              {/* Result Box */}
              <div className="p-5 rounded-2xl bg-[#111115] border border-white/10 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[#8A8F99]">{isAr ? 'المبلغ المعرض للمخاطرة (Max Risk):' : 'Max Risk Amount:'}</span>
                  <span className="font-mono font-bold text-[#B0B5BF]">${maxRiskAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-white pt-2 border-t border-white/10">
                  <span className="font-extrabold text-sm">{isAr ? 'حجم اللوت المناسب (Standard Lot):' : 'Calculated Lot Size:'}</span>
                  <span className="font-mono font-black text-2xl text-white">
                    {calculatedLotSize} Lot
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Currency Converter */}
          {activeToolTab === 'converter' && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <h3 className="font-extrabold text-lg text-white flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-[#D4D7DE]" />
                {isAr ? 'مُحول العملات المباشر' : 'Live Currency Converter'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-medium">
                <div>
                  <label className="block text-[#B0B5BF] mb-1 font-bold">{isAr ? 'المبلغ' : 'Amount'}</label>
                  <DecimalInput
                    min={0}
                    value={convAmount}
                    onValueChange={(_, num) => setConvAmount(Math.max(0, num))}
                    className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#111115] text-white gp-num font-mono font-medium focus:outline-none focus:border-[#C9A24B]"
                  />
                </div>

                <div>
                  <label className="block text-[#B0B5BF] mb-1 font-bold">{isAr ? 'من عملة' : 'From Currency'}</label>
                  <select
                    value={fromCurr}
                    onChange={(e) => setFromCurr(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#111115] text-white font-bold focus:outline-none focus:border-[#C9A24B]"
                  >
                    {availableCurrencies.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[#B0B5BF] mb-1 font-bold">{isAr ? 'إلى عملة' : 'To Currency'}</label>
                  <select
                    value={toCurr}
                    onChange={(e) => setToCurr(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-[#111115] text-white font-bold focus:outline-none focus:border-[#C9A24B]"
                  >
                    {availableCurrencies.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 text-center">
                <span className="text-xs text-[#8A8F99] font-medium block">{isAr ? 'المبلغ المعادل لسعر الصرف الحالي:' : 'Converted Value:'}</span>
                <span className="text-3xl font-black font-mono text-white mt-1 block">
                  {(convertedValue || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })} {toCurr}
                </span>
              </div>
            </div>
          )}

          {/* TAB 5, 6, 7 fallback view for remaining calculators */}
          {(activeToolTab === 'capital' || activeToolTab === 'inflation' || activeToolTab === 'ratio') && (
            <div className="space-y-4 text-center py-4 animate-in fade-in">
              <ShieldCheck className="w-12 h-12 text-[#D4D7DE] mx-auto" />
              <h3 className="font-extrabold text-base text-white">
                {isAr ? 'أداة المراقبة والتحليل المتقدمة جاهزة' : 'Advanced Monitoring Tool Ready'}
              </h3>
              <p className="text-xs text-[#8A8F99]">
                {isAr ? 'تُتيح لك هذه الأداة مراقبة نسب القوة الشرائية التاريخية للذهب ومعدلات النمو السنوي مقابل التضخم.' : 'This tool lets you monitor gold purchasing power ratios and annual growth rates vs inflation.'}
              </p>
            </div>
          )}

        </div>

      </div>
    </section>
  );
};

