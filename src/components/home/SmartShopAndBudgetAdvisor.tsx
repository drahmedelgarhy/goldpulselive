import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { useMarketData } from '../../providers/MarketDataProvider';
import { ALL_COUNTRIES, TROY_OUNCE_GRAMS, getCountryBySlug } from '../../data/countriesData';
import { CountryFlag } from '../common/CountryFlag';

export interface SmartShopAndBudgetAdvisorProps {
  selectedCountry: string;
}

const STANDARD_BAR_GRAMS = [100, 50, 31.1, 20, 10, 5, 2.5, 1];

function fmtMoney(val: number, decimals = 2): string {
  if (!Number.isFinite(val) || val < 0) return '—';
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export const SmartShopAndBudgetAdvisor: React.FC<SmartShopAndBudgetAdvisorProps> = ({
  selectedCountry,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const { assets, liveMarketAssets, egyptGoldPrices, getExchangeRate } = useMarketData();

  const [activeTab, setActiveTab] = useState<'checker' | 'optimizer'>('checker');
  const [checkerKarat, setCheckerKarat] = useState<24 | 22 | 21 | 18>(
    selectedCountry === 'egypt' ? 21 : 24
  );
  const [shopGrams, setShopGrams] = useState<string>('10');
  const [shopQuotedTotal, setShopQuotedTotal] = useState<string>('');
  const [budgetInput, setBudgetInput] = useState<string>('');
  const lastCheckerSeedRef = useRef<string>('');
  const lastBudgetCountryRef = useRef<string>('');

  const countryInfo = useMemo(
    () => getCountryBySlug(selectedCountry) || ALL_COUNTRIES[0],
    [selectedCountry]
  );

  useEffect(() => {
    setCheckerKarat(selectedCountry === 'egypt' ? 21 : 24);
  }, [selectedCountry]);

  const xauAsset = liveMarketAssets.find((a) => a.symbol === 'XAU/USD') || assets['XAU/USD'];
  const xauUsd = xauAsset?.price || 0;
  const gramUsd24 = xauUsd > 0 ? xauUsd / TROY_OUNCE_GRAMS : 0;
  const fxRate = getExchangeRate(countryInfo.currencyCode, countryInfo.defaultExchangeRate);
  const isEgypt = countryInfo.slug === 'egypt';
  const decimals = isEgypt ? 0 : (countryInfo.currencyDecimals ?? 2);
  const currSymbol = isAr ? countryInfo.symbolNative || countryInfo.currencyCode : countryInfo.currencyCode;

  const karatPrices = useMemo(() => {
    const base24Raw = gramUsd24 * fxRate;
    if (isEgypt) {
      const findEg = (k: string) =>
        egyptGoldPrices.find((p) => String(p.karat).includes(k))?.sellPrice || 0;
      const k24 = findEg('24') || base24Raw;
      return {
        24: k24,
        22: findEg('22') || k24 * (22 / 24),
        21: findEg('21') || k24 * (21 / 24),
        18: findEg('18') || k24 * (18 / 24),
      };
    }
    return {
      24: base24Raw,
      22: base24Raw * (22 / 24),
      21: base24Raw * (21 / 24),
      18: base24Raw * (18 / 24),
    };
  }, [isEgypt, egyptGoldPrices, gramUsd24, fxRate]);

  const liveKaratSell = karatPrices[checkerKarat];

  // Seed realistic default quote when switching country/karat or when live prices load
  useEffect(() => {
    if (liveKaratSell <= 0) return;
    const key = `${countryInfo.slug}_${checkerKarat}`;
    if (lastCheckerSeedRef.current !== key || !shopQuotedTotal) {
      lastCheckerSeedRef.current = key;
      const gramsVal = Math.max(0.5, Number.parseFloat(shopGrams) || 10);
      const sampleTotal = liveKaratSell * gramsVal * 1.045;
      setShopQuotedTotal(
        decimals === 0 ? String(Math.round(sampleTotal)) : sampleTotal.toFixed(decimals)
      );
    }
  }, [countryInfo.slug, checkerKarat, liveKaratSell, decimals]);

  // Seed budget input when country changes or live prices load
  useEffect(() => {
    const k24 = karatPrices[24];
    if (k24 <= 0) return;
    if (lastBudgetCountryRef.current !== countryInfo.slug || !budgetInput) {
      lastBudgetCountryRef.current = countryInfo.slug;
      if (isEgypt) {
        setBudgetInput('50000');
      } else {
        const approx25g = k24 * 25;
        const rounded =
          approx25g >= 1000
            ? Math.round(approx25g / 100) * 100
            : approx25g >= 100
              ? Math.round(approx25g / 10) * 10
              : Math.round(approx25g);
        setBudgetInput(String(Math.max(10, rounded)));
      }
    }
  }, [countryInfo.slug, isEgypt, karatPrices]);

  // Deal Checker Analytics
  const parsedShopGrams = Math.max(0.1, Number.parseFloat(shopGrams.replace(',', '.')) || 0);
  const parsedQuoted = Math.max(0, Number.parseFloat(shopQuotedTotal.replace(',', '.')) || 0);
  const rawGoldValue = liveKaratSell * parsedShopGrams;
  const totalFee = parsedQuoted - rawGoldValue;
  const feePerGram = parsedShopGrams > 0 ? totalFee / parsedShopGrams : 0;
  const feePct = rawGoldValue > 0 ? (totalFee / rawGoldValue) * 100 : 0;

  const dealVerdict = useMemo(() => {
    if (parsedQuoted <= 0 || rawGoldValue <= 0) {
      return {
        tone: 'neutral' as const,
        titleAr: 'أدخل الوزن والسعر المطلوب من الصائغ',
        titleEn: 'Enter weight & jeweler quoted total',
        subAr: 'سنقارن السعر فوراً بالسعر الفوري الحي في بلدك.',
        subEn: 'We compare instantly against live spot metal value.',
      };
    }
    if (feePct < -0.5) {
      return {
        tone: 'warn' as const,
        titleAr: 'أقل من سعر الذهب الخام! تحقق من العيار والميزان والدمغة',
        titleEn: 'Below raw gold value! Double-check karat, scale & hallmark',
        subAr: 'نادراً ما يبيع المحل أقل من قيمة الذهب الخام؛ تأكد قبل الدفع.',
        subEn: 'Verify purity stamp and digital scale weight carefully.',
      };
    }
    if (feePct <= 3.5) {
      return {
        tone: 'good' as const,
        titleAr: 'صفقة ممتازة جداً — مصنعية سبائك استثمارية',
        titleEn: 'Excellent Deal — Low Investment Bullion Premium',
        subAr: 'هامش المصنعية منخفض جداً ومثالي للادخار طويل الأجل.',
        subEn: 'Very tight markup ideal for wealth preservation.',
      };
    }
    if (feePct <= 7.0) {
      return {
        tone: 'good' as const,
        titleAr: 'سعر عادل وطبيعي لمصنعية السوق اليوم',
        titleEn: 'Fair Market Retail Quote Today',
        subAr: 'السعر ضمن النطاق الطبيعي للمشغولات أو السبائك المعتمدة.',
        subEn: 'Markup sits comfortably within standard market range.',
      };
    }
    if (feePct <= 11.0) {
      return {
        tone: 'warn' as const,
        titleAr: 'مصنعية متوسطة إلى مرتفعة — يمكنك التفاوض لخفضها',
        titleEn: 'Moderate-High Markup — Room to Negotiate',
        subAr: 'مقبولة فقط للمشغولات المستوردة أو التصاميم الخاصة، وحاول التفاوض.',
        subEn: 'Compare another jeweler unless paying for bespoke design.',
      };
    }
    return {
      tone: 'bad' as const,
      titleAr: 'مصنعية مرتفعة جداً مقارنة بمتوسط السوق!',
      titleEn: 'Overpriced Markup Compared to Live Market!',
      subAr: 'الزيادة كبيرة عن السعر الخام؛ يفضل فحص محل آخر أو اختيار سبيكة.',
      subEn: 'Substantially above spot value — consider alternatives or bullion.',
    };
  }, [parsedQuoted, rawGoldValue, feePct]);

  // Quick Budget Chips
  const quickBudgets = useMemo(() => {
    if (isEgypt) return [25000, 50000, 100000, 250000];
    const k24 = karatPrices[24];
    if (k24 <= 0) return [500, 1000, 2500, 5000];
    return [10, 25, 50, 100].map((g) => {
      const raw = k24 * g;
      if (raw >= 1000) return Math.round(raw / 100) * 100;
      if (raw >= 100) return Math.round(raw / 10) * 10;
      return Math.max(10, Math.round(raw));
    });
  }, [isEgypt, karatPrices]);

  // Budget Optimizer Breakdown (3 Options)
  const parsedBudget = Math.max(0, Number.parseFloat(budgetInput.replace(',', '.')) || 0);
  const optimizer = useMemo(() => {
    const k24 = karatPrices[24];
    const k21 = karatPrices[21];
    if (parsedBudget <= 0 || k24 <= 0 || k21 <= 0) return null;

    // 1. 24K Bullion Bars (~1.6% low bullion premium)
    const barEffectivePerGram = k24 * 1.016;
    let remainingBarBudget = parsedBudget;
    const barCounts: Array<{ grams: number; count: number }> = [];
    for (const barSize of STANDARD_BAR_GRAMS) {
      const unitCost = barSize * barEffectivePerGram;
      if (remainingBarBudget >= unitCost) {
        const count = Math.floor(remainingBarBudget / unitCost);
        barCounts.push({ grams: barSize, count });
        remainingBarBudget -= count * unitCost;
      }
    }
    const barsTotalGrams = barCounts.reduce((acc, b) => acc + b.grams * b.count, 0);

    // 2. 21K Gold Pound Coins (8g each, ~1.8% mint premium)
    const poundUnitCost = k21 * 8 * 1.018;
    const poundCount = Math.floor(parsedBudget / poundUnitCost);
    const poundLeftover = parsedBudget - poundCount * poundUnitCost;
    const poundPure24Grams = poundCount * 8 * (21 / 24);
    const poundProgressPct = Math.min(100, (parsedBudget / poundUnitCost) * 100);

    // 3. 21K Jewelry (~5.5% retail workmanship)
    const jewelryGramCost = k21 * 1.055;
    const jewelryGrams = parsedBudget / jewelryGramCost;
    const jewelryPure24Grams = jewelryGrams * (21 / 24);

    const extraPureGramsWithBars = Math.max(0, barsTotalGrams - jewelryPure24Grams);

    return {
      barCounts,
      barsTotalGrams,
      barsLeftover: remainingBarBudget,
      poundCount,
      poundLeftover,
      poundPure24Grams,
      poundProgressPct,
      jewelryGrams,
      jewelryPure24Grams,
      extraPureGramsWithBars,
    };
  }, [parsedBudget, karatPrices]);

  return (
    <section
      dir={isAr ? 'rtl' : 'ltr'}
      aria-label={isAr ? 'فاحص سعر الصائغ ومستشار الميزانية' : 'In-Shop Deal Checker & Budget Optimizer'}
      className="gpl-crystal-slab p-4 sm:p-6 space-y-4 min-w-0 max-w-full"
    >
      {/* Header + 2-Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#D5CFC2]/50 dark:border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-2xl gpl-gold3d-orb flex items-center justify-center shrink-0">
            {activeTab === 'checker' ? (
              <Scale className="w-4.5 h-4.5" />
            ) : (
              <ShoppingBag className="w-4.5 h-4.5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="text-sm sm:text-lg font-black text-[#141416] dark:text-[#FFFDF7] truncate">
                {activeTab === 'checker'
                  ? isAr
                    ? 'فاحص عرض التاجر داخل المحل'
                    : 'In-Shop Jeweler Deal Checker'
                  : isAr
                    ? 'مستشار الميزانية: ماذا تشتري بمبلغك الآن؟'
                    : 'Smart Budget Optimizer: What to Buy Now?'}
              </h2>
              <span className="gpl-crystal-pill inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold text-[#18181B] dark:text-[#F4F4F6]">
                <CountryFlag flag={countryInfo.flag} className="w-3.5 h-2.5" />
                <span>{isAr ? countryInfo.nameAr : countryInfo.nameEn}</span>
              </span>
            </div>
            <p className="text-[11px] font-semibold text-[#64605A] dark:text-[#C8BC9F] truncate">
              {activeTab === 'checker'
                ? isAr
                  ? 'أدخل الوزن وإجمالي المبلغ المطلوب من التاجر لنكشف لك قيمة المصنعية الحقيقية فوراً'
                  : 'Enter weight & jeweler quoted price to reveal true markup vs spot value'
                : isAr
                  ? 'قارن تلقائياً بين السبائك والجنيهات والمشغولات لتحصل على أكبر وزن ذهب صافي لميزانيتك'
                  : 'Compare 24K bullion bars vs coins vs jewelry to maximize pure gold grams'}
            </p>
          </div>
        </div>

        {/* Mode Switch Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('checker')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold transition cursor-pointer ${
              activeTab === 'checker'
                ? 'gpl-gold3d-btn'
                : 'gpl-crystal-pill text-[#2B2926] dark:text-[#DDD2BA]'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>{isAr ? 'فحص سعر الصائغ' : 'Deal Checker'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('optimizer')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold transition cursor-pointer ${
              activeTab === 'optimizer'
                ? 'gpl-gold3d-btn'
                : 'gpl-crystal-pill text-[#2B2926] dark:text-[#DDD2BA]'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            <span>{isAr ? 'معي مبلغ.. ماذا أشتري؟' : 'Budget Optimizer'}</span>
          </button>
        </div>
      </div>

      {/* TAB 1: IN-SHOP DEAL CHECKER */}
      {activeTab === 'checker' && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {([24, 22, 21, 18] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setCheckerKarat(k)}
                className={`px-3 py-1 rounded-full text-[11px] font-black transition cursor-pointer ${
                  checkerKarat === k
                    ? 'gpl-gold3d-pill'
                    : 'gpl-crystal-pill text-[#4A4742] dark:text-[#DDD2BA]'
                }`}
              >
                {isAr ? `عيار ${k}` : `${k}K`}
              </button>
            ))}
            <span className="text-[11px] font-bold text-[#6E6A62] ms-auto">
              {isAr ? 'سعر الجرام الخام الآن:' : 'Live Spot Gram:'}{' '}
              <strong dir="ltr" className="gp-num text-[#141416] dark:text-[#FFFDF7]">
                {fmtMoney(liveKaratSell, decimals)} {currSymbol}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#64605A] dark:text-[#C8BC9F] mb-1">
                {isAr ? 'الوزن الفعلي بالجرام' : 'Gold Weight (grams)'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={shopGrams}
                onChange={(e) => setShopGrams(e.target.value.replace(/[^0-9.]/g, ''))}
                className="gp-num w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-white/[0.06] border border-[#D5CFC2]/75 text-sm font-black text-[#141416] dark:text-[#FFFDF7] outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64605A] dark:text-[#C8BC9F] mb-1">
                {isAr ? `إجمالي السعر المطلوب من التاجر (${currSymbol})` : `Jeweler Total Quote (${currSymbol})`}
              </label>
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={shopQuotedTotal}
                onChange={(e) => setShopQuotedTotal(e.target.value.replace(/[^0-9.]/g, ''))}
                className="gp-num w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-white/[0.06] border border-[#D5CFC2]/75 text-sm font-black text-[#141416] dark:text-[#FFFDF7] outline-none"
              />
            </div>
          </div>

          {/* Result Metrics + Deal Verdict Banner */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
            <div className="md:col-span-7 grid grid-cols-3 gap-2">
              <div className="gpl-crystal-pill rounded-2xl p-3 text-center min-w-0">
                <div className="text-[10px] font-bold text-[#6E6A62]">
                  {isAr ? 'قيمة الذهب الصافي' : 'Raw Gold Value'}
                </div>
                <div dir="ltr" className="gp-num text-sm font-black text-[#141416] dark:text-[#FFFDF7] mt-0.5 truncate">
                  {fmtMoney(rawGoldValue, decimals)}
                </div>
                <div className="text-[9.5px] font-bold text-[#7A756D]">{currSymbol}</div>
              </div>

              <div className="gpl-crystal-pill rounded-2xl p-3 text-center min-w-0">
                <div className="text-[10px] font-bold text-[#6E6A62]">
                  {isAr ? 'إجمالي المصنعية والدمغة' : 'Total Markup'}
                </div>
                <div dir="ltr" className="gp-num text-sm font-black text-[#141416] dark:text-[#FFFDF7] mt-0.5 truncate">
                  {totalFee >= 0 ? '+' : ''}
                  {fmtMoney(totalFee, decimals)}
                </div>
                <div className="text-[9.5px] font-bold text-[#7A756D]">{currSymbol}</div>
              </div>

              <div className="gpl-crystal-pill rounded-2xl p-3 text-center min-w-0">
                <div className="text-[10px] font-bold text-[#6E6A62]">
                  {isAr ? 'المصنعية / جرام' : 'Fee / Gram'}
                </div>
                <div dir="ltr" className="gp-num text-sm font-black text-[#141416] dark:text-[#FFFDF7] mt-0.5 truncate">
                  {fmtMoney(feePerGram, decimals)}
                </div>
                <div className="text-[9.5px] font-black text-[#52525B]">
                  {feePct.toFixed(1)}%
                </div>
              </div>
            </div>

            <div
              className={`md:col-span-5 rounded-2xl p-3.5 border flex items-start gap-2.5 ${
                dealVerdict.tone === 'good'
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-900 dark:text-emerald-200'
                  : dealVerdict.tone === 'bad'
                    ? 'bg-rose-500/10 border-rose-500/35 text-rose-900 dark:text-rose-200'
                    : 'bg-amber-500/10 border-amber-500/35 text-amber-900 dark:text-amber-200'
              }`}
            >
              <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-black leading-snug">
                  {isAr ? dealVerdict.titleAr : dealVerdict.titleEn}
                </div>
                <div className="text-[10.5px] font-semibold opacity-85 mt-0.5">
                  {isAr ? dealVerdict.subAr : dealVerdict.subEn}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SMART BUDGET OPTIMIZER */}
      {activeTab === 'optimizer' && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[11px] font-bold text-[#64605A] dark:text-[#C8BC9F] mb-1">
                {isAr ? `أدخل الميزانية المتاحة للشراء (${currSymbol})` : `Your Investment Budget (${currSymbol})`}
              </label>
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value.replace(/[^0-9.]/g, ''))}
                className="gp-num w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-white/[0.06] border border-[#D5CFC2]/75 text-base font-black text-[#141416] dark:text-[#FFFDF7] outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {quickBudgets.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setBudgetInput(String(amt))}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-black transition cursor-pointer ${
                    Number(budgetInput) === amt
                      ? 'gpl-gold3d-pill'
                      : 'gpl-crystal-pill text-[#33312E] dark:text-[#DDD2BA]'
                  }`}
                >
                  <span dir="ltr" className="gp-num">
                    {amt.toLocaleString('en-US')}
                  </span>{' '}
                  {currSymbol}
                </button>
              ))}
            </div>
          </div>

          {optimizer && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Option 1: 24K Bullion Bars (Best Value) */}
              <div className="gpl-crystal-gold-slab rounded-2xl p-4 space-y-2 flex flex-col justify-between min-w-0">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-black text-[#141416] dark:text-[#FFFDF7]">
                      {isAr ? '1. سبائك عيار 24 (الأوفر للادخار)' : '1. 24K Bullion Bars (Best)'}
                    </span>
                    <span className="gpl-emerald-gem px-2 py-0.5 rounded-full text-[9.5px] font-black shrink-0">
                      {isAr ? 'الأعلى ذهباً' : 'Max Gold'}
                    </span>
                  </div>
                  <div dir="ltr" className="gp-num-primary text-xl font-black text-[#141416] dark:text-[#FFFDF7]">
                    {optimizer.barsTotalGrams.toFixed(1)} g <span className="text-xs font-bold text-[#6E6A62]">24K</span>
                  </div>
                  <p className="text-[11px] font-bold text-[#3F3F46] dark:text-[#D4D4D8]">
                    {optimizer.barCounts.length > 0
                      ? optimizer.barCounts
                          .map((b) =>
                            isAr ? `${b.count} × سبيكة ${b.grams}جم` : `${b.count} × ${b.grams}g`
                          )
                          .join(' + ')
                      : isAr
                        ? `المبلغ يكفي ${Math.round((parsedBudget / (karatPrices[24] * 1.016)) * 100)}% من سبيكة 1 جرام`
                        : `${Math.round((parsedBudget / (karatPrices[24] * 1.016)) * 100)}% of 1g bar`}
                  </p>
                </div>
                <div className="pt-2 border-t border-[#D5CFC2]/50 text-[10.5px] font-extrabold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isAr
                      ? `متبقي كاش: ${fmtMoney(optimizer.barsLeftover, decimals)} ${currSymbol}`
                      : `Cash left: ${fmtMoney(optimizer.barsLeftover, decimals)} ${currSymbol}`}
                  </span>
                </div>
              </div>

              {/* Option 2: 21K Gold Coins */}
              <div className="gpl-crystal-pill rounded-2xl p-4 space-y-2 flex flex-col justify-between min-w-0">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-black text-[#141416] dark:text-[#FFFDF7]">
                      {isAr ? '2. جنيهات ذهب عيار 21 (8 جم)' : '2. 21K Gold Coins (8g)'}
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  </div>
                  <div dir="ltr" className="gp-num-primary text-xl font-black text-[#141416] dark:text-[#FFFDF7]">
                    {optimizer.poundCount >= 1
                      ? `${optimizer.poundCount} ${isAr ? 'جنيه ذهب' : 'Coins'}`
                      : `${optimizer.poundProgressPct.toFixed(0)}%`}
                  </div>
                  <p className="text-[11px] font-bold text-[#3F3F46] dark:text-[#D4D4D8]">
                    {optimizer.poundCount >= 1
                      ? isAr
                        ? `يعادل ${optimizer.poundPure24Grams.toFixed(1)} جرام ذهب صافي عيار 24`
                        : `Equals ${optimizer.poundPure24Grams.toFixed(1)}g pure 24K gold`
                      : isAr
                        ? 'تحتاج ميزانية إضافية لإكمال جنيه ذهب كامل 8 جم'
                        : 'Progress toward 1 full 8g 21K Gold Coin'}
                  </p>
                </div>
                <div className="pt-2 border-t border-[#D5CFC2]/50 text-[10.5px] font-bold text-[#6E6A62]">
                  {isAr
                    ? `متبقي كاش: ${fmtMoney(optimizer.poundLeftover, decimals)} ${currSymbol}`
                    : `Cash left: ${fmtMoney(optimizer.poundLeftover, decimals)} ${currSymbol}`}
                </div>
              </div>

              {/* Option 3: 21K Jewelry Comparison */}
              <div className="gpl-crystal-pill rounded-2xl p-4 space-y-2 flex flex-col justify-between min-w-0">
                <div className="space-y-1.5">
                  <div className="text-xs font-black text-[#141416] dark:text-[#FFFDF7]">
                    {isAr ? '3. مشغولات ذهب عيار 21 (زينة)' : '3. 21K Retail Jewelry'}
                  </div>
                  <div dir="ltr" className="gp-num-primary text-xl font-black text-[#141416] dark:text-[#FFFDF7]">
                    {optimizer.jewelryGrams.toFixed(1)} g <span className="text-xs font-bold text-[#6E6A62]">21K</span>
                  </div>
                  <p className="text-[11px] font-bold text-[#3F3F46] dark:text-[#D4D4D8]">
                    {isAr
                      ? `الوزن الصافي عيار 24 بعد المصنعية: ${optimizer.jewelryPure24Grams.toFixed(1)} جم`
                      : `Pure 24K equivalent after fees: ${optimizer.jewelryPure24Grams.toFixed(1)}g`}
                  </p>
                </div>
                <div className="pt-2 border-t border-[#D5CFC2]/50 text-[10.5px] font-extrabold text-[#18181B] dark:text-[#E4E4E7]">
                  {optimizer.extraPureGramsWithBars >= 0.2
                    ? isAr
                      ? `السبائك تمنحك +${optimizer.extraPureGramsWithBars.toFixed(1)} جم ذهب صافي إضافي لنفس المبلغ`
                      : `24K bars yield +${optimizer.extraPureGramsWithBars.toFixed(1)}g more pure gold`
                    : isAr
                      ? 'مصنعية تقديرية ~5.5% مقارنة بالسبائك'
                      : 'Includes ~5.5% average jewelry making fee'}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export default SmartShopAndBudgetAdvisor;
