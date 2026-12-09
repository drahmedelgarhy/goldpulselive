import React, { useEffect, useState } from 'react';
import {
  Globe,
  TrendingUp,
  ArrowRightLeft,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Calculator,
  Coins,
} from 'lucide-react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { DecimalInput } from '../common/DecimalInput';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { ga4Service } from '../../services/ga4Service';
import { TROY_OUNCE_GRAMS } from '../../data/countriesData';
import { InContentNativeAd } from '../ads/InContentNativeAd';

export interface ForexPairSpec {
  slug: string;
  symbol: string;
  base: string;
  quote: string;
  nameAr: string;
  nameEn: string;
  decimals: number;
  pipSize: number;
  relatedCountrySlug?: string;
  summaryAr: string;
  summaryEn: string;
  driversAr: string[];
  driversEn: string[];
}

export const FOREX_PAIRS_CATALOG: ForexPairSpec[] = [
  {
    slug: 'usd-egp',
    symbol: 'USD/EGP',
    base: 'USD',
    quote: 'EGP',
    nameAr: 'الدولار الأمريكي مقابل الجنيه المصري',
    nameEn: 'US Dollar / Egyptian Pound',
    decimals: 2,
    pipSize: 0.01,
    relatedCountrySlug: 'egypt',
    summaryAr: 'يمثل سعر صرف الدولار مقابل الجنيه المصري المحدد المحلي الأساسي لتسعير الذهب عيار 21 و24 والجنيه الذهب في مصر إلى جانب الأوقية العالمية.',
    summaryEn: 'USD/EGP is the primary local currency driver translating global XAU/USD bullion benchmarks into Egyptian 24K, 21K, and 18K gram prices.',
    driversAr: ['قرارات الفائدة من البنك المركزي المصري والاحتياطي الفيدرالي.', 'تدفقات النقد الأجنبي وتحويلات المصريين بالخارج وميزان المدفوعات.', 'حركة مؤشر الدولار العالمي DXY.'],
    driversEn: ['Central Bank of Egypt (CBE) and US Federal Reserve rate decisions.', 'Foreign exchange inflows, remittances, and current account balances.', 'Global US Dollar Index (DXY) trend.'],
  },
  {
    slug: 'eur-usd',
    symbol: 'EUR/USD',
    base: 'EUR',
    quote: 'USD',
    nameAr: 'اليورو مقابل الدولار الأمريكي',
    nameEn: 'Euro / US Dollar',
    decimals: 4,
    pipSize: 0.0001,
    relatedCountrySlug: 'germany',
    summaryAr: 'أكثر أزواج الفوركس سيولة وتداولاً في العالم، ويعكس توازن السياسة النقدية بين البنك المركزي الأوروبي والفيدرالي الأمريكي وتأثيره على الذهب باليورو والدولار.',
    summaryEn: 'The most liquid global currency pair, reflecting ECB vs. Federal Reserve monetary policy spreads and shaping EUR-denominated gold prices across Germany and Europe.',
    driversAr: ['فارق العائد بين سندات الخزانة الأمريكية والسندات الألمانية.', 'بيانات التضخم (CPI) والناتج المحلي في منطقة اليورو وأمريكا.', 'تصريحات البنك المركزي الأوروبي والاحتياطي الفيدرالي.'],
    driversEn: ['US Treasury vs. German Bund yield spreads.', 'Eurozone & US inflation (CPI), PMI, and payroll releases.', 'ECB and Federal Reserve monetary policy guidance.'],
  },
  {
    slug: 'gbp-usd',
    symbol: 'GBP/USD',
    base: 'GBP',
    quote: 'USD',
    nameAr: 'الجنيه الإسترليني مقابل الدولار الأمريكي',
    nameEn: 'British Pound / US Dollar',
    decimals: 4,
    pipSize: 0.0001,
    relatedCountrySlug: 'uk',
    summaryAr: 'زوج الكابل الرئيسي في جلسة لندن المالية، يرتبط بتوجهات بنك إنجلترا ومؤشرات التضخم البريطانية وبورصة لندن للسبائك (LBMA).',
    summaryEn: 'Known as Cable in global FX markets, GBP/USD responds directly to Bank of England decisions, UK inflation data, and London bullion flows.',
    driversAr: ['اجتماعات وقرارات لجنة السياسة النقدية ببنك إنجلترا (BoE).', 'بيانات الأجور والتضخم البريطاني.', 'السيولة في تداخل جلستي لندن ونيويورك.'],
    driversEn: ['Bank of England Monetary Policy Committee decisions.', 'UK CPI inflation, retail sales, and wage growth.', 'London–New York session overlap liquidity flows.'],
  },
  {
    slug: 'usd-sar',
    symbol: 'USD/SAR',
    base: 'USD',
    quote: 'SAR',
    nameAr: 'الدولار الأمريكي مقابل الريال السعودي',
    nameEn: 'US Dollar / Saudi Riyal',
    decimals: 4,
    pipSize: 0.0001,
    relatedCountrySlug: 'saudi-arabia',
    summaryAr: 'يحافظ الريال السعودي على ربط مستقر بالدولار قرب 3.75 ريال، مما يجعل تسعير جرام الذهب في السعودية انعكاسًا مباشرًا لأونصة XAU/USD.',
    summaryEn: 'Backed by SAMA’s formal USD peg near 3.75 SAR, Saudi gold gram and bullion prices closely mirror global XAU/USD moves.',
    driversAr: ['سياسة الربط النقدي للبنك المركزي السعودي (ساما).', 'عوائد السندات وأسعار النفط العالمية.', 'تحركات XAU/USD المباشرة.'],
    driversEn: ['Saudi Central Bank (SAMA) exchange-rate peg policy.', 'Global crude oil revenues and USD Treasury yields.', 'Direct international XAU/USD spot movements.'],
  },
  {
    slug: 'usd-aed',
    symbol: 'USD/AED',
    base: 'USD',
    quote: 'AED',
    nameAr: 'الدولار الأمريكي مقابل الدرهم الإماراتي',
    nameEn: 'US Dollar / UAE Dirham',
    decimals: 4,
    pipSize: 0.0001,
    relatedCountrySlug: 'uae',
    summaryAr: 'يرتبط الدرهم الإماراتي رسميًا بالدولار عند ~3.6725 درهم، ما يجعل سوق الذهب في دبي والإمارات من أكثر أسواق العالم شفافية مقارنة بالسعر الفوري.',
    summaryEn: 'With AED formally pegged near 3.6725 per USD, Dubai and UAE bullion prices track global XAU/USD with minimal FX distortion.',
    driversAr: ['الربط الثابت من مصرف الإمارات المركزي.', 'حجم تجارة الذهب الفعلي عبر مركز دبي للسلع (DMCC).', 'حركة الدولار والذهب عالميًا.'],
    driversEn: ['Central Bank of the UAE formal AED/USD peg.', 'Physical bullion trade through Dubai Gold Souk and DMCC.', 'Global USD interest-rate cycle.'],
  },
  {
    slug: 'usd-kwd',
    symbol: 'USD/KWD',
    base: 'USD',
    quote: 'KWD',
    nameAr: 'الدولار الأمريكي مقابل الدينار الكويتي',
    nameEn: 'US Dollar / Kuwaiti Dinar',
    decimals: 4,
    pipSize: 0.0001,
    relatedCountrySlug: 'kuwait',
    summaryAr: 'يرتبط الدينار الكويتي بسلة عملات مرجحة يديرها بنك الكويت المركزي، ويعد من أعلى العملات قيمة عالميًا مع دقة تسعير تصل إلى 3 خانات عشرية في الذهب.',
    summaryEn: 'Managed against a trade-weighted currency basket by the Central Bank of Kuwait, KWD requires high decimal precision when converting global spot gold.',
    driversAr: ['سلة العملات التي يديرها بنك الكويت المركزي (CBK).', 'تقلبات EUR/USD وGBP/USD ضمن مكونات السلة.', 'أسعار النفط العالمية والميزان التجاري.'],
    driversEn: ['Central Bank of Kuwait basket-managed exchange policy.', 'Cross-currency moves in EUR/USD and GBP/USD inside the basket.', 'Crude oil benchmark prices and fiscal surplus.'],
  },
  {
    slug: 'usd-jpy',
    symbol: 'USD/JPY',
    base: 'USD',
    quote: 'JPY',
    nameAr: 'الدولار الأمريكي مقابل الين الياباني',
    nameEn: 'US Dollar / Japanese Yen',
    decimals: 2,
    pipSize: 0.01,
    relatedCountrySlug: 'japan',
    summaryAr: 'زوج حساس جدًا لعوائد السندات الأمريكية لأجل 10 سنوات وسياسات بنك اليابان، وغالبًا ما يشير صعوده أو هبوطه إلى تغير شهية المخاطرة والملاذات الآمنة.',
    summaryEn: 'Highly sensitive to US 10-year Treasury yields and Bank of Japan policy shifts, often signaling global carry-trade and safe-haven sentiment.',
    driversAr: ['عائد السندات الأمريكية US10Y مقابل السندات اليابانية.', 'قرارات بنك اليابان وتدخلات وزارة المالية.', 'مؤشر التقلب VIX والطلب على الملاذات الآمنة.'],
    driversEn: ['US 10-Year vs. JGB yield differentials.', 'Bank of Japan policy rates and FX intervention alerts.', 'Global risk sentiment and safe-haven rotations.'],
  },
  {
    slug: 'usd-chf',
    symbol: 'USD/CHF',
    base: 'USD',
    quote: 'CHF',
    nameAr: 'الدولار الأمريكي مقابل الفرنك السويسري',
    nameEn: 'US Dollar / Swiss Franc',
    decimals: 4,
    pipSize: 0.0001,
    relatedCountrySlug: 'switzerland',
    summaryAr: 'الفرنك السويسري عملة ملاذ آمن تاريخية ومرتبطة بمصافي السبائك السويسرية الكبرى التي تغذي الطلب الأوروبي والعالمي.',
    summaryEn: 'The Swiss Franc is a classic European safe-haven currency closely linked to Switzerland’s global gold refining hubs.',
    driversAr: ['سياسة البنك الوطني السويسري (SNB).', 'المخاطر الجيوسياسية الأوروبية والعالمية.', 'الارتباط العكسي القوي مع EUR/USD ومؤشر DXY.'],
    driversEn: ['Swiss National Bank (SNB) rate and reserve policy.', 'European and global safe-haven demand.', 'Strong correlation dynamics with EUR/USD and XAU/USD.'],
  },
];

interface ForexHubAndPairPageProps {
  pairSlug?: string;
  onNavigatePath: (path: string) => void;
}

export const ForexHubAndPairPage: React.FC<ForexHubAndPairPageProps> = ({
  pairSlug,
  onNavigatePath,
}) => {
  const { assets, getExchangeRate, isLive, lastUpdated } = useMarketData();
  const { language, dir } = useAppConfig();
  const isAr = language === 'ar';
  const Chevron = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const activeSpec = pairSlug
    ? FOREX_PAIRS_CATALOG.find((p) => p.slug === pairSlug.toLowerCase()) || FOREX_PAIRS_CATALOG[0]
    : null;

  const [amount, setAmount] = useState('1000');

  useEffect(() => {
    ga4Service.trackForexEngagement(activeSpec?.slug || 'hub', activeSpec ? 'view_pair' : 'view_hub');
  }, [activeSpec?.slug]);

  const resolvePrice = (spec: ForexPairSpec): number => {
    const live = assets[spec.symbol]?.price;
    if (live && live > 0) return live;
    if (spec.base !== 'USD') {
      const ratePerUsd = getExchangeRate(spec.base, spec.slug === 'eur-usd' ? 0.922 : 0.772);
      return ratePerUsd > 0 ? 1 / ratePerUsd : 1;
    }
    return getExchangeRate(spec.quote, 1);
  };

  const navigate = (path: string) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigatePath(path);
  };

  const goldSpotUsd = assets['XAU/USD']?.price || 2739.8;
  const activePrice = activeSpec ? resolvePrice(activeSpec) : 0;
  const numericAmt = Math.max(0, parseFloat(amount) || 0);
  const convertedValue = activeSpec ? numericAmt * activePrice : 0;

  return (
    <div dir={dir} className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-8 space-y-6 animate-fadeIn">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[#8A8F99]">
        <a href={buildLocalizedPath('/', language)} onClick={navigate('/')} className="hover:text-[#F5F6F8]">
          {isAr ? 'الرئيسية' : 'Home'}
        </a>
        <Chevron className="w-3.5 h-3.5" />
        <a href={buildLocalizedPath('/forex', language)} onClick={navigate('/forex')} className="hover:text-[#F5F6F8]">
          {isAr ? 'أسعار الفوركس' : 'Forex'}
        </a>
        {activeSpec && (
          <>
            <Chevron className="w-3.5 h-3.5" />
            <span className="text-[#DFBE6F] font-bold">{activeSpec.symbol}</span>
          </>
        )}
      </nav>

      {/* Hero Header */}
      <section className="goldprice-panel rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-xs font-black text-[#DFBE6F]">
            <Globe className="w-3.5 h-3.5" />
            <span>
              {isLive
                ? isAr
                  ? `أسعار الصرف المحدثة (${lastUpdated.toLocaleTimeString('en-US', { hour12: false })})`
                  : `Live FX Stream (${lastUpdated.toLocaleTimeString('en-US', { hour12: false })})`
                : isAr
                ? 'أسعار الصرف المرجعية'
                : 'Reference FX Benchmark'}
            </span>
          </div>
          {activeSpec && (
            <span dir="ltr" className="text-2xl sm:text-3xl font-black text-[#DFBE6F] font-mono tabular-nums">
              {activeSpec.symbol} = {activePrice.toFixed(activeSpec.decimals)}
            </span>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-[#F5F6F8]">
          {activeSpec
            ? isAr
              ? `سعر ${activeSpec.nameAr} (${activeSpec.symbol}) اليوم وتأثيره على الذهب`
              : `${activeSpec.nameEn} (${activeSpec.symbol}) Live Rate & Gold Impact`
            : isAr
            ? 'أسعار الفوركس اليوم — العملات الرئيسية وأزواج الصرف الحية'
            : 'Live Forex Market Rates & Major Currency Pairs'}
        </h1>

        <p className="text-sm text-[#C8CBD2] leading-relaxed">
          {activeSpec
            ? isAr
              ? activeSpec.summaryAr
              : activeSpec.summaryEn
            : isAr
            ? 'متابعة شاملة ومحدثة لأسعار صرف العملات الرئيسية والأزواج المرتبطة بالذهب في مصر والسعودية والإمارات والكويت وأوروبا والأسواق العالمية.'
            : 'Real-time market coverage of major global Forex pairs and regional currencies driving local gold parity across MENA, USA, and Europe.'}
        </p>
      </section>

      {/* Active Pair Interactive Converter + Gold Sensitivity */}
      {activeSpec && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 goldprice-panel rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-black text-[#F5F6F8] flex items-center gap-2">
              <ArrowRightLeft className="w-5 h-5 text-[#DFBE6F]" />
              <span>{isAr ? `حاسبة تحويل ${activeSpec.symbol}` : `${activeSpec.symbol} Instant Converter`}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#B0B5BF] mb-1.5">
                  {isAr ? `المبلغ بـ (${activeSpec.base})` : `Amount in ${activeSpec.base}`}
                </label>
                <DecimalInput
                  min={0}
                  value={amount}
                  onValueChange={(val) => setAmount(val)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#111115] border border-white/15 focus:border-[#C9A24B] text-[#F5F6F8] gp-num font-mono font-medium text-sm outline-none"
                />
              </div>
              <div className="rounded-xl bg-[#111115] border border-[#C9A24B]/35 p-3">
                <div className="text-[11px] text-[#8A8F99] font-bold">
                  {isAr ? `المقابل بـ (${activeSpec.quote})` : `Converted Value (${activeSpec.quote})`}
                </div>
                <div dir="ltr" className="text-xl font-black text-[#DFBE6F] font-mono tabular-nums mt-1">
                  {convertedValue.toLocaleString('en-US', {
                    minimumFractionDigits: Math.min(4, activeSpec.decimals),
                    maximumFractionDigits: activeSpec.decimals,
                  })}{' '}
                  {activeSpec.quote}
                </div>
              </div>
            </div>
            <div className="text-xs text-[#8A8F99] font-mono">
              1 Pip = {activeSpec.pipSize} {activeSpec.quote} • Reference Gold Spot: ${goldSpotUsd.toFixed(2)}/oz
            </div>
          </div>

          <div className="lg:col-span-6 goldprice-panel rounded-3xl p-6 space-y-3">
            <h2 className="text-lg font-black text-[#F5F6F8] flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#DFBE6F]" />
              <span>{isAr ? 'العوامل المحركة للزوج' : 'Key Fundamental Drivers'}</span>
            </h2>
            <ul className="space-y-2 text-xs sm:text-sm text-[#C8CBD2]">
              {(isAr ? activeSpec.driversAr : activeSpec.driversEn).map((d, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C9A24B] mt-2 shrink-0" />
                  <span>{d}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2 pt-2">
              {activeSpec.relatedCountrySlug && (
                <a
                  href={buildLocalizedPath(`/gold-prices/${activeSpec.relatedCountrySlug}`, language)}
                  onClick={navigate(`/gold-prices/${activeSpec.relatedCountrySlug}`)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16130C] border border-[#C9A24B]/40 text-xs font-black text-[#DFBE6F]"
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span>{isAr ? 'أسعار الذهب بالعملة المحلية' : 'Related Local Gold Rates'}</span>
                </a>
              )}
              <a
                href={buildLocalizedPath('/articles/what-is-forex', language)}
                onClick={navigate('/articles/what-is-forex')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111115] border border-white/15 text-xs font-bold text-[#D4D7DE]"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{isAr ? 'دليل تعلم الفوركس' : 'Forex Guide'}</span>
              </a>
            </div>
          </div>
        </section>
      )}

      {/* Forex In-Content Ad Slot #1 (After Hero / Pair Converter) */}
      <InContentNativeAd
        slotKey={`page:forex:${pairSlug || 'hub'}:slot-1`}
        placement="content-slot-1"
        variant="native-card"
        nativeVariant="native"
        priority={8}
      />

      {/* All Forex Pairs Table / Grid */}
      <section className="goldprice-panel rounded-3xl p-5 sm:p-7 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
          <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
            {isAr ? 'جدول أسعار أزواج العملات الأساسية' : 'Major Currency & Regional FX Matrix'}
          </h2>
          <a
            href={buildLocalizedPath('/tools/currency-converter', language)}
            onClick={navigate('/tools/currency-converter')}
            className="text-xs font-bold text-[#DFBE6F] hover:underline flex items-center gap-1"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>{isAr ? 'محول العملات الشامل' : 'Currency Converter'}</span>
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {FOREX_PAIRS_CATALOG.map((spec) => {
            const p = resolvePrice(spec);
            const pct = assets[spec.symbol]?.changePercent ?? 0;
            const isSelected = activeSpec?.slug === spec.slug;
            return (
              <a
                key={spec.slug}
                href={buildLocalizedPath(`/forex/${spec.slug}`, language)}
                onClick={navigate(`/forex/${spec.slug}`)}
                className={`rounded-2xl p-4 border transition flex flex-col justify-between gap-2 ${
                  isSelected
                    ? 'bg-[#16130C] border-[#C9A24B]'
                    : 'bg-[#111115] border-white/10 hover:border-[#C9A24B]/50 hover:bg-[#17171D]'
                }`}
              >
                <div dir="ltr" className="flex items-center justify-between">
                  <span className="text-sm font-black text-[#DFBE6F] font-mono">{spec.symbol}</span>
                  <span className={`text-xs font-mono font-bold ${pct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {pct >= 0 ? '+' : ''}
                    {pct.toFixed(2)}%
                  </span>
                </div>
                <div dir="ltr" className="text-xl font-black text-[#F5F6F8] font-mono tabular-nums">
                  {p.toFixed(spec.decimals)}
                </div>
                <div className="text-xs font-bold text-[#B0B5BF]">
                  {isAr ? spec.nameAr : spec.nameEn}
                </div>
              </a>
            );
          })}
        </div>
      </section>

      {/* Forex In-Content Ad Slot #2 (Below Currency Matrix) */}
      <InContentNativeAd
        slotKey={`page:forex:${pairSlug || 'hub'}:slot-2`}
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />
    </div>
  );
};
