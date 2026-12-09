import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpLeft,
  ArrowUpRight,
  Cloud,
  Coins,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { useMarketData } from '../../providers/MarketDataProvider';
import { authService } from '../../services/authService';
import {
  portfolioService,
  type PortfolioCategory,
  type VirtualHolding,
} from '../../services/portfolioService';
import { TROY_OUNCE_GRAMS } from '../../data/countriesData';

export interface LivePortfolioHomeWidgetProps {
  onOpenFullPortfolio: () => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
}

type WalletCurrency = 'EGP' | 'SAR' | 'AED' | 'USD';

interface QuickAssetPreset {
  id: string;
  labelAr: string;
  labelEn: string;
  category: PortfolioCategory;
  metal: 'gold' | 'silver';
  karat: string;
  purity: number;
  defaultGrams: string;
}

const QUICK_PRESETS: QuickAssetPreset[] = [
  {
    id: 'g21',
    labelAr: 'ذهب عيار 21',
    labelEn: '21K Gold',
    category: 'gold_21k_jewelry',
    metal: 'gold',
    karat: '21K',
    purity: 21 / 24,
    defaultGrams: '10',
  },
  {
    id: 'bar24',
    labelAr: 'سبيكة عيار 24',
    labelEn: '24K Bar',
    category: 'gold_24k_bar',
    metal: 'gold',
    karat: '24K',
    purity: 1,
    defaultGrams: '10',
  },
  {
    id: 'coin21',
    labelAr: 'جنيه ذهب (8جم)',
    labelEn: 'Gold Pound (8g)',
    category: 'gold_21k_coin',
    metal: 'gold',
    karat: '21K',
    purity: 21 / 24,
    defaultGrams: '8',
  },
  {
    id: 'g18',
    labelAr: 'ذهب عيار 18',
    labelEn: '18K Gold',
    category: 'gold_18k_jewelry',
    metal: 'gold',
    karat: '18K',
    purity: 18 / 24,
    defaultGrams: '10',
  },
  {
    id: 'silver999',
    labelAr: 'فضة 999',
    labelEn: '999 Silver',
    category: 'silver_bar',
    metal: 'silver',
    karat: '999',
    purity: 0.999,
    defaultGrams: '100',
  },
];

const CURRENCY_META: Record<WalletCurrency, { symbolAr: string; symbolEn: string; decimals: number }> = {
  EGP: { symbolAr: 'ج.م', symbolEn: 'EGP', decimals: 0 },
  SAR: { symbolAr: 'ر.س', symbolEn: 'SAR', decimals: 2 },
  AED: { symbolAr: 'د.إ', symbolEn: 'AED', decimals: 2 },
  USD: { symbolAr: '$', symbolEn: 'USD', decimals: 2 },
};

function fmtVal(n: number, decimals = 0): string {
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function resolvePurity(h: VirtualHolding): number {
  if (typeof h.purity === 'number' && h.purity > 0 && h.purity <= 1) return h.purity;
  const k = String(h.karat || '').toUpperCase();
  if (k.includes('24')) return 1;
  if (k.includes('22')) return 22 / 24;
  if (k.includes('21')) return 21 / 24;
  if (k.includes('18')) return 18 / 24;
  if (k.includes('14')) return 14 / 24;
  if (k.includes('925')) return 0.925;
  return 0.999;
}

export const LivePortfolioHomeWidget: React.FC<LivePortfolioHomeWidgetProps> = ({
  onOpenFullPortfolio,
  onOpenAuth,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const { assets, liveMarketAssets, egyptGoldPrices, getExchangeRate } = useMarketData();

  const [holdings, setHoldings] = useState<VirtualHolding[]>(() => portfolioService.getHoldings());
  const [sessionUser, setSessionUser] = useState(() => authService.getCurrentUser());
  const [currency, setCurrency] = useState<WalletCurrency>(isAr ? 'EGP' : 'USD');
  const [showAddForm, setShowAddForm] = useState(false);

  // Quick-add form state
  const [presetId, setPresetId] = useState<string>('g21');
  const [weightInput, setWeightInput] = useState<string>('10');
  const [buyPriceInput, setBuyPriceInput] = useState<string>('');
  const [titleInput, setTitleInput] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    void portfolioService.loadForCurrentUser();
    const unsubP = portfolioService.subscribe(() => {
      setHoldings(portfolioService.getHoldings());
    });
    const unsubA = authService.subscribe(() => {
      setSessionUser(authService.getCurrentUser());
    });
    return () => {
      unsubP();
      unsubA();
    };
  }, []);

  const xauAsset = liveMarketAssets.find((a) => a.symbol === 'XAU/USD') || assets['XAU/USD'];
  const xagAsset = liveMarketAssets.find((a) => a.symbol === 'XAG/USD') || assets['XAG/USD'];
  const xauUsd = xauAsset?.price || 0;
  const xagUsd = xagAsset?.price || 0;

  const rates: Record<WalletCurrency, number> = useMemo(
    () => ({
      USD: 1,
      EGP: getExchangeRate('EGP', 50.15),
      SAR: getExchangeRate('SAR', 3.75),
      AED: getExchangeRate('AED', 3.6725),
    }),
    [getExchangeRate]
  );

  // Live per-gram price in selected display currency
  const getLiveGramPrice = useMemo(() => {
    const findEgKarat = (k: string) =>
      egyptGoldPrices.find((p) => String(p.karat).includes(k))?.sellPrice || 0;
    const eg24 = findEgKarat('24');

    return (metal: string, purity: number, targetCurrency: WalletCurrency): number => {
      const m = String(metal || 'gold').toLowerCase();
      const fx = rates[targetCurrency] || 1;
      if (m === 'silver' || m === 'xag') {
        if (xagUsd <= 0) return 0;
        return (xagUsd / TROY_OUNCE_GRAMS) * purity * fx;
      }
      if (targetCurrency === 'EGP' && eg24 > 0) {
        return eg24 * purity;
      }
      if (xauUsd <= 0) return 0;
      return (xauUsd / TROY_OUNCE_GRAMS) * purity * fx;
    };
  }, [xauUsd, xagUsd, rates, egyptGoldPrices]);

  const activePreset = QUICK_PRESETS.find((p) => p.id === presetId) || QUICK_PRESETS[0];
  const currentPresetUnitPrice = getLiveGramPrice(activePreset.metal, activePreset.purity, currency);

  // Pre-fill buy price suggestion when opening form or switching preset/currency
  useEffect(() => {
    if (showAddForm && currentPresetUnitPrice > 0) {
      const dec = CURRENCY_META[currency].decimals;
      setBuyPriceInput(dec === 0 ? String(Math.round(currentPresetUnitPrice)) : currentPresetUnitPrice.toFixed(2));
    }
  }, [showAddForm, presetId, currency, currentPresetUnitPrice]);

  // Real-time live valuation of every holding (updates automatically as market prices tick!)
  const valuedHoldings = useMemo(() => {
    const targetFx = rates[currency] || 1;
    return holdings.map((h) => {
      const purity = resolvePurity(h);
      const qty = Math.max(1, Number(h.qtyCount) || 1);
      const totalGrams = Math.max(0, Number(h.weightGrams) || 0) * qty;
      const liveUnitPrice = getLiveGramPrice(h.metal, purity, currency);
      const currentValue = totalGrams * liveUnitPrice;

      // Convert stored buyPrice (per gram in h.currency) into display currency
      const itemCurr = (String(h.currency || 'USD').toUpperCase() as WalletCurrency);
      const itemFx = rates[itemCurr] || 1;
      const buyPerGramUsd = itemFx > 0 ? (Number(h.buyPrice) || 0) / itemFx : 0;
      const buyPerGramDisplay = buyPerGramUsd * targetFx;
      const workmanshipDisplay =
        itemFx > 0 ? ((Number(h.workmanshipPaid) || 0) / itemFx) * targetFx : 0;
      const totalCost = totalGrams * buyPerGramDisplay + workmanshipDisplay;
      const pnl = currentValue - totalCost;
      const pnlPct = totalCost > 0 ? (pnl / totalCost) * 100 : 0;

      return {
        holding: h,
        totalGrams,
        liveUnitPrice,
        currentValue,
        totalCost,
        pnl,
        pnlPct,
      };
    });
  }, [holdings, currency, rates, getLiveGramPrice]);

  const totals = useMemo(() => {
    let value = 0;
    let cost = 0;
    let goldGrams = 0;
    let silverGrams = 0;
    valuedHoldings.forEach((v) => {
      value += v.currentValue;
      cost += v.totalCost;
      if (String(v.holding.metal).toLowerCase() === 'silver') {
        silverGrams += v.totalGrams;
      } else {
        goldGrams += v.totalGrams;
      }
    });
    const pnl = value - cost;
    const pnlPct = cost > 0 ? (pnl / cost) * 100 : 0;
    return { value, cost, pnl, pnlPct, goldGrams, silverGrams };
  }, [valuedHoldings]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const grams = Number.parseFloat(weightInput.replace(',', '.'));
    const buyPerGram = Number.parseFloat(buyPriceInput.replace(',', '.'));
    if (!Number.isFinite(grams) || grams <= 0) {
      setFeedback(isAr ? 'أدخل وزناً صحيحاً بالجرام' : 'Enter a valid weight in grams');
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const res = await portfolioService.addHolding({
        category: activePreset.category,
        type: activePreset.category === 'gold_21k_coin' ? 'coin' : activePreset.category.includes('bar') ? 'bar' : 'jewelry',
        metal: activePreset.metal,
        karat: activePreset.karat,
        purity: activePreset.purity,
        title: titleInput.trim() || (isAr ? `${activePreset.labelAr} (${grams} جم)` : `${activePreset.labelEn} (${grams}g)`),
        weightGrams: grams,
        qtyCount: 1,
        buyPrice: Number.isFinite(buyPerGram) && buyPerGram > 0 ? buyPerGram : currentPresetUnitPrice,
        workmanshipPaid: 0,
        currency,
      });
      if (res.ok) {
        setTitleInput('');
        setShowAddForm(false);
        setFeedback(
          res.persistedToServer
            ? isAr
              ? 'تم الحفظ والمزامنة بحسابك — السعر يتحرك الآن لحظياً!'
              : 'Saved & synced to your account — tracking live!'
            : isAr
              ? 'تمت الإضافة لمحفظتك الحية — السعر يتحرك الآن لحظياً!'
              : 'Added to your live portfolio — tracking live!'
        );
        setTimeout(() => setFeedback(null), 4000);
      } else {
        setFeedback(res.error || (isAr ? 'تعذر الحفظ حالياً' : 'Could not save holding'));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await portfolioService.removeHolding(id);
  };

  const cMeta = CURRENCY_META[currency];
  const currLabel = isAr ? cMeta.symbolAr : cMeta.symbolEn;
  const isProfit = totals.pnl >= 0;
  const DirArrow = isAr ? ArrowUpLeft : ArrowUpRight;

  return (
    <section
      id="live-portfolio"
      aria-label={isAr ? 'محفظة الذهب الحية' : 'Live Gold Portfolio'}
      className="gpl-crystal-slab p-4 sm:p-6 space-y-4 scroll-mt-24"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#D5CFC2]/50 dark:border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl gpl-gold3d-orb flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-xl font-black text-[#141416] dark:text-[#FFFDF7]">
                {isAr ? 'محفظتك الذهبية الحية' : 'Your Live Gold Portfolio'}
              </h2>
              <span className="gpl-gold3d-pill inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black">
                <span className="w-1.5 h-1.5 rounded-full bg-[#241804] animate-pulse" />
                {isAr ? 'تتحرك مع السوق' : 'LIVE P/L'}
              </span>
            </div>
            <p className="text-[11.5px] font-semibold text-[#64605A] dark:text-[#C8BC9F] mt-0.5">
              {isAr
                ? 'أضف سبائكك أو جنيهاتك أو ذهبك وشاهد قيمته وربحك وخسارتك لحظة بلحظة'
                : 'Add your bars, coins, or jewelry and track live market value & profit/loss'}
            </p>
          </div>
        </div>

        {/* Display Currency Selector */}
        <div className="flex items-center gap-1.5 shrink-0">
          {(['EGP', 'SAR', 'AED', 'USD'] as WalletCurrency[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setCurrency(code)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition cursor-pointer ${
                currency === code
                  ? 'gpl-gold3d-pill'
                  : 'gpl-crystal-pill text-[#524F4A] dark:text-[#C8BC9F]'
              }`}
            >
              {isAr ? CURRENCY_META[code].symbolAr : code}
            </button>
          ))}
        </div>
      </div>

      {/* Live Moving Balance Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
        <div className="sm:col-span-7 gpl-crystal-pill !border-[#C99B35]/50 rounded-2xl p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-[#7B5610] dark:text-[#F3DC96]">
              {isAr ? 'القيمة السوقية الحية لمقتنياتك الآن' : 'Total Live Market Value'}
            </span>
            <span className="text-[11px] font-bold text-[#6E6A62]">
              {holdings.length > 0
                ? isAr
                  ? `${holdings.length} قطعة · ${fmtVal(totals.goldGrams, 1)} جم ذهب`
                  : `${holdings.length} items · ${fmtVal(totals.goldGrams, 1)}g gold`
                : isAr
                  ? 'ابدأ بإضافة أول قطعة'
                  : 'Add your first item'}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span
                dir="ltr"
                className="gp-num-primary text-3xl sm:text-[34px] font-black text-[#141416] dark:text-[#FFFDF7] leading-none"
              >
                {fmtVal(totals.value, cMeta.decimals)}
              </span>
              <span className="text-sm font-black gpl-gold3d-text">{currLabel}</span>
            </div>

            {holdings.length > 0 && (
              <span
                dir="ltr"
                className={`gp-num inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black ${
                  isProfit ? 'gpl-emerald-gem' : 'gpl-ruby-gem'
                }`}
              >
                {isProfit ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                <span>
                  {isProfit ? '+' : ''}
                  {fmtVal(totals.pnl, cMeta.decimals)} ({isProfit ? '+' : ''}
                  {totals.pnlPct.toFixed(2)}%)
                </span>
              </span>
            )}
          </div>
        </div>

        {/* Quick Actions Box */}
        <div className="sm:col-span-5 flex flex-col justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="gpl-gold3d-btn w-full py-3 px-4 rounded-full text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>
              {showAddForm
                ? isAr
                  ? 'إغلاق نموذج الإضافة'
                  : 'Close Form'
                : isAr
                  ? 'أضف مقتنياتك (ذهب / سبائك / فضة)'
                  : 'Add Gold / Bullion / Silver'}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenFullPortfolio}
              className="gpl-crystal-pill py-2.5 px-3 rounded-full text-[11.5px] font-extrabold text-[#18181B] dark:text-[#FFFDF7] flex items-center justify-center gap-1 cursor-pointer"
            >
              <span>{isAr ? 'المحفظة الكاملة' : 'Full Wallet'}</span>
              <DirArrow className="w-3.5 h-3.5 text-[#9E731C]" />
            </button>

            {!sessionUser && onOpenAuth ? (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="gpl-crystal-pill py-2.5 px-3 rounded-full text-[11.5px] font-extrabold text-[#7B5610] dark:text-[#F3DC96] flex items-center justify-center gap-1 cursor-pointer"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>{isAr ? 'مزامنة بجوجل' : 'Cloud Sync'}</span>
              </button>
            ) : (
              <div className="gpl-crystal-pill py-2.5 px-3 rounded-full text-[11px] font-extrabold text-emerald-700 flex items-center justify-center gap-1">
                <Cloud className="w-3.5 h-3.5" />
                <span>{isAr ? 'محفوظ بحسابك' : 'Synced'}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div className="gpl-crystal-pill !border-[#C99B35]/60 rounded-2xl px-4 py-2.5 text-xs font-extrabold text-[#7B5610] dark:text-[#F3DC96]">
          {feedback}
        </div>
      )}

      {/* 1-Tap Inline Quick-Add Form */}
      {showAddForm && (
        <form
          onSubmit={handleQuickAdd}
          className="gpl-crystal-pill rounded-2xl p-4 space-y-3.5 border-[#C99B35]/50"
        >
          <div className="text-xs font-black text-[#141416] dark:text-[#FFFDF7]">
            {isAr ? 'اختر نوع المقتنى وأدخل الوزن وسعر الشراء:' : 'Select metal & karat, weight, and buy price:'}
          </div>

          {/* Asset Presets */}
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPresetId(p.id);
                  setWeightInput(p.defaultGrams);
                }}
                className={`px-3 py-1.5 rounded-full text-[11.5px] font-extrabold transition cursor-pointer ${
                  presetId === p.id
                    ? 'gpl-gold3d-pill'
                    : 'bg-white/80 dark:bg-white/[0.06] border border-[#D5CFC2]/60 text-[#3B3936] dark:text-[#DDD2BA]'
                }`}
              >
                {isAr ? p.labelAr : p.labelEn}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#64605A] mb-1">
                {isAr ? 'الوزن (جرام)' : 'Weight (grams)'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                required
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value.replace(/[^0-9.]/g, ''))}
                className="gp-num w-full px-3.5 py-2 rounded-xl bg-white/90 dark:bg-white/[0.06] border border-[#D5CFC2]/70 text-sm font-black text-[#141416] dark:text-[#FFFDF7] outline-none focus:ring-2 focus:ring-[#C99B35]/50"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64605A] mb-1">
                {isAr ? `سعر الشراء / جم (${currLabel})` : `Buy Price / g (${currLabel})`}
              </label>
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                required
                value={buyPriceInput}
                onChange={(e) => setBuyPriceInput(e.target.value.replace(/[^0-9.]/g, ''))}
                className="gp-num w-full px-3.5 py-2 rounded-xl bg-white/90 dark:bg-white/[0.06] border border-[#D5CFC2]/70 text-sm font-black text-[#141416] dark:text-[#FFFDF7] outline-none focus:ring-2 focus:ring-[#C99B35]/50"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64605A] mb-1">
                {isAr ? 'اسم القطعة (اختياري)' : 'Label (optional)'}
              </label>
              <input
                type="text"
                placeholder={isAr ? 'مثال: سبيكة BTC 10 جم' : 'e.g. 10g Gold Bar'}
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-white/90 dark:bg-white/[0.06] border border-[#D5CFC2]/70 text-xs font-bold text-[#141416] dark:text-[#FFFDF7] outline-none focus:ring-2 focus:ring-[#C99B35]/50"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="gpl-crystal-pill px-4 py-2 rounded-full text-xs font-bold text-[#524F4A] cursor-pointer"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="gpl-gold3d-btn px-5 py-2 rounded-full text-xs cursor-pointer disabled:opacity-60"
            >
              {saving
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : isAr
                  ? 'حفظ في محفظتي الحية'
                  : 'Save to Live Portfolio'}
            </button>
          </div>
        </form>
      )}

      {/* Live Holdings List */}
      {valuedHoldings.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {valuedHoldings.slice(0, 6).map(({ holding, totalGrams, currentValue, pnl, pnlPct }) => {
            const up = pnl >= 0;
            return (
              <div
                key={holding.id}
                className="gpl-crystal-pill rounded-2xl p-3 flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl gpl-gold3d-pill flex items-center justify-center text-[11px] font-black shrink-0">
                    {holding.karat || '21K'}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[#141416] dark:text-[#FFFDF7] truncate">
                      {holding.title}
                    </div>
                    <div className="text-[10.5px] font-bold text-[#6E6A62]">
                      <span dir="ltr" className="gp-num">
                        {fmtVal(totalGrams, 1)}g
                      </span>
                      {' · '}
                      <span dir="ltr" className={`gp-num font-black ${up ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {up ? '+' : ''}
                        {pnlPct.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-end">
                    <div dir="ltr" className="gp-num text-sm font-black text-[#141416] dark:text-[#FFFDF7]">
                      {fmtVal(currentValue, cMeta.decimals)} {currLabel}
                    </div>
                    <div dir="ltr" className={`gp-num text-[10px] font-extrabold ${up ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {up ? '+' : ''}
                      {fmtVal(pnl, cMeta.decimals)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDelete(holding.id)}
                    aria-label={isAr ? 'حذف' : 'Remove'}
                    className="p-1.5 rounded-full hover:bg-rose-50 text-[#7A756D] hover:text-rose-600 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        !showAddForm && (
          <div className="rounded-2xl bg-white/55 dark:bg-white/[0.03] border border-dashed border-[#C99B35]/50 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs font-bold text-[#524F4A] dark:text-[#DDD2BA]">
              <Coins className="w-4 h-4 text-[#9E731C] shrink-0" />
              <span>
                {isAr
                  ? 'لم تُضف مقتنيات بعد — اضغط "أضف مقتنياتك" وسيتحرك رصيدك وربحك تلقائياً مع كل تحديث للسعر.'
                  : 'No holdings yet — add your first gold or silver item to watch its value move live.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="text-xs font-black text-[#8A6214] hover:underline cursor-pointer"
            >
              {isAr ? '+ إضافة سريعة الآن' : '+ Quick Add'}
            </button>
          </div>
        )
      )}
    </section>
  );
};

export default LivePortfolioHomeWidget;
