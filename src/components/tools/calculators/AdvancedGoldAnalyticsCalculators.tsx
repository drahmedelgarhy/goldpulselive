import React, { useEffect, useMemo, useState } from 'react';
import { DecimalInput } from '../../common/DecimalInput';
import {
  Coins,
  Scale,
  TrendingUp,
  PiggyBank,
  Flame,
  Plus,
  Trash2,
  RefreshCw,
  Info,
  AlertCircle,
} from 'lucide-react';
import { fetchMarketHistory, MarketHistoryResponse } from '../../../services/marketHistoryService';

export type AdvancedGoldCalculatorType =
  | 'gold-sovereign'
  | 'gold-investment-avg'
  | 'karat-comparison'
  | 'gold-silver-ratio'
  | 'savings-goal'
  | 'inflation-rate';

export interface AdvancedGoldAnalyticsCalculatorsProps {
  type: AdvancedGoldCalculatorType;
  liveKarat24: number;
  liveKarat21: number;
  liveGoldSpotUsd: number;
  liveSilverSpotUsd: number;
}

const KARAT_SPECS = [
  { karat: '24K', labelAr: 'عيار 24 (نقاء 99.9%)', fraction: 24 / 24 },
  { karat: '22K', labelAr: 'عيار 22 (91.67%)', fraction: 22 / 24 },
  { karat: '21K', labelAr: 'عيار 21 (87.5%)', fraction: 21 / 24 },
  { karat: '18K', labelAr: 'عيار 18 (75.0%)', fraction: 18 / 24 },
  { karat: '14K', labelAr: 'عيار 14 (58.33%)', fraction: 14 / 24 },
  { karat: '12K', labelAr: 'عيار 12 (50.0%)', fraction: 12 / 24 },
  { karat: '9K', labelAr: 'عيار 9 (37.5%)', fraction: 9 / 24 },
];

export const AdvancedGoldAnalyticsCalculators: React.FC<AdvancedGoldAnalyticsCalculatorsProps> = ({
  type,
  liveKarat24,
  liveKarat21,
  liveGoldSpotUsd,
  liveSilverSpotUsd,
}) => {
  // 1. Gold Sovereign Pound state
  const [coinVariant, setCoinVariant] = useState<'full' | 'half' | 'quarter'>('full');
  const [coinCount, setCoinCount] = useState<number>(2);
  const [coinMakingPerCoin, setCoinMakingPerCoin] = useState<number>(450);
  const [coinResaleDiscountPct, setCoinResaleDiscountPct] = useState<number>(1.5);

  // 2. DCA / Investment Average Cost state
  const [tranches, setTranches] = useState<Array<{ id: string; grams: number; buyPricePerGram: number; label: string }>>([
    { id: 't1', grams: 10, buyPricePerGram: Math.max(100, Math.round((liveKarat21 || 3800) * 0.92)), label: 'دفعة أولى' },
    { id: 't2', grams: 15, buyPricePerGram: Math.max(100, Math.round((liveKarat21 || 3800) * 0.97)), label: 'دفعة ثانية' },
  ]);
  const [historyData, setHistoryData] = useState<MarketHistoryResponse | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  // 3. Karat Comparison state
  const [sourceWeightGrams, setSourceWeightGrams] = useState<number>(20);
  const [sourceKarat, setSourceKarat] = useState<string>('21K');

  // 4. Gold / Silver Ratio state
  const [swapGoldOunces, setSwapGoldOunces] = useState<number>(1);
  const [silverHistoryData, setSilverHistoryData] = useState<MarketHistoryResponse | null>(null);

  // 5. Savings Goal state
  const [targetBudgetEgp, setTargetBudgetEgp] = useState<number>(250000);
  const [monthlySavingEgp, setMonthlySavingEgp] = useState<number>(15000);
  const [savingsKarat, setSavingsKarat] = useState<'21K' | '24K'>('21K');

  // 6. Inflation Protection state
  const [initialCashEgp, setInitialCashEgp] = useState<number>(200000);
  const [annualInflationPct, setAnnualInflationPct] = useState<number>(18);
  const [horizonYears, setHorizonYears] = useState<number>(3);
  const [assumedGoldCagrPct, setAssumedGoldCagrPct] = useState<number>(12);

  // Genuine Historical Series loader ONLY for DCA & Gold/Silver Ratio tabs
  useEffect(() => {
    if (type !== 'gold-investment-avg' && type !== 'gold-silver-ratio') return;
    let active = true;
    const loadGenuineSeries = async () => {
      setHistoryLoading(true);
      try {
        const goldRes = await fetchMarketHistory({ symbol: 'XAU/USD', range: '1Y', currency: 'USD' });
        if (active) setHistoryData(goldRes);
        if (type === 'gold-silver-ratio') {
          const silverRes = await fetchMarketHistory({ symbol: 'XAG/USD', range: '1Y', currency: 'USD' });
          if (active) setSilverHistoryData(silverRes);
        }
      } catch {
        // Keep null -> UI transparently reports unavailable without fabricating numbers
      } finally {
        if (active) setHistoryLoading(false);
      }
    };
    void loadGenuineSeries();
    return () => {
      active = false;
    };
  }, [type]);

  // Helper calculations
  const sovereignMetrics = useMemo(() => {
    const gramsPerCoin = coinVariant === 'full' ? 8 : coinVariant === 'half' ? 4 : 2;
    const baseCoinPrice = liveKarat21 * gramsPerCoin;
    const totalRaw = baseCoinPrice * coinCount;
    const totalMaking = coinMakingPerCoin * coinCount;
    const totalBuyCost = totalRaw + totalMaking;
    const resaleValue = totalRaw * (1 - Math.max(0, coinResaleDiscountPct) / 100);
    const totalGrams21 = gramsPerCoin * coinCount;
    const pure24Grams = totalGrams21 * (21 / 24);
    const breakEven21PerGram = totalGrams21 > 0 ? totalBuyCost / totalGrams21 : 0;
    return { gramsPerCoin, baseCoinPrice, totalRaw, totalMaking, totalBuyCost, resaleValue, totalGrams21, pure24Grams, breakEven21PerGram };
  }, [coinVariant, coinCount, coinMakingPerCoin, coinResaleDiscountPct, liveKarat21]);

  const dcaMetrics = useMemo(() => {
    let totalGrams = 0;
    let totalInvested = 0;
    for (const t of tranches) {
      const g = Math.max(0, Number(t.grams) || 0);
      const p = Math.max(0, Number(t.buyPricePerGram) || 0);
      totalGrams += g;
      totalInvested += g * p;
    }
    const weightedAvgCost = totalGrams > 0 ? totalInvested / totalGrams : 0;
    const currentMarketValue = totalGrams * liveKarat21;
    const unrealizedPnl = currentMarketValue - totalInvested;
    const returnPct = totalInvested > 0 ? (unrealizedPnl / totalInvested) * 100 : 0;
    return { totalGrams, totalInvested, weightedAvgCost, currentMarketValue, unrealizedPnl, returnPct };
  }, [tranches, liveKarat21]);

  const ratioHistoryStats = useMemo(() => {
    if (!historyData?.success || !silverHistoryData?.success) return null;
    if (!historyData.points.length || !silverHistoryData.points.length) return null;
    const silverByDate = new Map<string, number>();
    for (const p of silverHistoryData.points) {
      if (p.close > 0) silverByDate.set(p.isoDate.slice(0, 10), p.close);
    }
    const ratios: number[] = [];
    for (const g of historyData.points) {
      const sClose = silverByDate.get(g.isoDate.slice(0, 10));
      if (sClose && sClose > 0 && g.close > 0) {
        ratios.push(g.close / sClose);
      }
    }
    if (ratios.length === 0) return null;
    return {
      min: Math.min(...ratios),
      max: Math.max(...ratios),
      avg: ratios.reduce((a, b) => a + b, 0) / ratios.length,
      samples: ratios.length,
    };
  }, [historyData, silverHistoryData]);

  // ---------------------------------------------------------------------------
  // RENDERERS BY CALCULATOR TYPE
  // ---------------------------------------------------------------------------
  if (type === 'gold-sovereign') {
    return (
      <div className="space-y-5 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[#B0B5BF] font-bold mb-1">فئة العملة (عيار 21)</label>
            <select
              value={coinVariant}
              onChange={(e) => setCoinVariant(e.target.value as any)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/10 text-white font-bold focus:outline-none focus:border-[#C9A24B]"
            >
              <option value="full">جنيه ذهب كامل (8 جم)</option>
              <option value="half">نصف جنيه ذهب (4 جم)</option>
              <option value="quarter">ربع جنيه ذهب (2 جم)</option>
            </select>
          </div>
          <div>
            <label className="block text-[#B0B5BF] font-bold mb-1">عدد العملات</label>
            <DecimalInput
              min={1}
              allowDecimal={false}
              value={coinCount}
              onValueChange={(_, num) => setCoinCount(Math.max(1, Math.round(num) || 1))}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/10 text-white gp-num font-medium focus:outline-none focus:border-[#C9A24B]"
            />
          </div>
          <div>
            <label className="block text-[#B0B5BF] font-bold mb-1">مصنعية القطعة (ج.م)</label>
            <DecimalInput
              min={0}
              value={coinMakingPerCoin}
              onValueChange={(_, num) => setCoinMakingPerCoin(Math.max(0, num))}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/10 text-white gp-num font-medium focus:outline-none focus:border-[#C9A24B]"
            />
          </div>
          <div>
            <label className="block text-[#B0B5BF] font-bold mb-1">خصم إعادة البيع (%)</label>
            <DecimalInput
              min={0}
              value={coinResaleDiscountPct}
              onValueChange={(_, num) => setCoinResaleDiscountPct(Math.max(0, num))}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/10 text-white gp-num font-medium focus:outline-none focus:border-[#C9A24B]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10">
            <div className="text-[11px] text-[#8A8F99]">قيمة الخام بدون مصنعية</div>
            <div className="text-lg font-black text-white mt-1">
              {sovereignMetrics.totalRaw.toLocaleString('en-US', { maximumFractionDigits: 0 })} ج.م
            </div>
            <div className="text-[10px] text-[#8A8F99] mt-0.5">{sovereignMetrics.totalGrams21} جم عيار 21 ({sovereignMetrics.pure24Grams.toFixed(2)} جم صافي 24K)</div>
          </div>
          <div className="p-4 rounded-2xl bg-[#111115] border border-[#C9A24B]/35">
            <div className="text-[11px] text-[#D4D7DE]">إجمالي تكلفة الشراء بالمصنعية</div>
            <div className="text-lg font-black text-white mt-1">
              {sovereignMetrics.totalBuyCost.toLocaleString('en-US', { maximumFractionDigits: 0 })} ج.م
            </div>
            <div className="text-[10px] text-[#8A8F99] mt-0.5">شامل مصنعية {sovereignMetrics.totalMaking.toLocaleString('en-US')} ج.م</div>
          </div>
          <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10">
            <div className="text-[11px] text-[#8A8F99]">صافي قيمة البيع التقديرية الآن</div>
            <div className="text-lg font-black text-white mt-1">
              {sovereignMetrics.resaleValue.toLocaleString('en-US', { maximumFractionDigits: 0 })} ج.م
            </div>
            <div className="text-[10px] text-[#8A8F99] mt-0.5">بعد خصم سبريد السوق ({coinResaleDiscountPct}%)</div>
          </div>
          <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10">
            <div className="text-[11px] text-[#8A8F99]">سعر التعادل لجرام 21</div>
            <div className="text-lg font-black text-[#D4D7DE] mt-1">
              {sovereignMetrics.breakEven21PerGram.toLocaleString('en-US', { maximumFractionDigits: 1 })} ج.م
            </div>
            <div className="text-[10px] text-[#8A8F99] mt-0.5">السعر الحي الآن: {liveKarat21.toLocaleString('en-US')} ج.م/جم</div>
          </div>
        </div>
      </div>
    );
  }

  if (type === 'gold-investment-avg') {
    const spot1YChange =
      historyData?.success && historyData.points.length >= 2
        ? ((historyData.points[historyData.points.length - 1].close - historyData.points[0].close) /
            historyData.points[0].close) *
          100
        : null;

    return (
      <div className="space-y-5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[#B0B5BF] font-bold">
            <TrendingUp className="w-4 h-4 text-[#D4D7DE]" />
            <span>سعر جرام 21 المرجعي الحي: <strong className="text-white gp-num">{liveKarat21.toLocaleString('en-US')} ج.م</strong></span>
          </div>
          <button
            type="button"
            onClick={() =>
              setTranches((prev) => [
                ...prev,
                {
                  id: `t-${Date.now()}`,
                  grams: 5,
                  buyPricePerGram: Math.round(liveKarat21 || 3800),
                  label: `دفعة ${prev.length + 1}`,
                },
              ])
            }
            className="px-3 py-1.5 rounded-xl bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] hover:text-white font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة دفعة شراء</span>
          </button>
        </div>

        <div className="space-y-2">
          {tranches.map((t, idx) => (
            <div key={t.id} className="grid grid-cols-12 gap-2 items-center bg-[#0B0B0F] p-3 rounded-2xl border border-white/10">
              <div className="col-span-4 sm:col-span-4">
                <input
                  type="text"
                  value={t.label}
                  onChange={(e) =>
                    setTranches((prev) => prev.map((x) => (x.id === t.id ? { ...x, label: e.target.value } : x)))
                  }
                  className="w-full px-2.5 py-2 rounded-lg bg-[#050506] border border-white/10 text-white font-bold focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <div className="col-span-3 sm:col-span-3">
                <DecimalInput
                  min={0}
                  value={t.grams}
                  onValueChange={(_, num) =>
                    setTranches((prev) =>
                      prev.map((x) => (x.id === t.id ? { ...x, grams: Math.max(0, num) } : x))
                    )
                  }
                  placeholder="الوزن (جم)"
                  className="w-full px-2.5 py-2 rounded-lg bg-[#050506] border border-white/10 text-white gp-num font-medium focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <div className="col-span-4 sm:col-span-4">
                <DecimalInput
                  min={0}
                  value={t.buyPricePerGram}
                  onValueChange={(_, num) =>
                    setTranches((prev) =>
                      prev.map((x) =>
                        x.id === t.id ? { ...x, buyPricePerGram: Math.max(0, num) } : x
                      )
                    )
                  }
                  placeholder="سعر الجرام"
                  className="w-full px-2.5 py-2 rounded-lg bg-[#050506] border border-white/10 text-white gp-num font-medium focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <div className="col-span-1 flex justify-end">
                {tranches.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setTranches((prev) => prev.filter((x) => x.id !== t.id))}
                    className="p-2 text-[#8A8F99] hover:text-white hover:bg-[#17171D] rounded-lg cursor-pointer"
                    title={`حذف الدفعة ${idx + 1}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10">
            <div className="text-[11px] text-[#8A8F99]">متوسط سعر الشراء المرجح</div>
            <div className="text-lg font-black text-white mt-1">
              {dcaMetrics.weightedAvgCost.toLocaleString('en-US', { maximumFractionDigits: 1 })} ج.م/جم
            </div>
            <div className="text-[10px] text-[#8A8F99] mt-0.5">إجمالي الوزن: {dcaMetrics.totalGrams.toFixed(2)} جم</div>
          </div>
          <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10">
            <div className="text-[11px] text-[#8A8F99]">إجمالي التكلفة المستثمرة</div>
            <div className="text-lg font-black text-white mt-1">
              {dcaMetrics.totalInvested.toLocaleString('en-US', { maximumFractionDigits: 0 })} ج.م
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10">
            <div className="text-[11px] text-[#8A8F99]">التقييم السوقي الحي</div>
            <div className="text-lg font-black text-[#D4D7DE] mt-1">
              {dcaMetrics.currentMarketValue.toLocaleString('en-US', { maximumFractionDigits: 0 })} ج.م
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-[#C9A24B]/35">
            <div className="text-[11px] text-[#8A8F99]">صافي الربح / العائد</div>
            <div className={`text-lg font-black mt-1 ${dcaMetrics.unrealizedPnl >= 0 ? 'text-white' : 'text-[#B0B5BF]'}`}>
              {dcaMetrics.unrealizedPnl >= 0 ? '+' : ''}
              {dcaMetrics.unrealizedPnl.toLocaleString('en-US', { maximumFractionDigits: 0 })} ج.م ({dcaMetrics.returnPct.toFixed(2)}%)
            </div>
          </div>
        </div>

        {/* Genuine 1Y XAU/USD Benchmark */}
        <div className="p-3.5 rounded-2xl bg-[#0B0B0F] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 text-[#B0B5BF]">
            <Info className="w-4 h-4 text-[#D4D7DE] shrink-0" />
            {historyLoading ? (
              <span>جاري تحميل الأداء التاريخي الحقيقي لـ XAU/USD من السيرفر...</span>
            ) : spot1YChange !== null ? (
              <span>
                الأداء التاريخي الحقيقي للأونصة (XAU/USD - 1Y):{' '}
                <strong className={spot1YChange >= 0 ? 'text-white' : 'text-[#B0B5BF]'}>
                  {spot1YChange >= 0 ? '+' : ''}
                  {spot1YChange.toFixed(2)}%
                </strong>{' '}
                ({historyData?.cached ? 'مخزن مؤقتاً من بيانات سوق فعلية' : 'بيانات سوق حقيقية'})
              </span>
            ) : (
              <span>المرجع التاريخي لـ XAU/USD غير متاح حالياً (لا يتم عرض بيانات مصطنعة بديلة).</span>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (type === 'karat-comparison') {
    const selectedSpec = KARAT_SPECS.find((s) => s.karat === sourceKarat) || KARAT_SPECS[2];
    const pureGoldGrams = sourceWeightGrams * selectedSpec.fraction;
    const rawValueEgp = pureGoldGrams * liveKarat24;

    return (
      <div className="space-y-5 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[#B0B5BF] font-bold mb-1">الوزن بالجرام</label>
            <DecimalInput
              min={0}
              value={sourceWeightGrams}
              onValueChange={(_, num) => setSourceWeightGrams(Math.max(0.1, num || 0.1))}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/10 text-white gp-num font-medium focus:outline-none focus:border-[#C9A24B]"
            />
          </div>
          <div>
            <label className="block text-[#B0B5BF] font-bold mb-1">العيار المصدر</label>
            <select
              value={sourceKarat}
              onChange={(e) => setSourceKarat(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/10 text-white font-bold focus:outline-none focus:border-[#C9A24B]"
            >
              {KARAT_SPECS.map((s) => (
                <option key={s.karat} value={s.karat}>
                  {s.labelAr}
                </option>
              ))}
            </select>
          </div>
          <div className="p-3.5 rounded-xl bg-[#111115] border border-[#C9A24B]/35 flex flex-col justify-center">
            <span className="text-[11px] text-[#D4D7DE]">الذهب الخالص الفعلي ({pureGoldGrams.toFixed(3)} جم)</span>
            <span className="text-base font-black text-white">
              {rawValueEgp.toLocaleString('en-US', { maximumFractionDigits: 0 })} ج.م
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {KARAT_SPECS.map((spec) => {
            const eqWeight = pureGoldGrams / spec.fraction;
            const gramPrice = liveKarat24 * spec.fraction;
            return (
              <div
                key={spec.karat}
                className={`p-3 rounded-2xl border ${
                  spec.karat === sourceKarat ? 'bg-[#111115] border-[#C9A24B]/50' : 'bg-[#0B0B0F] border-white/10'
                }`}
              >
                <div className="text-[11px] font-black text-[#D4D7DE]">{spec.karat}</div>
                <div className="text-sm font-black text-white mt-1">{eqWeight.toFixed(2)} جم</div>
                <div className="text-[10px] text-[#8A8F99] mt-0.5">{gramPrice.toLocaleString('en-US', { maximumFractionDigits: 0 })} ج.م/جم</div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (type === 'gold-silver-ratio') {
    const liveRatio = liveSilverSpotUsd > 0 ? liveGoldSpotUsd / liveSilverSpotUsd : 0;
    const equivalentSilverOz = swapGoldOunces * liveRatio;

    return (
      <div className="space-y-5 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[#B0B5BF] font-bold mb-1">عدد أونصات الذهب (XAU)</label>
            <DecimalInput
              min={0}
              value={swapGoldOunces}
              onValueChange={(_, num) => setSwapGoldOunces(Math.max(0.1, num || 0.1))}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/10 text-white gp-num font-medium focus:outline-none focus:border-[#C9A24B]"
            />
          </div>
          <div className="p-4 rounded-2xl bg-[#111115] border border-[#C9A24B]/35">
            <div className="text-[11px] text-[#D4D7DE]">نسبة الذهب إلى الفضة الحية</div>
            <div className="text-xl font-black text-white mt-1">{liveRatio > 0 ? `${liveRatio.toFixed(2)} : 1` : 'غير متاح'}</div>
            <div className="text-[10px] text-[#8A8F99] mt-0.5">
              XAU \${liveGoldSpotUsd.toFixed(2)} / XAG \${liveSilverSpotUsd.toFixed(2)}
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10">
            <div className="text-[11px] text-[#8A8F99]">المكافئ بالفضة (أونصة)</div>
            <div className="text-xl font-black text-[#D4D7DE] mt-1">{equivalentSilverOz.toFixed(2)} oz XAG</div>
            <div className="text-[10px] text-[#8A8F99] mt-0.5">
              القيمة: \${(swapGoldOunces * liveGoldSpotUsd).toLocaleString('en-US', { maximumFractionDigits: 0 })}
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
            <span className="font-black text-white flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-[#D4D7DE]" />
              نطاق النسبة الفعلي آخر سنة (1Y Genuine History)
            </span>
            {historyLoading && <RefreshCw className="w-4 h-4 text-[#D4D7DE] animate-spin" />}
          </div>
          {ratioHistoryStats ? (
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-2.5 rounded-xl bg-[#050506] border border-white/10">
                <div className="text-[10px] text-[#8A8F99]">الأدنى (1Y Min)</div>
                <div className="font-black text-white text-sm">{ratioHistoryStats.min.toFixed(2)}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#050506] border border-white/10">
                <div className="text-[10px] text-[#8A8F99]">المتوسط الفعلي ({ratioHistoryStats.samples} يوم)</div>
                <div className="font-black text-[#D4D7DE] text-sm">{ratioHistoryStats.avg.toFixed(2)}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#050506] border border-white/10">
                <div className="text-[10px] text-[#8A8F99]">الأعلى (1Y Max)</div>
                <div className="font-black text-[#B0B5BF] text-sm">{ratioHistoryStats.max.toFixed(2)}</div>
              </div>
            </div>
          ) : (
            <div className="text-[11px] text-[#8A8F99] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#D4D7DE] shrink-0" />
              <span>النطاق التاريخي غير متوفر لحظياً (النسبة الحية أعلاه محسوبة من الأسعار الفورية فقط).</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (type === 'savings-goal') {
    const unitPrice = savingsKarat === '24K' ? liveKarat24 : liveKarat21;
    const monthsRequired = monthlySavingEgp > 0 ? Math.ceil(targetBudgetEgp / monthlySavingEgp) : 0;
    const estGramsPerMonth = unitPrice > 0 ? monthlySavingEgp / unitPrice : 0;
    const estTotalGramsAtSpot = unitPrice > 0 ? targetBudgetEgp / unitPrice : 0;

    return (
      <div className="space-y-5 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[#B0B5BF] font-bold mb-1">ميزانية الادخار المستهدفة (ج.م)</label>
            <DecimalInput
              min={0}
              value={targetBudgetEgp}
              onValueChange={(_, num) => setTargetBudgetEgp(Math.max(0, num))}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/10 text-white gp-num font-medium focus:outline-none focus:border-[#C9A24B]"
            />
          </div>
          <div>
            <label className="block text-[#B0B5BF] font-bold mb-1">الادخار الشهري المنتظم (ج.م)</label>
            <DecimalInput
              min={0}
              value={monthlySavingEgp}
              onValueChange={(_, num) => setMonthlySavingEgp(Math.max(1, num || 1))}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/10 text-white gp-num font-medium focus:outline-none focus:border-[#C9A24B]"
            />
          </div>
          <div>
            <label className="block text-[#B0B5BF] font-bold mb-1">نوع الذهب المفضل</label>
            <select
              value={savingsKarat}
              onChange={(e) => setSavingsKarat(e.target.value as '21K' | '24K')}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/10 text-white font-bold focus:outline-none focus:border-[#C9A24B]"
            >
              <option value="21K">عيار 21 / جنيهات ({liveKarat21.toLocaleString('en-US')} ج.م/جم)</option>
              <option value="24K">عيار 24 / سبائك ({liveKarat24.toLocaleString('en-US')} ج.م/جم)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-[#111115] border border-[#C9A24B]/35">
            <div className="text-[11px] text-[#D4D7DE]">المدة التقديرية للهدف</div>
            <div className="text-xl font-black text-white mt-1">{monthsRequired} شهر</div>
            <div className="text-[10px] text-[#8A8F99] mt-0.5">({(monthsRequired / 12).toFixed(1)} سنة)</div>
          </div>
          <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10">
            <div className="text-[11px] text-[#8A8F99]">الوزن التراكمي بسعر اليوم</div>
            <div className="text-xl font-black text-white mt-1">{estTotalGramsAtSpot.toFixed(2)} جم ({savingsKarat})</div>
            <div className="text-[10px] text-[#8A8F99] mt-0.5">بمعدل {estGramsPerMonth.toFixed(2)} جم شهرياً</div>
          </div>
          <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10 flex items-center gap-2 text-[#B0B5BF]">
            <PiggyBank className="w-5 h-5 text-[#D4D7DE] shrink-0" />
            <span className="text-[11px]">الكميات الفعلية تتغير مع تحرك سعر الذهب الشهري عند الشراء الدوري (DCA).</span>
          </div>
        </div>
      </div>
    );
  }

  // 6. Inflation Rate vs Gold Sensitivity Model
  const realCashPurchasingPower = initialCashEgp / Math.pow(1 + annualInflationPct / 100, horizonYears);
  const purchasingPowerLossPct = initialCashEgp > 0 ? ((initialCashEgp - realCashPurchasingPower) / initialCashEgp) * 100 : 0;
  const initialGoldGrams21 = liveKarat21 > 0 ? initialCashEgp / liveKarat21 : 0;
  const scenarioNominalGoldValue = initialCashEgp * Math.pow(1 + assumedGoldCagrPct / 100, horizonYears);
  const scenarioRealGoldValue = scenarioNominalGoldValue / Math.pow(1 + annualInflationPct / 100, horizonYears);

  return (
    <div className="space-y-5 text-xs">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-[#B0B5BF] font-bold mb-1">رأس المال النقدي (ج.م)</label>
          <DecimalInput
            min={0}
            value={initialCashEgp}
            onValueChange={(_, num) => setInitialCashEgp(Math.max(1000, num || 1000))}
            className="w-full px-3 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/10 text-white gp-num font-medium focus:outline-none focus:border-[#C9A24B]"
          />
        </div>
        <div>
          <label className="block text-[#B0B5BF] font-bold mb-1">التضخم السنوي المفترض (%)</label>
          <DecimalInput
            min={0}
            max={100}
            value={annualInflationPct}
            onValueChange={(_, num) => setAnnualInflationPct(Math.max(0, num))}
            className="w-full px-3 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/10 text-white gp-num font-medium focus:outline-none focus:border-[#C9A24B]"
          />
        </div>
        <div>
          <label className="block text-[#B0B5BF] font-bold mb-1">المدة بالسنوات</label>
          <DecimalInput
            min={1}
            max={20}
            allowDecimal={false}
            value={horizonYears}
            onValueChange={(_, num) => setHorizonYears(Math.max(1, Math.min(20, Math.round(num) || 1)))}
            className="w-full px-3 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/10 text-white gp-num font-medium focus:outline-none focus:border-[#C9A24B]"
          />
        </div>
        <div>
          <label className="block text-[#B0B5BF] font-bold mb-1">سيناريو نمو الذهب السنوي (%)</label>
          <DecimalInput
            min={-30}
            max={100}
            allowNegative
            value={assumedGoldCagrPct}
            onValueChange={(_, num) => setAssumedGoldCagrPct(num)}
            className="w-full px-3 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/10 text-white gp-num font-medium focus:outline-none focus:border-[#C9A24B]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-[#111115] border border-white/15">
          <div className="text-[11px] text-[#D4D7DE] flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5" />
            القوة الشرائية الحقيقية للكاش
          </div>
          <div className="text-lg font-black text-white mt-1">
            {realCashPurchasingPower.toLocaleString('en-US', { maximumFractionDigits: 0 })} ج.م
          </div>
          <div className="text-[10px] text-[#B0B5BF] mt-0.5">تآكل حقيقي: -{purchasingPowerLossPct.toFixed(1)}%</div>
        </div>
        <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10">
          <div className="text-[11px] text-[#8A8F99]">ما يشتريه اليوم من ذهب 21K</div>
          <div className="text-lg font-black text-white mt-1">{initialGoldGrams21.toFixed(2)} جم</div>
          <div className="text-[10px] text-[#8A8F99] mt-0.5">بسعر اليوم: {liveKarat21.toLocaleString('en-US')} ج.م/جم</div>
        </div>
        <div className="p-4 rounded-2xl bg-[#111115] border border-[#C9A24B]/35">
          <div className="text-[11px] text-[#D4D7DE]">القيمة الحقيقية (سيناريو إرشادي)</div>
          <div className="text-lg font-black text-white mt-1">
            {scenarioRealGoldValue.toLocaleString('en-US', { maximumFractionDigits: 0 })} ج.م
          </div>
          <div className="text-[10px] text-[#8A8F99] mt-0.5">
            القيمة الاسمية: {scenarioNominalGoldValue.toLocaleString('en-US', { maximumFractionDigits: 0 })} ج.م (سيناريو افتراضي)
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdvancedGoldAnalyticsCalculators;
