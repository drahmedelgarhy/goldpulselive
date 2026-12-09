import React, { useEffect, useMemo, useState } from 'react';
import { DecimalInput } from '../common/DecimalInput';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Coins,
  Globe,
  History,
  Info,
  RefreshCw,
  Scale,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { useMarketData } from '../../providers/MarketDataProvider';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { APP_CONFIG } from '../../config/appConfig';
import { InContentNativeAd } from '../ads/InContentNativeAd';

export interface CurrencyGoldPairPageProps {
  pairSlug: string; // 'usd-egp' | 'usd-sar' | 'usd-aed'
  onBackToHub: () => void;
  onNavigateToGold: (slug: string) => void;
  onNavigateToSilver: (slug: string) => void;
  onNavigateToHistory: (slug?: string) => void;
  onNavigatePair: (pairSlug: string) => void;
  onNavigateTab?: (tab: string, slug?: string) => void;
}

interface SensitivityRow {
  fxChangePct: number;
  fxRate: number;
  goldGram24Local: number | null;
  goldGram21Local: number | null;
  goldGram18Local: number | null;
  goldPound8g21Local: number | null;
}

interface FxGoldPairApiPayload {
  ok: boolean;
  pairMeta: {
    slug: string;
    pair: string;
    base: string;
    quote: string;
    yahooSymbol: string;
    countrySlug: string;
    countryAr: string;
    countryEn: string;
    currencyAr: string;
    currencyEn: string;
    isPegged: boolean;
    regimeAr: string;
    regimeEn: string;
    fxDriversAr: string[];
    fxDriversEn: string[];
  };
  fxRate: number;
  fxIsLive: boolean;
  fxSource: string;
  fxUpdatedAt: string;
  metals: {
    goldOunceUsd: number | null;
    silverOunceUsd: number | null;
    goldSource: string | null;
    silverSource: string | null;
    goldOunceLocal: number | null;
    goldGram24Local: number | null;
    goldGram21Local: number | null;
    goldGram18Local: number | null;
    goldPound8g21Local: number | null;
    silverGram999Local: number | null;
  };
  sensitivityTable: SensitivityRow[];
  taxDisclaimerAr: string;
  taxDisclaimerEn: string;
  updatedAt: string;
}

interface HistoryCandle {
  time: number;
  close: number;
}

const PAIR_OPTIONS = [
  { slug: 'usd-egp', pair: 'USD/EGP', labelAr: 'الدولار مقابل الجنيه المصري', labelEn: 'USD / EGP (Egypt)' },
  { slug: 'usd-sar', pair: 'USD/SAR', labelAr: 'الدولار مقابل الريال السعودي', labelEn: 'USD / SAR (Saudi)' },
  { slug: 'usd-aed', pair: 'USD/AED', labelAr: 'الدولار مقابل الدرهم الإماراتي', labelEn: 'USD / AED (UAE)' },
];

export const CurrencyGoldPairPage: React.FC<CurrencyGoldPairPageProps> = ({
  pairSlug,
  onBackToHub,
  onNavigateToGold,
  onNavigateToSilver,
  onNavigateToHistory,
  onNavigatePair,
  onNavigateTab,
}) => {
  const { language } = useAppConfig();
  const isAr = language !== 'en';
  const normalizedSlug = PAIR_OPTIONS.some((p) => p.slug === pairSlug) ? pairSlug : 'usd-egp';

  const { assets } = useMarketData();
  const [data, setData] = useState<FxGoldPairApiPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<'1M' | '6M' | '1Y'>('6M');
  const [history, setHistory] = useState<HistoryCandle[]>([]);
  const [historyLoading, setHistoryLoading] = useState<boolean>(false);

  // 3-way converter state
  const [usdAmount, setUsdAmount] = useState<string>('1000');

  useEffect(() => {
    let cancelled = false;
    const fetchPairData = async () => {
      try {
        setLoading((prev) => (data?.pairMeta?.slug === normalizedSlug ? prev : true));
        const res = await fetch(`/api/markets/fx-gold-pair/${normalizedSlug}`);
        const json = await res.json();
        if (!cancelled) {
          if (res.ok && json?.ok) {
            setData(json);
            setError(null);
          } else {
            setError(json?.error || 'Failed to load live FX-gold parity data');
          }
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setError(isAr ? 'تعذر الاتصال بخادم الأسعار اللحظية حاليًا' : 'Unable to reach live FX-gold pricing endpoint');
          setLoading(false);
        }
      }
    };

    fetchPairData();
    const timer = setInterval(fetchPairData, 30_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [normalizedSlug]);

  const activePairSymbol = data?.pairMeta?.pair || PAIR_OPTIONS.find((p) => p.slug === normalizedSlug)?.pair || 'USD/EGP';

  useEffect(() => {
    let cancelled = false;
    const loadChart = async () => {
      try {
        setHistoryLoading(true);
        const res = await fetch(`/api/markets/history?symbol=${encodeURIComponent(activePairSymbol)}&range=${range}&unit=unit`);
        const json = await res.json();
        if (!cancelled) {
          const rawPoints = Array.isArray(json?.points)
            ? json.points
            : Array.isArray(json?.candles)
            ? json.candles
            : [];
          const pts: HistoryCandle[] = rawPoints
            .map((c: any) => ({ time: Number(c.timestamp ?? c.time), close: Number(c.close ?? c.price) }))
            .filter((c: HistoryCandle) => Number.isFinite(c.close) && c.close > 0);
          setHistory(pts);
          setHistoryLoading(false);
        }
      } catch {
        if (!cancelled) {
          setHistory([]);
          setHistoryLoading(false);
        }
      }
    };
    loadChart();
    return () => {
      cancelled = true;
    };
  }, [activePairSymbol, range]);

  const fallbackGoldSpot = useMemo(() => {
    const list = Array.isArray(assets) ? assets : Object.values(assets || {});
    const g = list.find((a: any) => a?.symbol === 'XAU/USD' || a?.id === 'gold_spot' || a?.id === 'xauusd');
    return g && g.price > 0 ? g.price : null;
  }, [assets]);

  const fxRate = data?.fxRate || 0;
  const goldOzUsd = data?.metals?.goldOunceUsd || fallbackGoldSpot || 0;
  const gram24Local = data?.metals?.goldGram24Local ?? null;
  const gram21Local = data?.metals?.goldGram21Local ?? null;
  const gram18Local = data?.metals?.goldGram18Local ?? null;
  const pound21Local = data?.metals?.goldPound8g21Local ?? null;
  const silverGramLocal = data?.metals?.silverGram999Local ?? null;

  const meta = data?.pairMeta;
  const quoteCode = meta?.quote || (normalizedSlug === 'usd-sar' ? 'SAR' : normalizedSlug === 'usd-aed' ? 'AED' : 'EGP');
  const countrySlug = meta?.countrySlug || (normalizedSlug === 'usd-sar' ? 'saudi-arabia' : normalizedSlug === 'usd-aed' ? 'uae' : 'egypt');
  const countryName = isAr
    ? meta?.countryAr || (normalizedSlug === 'usd-sar' ? 'السعودية' : normalizedSlug === 'usd-aed' ? 'الإمارات' : 'مصر')
    : meta?.countryEn || (normalizedSlug === 'usd-sar' ? 'Saudi Arabia' : normalizedSlug === 'usd-aed' ? 'United Arab Emirates' : 'Egypt');
  const currencyName = isAr
    ? meta?.currencyAr || (quoteCode === 'SAR' ? 'الريال السعودي' : quoteCode === 'AED' ? 'الدرهم الإماراتي' : 'الجنيه المصري')
    : meta?.currencyEn || (quoteCode === 'SAR' ? 'Saudi Riyal' : quoteCode === 'AED' ? 'UAE Dirham' : 'Egyptian Pound');

  const faqs = useMemo(() => {
    if (isAr) {
      return [
        {
          question: `كيف يؤثر سعر ${activePairSymbol} على سعر الذهب في ${countryName}؟`,
          answer: `يُحسب السعر النظري الخام لجرام الذهب عيار 24 عبر قسمة أوقية الذهب العالمية بالدولار على 31.1035 ثم ضرب الناتج في سعر صرف ${activePairSymbol}، لذلك ينعكس أي تغير في الدولار بنسبة موازية تقريبًا على العيارات المحلية والجنيه الذهب.`,
        },
        {
          question: `ما الفرق بين السعر المحسوب هنا وأسعار محلات الصاغة في ${countryName}؟`,
          answer: 'الأرقام المعروضة تمثل تكافؤ السعر الخام بالبورصة وسعر الصرف الرسمي ولا تشمل تكاليف المصنعية أو الدمغة أو ضريبة القيمة المضافة أو هامش التاجر.',
        },
        {
          question: `كم يعادل الجرام عيار 21 مقارنة بسعر الدولار والـ ${quoteCode}؟`,
          answer: 'عيار 21 يمثل نقاء 87.5% (21 ÷ 24) من سعر جرام عيار 24 الخام بعملة ' + currencyName + '، بينما يزن الجنيه الذهب 8 جرامات من عيار 21.',
        },
      ];
    }
    return [
      {
        question: `How does the ${activePairSymbol} exchange rate impact local gold prices in ${countryName}?`,
        answer: `Local 24K gram parity equals global XAU/USD spot divided by 31.1035 grams multiplied by the ${activePairSymbol} rate, so exchange-rate shifts feed directly into local 24K, 21K, 18K, and 8g gold coin parity values.`,
      },
      {
        question: `Why does live spot parity differ from retail jewelry store quotes in ${countryName}?`,
        answer: 'Spot FX-gold parity reflects raw wholesale bullion equivalence excluding local workmanship fees (making charges), hallmarking/stamp duties, and applicable VAT.',
      },
      {
        question: `What does this ${activePairSymbol} gold converter show for silver and 21K gold?`,
        answer: `Alongside 24K and 21K gold grams in ${quoteCode}, the engine calculates the equivalent 8g 21K gold pound and 999 fine silver per gram using real-time USD spot prices.`,
      },
    ];
  }, [isAr, activePairSymbol, countryName, quoteCode, currencyName]);

  useEffect(() => {
    const base = APP_CONFIG.PRODUCTION_BASE_URL.replace(/\/$/, '');
    const canonicalPath = `/prices/${normalizedSlug}`;
    const canonicalUrl = `${base}${buildLocalizedPath(canonicalPath, isAr ? 'ar' : 'en')}`;
    const title = isAr
      ? `سعر ${activePairSymbol} اليوم وأثره على الذهب والفضة في ${countryName} | نبض الذهب مباشر`
      : `${activePairSymbol} Rate Today & Gold Impact in ${countryName} | نبض الذهب مباشر`;
    const description = isAr
      ? `تابع سعر صرف ${activePairSymbol} لحظة بلحظة (${fxRate ? fxRate.toFixed(4) : 'مباشر'}) مع الحاسبة الفورية لعيار 24 و21 والجنيه الذهب والفضة وجدول حساسية تغيّر الدولار في ${countryName}.`
      : `Live ${activePairSymbol} exchange rate (${fxRate ? fxRate.toFixed(4) : 'live'}) with instant 24K/21K gold and silver conversion, FX sensitivity matrix (-2% to +2%), and bank regime context for ${countryName}.`;

    updateHeadMetaData({
      title,
      description,
      canonicalUrl,
      lang: isAr ? 'ar' : 'en',
      availableLangs: ['ar', 'en'],
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'FinancialProduct',
          name: title,
          description,
          url: canonicalUrl,
          provider: {
            '@type': 'Organization',
            name: 'GoldPulse Live',
            url: base,
          },
          category: 'Foreign Exchange & Precious Metals Parity',
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: isAr ? 'الرئيسية' : 'Home', item: `${base}${buildLocalizedPath('/', isAr ? 'ar' : 'en')}` },
            { '@type': 'ListItem', position: 2, name: isAr ? 'الأسواق والأسعار' : 'Prices Hub', item: `${base}${buildLocalizedPath('/prices', isAr ? 'ar' : 'en')}` },
            { '@type': 'ListItem', position: 3, name: activePairSymbol, item: canonicalUrl },
          ],
        },
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer },
          })),
        },
      ],
    });
  }, [normalizedSlug, isAr, activePairSymbol, countryName, quoteCode, fxRate, faqs]);

  const parsedUsd = Math.max(0, Number(usdAmount) || 0);
  const convertedLocal = fxRate > 0 ? parsedUsd * fxRate : 0;
  const equivalentGold24Grams = goldOzUsd > 0 ? (parsedUsd / goldOzUsd) * 31.1034768 : 0;
  const equivalentGold21Grams = equivalentGold24Grams * (24 / 21);

  const fmtNum = (n: number | null | undefined, dec = 2) => {
    if (n === null || n === undefined || !Number.isFinite(n) || n <= 0) return '—';
    return n.toLocaleString('en-US', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    });
  };

  // Build crisp SVG sparkline path from history candles
  const svgChart = useMemo(() => {
    if (history.length < 2) return null;
    const width = 640;
    const height = 180;
    const padX = 12;
    const padY = 16;
    const values = history.map((h) => h.close);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 0.0001;
    const coords = history.map((pt, i) => {
      const x = padX + (i / (history.length - 1)) * (width - padX * 2);
      const y = height - padY - ((pt.close - min) / span) * (height - padY * 2);
      return { x, y, val: pt.close };
    });
    const lineD = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const areaD = `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${height - padY} L ${coords[0].x.toFixed(1)} ${height - padY} Z`;
    const first = values[0];
    const last = values[values.length - 1];
    const changePct = first > 0 ? ((last - first) / first) * 100 : 0;
    return { width, height, lineD, areaD, min, max, first, last, changePct };
  }, [history]);

  const Chevron = isAr ? ChevronLeft : ChevronRight;

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[#8A8F99]">
        <a
          href={buildLocalizedPath('/', isAr ? 'ar' : 'en')}
          onClick={(e) => {
            e.preventDefault();
            onBackToHub();
          }}
          className="hover:text-[#D4AF37] transition"
        >
          {isAr ? 'الرئيسية' : 'Home'}
        </a>
        <span>/</span>
        <a
          href={buildLocalizedPath('/prices', isAr ? 'ar' : 'en')}
          onClick={(e) => {
            e.preventDefault();
            onBackToHub();
          }}
          className="hover:text-[#D4AF37] transition"
        >
          {isAr ? 'أسواق الصرف والذهب' : 'Markets & FX'}
        </a>
        <span>/</span>
        <span className="text-[#F5F7FA] font-bold">{activePairSymbol}</span>
      </nav>

      {/* Pair Switcher Tabs (crawlable anchor links) */}
      <div className="flex flex-wrap items-center gap-2">
        {PAIR_OPTIONS.map((opt) => {
          const active = opt.slug === normalizedSlug;
          return (
            <a
              key={opt.slug}
              href={buildLocalizedPath(`/prices/${opt.slug}`, isAr ? 'ar' : 'en')}
              onClick={(e) => {
                e.preventDefault();
                onNavigatePair(opt.slug);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition inline-flex items-center gap-2 ${
                active
                  ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B]'
                  : 'bg-[#111115] text-[#D4D7DE] border-white/10 hover:border-[#C9A24B]/40'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{opt.pair}</span>
              <span className="hidden sm:inline opacity-80">· {isAr ? opt.labelAr : opt.labelEn}</span>
            </a>
          );
        })}
      </div>

      {/* Hero Summary Card */}
      <section className="rounded-3xl bg-[#0B0B0F] border border-[#C9A24B]/25 p-5 sm:p-7 shadow-2xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/30 text-[11px] font-bold text-[#D4AF37]">
              <Globe className="w-3.5 h-3.5" />
              <span>{isAr ? `ربط الصرف بالذهب الفوري — ${countryName}` : `Live FX & Gold Parity — ${countryName}`}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              {isAr
                ? `سعر الدولار مقابل ${currencyName} (${activePairSymbol}) وانعكاسه على الذهب`
                : `${activePairSymbol} Exchange Rate & Live Gold Impact in ${countryName}`}
            </h1>
            <p className="text-xs sm:text-sm text-[#A1A7B3] leading-relaxed">
              {isAr ? meta?.regimeAr : meta?.regimeEn}
            </p>
          </div>

          <div className="rounded-2xl bg-[#111115] border border-white/10 p-4 sm:min-w-[260px] space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[#8A8F99]">
              <span>1 USD =</span>
              <span className={`px-2 py-0.5 rounded-full font-bold ${data?.fxIsLive ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-300'}`}>
                {data?.fxIsLive ? (isAr ? 'مباشر' : 'LIVE') : (isAr ? 'مرجعي' : 'REF')}
              </span>
            </div>
            <div className="text-3xl font-black text-[#D4AF37] tabular-nums">
              {loading && !fxRate ? '...' : `${fmtNum(fxRate, 4)} ${quoteCode}`}
            </div>
            <div className="text-[11px] text-[#8A8F99]">
              {isAr ? 'أوقية الذهب XAU/USD:' : 'Spot Gold XAU/USD:'}{' '}
              <span className="text-white font-bold">${fmtNum(goldOzUsd, 2)}</span>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-200 flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Instant Local Gold & Silver Spot Matrix */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: isAr ? 'جرام ذهب 24' : '24K Gold / g', value: gram24Local, unit: quoteCode, highlight: true },
            { label: isAr ? 'جرام ذهب 21' : '21K Gold / g', value: gram21Local, unit: quoteCode, highlight: true },
            { label: isAr ? 'جرام ذهب 18' : '18K Gold / g', value: gram18Local, unit: quoteCode, highlight: false },
            { label: isAr ? 'جنيه ذهب 8 جم 21' : '8g 21K Gold Coin', value: pound21Local, unit: quoteCode, highlight: false },
            { label: isAr ? 'أوقية الذهب محليًا' : 'Gold Ounce Local', value: data?.metals?.goldOunceLocal, unit: quoteCode, highlight: false },
            { label: isAr ? 'جرام فضة 999' : '999 Silver / g', value: silverGramLocal, unit: quoteCode, highlight: false },
          ].map((card, i) => (
            <div
              key={i}
              className={`rounded-2xl p-3.5 border ${
                card.highlight ? 'bg-[#14130E] border-[#C9A24B]/35' : 'bg-[#111115] border-white/10'
              }`}
            >
              <div className="text-[11px] text-[#8A8F99] font-semibold mb-1">{card.label}</div>
              <div className="text-lg font-black text-white tabular-nums">{fmtNum(card.value, 2)}</div>
              <div className="text-[10px] text-[#D4AF37] font-bold">{card.unit}</div>
            </div>
          ))}
        </div>

        <p className="text-[11px] text-[#8A8F99] flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
          <span>{isAr ? (data?.taxDisclaimerAr || 'الأسعار تعكس تكافؤ البورصة وسعر الصرف ولا تشمل المصنعية أو الدمغة أو الضريبة.') : (data?.taxDisclaimerEn || 'Spot FX parity figures exclude dealer making charges and statutory VAT.')}</span>
        </p>
      </section>

      {/* Interactive 3-Way Converter + FX Sensitivity Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Converter */}
        <section className="lg:col-span-5 rounded-3xl bg-[#0B0B0F] border border-white/10 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Coins className="w-5 h-5 text-[#D4AF37]" />
            <h2 className="text-base font-black text-white">
              {isAr ? `محول ${activePairSymbol} الفوري ومكافئ الذهب` : `Instant ${activePairSymbol} & Gold Weight Converter`}
            </h2>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#A1A7B3]" htmlFor="usd-input">
              {isAr ? 'المبلغ بالدولار الأمريكي (USD)' : 'Amount in US Dollars (USD)'}
            </label>
            <DecimalInput
              id="usd-input"
              min={0}
              value={usdAmount}
              onValueChange={(val) => setUsdAmount(val)}
              className="w-full rounded-xl bg-[#111115] border border-white/15 focus:border-[#C9A24B] px-3.5 py-2.5 text-white font-medium gp-num tabular-nums outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            <div className="rounded-xl bg-[#111115] border border-white/10 p-3 flex items-center justify-between">
              <span className="text-xs text-[#A1A7B3]">{isAr ? `القيمة بـ ${currencyName}` : `Equivalent in ${quoteCode}`}</span>
              <span className="text-base font-black text-[#D4AF37] tabular-nums">
                {fmtNum(convertedLocal, 2)} {quoteCode}
              </span>
            </div>
            <div className="rounded-xl bg-[#111115] border border-white/10 p-3 flex items-center justify-between">
              <span className="text-xs text-[#A1A7B3]">{isAr ? 'مكافئ ذهب خالص عيار 24' : 'Equivalent 24K Pure Gold'}</span>
              <span className="text-base font-black text-white tabular-nums">
                {fmtNum(equivalentGold24Grams, 2)} {isAr ? 'جم' : 'g'}
              </span>
            </div>
            <div className="rounded-xl bg-[#111115] border border-white/10 p-3 flex items-center justify-between">
              <span className="text-xs text-[#A1A7B3]">{isAr ? 'مكافئ ذهب عيار 21' : 'Equivalent 21K Gold Weight'}</span>
              <span className="text-base font-black text-white tabular-nums">
                {fmtNum(equivalentGold21Grams, 2)} {isAr ? 'جم' : 'g'}
              </span>
            </div>
          </div>
        </section>

        {/* Sensitivity Table */}
        <section className="lg:col-span-7 rounded-3xl bg-[#0B0B0F] border border-white/10 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Scale className="w-5 h-5 text-[#D4AF37]" />
              <h2 className="text-base font-black text-white">
                {isAr ? `حساسية الذهب في ${countryName} لتغير ${activePairSymbol}` : `Gold Sensitivity to ${activePairSymbol} Moves`}
              </h2>
            </div>
            <span className="text-[11px] text-[#8A8F99]">{isAr ? 'بافتراض ثبات XAU/USD' : 'Holding XAU/USD constant'}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[#8A8F99]">
                  <th className="py-2 px-2 text-start">{isAr ? 'تغير الدولار' : 'FX Move'}</th>
                  <th className="py-2 px-2 text-start">{activePairSymbol}</th>
                  <th className="py-2 px-2 text-start">{isAr ? 'عيار 24' : '24K / g'}</th>
                  <th className="py-2 px-2 text-start">{isAr ? 'عيار 21' : '21K / g'}</th>
                  <th className="py-2 px-2 text-start">{isAr ? 'عيار 18' : '18K / g'}</th>
                  <th className="py-2 px-2 text-start">{isAr ? 'جنيه ذهب' : '8g Coin'}</th>
                </tr>
              </thead>
              <tbody>
                {(data?.sensitivityTable || []).map((row) => {
                  const isBase = row.fxChangePct === 0;
                  return (
                    <tr
                      key={row.fxChangePct}
                      className={`border-b border-white/5 tabular-nums ${
                        isBase ? 'bg-[#C9A24B]/10 text-white font-bold' : 'text-[#D4D7DE]'
                      }`}
                    >
                      <td className="py-2.5 px-2 font-bold">
                        {row.fxChangePct > 0 ? `+${row.fxChangePct}%` : `${row.fxChangePct}%`}
                      </td>
                      <td className="py-2.5 px-2">{fmtNum(row.fxRate, 4)}</td>
                      <td className="py-2.5 px-2 text-[#D4AF37] font-bold">{fmtNum(row.goldGram24Local, 2)}</td>
                      <td className="py-2.5 px-2">{fmtNum(row.goldGram21Local, 2)}</td>
                      <td className="py-2.5 px-2">{fmtNum(row.goldGram18Local, 2)}</td>
                      <td className="py-2.5 px-2">{fmtNum(row.goldPound8g21Local, 2)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <InContentNativeAd
        slotKey={`page:pair:${normalizedSlug}:slot-1`}
        placement="content-slot-1"
        variant="native-card"
        nativeVariant="native"
        priority={8}
      />

      {/* Historical Chart */}
      <section className="rounded-3xl bg-[#0B0B0F] border border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#D4AF37]" />
            <h2 className="text-base font-black text-white">
              {isAr ? `الرسم البياني التاريخي لزوج ${activePairSymbol}` : `${activePairSymbol} Historical Exchange Rate Chart`}
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            {(['1M', '6M', '1Y'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                  range === r ? 'bg-[#C9A24B] text-[#050506]' : 'bg-[#111115] text-[#A1A7B3] hover:text-white'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {historyLoading ? (
          <div className="h-44 flex items-center justify-center text-xs text-[#8A8F99] gap-2">
            <RefreshCw className="w-4 h-4 animate-spin" />
            <span>{isAr ? 'جاري تحميل السلسلة التاريخية...' : 'Loading exchange rate history...'}</span>
          </div>
        ) : svgChart ? (
          <div className="space-y-3">
            <svg viewBox={`0 0 ${svgChart.width} ${svgChart.height}`} className="w-full h-44 overflow-visible">
              <defs>
                <linearGradient id="fxPairGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#C9A24B" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#C9A24B" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path d={svgChart.areaD} fill="url(#fxPairGrad)" />
              <path d={svgChart.lineD} fill="none" stroke="#C9A24B" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            <div className="flex flex-wrap items-center justify-between text-xs text-[#A1A7B3] gap-2">
              <span>{isAr ? 'الأدنى بالفترة:' : 'Period Low:'} <strong className="text-white">{fmtNum(svgChart.min, 4)}</strong></span>
              <span>{isAr ? 'الأعلى بالفترة:' : 'Period High:'} <strong className="text-white">{fmtNum(svgChart.max, 4)}</strong></span>
              <span>
                {isAr ? 'التغير خلال الفترة:' : 'Period Change:'}{' '}
                <strong className={svgChart.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {svgChart.changePct >= 0 ? '+' : ''}{svgChart.changePct.toFixed(2)}%
                </strong>
              </span>
            </div>
          </div>
        ) : (
          <div className="h-32 flex items-center justify-center text-xs text-[#8A8F99]">
            {isAr ? 'سلسلة البيانات التاريخية غير متاحة مؤقتًا لهذا النطاق.' : 'Historical FX candles temporarily unavailable for this window.'}
          </div>
        )}
      </section>

      {/* Drivers & FAQs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-3xl bg-[#0B0B0F] border border-white/10 p-5 space-y-3">
          <h2 className="text-base font-black text-white">
            {isAr ? `محركات تسعير ${activePairSymbol} والذهب` : `Key Drivers of ${activePairSymbol} & Local Gold`}
          </h2>
          <ul className="space-y-2 text-xs text-[#D4D7DE] leading-relaxed">
            {(isAr ? meta?.fxDriversAr : meta?.fxDriversEn)?.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C9A24B] mt-1.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="lg:col-span-7 rounded-3xl bg-[#0B0B0F] border border-white/10 p-5 space-y-3">
          <h2 className="text-base font-black text-white">
            {isAr ? 'الأسئلة الشائعة' : 'Frequently Asked Questions'}
          </h2>
          <div className="space-y-2.5">
            {faqs.map((faq, idx) => (
              <div key={idx} className="rounded-xl bg-[#111115] border border-white/10 p-3.5 space-y-1">
                <h3 className="text-xs font-bold text-[#D4AF37]">{faq.question}</h3>
                <p className="text-xs text-[#A1A7B3] leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <InContentNativeAd
        slotKey={`page:pair:${normalizedSlug}:slot-2`}
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />

      {/* Related Crawl-Friendly Links */}
      <section className="rounded-3xl bg-[#0B0B0F] border border-white/10 p-5">
        <h2 className="text-sm font-black text-white mb-3">
          {isAr ? 'روابط مباشرة مرتبطة' : 'Related Live Pages'}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <a
            href={buildLocalizedPath(`/gold-prices/${countrySlug}`, isAr ? 'ar' : 'en')}
            onClick={(e) => {
              e.preventDefault();
              onNavigateToGold(countrySlug);
            }}
            className="rounded-2xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/40 p-3.5 flex items-center justify-between text-xs font-bold text-white transition"
          >
            <span>{isAr ? `أسعار الذهب في ${countryName}` : `Gold Prices in ${countryName}`}</span>
            <Chevron className="w-4 h-4 text-[#D4AF37]" />
          </a>

          <a
            href={buildLocalizedPath(`/silver-prices/${countrySlug}`, isAr ? 'ar' : 'en')}
            onClick={(e) => {
              e.preventDefault();
              onNavigateToSilver(countrySlug);
            }}
            className="rounded-2xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/40 p-3.5 flex items-center justify-between text-xs font-bold text-white transition"
          >
            <span>{isAr ? `أسعار الفضة في ${countryName}` : `Silver Prices in ${countryName}`}</span>
            <Chevron className="w-4 h-4 text-[#D4AF37]" />
          </a>

          <a
            href={buildLocalizedPath(`/gold-prices/${countrySlug}/history`, isAr ? 'ar' : 'en')}
            onClick={(e) => {
              e.preventDefault();
              onNavigateToHistory(countrySlug);
            }}
            className="rounded-2xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/40 p-3.5 flex items-center justify-between text-xs font-bold text-white transition"
          >
            <span className="inline-flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>{isAr ? `الأرشيف السنوي للذهب (${countryName})` : `${countryName} Annual Gold Archive`}</span>
            </span>
            <Chevron className="w-4 h-4 text-[#D4AF37]" />
          </a>

          <a
            href={buildLocalizedPath('/tools/zakat', isAr ? 'ar' : 'en')}
            onClick={(e) => {
              if (onNavigateTab) {
                e.preventDefault();
                onNavigateTab('tools', 'zakat');
              }
            }}
            className="rounded-2xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/40 p-3.5 flex items-center justify-between text-xs font-bold text-white transition"
          >
            <span>{isAr ? 'حاسبة زكاة الذهب (85 جم)' : 'Gold Zakat Calculator (85g)'}</span>
            <Chevron className="w-4 h-4 text-[#D4AF37]" />
          </a>
        </div>
      </section>
    </div>
  );
};
