import React, { useState, useMemo } from 'react';
import { DecimalInput } from '../common/DecimalInput';
import {
  Cpu,
  TrendingUp,
  Calculator,
  Globe,
  Coins,
  ArrowLeft,
  ChevronLeft,
  ShieldCheck,
  BarChart2,
  Download,
  Bell,
  Activity,
} from 'lucide-react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { AssetMiniIcon } from '../layout/AssetMiniIcon';

interface HomepageExtendedSectionsProps {
  onNavigateTab: (tabId: string, slug?: string) => void;
  onNavigateToGold: (slug: string) => void;
  onOpenAssetDetails: (symbol: string) => void;
}

const ARAB_GOLD_COUNTRIES = [
  { slug: 'egypt', nameAr: 'مصر', nameEn: 'Egypt', code: 'EGP', usdRateKey: 'EGP', fallbackFx: 49.72 },
  { slug: 'saudi-arabia', nameAr: 'السعودية', nameEn: 'Saudi Arabia', code: 'SAR', usdRateKey: 'SAR', fallbackFx: 3.75 },
  { slug: 'uae', nameAr: 'الإمارات', nameEn: 'UAE', code: 'AED', usdRateKey: 'AED', fallbackFx: 3.6725 },
  { slug: 'kuwait', nameAr: 'الكويت', nameEn: 'Kuwait', code: 'KWD', usdRateKey: 'KWD', fallbackFx: 0.307 },
  { slug: 'qatar', nameAr: 'قطر', nameEn: 'Qatar', code: 'QAR', usdRateKey: 'QAR', fallbackFx: 3.64 },
  { slug: 'jordan', nameAr: 'الأردن', nameEn: 'Jordan', code: 'JOD', usdRateKey: 'JOD', fallbackFx: 0.709 },
];

const CALC_KARATS = [
  { id: '24', labelAr: 'عيار 24', labelEn: '24K', ratio: 1 },
  { id: '22', labelAr: 'عيار 22', labelEn: '22K', ratio: 22 / 24 },
  { id: '21', labelAr: 'عيار 21', labelEn: '21K', ratio: 21 / 24 },
  { id: '18', labelAr: 'عيار 18', labelEn: '18K', ratio: 18 / 24 },
  { id: '14', labelAr: 'عيار 14', labelEn: '14K', ratio: 14 / 24 },
  { id: '12', labelAr: 'عيار 12', labelEn: '12K', ratio: 12 / 24 },
  { id: '9', labelAr: 'عيار 9', labelEn: '9K', ratio: 9 / 24 },
];

export const HomepageExtendedSections: React.FC<HomepageExtendedSectionsProps> = ({
  onNavigateTab,
  onNavigateToGold,
  onOpenAssetDetails,
}) => {
  const {
    assets,
    liveMarketAssets,
    egyptGoldPrices,
    marketPulseScore,
    marketPulseLabel,
    getExchangeRate,
  } = useMarketData();
  const { language } = useAppConfig();
  const isAr = language === 'ar';

  // Inline Quick Gold & Making Fee Calculator State
  const [selectedKarat, setSelectedKarat] = useState('21');
  const [grams, setGrams] = useState('10');
  const [makingFee, setMakingFee] = useState('140');

  const goldSpotUsd = assets['XAU/USD']?.price || 2739.8;
  const goldHigh = assets['XAU/USD']?.high || Number((goldSpotUsd * 1.006).toFixed(2));
  const goldLow = assets['XAU/USD']?.low || Number((goldSpotUsd * 0.992).toFixed(2));
  const usdEgp = assets['USD/EGP']?.price || getExchangeRate('EGP', 49.72);
  const gram24Usd = goldSpotUsd / 31.1034768;
  const gram24EgpBase = gram24Usd * usdEgp;

  const calcResult = useMemo(() => {
    const kSpec = CALC_KARATS.find((k) => k.id === selectedKarat) || CALC_KARATS[2];
    const match = egyptGoldPrices.find((p) => String(p.karat).replace(/[^0-9]/g, '') === selectedKarat);
    const gramSellEgp = match?.sellPrice || Math.round(gram24EgpBase * kSpec.ratio + 25 * kSpec.ratio);
    const w = Math.max(0, parseFloat(grams) || 0);
    const fee = Math.max(0, parseFloat(makingFee) || 0);
    const pureGoldValueEgp = gramSellEgp * w;
    const totalMakingEgp = fee * w;
    const totalEgp = pureGoldValueEgp + totalMakingEgp;
    const totalUsd = usdEgp > 0 ? totalEgp / usdEgp : 0;
    return {
      gramSellEgp,
      pureGoldValueEgp: Math.round(pureGoldValueEgp),
      totalMakingEgp: Math.round(totalMakingEgp),
      totalEgp: Math.round(totalEgp),
      totalUsd: totalUsd.toFixed(2),
    };
  }, [selectedKarat, grams, makingFee, egyptGoldPrices, gram24EgpBase, usdEgp]);

  // Precious Metals Slice from live data
  const metalsSymbols = ['XAU/USD', 'XAG/USD', 'XPT/USD', 'XPD/USD', 'USOIL'];
  const metalsCards = metalsSymbols
    .map((sym) => liveMarketAssets.find((a) => a.symbol === sym) || assets[sym])
    .filter(Boolean);

  // Top Crypto Slice from live data
  const cryptoSymbols = ['BTC/USD', 'ETH/USD', 'SOL/USD', 'BNB/USD'];
  const cryptoCards = cryptoSymbols
    .map((sym) => liveMarketAssets.find((a) => a.symbol === sym) || assets[sym])
    .filter(Boolean);

  // Technical Pivots derived from live XAU/USD range
  const pivot = Number(((goldHigh + goldLow + goldSpotUsd) / 3).toFixed(2));
  const r1 = Number((2 * pivot - goldLow).toFixed(2));
  const s1 = Number((2 * pivot - goldHigh).toFixed(2));
  const r2 = Number((pivot + (goldHigh - goldLow)).toFixed(2));
  const s2 = Number((pivot - (goldHigh - goldLow)).toFixed(2));

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-6 sm:space-y-8">
      {/* =====================================================================
          1. PRECIOUS METALS + REGIONAL GOLD MARKETS
         ===================================================================== */}
      <section className="goldprice-panel p-5 sm:p-7 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src="/assets/goldprice/gold-silver-bullion.webp"
              alt={isAr ? 'المعادن الثمينة' : 'Precious Metals'}
              loading="lazy"
              decoding="async"
              className="w-20 h-14 object-contain shrink-0 drop-shadow-[0_6px_18px_rgba(201,162,75,0.28)]"
            />
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#B0B5BF] mb-0.5">
                <Globe className="w-3.5 h-3.5 text-[#D4D7DE]" />
                <span>{isAr ? 'تغطية عالمية وإقليمية مباشرة' : 'Global & Regional Metals Feed'}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-[#F5F6F8]">
                {isAr ? 'المعادن الثمينة وأسعار الذهب في الدول العربية' : 'Precious Metals & Arab Gold Markets'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('prices', 'worldwide')}
            className="goldprice-btn-dark px-4 py-2.5 text-xs flex items-center gap-1.5 self-start md:self-auto cursor-pointer hover:text-[#F5F6F8]"
          >
            <span>{isAr ? 'جميع الأسعار والدول' : 'All Global Markets'}</span>
            <ChevronLeft className={`w-4 h-4 ${isAr ? '' : 'rotate-180'}`} />
          </button>
        </div>

        {/* Live Metals Row */}
        <div dir="ltr" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {metalsCards.map((m) => {
            const isUp = (m.changePercent ?? 0) >= 0;
            const absPct = Math.abs(m.changePercent ?? 0).toFixed(2);
            return (
              <button
                key={m.symbol}
                type="button"
                onClick={() => onOpenAssetDetails(m.symbol)}
                className="rounded-2xl bg-[#111115]/95 hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/50 p-3.5 text-left transition-all cursor-pointer flex items-center justify-between gap-2 min-w-0"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <AssetMiniIcon symbol={m.symbol} size={30} className="shrink-0" />
                  <div className="min-w-0">
                    <div dir={isAr ? 'rtl' : 'ltr'} className="text-xs font-black text-[#F5F6F8] truncate">
                      {isAr ? m.nameAr : m.nameEn}
                    </div>
                    <div className="text-[10.5px] font-bold text-[#8A8F99] font-sans">{m.symbol}</div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-black text-[#F5F6F8] tabular-nums font-sans">
                    ${(m.price ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div
                    className={`text-[10.5px] font-black tabular-nums font-sans ${
                      isUp ? 'text-[#F5F6F8]' : 'text-[#8A8F99]'
                    }`}
                  >
                    {isUp ? '▲ +' : '▼ -'}
                    {absPct}%
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Arab Countries 21K Gram Strip */}
        <div>
          <div className="text-xs font-extrabold text-[#D4D7DE] mb-2.5 flex items-center gap-2">
            <Coins className="w-4 h-4 text-[#D4D7DE]" />
            <span>{isAr ? 'سعر جرام الذهب عيار 21 لحظياً في الدول العربية' : 'Live 21K Gold Gram Price Across Arab Markets'}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {ARAB_GOLD_COUNTRIES.map((c) => {
              const rate = getExchangeRate(c.usdRateKey, c.fallbackFx);
              const g21 = Math.round(gram24Usd * (21 / 24) * rate);
              return (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => onNavigateToGold(c.slug)}
                  className="rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/50 p-3 text-center transition-all cursor-pointer group min-w-0"
                >
                  <div className="text-xs font-black text-[#F5F6F8] group-hover:text-[#D4D7DE] transition-colors">
                    {isAr ? c.nameAr : c.nameEn}
                  </div>
                  <div className="text-base font-black text-[#F5F6F8] tabular-nums font-sans mt-1">
                    {g21.toLocaleString('en-US')}
                  </div>
                  <div className="text-[10px] font-bold text-[#8A8F99] mt-0.5">{c.code} • 21K</div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. CRYPTOCURRENCY + AI MARKET & TECHNICAL ANALYSIS SPLIT
         ===================================================================== */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Cryptocurrency Panel (5 cols) */}
        <div className="lg:col-span-5 goldprice-panel p-5 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/assets/goldprice/bitcoin-coin.webp"
                alt="Cryptocurrency"
                loading="lazy"
                decoding="async"
                className="w-12 h-12 object-contain shrink-0 rounded-full drop-shadow-[0_4px_14px_rgba(201,162,75,0.3)]"
              />
              <div className="min-w-0">
                <h2 className="text-lg font-black text-[#F5F6F8]">
                  {isAr ? 'أسواق العملات الرقمية' : 'Cryptocurrency Markets'}
                </h2>
                <p className="text-[11px] text-[#8A8F99]">
                  {isAr ? 'تحديثات فورية لأكبر العملات المشفرة' : 'Real-time leading digital assets'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('prices', 'crypto')}
              className="text-xs font-black text-[#D4D7DE] hover:text-[#F5F6F8] hover:underline cursor-pointer shrink-0"
            >
              {isAr ? 'عرض الكل' : 'View All'}
            </button>
          </div>

          <div dir="ltr" className="space-y-2.5 flex-1">
            {cryptoCards.map((c) => {
              const isUp = (c.changePercent ?? 0) >= 0;
              const absPct = Math.abs(c.changePercent ?? 0).toFixed(2);
              return (
                <button
                  key={c.symbol}
                  type="button"
                  onClick={() => onOpenAssetDetails(c.symbol)}
                  className="w-full rounded-xl bg-[#111115]/95 hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/50 p-3 flex items-center justify-between gap-3 transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {c.symbol === 'BTC/USD' ? (
                      <img src="/assets/goldprice/bitcoin-coin.webp" alt="BTC" loading="lazy" decoding="async" className="w-8 h-8 object-contain rounded-full" />
                    ) : (
                      <AssetMiniIcon symbol={c.symbol} size={30} />
                    )}
                    <div className="text-left min-w-0">
                      <div className="text-xs font-black text-[#F5F6F8] font-sans">{c.symbol}</div>
                      <div dir={isAr ? 'rtl' : 'ltr'} className="text-[11px] text-[#8A8F99] truncate">
                        {isAr ? c.nameAr : c.nameEn}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-black text-[#F5F6F8] tabular-nums font-sans">
                      ${(c.price ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                    <div
                      className={`text-[11px] font-black tabular-nums font-sans ${
                        isUp ? 'text-[#F5F6F8]' : 'text-[#8A8F99]'
                      }`}
                    >
                      {isUp ? '▲ +' : '▼ -'}
                      {absPct}%
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Market Pulse & Technical Pivots Panel (7 cols) */}
        <div className="lg:col-span-7 goldprice-panel p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2.5 rounded-xl bg-[#111115] border border-white/15 text-[#D4D7DE]">
                <Cpu className="w-5 h-5 text-[#D4D7DE]" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg font-black text-[#F5F6F8]">
                  {isAr ? 'التحليل الفني ونبض السوق والمؤشرات' : 'Market Pulse & Technical Pivots'}
                </h2>
                <p className="text-[11px] text-[#8A8F99]">
                  {isAr ? 'قراءة آنية لمؤشر الزخم ومستويات الدعم والمقاومة لزوج XAU/USD' : 'Live sentiment consensus and XAU/USD support & resistance levels'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('technical')}
                className="px-3.5 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-xs font-bold text-[#D4D7DE] hover:text-[#F5F6F8] cursor-pointer transition"
              >
                {isAr ? 'التحليل الفني' : 'Technical Hub'}
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('chart-analyst')}
                className="goldprice-btn-gold px-4 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <BarChart2 className="w-3.5 h-3.5 text-[#050506]" />
                <span>{isAr ? 'محلل الشارت' : 'Chart Analyst'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Market Pulse Meter */}
            <div className="rounded-2xl bg-[#111115] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#D4D7DE] flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-[#D4D7DE]" />
                  <span>{isAr ? 'مؤشر نبض السوق اللحظي' : 'Live Market Sentiment Score'}</span>
                </span>
                <span className="text-lg font-black text-[#F5F6F8] tabular-nums font-sans">
                  {marketPulseScore}/100
                </span>
              </div>

              <div className="w-full h-3 rounded-full bg-[#050506] border border-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${marketPulseScore}%`,
                    background: 'linear-gradient(90deg, #8A8F99 0%, #C9A24B 60%, #E6CE8A 100%)',
                  }}
                />
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-[#8A8F99]">{isAr ? 'الحالة العامة:' : 'Consensus:'}</span>
                <span className="font-black text-[#F5F6F8]">{marketPulseLabel}</span>
              </div>
            </div>

            {/* XAU/USD Pivot Matrix */}
            <div className="rounded-2xl bg-[#111115] border border-white/10 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-extrabold text-[#F5F6F8]">
                <span className="flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-[#D4D7DE]" />
                  <span>{isAr ? 'مستويات XAU/USD المحورية' : 'XAU/USD Key Pivot Levels'}</span>
                </span>
                <span className="text-[11px] font-sans text-[#D4D7DE]">${goldSpotUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
              </div>

              <div dir="ltr" className="grid grid-cols-5 gap-1.5 text-center text-[11px]">
                <div className="p-2 rounded-lg bg-[#141418] border border-white/20">
                  <div className="text-[#B0B5BF] font-bold">S2</div>
                  <div className="text-[#F5F6F8] font-black tabular-nums font-sans mt-0.5">{s2}</div>
                </div>
                <div className="p-2 rounded-lg bg-[#141418] border border-white/15">
                  <div className="text-[#D4D7DE] font-bold">S1</div>
                  <div className="text-[#F5F6F8] font-black tabular-nums font-sans mt-0.5">{s1}</div>
                </div>
                <div className="p-2 rounded-lg bg-[#16130C] border border-[#C9A24B]/50">
                  <div className="text-[#F5F6F8] font-black">PP</div>
                  <div className="text-[#F5F6F8] font-black tabular-nums font-sans mt-0.5">{pivot}</div>
                </div>
                <div className="p-2 rounded-lg bg-[#16130C]/70 border border-[#C9A24B]/30">
                  <div className="text-[#D4D7DE] font-bold">R1</div>
                  <div className="text-[#F5F6F8] font-black tabular-nums font-sans mt-0.5">{r1}</div>
                </div>
                <div className="p-2 rounded-lg bg-[#16130C]/85 border border-[#C9A24B]/40">
                  <div className="text-[#D4D7DE] font-bold">R2</div>
                  <div className="text-[#F5F6F8] font-black tabular-nums font-sans mt-0.5">{r2}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. INTERACTIVE QUICK GOLD & MAKING CALCULATOR + MEMBERSHIP CTA
         ===================================================================== */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Live Interactive Gold Calculator (7 cols) */}
        <div className="lg:col-span-7 goldprice-panel p-5 sm:p-6 space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-[#16130C] border border-[#C9A24B]/35 text-[#D4D7DE]">
                <Calculator className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-black text-[#F5F6F8]">
                  {isAr ? 'حاسبة الذهب والمصنعية الفورية' : 'Instant Gold & Making Fee Calculator'}
                </h2>
                <p className="text-[11px] text-[#8A8F99]">
                  {isAr ? 'احسب قيمة الذهب بالمصنعية وفق أسعار السوق المباشرة' : 'Calculate live EGP & USD gold valuation by karat and weight'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('tools')}
              className="text-xs font-black text-[#D4D7DE] hover:text-[#F5F6F8] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>{isAr ? 'كافة الأدوات والحاسبات' : 'Full Tools Suite'}</span>
              <ArrowLeft className={`w-3.5 h-3.5 ${isAr ? '' : 'rotate-180'}`} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#D4D7DE] mb-1.5">
                {isAr ? 'العيار' : 'Gold Karat'}
              </label>
              <select
                value={selectedKarat}
                onChange={(e) => setSelectedKarat(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#111115] border border-white/15 focus:border-[#C9A24B] text-[#F5F6F8] text-xs font-bold outline-none"
              >
                {CALC_KARATS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {isAr ? k.labelAr : k.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#D4D7DE] mb-1.5">
                {isAr ? 'الوزن (جرام)' : 'Weight (Grams)'}
              </label>
              <DecimalInput
                min={0}
                value={grams}
                onValueChange={(val) => setGrams(val)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#111115] border border-white/15 focus:border-[#C9A24B] text-[#F5F6F8] text-xs font-medium gp-num tabular-nums outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#D4D7DE] mb-1.5">
                {isAr ? 'المصنعية / جرام (جنيه)' : 'Making Fee / g (EGP)'}
              </label>
              <DecimalInput
                min={0}
                value={makingFee}
                onValueChange={(val) => setMakingFee(val)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#111115] border border-white/15 focus:border-[#C9A24B] text-[#F5F6F8] text-xs font-medium gp-num tabular-nums outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-[#111115] border border-[#C9A24B]/35 p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[11px] font-bold text-[#8A8F99]">
                {isAr ? 'الإجمالي التقديري شاملاً المصنعية' : 'Estimated Total Incl. Making Fee'}
              </div>
              <div className="text-2xl font-black text-[#F5F6F8] tabular-nums font-sans mt-0.5">
                {calcResult.totalEgp.toLocaleString('en-US')} <span className="text-xs text-[#D4D7DE]">{isAr ? 'جنيه مصري' : 'EGP'}</span>
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <div>
                <div className="text-[#8A8F99]">{isAr ? 'سعر الجرام' : 'Per Gram'}</div>
                <div className="font-black text-[#F5F6F8] tabular-nums font-sans">
                  {calcResult.gramSellEgp.toLocaleString('en-US')} EGP
                </div>
              </div>
              <div className="h-8 w-px bg-white/15" />
              <div>
                <div className="text-[#8A8F99]">{isAr ? 'المعادل بالدولار' : 'USD Eq.'}</div>
                <div className="font-black text-[#D4D7DE] tabular-nums font-sans">
                  ${calcResult.totalUsd}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Membership & Alerts Strip (5 cols) */}
        <div className="lg:col-span-5 goldprice-panel-gold p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#D4D7DE]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>{isAr ? 'عضويات GoldPulse Live' : 'GoldPulse Live Memberships'}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
              {isAr ? 'اشترك في باقات التحليل واحصل على إشارات التداول الفورية' : 'Join GoldPulse Live Analysis & Live Signal Alerts'}
            </h2>
            <p className="text-xs text-[#B0B5BF] leading-relaxed">
              {isAr
                ? 'تحليلات متقدمة لحركة السوق، تنبيهات فورية لأهداف الذهب والعملات، وتقارير يومية متخصصة.'
                : 'Priority chart analysis credits, instant entry/exit signal alerts, and daily research briefings.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-[11px] font-bold text-[#D4D7DE]">
            <div className="p-2.5 rounded-xl bg-[#111115]/90 border border-white/10 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D4D7DE] shrink-0" />
              <span>{isAr ? 'توصيات موثقة 24/7' : '24/7 Verified Signals'}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-[#111115]/90 border border-white/10 flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#D4D7DE] shrink-0" />
              <span>{isAr ? 'تنبيهات لحظية وقوائم متابعة' : 'Live Alerts & Watchlists'}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onNavigateTab('buy-tokens')}
              className="flex-1 min-w-[140px] goldprice-btn-gold py-3 px-4 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#050506]" />
              <span>{isAr ? 'الترقية للعضوية' : 'Upgrade Membership'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('downloads')}
              className="goldprice-btn-dark py-3 px-4 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#D4D7DE]" />
              <span>{isAr ? 'مركز التحميل' : 'Downloads'}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
