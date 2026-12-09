import React, { useState, useMemo } from 'react';
import { DecimalInput } from '../common/DecimalInput';
import { 
  ArrowRightLeft, 
  Search, 
  Copy, 
  CheckCircle2, 
  Coins, 
  Globe, 
  Building2, 
  RefreshCw,
  TrendingUp,
  Percent,
  Layers
} from 'lucide-react';
import { ALL_CURRENCIES, CurrencyItem } from '../../data/currencies170';
import { useMarketData } from '../../providers/MarketDataProvider';

export const UniversalCurrencyConverter: React.FC = () => {
  const { 
    getExchangeRate, 
    egyptGoldPrices, 
    getAsset,
    lastUpdated 
  } = useMarketData();

  const [activeTab, setActiveTab] = useState<'currencies' | 'gold_currency' | 'silver_currency' | 'gold_egp' | 'matrix'>('currencies');

  // Tab 1: Currency Converter State
  const [convAmount, setConvAmount] = useState<number>(1000);
  const [fromCurr, setFromCurr] = useState<string>('USD');
  const [toCurr, setToCurr] = useState<string>('EGP');
  const [fromSearch, setFromSearch] = useState<string>('');
  const [toSearch, setToSearch] = useState<string>('');
  const [copiedSuccess, setCopiedSuccess] = useState<boolean>(false);

  // Live gold & silver prices from Market Engine
  const getKaratSell = (karatNum: string) => {
    const item = egyptGoldPrices.find((k) => k.karat.replace('K', '').trim() === karatNum);
    return item?.sellPrice || item?.buyPrice || 0;
  };

  const liveKarat24 = getKaratSell('24');
  const liveKarat21 = getKaratSell('21');
  const liveKarat18 = getKaratSell('18');

  const liveGoldSpotUsd = getAsset('XAU/USD')?.price || 2748.50;
  const liveSilverSpotUsd = getAsset('XAG/USD')?.price || 31.90;
  const egpExchangeRate = getExchangeRate('EGP', 48.75);
  const liveSilver999 = Math.round((liveSilverSpotUsd * egpExchangeRate / 31.1035) * 100) / 100;

  // Helper rate resolver
  const resolveRateToUsd = (code: string): number => {
    const item = ALL_CURRENCIES.find((c) => c.code === code);
    const fallback = item ? item.defaultRate : 1.0;
    return getExchangeRate(code, fallback);
  };

  const fromRate = resolveRateToUsd(fromCurr);
  const toRate = resolveRateToUsd(toCurr);

  // Conversion: amount in USD = convAmount / fromRate; amount in To = (convAmount / fromRate) * toRate
  const convertedCurrencyValue = fromRate > 0 ? (convAmount / fromRate) * toRate : 0;

  const handleSwapCurrencies = () => {
    const temp = fromCurr;
    setFromCurr(toCurr);
    setToCurr(temp);
  };

  const filteredFromCurrencies = useMemo(() => {
    const term = fromSearch.toLowerCase().trim();
    if (!term) return ALL_CURRENCIES;
    return ALL_CURRENCIES.filter(
      (c) => c.code.toLowerCase().includes(term) || c.nameAr.includes(term) || c.nameEn.toLowerCase().includes(term)
    );
  }, [fromSearch]);

  const filteredToCurrencies = useMemo(() => {
    const term = toSearch.toLowerCase().trim();
    if (!term) return ALL_CURRENCIES;
    return ALL_CURRENCIES.filter(
      (c) => c.code.toLowerCase().includes(term) || c.nameAr.includes(term) || c.nameEn.toLowerCase().includes(term)
    );
  }, [toSearch]);

  const handleCopyResult = (textToCopy: string) => {
    navigator.clipboard.writeText(textToCopy);
    setCopiedSuccess(true);
    setTimeout(() => setCopiedSuccess(false), 2000);
  };

  // Tab 2: Gold ⇄ Currency State
  const [goldWeightGrams, setGoldWeightGrams] = useState<number>(10);
  const [goldKaratChoice, setGoldKaratChoice] = useState<'24K' | '21K' | '18K' | 'OUNCE'>('24K');
  const [targetGoldCurr, setTargetGoldCurr] = useState<string>('EGP');

  const goldPriceEgpPerGram = 
    goldKaratChoice === '24K' ? liveKarat24 :
    goldKaratChoice === '21K' ? liveKarat21 :
    goldKaratChoice === '18K' ? liveKarat18 :
    liveGoldSpotUsd * (resolveRateToUsd('EGP') / 31.1035);

  const totalGoldInEgp = goldWeightGrams * goldPriceEgpPerGram;
  const targetCurrRate = resolveRateToUsd(targetGoldCurr);
  const egpRate = resolveRateToUsd('EGP');
  const totalGoldInTargetCurr = egpRate > 0 ? (totalGoldInEgp / egpRate) * targetCurrRate : 0;

  // Tab 3: Silver ⇄ Currency State
  const [silverWeightGrams, setSilverWeightGrams] = useState<number>(100);
  const [targetSilverCurr, setTargetSilverCurr] = useState<string>('USD');

  const totalSilverInEgp = silverWeightGrams * liveSilver999;
  const targetSilverCurrRate = resolveRateToUsd(targetSilverCurr);
  const totalSilverInTargetCurr = egpRate > 0 ? (totalSilverInEgp / egpRate) * targetSilverCurrRate : 0;

  return (
    <div className="space-y-6">
      
      {/* Smart Conversion Sub-Tabs Header */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1.5 bg-[#0B0B0F] rounded-2xl border border-white/10">
        <button
          onClick={() => setActiveTab('currencies')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black transition whitespace-nowrap ${
            activeTab === 'currencies'
              ? 'bg-[#C9A24B] text-[#050506]'
              : 'text-[#B0B5BF] hover:text-white'
          }`}
        >
          <ArrowRightLeft className="w-3.5 h-3.5" />
          <span>تحويل العملات (170+)</span>
        </button>

        <button
          onClick={() => setActiveTab('gold_currency')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black transition whitespace-nowrap ${
            activeTab === 'gold_currency'
              ? 'bg-[#C9A24B] text-[#050506]'
              : 'text-[#B0B5BF] hover:text-white'
          }`}
        >
          <Coins className="w-3.5 h-3.5" />
          <span>الذهب ⇄ العملات</span>
        </button>

        <button
          onClick={() => setActiveTab('silver_currency')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black transition whitespace-nowrap ${
            activeTab === 'silver_currency'
              ? 'bg-[#C9A24B] text-[#050506]'
              : 'text-[#B0B5BF] hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>الفضة ⇄ العملات</span>
        </button>

        <button
          onClick={() => setActiveTab('gold_egp')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black transition whitespace-nowrap ${
            activeTab === 'gold_egp'
              ? 'bg-[#C9A24B] text-[#050506]'
              : 'text-[#B0B5BF] hover:text-white'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>الذهب ⇄ الجنيه المصري</span>
        </button>

        <button
          onClick={() => setActiveTab('matrix')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black transition whitespace-nowrap ${
            activeTab === 'matrix'
              ? 'bg-[#C9A24B] text-[#050506]'
              : 'text-[#B0B5BF] hover:text-white'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          <span>مقارنة العملات</span>
        </button>
      </div>

      {/* TAB 1: Currency Converter (170+ Currencies) */}
      {activeTab === 'currencies' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            
            {/* Amount Input */}
            <div className="md:col-span-4">
              <label className="block text-[#B0B5BF] mb-1.5 text-xs font-extrabold">
                المبلغ المراد تحويله
              </label>
              <DecimalInput
                min={0}
                value={convAmount}
                onValueChange={(_, num) => setConvAmount(Math.max(0, num))}
                className="w-full px-4 py-3 rounded-2xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-lg focus:outline-none focus:border-[#C9A24B]"
              />
            </div>

            {/* From Currency */}
            <div className="md:col-span-3 space-y-1.5">
              <label className="block text-[#B0B5BF] text-xs font-extrabold">من عملة</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8A8F99] absolute right-3 top-2.5" />
                <input
                  type="text"
                  value={fromSearch}
                  onChange={(e) => setFromSearch(e.target.value)}
                  placeholder="بحث سريع..."
                  className="w-full pr-8 pl-3 py-1.5 text-[11px] rounded-xl bg-[#0B0B0F] border border-white/10 text-white placeholder-[#8A8F99] font-bold"
                />
              </div>
              <select
                value={fromCurr}
                onChange={(e) => setFromCurr(e.target.value)}
                className="w-full px-3 py-3 rounded-2xl border border-white/10 bg-[#0B0B0F] text-white font-bold text-xs"
              >
                {filteredFromCurrencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.nameAr} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Swap Button */}
            <div className="md:col-span-1 flex items-center justify-center pb-1">
              <button
                onClick={handleSwapCurrencies}
                className="p-3.5 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] transition font-black shadow-md cursor-pointer"
                title="عكس العملات"
              >
                <ArrowRightLeft className="w-4 h-4" />
              </button>
            </div>

            {/* To Currency */}
            <div className="md:col-span-4 space-y-1.5">
              <label className="block text-[#B0B5BF] text-xs font-extrabold">إلى عملة</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8A8F99] absolute right-3 top-2.5" />
                <input
                  type="text"
                  value={toSearch}
                  onChange={(e) => setToSearch(e.target.value)}
                  placeholder="بحث سريع..."
                  className="w-full pr-8 pl-3 py-1.5 text-[11px] rounded-xl bg-[#0B0B0F] border border-white/10 text-white placeholder-[#8A8F99] font-bold"
                />
              </div>
              <select
                value={toCurr}
                onChange={(e) => setToCurr(e.target.value)}
                className="w-full px-3 py-3 rounded-2xl border border-white/10 bg-[#0B0B0F] text-white font-bold text-xs"
              >
                {filteredToCurrencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.nameAr} ({c.code})
                  </option>
                ))}
              </select>
            </div>

          </div>

          {/* Result Card */}
          <div className="p-6 rounded-3xl bg-[#111115] border border-[#C9A24B]/35 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1 text-center sm:text-right">
              <span className="text-xs font-bold text-[#8A8F99]">
                قيمة التحويل المباشرة:
              </span>
              <div className="text-xl sm:text-2xl font-semibold gp-num font-mono text-white dir-ltr">
                {(convAmount || 0).toLocaleString('en-US')} {fromCurr} = {(convertedCurrencyValue || 0).toLocaleString('en-US', { maximumFractionDigits: 4 })} {toCurr}
              </div>
              <p className="text-[11px] text-[#8A8F99]">
                سعر الصرف المباشر: 1 {fromCurr} = {(toRate / (fromRate || 1)).toFixed(4)} {toCurr}
              </p>
            </div>

            <button
              onClick={() => handleCopyResult(`${convAmount} ${fromCurr} = ${convertedCurrencyValue.toFixed(2)} ${toCurr}`)}
              className="px-4 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/15 text-white font-bold text-xs flex items-center gap-2 hover:border-[#C9A24B]/60 transition shrink-0 cursor-pointer"
            >
              {copiedSuccess ? <CheckCircle2 className="w-4 h-4 text-white" /> : <Copy className="w-4 h-4 text-[#D4D7DE]" />}
              <span>{copiedSuccess ? 'تم نسخ النتيجة' : 'نسخ النتيجة'}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: Gold ⇄ Currency */}
      {activeTab === 'gold_currency' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-bold">
            <div>
              <label className="block text-[#B0B5BF] mb-1.5">الوزن (جرام)</label>
              <DecimalInput
                min={0}
                value={goldWeightGrams}
                onValueChange={(_, num) => setGoldWeightGrams(Math.max(0, num))}
                className="w-full px-3.5 py-3 rounded-2xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-sm"
              />
            </div>

            <div>
              <label className="block text-[#B0B5BF] mb-1.5">العيار المطلوب</label>
              <select
                value={goldKaratChoice}
                onChange={(e) => setGoldKaratChoice(e.target.value as any)}
                className="w-full px-3.5 py-3 rounded-2xl border border-white/10 bg-[#0B0B0F] text-white font-bold text-sm"
              >
                <option value="24K">عيار 24 ({(liveKarat24 || 0).toLocaleString('en-US')} ج.م)</option>
                <option value="21K">عيار 21 ({(liveKarat21 || 0).toLocaleString('en-US')} ج.م)</option>
                <option value="18K">عيار 18 ({(liveKarat18 || 0).toLocaleString('en-US')} ج.م)</option>
              </select>
            </div>

            <div>
              <label className="block text-[#B0B5BF] mb-1.5">العملة المستهدفة</label>
              <select
                value={targetGoldCurr}
                onChange={(e) => setTargetGoldCurr(e.target.value)}
                className="w-full px-3.5 py-3 rounded-2xl border border-white/10 bg-[#0B0B0F] text-white font-bold text-sm"
              >
                {ALL_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.nameAr} ({c.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-between">
            <div>
              <span className="block font-black text-sm text-white">
                القيمة المباشرة لـ ({goldWeightGrams} جرام ذهب {goldKaratChoice}):
              </span>
              <span className="text-[11px] text-[#8A8F99]">بناءً على أسعار البورصة والصرف الحية</span>
            </div>
            <span className="gp-num font-mono text-xl font-semibold text-white">
              {(totalGoldInTargetCurr || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} {targetGoldCurr}
            </span>
          </div>
        </div>
      )}

      {/* TAB 3: Silver ⇄ Currency */}
      {activeTab === 'silver_currency' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-bold">
            <div>
              <label className="block text-[#B0B5BF] mb-1.5">وزن الفضة (جرام عيار 999)</label>
              <DecimalInput
                min={0}
                value={silverWeightGrams}
                onValueChange={(_, num) => setSilverWeightGrams(Math.max(0, num))}
                className="w-full px-3.5 py-3 rounded-2xl border border-white/10 bg-[#0B0B0F] text-white gp-num font-mono font-medium text-sm"
              />
            </div>

            <div>
              <label className="block text-[#B0B5BF] mb-1.5">العملة المستهدفة</label>
              <select
                value={targetSilverCurr}
                onChange={(e) => setTargetSilverCurr(e.target.value)}
                className="w-full px-3.5 py-3 rounded-2xl border border-white/10 bg-[#0B0B0F] text-white font-bold text-sm"
              >
                {ALL_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.nameAr} ({c.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-between">
            <div>
              <span className="block font-black text-sm text-white">
                القيمة المباشرة لـ ({silverWeightGrams} جرام فضة 999):
              </span>
              <span className="text-[11px] text-[#8A8F99]">سعر جرام الفضة الخام: {liveSilver999} ج.م</span>
            </div>
            <span className="gp-num font-mono text-xl font-semibold text-white">
              {(totalSilverInTargetCurr || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} {targetSilverCurr}
            </span>
          </div>
        </div>
      )}

      {/* TAB 4: Gold ⇄ EGP Breakdown */}
      {activeTab === 'gold_egp' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-[#111115] border border-white/10 space-y-1">
            <span className="text-xs font-bold text-[#8A8F99]">جرام ذهب عيار 24</span>
            <div className="text-xl font-semibold gp-num font-mono text-white">{(liveKarat24 || 0).toLocaleString('en-US')} ج.م</div>
            <p className="text-[10px] text-[#8A8F99]">سعر الشراء الخام بالصاغة</p>
          </div>

          <div className="p-5 rounded-2xl bg-[#111115] border border-white/10 space-y-1">
            <span className="text-xs font-bold text-[#8A8F99]">جرام ذهب عيار 21</span>
            <div className="text-xl font-semibold gp-num font-mono text-white">{(liveKarat21 || 0).toLocaleString('en-US')} ج.م</div>
            <p className="text-[10px] text-[#8A8F99]">الأنسب للجنيهات والمشغولات</p>
          </div>

          <div className="p-5 rounded-2xl bg-[#111115] border border-white/10 space-y-1">
            <span className="text-xs font-bold text-[#8A8F99]">الجنيه الذهب (8 جم 21)</span>
            <div className="text-xl font-semibold gp-num font-mono text-white">{((liveKarat21 || 0) * 8).toLocaleString('en-US')} ج.م</div>
            <p className="text-[10px] text-[#8A8F99]">بدون مصنعية وتغليف</p>
          </div>
        </div>
      )}

      {/* TAB 5: Currency Comparison Matrix */}
      {activeTab === 'matrix' && (
        <div className="space-y-3">
          <h4 className="text-xs font-black text-white">
            مصفوفة مقارنة أسعار الصرف الرئيسية أمام 1000 دولار ($)
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { code: 'EGP', flag: '🇪🇬', name: 'جنيه مصري' },
              { code: 'SAR', flag: '🇸🇦', name: 'ريال سعودي' },
              { code: 'AED', flag: '🇦🇪', name: 'درهم إماراتي' },
              { code: 'EUR', flag: '🇪🇺', name: 'يورو' },
              { code: 'GBP', flag: '🇬🇧', name: 'جنيه إسترليني' },
              { code: 'KWD', flag: '🇰🇼', name: 'دينار كويتي' },
              { code: 'TRY', flag: '🇹🇷', name: 'ليرة تركية' },
              { code: 'QAR', flag: '🇶🇦', name: 'ريال قطري' },
            ].map((item) => {
              const rate = resolveRateToUsd(item.code);
              const val = 1000 * rate;
              return (
                <div key={item.code} className="p-3.5 rounded-2xl bg-[#111115] border border-white/10 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#D4D7DE]">
                    <span>{item.flag}</span>
                    <span>{item.name}</span>
                  </div>
                  <div className="text-base font-semibold gp-num font-mono text-white">
                    {(val || 0).toLocaleString('en-US', { maximumFractionDigits: 1 })} {item.code}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );
};
